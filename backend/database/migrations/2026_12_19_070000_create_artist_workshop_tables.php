<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('artists')) {
            Schema::create('artists', function (Blueprint $table) {
                $table->id();
                $table->string('name');
                $table->string('phone', 50)->nullable();
                $table->string('email')->nullable();
                $table->boolean('is_active')->default(true);
                $table->text('notes')->nullable();
                $table->timestamps();
                $table->index(['is_active', 'name']);
            });
        }

        if (! Schema::hasTable('artist_work_orders')) {
            Schema::create('artist_work_orders', function (Blueprint $table) {
                $table->id();
                $table->string('order_number', 40)->unique();
                $table->foreignId('artist_id')->constrained()->restrictOnDelete();
                $table->string('design_name');
                $table->unsignedInteger('quantity_ordered');
                $table->unsignedInteger('quantity_completed')->default(0);
                $table->string('status', 24)->default('issued');
                $table->date('due_date')->nullable();
                $table->text('notes')->nullable();
                $table->timestamp('started_at')->nullable();
                $table->timestamp('completed_at')->nullable();
                $table->timestamps();
                $table->index(['status', 'due_date']);
                $table->index(['artist_id', 'status']);
            });
        }

        if (! Schema::hasTable('artist_work_order_materials')) {
            Schema::create('artist_work_order_materials', function (Blueprint $table) {
                $table->id();
                $table->foreignId('artist_work_order_id')->constrained()->restrictOnDelete();
                $table->foreignId('product_id')->constrained()->restrictOnDelete();
                $table->decimal('issued_quantity', 12, 3);
                $table->decimal('returned_quantity', 12, 3)->default(0);
                $table->decimal('used_quantity', 12, 3)->default(0);
                $table->decimal('waste_quantity', 12, 3)->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasIndex(
            'artist_work_order_materials',
            ['artist_work_order_id', 'product_id'],
            'unique',
        )) {
            Schema::table('artist_work_order_materials', function (Blueprint $table) {
                $table->unique(
                    ['artist_work_order_id', 'product_id'],
                    'artist_work_order_material_order_product_unique',
                );
            });
        }

        if (! Schema::hasColumn('stock_movements', 'artist_id')) {
            Schema::table('stock_movements', function (Blueprint $table) {
                $table->foreignId('artist_id')->nullable()->constrained()->nullOnDelete();
            });
        }

        if (! Schema::hasColumn('stock_movements', 'artist_work_order_id')) {
            Schema::table('stock_movements', function (Blueprint $table) {
                $table->foreignId('artist_work_order_id')->nullable()->constrained()->restrictOnDelete();
            });
        }
    }

    public function down(): void
    {
        Schema::table('stock_movements', function (Blueprint $table) {
            $table->dropConstrainedForeignId('artist_work_order_id');
            $table->dropConstrainedForeignId('artist_id');
        });

        Schema::dropIfExists('artist_work_order_materials');
        Schema::dropIfExists('artist_work_orders');
        Schema::dropIfExists('artists');
    }
};
