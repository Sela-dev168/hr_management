<?php

namespace Tests;

use Database\Seeders\SuperAdminSeeder;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\DB;

abstract class TestCase extends BaseTestCase
{
    protected function legacyCompany(int $superAdmin): int
    {
        $id = DB::table('companies')->insertGetId(['name' => 'Legacy']);
        DB::table('memberships')->insert(['company_id' => $id, 'user_id' => $superAdmin, 'role' => 'SuperAdmin']);
        DB::table('departments')->insert(['company_id' => $id, 'name' => 'General']);

        return $id;
    }

    protected function loginSuperAdmin(string $email, string $company = 'HR', string $password = 'secret-password'): int
    {
        config(['seed.superadmin' => ['name' => 'SuperAdmin', 'email' => $email, 'company' => $company, 'password' => $password]]);
        $this->seed(SuperAdminSeeder::class);
        DB::table('departments')->insert(['company_id' => config('hr.company_id'), 'name' => 'General']);

        return $this->postJson('/api/login', ['name' => 'SuperAdmin', 'email' => $email, 'password' => $password])
            ->assertOk()->assertJsonPath('companies.0.role', 'SuperAdmin')->json('companies.0.id');
    }
}
