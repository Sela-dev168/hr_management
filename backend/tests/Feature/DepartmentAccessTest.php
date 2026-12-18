<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class DepartmentAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_grant_department_creation_independently_of_renaming_and_access(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $url = "/api/companies/$company";
        $assigned = DB::table('departments')->where('company_id', $company)->value('id');
        $admin = User::factory()->create();
        $manager = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $this->actingAs($admin)->postJson("$url/roles", [
            'role' => 'Manager', 'department_id' => $assigned, 'permissions' => ['department'],
        ])->assertOk();
        $this->postJson("$url/settings", ['email' => $manager->email, 'role' => 'Manager'])->assertOk();
        $this->actingAs($manager)->postJson("$url/department", ['name' => 'Finance'])->assertForbidden();
        $this->postJson("$url/department", ['id' => $assigned, 'name' => 'IT'])->assertOk();

        $this->actingAs($admin)->postJson("$url/role-permissions", [
            'role' => 'Manager', 'permissions' => ['createDepartment'],
        ])->assertOk();
        $this->actingAs($manager)->postJson("$url/department", ['name' => 'Finance'])->assertOk();
        $this->assertDatabaseHas('departments', ['company_id' => $company, 'name' => 'Finance']);
        $this->postJson("$url/department", ['id' => $assigned, 'name' => 'Changed'])->assertForbidden();
        $this->postJson("$url/departments/delete", ['id' => $assigned])->assertForbidden();
        $this->getJson("$url/dashboard")->assertJsonPath('actions', ['createDepartment'])
            ->assertJsonCount(1, 'departments')->assertJsonPath('departments.0.name', 'IT');

        $this->actingAs($admin)->getJson("$url/dashboard")->assertJsonCount(2, 'departments');
        $this->postJson("$url/role-permissions", ['role' => 'Manager', 'permissions' => []])->assertOk();
        $this->actingAs($manager)->postJson("$url/department", ['name' => 'Sales'])->assertForbidden();
    }

    public function test_only_administrators_can_delete_empty_departments_in_their_company(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'HR');
        $url = "/api/companies/$company";
        $general = DB::table('departments')->value('id');
        $other = $this->legacyCompany(auth()->id());
        $foreign = DB::table('departments')->where('company_id', $other)->value('id');
        $this->postJson("$url/departments/delete", ['id' => $foreign])->assertNotFound();
        $this->assertDatabaseHas('departments', ['id' => $foreign]);
        $hr = User::factory()->create();
        $admin = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $this->postJson("$url/settings", ['email' => $hr->email, 'role' => 'HR', 'department_id' => $general])->assertOk();
        $this->postJson("$url/departments/delete", ['id' => $general])->assertUnprocessable();
        $empty = DB::table('departments')->insertGetId(['company_id' => $company, 'name' => 'Empty']);
        $this->actingAs($hr)->postJson("$url/departments/delete", ['id' => $empty])->assertForbidden();
        $this->actingAs($admin)->postJson("$url/departments/delete", ['id' => $empty])->assertOk();
        $this->assertDatabaseMissing('departments', ['id' => $empty]);
        $team = DB::table('departments')->insertGetId(['company_id' => $company, 'name' => 'Team']);
        $this->postJson("$url/roles", ['role' => 'Lead', 'department_id' => $team, 'permissions' => []])->assertOk();
        $this->postJson("$url/departments/delete", ['id' => $team])->assertUnprocessable();
        $this->assertDatabaseHas('departments', ['id' => $team]);
    }

    public function test_employee_positions_follow_employee_roles_without_granting_management_access(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $url = "/api/companies/$company";
        $general = DB::table('departments')->value('id');
        $dev = DB::table('departments')->insertGetId(['company_id' => $company, 'name' => 'Development']);
        $this->postJson("$url/positions", ['name' => 'Developer', 'department_id' => $dev])->assertOk();
        $this->postJson("$url/positions", ['name' => 'Manager', 'department_id' => $general])->assertOk();
        $this->createStaffRoles($company, 'Viewer');
        $employee = ['name' => 'Employee', 'email' => 'staff@example.com', 'joined' => today()->toDateString(),
            'password' => 'secret-password', 'password_confirmation' => 'secret-password', 'position_role' => 'Developer'];
        $this->postJson("$url/employee", ['department_id' => $general] + $employee)->assertUnprocessable();
        foreach (['Admin', 'SuperAdmin', 'Missing', 'Viewer'] as $role) {
            $this->postJson("$url/employee", ['department_id' => $dev, 'position_role' => $role] + $employee)
                ->assertJsonValidationErrors('position_role');
        }
        $this->postJson("$url/employee", ['department_id' => $dev] + $employee)->assertOk();
        $this->assertDatabaseHas('employees', ['department_id' => $dev, 'position' => 'Developer']);
        $this->assertDatabaseMissing('users', ['email' => $employee['email']]);
        $id = DB::table('employees')->where('email', $employee['email'])->value('id');
        $this->postJson("$url/employee", ['id' => $id, 'department_id' => $general, 'position_role' => 'Manager'] + $employee)->assertOk();
        $this->assertDatabaseHas('employees', ['id' => $id, 'department_id' => $general, 'position' => 'Manager']);
        $this->postJson("$url/departments/delete", ['id' => $general])->assertUnprocessable();
        DB::table('employees')->where('id', $id)->update(['archived' => today()->toDateString()]);
        $this->postJson("$url/departments/delete", ['id' => $general])->assertUnprocessable();
        $this->assertDatabaseHas('departments', ['id' => $general]);
    }

    public function test_department_employee_column_only_lists_active_employees_within_the_viewers_scope(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'Viewer');
        $super = auth()->user();
        $url = "/api/companies/$company";
        $general = DB::table('departments')->value('id');
        $other = DB::table('departments')->insertGetId(['company_id' => $company, 'name' => 'Other']);
        $viewer = User::factory()->create();
        $this->postJson("$url/settings", ['role' => 'Viewer', 'email' => $viewer->email, 'department_id' => $general])->assertOk();
        $employee = ['company_id' => $company, 'department_id' => $general, 'name' => 'Dara',
            'position' => 'Developer', 'joined' => today()->toDateString()];
        $id = DB::table('employees')->insertGetId(['email' => 'dara@example.com'] + $employee);
        DB::table('employees')->insert(['email' => 'other@example.com', 'department_id' => $other] + $employee);
        DB::table('employees')->insert(['email' => 'archived@example.com', 'archived' => today()->toDateString()] + $employee);
        $path = "$url/departments/$general/employees";
        $this->actingAs($viewer)->getJson($path)->assertOk()
            ->assertExactJson([['id' => $id, 'name' => 'Dara', 'position' => 'Developer']]);
        $this->getJson("$url/departments/$other/employees")->assertNotFound();
        $this->actingAs($super)->postJson("$url/role-permissions", ['role' => 'Viewer', 'permissions' => []])->assertOk();
        $this->actingAs($viewer)->getJson($path)->assertForbidden();
    }

    public function test_admins_create_and_reassign_accounts_without_changing_role_permissions(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'Manager');
        $super = auth()->user();
        $url = "/api/companies/$company";
        $general = DB::table('departments')->value('id');
        $dev = DB::table('departments')->insertGetId(['company_id' => $company, 'name' => 'Development']);
        $legacy = $this->legacyCompany(User::factory()->create()->id);
        $foreign = DB::table('departments')->where('company_id', $legacy)->value('id');
        $account = ['name' => 'Sela', 'email' => 'sela@example.com', 'role' => 'Manager',
            'password' => 'secret-password', 'password_confirmation' => 'secret-password'];
        $this->postJson("$url/user", ['department_id' => $foreign] + $account)->assertJsonValidationErrors('department_id');
        $this->postJson("$url/user", ['role' => 'Admin', 'department_id' => $dev] + $account)->assertJsonValidationErrors('department_id');
        $this->postJson("$url/user", ['department_id' => $dev] + $account)->assertOk();
        $manager = User::whereEmail($account['email'])->firstOrFail();
        $admin = User::factory()->create();
        $this->postJson("$url/settings", ['email' => $admin->email, 'role' => 'Admin'])->assertOk();
        $this->actingAs($admin)->postJson("$url/user", ['email' => 'other@example.com', 'department_id' => (string) $general] + $account)->assertOk();
        $this->getJson("$url/dashboard")->assertJsonCount(2, 'departments')->assertJsonCount(4, 'members')
            ->assertJsonFragment(['department_id' => $dev, 'email' => $manager->email]);
        $this->actingAs($manager)->getJson("$url/dashboard")->assertOk()
            ->assertJsonCount(3, 'members')->assertJsonCount(0, 'assignable_roles')
            ->assertJsonPath('members.0.user_id', $super->id)
            ->assertJsonPath('members.1.user_id', $admin->id)
            ->assertJsonPath('members.2.user_id', $manager->id);
        $this->actingAs($admin);
        $access = ['role' => 'Manager', 'email' => $manager->email];
        $this->postJson("$url/settings", $access + ['department_id' => $foreign])->assertJsonValidationErrors('department_id');
        $this->postJson("$url/settings", $access + ['department_id' => $general, 'previous_department_id' => (string) $dev])->assertOk();
        $this->postJson("$url/settings", $access + ['department_id' => null, 'previous_department_id' => $dev])->assertUnprocessable();
        $this->postJson("$url/settings", $access + ['profile_access' => 'allow'])->assertOk();
        $this->actingAs($manager)->getJson("$url/dashboard")->assertJsonPath('department_id', $general)
            ->assertJsonCount(1, 'departments')->assertJsonCount(4, 'members')->assertJsonPath('role', 'Manager');
        $this->postJson("$url/settings", $access + ['department_id' => null])->assertForbidden();
        $this->postJson("$url/user", $account)->assertForbidden();
        $this->postJson("$url/attendance", [])->assertForbidden();
        $this->actingAs($super)->postJson("$url/settings", ['role' => 'Admin', 'email' => $manager->email])->assertOk();
        $this->actingAs($manager)->getJson("$url/dashboard")->assertJsonPath('department_id', null)
            ->assertJsonCount(2, 'departments');
    }

    public function test_department_applies_to_dashboard_lists_photos_locations_and_all_employee_writes(): void
    {
        $company = $this->loginSuperAdmin('super@example.com');
        $this->createStaffRoles($company, 'HR');
        $super = auth()->user();
        $url = "/api/companies/$company";
        $general = DB::table('departments')->value('id');
        $dev = DB::table('departments')->insertGetId(['company_id' => $company, 'name' => 'Development']);
        $hr = User::factory()->create();
        $access = ['role' => 'HR', 'email' => $hr->email];
        $this->postJson("$url/settings", $access + ['department_id' => $general])->assertOk();
        $this->postJson("$url/role-permissions", ['role' => 'HR',
            'permissions' => [...self::STAFF_ROLES['HR'], 'view:users', 'view:payroll', 'payroll']])->assertOk();
        Storage::fake('local');
        $photo = (string) Str::uuid();
        Storage::disk('local')->put("profiles/$photo.jpg", 'image');
        $super->profile_photo = $photo;
        $super->save();
        $this->getJson("$url/profile-photo/$photo")->assertOk();
        $day = today()->toDateString();
        $tomorrow = today()->addDay()->toDateString();
        $employees = $attendance = $requests = [];
        foreach ([$general, $dev] as $dept) {
            $employees[$dept] = DB::table('employees')->insertGetId([
                'company_id' => $company, 'department_id' => $dept, 'name' => "Person $dept",
                'email' => "employee$dept@example.com", 'position' => 'Developer', 'joined' => $day,
            ]);
            $key = ['company_id' => $company, 'employee_id' => $employees[$dept]];
            $attendance[$dept] = DB::table('attendance')->insertGetId($key + ['day' => $day, 'status' => 'Present']);
            $requests[$dept] = DB::table('leaves')->insertGetId($key + [
                'status' => 'Pending', 'type' => 'Annual', 'start' => $tomorrow, 'end' => $tomorrow,
            ]);
        }
        $this->getJson("$url/dashboard")->assertJsonPath('days.13.total', 2)->assertJsonPath('pending', 2);
        $this->actingAs($hr)->getJson("$url/dashboard?department_id=$dev")->assertOk()
            ->assertJsonPath('days.13.total', 1)->assertJsonPath('days.13.present', 1)
            ->assertJsonPath('pending', 1)->assertJsonPath('request_total', 1)
            ->assertJsonPath('requests.0.id', $requests[$general])->assertJsonCount(1, 'recent')
            ->assertJsonCount(2, 'members')->assertJsonPath('members.0.email', $super->email)
            ->assertJsonPath('members.1.email', $hr->email);
        $this->getJson("$url/profile-photo/$photo")->assertOk();
        foreach (['employees', 'attendance', 'leaves', 'payroll'] as $section) {
            $this->getJson("$url/$section")->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.name', "Person $general");
            $this->getJson("$url/$section?department=$dev")->assertJsonPath('total', 0);
        }
        $this->getJson("$url/attendance/".$attendance[$general])->assertOk();
        $this->getJson("$url/attendance/".$attendance[$dev])->assertNotFound();
        foreach (['archive', 'attendance', 'leaves', 'decision', 'payroll'] as $action) {
            $this->postJson("$url/$action", ['employee_id' => $employees[$dev], 'department_id' => $general])->assertNotFound();
        }
        $this->postJson("$url/decision", ['employee_id' => $employees[$general], 'id' => $requests[$dev], 'status' => 'Approved'])->assertNotFound();
        $this->postJson("$url/decision", ['employee_id' => $employees[$general], 'id' => $requests[$general], 'status' => 'Approved'])->assertOk();
        $this->postJson("$url/department", ['name' => 'New'])->assertForbidden();
        $this->postJson("$url/department", ['id' => $dev, 'name' => 'Other'])->assertNotFound();
        $this->postJson("$url/department", ['id' => $general, 'name' => 'Office'])->assertOk();
        $employee = ['name' => 'New', 'email' => 'new@example.com', 'position' => 'Lead', 'joined' => $day,
            'password' => 'secret-password', 'password_confirmation' => 'secret-password'];
        $this->postJson("$url/employee", ['department_id' => $dev] + $employee)->assertForbidden();
        $this->postJson("$url/employee", ['department_id' => $dev, 'id' => $employees[$general]] + $employee)->assertForbidden();
        $this->postJson("$url/employee", ['department_id' => $general, 'id' => $employees[$dev]] + $employee)->assertNotFound();
        $this->postJson("$url/employee", ['department_id' => (string) $general] + $employee)->assertOk();

        $this->actingAs($super)->postJson("$url/settings", $access + ['department_id' => $dev])->assertOk();
        $this->actingAs($hr)->getJson("$url/dashboard")->assertJsonPath('departments.0.id', $dev)
            ->assertJsonPath('requests.0.id', $requests[$dev])->assertJsonPath('days.13.total', 1);
        $this->getJson("$url/attendance/".$attendance[$general])->assertNotFound();
    }
}
