<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;

class CreateAdminUser extends Command
{
    protected $signature = 'admin:create';

    protected $description = 'Create an administrator for the Sobiz Designs inventory application';

    public function handle(): int
    {
        $name = trim($this->ask('Administrator name', 'Administrator'));
        $email = strtolower(trim($this->ask('Administrator email')));

        $validator = Validator::make(
            ['name' => $name, 'email' => $email],
            [
                'name' => ['required', 'string', 'max:255'],
                'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            ],
        );

        if ($validator->fails()) {
            $this->error($validator->errors()->first());

            return self::FAILURE;
        }

        $password = $this->secret('Choose a password (at least 12 characters)');

        if (strlen($password) < 12) {
            $this->error('The administrator password must contain at least 12 characters.');

            return self::FAILURE;
        }

        if (! hash_equals($password, $this->secret('Confirm the password'))) {
            $this->error('The passwords do not match.');

            return self::FAILURE;
        }

        User::create([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->info("Administrator account created for {$email}.");

        return self::SUCCESS;
    }
}
