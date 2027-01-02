<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ArtistLabourEntry;
use App\Models\ArtistWorkOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ArtistLabourController extends Controller
{
    public function index(): JsonResponse
    {
        $entries = ArtistLabourEntry::query()
            ->orderByDesc('entry_date')
            ->orderByDesc('id')
            ->get();

        $challans = ArtistWorkOrder::query()
            ->whereNotNull('challan_number')
            ->where('challan_number', '<>', '')
            ->distinct()
            ->orderBy('challan_number')
            ->pluck('challan_number')
            ->values();

        return response()->json(['data' => ['entries' => $entries, 'challans' => $challans]]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'challan_number' => [
                'required',
                'string',
                'max:100',
                Rule::exists('artist_work_orders', 'challan_number'),
            ],
            'labour_amount' => ['required', 'numeric', 'gt:0', 'max:9999999999.99'],
            'payment_amount' => ['required', 'numeric', 'min:0', 'max:9999999999.99'],
            'entry_date' => ['required', 'date_format:Y-m-d'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $entry = ArtistLabourEntry::query()->create([
            ...$validated,
            'challan_number' => trim($validated['challan_number']),
            'created_by' => $request->user()->id,
        ]);

        return response()->json(['data' => $entry], 201);
    }
}
