<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Vendor;
use App\Models\VendorOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class VendorOrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'vendor_id' => ['sometimes', 'integer', 'exists:vendors,id'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $orders = VendorOrder::query()
            ->with(['vendor:id,name'])
            ->withSum('artistWorkOrders as quantity_assigned', 'quantity_ordered')
            ->when($validated['vendor_id'] ?? null, fn ($query, int $vendorId) => $query->where('vendor_id', $vendorId))
            ->latest('id')
            ->paginate($validated['per_page'] ?? 100);

        return response()->json($orders);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'vendor_id' => ['required', 'integer', Rule::exists('vendors', 'id')->where('is_active', true)],
            'sku_name' => ['required', 'string', 'max:255'],
            'quantity_ordered' => ['required', 'integer', 'min:1', 'max:1000000'],
            'due_date' => ['nullable', 'date_format:Y-m-d'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $vendor = Vendor::query()->findOrFail($validated['vendor_id']);
        if (! $vendor->is_active) {
            return response()->json([
                'message' => 'Choose an active vendor.',
                'errors' => ['vendor_id' => ['Choose an active vendor.']],
            ], 422);
        }

        $order = VendorOrder::create([
            ...$validated,
            'order_number' => 'VO-'.now()->format('Ymd').'-'.Str::upper(Str::random(8)),
            'created_by' => $request->user()->id,
        ]);

        return response()->json(['data' => $order->load('vendor:id,name')], 201);
    }
}
