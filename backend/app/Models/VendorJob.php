<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class VendorJob extends Model
{
    protected $fillable = [
        'order_number',
        'vendor_id',
        'product_id',
        'manufacturing_order_id',
        'user_id',
        'quantity_sent',
        'quantity_returned',
        'status',
        'sent_at',
        'completed_at',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'sent_at' => 'date:Y-m-d',
            'completed_at' => 'datetime',
        ];
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function manufacturingOrder(): BelongsTo
    {
        return $this->belongsTo(ManufacturingOrder::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }
}
