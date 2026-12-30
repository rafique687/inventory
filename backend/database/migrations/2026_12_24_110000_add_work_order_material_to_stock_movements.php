<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stock_movements', function (Blueprint $table) {
            $table->foreignId('artist_work_order_material_id')
                ->nullable()
                ->after('artist_work_order_id')
                ->constrained('artist_work_order_materials')
                ->nullOnDelete();
        });

        DB::table('stock_movements')
            ->where('movement_type', 'artist_use')
            ->whereNotNull('artist_work_order_id')
            ->whereNotNull('artist_silver_assignment_id')
            ->orderBy('id')
            ->chunkById(500, function ($movements): void {
                foreach ($movements as $movement) {
                    $order = DB::table('artist_work_orders')
                        ->where('id', $movement->artist_work_order_id)
                        ->first(['stone_product_id']);

                    $materialId = $order?->stone_product_id
                        ? DB::table('artist_work_order_materials')
                            ->where('artist_work_order_id', $movement->artist_work_order_id)
                            ->where('product_id', $order->stone_product_id)
                            ->value('id')
                        : null;

                    if (! $materialId) {
                        $materials = DB::table('artist_work_order_materials')
                            ->where('artist_work_order_id', $movement->artist_work_order_id)
                            ->pluck('id');
                        $materialId = $materials->count() === 1 ? $materials->first() : null;
                    }

                    if ($materialId) {
                        DB::table('stock_movements')
                            ->where('id', $movement->id)
                            ->update(['artist_work_order_material_id' => $materialId]);
                    }
                }
            });
    }

    public function down(): void
    {
        Schema::table('stock_movements', function (Blueprint $table) {
            $table->dropConstrainedForeignId('artist_work_order_material_id');
        });
    }
};
