<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Artist;
use App\Models\ArtistSilverAssignment;
use App\Models\ArtistWorkOrder;
use App\Models\ArtistWorkOrderMaterial;
use App\Models\ManufacturingOrder;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    /** Build the dashboard snapshot from current inventory, order, and workshop totals. */
    public function __invoke(): JsonResponse
    {
        $workshopMaterialTotals = ArtistWorkOrderMaterial::query()
            ->join('products', 'products.id', '=', 'artist_work_order_materials.product_id')
            ->selectRaw(
                'products.product_type,
                SUM(artist_work_order_materials.issued_quantity) as issued,
                SUM(artist_work_order_materials.returned_quantity) as returned,
                SUM(artist_work_order_materials.used_quantity) as used,
                SUM(artist_work_order_materials.waste_quantity) as waste,
                ROUND(SUM(artist_work_order_materials.issued_quantity
                    - artist_work_order_materials.returned_quantity
                    - artist_work_order_materials.used_quantity
                    - artist_work_order_materials.waste_quantity), 3) as outstanding',
            )
            ->groupBy('products.product_type')
            ->get()
            ->keyBy('product_type');

        $silver = $workshopMaterialTotals->get('silver');
        $gemstones = $workshopMaterialTotals->get('gemstone');
        $silverAssignmentTotals = ArtistSilverAssignment::query()
            ->selectRaw(
                'SUM(issued_quantity) as issued,
                SUM(returned_quantity) as returned,
                SUM(used_quantity) as used,
                SUM(waste_quantity) as waste,
                ROUND(SUM(issued_quantity - returned_quantity - used_quantity - waste_quantity), 3) as outstanding',
            )
            ->first();

        return response()->json([
            'data' => [
                'inventory_items' => Product::query()->count(),
                'low_stock_items' => Product::query()
                    ->whereColumn('quantity', '<=', 'low_stock_threshold')
                    ->where('low_stock_threshold', '>', 0)
                    ->count(),
                'silver_stock_grams' => (float) Product::query()->where('product_type', 'silver')->sum('quantity'),
                'gemstone_stock_carats' => (float) Product::query()->where('product_type', 'gemstone')->sum('quantity'),
                'active_orders' => ManufacturingOrder::query()->whereIn('status', ['pending', 'in_progress'])->count(),
                'completed_orders' => ManufacturingOrder::query()->where('status', 'completed')->count(),
                'active_artists' => Artist::query()->where('is_active', true)->count(),
                'active_artist_work_orders' => ArtistWorkOrder::query()
                    ->whereIn('status', ['pending', 'issued', 'in_progress'])
                    ->count(),
                'completed_artist_work_orders' => ArtistWorkOrder::query()
                    ->where('status', 'completed')
                    ->count(),
                'silver_issued_to_artists_grams' => (float) ($silver?->issued ?? 0) + (float) ($silverAssignmentTotals->issued ?? 0),
                'silver_returned_by_artists_grams' => (float) ($silver?->returned ?? 0) + (float) ($silverAssignmentTotals->returned ?? 0),
                'silver_used_by_artists_grams' => (float) ($silver?->used ?? 0) + (float) ($silverAssignmentTotals->used ?? 0),
                'silver_wasted_by_artists_grams' => (float) ($silver?->waste ?? 0) + (float) ($silverAssignmentTotals->waste ?? 0),
                'silver_held_by_artists_grams' => (float) ($silver?->outstanding ?? 0) + (float) ($silverAssignmentTotals->outstanding ?? 0),
                'gemstones_issued_to_artists_carats' => (float) ($gemstones?->issued ?? 0),
                'gemstones_returned_by_artists_carats' => (float) ($gemstones?->returned ?? 0),
                'gemstones_used_by_artists_carats' => (float) ($gemstones?->used ?? 0),
                'gemstones_wasted_by_artists_carats' => (float) ($gemstones?->waste ?? 0),
                'gemstones_held_by_artists_carats' => (float) ($gemstones?->outstanding ?? 0),
                'recent_artist_work_orders' => ArtistWorkOrder::query()
                    ->with('artist:id,name')
                    ->latest('id')
                    ->limit(5)
                    ->get([
                        'id',
                        'artist_id',
                        'order_number',
                        'design_name',
                        'quantity_ordered',
                        'quantity_completed',
                        'status',
                        'due_date',
                    ]),
                'stock_by_type' => Product::query()
                    ->select('product_type', DB::raw('COUNT(*) as item_count'))
                    ->groupBy('product_type')
                    ->pluck('item_count', 'product_type'),
                'low_stock' => Product::query()
                    ->whereColumn('quantity', '<=', 'low_stock_threshold')
                    ->where('low_stock_threshold', '>', 0)
                    ->orderBy('quantity')
                    ->limit(5)
                    ->get(['id', 'sku', 'name', 'quantity', 'unit']),
                'recent_orders' => ManufacturingOrder::query()
                    ->latest()
                    ->limit(5)
                    ->get(['id', 'order_number', 'product_name', 'quantity', 'status', 'due_date']),
            ],
        ]);
    }
}
