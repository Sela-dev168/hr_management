<?php

namespace Tests;

use Database\Seeders\OwnerSeeder;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\DB;

abstract class TestCase extends BaseTestCase
{
    protected function legacyCompany(int $owner): int
    {
        $id = DB::table('companies')->insertGetId(['name' => 'Legacy']);
        DB::table('memberships')->insert(['company_id' => $id, 'user_id' => $owner, 'role' => 'Owner']);
        DB::table('departments')->insert(['company_id' => $id, 'name' => 'General']);

        return $id;
    }

    protected function loginOwner(string $email, string $company = 'HR', string $password = 'secret-password'): int
    {
        config(['seed.owner' => ['name' => 'Owner', 'email' => $email, 'company' => $company, 'password' => $password]]);
        $this->seed(OwnerSeeder::class);
        DB::table('departments')->insert(['company_id' => config('hr.company_id'), 'name' => 'General']);

        return $this->postJson('/api/login', ['name' => 'Owner', 'email' => $email, 'password' => $password])
            ->assertOk()->assertJsonPath('companies.0.role', 'Owner')->json('companies.0.id');
    }
}
