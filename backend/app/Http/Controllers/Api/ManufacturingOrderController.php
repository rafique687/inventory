<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ManufacturingOrder;
use App\Models\Product;
use App\Models\StockMovement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ManufacturingOrderController extends Controller
{
    /** List manufacturing orders with their output and material products. */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'nullable', Rule::in(['pending', 'in_progress', 'completed'])],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $orders = ManufacturingOrder::query()
            ->with([
                'product:id,sku,name,quantity,unit',
                'silverProduct:id,sku,name,quantity,unit',
                'gemstoneProduct:id,sku,name,quantity,unit',
                'vendorJobs.vendor:id,name',
            ])
            ->when($validated['status'] ?? null, fn ($query, string $status) => $query->where('status', $status))
            ->latest()
            ->paginate($validated['per_page'] ?? 100);

        return response()->json($orders);
    }

    /** Create a pending manufacturing order after validating its material selections. */
    public function store(Request $request): JsonResponse
    {
        $validated = $this->validateOrder($request);

        $order = ManufacturingOrder::create([
            ...$validated['attributes'],
            'order_number' => 'MO-'.now()->format('Ymd').'-'.Str::upper(Str::random(8)),
            'status' => 'pending',
        ]);

        return response()->json(['data' => $order], 201);
    }

    /** Update an order and atomically adjust stock when production is completed. */
    public function update(Request $request, ManufacturingOrder $manufacturingOrder): JsonResponse
    {
        $validated = $this->validateOrder($request, $manufacturingOrder);

        if ($validated['attributes'] === []) {
            return response()->json([
                'message' => 'Provide at least one field to update.',
                'errors' => ['order' => ['Provide at least one field to update.']],
            ], 422);
        }

        if ($manufacturingOrder->status === 'completed') {
            return response()->json([
                'message' => 'Completed orders cannot be changed.',
                'errors' => ['status' => ['Completed orders cannot be changed.']],
            ], 422);
        }

        $status = $validated['attributes']['status'] ?? $manufacturingOrder->status;

        if ($status === 'completed' && $manufacturingOrder->status !== 'in_progress') {
            return response()->json([
                'message' => 'Start production before completing this order.',
                'errors' => ['status' => ['Start production before completing this order.']],
            ], 422);
        }

        if ($status === 'pending' && $manufacturingOrder->status === 'in_progress') {
            return response()->json([
                'message' => 'Orders in production cannot be returned to pending.',
                'errors' => ['status' => ['Orders in production cannot be returned to pending.']],
            ], 422);
        }

        $order = DB::transaction(function () use ($manufacturingOrder, $validated, $request, $status) {
            $order = ManufacturingOrder::query()->lockForUpdate()->findOrFail($manufacturingOrder->id);

            if ($order->status === 'completed') {
                throw ValidationException::withMessages([
                    'status' => ['This order has already been completed.'],
                ]);
            }

            $attributes = $validated['attributes'];

            if ($status === 'in_progress' && ! $order->started_at) {
                $attributes['started_at'] = now();
            }

            if ($status === 'completed') {
                $this->completeOrder($order, $request);
                $attributes['completed_at'] = now();
            }

            $order->update($attributes);

            return $order->fresh()->load([
                'product:id,sku,name,quantity,unit',
                'silverProduct:id,sku,name,quantity,unit',
                'gemstoneProduct:id,sku,name,quantity,unit',
                'vendorJobs.vendor:id,name',
            ]);
        });

        return response()->json(['data' => $order]);
    }

    /** Validate order fields and require matching product and material quantities. */
    private function validateOrder(Request $request, ?ManufacturingOrder $order = null): array
    {
        $partial = $order !== null;

        $validated = $request->validate([
            'product_id' => [$partial ? 'sometimes' : 'nullable', 'nullable', Rule::exists('products', 'id')->where('product_type', 'finished_jewellery')],
            'silver_product_id' => [$partial ? 'sometimes' : 'nullable', 'nullable', Rule::exists('products', 'id')->where('product_type', 'silver')],
            'gemstone_product_id' => [$partial ? 'sometimes' : 'nullable', 'nullable', Rule::exists('products', 'id')->where('product_type', 'gemstone')],
            'product_name' => [$partial ? 'sometimes' : 'required', 'required', 'string', 'max:255'],
            'metal_type' => [$partial ? 'sometimes' : 'required', 'required', Rule::in(['silver', 'gold', 'mixed'])],
            'quantity' => [$partial ? 'sometimes' : 'required', 'required', 'integer', 'min:1', 'max:1000000'],
            'silver_weight' => [$partial ? 'sometimes' : 'nullable', 'nullable', 'numeric', 'decimal:0,3', 'min:0', 'max:999999999'],
            'gemstone_weight' => [$partial ? 'sometimes' : 'nullable', 'nullable', 'numeric', 'decimal:0,3', 'min:0', 'max:999999999'],
            'due_date' => [$partial ? 'sometimes' : 'nullable', 'nullable', 'date_format:Y-m-d'],
            'notes' => [$partial ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:2000'],
        ]);
        if ($partial) {
            $validated = $request->validate([
                'status' => ['sometimes', 'required', Rule::in(['pending', 'in_progress', 'completed'])],
            ]) + $validated;
        }

        $attributes = array_replace($order?->only([
            'product_id',
            'silver_product_id',
            'gemstone_product_id',
            'product_name',
            'metal_type',
            'quantity',
            'silver_weight',
            'gemstone_weight',
            'due_date',
            'notes',
        ]) ?? [], $validated);

        $errors = [];

        foreach ([
            'silver_product_id' => 'silver_weight',
            'gemstone_product_id' => 'gemstone_weight',
        ] as $productField => $weightField) {
            $hasProduct = ! empty($attributes[$productField]);
            $hasWeight = (float) ($attributes[$weightField] ?? 0) > 0;

            if ($hasProduct !== $hasWeight) {
                $errors[$productField] = ['Select a matching material item and enter its weight, or leave both empty.'];
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return ['attributes' => $validated];
    }

    /** Consume raw materials, add finished pieces, and write stock movements. */
    private function completeOrder(ManufacturingOrder $order, Request $request): void
    {
        $attributes = array_replace(
            $order->only(['product_id', 'silver_product_id', 'gemstone_product_id', 'silver_weight', 'gemstone_weight', 'quantity']),
            $request->only(['product_id', 'silver_product_id', 'gemstone_product_id', 'silver_weight', 'gemstone_weight', 'quantity']),
        );
        $productIds = array_values(array_filter([
            $attributes['product_id'] ?? null,
            $attributes['silver_product_id'] ?? null,
            $attributes['gemstone_product_id'] ?? null,
        ]));
        $products = Product::query()
            ->whereIn('id', $productIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        $materialRows = [];

        foreach ([
            ['id' => $attributes['silver_product_id'] ?? null, 'weight' => $attributes['silver_weight'] ?? 0, 'label' => 'silver', 'field' => 'silver_weight'],
            ['id' => $attributes['gemstone_product_id'] ?? null, 'weight' => $attributes['gemstone_weight'] ?? 0, 'label' => 'gemstone', 'field' => 'gemstone_weight'],
        ] as $material) {
            if (! $material['id']) {
                continue;
            }

            $product = $products->get($material['id']);
            $required = (int) round((float) $material['weight'] * 1000);
            $available = (int) round((float) $product->quantity * 1000);

            if ($available < $required) {
                throw ValidationException::withMessages([
                    $material['field'] => ["There is not enough {$material['label']} in stock to complete this order."],
                ]);
            }

            $remaining = number_format(($available - $required) / 1000, 3, '.', '');
            $product->update(['quantity' => $remaining]);

            $materialRows[] = [
                'product_id' => $product->id,
                'user_id' => $request->user()->id,
                'movement_type' => 'manufacturing_use',
                'quantity_change' => number_format(-$required / 1000, 3, '.', ''),
                'quantity_after' => $remaining,
                'description' => "Materials used for {$order->order_number}",
            ];
        }

        if (! empty($attributes['product_id'])) {
            $product = $products->get($attributes['product_id']);
            $remaining = number_format((float) $product->quantity + (int) $attributes['quantity'], 3, '.', '');
            $product->update(['quantity' => $remaining]);

            $materialRows[] = [
                'product_id' => $product->id,
                'user_id' => $request->user()->id,
                'movement_type' => 'manufacturing_output',
                'quantity_change' => number_format((int) $attributes['quantity'], 3, '.', ''),
                'quantity_after' => $remaining,
                'description' => "Finished pieces from {$order->order_number}",
            ];
        }

        foreach ($materialRows as $movement) {
            $movement['manufacturing_order_id'] = $order->id;
            StockMovement::create($movement);
        }
    }
}
