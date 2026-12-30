<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    /** Validate credentials and issue a time-limited Sanctum access token. */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::query()->where('email', $validated['email'])->first();

        if (! $user || ! $user->is_active || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'message' => 'The supplied credentials are incorrect.',
            ], 401);
        }

        $token = $user->createToken('sobiz-web', ['*'], now()->addDays(30))->plainTextToken;

        return response()->json([
            'data' => [
                'user' => $user,
                'token' => $token,
            ],
        ]);
    }

    /** Revoke the authenticated user's current access token. */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'You have been signed out.']);
    }

    /** Return the currently authenticated user. */
    public function user(Request $request): JsonResponse
    {
        return response()->json(['data' => $request->user()]);
    }
}
