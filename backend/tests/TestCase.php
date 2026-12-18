<?php

namespace Tests;

use Database\Seeders\SuperAdminSeeder;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\DB;

abstract class TestCase extends BaseTestCase
{
    protected const READ_ACCESS = ['view:employees', 'view:attendance', 'view:leaves'];

    protected const STAFF_ROLES = [
        'Attendance Officer' => [...self::READ_ACCESS, 'attendance'],
        'Editor' => [...self::READ_ACCESS, 'employee', 'department', 'attendance', 'leaves', 'editLeave'],
        'HR' => [...self::READ_ACCESS, 'department', 'employee', 'archive', 'attendance', 'locations', 'leaves', 'decision'],
        'Manager' => [...self::READ_ACCESS, 'decision', 'view:users'],
        'Viewer' => self::READ_ACCESS,
    ];

    protected function createStaffRoles(int $company, string ...$roles): void
    {
        foreach ($roles as $role) {
            $this->postJson("/api/companies/$company/roles", [
                'role' => $role, 'department_id' => null, 'permissions' => self::STAFF_ROLES[$role],
            ])->assertOk();
        }
    }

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
