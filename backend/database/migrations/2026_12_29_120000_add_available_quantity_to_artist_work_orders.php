<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('artist_work_orders', 'available_quantity')) {
            Schema::table('artist_work_orders', function (Blueprint $table) {
                $table->unsignedInteger('available_quantity')->default(0)->after('quantity_completed');
            });
        }

        DB::table('artist_work_orders')
            ->where('status', 'completed')
            ->where('available_quantity', 0)
            ->update(['available_quantity' => DB::raw('quantity_completed')]);
    }

    public function down(): void
    {
        if (Schema::hasColumn('artist_work_orders', 'available_quantity')) {
            Schema::table('artist_work_orders', function (Blueprint $table) {
                $table->dropColumn('available_quantity');
            });
        }
    }
};
