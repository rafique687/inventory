<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class VendorOrder extends Model
{
    protected $fillable = [
        'order_number',
        'vendor_id',
        'sku_name',
        'quantity_ordered',
        'due_date',
        'notes',
        'created_by',
    ];

    protected $appends = ['quantity_assigned', 'quantity_remaining'];

    protected function casts(): array
    {
        return ['due_date' => 'date:Y-m-d'];
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    public function artistWorkOrders(): HasMany
    {
        return $this->hasMany(ArtistWorkOrder::class);
    }

    public function getQuantityAssignedAttribute(): int
    {
        return (int) ($this->attributes['quantity_assigned']
            ?? $this->artistWorkOrders()->sum('quantity_ordered'));
    }

    public function getQuantityRemainingAttribute(): int
    {
        return max(0, $this->quantity_ordered - $this->quantity_assigned);
    }
}
