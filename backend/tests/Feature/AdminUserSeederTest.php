<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\AdminUserSeeder;
use Database\Seeders\SuperAdminSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class AdminUserSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_default_local_seeding_creates_only_superadmin_and_admin_and_preserves_credentials(): void
    {
        $this->app->instance('env', 'local');
        $superAdmin = ['name' => 'SuperAdmin', 'email' => 'superadmin@example.com', 'company' => 'HR', 'password' => Str::random(8)];
        $admin = ['name' => 'Operator', 'email' => 'operator@example.com', 'password' => Str::random(8)];
        config(['seed.superadmin' => $superAdmin, 'seed.admin' => $admin]);
        $this->seed();
        config(['seed.superadmin.password' => Str::random(12), 'seed.admin.password' => Str::random(12)]);
        $this->seed();

        $this->assertDatabaseCount('users', 2);
        $this->assertDatabaseCount('memberships', 2);
        $this->assertDatabaseHas('memberships', ['role' => 'SuperAdmin']);
        $this->assertTrue(Hash::check($superAdmin['password'], User::where('email', $superAdmin['email'])->firstOrFail()->password));
        foreach (['employees', 'departments', 'attendance', 'leaves', 'payroll'] as $table) {
            $this->assertDatabaseCount($table, 0);
        }
        $this->withSession(['_token' => 'test-token'])->withHeader('X-CSRF-TOKEN', 'test-token')
            ->postJson('/api/login', $admin)->assertOk()->assertJsonPath('companies.0.role', 'Admin')
            ->assertJsonPath('demo', false);
    }

    public function test_superadmin_seed_rejects_passwords_under_eight_characters(): void
    {
        config(['seed.superadmin' => [
            'name' => 'SuperAdmin', 'email' => 'superadmin@example.com', 'company' => 'HR', 'password' => Str::random(7),
        ]]);
        $this->expectException(ValidationException::class);
        (new SuperAdminSeeder)->run();
    }

    public function test_existing_account_is_not_promoted(): void
    {
        $this->loginSuperAdmin('superadmin@example.com');
        $existing = User::create(['name' => 'Existing', 'email' => 'Admin@example.com', 'password' => Str::random(16)]);
        config(['seed.admin' => ['name' => 'Admin', 'email' => 'admin@example.com', 'password' => Str::random(8)]]);
        $this->seed(AdminUserSeeder::class);

        $this->assertDatabaseCount('users', 2);
        $this->assertDatabaseMissing('memberships', ['user_id' => $existing->id]);
    }

    public function test_existing_employee_email_is_skipped(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        DB::table('employees')->insert([
            'company_id' => $company, 'department_id' => DB::table('departments')->value('id'),
            'name' => 'Employee', 'position' => 'Analyst', 'email' => 'admin@example.com',
            'joined' => today()->toDateString(), 'salary' => 0,
        ]);
        config(['seed.admin' => ['name' => 'Admin', 'email' => 'admin@example.com', 'password' => Str::random(8)]]);
        $this->seed(AdminUserSeeder::class);
        $this->assertDatabaseCount('users', 1);
    }
}
