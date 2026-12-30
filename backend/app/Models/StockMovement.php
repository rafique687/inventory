<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StockMovement extends Model
{
    protected $fillable = [
        'product_id',
        'manufacturing_order_id',
        'vendor_job_id',
        'artist_id',
        'artist_work_order_id',
        'artist_work_order_material_id',
        'artist_silver_assignment_id',
        'user_id',
        'movement_type',
        'movement_date',
        'quantity_change',
        'material_quantity',
        'quantity_after',
        'description',
    ];

    protected function casts(): array
    {
        return [
            'movement_date' => 'date:Y-m-d',
            'quantity_change' => 'decimal:3',
            'material_quantity' => 'decimal:3',
            'quantity_after' => 'decimal:3',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function manufacturingOrder(): BelongsTo
    {
        return $this->belongsTo(ManufacturingOrder::class);
    }

    public function vendorJob(): BelongsTo
    {
        return $this->belongsTo(VendorJob::class);
    }

    public function artist(): BelongsTo
    {
        return $this->belongsTo(Artist::class);
    }

    public function artistWorkOrder(): BelongsTo
    {
        return $this->belongsTo(ArtistWorkOrder::class);
    }

    public function artistSilverAssignment(): BelongsTo
    {
        return $this->belongsTo(ArtistSilverAssignment::class);
    }

    public function artistWorkOrderMaterial(): BelongsTo
    {
        return $this->belongsTo(ArtistWorkOrderMaterial::class, 'artist_work_order_material_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
