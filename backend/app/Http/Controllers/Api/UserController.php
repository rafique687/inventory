<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class UserController extends Controller
{
    /** List users without password data and support search or active filtering. */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
            'active' => ['sometimes', Rule::in(['true', 'false'])],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $users = User::query()
            ->select(['id', 'name', 'email', 'role', 'is_active', 'created_at'])
            ->when($validated['search'] ?? null, function (Builder $query, string $search) {
                $query->where(function (Builder $query) use ($search) {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when(
                isset($validated['active']),
                fn (Builder $query) => $query->where('is_active', $validated['active'] === 'true'),
            )
            ->orderBy('name')
            ->paginate($validated['per_page'] ?? 100);

        return response()->json($users);
    }

    /** Create an active user account with the requested role. */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:12', 'max:255', 'confirmed'],
            'role' => ['sometimes', Rule::in(['admin', 'user'])],
        ]);

        $user = User::create([
            ...$validated,
            'role' => $validated['role'] ?? 'user',
            'is_active' => true,
        ]);

        return response()->json([
            'data' => $user->only(['id', 'name', 'email', 'role', 'is_active', 'created_at']),
        ], 201);
    }

    /** Update an account while protecting the last active administrator. */
    public function update(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['sometimes', 'required', Rule::in(['admin', 'user'])],
            'is_active' => ['sometimes', 'required', 'boolean'],
            'password' => ['sometimes', 'required', 'string', 'min:12', 'max:255', 'confirmed'],
        ]);

        if ($user->is($request->user()) && (
            ($validated['role'] ?? $user->role) !== 'admin'
            || ! ($validated['is_active'] ?? $user->is_active)
        )) {
            throw ValidationException::withMessages([
                'user' => ['Administrators cannot disable or demote their own account.'],
            ]);
        }

        return DB::transaction(function () use ($validated, $user): JsonResponse {
            $user = User::query()->lockForUpdate()->findOrFail($user->id);
            $changesAdministratorAccess = (
                isset($validated['role']) && $validated['role'] !== $user->role
            ) || (
                isset($validated['is_active']) && $validated['is_active'] !== $user->is_active
            );

            if ($changesAdministratorAccess && $user->role === 'admin' && $user->is_active
                && (($validated['role'] ?? 'admin') !== 'admin' || ! ($validated['is_active'] ?? true))) {
                $activeAdministrators = User::query()
                    ->where('role', 'admin')
                    ->where('is_active', true)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get(['id']);

                if ($activeAdministrators->count() <= 1) {
                    throw ValidationException::withMessages([
                        'user' => ['The last active administrator cannot be disabled or demoted.'],
                    ]);
                }
            }

            $user->update($validated);

            if (array_key_exists('is_active', $validated) && ! $user->is_active) {
                $user->tokens()->delete();
            }

            return response()->json([
                'data' => $user->fresh()->only(['id', 'name', 'email', 'role', 'is_active', 'created_at']),
            ]);
        });
    }
}
