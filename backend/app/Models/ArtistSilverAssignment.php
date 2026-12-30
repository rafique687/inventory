<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ArtistSilverAssignment extends Model
{
    protected $fillable = [
        'artist_id',
        'product_id',
        'issue_date',
        'issued_quantity',
        'returned_quantity',
        'used_quantity',
        'waste_quantity',
    ];

    protected function casts(): array
    {
        return [
            'issue_date' => 'date:Y-m-d',
            'issued_quantity' => 'decimal:3',
            'returned_quantity' => 'decimal:3',
            'used_quantity' => 'decimal:3',
            'waste_quantity' => 'decimal:3',
        ];
    }

    public function artist(): BelongsTo
    {
        return $this->belongsTo(Artist::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
