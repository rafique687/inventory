<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('artist_labour_entries', function (Blueprint $table) {
            $table->id();
            $table->string('challan_number', 100)->index();
            $table->decimal('labour_amount', 12, 2);
            $table->decimal('payment_amount', 12, 2)->default(0);
            $table->date('entry_date');
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['challan_number', 'entry_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('artist_labour_entries');
    }
};
