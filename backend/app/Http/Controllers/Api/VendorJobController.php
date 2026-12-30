<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ManufacturingOrder;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\VendorJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class VendorJobController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'nullable', Rule::in(['with_vendor', 'returned'])],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $jobs = VendorJob::query()
            ->with([
                'vendor:id,name,contact_name,phone,email',
                'product:id,sku,name,product_type,unit,quantity',
                'manufacturingOrder:id,order_number,product_name',
            ])
            ->when($validated['status'] ?? null, fn ($query, string $status) => $query->where('status', $status))
            ->latest('id')
            ->paginate($validated['per_page'] ?? 100);

        return response()->json($jobs);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'vendor_id' => ['required', 'integer', Rule::exists('vendors', 'id')->where('is_active', true)],
            'manufacturing_order_id' => ['required', 'integer', 'exists:manufacturing_orders,id'],
            'quantity' => ['required', 'integer', 'min:1', 'max:1000000'],
            'sent_at' => ['required', 'date_format:Y-m-d'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $job = DB::transaction(function () use ($validated, $request) {
            $order = ManufacturingOrder::query()->lockForUpdate()->findOrFail($validated['manufacturing_order_id']);
            if ($order->status !== 'completed' || ! $order->product_id) {
                throw ValidationException::withMessages([
                    'manufacturing_order_id' => ['Choose a completed manufacturing order linked to a finished inventory item.'],
                ]);
            }

            $vendor = \App\Models\Vendor::query()->lockForUpdate()->findOrFail($validated['vendor_id']);
            if (! $vendor->is_active) {
                throw ValidationException::withMessages(['vendor_id' => ['Choose an active vendor.']]);
            }

            $product = Product::query()->lockForUpdate()->findOrFail($order->product_id);
            if ($product->product_type !== 'finished_jewellery') {
                throw ValidationException::withMessages(['manufacturing_order_id' => ['The finished item is no longer a finished jewellery stock item.']]);
            }

            $available = (int) round((float) $product->quantity * 1000);
            $quantity = (int) $validated['quantity'];
            if ($available < $quantity * 1000) {
                throw ValidationException::withMessages(['quantity' => ["Only {$product->quantity} pieces of {$product->name} are in finished stock."]]);
            }

            $remaining = number_format(($available - $quantity * 1000) / 1000, 3, '.', '');
            $product->update(['quantity' => $remaining]);

            $job = VendorJob::create([
                'order_number' => 'VJ-'.now()->format('Ymd').'-'.Str::upper(Str::random(8)),
                'vendor_id' => $vendor->id,
                'product_id' => $product->id,
                'manufacturing_order_id' => $order->id,
                'user_id' => $request->user()->id,
                'quantity_sent' => $quantity,
                'quantity_returned' => 0,
                'status' => 'with_vendor',
                'sent_at' => $validated['sent_at'],
                'notes' => $validated['notes'] ?? null,
            ]);

            StockMovement::create([
                'product_id' => $product->id,
                'vendor_job_id' => $job->id,
                'manufacturing_order_id' => $order->id,
                'user_id' => $request->user()->id,
                'movement_type' => 'vendor_issue',
                'quantity_change' => number_format(-$quantity, 3, '.', ''),
                'quantity_after' => $remaining,
                'description' => "Sent {$quantity} pieces of {$product->name} to {$vendor->name} ({$job->order_number})",
            ]);

            return $job->load(['vendor', 'product', 'manufacturingOrder:id,order_number,product_name']);
        });

        return response()->json(['data' => $job], 201);
    }

    public function receive(Request $request, VendorJob $vendorJob): JsonResponse
    {
        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:1000000'],
        ]);

        $job = DB::transaction(function () use ($vendorJob, $validated, $request) {
            $job = VendorJob::query()->lockForUpdate()->findOrFail($vendorJob->id);
            $outstanding = $job->quantity_sent - $job->quantity_returned;
            if ($job->status !== 'with_vendor' || $validated['quantity'] > $outstanding) {
                throw ValidationException::withMessages([
                    'quantity' => ["Enter a return quantity from 1 to {$outstanding} pieces still with the vendor."],
                ]);
            }

            $product = Product::query()->lockForUpdate()->findOrFail($job->product_id);
            $quantity = (int) $validated['quantity'];
            $remaining = number_format((float) $product->quantity + $quantity, 3, '.', '');
            $product->update(['quantity' => $remaining]);

            $returned = $job->quantity_returned + $quantity;
            $job->update([
                'quantity_returned' => $returned,
                'status' => $returned === $job->quantity_sent ? 'returned' : 'with_vendor',
                'completed_at' => $returned === $job->quantity_sent ? now() : null,
            ]);

            StockMovement::create([
                'product_id' => $product->id,
                'vendor_job_id' => $job->id,
                'manufacturing_order_id' => $job->manufacturing_order_id,
                'user_id' => $request->user()->id,
                'movement_type' => 'vendor_return',
                'quantity_change' => number_format($quantity, 3, '.', ''),
                'quantity_after' => $remaining,
                'description' => "Received {$quantity} pieces of {$product->name} back from {$job->vendor->name} ({$job->order_number})",
            ]);

            return $job->fresh()->load(['vendor', 'product', 'manufacturingOrder:id,order_number,product_name']);
        });

        return response()->json(['data' => $job]);
    }
}
