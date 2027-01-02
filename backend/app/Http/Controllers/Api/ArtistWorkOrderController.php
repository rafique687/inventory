<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Artist;
use App\Models\ArtistWorkOrder;
use App\Models\ArtistWorkOrderMaterial;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\VendorOrder;
use App\Services\ArtistWorkOrderMaterialReconciler;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
 
class ArtistWorkOrderController extends Controller
{
    /** List every completed worker item for the manufactured items report. */
    public function manufacturedItems(): JsonResponse
    {
        $orders = ArtistWorkOrder::query()
            ->where('status', 'completed')
            ->with([
                'artist:id,name,phone',
                'vendorOrder.vendor:id,name',
            ])
            ->latest('id')
            ->get();

        return response()->json(['data' => $orders]);
    }

    /** Adjust the available pieces for a completed worker item. */
    public function adjustFinishedStock(Request $request, ArtistWorkOrder $artistWorkOrder): JsonResponse
    {
        $validated = $request->validate([
            'action' => ['required', Rule::in(['increase', 'decrease', 'sold_out', 'in_stock'])],
            'quantity' => ['required_if:action,increase,decrease,in_stock', 'integer', 'min:1', 'max:1000000'],
        ]);

        $updated = DB::transaction(function () use ($artistWorkOrder, $validated) {
            $order = ArtistWorkOrder::query()->lockForUpdate()->findOrFail($artistWorkOrder->id);
            if ($order->status !== 'completed') {
                throw ValidationException::withMessages([
                    'status' => ['Only completed worker items can be adjusted in this report.'],
                ]);
            }

            $currentQuantity = (int) $order->available_quantity;
            $adjustment = (int) ($validated['quantity'] ?? 0);
            $newQuantity = match ($validated['action']) {
                'increase' => $currentQuantity + $adjustment,
                'decrease' => $currentQuantity - $adjustment,
                'sold_out' => 0,
                'in_stock' => $currentQuantity > 0 ? $currentQuantity : $adjustment,
            };

            if ($newQuantity < 0) {
                throw ValidationException::withMessages([
                    'quantity' => ['The decrease cannot exceed the current in-stock quantity.'],
                ]);
            }

            if ($newQuantity > 1000000) {
                throw ValidationException::withMessages([
                    'quantity' => ['The resulting in-stock quantity exceeds the supported limit.'],
                ]);
            }

            $order->update(['available_quantity' => $newQuantity]);

            return $order->fresh()->load([
                'artist:id,name,phone',
                'vendorOrder.vendor:id,name',
            ]);
        });

        return response()->json(['data' => $updated]);
    }

    /** List work orders with their artists and issued materials. */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
            'status' => ['sometimes', 'nullable', Rule::in(['pending', 'issued', 'in_progress', 'completed'])],
            'artist_id' => ['sometimes', 'nullable', 'integer', 'exists:artists,id'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $orders = ArtistWorkOrder::query()
            ->with([
                'artist:id,name,phone',
                'vendorOrder.vendor:id,name',
                'materials.product:id,sku,name,product_type,unit,quantity',
            ])
            ->when($validated['status'] ?? null, fn ($query, string $status) => $query->where('status', $status))
            ->when($validated['artist_id'] ?? null, fn ($query, int $artistId) => $query->where('artist_id', $artistId))
            ->when($validated['search'] ?? null, function ($query, string $search) {
                $query->where(function ($query) use ($search) {
                    $query->where('order_number', 'like', "%{$search}%")
                        ->orWhere('challan_number', 'like', "%{$search}%")
                        ->orWhere('design_name', 'like', "%{$search}%")
                        ->orWhereHas('artist', fn ($artist) => $artist->where('name', 'like', "%{$search}%"));
                });
            })
            ->latest('id')
            ->paginate($validated['per_page'] ?? 100);

        return response()->json($orders);
    }

