<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ManufacturingOrder;
use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProductController extends Controller
{
    /** List inventory items with optional search and product-type filters. */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
            'type' => ['sometimes', 'nullable', Rule::in(['silver', 'gemstone', 'finished_jewellery', 'component'])],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $products = Product::query()
            ->when($validated['search'] ?? null, function (Builder $query, string $search) {
                $query->where(function (Builder $query) use ($search) {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('sku', 'like', "%{$search}%")
                        ->orWhere('stone_name', 'like', "%{$search}%");
                });
            })
            ->when($validated['type'] ?? null, fn ($query, string $type) => $query->where('product_type', $type))
            ->latest()
            ->paginate($validated['per_page'] ?? 100);

        return response()->json($products);
    }

    /** Create an inventory item and record any opening quantity as a receipt. */
    public function store(Request $request): JsonResponse
    {
        $validated = $this->validateProduct($request, onlyStockTypes: true);
        $product = DB::transaction(function () use ($validated, $request) {
            $product = Product::create($validated);

            if ((float) $product->quantity > 0) {
                $product->stockMovements()->create([
                    'user_id' => $request->user()->id,
                    'movement_type' => 'received',
                    'quantity_change' => $product->quantity,
                    'quantity_after' => $product->quantity,
                    'description' => 'Opening stock',
                ]);
            }

            return $product;
        });

        return response()->json(['data' => $product], 201);
    }

    /** Update an inventory item and record any quantity change as an adjustment. */
    public function update(Request $request, Product $product): JsonResponse
    {
        $validated = $this->validateProduct($request, $product);

        if ($validated['product_type'] !== $product->product_type
            && ($product->stockMovements()->exists() || $this->hasActiveOrders($product))) {
            return response()->json([
                'message' => 'The type of inventory linked to stock history or active orders cannot be changed.',
            ], 409);
        }

        DB::transaction(function () use ($product, $validated, $request) {
            $lockedProduct = Product::query()->lockForUpdate()->findOrFail($product->id);
            $previousQuantity = (float) $lockedProduct->quantity;
            $lockedProduct->update($validated);
            $quantityChange = round((float) $lockedProduct->quantity - $previousQuantity, 3);

            if ($quantityChange !== 0.0) {
                $lockedProduct->stockMovements()->create([
                    'user_id' => $request->user()->id,
                    'movement_type' => 'adjustment',
                    'quantity_change' => number_format($quantityChange, 3, '.', ''),
                    'quantity_after' => $lockedProduct->quantity,
                    'description' => 'Inventory updated from item details',
                ]);
            }
        });

        return response()->json(['data' => $product->fresh()]);
    }

    /** Receive silver or gemstone stock and record the increase in stock history. */
    public function receiveStock(Request $request, Product $product): JsonResponse
    {
        $validated = $request->validate([
            'quantity' => ['required', 'numeric', 'decimal:0,3', 'gt:0', 'max:999999999'],
            'description' => ['nullable', 'string', 'max:255'],
        ]);

        $updated = DB::transaction(function () use ($product, $validated, $request) {
            $lockedProduct = Product::query()->lockForUpdate()->findOrFail($product->id);

            if (! in_array($lockedProduct->product_type, ['silver', 'gemstone'], true)) {
                throw ValidationException::withMessages([
                    'product' => ['Additional stock can only be received into a silver or gemstone inventory item.'],
                ]);
            }

            $stockMilli = (int) round((float) $lockedProduct->quantity * 1000);
            $receivedMilli = (int) round((float) $validated['quantity'] * 1000);
            $updatedMilli = $stockMilli + $receivedMilli;

            if ($updatedMilli > 999999999999) {
                throw ValidationException::withMessages([
                    'quantity' => ['The resulting silver stock exceeds the maximum supported quantity.'],
                ]);
            }

            $newQuantity = number_format($updatedMilli / 1000, 3, '.', '');
            $lockedProduct->update(['quantity' => $newQuantity]);
            $lockedProduct->stockMovements()->create([
                'user_id' => $request->user()->id,
                'movement_type' => 'received',
                'quantity_change' => number_format($receivedMilli / 1000, 3, '.', ''),
                'quantity_after' => $newQuantity,
                    'description' => ($validated['description'] ?? null) ?: ucfirst($lockedProduct->product_type).' stock received',
            ]);

            return $lockedProduct->fresh();
        });

        return response()->json(['data' => $updated]);
    }

    /** Delete an item only when no stock history or active order depends on it. */
    public function destroy(Product $product): JsonResponse
    {
        if ($product->stockMovements()->exists()) {
            return response()->json([
                'message' => 'Items with stock history cannot be deleted. Adjust their stock instead.',
            ], 409);
        }

        if ($this->hasActiveOrders($product)) {
            return response()->json([
                'message' => 'Items linked to active manufacturing orders cannot be deleted.',
            ], 409);
        }

        $product->delete();

        return response()->json(['message' => 'The inventory item was deleted.']);
    }

    /** Check whether an item is referenced by an unfinished manufacturing order. */
    private function hasActiveOrders(Product $product): bool
    {
        return ManufacturingOrder::query()
            ->whereIn('status', ['pending', 'in_progress'])
            ->where(function ($query) use ($product) {
                $query->where('product_id', $product->id)
                    ->orWhere('silver_product_id', $product->id)
                    ->orWhere('gemstone_product_id', $product->id);
            })
            ->exists();
    }

    /** Validate inventory fields and enforce the unit allowed for each product type. */
    private function validateProduct(
        Request $request,
        ?Product $product = null,
        bool $onlyStockTypes = false,
    ): array
    {
        $validated = $request->validate([
            'sku' => ['required', 'string', 'max:80', Rule::unique('products', 'sku')->ignore($product?->id)],
            'name' => ['required', 'string', 'max:255'],
            'product_type' => [
                'required',
                Rule::in($onlyStockTypes
                    ? ['silver', 'gemstone']
                    : ['silver', 'gemstone', 'finished_jewellery', 'component']),
            ],
            'unit' => ['required', Rule::in(['g', 'ct', 'pcs'])],
            'quantity' => ['required', 'numeric', 'decimal:0,3', 'min:0', 'max:999999999'],
            'low_stock_threshold' => ['required', 'numeric', 'decimal:0,3', 'min:0', 'max:999999999'],
            'purity' => ['nullable', 'numeric', 'decimal:0,3', 'min:0', 'max:1000'],
            'stone_name' => ['nullable', 'string', 'max:255'],
            'stone_shape' => ['nullable', 'string', 'max:64'],
            'unit_cost' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:999999999'],
        ]);

        $expectedUnit = match ($validated['product_type']) {
            'silver' => 'g',
            'gemstone' => 'ct',
            default => 'pcs',
        };

        if ($validated['unit'] !== $expectedUnit) {
            throw ValidationException::withMessages([
                'unit' => ['Silver stock must be measured in grams, gemstones in carats, and jewellery in pieces.'],
            ]);
        }

        return $validated;
    }
}
