<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('artist_work_orders', 'challan_number')) {
            Schema::table('artist_work_orders', function (Blueprint $table) {
                $table->string('challan_number', 100)->nullable()->index();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('artist_work_orders', 'challan_number')) {
            Schema::table('artist_work_orders', function (Blueprint $table) {
                $table->dropIndex(['challan_number']);
                $table->dropColumn('challan_number');
            });
        }
    }
};
