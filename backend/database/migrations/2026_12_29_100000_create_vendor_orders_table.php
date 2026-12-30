<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vendor_orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_number', 64)->unique();
            $table->foreignId('vendor_id')->constrained()->restrictOnDelete();
            $table->string('sku_name');
            $table->unsignedInteger('quantity_ordered');
            $table->date('due_date')->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['vendor_id', 'created_at']);
        });

        Schema::table('artist_work_orders', function (Blueprint $table) {
            $table->foreignId('vendor_order_id')->nullable()->after('artist_id')
                ->constrained('vendor_orders')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('artist_work_orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('vendor_order_id');
        });
        Schema::dropIfExists('vendor_orders');
    }
};
