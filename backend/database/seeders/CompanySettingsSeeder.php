<?php

namespace Database\Seeders;

use App\Models\CompanySetting;
use Illuminate\Database\Seeder;

class CompanySettingsSeeder extends Seeder
{
    public function run(): void
    {
        CompanySetting::query()->firstOrCreate(
            ['id' => 1],
            ['company_name' => 'Sobiz Designs'],
        );
    }
}
