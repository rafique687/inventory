<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ArtistLabourEntry extends Model
{
    protected $fillable = [
        'challan_number',
        'labour_amount',
        'payment_amount',
        'entry_date',
        'notes',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'labour_amount' => 'decimal:2',
            'payment_amount' => 'decimal:2',
            'entry_date' => 'date:Y-m-d',
        ];
    }
}
