<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CustomRoleTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeding_does_not_create_staff_roles_or_overwrite_roles_created_by_admin(): void
    {
        $super = ['name' => 'SuperAdmin', 'email' => 'super@example.com', 'password' => 'test-password'];
        config(['seed.superadmin' => $super + ['company' => 'HR'], 'seed.admin' => []]);
        $this->seed();
        $company = $this->postJson('/api/login', $super)->assertOk()->json('companies.0.id');
        $url = "/api/companies/$company";
        $options = [
            ['role' => 'SuperAdmin', 'label' => 'SuperAdmin', 'assignable' => false],
            ['role' => 'Admin', 'label' => 'Administrator', 'assignable' => true],
        ];
        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseCount('role_permissions', 0);
        $this->postJson("$url/department", ['name' => 'HR Management'])->assertOk();
        $department = DB::table('departments')->where('company_id', $company)->value('id');
        $this->getJson("$url/dashboard")->assertOk()->assertJsonPath('role', 'SuperAdmin')
            ->assertJsonPath('all_department_user_roles', $options)
            ->assertJsonPath('editable_roles', [])
            ->assertJsonPath('role_permissions', config('hr.role_actions'))
            ->assertJsonMissingPath('role_permissions.Editor')
            ->assertJsonMissingPath('role_permissions.Viewer');
        $admin = User::factory()->create();
        $this->postJson("$url/settings", ['role' => 'Admin', 'email' => $admin->email])->assertOk();
        $this->actingAs($admin)->postJson("$url/roles", [
            'role' => 'Editor', 'department_id' => $department, 'permissions' => ['view:employees'],
        ])->assertOk();
        $this->seed();
        $options[1]['assignable'] = false;
        $this->assertDatabaseCount('role_permissions', 1);
        $this->getJson("$url/dashboard")->assertOk()->assertJsonPath('all_department_user_roles', $options)
            ->assertJsonPath('assignable_roles', ['Editor'])
            ->assertJsonPath('role_departments.Editor', $department)
            ->assertJsonMissingPath('role_permissions.Viewer')
            ->assertJsonPath('role_permissions.Editor', ['view:employees']);
    }

    public function test_admin_can_create_the_first_role_in_a_company_without_staff_roles(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        DB::table('departments')->where('company_id', $company)->delete();
        $url = "/api/companies/$company";
        $this->getJson("$url/dashboard")->assertOk()->assertJsonCount(0, 'departments')
            ->assertJsonCount(2, 'role_permissions')->assertJsonPath('assignable_roles', ['Admin'])
            ->assertJsonPath('editable_roles', [])->assertJsonCount(2, 'all_department_user_roles');

        $admin = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $this->actingAs($admin)->getJson("$url/dashboard")->assertJsonPath('assignable_roles', []);
        $member = User::factory()->create();
        $grant = ['email' => $member->email, 'role' => 'Editor'];
        $this->postJson("$url/settings", $grant)->assertJsonValidationErrors('role');
        $this->postJson("$url/roles", ['role' => 'Editor', 'department_id' => null, 'permissions' => ['view:leaves']])
            ->assertOk();
        $this->getJson("$url/dashboard")->assertJsonPath('editable_roles', ['Editor'])
            ->assertJsonPath('assignable_roles', ['Editor'])->assertJsonCount(2, 'all_department_user_roles')
            ->assertJsonPath('role_permissions.Editor', ['view:leaves']);
        $this->postJson("$url/settings", $grant)->assertOk();
        $this->actingAs($member)->getJson("$url/dashboard")->assertJsonPath('actions', ['view:leaves']);
        $this->postJson("$url/roles", ['role' => 'HR', 'department_id' => null, 'permissions' => []])->assertForbidden();
    }

    public function test_upgrade_preserves_assigned_roles_without_recreating_unused_roles_or_overwriting_permissions(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $url = "/api/companies/$company";
        $this->postJson("$url/roles", ['role' => 'HR', 'department_id' => null, 'permissions' => []])->assertOk();
        foreach (['Viewer', 'HR'] as $role) {
            DB::table('memberships')->insert([
                'company_id' => $company, 'user_id' => User::factory()->create()->id, 'role' => $role,
            ]);
        }

        $migration = require database_path('migrations/2026_12_16_144000_preserve_assigned_staff_roles.php');
        $migration->up();
        $this->getJson("$url/dashboard")->assertOk()->assertJsonCount(4, 'role_permissions')
            ->assertJsonPath('role_permissions.Viewer', self::READ_ACCESS)
            ->assertJsonPath('role_permissions.HR', [])->assertJsonMissingPath('role_permissions.Editor');
    }

    public function test_custom_role_edits_preserve_members_and_deletion_requires_reassignment(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'Viewer');
        $url = "/api/companies/$company";
        $admin = User::factory()->create();
        $member = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $department = DB::table('departments')->value('id');
        $other = DB::table('departments')->insertGetId(['company_id' => $company, 'name' => 'Other']);
        $role = ['role' => 'Lead', 'department_id' => $department, 'permissions' => []];
        $this->postJson("$url/roles", $role)->assertOk();
        $this->postJson("$url/settings", ['email' => $member->email, 'role' => 'Lead'])->assertOk();
        $this->getJson("$url/dashboard")->assertJsonPath('role_departments.Lead', $department);
        $edit = ['original_role' => 'Lead', 'role' => 'Team Lead', 'permissions' => ['view:employees']] + $role;
        $this->actingAs($member)->postJson("$url/roles/update", $edit)->assertForbidden();
        $this->postJson("$url/roles/delete", ['role' => 'Lead'])->assertForbidden();
        $this->actingAs($admin)->postJson("$url/roles/update", ['department_id' => $other] + $edit)->assertUnprocessable();
        $this->postJson("$url/roles/update", ['role' => 'Admin'] + $edit)->assertJsonValidationErrors('role');
        $this->postJson("$url/roles/update", ['permissions' => ['deleteRole']] + $edit)->assertUnprocessable();
        $this->postJson("$url/roles/update", $edit)->assertOk();
        $this->assertDatabaseMissing('role_permissions', ['company_id' => $company, 'role' => 'Lead']);
        $this->actingAs($member)->getJson("$url/dashboard")->assertJsonPath('role', 'Team Lead')
            ->assertJsonPath('department_id', $department)->assertJsonPath('actions', ['view:employees']);
        $this->actingAs($admin)->postJson("$url/roles/delete", ['role' => 'Team Lead'])->assertUnprocessable();
        $this->postJson("$url/settings", ['email' => $member->email, 'role' => 'Viewer'])->assertOk();
        $this->postJson("$url/roles/update", ['original_role' => 'Team Lead', 'department_id' => $other] + $edit)->assertOk();
        $this->getJson("$url/dashboard")->assertJsonPath('role_departments.Team Lead', $other);
        $this->postJson("$url/roles/delete", ['role' => 'Team Lead'])->assertOk();
        $this->getJson("$url/dashboard")->assertJsonMissingPath('role_permissions.Team Lead');
        $this->assertDatabaseHas('memberships', ['user_id' => $member->id, 'role' => 'Viewer']);
        $this->postJson("$url/role-permissions", ['role' => 'Team Lead', 'permissions' => []])->assertUnprocessable();
    }

    public function test_shared_staff_roles_can_be_renamed_and_removed_for_one_company(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, ...array_keys(self::STAFF_ROLES));
        $super = auth()->user();
        $url = "/api/companies/$company";
        $admin = User::factory()->create();
        $member = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $this->postJson("$url/settings", ['email' => $member->email, 'role' => 'HR'])->assertOk();
        $this->actingAs($admin)->postJson("$url/roles/delete", ['role' => 'HR'])->assertUnprocessable();
        $edit = ['original_role' => 'HR', 'role' => 'Recruiter', 'department_id' => null, 'permissions' => ['view:employees']];
        $this->postJson("$url/roles/update", $edit)->assertOk();
        $this->actingAs($member)->getJson("$url/dashboard")->assertJsonPath('role', 'Recruiter')
            ->assertJsonPath('actions', ['view:employees']);
        $this->actingAs($admin)->postJson("$url/role-permissions", ['role' => 'Viewer', 'permissions' => []])->assertOk();
        foreach (['Manager', 'Attendance Officer', 'Viewer', 'Editor'] as $role) {
            $this->postJson("$url/roles/delete", compact('role'))->assertOk();
        }
        $dashboard = $this->getJson("$url/dashboard")->assertOk()
            ->assertJsonPath('assignable_roles', ['Recruiter'])->assertJsonPath('editable_roles', ['Recruiter']);
        foreach (array_keys(self::STAFF_ROLES) as $role) {
            $dashboard->assertJsonMissingPath("role_permissions.$role")->assertJsonMissingPath("permission_defaults.$role");
            $this->postJson("$url/role-permissions", compact('role') + ['permissions' => []])->assertJsonValidationErrors('role');
            $this->postJson("$url/settings", compact('role') + ['email' => $member->email])->assertJsonValidationErrors('role');
        }
        $this->postJson("$url/settings", ['email' => $member->email, 'role' => 'Remove'])->assertOk();
        $this->postJson("$url/roles/delete", ['role' => 'Recruiter'])->assertOk();
        $department = DB::table('departments')->value('id');
        $this->postJson("$url/roles", ['role' => 'HR', 'department_id' => $department, 'permissions' => []])->assertOk();
        $this->getJson("$url/dashboard")->assertJsonPath('assignable_roles', ['HR'])
            ->assertJsonPath('role_departments.HR', $department)->assertJsonPath('role_permissions.HR', []);
        $other = $this->legacyCompany($super->id);
        config(['hr.company_id' => $other]);
        $this->actingAs($super)->getJson("/api/companies/$other/dashboard")
            ->assertJsonPath('role_permissions', config('hr.role_actions'));
    }

    public function test_role_management_protects_administrators_and_other_companies(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'HR');
        $url = "/api/companies/$company";
        $department = DB::table('departments')->value('id');
        $edit = ['role' => 'Custom', 'department_id' => $department, 'permissions' => []];
        $this->postJson("$url/role-permissions", ['role' => 'HR', 'permissions' => []])->assertOk();
        foreach (['SuperAdmin', 'Admin'] as $name) {
            $this->postJson("$url/roles/delete", ['role' => $name])->assertJsonValidationErrors('role');
            $this->postJson("$url/roles/update", ['original_role' => $name] + $edit)->assertJsonValidationErrors('original_role');
        }
        $this->postJson("$url/roles", $edit)->assertOk();
        $other = $this->legacyCompany(auth()->id());
        config(['hr.company_id' => $other]);
        $this->postJson("/api/companies/$other/roles/delete", ['role' => 'Custom'])->assertJsonValidationErrors('role');
        $this->postJson("/api/companies/$other/roles/update", ['original_role' => 'Custom'] + $edit)->assertJsonValidationErrors('original_role');
        $this->assertDatabaseHas('role_permissions', ['company_id' => $company, 'role' => 'Custom']);
    }

    public function test_admin_can_create_assign_and_update_a_custom_role_with_department_limits(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'Viewer');
        $url = "/api/companies/$company";
        $admin = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $this->actingAs($admin);
        $role = 'ប្រធានផ្នែក';
        $permissions = ['view:attendance', 'attendance'];
        $department = DB::table('departments')->value('id');
        $other = DB::table('departments')->insertGetId(['company_id' => $company, 'name' => 'Other']);
        $this->postJson("$url/roles", compact('role', 'permissions'))->assertJsonValidationErrors('department_id');
        $this->postJson("$url/roles", compact('role', 'permissions') + ['department_id' => (string) $department])
            ->assertOk()->assertJsonPath('role', $role)->assertJsonPath('department_id', $department);
        $this->postJson("$url/roles", ['role' => 'Other Lead', 'permissions' => [], 'department_id' => $other])->assertOk();
        $dashboard = $this->getJson("$url/dashboard")->assertOk()->assertJsonPath("role_permissions.$role", $permissions)
            ->assertJsonPath("role_departments.$role", $department)
            ->assertJsonPath('role_departments.Other Lead', $other)
            ->assertJsonPath("permission_defaults.$role", []);
        $this->assertContains($role, $dashboard->json('assignable_roles'));
        $this->assertContains($role, $dashboard->json('editable_roles'));
        $account = ['name' => 'New', 'email' => 'new@example.com', 'role' => $role,
            'password' => 'secret-password', 'password_confirmation' => 'secret-password'];
        foreach ([$other, null] as $invalid) {
            $this->postJson("$url/user", ['department_id' => $invalid] + $account)->assertJsonValidationErrors('department_id');
        }
        $this->postJson("$url/user", $account)->assertOk();
        $member = User::whereEmail($account['email'])->firstOrFail();
        $this->assertDatabaseHas('memberships', ['company_id' => $company, 'user_id' => $member->id, 'role' => $role, 'department_id' => $department]);
        $this->actingAs($member)->getJson("$url/dashboard")->assertJsonPath('role', $role)
            ->assertJsonMissingPath('role_permissions.Other Lead')->assertJsonMissingPath('role_departments.Other Lead')
            ->assertJsonPath('actions', $permissions)->assertJsonCount(1, 'departments')->assertJsonCount(0, 'assignable_roles');
        $this->getJson("$url/attendance")->assertOk();
        $this->getJson("$url/payroll")->assertForbidden();
        $this->postJson("$url/roles", ['role' => 'Other', 'permissions' => []])->assertForbidden();
        $this->postJson("$url/role-permissions", ['role' => $role, 'permissions' => []])->assertForbidden();
        $this->actingAs($admin)->postJson("$url/role-permissions", ['role' => $role, 'permissions' => ['editProfile']])->assertOk();
        $this->assertDatabaseHas('role_permissions', ['role' => $role, 'department_id' => $department]);
        $this->actingAs($member)->getJson("$url/attendance")->assertForbidden();
        $this->getJson("$url/dashboard")->assertJsonPath('actions', ['editProfile']);
        $this->actingAs($admin)->postJson("$url/settings", ['email' => $member->email, 'role' => 'Viewer', 'department_id' => $other])->assertOk();
        $this->postJson("$url/settings", ['email' => $member->email, 'role' => $role, 'department_id' => $other])
            ->assertJsonValidationErrors('department_id');
        $this->postJson("$url/settings", ['email' => $member->email, 'role' => $role, 'department_id' => null])
            ->assertJsonValidationErrors('department_id');
        $this->postJson("$url/settings", ['email' => $member->email, 'role' => $role])->assertOk();
        $this->assertDatabaseHas('memberships', ['user_id' => $member->id, 'role' => $role, 'department_id' => $department]);
        DB::table('memberships')->where('user_id', $member->id)->update(['department_id' => null]);
        $this->actingAs($member)->getJson("$url/dashboard")->assertForbidden();
    }

    public function test_roles_are_company_specific_and_protected_names_and_permissions_cannot_be_granted(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'Manager');
        $url = "/api/companies/$company";
        $scope = ['department_id' => DB::table('departments')->value('id')];
        foreach (['', 'Admin', 'superadmin', 'Manager', 'Remove', 'OWNER', '123', str_repeat('a', 61)] as $name) {
            $this->postJson("$url/roles", $scope + ['role' => $name, 'permissions' => []])->assertJsonValidationErrors('role');
        }
        foreach (['settings', 'createRole', 'rolePermissions', 'createUser', 'payroll'] as $permission) {
            $this->postJson("$url/roles", $scope + ['role' => 'Team Lead', 'permissions' => [$permission]])->assertUnprocessable();
        }
        $this->postJson("$url/roles", $scope + ['role' => 'Team Lead', 'permissions' => []])->assertOk();
        $this->postJson("$url/roles", $scope + ['role' => ' team   LEAD ', 'permissions' => ['view:payroll']])->assertJsonValidationErrors('role');
        $this->getJson("$url/dashboard")->assertJsonPath('role_permissions.Team Lead', []);
        $other = $this->legacyCompany(auth()->id());
        config(['hr.company_id' => $other]);
        $dashboard = $this->getJson("/api/companies/$other/dashboard")->assertOk();
        $this->assertArrayNotHasKey('Team Lead', $dashboard->json('role_permissions'));
        $this->assertNotContains('Team Lead', $dashboard->json('assignable_roles'));
        $this->postJson("/api/companies/$other/roles", $scope + ['role' => 'Team Lead', 'permissions' => []])
            ->assertJsonValidationErrors('department_id');
        $department = DB::table('departments')->where('company_id', $other)->value('id');
        $this->postJson("/api/companies/$other/roles", ['role' => 'Team Lead', 'permissions' => [], 'department_id' => $department])->assertOk();
    }
}
