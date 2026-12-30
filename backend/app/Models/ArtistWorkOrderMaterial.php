<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ArtistWorkOrderMaterial extends Model
{
    protected $fillable = [
        'artist_work_order_id',
        'product_id',
        'issued_quantity',
        'returned_quantity',
        'used_quantity',
        'waste_quantity',
    ];

    protected function casts(): array
    {
        return [
            'issued_quantity' => 'decimal:3',
            'returned_quantity' => 'decimal:3',
            'used_quantity' => 'decimal:3',
            'waste_quantity' => 'decimal:3',
        ];
    }

    public function workOrder(): BelongsTo
    {
        return $this->belongsTo(ArtistWorkOrder::class, 'artist_work_order_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
