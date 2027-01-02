<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ArtistWorkOrder extends Model
{
    protected $fillable = [
        'order_number',
        'challan_number',
        'artist_id',
        'vendor_order_id',
        'design_name',
        'stone_product_id',
        'stone_name',
        'stone_size',
        'item_shape',
        'stone_weight',
        'quantity_ordered',
        'quantity_completed',
        'available_quantity',
        'status',
        'due_date',
        'notes',
        'started_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'due_date' => 'date:Y-m-d',
            'stone_weight' => 'decimal:3',
            'available_quantity' => 'integer',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function artist(): BelongsTo
    {
        return $this->belongsTo(Artist::class);
    }

    public function vendorOrder(): BelongsTo
    {
        return $this->belongsTo(VendorOrder::class);
    }

    public function materials(): HasMany
    {
        return $this->hasMany(ArtistWorkOrderMaterial::class);
    }
}
