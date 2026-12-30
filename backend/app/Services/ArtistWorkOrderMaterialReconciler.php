<?php

namespace App\Services;

use App\Models\ArtistSilverAssignment;
use App\Models\ArtistWorkOrder;
use App\Models\ArtistWorkOrderMaterial;
use App\Models\Product;
use App\Models\StockMovement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ArtistWorkOrderMaterialReconciler
{
    /** Validate and reconcile returned, used, and wasted material in one transaction. */
    public function reconcileMaterial(
        Request $request,
        ArtistWorkOrder $artistWorkOrder,
        ArtistWorkOrderMaterial $material,
    ): JsonResponse {
        $validated = $request->validate([
            'status' => ['sometimes', 'required', Rule::in(['pending', 'issued', 'completed'])],
            'quantity_completed' => ['required_if:status,completed', 'integer', 'min:1', 'max:1000000'],
            'returned_quantity' => ['sometimes', 'required', 'numeric', 'decimal:0,3', 'gt:0', 'max:999999999'],
            'used_quantity' => ['sometimes', 'required', 'numeric', 'decimal:0,3', 'gt:0', 'max:999999999'],
            'finished_weight' => [
                'sometimes',
                'required',
                'numeric',
                'decimal:0,3',
                'gt:0',
                'max:999999999',
            ],
            'silver_assignment_id' => [
                'sometimes',
                'required',
                'integer',
                'exists:artist_silver_assignments,id',
            ],
            'returned_stone_weight' => [
                'sometimes',
                'required',
                'numeric',
                'decimal:0,3',
                'gt:0',
                'max:999999999',
            ],
            'waste_quantity' => ['sometimes', 'required', 'numeric', 'decimal:0,3', 'gt:0', 'max:999999999'],
        ]);

        if (array_diff_key($validated, ['status' => true, 'quantity_completed' => true]) === []) {
            throw ValidationException::withMessages([
                'quantity' => ['Enter a return, used quantity, or waste quantity.'],
            ]);
        }

        $updated = DB::transaction(function () use ($artistWorkOrder, $material, $validated, $request) {
            $order = ArtistWorkOrder::query()
                ->lockForUpdate()
                ->findOrFail($artistWorkOrder->id);

            if ($order->status === 'completed') {
                throw ValidationException::withMessages([
                    'status' => ['Material on a completed work order can no longer be changed.'],
                ]);
            }

            $lockedMaterial = ArtistWorkOrderMaterial::query()
                ->where('artist_work_order_id', $order->id)
                ->lockForUpdate()
                ->findOrFail($material->id);
            $product = Product::query()
                ->lockForUpdate()
                ->findOrFail($lockedMaterial->product_id);
            $isSilverMaterial = $product->product_type === 'silver';
            $isJobStoneMaterial = $order->stone_product_id !== null
                && (int) $lockedMaterial->product_id === (int) $order->stone_product_id;
            $hasFinishedWeight = array_key_exists('finished_weight', $validated);
            $hasSilverAssignment = array_key_exists('silver_assignment_id', $validated);
            $hasReturnedStoneWeight = array_key_exists('returned_stone_weight', $validated);
            $silverAssignment = null;
            $silverAssignmentProduct = null;

            if ($hasSilverAssignment && ! $hasFinishedWeight) {
                throw ValidationException::withMessages([
                    'finished_weight' => ['Enter Total Weight to reconcile a silver assignment.'],
                ]);
            }

            if ($hasSilverAssignment) {
                $silverAssignment = ArtistSilverAssignment::query()
                    ->lockForUpdate()
                    ->findOrFail($validated['silver_assignment_id']);

                if ((int) $silverAssignment->artist_id !== (int) $order->artist_id) {
                    throw ValidationException::withMessages([
                        'silver_assignment_id' => ['Choose a silver assignment belonging to this work order’s worker.'],
                    ]);
                }

                $silverAssignmentProduct = Product::query()
                    ->lockForUpdate()
                    ->findOrFail($silverAssignment->product_id);

                if ($silverAssignmentProduct->product_type !== 'silver') {
                    throw ValidationException::withMessages([
                        'silver_assignment_id' => ['The selected worker assignment is not a silver item.'],
                    ]);
                }
            }

            if (
                $hasFinishedWeight
                && array_key_exists('used_quantity', $validated)
                && $isSilverMaterial
            ) {
                throw ValidationException::withMessages([
                    'finished_weight' => ['Enter the finished jewellery weight instead of a separate silver-used amount.'],
                ]);
            }

            if ($hasReturnedStoneWeight && ! $isSilverMaterial && ! $isJobStoneMaterial) {
                throw ValidationException::withMessages([
                    'returned_stone_weight' => ['Returned stones require reconciling silver or this job’s gemstone.'],
                ]);
            }

            if (
                $isJobStoneMaterial
                && $hasReturnedStoneWeight
                && array_key_exists('returned_quantity', $validated)
            ) {
                throw ValidationException::withMessages([
                    'returned_stone_weight' => ['Enter the stone return once, using the returned stone weight field.'],
                ]);
            }

            $stoneMaterial = null;
            $stoneProduct = null;
            $returnedStoneTotalMilli = 0;
            $returnedStoneMilli = 0;
            $calculatedSilverMaterial = null;
            $calculatedSilverProduct = null;
            $calculatedSilverUsedMilli = null;
            $calculatedStoneUsedMilli = 0;
            $calculatedSilverReturnMilli = 0;
            $calculatedSilverReturnedTotalMilli = null;

            if ($hasFinishedWeight || $hasReturnedStoneWeight) {
                if ($hasReturnedStoneWeight && ! $order->stone_product_id) {
                    throw ValidationException::withMessages([
                        'returned_stone_weight' => ['This job has no gemstone to return.'],
                    ]);
                }

                if ($order->stone_product_id) {
                    $stoneMaterial = $isJobStoneMaterial
                        ? $lockedMaterial
                        : ArtistWorkOrderMaterial::query()
                            ->where('artist_work_order_id', $order->id)
                            ->where('product_id', $order->stone_product_id)
                            ->lockForUpdate()
                            ->first();

                    if (! $stoneMaterial && $hasReturnedStoneWeight) {
                        throw ValidationException::withMessages([
                            'returned_stone_weight' => ['No issued gemstone material was found for this job.'],
                        ]);
                    }

                    if ($stoneMaterial) {
                        $stoneProduct = $isJobStoneMaterial
                            ? $product
                            : Product::query()
                                ->lockForUpdate()
                                ->findOrFail($order->stone_product_id);
                        $returnedStoneTotalMilli = $this->toMilli($stoneMaterial->returned_quantity);

                        if ($hasReturnedStoneWeight) {
                            $returnedStoneMilli = $this->toMilli($validated['returned_stone_weight']);
                            $stoneOutstandingMilli = $this->toMilli($stoneMaterial->issued_quantity)
                                - $returnedStoneTotalMilli
                                - $this->toMilli($stoneMaterial->used_quantity)
                                - $this->toMilli($stoneMaterial->waste_quantity);

                            if ($returnedStoneMilli > $stoneOutstandingMilli) {
                                throw ValidationException::withMessages([
                                    'returned_stone_weight' => ['Returned stone weight cannot exceed the gemstone amount still assigned to the worker.'],
                                ]);
                            }

                            $returnedStoneTotalMilli += $returnedStoneMilli;

                            $stoneIssuedMilli = $stoneMaterial
                                ? $this->toMilli($stoneMaterial->issued_quantity)
                                : 0;

                            if ($returnedStoneTotalMilli > $stoneIssuedMilli) {
                                throw ValidationException::withMessages([
                                    'returned_stone_weight' => ['Returned stone weight cannot exceed the job\'s original stone weight.'],
                                ]);
                            }
                        }
                    }
                }
            }

            if ($hasFinishedWeight) {
                $stoneIssuedMilli = $stoneMaterial
                    ? $this->toMilli($stoneMaterial->issued_quantity)
                    : 0;
                $stoneWeightMilli = max(0, $stoneIssuedMilli - $returnedStoneTotalMilli);
                if ($stoneMaterial) {
                    $stoneWasteMilli = $this->toMilli($stoneMaterial->waste_quantity);
                    if ($isJobStoneMaterial && array_key_exists('waste_quantity', $validated)) {
                        $stoneWasteMilli += $this->toMilli($validated['waste_quantity']);
                    }
                    $stoneWeightMilli = max(0, $stoneWeightMilli - $stoneWasteMilli);
                    $previousStoneUsedMilli = $this->toMilli($stoneMaterial->used_quantity);

                    if ($previousStoneUsedMilli > $stoneWeightMilli) {
                        throw ValidationException::withMessages([
                            'finished_weight' => ['Retained stone weight cannot be less than stone already recorded as used.'],
                        ]);
                    }

                    $calculatedStoneUsedMilli = $stoneWeightMilli - $previousStoneUsedMilli;

                    if ($isJobStoneMaterial && array_key_exists('used_quantity', $validated)) {
                        throw ValidationException::withMessages([
                            'finished_weight' => ['Enter Total Weight instead of a separate stone-used amount.'],
                        ]);
                    }

                    if ($isJobStoneMaterial && $calculatedStoneUsedMilli > 0) {
                        $validated['used_quantity'] = $this->fromMilli($calculatedStoneUsedMilli);
                    }
                }
                // These fields are entered in the same unit; calculate by value only.
                $silverUsedMilli = $this->toMilli($validated['finished_weight']) - $stoneWeightMilli;

                if ($silverUsedMilli <= 0) {
                    throw ValidationException::withMessages([
                        'finished_weight' => ['Total Weight must be greater than the stone weight.'],
                    ]);
                }

                if ($silverAssignment) {
                    $calculatedSilverProduct = $silverAssignmentProduct;
                    $calculatedSilverUsedMilli = $silverUsedMilli;
                } elseif ($isSilverMaterial) {
                    $validated['used_quantity'] = $this->fromMilli($silverUsedMilli);
                    unset($validated['finished_weight']);
                    $calculatedSilverMaterial = $lockedMaterial;
                    $calculatedSilverProduct = $product;
                    $calculatedSilverUsedMilli = $silverUsedMilli;
                } else {
                    $silverMaterials = ArtistWorkOrderMaterial::query()
                        ->where('artist_work_order_id', $order->id)
                        ->whereHas('product', fn ($query) => $query->where('product_type', 'silver'))
                        ->lockForUpdate()
                        ->get();

                    if ($silverMaterials->isEmpty()) {
                        throw ValidationException::withMessages([
                            'finished_weight' => ['Select the silver assignment issued to this worker to calculate silver used from finished weight.'],
                        ]);
                    }

                    if ($silverMaterials->count() > 1) {
                        throw ValidationException::withMessages([
                            'finished_weight' => ['Select a silver assignment or reconcile the silver material that should receive the calculated use.'],
                        ]);
                    }

                    $calculatedSilverMaterial = $silverMaterials->first();
                    $calculatedSilverProduct = Product::query()
                        ->lockForUpdate()
                        ->findOrFail($calculatedSilverMaterial->product_id);
                    $calculatedSilverUsedMilli = $silverUsedMilli;
                }
            }

            $totalAccountedMilli = $this->toMilli($lockedMaterial->returned_quantity)
                + $this->toMilli($lockedMaterial->used_quantity)
                + $this->toMilli($lockedMaterial->waste_quantity);

            if ($isJobStoneMaterial && $returnedStoneMilli > 0) {
                $totalAccountedMilli += $returnedStoneMilli;
            }

            $newQuantities = [];

            foreach (
                [
                'returned_quantity' => ['column' => 'returned_quantity', 'label' => 'artist_return', 'movement' => 'artist_return'],
                'used_quantity' => ['column' => 'used_quantity', 'label' => 'artist_use', 'movement' => 'artist_use'],
                'waste_quantity' => ['column' => 'waste_quantity', 'label' => 'artist_waste', 'movement' => 'artist_waste'],
            ] as $field => $definition) {
                if (! array_key_exists($field, $validated)) {
                    continue;
                }

                $quantityMilli = $this->toMilli($validated[$field]);
                $totalAccountedMilli += $quantityMilli;
                $newQuantities[$definition['column']] = $this->fromMilli(
                    $this->toMilli($lockedMaterial->{$definition['column']}) + $quantityMilli,
                );
            }

            $issuedMilli = $this->toMilli($lockedMaterial->issued_quantity);

            if ($totalAccountedMilli > $issuedMilli) {
                throw ValidationException::withMessages([
                    'quantity' => ['Returned, used, and wasted material cannot exceed the amount originally issued.'],
                ]);
            }

            if ($calculatedSilverMaterial && $calculatedSilverUsedMilli !== null) {
                $silverAccountedMilli = $this->toMilli($calculatedSilverMaterial->returned_quantity)
                    + $this->toMilli($calculatedSilverMaterial->used_quantity)
                    + $this->toMilli($calculatedSilverMaterial->waste_quantity)
                    + $calculatedSilverUsedMilli;
                $isCurrentSilverMaterial = $calculatedSilverMaterial->id === $lockedMaterial->id;

                if ($isCurrentSilverMaterial) {
                    $silverAccountedMilli += array_key_exists('returned_quantity', $validated)
                        ? $this->toMilli($validated['returned_quantity'])
                        : 0;
                    $silverAccountedMilli += array_key_exists('waste_quantity', $validated)
                        ? $this->toMilli($validated['waste_quantity'])
                        : 0;
                }

                if ($silverAccountedMilli > $this->toMilli($calculatedSilverMaterial->issued_quantity)) {
                    throw ValidationException::withMessages([
                        'finished_weight' => ['Calculated silver used cannot exceed the silver issued for this job.'],
                    ]);
                }

                $calculatedSilverReturnMilli = $this->toMilli($calculatedSilverMaterial->issued_quantity)
                    - $silverAccountedMilli;

                if ($isCurrentSilverMaterial) {
                    $calculatedSilverReturnedTotalMilli = $this->toMilli($calculatedSilverMaterial->returned_quantity)
                        + (array_key_exists('returned_quantity', $validated)
                            ? $this->toMilli($validated['returned_quantity'])
                            : 0)
                        + $calculatedSilverReturnMilli;
                    $newQuantities['returned_quantity'] = $this->fromMilli($calculatedSilverReturnedTotalMilli);
                } else {
                    $calculatedSilverReturnedTotalMilli = $this->toMilli($calculatedSilverMaterial->returned_quantity)
                        + $calculatedSilverReturnMilli;
                }
            }

            if ($stoneMaterial && ! $isJobStoneMaterial && $calculatedStoneUsedMilli > 0) {
                $stoneAccountedMilli = $this->toMilli($stoneMaterial->returned_quantity)
                    + $this->toMilli($stoneMaterial->used_quantity)
                    + $this->toMilli($stoneMaterial->waste_quantity)
                    + $returnedStoneMilli
                    + $calculatedStoneUsedMilli;

                if ($stoneAccountedMilli > $this->toMilli($stoneMaterial->issued_quantity)) {
                    throw ValidationException::withMessages([
                        'finished_weight' => ['Calculated retained stone weight cannot exceed the gemstone issued for this job.'],
                    ]);
                }
            }

            if ($silverAssignment && $calculatedSilverUsedMilli !== null) {
                $assignmentAccountedMilli = $this->toMilli($silverAssignment->returned_quantity)
                    + $this->toMilli($silverAssignment->used_quantity)
                    + $this->toMilli($silverAssignment->waste_quantity)
                    + $calculatedSilverUsedMilli;

                if ($assignmentAccountedMilli > $this->toMilli($silverAssignment->issued_quantity)) {
                    throw ValidationException::withMessages([
                        'finished_weight' => ['Calculated silver use cannot exceed the selected assignment’s outstanding silver.'],
                    ]);
                }

            }

            if ($hasReturnedStoneWeight) {
                if (! $stoneMaterial || ! $stoneProduct) {
                    throw ValidationException::withMessages([
                        'returned_stone_weight' => ['No gemstone material is available to return for this job.'],
                    ]);
                }

                $stoneMaterial->update([
                    'returned_quantity' => $this->fromMilli($returnedStoneTotalMilli),
                ]);
                $stoneStockMilli = $this->toMilli($stoneProduct->quantity) + $returnedStoneMilli;
                $stoneProduct->update(['quantity' => $this->fromMilli($stoneStockMilli)]);

                StockMovement::create([
                    'product_id' => $stoneProduct->id,
                    'user_id' => $request->user()->id,
                    'artist_id' => $order->artist_id,
                    'artist_work_order_id' => $order->id,
                    'artist_work_order_material_id' => $stoneMaterial->id,
                    'movement_type' => 'artist_return',
                    'quantity_change' => $this->fromMilli($returnedStoneMilli),
                    'quantity_after' => $this->fromMilli($stoneStockMilli),
                    'description' => sprintf(
                        'Returned by artist %.3f %s on %s',
                        $returnedStoneMilli / 1000,
                        $stoneProduct->unit,
                        $order->order_number,
                    ),
                ]);
            }

            $lockedMaterial->update($newQuantities);

            if ($stoneMaterial && ! $isJobStoneMaterial && $calculatedStoneUsedMilli > 0) {
                $stoneMaterial->update([
                    'used_quantity' => $this->fromMilli(
                        $this->toMilli($stoneMaterial->used_quantity) + $calculatedStoneUsedMilli,
                    ),
                ]);
            }

            if ($calculatedSilverMaterial && $calculatedSilverUsedMilli !== null) {
                if ($calculatedSilverMaterial->id !== $lockedMaterial->id) {
                    $calculatedSilverMaterial->update([
                        'used_quantity' => $this->fromMilli(
                            $this->toMilli($calculatedSilverMaterial->used_quantity) + $calculatedSilverUsedMilli,
                        ),
                        'returned_quantity' => $this->fromMilli($calculatedSilverReturnedTotalMilli),
                    ]);
                }

                StockMovement::create([
                    'product_id' => $calculatedSilverProduct->id,
                    'user_id' => $request->user()->id,
                    'artist_id' => $order->artist_id,
                    'artist_work_order_id' => $order->id,
                    'artist_work_order_material_id' => $calculatedSilverMaterial->id,
                    'movement_type' => 'artist_use',
                    'quantity_change' => '0.000',
                    'material_quantity' => $this->fromMilli($calculatedSilverUsedMilli),
                    'quantity_after' => $calculatedSilverProduct->quantity,
                    'description' => sprintf(
                        'Used in the finished piece %.3f %s on %s',
                        $calculatedSilverUsedMilli / 1000,
                        $calculatedSilverProduct->unit,
                        $order->order_number,
                    ),
                ]);
            }
//********************check here*************************** */
            if ($silverAssignment && $calculatedSilverUsedMilli !== null) {
                $silverAssignment->update([
                    'used_quantity' => $this->fromMilli(
                        $this->toMilli($silverAssignment->used_quantity) + $calculatedSilverUsedMilli,
                    ),
                ]);

                StockMovement::create([
                    'product_id' => $silverAssignmentProduct->id,
                    'user_id' => $request->user()->id,
                    'artist_id' => $order->artist_id,
                    'artist_work_order_id' => $order->id,
                    'artist_work_order_material_id' => $lockedMaterial->id,
                    'artist_silver_assignment_id' => $silverAssignment->id,
                    'movement_type' => 'artist_use',
                    'quantity_change' => '0.000',
                    'material_quantity' => $this->fromMilli($calculatedSilverUsedMilli),
                    'quantity_after' => $silverAssignmentProduct->quantity,
                    'description' => sprintf(
                        'Used in the finished piece %.3f %s on %s',
                        $calculatedSilverUsedMilli / 1000,
                        $silverAssignmentProduct->unit,
                        $order->order_number,
                    ),
                ]);

            }

            if ($calculatedSilverReturnMilli > 0 && $calculatedSilverProduct) {
                $silverStockMilli = $this->toMilli($calculatedSilverProduct->quantity)
                    + $calculatedSilverReturnMilli;
                $calculatedSilverProduct->update(['quantity' => $this->fromMilli($silverStockMilli)]);

                StockMovement::create([
                    'product_id' => $calculatedSilverProduct->id,
                    'user_id' => $request->user()->id,
                    'artist_id' => $order->artist_id,
                    'artist_work_order_id' => $order->id,
                    'artist_work_order_material_id' => $lockedMaterial->id,
                    'movement_type' => 'artist_return',
                    'quantity_change' => $this->fromMilli($calculatedSilverReturnMilli),
                    'quantity_after' => $this->fromMilli($silverStockMilli),
                    'description' => sprintf(
                        'Unused silver returned after finished-weight reconciliation %.3f %s on %s',
                        $calculatedSilverReturnMilli / 1000,
                        $calculatedSilverProduct->unit,
                        $order->order_number,
                    ),
                ]);
            }

            $product->refresh();
            $stockMilli = $this->toMilli($product->quantity);

            foreach ([
                'returned_quantity' => ['column' => 'returned_quantity', 'movement' => 'artist_return'],
                'used_quantity' => ['column' => 'used_quantity', 'movement' => 'artist_use'],
                'waste_quantity' => ['column' => 'waste_quantity', 'movement' => 'artist_waste'],
            ] as $field => $definition) {
                if (! array_key_exists($field, $validated)) {
                    continue;
                }

                $quantityMilli = $this->toMilli($validated[$field]);

                if ($definition['movement'] === 'artist_return') {
                    $stockMilli += $quantityMilli;
                    $product->update(['quantity' => $this->fromMilli($stockMilli)]);
                }

                StockMovement::create([
                    'product_id' => $product->id,
                    'user_id' => $request->user()->id,
                    'artist_id' => $order->artist_id,
                    'artist_work_order_id' => $order->id,
                    'artist_work_order_material_id' => $lockedMaterial->id,
                    'movement_type' => $definition['movement'],
                    'quantity_change' => $definition['movement'] === 'artist_return'
                        ? $this->fromMilli($quantityMilli)
                        : '0.000',
                    'material_quantity' => $definition['movement'] === 'artist_use' && $product->product_type === 'silver'
                        ? $this->fromMilli($quantityMilli)
                        : null,
                    'quantity_after' => $this->fromMilli($stockMilli),
                    'description' => sprintf(
                        '%s %.3f %s on %s',
                        match ($definition['movement']) {
                            'artist_return' => 'Returned by artist',
                            'artist_use' => 'Used in the finished piece',
                            default => 'Production waste recorded',
                        },
                        $quantityMilli / 1000,
                        $product->unit,
                        $order->order_number,
                    ),
                ]);
            }

            $this->applyReconciledStatus($order, $validated);

            return $lockedMaterial->fresh()->load('product:id,sku,name,product_type,unit,quantity');
        });

        return response()->json(['data' => $updated]);
    }

    /** Replace a work-order material's recorded reconciliation and its linked silver use. */
    public function updateMaterialReconciliation(
        Request $request,
        ArtistWorkOrder $artistWorkOrder,
        ArtistWorkOrderMaterial $material,
    ): JsonResponse {
        $validated = $request->validate([
            'status' => ['sometimes', 'required', Rule::in(['pending', 'issued', 'completed'])],
            'quantity_completed' => ['required_if:status,completed', 'integer', 'min:1', 'max:1000000'],
            'returned_quantity' => ['sometimes', 'required', 'numeric', 'decimal:0,3', 'min:0', 'max:999999999'],
            'returned_stone_weight' => ['sometimes', 'required', 'numeric', 'decimal:0,3', 'min:0', 'max:999999999'],
            'finished_weight' => ['sometimes', 'required', 'numeric', 'decimal:0,3', 'gt:0', 'max:999999999'],
            'silver_assignment_id' => ['sometimes', 'nullable', 'integer', 'exists:artist_silver_assignments,id'],
        ]);

        $updated = DB::transaction(function () use ($artistWorkOrder, $material, $validated, $request) {
            $order = ArtistWorkOrder::query()->lockForUpdate()->findOrFail($artistWorkOrder->id);
            if ($order->status === 'completed') {
                throw ValidationException::withMessages([
                    'status' => ['Material on a completed work order can no longer be changed.'],
                ]);
            }

            $lockedMaterial = ArtistWorkOrderMaterial::query()
                ->where('artist_work_order_id', $order->id)
                ->lockForUpdate()
                ->findOrFail($material->id);
            $product = Product::query()->lockForUpdate()->findOrFail($lockedMaterial->product_id);
            $isJobStoneMaterial = $order->stone_product_id !== null
                && (int) $lockedMaterial->product_id === (int) $order->stone_product_id;
            $returnField = $isJobStoneMaterial ? 'returned_stone_weight' : 'returned_quantity';

            if (! array_key_exists($returnField, $validated)) {
                throw ValidationException::withMessages([
                    $returnField => ['Enter the corrected return weight.'],
                ]);
            }

            $oldReturnMilli = $this->toMilli($lockedMaterial->returned_quantity);
            $newReturnMilli = $this->toMilli($validated[$returnField]);
            $alreadyUsedMilli = $this->toMilli($lockedMaterial->used_quantity);
            $wasteMilli = $this->toMilli($lockedMaterial->waste_quantity);
            $willRecalculateMaterialUse = array_key_exists('finished_weight', $validated)
                && ($isJobStoneMaterial || ($product->product_type === 'silver' && empty($validated['silver_assignment_id'])));
            if (
                $newReturnMilli + $wasteMilli + ($willRecalculateMaterialUse ? 0 : $alreadyUsedMilli)
                > $this->toMilli($lockedMaterial->issued_quantity)
            ) {
                throw ValidationException::withMessages([
                    $returnField => ['Return, used, and wasted weight cannot exceed the amount issued for this job.'],
                ]);
            }
            $returnDeltaMilli = $newReturnMilli - $oldReturnMilli;
            $productStockMilli = $this->toMilli($product->quantity) + $returnDeltaMilli;
            if ($productStockMilli < 0) {
                throw ValidationException::withMessages([
                    $returnField => ['The corrected return would reduce warehouse stock below zero.'],
                ]);
            }

            if ($returnDeltaMilli !== 0) {
                $product->update(['quantity' => $this->fromMilli($productStockMilli)]);
                StockMovement::create([
                    'product_id' => $product->id,
                    'user_id' => $request->user()->id,
                    'artist_id' => $order->artist_id,
                    'artist_work_order_id' => $order->id,
                    'artist_work_order_material_id' => $lockedMaterial->id,
                    'movement_type' => 'artist_return',
                    'quantity_change' => $this->fromMilli($returnDeltaMilli),
                    'quantity_after' => $this->fromMilli($productStockMilli),
                    'description' => sprintf(
                        'Reconciliation return corrected by %.3f %s on %s',
                        abs($returnDeltaMilli) / 1000,
                        $product->unit,
                        $order->order_number,
                    ),
                ]);
            }

            $lockedMaterial->update(['returned_quantity' => $this->fromMilli($newReturnMilli)]);
            $stoneMaterial = $order->stone_product_id
                ? ArtistWorkOrderMaterial::query()
                    ->where('artist_work_order_id', $order->id)
                    ->where('product_id', $order->stone_product_id)
                    ->lockForUpdate()
                    ->first()
                : null;
            $stoneRemainingMilli = 0;

            if ($stoneMaterial) {
                $stoneReturnMilli = $stoneMaterial->id === $lockedMaterial->id
                    ? $newReturnMilli
                    : $this->toMilli($stoneMaterial->returned_quantity);
                $stoneRemainingMilli = max(
                    0,
                    $this->toMilli($stoneMaterial->issued_quantity)
                        - $stoneReturnMilli
                        - $this->toMilli($stoneMaterial->waste_quantity),
                );

                if ($stoneReturnMilli + $stoneRemainingMilli + $this->toMilli($stoneMaterial->waste_quantity)
                    > $this->toMilli($stoneMaterial->issued_quantity)) {
                    throw ValidationException::withMessages([
                        'returned_stone_weight' => ['Return, retained, and wasted stone cannot exceed the amount issued for this job.'],
                    ]);
                }

                if (array_key_exists('finished_weight', $validated)) {
                    $stoneMaterial->update(['used_quantity' => $this->fromMilli($stoneRemainingMilli)]);
                }
            }

            if (array_key_exists('finished_weight', $validated)) {
                $silverUsedMilli = $this->toMilli($validated['finished_weight']) - $stoneRemainingMilli;
                if ($silverUsedMilli <= 0) {
                    throw ValidationException::withMessages([
                        'finished_weight' => ['Total Weight must be greater than the remaining stone weight.'],
                    ]);
                }

                if (! empty($validated['silver_assignment_id'])) {
                    $assignment = ArtistSilverAssignment::query()
                        ->lockForUpdate()
                        ->findOrFail($validated['silver_assignment_id']);
                    if ((int) $assignment->artist_id !== (int) $order->artist_id) {
                        throw ValidationException::withMessages([
                            'silver_assignment_id' => ['Choose a silver assignment belonging to this work order’s worker.'],
                        ]);
                    }

                    $assignmentProduct = Product::query()->lockForUpdate()->findOrFail($assignment->product_id);
                    $oldUsageMilli = StockMovement::query()
                        ->where('movement_type', 'artist_use')
                        ->where('artist_work_order_id', $order->id)
                        ->where('artist_silver_assignment_id', $assignment->id)
                        ->where('artist_work_order_material_id', $lockedMaterial->id)
                        ->get(['material_quantity', 'description'])
                        ->sum(fn (StockMovement $movement) => $movement->material_quantity !== null
                            ? $this->toMilli($movement->material_quantity)
                            : $this->descriptionQuantityToMilli($movement->description));
                    if ($oldUsageMilli === 0) {
                        $oldUsageMilli = StockMovement::query()
                            ->where('movement_type', 'artist_use')
                            ->where('artist_work_order_id', $order->id)
                            ->where('artist_silver_assignment_id', $assignment->id)
                            ->get(['material_quantity', 'description'])
                            ->sum(fn (StockMovement $movement) => $movement->material_quantity !== null
                                ? $this->toMilli($movement->material_quantity)
                                : $this->descriptionQuantityToMilli($movement->description));
                    }
                    $usageDeltaMilli = $silverUsedMilli - $oldUsageMilli;
                    $newAssignmentUsedMilli = $this->toMilli($assignment->used_quantity) + $usageDeltaMilli;
                    $assignmentAccountedMilli = $this->toMilli($assignment->returned_quantity)
                        + $newAssignmentUsedMilli
                        + $this->toMilli($assignment->waste_quantity);

                    if ($newAssignmentUsedMilli < 0 || $assignmentAccountedMilli > $this->toMilli($assignment->issued_quantity)) {
                        throw ValidationException::withMessages([
                            'finished_weight' => ['Calculated silver use cannot exceed the selected assignment’s outstanding silver.'],
                        ]);
                    }

                    $assignment->update(['used_quantity' => $this->fromMilli($newAssignmentUsedMilli)]);
                    if ($usageDeltaMilli !== 0) {
                        StockMovement::create([
                            'product_id' => $assignmentProduct->id,
                            'user_id' => $request->user()->id,
                            'artist_id' => $order->artist_id,
                            'artist_work_order_id' => $order->id,
                            'artist_work_order_material_id' => $lockedMaterial->id,
                            'artist_silver_assignment_id' => $assignment->id,
                            'movement_type' => 'artist_use',
                            'quantity_change' => '0.000',
                            'material_quantity' => $this->fromMilli($usageDeltaMilli),
                            'quantity_after' => $assignmentProduct->quantity,
                            'description' => sprintf(
                                'Reconciliation updated silver use by %+.3f g on %s',
                                $usageDeltaMilli / 1000,
                                $order->order_number,
                            ),
                        ]);
                    }
                } else {
                    $silverMaterials = ArtistWorkOrderMaterial::query()
                        ->where('artist_work_order_id', $order->id)
                        ->whereHas('product', fn ($query) => $query->where('product_type', 'silver'))
                        ->lockForUpdate()
                        ->get();
                    if ($silverMaterials->count() !== 1) {
                        throw ValidationException::withMessages([
                            'silver_assignment_id' => ['Select the worker silver assignment used for this reconciliation.'],
                        ]);
                    }

                    $silverMaterial = $silverMaterials->first();
                    $silverProduct = Product::query()->lockForUpdate()->findOrFail($silverMaterial->product_id);
                    $newSilverReturnMilli = $this->toMilli($silverMaterial->issued_quantity)
                        - $silverUsedMilli
                        - $this->toMilli($silverMaterial->waste_quantity);
                    if ($newSilverReturnMilli < 0) {
                        throw ValidationException::withMessages([
                            'finished_weight' => ['Calculated silver use cannot exceed the silver issued for this job.'],
                        ]);
                    }

                    $silverReturnDeltaMilli = $newSilverReturnMilli - $this->toMilli($silverMaterial->returned_quantity);
                    $silverProductStockMilli = $this->toMilli($silverProduct->quantity) + $silverReturnDeltaMilli;
                    if ($silverProductStockMilli < 0) {
                        throw ValidationException::withMessages([
                            'finished_weight' => ['The corrected silver return would reduce warehouse stock below zero.'],
                        ]);
                    }
                    $silverMaterial->update([
                        'used_quantity' => $this->fromMilli($silverUsedMilli),
                        'returned_quantity' => $this->fromMilli($newSilverReturnMilli),
                    ]);
                    if ($silverReturnDeltaMilli !== 0) {
                        $silverProduct->update(['quantity' => $this->fromMilli($silverProductStockMilli)]);
                        StockMovement::create([
                            'product_id' => $silverProduct->id,
                            'user_id' => $request->user()->id,
                            'artist_id' => $order->artist_id,
                            'artist_work_order_id' => $order->id,
                            'artist_work_order_material_id' => $silverMaterial->id,
                            'movement_type' => 'artist_return',
                            'quantity_change' => $this->fromMilli($silverReturnDeltaMilli),
                            'quantity_after' => $this->fromMilli($silverProductStockMilli),
                            'description' => sprintf('Reconciliation silver return corrected on %s', $order->order_number),
                        ]);
                    }
                }
            }

            $this->applyReconciledStatus($order, $validated);

            return $lockedMaterial->fresh()->load('product:id,sku,name,product_type,unit,quantity');
        });

        return response()->json(['data' => $updated]);
    }

    /** Convert a stock quantity to integer thousandths for precise arithmetic. */
    private function toMilli(int|float|string $quantity): int
    {
        return (int) round((float) $quantity * 1000);
    }

    /** Apply an optional work-order status change in the same reconciliation transaction. */
    private function applyReconciledStatus(ArtistWorkOrder $order, array $validated): void
    {
        if (! isset($validated['status'])) {
            return;
        }

        if ($validated['status'] !== 'completed') {
            $order->update([
                'status' => $validated['status'],
                'quantity_completed' => 0,
                'started_at' => null,
                'completed_at' => null,
            ]);
            return;
        }

        if ($validated['quantity_completed'] > $order->quantity_ordered) {
            throw ValidationException::withMessages([
                'quantity_completed' => ["Finished pieces cannot exceed the {$order->quantity_ordered} pieces ordered."],
            ]);
        }

        $materials = ArtistWorkOrderMaterial::query()
            ->where('artist_work_order_id', $order->id)
            ->get();
        $hasOutstanding = $materials->contains(fn (ArtistWorkOrderMaterial $item) => (
            $this->toMilli($item->issued_quantity)
            !== $this->toMilli($item->returned_quantity)
                + $this->toMilli($item->used_quantity)
                + $this->toMilli($item->waste_quantity)
        ));

        if ($hasOutstanding) {
            throw ValidationException::withMessages([
                'materials' => ['Reconcile every issued material before completing this job.'],
            ]);
        }

        $order->update([
            'status' => 'completed',
            'quantity_completed' => $validated['quantity_completed'],
            'completed_at' => now(),
        ]);
    }

    /** Format integer thousandths as a database-ready decimal quantity. */
    private function fromMilli(int $quantity): string
    {
        return number_format($quantity / 1000, 3, '.', '');
    }

    private function descriptionQuantityToMilli(string $description): int
    {
        return preg_match('/Used in the finished piece\s+([0-9]+(?:\.[0-9]{1,3})?)\s+g\s+on\s+/i', $description, $matches)
            ? $this->toMilli($matches[1])
            : 0;
    }
}
