<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Artist;
use App\Models\ArtistLabourEntry;
use App\Models\ArtistSilverAssignment;
use App\Models\ArtistWorkOrder;
use App\Models\StockMovement;
use Illuminate\Http\JsonResponse;

class ArtistSilverReportController extends Controller
{
    /** Show each worker's silver balance and silver used by job. */
    public function __invoke(): JsonResponse
    {
        $artists = Artist::query()->orderBy('name')->get(['id', 'name', 'is_active']);
        $assignments = ArtistSilverAssignment::query()
            ->get(['id', 'artist_id', 'issued_quantity', 'returned_quantity', 'used_quantity', 'waste_quantity']);
        $assignmentsByArtist = $assignments->groupBy('artist_id');
        $assignmentsById = $assignments
            ->keyBy('id');
        $orders = ArtistWorkOrder::query()
            ->with([
                'artist:id,name',
                'materials.product:id,name,product_type,unit',
            ])
            ->orderByDesc('id')
            ->get();
        $singleOrderIdByArtist = $orders
            ->groupBy('artist_id')
            ->map(fn ($artistOrders) => $artistOrders->count() === 1 ? $artistOrders->first()->id : null);
        $orderIdByArtistCompletionTime = $orders
            ->filter(fn (ArtistWorkOrder $order) => $order->completed_at !== null)
            ->mapWithKeys(fn (ArtistWorkOrder $order) => [
                $order->artist_id.'|'.$order->completed_at->format('Y-m-d H:i:s') => $order->id,
            ]);
        $resolveMovementOrderId = function (StockMovement $movement) use (
            $orderIdByArtistCompletionTime,
            $singleOrderIdByArtist,
        ) {
            $completionTime = $movement->created_at?->format('Y-m-d H:i:s');

            return $movement->artist_work_order_id
                ?? $movement->artistWorkOrderMaterial?->artist_work_order_id
                ?? ($completionTime
                    ? $orderIdByArtistCompletionTime->get($movement->artist_id.'|'.$completionTime)
                    : null)
                ?? $singleOrderIdByArtist->get($movement->artist_id);
        };

        $assignmentUsageByOrder = [];
        $assignmentIdsByOrder = [];
        $assignmentUsage = StockMovement::query()
            ->where('movement_type', 'artist_use')
            ->whereNotNull('artist_silver_assignment_id')
            ->with('artistWorkOrderMaterial:id,artist_work_order_id')
            ->get([
                'artist_id',
                'artist_work_order_id',
                'artist_work_order_material_id',
                'artist_silver_assignment_id',
                'material_quantity',
                'description',
                'created_at',
            ]);

        foreach ($assignmentUsage as $movement) {
            $orderId = $resolveMovementOrderId($movement);
            if (! $orderId) {
                continue;
            }

            $used = $movement->material_quantity !== null
                ? (float) $movement->material_quantity
                : $this->quantityFromDescription($movement->description);

            $assignmentUsageByOrder[$orderId] =
                ($assignmentUsageByOrder[$orderId] ?? 0) + $used;
            $assignmentIdsByOrder[$orderId][$movement->artist_silver_assignment_id] = true;
        }

        $reconciledAtByOrder = StockMovement::query()
            ->whereIn('movement_type', ['artist_return', 'artist_use', 'artist_waste'])
            ->with('artistWorkOrderMaterial:id,artist_work_order_id')
            ->latest('created_at')
            ->get(['artist_id', 'artist_work_order_id', 'artist_work_order_material_id', 'created_at'])
            ->reduce(function (array $dates, StockMovement $movement) use ($resolveMovementOrderId) {
                $orderId = $resolveMovementOrderId($movement);

                if ($orderId && ! array_key_exists($orderId, $dates)) {
                    $dates[$orderId] = $movement->created_at?->toISOString();
                }

                return $dates;
            }, []);

        $materialTotalsByArtist = [];
        $jobs = $orders->map(function (ArtistWorkOrder $order) use ($assignmentUsageByOrder, $assignmentIdsByOrder, $assignmentsById, $reconciledAtByOrder, &$materialTotalsByArtist) {
            $silverMaterials = $order->materials->filter(fn ($material) => $material->product->product_type === 'silver');
            $stoneMaterials = $order->materials->filter(fn ($material) => $material->product->product_type === 'gemstone');
            $assignmentIssued = collect(array_keys($assignmentIdsByOrder[$order->id] ?? []))
                ->sum(fn ($assignmentId) => (float) ($assignmentsById->get($assignmentId)?->issued_quantity ?? 0));
            $returned = (float) $silverMaterials->sum('returned_quantity');
            $used = (float) $silverMaterials->sum('used_quantity');
            $waste = (float) $silverMaterials->sum('waste_quantity');
            $assignmentUsed = (float) ($assignmentUsageByOrder[$order->id] ?? 0);
            $used += $assignmentUsed;
            $issued = max(
                (float) $silverMaterials->sum('issued_quantity') + $assignmentIssued,
                $returned + $used + $waste,
            );
            $returnMaterial = $order->materials->firstWhere('product_id', $order->stone_product_id)
                ?? $order->materials->first(fn ($material) => (float) $material->returned_quantity > 0);

            foreach ([
                'issued' => (float) $silverMaterials->sum('issued_quantity'),
                'returned' => $returned,
                'used' => (float) $silverMaterials->sum('used_quantity'),
                'waste' => $waste,
            ] as $key => $quantity) {
                $materialTotalsByArtist[$order->artist_id][$key] =
                    ($materialTotalsByArtist[$order->artist_id][$key] ?? 0) + $quantity;
            }

            return [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'challan_number' => $order->challan_number,
                'item_name' => trim($order->design_name) !== '' ? $order->design_name : 'Unnamed item',
                'stone_name' => $order->stone_name,
                'item_shape' => $order->item_shape,
                'quantity_ordered' => $order->quantity_ordered,
                'status' => $order->status,
                'artist_id' => $order->artist_id,
                'artist_name' => $order->artist->name,
                'silver_assignment_id' => collect(array_keys($assignmentIdsByOrder[$order->id] ?? []))->last(),
                'reconciled_at' => $reconciledAtByOrder[$order->id] ?? null,
                'silver_issued' => $issued,
                'silver_returned' => $returned,
                'silver_used' => $used,
                'stone_issued_weight' => (float) $stoneMaterials->sum('issued_quantity'),
                'silver_waste' => $waste,
                'return_weight' => (float) ($returnMaterial?->returned_quantity ?? 0),
                'return_unit' => $returnMaterial?->product->unit,
            ];
        })->filter(fn (array $job) => (
            $job['status'] === 'completed'
            || $job['reconciled_at'] !== null
            || $job['silver_issued'] > 0
            || $job['silver_returned'] > 0
            || $job['silver_used'] > 0
            || $job['silver_waste'] > 0
            || $job['return_weight'] > 0
        ))->values();

        $workers = $artists->map(function (Artist $artist) use (
            $assignmentsByArtist,
            $materialTotalsByArtist,
        ) {
            $assignments = $assignmentsByArtist->get($artist->id, collect());
            $materials = $materialTotalsByArtist[$artist->id] ?? [];
            $issued = (float) $assignments->sum('issued_quantity') + (float) ($materials['issued'] ?? 0);
            $returned = (float) $assignments->sum('returned_quantity') + (float) ($materials['returned'] ?? 0);
            $used = (float) $assignments->sum('used_quantity')
                + (float) ($materials['used'] ?? 0);
            $waste = (float) $assignments->sum('waste_quantity') + (float) ($materials['waste'] ?? 0);

            return [
                'id' => $artist->id,
                'name' => $artist->name,
                'is_active' => $artist->is_active,
                'silver_issued' => $issued,
                'silver_returned' => $returned,
                'silver_used' => $used,
                'silver_waste' => $waste,
                'silver_remaining' => max(0, $issued - $returned - $used - $waste),
            ];
        })->values();

        $labourEntries = ArtistLabourEntry::query()
            ->orderBy('entry_date')
            ->orderBy('id')
            ->get();
        $labourByChallan = $labourEntries->groupBy('challan_number');
        $workerBalances = $workers->keyBy('id');
        $totalChallanUseByArtist = $jobs->groupBy('artist_id')
            ->map(fn ($artistJobs) => (float) $artistJobs->sum('silver_used'));
        $balances = $workerBalances->mapWithKeys(fn (array $worker) => [
            $worker['id'] => (float) $worker['silver_remaining']
                + (float) $totalChallanUseByArtist->get($worker['id'], 0)
                + (float) $worker['silver_waste'],
        ])->all();
        $challanSummaries = [];
        $jobs->sortBy('id')->groupBy(fn (array $job) => $job['artist_id'].'|'.($job['challan_number'] ?: 'No challan number'))
            ->each(function ($challanJobs) use (&$balances, &$challanSummaries, $labourByChallan) {
                $firstJob = $challanJobs->first();
                $artistId = $firstJob['artist_id'];
                $challanNumber = $firstJob['challan_number'] ?: 'No challan number';
                $lastBalance = (float) ($balances[$artistId] ?? 0);
                $used = (float) $challanJobs->sum('silver_used');
                $stoneIssuedWeight = (float) $challanJobs->sum('stone_issued_weight');
                $currentBalance = max(0, $lastBalance - $used);
                $balances[$artistId] = $currentBalance;

                $entries = $labourByChallan->get($challanNumber, collect());
                $recent = $entries->last();
                $challanSummaries[] = [
                    'artist_id' => $artistId,
                    'artist_name' => $firstJob['artist_name'],
                    'challan_number' => $challanNumber,
                    'last_silver_balance' => $lastBalance,
                    'silver_used' => $used,
                    'stone_issued_weight' => $stoneIssuedWeight,
                    'current_silver_balance' => $currentBalance,
                    'last_labour_amount' => (float) ($entries->count() > 1 ? $entries->slice(-2)->first()?->labour_amount : 0),
                    'recent_labour_amount' => (float) ($recent?->labour_amount ?? 0),
                    'total_labour' => (float) $entries->sum('labour_amount'),
                    'payments' => $entries->map(fn (ArtistLabourEntry $entry) => [
                        'amount' => (float) $entry->payment_amount,
                        'date' => $entry->entry_date?->format('Y-m-d'),
                    ])->values(),
                ];
            });

        return response()->json(['data' => ['workers' => $workers, 'jobs' => $jobs, 'challans' => $challanSummaries]]);
    }

    private function quantityFromDescription(string $description): float
    {
        if (preg_match('/Used in the finished piece\s+([0-9]+(?:\.[0-9]{1,3})?)\s+g\s+on\s+/i', $description, $matches)) {
            return (float) $matches[1];
        }

        // Older reconciliation movements may not have material_quantity populated.
        // Keep their signed adjustment in the per-job total when reading history.
        return preg_match('/Reconciliation updated silver use by\s+([+-]?[0-9]+(?:\.[0-9]{1,3})?)\s+g\s+on\s+/i', $description, $matches)
            ? (float) $matches[1]
            : 0;
    }
}
