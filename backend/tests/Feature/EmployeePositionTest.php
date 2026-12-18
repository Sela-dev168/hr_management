<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class EmployeePositionTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_grant_each_employee_role_action_only_in_the_assigned_department(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $url = "/api/companies/$company";
        $it = DB::table('departments')->value('id');
        $other = DB::table('departments')->insertGetId(['company_id' => $company, 'name' => 'Other']);
        $admin = User::factory()->create();
        $manager = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $this->actingAs($admin)->postJson("$url/roles", [
            'role' => 'Manager', 'department_id' => $it, 'permissions' => ['department'],
        ])->assertOk();
        $this->postJson("$url/settings", ['email' => $manager->email, 'role' => 'Manager'])->assertOk();
        $foreign = ['name' => 'Analyst', 'department_id' => $other];
        $this->postJson("$url/positions", $foreign)->assertOk();
        $otherId = DB::table('employee_positions')->where('department_id', $other)->value('id');
        $local = ['name' => 'Developer', 'department_id' => $it];
        $this->actingAs($manager)->postJson("$url/positions", $local)->assertForbidden();

        $grant = function (array $permissions) use ($admin, $manager, $url): void {
            $this->actingAs($admin)->postJson("$url/role-permissions", [
                'role' => 'Manager', 'permissions' => $permissions,
            ])->assertOk();
            $this->actingAs($manager)->getJson("$url/dashboard")->assertOk()
                ->assertJsonPath('actions', $permissions)->assertJsonCount(1, 'departments');
        };
        $grant(['createPosition']);
        $this->postJson("$url/positions", $foreign)->assertForbidden();
        $this->postJson("$url/positions", $local)->assertOk();
        $id = DB::table('employee_positions')->where('department_id', $it)->value('id');
        $edit = ['id' => $id, 'name' => 'Engineer', 'department_id' => $it];
        $this->postJson("$url/positions/update", $edit)->assertForbidden();
        $this->postJson("$url/roles", [])->assertForbidden();
        $this->postJson("$url/department", ['id' => $it, 'name' => 'Test'])->assertForbidden();

        $grant(['updatePosition']);
        $this->postJson("$url/positions", $local)->assertForbidden();
        $this->postJson("$url/positions/update", ['id' => $otherId] + $foreign)->assertForbidden();
        $this->postJson("$url/positions/update", ['id' => $otherId] + $edit)->assertNotFound();
        $this->postJson("$url/positions/update", $edit)->assertOk();
        $this->assertDatabaseHas('employee_positions', $edit);
        $this->postJson("$url/roles/update", [])->assertForbidden();
        $this->postJson("$url/positions/delete", ['id' => $id])->assertForbidden();

        $grant(['deletePosition']);
        $this->postJson("$url/positions/update", $edit)->assertForbidden();
        $this->postJson("$url/roles/delete", [])->assertForbidden();
        $this->postJson("$url/positions/delete", ['id' => $otherId, 'department_id' => $it])->assertNotFound();
        $this->postJson("$url/positions/delete", ['id' => $id])->assertOk();
        $this->assertDatabaseMissing('employee_positions', ['id' => $id]);
        $this->assertDatabaseHas('employee_positions', ['id' => $otherId] + $foreign);
        $grant([]);
        $this->postJson("$url/positions/delete", ['id' => $id])->assertForbidden();
    }

    public function test_employee_roles_are_independent_of_system_permissions_and_memberships(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $url = "/api/companies/$company";
        $dept = DB::table('departments')->value('id');
        $role = ['name' => 'Manager', 'department_id' => $dept];
        $this->postJson("$url/positions", $role + ['permissions' => ['settings']])->assertUnprocessable();
        $this->postJson("$url/positions", $role)->assertOk();
        $this->postJson("$url/positions", ['name' => 'manager'] + $role)->assertUnprocessable();
        $this->postJson("$url/positions", ['name' => 'Administrator'] + $role)->assertUnprocessable();
        $this->postJson("$url/positions", ['name' => 'Analyst'])->assertUnprocessable();
        $member = User::factory()->create();
        $grant = ['email' => $member->email, 'role' => 'Manager', 'department_id' => $dept];
        $this->postJson("$url/settings", $grant)->assertUnprocessable();
        $this->postJson("$url/roles", ['role' => 'Manager', 'department_id' => $dept, 'permissions' => ['view:employees']])->assertOk();
        $this->postJson("$url/settings", $grant)->assertOk();
        $employee = ['name' => 'Dara', 'email' => 'dara@example.com', 'joined' => today()->toDateString(),
            'position_role' => 'Manager', 'department_id' => $dept,
            'password' => 'test-password', 'password_confirmation' => 'test-password'];
        $this->postJson("$url/employee", $employee)->assertOk();
        $id = $this->getJson("$url/dashboard")->assertJsonPath('employee_positions.0.count', 1)
            ->assertJsonCount(1, 'employee_positions')->json('employee_positions.0.id');
        $this->postJson("$url/positions/delete", ['id' => $id])->assertUnprocessable();
        $this->postJson("$url/roles/update", ['original_role' => 'Manager', 'role' => 'Supervisor',
            'department_id' => $dept, 'permissions' => ['view:employees']])->assertOk();
        $this->assertDatabaseHas('employees', ['email' => $employee['email'], 'position' => 'Manager']);
        $this->assertDatabaseHas('employee_positions', ['id' => $id, 'name' => 'Manager']);
        $this->postJson("$url/positions/update", ['id' => $id, 'name' => 'Head', 'department_id' => $dept])->assertOk();
        $this->assertDatabaseHas('employees', ['email' => $employee['email'], 'position' => 'Head']);
        $this->assertDatabaseHas('memberships', ['user_id' => $member->id, 'role' => 'Supervisor']);
        $this->actingAs($member)->getJson("$url/dashboard")->assertJsonPath('actions', ['view:employees']);
        $this->postJson("$url/positions", $role)->assertForbidden();
        $this->postJson("$url/positions/update", ['id' => $id] + $role)->assertForbidden();
        $this->postJson("$url/positions/delete", ['id' => $id])->assertForbidden();
    }

    public function test_positions_are_scoped_to_company_and_department(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $url = "/api/companies/$company";
        $other = $this->legacyCompany(auth()->id());
        $foreign = DB::table('departments')->where('company_id', $other)->value('id');
        $this->postJson("$url/positions", ['department_id' => $foreign, 'name' => 'Engineer'])->assertUnprocessable();
        $one = DB::table('departments')->where('company_id', $company)->value('id');
        $two = DB::table('departments')->insertGetId(['company_id' => $company, 'name' => 'IT']);
        $admin = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $this->actingAs($admin);
        foreach ([$one, $two] as $dept) {
            $this->postJson("$url/positions", ['department_id' => $dept, 'name' => 'Engineer'])->assertOk();
        }
        $this->getJson("$url/dashboard")->assertJsonCount(2, 'employee_positions')->assertJsonCount(2, 'role_permissions');
        $id = DB::table('employee_positions')->where('department_id', $two)->value('id');
        $this->postJson("$url/positions/update", ['id' => $id, 'department_id' => $one, 'name' => 'Test'])->assertNotFound();
        $this->postJson("$url/departments/delete", ['id' => $two])->assertUnprocessable();
        $this->postJson("$url/positions/delete", ['id' => $id])->assertOk();
        $this->postJson("$url/departments/delete", ['id' => $two])->assertOk();
    }

    public function test_upgrade_preserves_job_titles_and_assigned_system_access(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $url = "/api/companies/$company";
        $dept = DB::table('departments')->value('id');
        $this->postJson("$url/roles", ['role' => 'Manager', 'department_id' => $dept, 'permissions' => ['view:leaves']])->assertOk();
        $this->postJson("$url/roles", ['role' => 'Developer', 'department_id' => $dept, 'permissions' => []])->assertOk();
        $user = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $user->email, 'role' => 'Manager', 'department_id' => $dept])->assertOk();
        DB::table('employees')->insert(['name' => 'Employee', 'email' => 'staff@example.com', 'company_id' => $company,
            'position' => 'Designer', 'department_id' => $dept, 'joined' => today()->toDateString()]);
        $migration = require database_path('migrations/2026_12_16_153651_create_employee_positions_table.php');
        $migration->down();
        $migration->up();

        $this->assertDatabaseHas('employee_positions', ['department_id' => $dept, 'name' => 'Designer']);
        $this->assertDatabaseHas('employee_positions', ['department_id' => $dept, 'name' => 'Manager']);
        $this->assertDatabaseHas('employee_positions', ['department_id' => $dept, 'name' => 'Developer']);
        $this->assertNotNull(DB::table('role_permissions')->where('role', 'Developer')->value('deleted_at'));
        $this->actingAs($user)->getJson("$url/dashboard")->assertJsonPath('actions', ['view:leaves'])
            ->assertJsonPath('department_id', $dept)->assertJsonCount(3, 'employee_positions')
            ->assertJsonMissingPath('role_permissions.Developer');
    }
}
