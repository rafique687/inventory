<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Artist;
use App\Models\ArtistSilverAssignment;
use App\Models\Product;
use App\Models\StockMovement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ArtistSilverAssignmentController extends Controller
{
    /** List silver assignments with their artist and product details. */
    public function index(): JsonResponse
    {
        $assignments = ArtistSilverAssignment::query()
            ->with(['artist:id,name,phone', 'product:id,sku,name,product_type,unit,quantity'])
            ->latest('id')
            ->paginate(100);

        return response()->json($assignments);
    }

    /** Issue silver to an active artist and deduct it from warehouse stock. */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'artist_id' => [
                'required',
                'integer',
                Rule::exists('artists', 'id')->where('is_active', true),
            ],
            'product_id' => [
                'required',
                'integer',
                Rule::exists('products', 'id')->where('product_type', 'silver'),
            ],
            'issued_quantity' => ['required', 'numeric', 'decimal:0,3', 'gt:0', 'max:999999999'],
            'issue_date' => ['required', 'date_format:Y-m-d'],
        ]);

        $assignment = DB::transaction(function () use ($validated, $request) {
            $artist = Artist::query()->lockForUpdate()->findOrFail($validated['artist_id']);
            if (! $artist->is_active) {
                throw ValidationException::withMessages([
                    'artist_id' => ['Choose an active artist to receive this silver.'],
                ]);
            }

            $product = Product::query()->lockForUpdate()->findOrFail($validated['product_id']);
            if ($product->product_type !== 'silver') {
                throw ValidationException::withMessages([
                    'product_id' => ['Choose a silver inventory item.'],
                ]);
            }

            $issuedMilli = $this->toMilli($validated['issued_quantity']);
            $availableMilli = $this->toMilli($product->quantity);
            if ($availableMilli < $issuedMilli) {
                throw ValidationException::withMessages([
                    'issued_quantity' => ["Not enough {$product->name} is in stock to fulfill this issue."],
                ]);
            }

            $remaining = $this->fromMilli($availableMilli - $issuedMilli);
            $product->update(['quantity' => $remaining]);

            $assignment = ArtistSilverAssignment::create([
                'artist_id' => $artist->id,
                'product_id' => $product->id,
                'issue_date' => $validated['issue_date'],
                'issued_quantity' => $this->fromMilli($issuedMilli),
            ]);

            StockMovement::create([
                'product_id' => $product->id,
                'artist_id' => $artist->id,
                'artist_silver_assignment_id' => $assignment->id,
                'user_id' => $request->user()->id,
                'movement_type' => 'artist_issue',
                'movement_date' => $validated['issue_date'],
                'quantity_change' => $this->fromMilli(-$issuedMilli),
                'quantity_after' => $remaining,
                'description' => sprintf(
                    'Issued %s g of %s to %s',
                    $this->fromMilli($issuedMilli),
                    $product->name,
                    $artist->name,
                ),
            ]);

            return $assignment->load(['artist:id,name,phone', 'product:id,sku,name,product_type,unit,quantity']);
        });

        return response()->json(['data' => $assignment], 201);
    }

    /** Record returned, used, or wasted silver and return only returned weight to stock. */
    public function reconcile(Request $request, ArtistSilverAssignment $artistSilverAssignment): JsonResponse
    {
        $validated = $request->validate([
            'returned_quantity' => ['sometimes', 'required', 'numeric', 'decimal:0,3', 'gt:0', 'max:999999999'],
            'used_quantity' => ['sometimes', 'required', 'numeric', 'decimal:0,3', 'gt:0', 'max:999999999'],
            'waste_quantity' => ['sometimes', 'required', 'numeric', 'decimal:0,3', 'gt:0', 'max:999999999'],
        ]);

        if ($validated === []) {
            throw ValidationException::withMessages([
                'quantity' => ['Enter a return, used quantity, or waste quantity.'],
            ]);
        }

        $assignment = DB::transaction(function () use ($artistSilverAssignment, $validated, $request) {
            $assignment = ArtistSilverAssignment::query()
                ->lockForUpdate()
                ->findOrFail($artistSilverAssignment->id);
            $product = Product::query()->lockForUpdate()->findOrFail($assignment->product_id);

            $accountedMilli = $this->toMilli($assignment->returned_quantity)
                + $this->toMilli($assignment->used_quantity)
                + $this->toMilli($assignment->waste_quantity);
            $newQuantities = [];

            foreach ([
                'returned_quantity' => 'returned_quantity',
                'used_quantity' => 'used_quantity',
                'waste_quantity' => 'waste_quantity',
            ] as $field => $column) {
                if (! array_key_exists($field, $validated)) {
                    continue;
                }

                $quantityMilli = $this->toMilli($validated[$field]);
                $accountedMilli += $quantityMilli;
                $newQuantities[$column] = $this->fromMilli(
                    $this->toMilli($assignment->{$column}) + $quantityMilli,
                );
            }

            if ($accountedMilli > $this->toMilli($assignment->issued_quantity)) {
                throw ValidationException::withMessages([
                    'quantity' => ['Returned, used, and wasted silver cannot exceed the amount originally issued.'],
                ]);
            }

            $assignment->update($newQuantities);
            $stockMilli = $this->toMilli($product->quantity);

            foreach ([
                'returned_quantity' => ['movement' => 'artist_return', 'label' => 'Returned by worker'],
                'used_quantity' => ['movement' => 'artist_use', 'label' => 'Used in the finished piece'],
                'waste_quantity' => ['movement' => 'artist_waste', 'label' => 'Production waste recorded'],
            ] as $field => $definition) {
                if (! array_key_exists($field, $validated)) {
                    continue;
                }

                $quantityMilli = $this->toMilli($validated[$field]);
                if ($field === 'returned_quantity') {
                    $stockMilli += $quantityMilli;
                    $product->update(['quantity' => $this->fromMilli($stockMilli)]);
                }

                StockMovement::create([
                    'product_id' => $product->id,
                    'artist_id' => $assignment->artist_id,
                    'artist_silver_assignment_id' => $assignment->id,
                    'user_id' => $request->user()->id,
                    'movement_type' => $definition['movement'],
                    'movement_date' => now()->toDateString(),
                    'quantity_change' => $field === 'returned_quantity'
                        ? $this->fromMilli($quantityMilli)
                        : '0.000',
                    'material_quantity' => $field === 'used_quantity'
                        ? $this->fromMilli($quantityMilli)
                        : null,
                    'quantity_after' => $this->fromMilli($stockMilli),
                    'description' => sprintf(
                        '%s %.3f g of %s',
                        $definition['label'],
                        $quantityMilli / 1000,
                        $product->name,
                    ),
                ]);
            }

            return $assignment->fresh()->load(['artist:id,name,phone', 'product:id,sku,name,product_type,unit,quantity']);
        });

        return response()->json(['data' => $assignment]);
    }

    /** Convert a stock quantity to integer thousandths for precise arithmetic. */
    private function toMilli(int|float|string $quantity): int
    {
        return (int) round((float) $quantity * 1000);
    }

    /** Format integer thousandths as a database-ready decimal quantity. */
    private function fromMilli(int $quantity): string
    {
        return number_format($quantity / 1000, 3, '.', '');
    }
}
