<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('artist_silver_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('artist_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->date('issue_date');
            $table->decimal('issued_quantity', 12, 3);
            $table->decimal('returned_quantity', 12, 3)->default(0);
            $table->decimal('used_quantity', 12, 3)->default(0);
            $table->decimal('waste_quantity', 12, 3)->default(0);
            $table->timestamps();
            $table->index(['artist_id', 'issue_date']);
        });

        Schema::table('stock_movements', function (Blueprint $table) {
            $table->date('movement_date')->nullable();
            $table->foreignId('artist_silver_assignment_id')
                ->nullable()
                ->constrained()
                ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('stock_movements', function (Blueprint $table) {
            $table->dropConstrainedForeignId('artist_silver_assignment_id');
            $table->dropColumn('movement_date');
        });

        Schema::dropIfExists('artist_silver_assignments');
    }
};
