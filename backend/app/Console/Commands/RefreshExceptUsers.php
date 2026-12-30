<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class RefreshExceptUsers extends Command
{
    protected $signature = 'migrate:refresh-except-users';

    protected $description = 'Refresh all tables except users';

    public function handle(): int
    {
        if (! $this->confirm(
            'This will delete all data except users and clear sessions and password resets. Continue?'
        )) {
            return self::SUCCESS;
        }

        Schema::disableForeignKeyConstraints();

        try {
            $tables = DB::select('SHOW TABLES');
            $preservedTables = ['users', 'migrations', 'password_reset_tokens', 'sessions'];

            foreach ($tables as $table) {
                $tableName = array_values((array) $table)[0];

                if (! \in_array($tableName, $preservedTables, true)) {
                    Schema::drop($tableName);
                }
            }

            foreach (['password_reset_tokens', 'sessions'] as $table) {
                if (Schema::hasTable($table)) {
                    DB::table($table)->delete();
                }
            }

            DB::table('migrations')
                ->whereNotIn('migration', [
                    '0001_01_01_000000_create_users_table',
                    '2014_10_12_000000_create_users_table',
                    '2026_12_19_065000_add_roles_to_users_table',
                ])
                ->delete();

        } finally {
            Schema::enableForeignKeyConstraints();
        }

        $this->call('migrate');

        $this->info('Migration refresh completed!');

        return self::SUCCESS;
    }
}
