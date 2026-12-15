<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call(SuperAdminSeeder::class);

        if (app()->isLocal() && array_filter(config('seed.admin'), fn (mixed $value): bool => filled($value))) {
            $this->call(AdminUserSeeder::class);
        }
    }
}
