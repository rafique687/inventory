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
            $table->decimal('material_quantity', 12, 3)->nullable()->after('quantity_change');
        });

        DB::table('stock_movements')
            ->where('movement_type', 'artist_use')
            ->whereNotNull('artist_work_order_id')
            ->whereNotNull('artist_silver_assignment_id')
            ->orderBy('id')
            ->chunkById(500, function ($movements): void {
                foreach ($movements as $movement) {
                    if (preg_match('/Used in the finished piece\s+([0-9]+(?:\.[0-9]{1,3})?)\s+g\s+on\s+/i', $movement->description, $matches)) {
                        DB::table('stock_movements')
                            ->where('id', $movement->id)
                            ->update(['material_quantity' => $matches[1]]);
                    }
                }
            });
    }

    public function down(): void
    {
        Schema::table('stock_movements', function (Blueprint $table) {
            $table->dropColumn('material_quantity');
        });
    }
};
