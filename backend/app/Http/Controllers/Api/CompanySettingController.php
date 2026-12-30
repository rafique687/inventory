<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CompanySetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CompanySettingController extends Controller
{
    /** Return the current company profile, creating its default row when needed. */
    public function show(): JsonResponse
    {
        return response()->json(['data' => CompanySetting::current()]);
    }

    /** Validate and save the company profile fields. */
    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'company_name' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:2000'],
            'contact_phone' => ['nullable', 'string', 'max:50'],
            'contact_email' => ['nullable', 'email', 'max:255'],
            'gst_number' => ['nullable', 'string', 'max:32'],
        ]);

        $settings = CompanySetting::current();
        $settings->update($validated);

        return response()->json(['data' => $settings->fresh()]);
    }
}
