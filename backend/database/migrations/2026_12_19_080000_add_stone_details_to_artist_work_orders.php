<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('artist_work_orders', function (Blueprint $table) {
            $table->foreignId('stone_product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->string('stone_name')->nullable();
            $table->string('stone_size', 100)->nullable();
            $table->string('item_shape', 100)->nullable();
            $table->decimal('stone_weight', 12, 3)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('artist_work_orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('stone_product_id');
            $table->dropColumn(['stone_name', 'stone_size', 'item_shape', 'stone_weight']);
        });
    }
};
