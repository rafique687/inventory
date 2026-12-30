<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    protected $fillable = [
        'sku',
        'name',
        'product_type',
        'unit',
        'quantity',
        'low_stock_threshold',
        'purity',
        'stone_name',
        'stone_shape',
        'unit_cost',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'decimal:3',
            'low_stock_threshold' => 'decimal:3',
            'purity' => 'decimal:3',
            'unit_cost' => 'decimal:2',
        ];
    }

    public function manufacturingOrders(): HasMany
    {
        return $this->hasMany(ManufacturingOrder::class);
    }

    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    public function artistWorkOrderMaterials(): HasMany
    {
        return $this->hasMany(ArtistWorkOrderMaterial::class);
    }
}