    /** Create a pending work order or issue its materials and record stock movements. */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'artist_id' => [
                'required',
                'integer',
                Rule::exists('artists', 'id')->where('is_active', true),
            ],
            'design_name' => ['required', 'string', 'max:255'],
            'challan_number' => ['required', 'string', 'max:100'],
            'vendor_order_id' => ['nullable', 'integer', 'exists:vendor_orders,id'],
            'stone_product_id' => [
                'nullable',
                'integer',
                Rule::exists('products', 'id')->where('product_type', 'gemstone'),
            ],
            'stone_size' => ['nullable', 'required_with:stone_product_id', 'string', 'max:100'],
            'item_shape' => ['nullable', 'required_with:stone_product_id', 'string', 'max:100'],
            'stone_weight' => [
                'nullable',
                'required_with:stone_product_id',
                'numeric',
                'decimal:0,3',
                'min:0',
                'max:999999999',
            ],
            'quantity_ordered' => ['required', 'integer', 'min:1', 'max:1000000'],
            'due_date' => ['nullable', 'date_format:Y-m-d'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'materials' => ['sometimes', 'array', 'min:1', 'max:20'],
            'materials.*.product_id' => ['required', 'integer', 'distinct', Rule::exists('products', 'id')],
            'materials.*.issued_quantity' => [
                'required',
                'numeric',
                'decimal:0,3',
                'gt:0',
                'max:999999999',
            ],
        ]);

        $order = DB::transaction(function () use ($validated, $request) {
            $artist = Artist::query()->lockForUpdate()->findOrFail($validated['artist_id']);

            if (! $artist->is_active) {
                throw ValidationException::withMessages([
                    'artist_id' => ['Choose an active artist to receive this stock.'],
                ]);
            }

            $vendorOrder = null;
            if (! empty($validated['vendor_order_id'])) {
                $vendorOrder = VendorOrder::query()->lockForUpdate()->findOrFail($validated['vendor_order_id']);
                $assignedQuantity = (int) ArtistWorkOrder::query()
                    ->where('vendor_order_id', $vendorOrder->id)
                    ->sum('quantity_ordered');
                $remainingQuantity = max(0, $vendorOrder->quantity_ordered - $assignedQuantity);
                if ($validated['quantity_ordered'] > $remainingQuantity) {
                    throw ValidationException::withMessages([
                        'quantity_ordered' => ["Only {$remainingQuantity} pieces remain unassigned on {$vendorOrder->order_number}."],
                    ]);
                }
            }

            $materialEntries = $validated['materials'] ?? [];
            $createAsPending = $materialEntries === [];

            if ($createAsPending && isset($validated['stone_product_id']) && (float) $validated['stone_weight'] > 0) {
                $materialEntries[] = [
                    'product_id' => $validated['stone_product_id'],
                    'issued_quantity' => $validated['stone_weight'],
                ];
            }

            $products = new Collection;

            if ($materialEntries !== []) {
                $products = Product::query()
                    ->whereIn('id', collect($materialEntries)->pluck('product_id'))
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');
            }

            $stoneProduct = isset($validated['stone_product_id'])
                ? Product::query()->lockForUpdate()->findOrFail($validated['stone_product_id'])
                : null;

            $order = ArtistWorkOrder::create([
                'order_number' => 'AWO-'.now()->format('Ymd').'-'.Str::upper(Str::random(8)),
                'challan_number' => trim($validated['challan_number']),
                'artist_id' => $artist->id,
                'vendor_order_id' => $vendorOrder?->id,
                'design_name' => $vendorOrder?->sku_name ?? $validated['design_name'],
                'stone_product_id' => $stoneProduct?->id,
                'stone_name' => $stoneProduct?->name,
                'stone_size' => $validated['stone_size'] ?? null,
                'item_shape' => $validated['item_shape'] ?? null,
                'stone_weight' => $validated['stone_weight'] ?? null,
                'quantity_ordered' => $validated['quantity_ordered'],
                'status' => $createAsPending ? 'pending' : 'issued',
                'due_date' => $validated['due_date'] ?? null,
                'notes' => $validated['notes'] ?? null,
            ]);

            if ($materialEntries !== []) {
                $this->issueMaterialsToOrder($order, $artist, $products, $materialEntries, $request);
            }

            return $order->load(['artist', 'materials.product']);
        });

        return response()->json(['data' => $order], 201);
    }

    /** Issue materials to a pending work order and deduct them from warehouse stock. */
    public function issueMaterials(Request $request, ArtistWorkOrder $artistWorkOrder): JsonResponse
    {
        $validated = $request->validate([
            'materials' => ['required', 'array', 'min:1', 'max:20'],
            'materials.*.product_id' => ['required', 'integer', 'distinct', Rule::exists('products', 'id')],
            'materials.*.issued_quantity' => ['required', 'numeric', 'decimal:0,3', 'gt:0', 'max:999999999'],
        ]);

        $order = DB::transaction(function () use ($artistWorkOrder, $validated, $request) {
            $order = ArtistWorkOrder::query()
                ->lockForUpdate()
                ->findOrFail($artistWorkOrder->id);

            if ($order->status !== 'pending') {
                throw ValidationException::withMessages([
                    'status' => ['Materials can only be issued while the work order is pending.'],
                ]);
            }

            $order->load('materials');
            $this->assertStoneEntry($order, $validated['materials']);
            $existingMaterials = $order->materials->keyBy('product_id');

            foreach ($existingMaterials as $productId => $existingMaterial) {
                $entry = collect($validated['materials'])->first(
                    fn (array $entry) => (int) $entry['product_id'] === (int) $productId,
                );

                if (! $entry || $this->toMilli($entry['issued_quantity']) !== $this->toMilli($existingMaterial->issued_quantity)) {
                    throw ValidationException::withMessages([
                        'materials' => ['Previously issued job materials must be included with their original quantities.'],
                    ]);
                }
            }

            $artist = Artist::query()->lockForUpdate()->findOrFail($order->artist_id);

            if (! $artist->is_active) {
                throw ValidationException::withMessages([
                    'artist_id' => ['Reactivate this artist before issuing materials.'],
                ]);
            }

            $products = Product::query()
                ->whereIn('id', collect($validated['materials'])->pluck('product_id'))
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $newEntries = collect($validated['materials'])
                ->reject(fn (array $entry) => $existingMaterials->has((int) $entry['product_id']))
                ->values()
                ->all();

            $this->issueMaterialsToOrder($order, $artist, $products, $newEntries, $request, false);
            $order->update(['status' => 'issued']);

            return $order->fresh()->load([
                'artist:id,name,phone',
                'materials.product:id,sku,name,product_type,unit,quantity',
            ]);
        });

        return response()->json(['data' => $order]);
    }

    /** Move a work order through its lifecycle and validate material reconciliation before completion. */
    public function update(Request $request, ArtistWorkOrder $artistWorkOrder): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'required', Rule::in(['in_progress', 'completed'])],
            'quantity_completed' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'due_date' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'completed_at' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);

        if ($validated === []) {
            throw ValidationException::withMessages([
                'order' => ['Provide at least one field to update.'],
            ]);
        }

        $order = DB::transaction(function () use ($artistWorkOrder, $validated) {
            $order = ArtistWorkOrder::query()
                ->lockForUpdate()
                ->findOrFail($artistWorkOrder->id);

            if ($order->status === 'completed') {
                throw ValidationException::withMessages([
                    'status' => ['Completed artist work orders cannot be changed.'],
                ]);
            }

            $nextStatus = $validated['status'] ?? $order->status;

            if ($nextStatus === 'in_progress' && $order->status !== 'issued' && $order->status !== 'in_progress') {
                throw ValidationException::withMessages([
                    'status' => ['This work order cannot be started from its current status.'],
                ]);
            }

            if ($nextStatus === 'completed') {
                $order->load('materials');
                $unaccounted = $order->materials->filter(fn (ArtistWorkOrderMaterial $material) => (
                    $this->toMilli($material->issued_quantity)
                    !== $this->toMilli($material->returned_quantity)
                        + $this->toMilli($material->used_quantity)
                        + $this->toMilli($material->waste_quantity)
                ));

                if ($unaccounted->isNotEmpty()) {
                    throw ValidationException::withMessages([
                        'materials' => ['Record all issued material as returned, used in the piece, or wasted before closing this order.'],
                    ]);
                }

                $quantityCompleted = $validated['quantity_completed'] ?? $order->quantity_completed;

                if ($quantityCompleted < 1 || $quantityCompleted > $order->quantity_ordered) {
                    throw ValidationException::withMessages([
                        'quantity_completed' => [
                            "Enter completed pieces from 1 to {$order->quantity_ordered} before closing this order.",
                        ],
                    ]);
                }

                $validated['quantity_completed'] = $quantityCompleted;
                $validated['available_quantity'] = $quantityCompleted;
                $validated['completed_at'] = $validated['completed_at'] ?? now();
            }

            if ($nextStatus === 'in_progress' && ! $order->started_at) {
                $validated['started_at'] = now();
            }

            $validated['status'] = $nextStatus;
            $order->update($validated);

            return $order->fresh()->load([
                'artist:id,name,phone',
                'materials.product:id,sku,name,product_type,unit,quantity',
            ]);
        });

        return response()->json(['data' => $order]);
    }

    /** Delegate material return, use, and waste calculations to the reconciliation service. */
    public function reconcileMaterial(
        Request $request,
        ArtistWorkOrder $artistWorkOrder,
        ArtistWorkOrderMaterial $material,
        ArtistWorkOrderMaterialReconciler $reconciler,
    ): JsonResponse {
        return $reconciler->reconcileMaterial($request, $artistWorkOrder, $material);
    }

    /** Replace a previously saved material reconciliation. */
    public function updateMaterialReconciliation(
        Request $request,
        ArtistWorkOrder $artistWorkOrder,
        ArtistWorkOrderMaterial $material,
        ArtistWorkOrderMaterialReconciler $reconciler,
    ): JsonResponse {
        return $reconciler->updateMaterialReconciliation($request, $artistWorkOrder, $material);
    }
    

    /** Convert a stock quantity to integer thousandths for precise arithmetic. */
    private function toMilli(int|float|string $quantity): int
    {
        return (int) round((float) $quantity * 1000);
    }

    /** Deduct issued materials and create their work-order and stock-history records. */
    private function issueMaterialsToOrder(
        ArtistWorkOrder $order,
        Artist $artist,
        Collection $products,
        array $entries,
        Request $request,
        bool $requireStoneEntry = true,
    ): void {
        if ($requireStoneEntry) {
            $this->assertStoneEntry($order, $entries);
        }

        foreach ($entries as $entry) {
            $product = $products->get((int) $entry['product_id']);

            if (! $product || ! in_array($product->product_type, ['silver', 'gemstone'], true)) {
                throw ValidationException::withMessages([
                    'materials' => ['Only silver and gemstone inventory can be issued to an artist.'],
                ]);
            }

            $issuedMilli = $this->toMilli($entry['issued_quantity']);
            $availableMilli = $this->toMilli($product->quantity);

            if ($availableMilli < $issuedMilli) {
                throw ValidationException::withMessages([
                    'materials' => ["Not enough {$product->name} is in stock to fulfill this issue."],
                ]);
            }

            $remaining = $this->fromMilli($availableMilli - $issuedMilli);
            $product->update(['quantity' => $remaining]);
            $order->materials()->create([
                'product_id' => $product->id,
                'issued_quantity' => $this->fromMilli($issuedMilli),
            ]);

            StockMovement::create([
                'product_id' => $product->id,
                'user_id' => $request->user()->id,
                'artist_id' => $artist->id,
                'artist_work_order_id' => $order->id,
                'movement_type' => 'artist_issue',
                'quantity_change' => $this->fromMilli(-$issuedMilli),
                'quantity_after' => $remaining,
                'description' => "Issued to {$artist->name} for {$order->order_number}",
            ]);
        }
    }

    /** Ensure the order's recorded gemstone and stone weight are included in the issue. */
    private function assertStoneEntry(ArtistWorkOrder $order, array $entries): void
    {
        if ($order->stone_product_id === null || $order->stone_weight === null || $this->toMilli($order->stone_weight) === 0) {
            return;
        }

        $stoneEntry = collect($entries)->first(
            fn (array $entry) => (int) $entry['product_id'] === $order->stone_product_id,
        );

        if (! $stoneEntry || $this->toMilli($stoneEntry['issued_quantity']) !== $this->toMilli($order->stone_weight)) {
            throw ValidationException::withMessages([
                'materials' => ['Issue the gemstone and full stone weight recorded on this work order.'],
            ]);
        }
    }

    /** Format integer thousandths as a database-ready decimal quantity. */
    private function fromMilli(int $quantity): string
    {
        return number_format($quantity / 1000, 3, '.', '');
    }
}
