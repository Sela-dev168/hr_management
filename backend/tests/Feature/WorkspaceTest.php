<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class WorkspaceTest extends TestCase
{
    use RefreshDatabase;

    public function test_superadmin_migration_preserves_the_existing_account_and_other_roles(): void
    {
        $company = $this->loginSuperAdmin('original@example.com');
        $id = auth()->id();
        $admin = User::factory()->create();
        DB::table('memberships')->insert(['company_id' => $company, 'user_id' => $admin->id, 'role' => 'Admin']);
        $migration = require database_path('migrations/2026_12_15_195920_rename_owner_role_to_super_admin.php');
        $migration->down();
        $this->assertDatabaseHas('memberships', ['company_id' => $company, 'user_id' => $id, 'role' => 'Owner']);
        $migration->up();
        $this->assertDatabaseHas('memberships', ['company_id' => $company, 'user_id' => $id, 'role' => 'SuperAdmin']);
        $this->assertDatabaseHas('memberships', ['company_id' => $company, 'user_id' => $admin->id, 'role' => 'Admin']);
        $this->getJson("/api/companies/$company/dashboard")->assertOk()
            ->assertJsonPath('members.0.email', 'original@example.com')
            ->assertJsonPath('role', 'SuperAdmin');
    }

    public function test_superadmin_can_restore_viewer_login_without_changing_the_viewer_role(): void
    {
        config(['session.driver' => 'database']);
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, 'Viewer');
        $identity = ['name' => 'test1', 'email' => 'test1@example.com'];
        $viewer = User::factory()->create($identity + ['password' => 'old-viewer-password']);
        $url = "/api/companies/$company";
        $this->postJson("$url/settings", ['email' => $viewer->email, 'role' => 'Viewer'])->assertOk();
        DB::table('sessions')->insert(['id' => 'old-session', 'user_id' => $viewer->id, 'payload' => '', 'last_activity' => time()]);
        $reset = ['user_id' => $viewer->id, 'current_password' => 'secret-password',
            'password' => 'viewpass', 'password_confirmation' => 'viewpass'];
        $this->postJson("$url/user-password", ['current_password' => 'wrong-password'] + $reset)->assertJsonValidationErrors('current_password');
        $this->postJson("$url/user-password", ['password' => '1234567', 'password_confirmation' => '1234567'] + $reset)
            ->assertJsonValidationErrors('password');
        $this->postJson("$url/user-password", ['password_confirmation' => 'wrong'] + $reset)->assertJsonValidationErrors('password');
        $this->assertTrue(Hash::check('old-viewer-password', $viewer->refresh()->password));
        $this->postJson("$url/user-password", $reset)->assertOk()->assertExactJson([]);
        $this->assertDatabaseMissing('sessions', ['id' => 'old-session']);
        $this->getJson('/api/session')->assertJsonPath('user.email', 'superadmin@example.com');
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', $identity + ['password' => 'old-viewer-password'])->assertUnprocessable();
        $this->postJson('/api/login', $identity + ['password' => $reset['password']])->assertOk()
            ->assertJsonPath('companies.0.role', 'Viewer');
        $this->postJson("$url/user-password", $reset)->assertForbidden();
    }

    public function test_password_reset_respects_admin_superadmin_and_company_boundaries(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, 'Viewer');
        $superAdmin = auth()->user();
        $url = "/api/companies/$company";
        $admin = User::factory()->create(['password' => 'admin-test-password']);
        $staff = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $reset = ['current_password' => 'admin-test-password', 'password' => 'another-password',
            'password_confirmation' => 'another-password'];
        $this->actingAs($admin);
        foreach ([$superAdmin, $admin, $staff] as $target) {
            $this->postJson("$url/user-password", ['user_id' => $target->id] + $reset)->assertForbidden();
        }
        $this->postJson("$url/settings", ['email' => $staff->email, 'role' => 'Viewer'])->assertOk();
        $this->postJson("$url/user-password", ['user_id' => $staff->id] + $reset)->assertOk();
        $this->legacyCompany($staff->id);
        $this->postJson("$url/user-password", ['user_id' => $staff->id] + $reset)->assertForbidden();
    }

    public function test_unified_login_requires_the_correct_account_name(): void
    {
        $this->loginSuperAdmin('superadmin@example.com');
        $this->postJson('/api/logout')->assertOk();
        $credentials = ['email' => 'superadmin@example.com', 'password' => 'secret-password'];
        $this->postJson('/api/login', $credentials + ['name' => 'Other'])->assertUnprocessable();
        $this->getJson('/api/session')->assertJsonPath('user', null);
        $this->postJson('/api/login', $credentials + ['name' => 'superadmin'])->assertOk()->assertJsonPath('user.name', 'SuperAdmin');
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', $credentials + ['name' => ''])->assertJsonValidationErrors('name');
        $this->postJson('/api/login', $credentials)->assertJsonValidationErrors('name');
        $this->postJson('/api/employee/login', $credentials)->assertNotFound();
    }

    public function test_registration_is_unavailable_and_seeding_preserves_existing_logins(): void
    {
        $this->postJson('/api/register', ['email' => 'outsider@example.com', 'password' => 'secret-password',
            'name' => 'Outsider', 'company' => 'HR'])->assertNotFound();
        $this->assertDatabaseCount('users', 0);
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->employee($company);
        $this->postJson('/api/logout')->assertOk();
        config(['seed.superadmin.password' => 'other-password']);
        $this->seed();
        config(['seed.superadmin.email' => 'second@example.com']);
        $this->seed();
        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseCount('companies', 1);
        $this->assertDatabaseCount('employees', 1);
        $this->postJson('/api/login', ['name' => 'SuperAdmin', 'email' => 'superadmin@example.com', 'password' => 'secret-password'])
            ->assertOk()->assertJsonCount(1, 'companies')->assertJsonPath('companies.0.id', $company);
        $this->getJson("/api/companies/$company/employees")->assertJsonPath('total', 1);
    }

    public function test_unconfigured_seeding_does_not_create_sample_data(): void
    {
        $this->app->instance('env', 'local');
        config(['seed.superadmin' => [], 'seed.admin' => []]);
        $this->seed();
        $this->assertDatabaseCount('companies', 0);
        $this->assertDatabaseCount('users', 0);
        $this->assertDatabaseCount('employees', 0);
    }

    public function test_demo_login_cannot_bypass_company_access(): void
    {
        $this->app->instance('env', 'local');
        config(['hr.company_id' => 7]);
        DB::table('companies')->insert(['id' => 7, 'name' => 'Demo', 'demo' => true]);
        DB::table('memberships')->insert([
            'company_id' => 7, 'user_id' => User::factory()->create()->id, 'role' => 'SuperAdmin',
        ]);
        $this->withSession(['_token' => 'test-token'])->withHeader('X-CSRF-TOKEN', 'test-token');
        $session = $this->postJson('/api/demo')->assertOk()->assertJsonPath('companies.0.id', 7);
        $this->withHeader('X-CSRF-TOKEN', $session->json('token'))->postJson('/api/logout')->assertOk();

        $private = $this->legacyCompany(User::factory()->create()->id);
        config(['hr.company_id' => $private]);
        $session = $this->getJson('/api/session')->assertJsonPath('demo', false);
        $this->withHeader('X-CSRF-TOKEN', $session->json('token'))->postJson('/api/demo')->assertNotFound();
        $this->getJson('/api/session')->assertJsonPath('user', null);
    }

    private function employee(int $company): int
    {
        $this->postJson("/api/companies/$company/employee", ['name' => 'Dara', 'email' => 'dara@example.com', 'position' => 'Analyst',
            'department_id' => DB::table('departments')->where('company_id', $company)->value('id'),
            'password' => 'staff-example', 'password_confirmation' => 'staff-example',
            'salary' => '1234.56', 'joined' => '2025-01-01'])->assertOk();

        return DB::table('employees')->where('company_id', $company)->value('id');
    }

    public function test_superadmin_can_rename_but_cannot_create_or_switch_companies_even_with_membership(): void
    {
        $first = $this->loginSuperAdmin('admin@example.com');
        $id = $this->employee($first);
        $this->postJson('/api/company', ['name' => 'Second'])->assertNotFound();
        $this->assertDatabaseCount('companies', 1);
        $second = $this->legacyCompany(auth()->id());
        $this->postJson("/api/companies/$first/settings", ['name' => 'Renamed'])->assertOk();
        $this->getJson('/api/session')->assertJsonCount(1, 'companies')->assertJsonPath('companies.0.name', 'Renamed');
        $this->getJson("/api/companies/$second/dashboard")->assertForbidden();
        $this->postJson("/api/companies/$second/settings", ['name' => 'Changed'])->assertForbidden();
        $this->assertDatabaseHas('companies', ['id' => $second, 'name' => 'Legacy']);
        $this->postJson("/api/companies/$first/archive", ['employee_id' => $id])->assertOk();
        $this->getJson("/api/companies/$first/employees?status=Archived")->assertJsonPath('total', 1);
        $this->getJson("/api/companies/$first/dashboard")->assertJsonPath('days.13.total', 0);
        config(['hr.company_id' => $second]);
        $this->getJson('/api/session')->assertJsonCount(1, 'companies')->assertJsonPath('companies.0.id', $second);
        $this->getJson("/api/companies/$second/employees?status=Archived")->assertJsonPath('total', 0);
        $this->getJson("/api/companies/$first/dashboard")->assertForbidden();
    }

    public function test_superadmin_and_admin_create_management_logins_without_switching_accounts(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, 'Manager', 'Viewer');
        $url = "/api/companies/$company";
        $password = 'testpass';
        $credentials = ['password' => $password, 'password_confirmation' => $password];
        $admin = ['name' => 'Admin User', 'email' => 'Admin@example.com'];
        $this->postJson("$url/user", $admin + $credentials + ['role' => 'Admin'])->assertOk()->assertExactJson([]);
        $this->getJson('/api/session')->assertJsonPath('user.email', 'superadmin@example.com');
        $this->getJson("$url/dashboard")->assertJsonCount(2, 'members')
            ->assertJsonPath('members.1.email', 'admin@example.com')->assertJsonPath('members.1.role', 'Admin');
        $this->assertTrue(Hash::check($password, User::where('email', 'admin@example.com')->firstOrFail()->password));
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', $admin + ['password' => $password])->assertOk()->assertJsonPath('companies.0.role', 'Admin');

        $staff = ['name' => 'សុភា', 'email' => 'staff@example.com'];
        foreach (['SuperAdmin', 'Admin', 'Remove'] as $role) {
            $this->postJson("$url/user", $staff + $credentials + ['role' => $role])->assertJsonValidationErrors('role');
        }
        $this->postJson("$url/user", $staff + $credentials + ['role' => 'Manager'])->assertOk();
        $this->getJson('/api/session')->assertJsonPath('user.email', 'admin@example.com');
        $this->getJson("$url/available-accounts")->assertExactJson([]);
        $this->assertDatabaseCount('employees', 0);
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', $staff + ['password' => $password])->assertOk()->assertJsonPath('companies.0.role', 'Manager');
        $this->postJson("$url/user", $credentials + ['name' => 'Other', 'email' => 'other@example.com', 'role' => 'Viewer'])->assertForbidden();
        $this->assertDatabaseCount('users', 3);
    }

    public function test_user_creation_rejects_duplicates_invalid_passwords_and_unauthorized_requests(): void
    {
        $this->postJson('/api/companies/1/user')->assertUnauthorized();
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, 'Viewer');
        $url = "/api/companies/$company/user";
        $fields = ['name' => 'Dara', 'email' => 'dara@example.com', 'role' => 'Viewer',
            'password' => 'valid-password', 'password_confirmation' => 'valid-password'];
        $this->postJson($url, ['email' => 'SUPERADMIN@example.com'] + $fields)->assertJsonValidationErrors('email');
        $this->postJson($url, ['role' => 'SuperAdmin'] + $fields)->assertJsonValidationErrors('role');
        $this->postJson($url, ['password_confirmation' => 'different-password'] + $fields)->assertJsonValidationErrors('password');
        foreach (['1234567', str_repeat('ក', 25)] as $invalid) {
            $this->postJson($url, ['password' => $invalid, 'password_confirmation' => $invalid] + $fields)->assertUnprocessable();
        }
        $this->postJson('/api/companies/999/user', $fields)->assertForbidden();
        DB::table('companies')->where('id', $company)->update(['demo' => true]);
        $this->postJson($url, $fields)->assertForbidden();
        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseCount('memberships', 1);
    }

    public function test_account_picker_only_lists_unassigned_management_accounts_for_superadmin_and_admin(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, 'Viewer', 'HR');
        $superAdmin = auth()->user();
        $url = "/api/companies/$company";
        $this->employee($company);
        $this->legacyCompany(User::factory()->create()->id);
        $admin = User::factory()->create();
        $staff = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $expected = [['name' => $staff->name, 'email' => $staff->email]];
        $this->getJson("$url/available-accounts")->assertOk()->assertExactJson($expected);
        $this->actingAs($admin)->getJson("$url/available-accounts")->assertOk()->assertExactJson($expected);

        $grant = ['email' => $staff->email, 'role' => 'Viewer', 'previous_role' => ''];
        $this->postJson("$url/settings", $grant)->assertOk();
        $this->getJson("$url/available-accounts")->assertExactJson([]);
        $this->postJson("$url/settings", ['role' => 'HR'] + $grant)->assertUnprocessable();
        $this->actingAs($staff)->getJson("$url/available-accounts")->assertForbidden();
        $this->actingAs($superAdmin)->postJson("$url/settings", [
            'email' => $staff->email, 'role' => 'Remove', 'previous_role' => 'Viewer',
        ])->assertOk();
        $this->getJson("$url/available-accounts")->assertExactJson($expected);
        DB::table('companies')->where('id', $company)->update(['demo' => true]);
        $this->getJson("$url/available-accounts")->assertForbidden();
    }

    public function test_settings_protect_superadmins_and_only_change_the_selected_members_access(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, 'Viewer', 'Manager', 'Attendance Officer', 'HR');
        $url = "/api/companies/$company";
        $other = User::factory()->create();
        DB::table('memberships')->insert(['company_id' => $company, 'user_id' => $other->id, 'role' => 'SuperAdmin']);
        $this->postJson("$url/settings", ['email' => 'superadmin@example.com', 'role' => 'Viewer'])->assertUnprocessable();
        $this->postJson("$url/settings", ['email' => $other->email, 'role' => 'Remove'])->assertUnprocessable();
        $viewer = User::factory()->create(['name' => 'Aaron']);
        foreach (['SuperAdmin', 'Unknown'] as $role) {
            $this->postJson("$url/settings", ['email' => $viewer->email, 'role' => $role])->assertJsonValidationErrors('role');
        }
        foreach (['Viewer', 'Manager', 'Attendance Officer', 'HR'] as $role) {
            $this->postJson("$url/settings", ['email' => $viewer->email, 'role' => $role])->assertOk();
            $this->getJson("$url/dashboard")->assertJsonCount(3, 'members')
                ->assertJsonPath('members.2.email', $viewer->email)->assertJsonPath('members.2.role', $role);
        }
        $this->postJson("$url/settings", ['email' => $viewer->email, 'role' => 'Remove'])->assertOk();
        $this->getJson("$url/dashboard")->assertJsonCount(2, 'members');
        $this->assertDatabaseHas('users', ['id' => $viewer->id]);
        $this->actingAs($viewer)->getJson("$url/dashboard")->assertForbidden();
    }

    public function test_admin_manages_hr_payroll_and_company_settings(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $url = "/api/companies/$company";
        $admin = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $this->actingAs($admin)->getJson('/api/session')->assertJsonPath('companies.0.role', 'Admin');
        $this->getJson("$url/dashboard")->assertJsonCount(2, 'members')
            ->assertJsonPath('actions', config('hr.role_actions.SuperAdmin'));
        $this->postJson("$url/settings", ['name' => 'Sunrise'])->assertOk();
        $this->assertDatabaseHas('companies', ['id' => $company, 'name' => 'Sunrise']);
        $this->postJson("$url/department", ['name' => 'Marketing'])->assertOk();
        $employee = ['employee_id' => $this->employee($company)];
        $row = $this->getJson("$url/employees")->assertOk()->json('data.0');
        $this->assertSame(1234.56, (float) $row['salary']);
        $this->postJson("$url/employee", ['salary' => 1500] + $row)->assertOk();
        $this->postJson("$url/payroll", $employee + ['month' => today()->format('Y-m'), 'bonus' => 30, 'deductions' => 10])->assertOk();
        $pay = $this->getJson("$url/payroll")->assertOk()->json('data.0');
        $this->assertSame(1520.0, (float) $pay['net']);
        $this->postJson("$url/attendance", $employee + ['day' => today()->toDateString(), 'status' => 'Present', 'check_in' => '08:00'])->assertOk();
        $id = DB::table('attendance')->value('id');
        $this->getJson("$url/attendance/$id")->assertOk();
        $day = today()->addDay()->toDateString();
        $this->postJson("$url/leaves", $employee + ['start' => $day, 'end' => $day, 'type' => 'Annual'])->assertOk();
        $this->postJson("$url/decision", $employee + ['id' => DB::table('leaves')->value('id'), 'status' => 'Rejected'])->assertOk();
        $this->postJson("$url/archive", $employee)->assertOk();
    }

    public function test_only_superadmins_can_grant_change_or_revoke_admin_access(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, ...array_keys(self::STAFF_ROLES));
        $superAdmin = auth()->user();
        $url = "/api/companies/$company";
        $admin = User::factory()->create();
        $other = User::factory()->create();
        $staff = User::factory()->create();
        $roles = array_keys(self::STAFF_ROLES);
        $this->getJson("$url/dashboard")->assertJsonPath('assignable_roles', ['Admin', ...$roles]);
        foreach ([$admin, $other] as $user) {
            $this->postJson("$url/settings", ['email' => $user->email, 'role' => 'Admin'])->assertOk();
        }
        $this->actingAs($admin)->getJson("$url/dashboard")->assertJsonPath('assignable_roles', $roles);
        foreach ([$superAdmin, $admin, $other] as $protected) {
            foreach (['HR', 'Remove'] as $role) {
                $this->postJson("$url/settings", ['email' => $protected->email, 'role' => $role])->assertUnprocessable();
            }
        }
        foreach (['SuperAdmin', 'Admin'] as $role) {
            $this->postJson("$url/settings", ['email' => $staff->email, 'role' => $role])->assertJsonValidationErrors('role');
        }
        foreach ($roles as $role) {
            $this->postJson("$url/settings", ['email' => $staff->email, 'role' => $role])->assertOk();
            $this->assertDatabaseHas('memberships', ['company_id' => $company, 'user_id' => $staff->id, 'role' => $role]);
        }
        $this->postJson("$url/settings", ['email' => $staff->email, 'role' => 'Remove'])->assertOk();
        $this->assertDatabaseMissing('memberships', ['company_id' => $company, 'user_id' => $staff->id]);
        $this->actingAs($superAdmin)->postJson("$url/settings", ['email' => $admin->email, 'role' => 'HR'])->assertOk();
        $this->actingAs($admin)->getJson("$url/payroll")->assertForbidden();
        $this->actingAs($superAdmin)->postJson("$url/settings", ['email' => $other->email, 'role' => 'Remove'])->assertOk();
        $this->actingAs($other)->getJson("$url/dashboard")->assertForbidden();
    }

    public function test_all_department_create_options_and_editor_access(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, ...array_keys(self::STAFF_ROLES));
        $url = "/api/companies/$company";
        $employee = ['employee_id' => $this->employee($company)];
        $options = [
            ['role' => 'SuperAdmin', 'label' => 'SuperAdmin', 'assignable' => false],
            ['role' => 'Admin', 'label' => 'Administrator', 'assignable' => true],
        ];
        $this->getJson("$url/dashboard")->assertJsonPath('all_department_user_roles', $options);
        $admin = User::factory()->create();
        $this->postJson("$url/settings", ['role' => 'Admin', 'email' => $admin->email])->assertOk();
        $options[1]['assignable'] = false;
        $this->actingAs($admin)->getJson("$url/dashboard")->assertJsonPath('all_department_user_roles', $options);
        $account = ['name' => 'Sam', 'email' => 'sam@example.com', 'department_id' => DB::table('departments')->value('id'),
            'password' => 'secret-password', 'password_confirmation' => 'secret-password'];
        foreach (['Administrator', 'Admin'] as $role) {
            $this->postJson("$url/user", compact('role') + $account)->assertJsonValidationErrors('role');
        }
        $this->postJson("$url/user", ['role' => 'Editor'] + $account)->assertOk();
        $editor = User::whereEmail($account['email'])->firstOrFail();
        $this->actingAs($editor)->getJson("$url/dashboard")->assertJsonPath('all_department_user_roles', [])
            ->assertJsonPath('actions', ['view:employees', 'employee', 'department', 'view:attendance', 'attendance', 'view:leaves', 'leaves', 'editLeave']);
        $day = today()->addDay()->toDateString();
        $leave = $employee + ['start' => $day, 'end' => $day, 'type' => 'Annual'];
        $this->postJson("$url/leaves", $leave)->assertOk();
        $id = DB::table('leaves')->value('id');
        $edit = ['id' => $id, 'type' => 'Sick'] + $leave;
        $this->postJson("$url/editLeave", $edit)->assertOk();
        $this->assertDatabaseHas('leaves', ['id' => $id, 'type' => 'Sick', 'status' => 'Pending']);
        $this->assertDatabaseCount('leaves', 1);
        foreach (['decision', 'payroll', 'settings', 'archive', 'user'] as $action) {
            $this->postJson("$url/$action", $edit)->assertForbidden();
        }
        $this->actingAs($admin)->postJson("$url/decision", $edit + ['status' => 'Rejected'])->assertOk();
        $this->actingAs($editor)->postJson("$url/editLeave", $edit)->assertNotFound();
        $this->actingAs($admin)->postJson("$url/roles/delete", ['role' => 'Viewer'])->assertOk();
        $this->getJson("$url/dashboard")->assertJsonPath('all_department_user_roles', $options);
    }

    public function test_all_department_options_only_include_system_roles(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, 'HR');
        $url = "/api/companies/$company";
        $this->postJson("$url/roles/update", [
            'original_role' => 'HR', 'role' => 'Recruiter', 'department_id' => null, 'permissions' => [],
        ])->assertOk();
        $this->postJson("$url/roles", [
            'role' => 'Developer', 'department_id' => DB::table('departments')->value('id'), 'permissions' => [],
        ])->assertOk();
        $dashboard = $this->getJson("$url/dashboard")->assertOk();
        $names = array_column($dashboard->json('all_department_user_roles'), 'role');
        $this->assertSame(['SuperAdmin', 'Admin'], $names);
        $this->assertContains('Recruiter', $dashboard->json('assignable_roles'));
        $this->assertContains('Developer', $dashboard->json('assignable_roles'));
    }

    public function test_manager_and_attendance_officer_have_separate_permissions(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, 'Manager', 'Attendance Officer');
        $url = "/api/companies/$company";
        $employee = ['employee_id' => $this->employee($company)];
        $manager = User::factory()->create();
        $officer = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $manager->email, 'role' => 'Manager'])->assertOk();
        $this->postJson("$url/settings", ['email' => $officer->email, 'role' => 'Attendance Officer'])->assertOk();
        foreach (['Approved', 'Rejected'] as $index => $status) {
            $day = today()->addDays($index + 1)->toDateString();
            $this->postJson("$url/leaves", $employee + ['start' => $day, 'end' => $day, 'type' => 'Annual'])->assertOk();
        }

        $attendance = $employee + ['day' => today()->toDateString(), 'status' => 'Present', 'check_in' => '08:30'];
        $this->actingAs($officer)->getJson("$url/dashboard")->assertJsonPath('actions', ['view:employees', 'view:attendance', 'attendance', 'view:leaves']);
        $this->postJson("$url/attendance", $attendance)->assertOk();
        $this->postJson("$url/attendance", ['check_in' => '09:00'] + $attendance)->assertOk();
        $this->assertDatabaseHas('attendance', $employee + ['check_in' => '09:00']);
        $attendanceId = DB::table('attendance')->value('id');
        $leaves = DB::table('leaves')->orderBy('id')->pluck('id');
        $this->postJson("$url/decision", $employee + ['id' => $leaves[0], 'status' => 'Approved'])->assertForbidden();

        $this->actingAs($manager)->getJson("$url/dashboard")
            ->assertJsonPath('actions', self::STAFF_ROLES['Manager'])
            ->assertJsonCount(3, 'members')->assertJsonCount(0, 'assignable_roles');
        $this->postJson("$url/attendance", $attendance)->assertForbidden();
        foreach (['Approved', 'Rejected'] as $index => $status) {
            $this->postJson("$url/decision", $employee + ['id' => $leaves[$index], 'status' => $status])->assertOk();
            $this->assertDatabaseHas('leaves', ['id' => $leaves[$index], 'status' => $status]);
        }

        $this->actingAs($officer)->getJson("$url/dashboard")->assertJsonCount(0, 'members');
        foreach ([$manager, $officer] as $user) {
            $this->actingAs($user);
            $this->getJson("$url/employees")->assertOk()->assertJsonMissingPath('data.0.salary')->assertJsonMissingPath('data.0.login_status');
            $this->getJson("$url/attendance/$attendanceId")->assertForbidden();
            $this->getJson("$url/payroll")->assertForbidden();
            foreach (['department', 'employee', 'archive', 'leaves', 'payroll', 'settings'] as $action) {
                $this->postJson("$url/$action", $employee)->assertForbidden();
            }
        }
    }

    public function test_account_directory_is_company_scoped_read_only_and_revocable(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, 'Manager');
        $superAdmin = auth()->user();
        $url = "/api/companies/$company";
        $manager = User::factory()->create();
        $admin = User::factory()->create();
        $this->legacyCompany(User::factory()->create()->id);
        $this->postJson("$url/settings", ['email' => $manager->email, 'role' => 'Manager'])->assertOk();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $this->postJson("$url/role-permissions", ['role' => 'Manager', 'permissions' => ['view:users']])->assertOk();

        $response = $this->actingAs($manager)->getJson("$url/dashboard")->assertOk()
            ->assertJsonCount(3, 'members')->assertJsonCount(0, 'assignable_roles')
            ->assertJsonCount(0, 'editable_roles')->assertJsonCount(0, 'permission_defaults')
            ->assertJsonPath('role_permissions', array_replace(config('hr.role_actions'), ['Manager' => ['view:users']]))
            ->assertJsonPath('actions', ['view:users']);
        foreach (['SuperAdmin' => $superAdmin, 'Admin' => $admin, 'Manager' => $manager] as $role => $member) {
            $this->assertContains([
                'user_id' => $member->id, 'name' => $member->name, 'email' => $member->email, 'role' => $role,
                'department_id' => null, 'profile_photo' => null,
            ], $response->json('members'));
        }
        $this->getJson("$url/available-accounts")->assertForbidden();
        foreach (['user', 'user-password', 'settings', 'role-permissions'] as $action) {
            $this->postJson("$url/$action")->assertForbidden();
        }
        $this->actingAs($superAdmin)->postJson("$url/role-permissions", ['role' => 'Manager', 'permissions' => []])->assertOk();
        $this->actingAs($manager)->getJson("$url/dashboard")->assertJsonCount(0, 'members')
            ->assertJsonCount(3, 'role_permissions')
            ->assertJsonPath('role_permissions.Manager', [])->assertJsonPath('actions', []);
    }

    public function test_permissions_apply_to_all_members_of_one_role_and_revocations_take_effect_on_the_next_request(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, 'Viewer');
        $superAdmin = auth()->user();
        $url = "/api/companies/$company";
        $employee = ['employee_id' => $this->employee($company)];
        $day = today()->addDay()->toDateString();
        $this->postJson("$url/leaves", $employee + ['start' => $day, 'end' => $day, 'type' => 'Annual'])->assertOk();
        $viewers = User::factory()->count(2)->create();
        foreach ($viewers as $viewer) {
            $this->postJson("$url/settings", ['role' => 'Viewer', 'email' => $viewer->email])->assertOk();
        }
        $permissions = ['view:attendance', 'attendance', 'view:payroll'];
        $this->postJson("$url/role-permissions", ['role' => 'Viewer', 'permissions' => $permissions])->assertOk();
        $this->getJson("$url/dashboard")->assertJsonPath('role_permissions.Viewer', $permissions);
        foreach ($viewers as $viewer) {
            $this->actingAs($viewer)->getJson("$url/dashboard")->assertJsonPath('actions', $permissions)
                ->assertJsonCount(0, 'recent')->assertJsonCount(0, 'requests')->assertJsonPath('pending', 0)
                ->assertJsonCount(0, 'members')->assertJsonCount(0, 'editable_roles');
            $this->getJson("$url/employees")->assertForbidden();
            $this->getJson("$url/leaves")->assertForbidden();
            $this->getJson("$url/payroll")->assertOk()->assertJsonMissingPath('data.0.email');
            $this->postJson("$url/payroll", $employee)->assertForbidden();
            $this->postJson("$url/attendance", $employee + ['day' => today()->toDateString(), 'status' => 'Present'])->assertOk();
            $this->getJson("$url/attendance")->assertOk()->assertJsonMissingPath('data.0.phone');
            $this->getJson("$url/attendance/1")->assertForbidden();
            $this->postJson("$url/role-permissions", ['role' => 'Viewer', 'permissions' => []])->assertForbidden();
        }
        $this->actingAs($superAdmin)->postJson("$url/role-permissions", ['role' => 'Viewer', 'permissions' => []])->assertOk();
        $this->assertDatabaseCount('role_permissions', 1);
        $this->actingAs($viewers[0])->getJson("$url/dashboard")->assertJsonPath('actions', []);
        $this->getJson("$url/attendance")->assertForbidden();
        $this->postJson("$url/attendance", $employee)->assertForbidden();
        $this->getJson("$url/payroll")->assertForbidden();
    }

    public function test_admin_can_configure_staff_roles_but_cannot_delegate_management_or_edit_protected_roles(): void
    {
        $company = $this->loginSuperAdmin('superadmin@example.com');
        $this->createStaffRoles($company, 'Manager');
        $url = "/api/companies/$company";
        $admin = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $this->actingAs($admin);
        foreach (['SuperAdmin', 'Admin', 'Unknown'] as $role) {
            $this->postJson("$url/role-permissions", ['role' => $role, 'permissions' => []])->assertUnprocessable();
        }
        foreach ([['settings'], ['rolePermissions'], ['decision'], ['invalid'], ['employee', 'archive'], ['view:employees', 'view:employees']] as $invalid) {
            $this->postJson("$url/role-permissions", ['role' => 'Manager', 'permissions' => $invalid])->assertUnprocessable();
        }
        $this->assertDatabaseCount('role_permissions', 1);
        $this->getJson("$url/dashboard")->assertJsonPath('role_permissions.Manager', self::STAFF_ROLES['Manager']);
        $this->postJson("$url/role-permissions", ['role' => 'Manager', 'permissions' => ['view:attendance', 'locations']])->assertOk();
        $this->assertDatabaseHas('role_permissions', ['role' => 'Manager', 'company_id' => $company, 'updated_by' => $admin->id]);
        $other = $this->legacyCompany($admin->id);
        config(['hr.company_id' => $other]);
        $this->getJson("/api/companies/$other/dashboard")->assertJsonMissingPath('role_permissions.Manager');
    }

    public function test_hr_can_edit_attendance_but_cannot_set_or_read_pay(): void
    {
        User::factory()->create(['name' => 'SuperAdmin', 'email' => 'hr@example.com', 'password' => 'secret-password']);
        $company = $this->loginSuperAdmin('manager@example.com');
        $this->createStaffRoles($company, 'HR');
        $id = $this->employee($company);
        $url = "/api/companies/$company";
        $this->postJson("$url/settings", ['email' => 'hr@example.com', 'role' => 'HR'])->assertOk();
        $this->postJson('/api/logout');
        $this->postJson('/api/login', ['name' => 'SuperAdmin', 'email' => 'hr@example.com', 'password' => 'secret-password'])->assertOk();
        $row = $this->getJson("$url/employees")->assertJsonMissingPath('data.0.salary')->json('data.0');
        $this->postJson("$url/employee", $row + ['salary' => 5])->assertOk();
        $this->assertDatabaseHas('employees', ['id' => $id, 'salary' => '1234.56']);
        $this->postJson("$url/attendance", ['employee_id' => $id, 'day' => today()->toDateString(), 'status' => 'Present'])->assertOk();
        $this->getJson("$url/payroll")->assertForbidden();
        $this->postJson("$url/payroll", ['employee_id' => $id])->assertForbidden();
        $this->postJson("$url/settings", ['name' => 'Other'])->assertForbidden();
        $this->postJson("$url/employee", [
            'name' => 'New Staff', 'email' => 'staff@example.com', 'position' => 'Analyst',
            'department_id' => $row['department_id'], 'joined' => '2025-01-01',
            'password' => 'assigned-by-hr', 'password_confirmation' => 'assigned-by-hr',
        ])->assertOk();
        $this->postJson('/api/logout');
        $this->postJson('/api/login', ['email' => 'staff@example.com', 'name' => 'New Staff',
            'password' => 'assigned-by-hr'])->assertOk()->assertJsonPath('employee.name', 'New Staff');
    }

    public function test_tenant_and_role_boundaries(): void
    {
        $this->getJson('/api/companies/1/dashboard')->assertUnauthorized();
        $b = $this->loginSuperAdmin('two@example.com');
        $this->createStaffRoles($b, 'Viewer');
        $credentials = ['name' => 'SuperAdmin', 'email' => 'one@example.com', 'password' => 'secret-password'];
        $other = User::factory()->create($credentials);
        $a = $this->legacyCompany($other->id);
        $id = DB::table('employees')->insertGetId(['company_id' => $a, 'name' => 'Dara', 'email' => 'dara@example.com',
            'position' => 'Analyst', 'joined' => '2025-01-01', 'department_id' => DB::table('departments')->where('company_id', $a)->value('id')]);
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', $credentials)->assertUnprocessable();
        $this->actingAs($other)->getJson('/api/session')->assertJsonPath('user', null)->assertJsonCount(0, 'companies');
        $this->postJson('/api/login', [...$credentials, 'email' => 'two@example.com'])->assertOk();
        $this->getJson("/api/companies/$a/dashboard")->assertForbidden();
        $this->postJson("/api/companies/$b/archive", ['employee_id' => $id])->assertNotFound();
        $this->postJson("/api/companies/$b/employee", ['name' => 'New', 'email' => 'abc@example.com', 'position' => 'Test', 'joined' => '2025-01-01',
            'password' => 'staff-example', 'password_confirmation' => 'staff-example',
            'department_id' => DB::table('departments')->where('company_id', $a)->value('id')])->assertUnprocessable();
        $this->employee($b);
        $this->postJson("/api/companies/$b/settings", ['email' => 'one@example.com', 'role' => 'Viewer'])->assertOk();
        $this->postJson('/api/logout');
        $this->postJson('/api/login', ['name' => 'SuperAdmin', 'email' => 'one@example.com', 'password' => 'secret-password'])->assertOk();
        $this->getJson("/api/companies/$b/employees?q=Dara")->assertOk()->assertJsonCount(1, 'data')->assertJsonMissingPath('data.0.salary');
        $this->getJson("/api/companies/$b/payroll")->assertForbidden();
        $this->postJson("/api/companies/$b/department", ['name' => 'New'])->assertForbidden();
    }

    public function test_dashboard_keeps_decided_requests_when_nothing_is_pending(): void
    {
        $company = $this->loginSuperAdmin('dashboard@example.com');
        $url = "/api/companies/$company";
        $employee = ['employee_id' => $this->employee($company)];
        foreach (['Rejected', 'Approved', 'Approved'] as $index => $status) {
            $day = today()->addDays($index + 1)->toDateString();
            $this->postJson("$url/leaves", $employee + ['start' => $day, 'end' => $day, 'type' => 'Annual'])->assertOk();
            $id = $this->getJson("$url/dashboard")->assertJsonPath('pending', 1)
                ->assertJsonPath('requests.0.status', 'Pending')->json('requests.0.id');
            $this->postJson("$url/decision", $employee + ['id' => $id, 'status' => $status])->assertOk();
        }
        $this->getJson("$url/dashboard")->assertJsonPath('request_total', 3)->assertJsonPath('pending', 0)
            ->assertJsonCount(3, 'requests')->assertJsonPath('requests.0.id', $id)
            ->assertJsonPath('requests.0.status', 'Approved')->assertJsonPath('requests.1.status', 'Approved')
            ->assertJsonPath('requests.2.status', 'Rejected')->assertJsonPath('days.13.leave', 0);
        $other = $this->legacyCompany(auth()->id());
        config(['hr.company_id' => $other]);
        $this->getJson("/api/companies/$other/dashboard")->assertJsonPath('request_total', 0)
            ->assertJsonPath('pending', 0)->assertJsonCount(0, 'requests');
    }

    public function test_reviewed_leave_is_visible_first_and_status_filters_still_work(): void
    {
        $company = $this->loginSuperAdmin('reviewer@example.com');
        $url = "/api/companies/$company";
        $employee = ['employee_id' => $this->employee($company)];
        for ($i = 1; $i <= 14; $i++) {
            $day = today()->addDays($i)->toDateString();
            $this->postJson("$url/leaves", $employee + ['start' => $day, 'end' => $day, 'type' => 'Annual'])->assertOk();
        }
        $older = $this->getJson("$url/leaves?status=Pending&page=2")->assertJsonCount(2, 'data')->json('data');
        foreach (['Approved', 'Rejected'] as $index => $status) {
            $id = $older[$index]['id'];
            $this->postJson("$url/decision", $employee + ['id' => $id, 'status' => $status])->assertOk();
            $this->getJson("$url/leaves?reviewed=$id&q=Dara")->assertOk()->assertJsonPath('total', 14)
                ->assertJsonPath('data.0.id', $id)->assertJsonPath('data.0.status', $status);
            $this->getJson("$url/leaves?status=$status")->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $id);
            $this->getJson("$url/leaves?status=Pending&reviewed=$id")->assertJsonPath('total', 13 - $index)
                ->assertJsonPath('data.0.status', 'Pending');
        }
        $this->getJson("$url/leaves?reviewed=invalid")->assertJsonValidationErrors('reviewed');
        $this->getJson("$url/dashboard")->assertJsonPath('request_total', 14)
            ->assertJsonPath('pending', 12)->assertJsonCount(5, 'requests');
    }

    public function test_leave_attendance_and_payroll(): void
    {
        $company = $this->loginSuperAdmin('test@example.com');
        $url = "/api/companies/$company";
        $employee = ['employee_id' => $this->employee($company)];
        $day = today()->toDateString();
        $leave = $employee + ['start' => $day, 'end' => $day, 'type' => 'Sick'];
        $this->postJson("$url/leaves", $leave)->assertOk();
        $this->postJson("$url/leaves", $leave)->assertUnprocessable();
        $id = $this->getJson("$url/leaves")->assertOk()->json('data.0.id');
        $this->postJson("$url/decision", $employee + ['id' => $id, 'status' => 'Approved'])->assertOk();
        $this->postJson("$url/attendance", $employee + ['day' => $day, 'status' => 'Present'])->assertUnprocessable();
        $this->postJson("$url/attendance", $employee + ['day' => today()->subDay()->toDateString(), 'status' => 'Late', 'check_in' => '09:00'])->assertOk();
        $this->getJson("$url/attendance")->assertOk()->assertJsonPath('data.0.status', 'On leave');
        $this->getJson("$url/dashboard")->assertOk()->assertJsonPath('days.13.leave', 1)->assertJsonPath('days.12.late', 1);
        $pay = $employee + ['month' => today()->format('Y-m'), 'bonus' => '15.55', 'deductions' => '10.10'];
        $this->postJson("$url/payroll", $pay)->assertOk();
        $this->postJson("$url/payroll", $pay)->assertUnprocessable();
        $this->assertEquals(1240.01, $this->getJson("$url/payroll")->assertOk()->json('data.0.net'));
    }
}
