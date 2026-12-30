<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StockMovement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class StockMovementController extends Controller
{
    /** List stock history with optional movement and product-type filters. */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'movement_type' => [
                'sometimes',
                'required',
                Rule::in([
                    'received',
                    'adjustment',
                    'manufacturing_use',
                    'manufacturing_output',
                    'artist_issue',
                    'artist_return',
                    'artist_use',
                    'artist_waste',
                    'vendor_issue',
                    'vendor_return',
                ]),
            ],
            'product_type' => ['sometimes', 'required', Rule::in(['silver', 'gemstone'])],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'pagination' => ['sometimes', Rule::in(['cursor'])],
        ]);

        $query = StockMovement::query()
            ->with([
                'product:id,sku,name,unit',
                'manufacturingOrder:id,order_number',
                'vendorJob:id,order_number,vendor_id',
                'vendorJob.vendor:id,name',
                'artist:id,name',
                'artistWorkOrder:id,order_number,design_name',
                'artistSilverAssignment:id,issue_date',
                'user:id,name',
            ])
            ->when(
                $validated['movement_type'] ?? null,
                fn ($query, string $movementType) => $query->where('movement_type', $movementType),
            )
            ->when(
                $validated['product_type'] ?? null,
                fn ($query, string $productType) => $query->whereHas(
                    'product',
                    fn ($productQuery) => $productQuery->where('product_type', $productType),
                ),
            )
            ->latest('id');

        $perPage = $validated['per_page'] ?? 100;
        $movements = ($validated['pagination'] ?? null) === 'cursor'
            ? $query->cursorPaginate($perPage)->withQueryString()
            : $query->paginate($perPage);

        return response()->json($movements);
    }
}
