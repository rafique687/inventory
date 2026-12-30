<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ManufacturingOrder extends Model
{
    protected $fillable = [
        'order_number',
        'product_id',
        'silver_product_id',
        'gemstone_product_id',
        'product_name',
        'metal_type',
        'quantity',
        'silver_weight',
        'gemstone_weight',
        'status',
        'due_date',
        'notes',
        'started_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'silver_weight' => 'decimal:3',
            'gemstone_weight' => 'decimal:3',
            'due_date' => 'date:Y-m-d',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function silverProduct(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'silver_product_id');
    }

    public function gemstoneProduct(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'gemstone_product_id');
    }

    public function vendorJobs(): HasMany
    {
        return $this->hasMany(VendorJob::class);
    }
}
