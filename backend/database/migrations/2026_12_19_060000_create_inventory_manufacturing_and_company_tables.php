<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('company_settings', function (Blueprint $table) {
            $table->id();
            $table->string('company_name');
            $table->text('address')->nullable();
            $table->string('contact_phone', 50)->nullable();
            $table->string('contact_email')->nullable();
            $table->string('gst_number', 32)->nullable();
            $table->timestamps();
        });

        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('sku')->unique();
            $table->string('name');
            $table->string('product_type', 32);
            $table->string('unit', 8);
            $table->decimal('quantity', 12, 3)->default(0);
            $table->decimal('low_stock_threshold', 12, 3)->default(0);
            $table->decimal('purity', 8, 3)->nullable();
            $table->string('stone_name')->nullable();
            $table->string('stone_shape', 64)->nullable();
            $table->decimal('unit_cost', 12, 2)->default(0);
            $table->timestamps();
            $table->index(['product_type', 'quantity']);
        });

        Schema::create('manufacturing_orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_number')->unique();
            $table->foreignId('product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->foreignId('silver_product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->foreignId('gemstone_product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->string('product_name');
            $table->string('metal_type', 32)->default('silver');
            $table->unsignedInteger('quantity');
            $table->decimal('silver_weight', 12, 3)->nullable();
            $table->decimal('gemstone_weight', 12, 3)->nullable();
            $table->string('status', 24)->default('pending');
            $table->date('due_date')->nullable();
            $table->text('notes')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'due_date']);
        });

        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->foreignId('manufacturing_order_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('movement_type', 32);
            $table->decimal('quantity_change', 12, 3);
            $table->decimal('quantity_after', 12, 3);
            $table->string('description', 255);
            $table->timestamps();
            $table->index(['product_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_movements');
        Schema::dropIfExists('manufacturing_orders');
        Schema::dropIfExists('products');
        Schema::dropIfExists('company_settings');
    }
};
