<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Artist;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ArtistController extends Controller
{
    /** List artists with work-order counts and optional search or active filtering. */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
            'active' => ['sometimes', Rule::in(['true', 'false'])],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $artists = Artist::query()
            ->withCount([
                'workOrders',
                'workOrders as active_work_orders_count' => fn (Builder $query) => $query
                    ->whereIn('status', ['pending', 'issued', 'in_progress']),
            ])
            ->when($validated['search'] ?? null, function (Builder $query, string $search) {
                $query->where(function (Builder $query) use ($search) {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('phone', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when(
                isset($validated['active']),
                fn (Builder $query) => $query->where('is_active', $validated['active'] === 'true'),
            )
            ->orderBy('name')
            ->paginate($validated['per_page'] ?? 100);

        return response()->json($artists);
    }

    /** Add an artist who can receive workshop work orders. */
    public function store(Request $request): JsonResponse
    {
        $artist = Artist::create($request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:255'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]));

        return response()->json(['data' => $artist], 201);
    }

    /** Update artist details or change whether the artist can receive new work. */
    public function update(Request $request, Artist $artist): JsonResponse
    {
        $artist->update($request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'is_active' => ['sometimes', 'required', 'boolean'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]));

        return response()->json(['data' => $artist->fresh()]);
    }
}
