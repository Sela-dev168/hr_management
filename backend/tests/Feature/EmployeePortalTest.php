<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class EmployeePortalTest extends TestCase
{
    use RefreshDatabase;

    private const LOCATION = ['latitude' => 11.567, 'longitude' => 104.923, 'accuracy' => 12.5];

    private function onboard(): array
    {
        $this->travelTo(Carbon::parse('2026-12-13 08:30:15'));
        $this->loginSuperAdmin('superadmin@example.com', 'Sunrise', 'a-test-password');
        $this->postJson('/api/companies/1/employee', [
            'name' => 'Sok Dara', 'email' => 'Dara@gmail.com', 'department_id' => 1,
            'position' => 'Supervisor', 'joined' => '2026-12-01',
            'password' => 'new-staff-password', 'password_confirmation' => 'new-staff-password',
        ])->assertOk()->assertExactJson([]);
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('new-staff-password', DB::table('employee_logins')->value('password_hash')));
        $this->getJson('/api/companies/1/employees')->assertJsonMissingPath('data.0.password')
            ->assertJsonMissingPath('data.0.password_hash')->assertJsonPath('data.0.login_status', 'Active');

        return ['name' => 'Sok Dara', 'email' => 'Dara@gmail.com', 'password' => 'new-staff-password'];
    }

    public function test_employee_login_and_existing_sessions_are_limited_to_the_configured_company(): void
    {
        $login = $this->onboard();
        $other = $this->legacyCompany(auth()->id());
        config(['hr.company_id' => $other]);
        $this->postJson("/api/companies/$other/employee", $login + [
            'position' => 'Designer', 'department_id' => DB::table('departments')->where('company_id', $other)->value('id'),
            'joined' => '2026-12-01',
            'password_confirmation' => $login['password'],
        ])->assertOk();
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', $login)->assertOk()->assertJsonPath('employee.company', 'Legacy');
        config(['hr.company_id' => 1]);
        $this->getJson('/api/employee/leaves')->assertUnauthorized();
        $this->getJson('/api/session')->assertJsonPath('employee', null);
        $this->postJson('/api/login', $login + ['company' => $other])->assertJsonValidationErrors('company');
        $this->postJson('/api/login', $login)->assertOk()->assertJsonPath('employee.company', 'Sunrise');
    }

    public function test_shared_name_and_email_do_not_give_an_employee_workspace_access(): void
    {
        $this->onboard();
        $identity = ['name' => 'SuperAdmin', 'email' => 'superadmin@example.com'];
        $this->postJson('/api/companies/1/employee', $identity + [
            'position' => 'Designer', 'department_id' => 1, 'joined' => '2026-12-01',
            'password' => 'staff-password', 'password_confirmation' => 'staff-password',
        ])->assertOk();
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', $identity + ['password' => 'invalid-password'])->assertUnprocessable();
        $this->postJson('/api/login', $identity + ['password' => 'staff-password'])->assertOk()
            ->assertJsonPath('user', null)->assertJsonPath('employee.position', 'Designer')->assertJsonCount(0, 'companies');
        $this->getJson('/api/companies/1/dashboard')->assertUnauthorized();
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', $identity + ['password' => 'a-test-password'])->assertOk()
            ->assertJsonPath('employee', null)->assertJsonPath('companies.0.role', 'SuperAdmin');
    }

    public function test_manual_punches_are_personal_and_persist_across_login(): void
    {
        $login = $this->onboard();
        $this->postJson('/api/employee/check-in')->assertUnauthorized();
        $this->postJson('/api/login', $login)->assertOk()->assertJsonPath('user', null)
            ->assertJsonPath('employee.company', 'Sunrise')->assertJsonCount(0, 'employee.history');
        $this->getJson('/api/companies/1/dashboard')->assertUnauthorized();
        $this->postJson('/api/employee/check-out', self::LOCATION)->assertUnprocessable();
        $this->postJson('/api/employee/check-in', self::LOCATION + ['employee_id' => 999, 'day' => '2025-05-05', 'check_in' => '03:00'])
            ->assertOk()->assertJsonPath('employee.history.0.check_in', '08:30:15');
        $this->postJson('/api/employee/check-in', self::LOCATION)->assertUnprocessable();
        $this->postJson('/api/logout')->assertOk()->assertJsonPath('employee', null);
        $this->assertDatabaseHas('attendance', ['employee_id' => 1, 'company_id' => 1, 'check_out' => null]);
        $this->postJson('/api/employee/check-out')->assertUnauthorized();
        $this->postJson('/api/login', $login + ['code' => 'expired-code'])->assertUnprocessable();
        $this->travel(8)->hours();
        $this->postJson('/api/login', $login)->assertOk();
        $this->postJson('/api/employee/check-out', self::LOCATION)->assertOk()->assertJsonPath('employee.history.0.check_out', '16:30:15');
        $this->postJson('/api/employee/check-out', self::LOCATION)->assertUnprocessable();
        $this->assertDatabaseCount('attendance', 1);
        $this->postJson('/api/logout');
        $this->postJson('/api/login', ['name' => 'SuperAdmin', 'email' => 'superadmin@example.com', 'password' => 'a-test-password'])->assertOk();
        $this->getJson('/api/companies/1/attendance')->assertJsonPath('data.0.check_in', '08:30:15')
            ->assertJsonPath('data.0.check_out', '16:30:15');
    }

    public function test_three_sessions_on_one_day_keep_all_times_and_count_once(): void
    {
        $login = $this->onboard();
        $this->postJson('/api/login', $login)->assertOk();
        for ($i = 1; $i <= 3; $i++) {
            $this->postJson('/api/employee/check-in', self::LOCATION)->assertOk()
                ->assertJsonCount($i, 'employee.history')
                ->assertJsonPath('employee.history.0.number', $i)
                ->assertJsonPath('employee.history.0.check_out', null);
            $this->postJson('/api/employee/check-in', self::LOCATION)->assertUnprocessable();
            $this->travel(1)->hour();
            $this->postJson('/api/employee/check-out', self::LOCATION)->assertOk();
            $this->postJson('/api/employee/check-out', self::LOCATION)->assertUnprocessable();
            $this->travel(15)->minutes();
        }
        $this->getJson('/api/session')->assertJsonCount(3, 'employee.history')
            ->assertJsonPath('employee.history.0.check_in', '11:00:15')
            ->assertJsonPath('employee.history.0.check_out', '12:00:15')
            ->assertJsonPath('employee.history.1.check_in', '09:45:15')
            ->assertJsonPath('employee.history.1.check_out', '10:45:15')
            ->assertJsonPath('employee.history.2.check_in', '08:30:15')
            ->assertJsonPath('employee.history.2.check_out', '09:30:15');
        $this->assertDatabaseCount('attendance', 3);
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', ['name' => 'SuperAdmin', 'email' => 'superadmin@example.com', 'password' => 'a-test-password'])->assertOk();
        $this->getJson('/api/companies/1/dashboard')->assertJsonPath('days.13.present', 1);
        $this->getJson('/api/companies/1/attendance')->assertJsonCount(3, 'data')
            ->assertJsonPath('total', 3)
            ->assertJsonPath('data.2.check_in', '08:30:15')
            ->assertJsonPath('data.1.check_out', '10:45:15')
            ->assertJsonPath('data.0.check_in', '11:00:15');
        $entry = ['employee_id' => 1, 'day' => '2026-12-13', 'status' => 'Present'];
        $this->postJson('/api/companies/1/attendance', $entry + ['check_in' => '10:15'])->assertUnprocessable();
        $this->postJson('/api/companies/1/attendance', $entry + ['check_in' => '11:00', 'check_out' => '12:01'])->assertOk();
        $this->getJson('/api/companies/1/attendance')->assertJsonCount(3, 'data')->assertJsonPath('data.2.check_in', '08:30:15');
    }

    public function test_reopening_a_completed_hr_record_preserves_late_status_and_next_day_is_independent(): void
    {
        $login = $this->onboard();
        $this->postJson('/api/companies/1/attendance', ['employee_id' => 1, 'day' => '2026-12-13',
            'status' => 'Late', 'check_in' => '08:00', 'check_out' => '09:00'])->assertOk();
        $this->postJson('/api/login', $login)->assertOk();
        $this->postJson('/api/employee/check-in', self::LOCATION)->assertUnprocessable();
        $this->travel(1)->hour();
        $this->postJson('/api/employee/check-in', self::LOCATION)->assertOk()->assertJsonPath('employee.history.0.status', 'Late')
            ->assertJsonPath('employee.history.1.check_out', '09:00');
        $this->travel(1)->hour();
        $this->postJson('/api/employee/check-out', self::LOCATION)->assertOk();
        $this->travel(1)->day();
        $this->postJson('/api/employee/check-in', self::LOCATION)->assertOk()->assertJsonPath('employee.history.0.number', 1)
            ->assertJsonPath('employee.history.0.status', 'Present')->assertJsonCount(3, 'employee.history');
        $this->assertDatabaseCount('attendance', 3);
    }

    public function test_both_punches_require_coordinates_and_a_failed_punch_changes_nothing(): void
    {
        $login = $this->onboard();
        $this->postJson('/api/login', $login)->assertOk();
        $this->postJson('/api/employee/check-in')->assertUnprocessable()->assertJsonValidationErrors(['latitude', 'longitude']);
        $this->assertDatabaseCount('attendance', 0);

        $this->postJson('/api/employee/check-in', self::LOCATION)->assertOk();
        $this->travel(1)->hour();
        $this->postJson('/api/employee/check-out')->assertUnprocessable()->assertJsonValidationErrors(['latitude', 'longitude']);
        $this->postJson('/api/employee/check-out', ['latitude' => 11.5, 'longitude' => 181])
            ->assertUnprocessable()->assertJsonValidationErrors('longitude');
        $this->assertDatabaseHas('attendance', ['check_out' => null, 'check_out_location' => null]);
        $this->postJson('/api/employee/check-out', self::LOCATION)->assertOk();
        $this->postJson('/api/employee/check-in')->assertUnprocessable()->assertJsonValidationErrors(['latitude', 'longitude']);
        $this->assertDatabaseCount('attendance', 1);
    }

    public function test_per_session_locations_are_validated_and_scoped(): void
    {
        $login = $this->onboard();
        $this->postJson('/api/login', $login)->assertOk();
        $this->postJson('/api/employee/check-in', ['latitude' => 91, 'longitude' => 104])->assertUnprocessable();
        $this->postJson('/api/employee/check-in', ['longitude' => 104])->assertUnprocessable();
        $start = self::LOCATION;
        $end = ['latitude' => 11.555, 'longitude' => 104.912, 'accuracy' => 18.5];
        $id = $this->postJson('/api/employee/check-in', $start)->assertOk()->json('employee.history.0.attendance_id');
        $this->travel(1)->hour();
        $this->postJson('/api/employee/check-out', $end)->assertOk()->assertJsonPath('employee.history.0.attendance_id', $id);
        $this->postJson('/api/employee/check-in', self::LOCATION)->assertOk()->assertJsonCount(2, 'employee.history');
        $this->getJson("/api/employee/attendance/$id")->assertOk()->assertJsonPath('check_in_location', $start)
            ->assertJsonPath('check_out_location', $end);
        $this->postJson('/api/logout')->assertOk();
        $this->getJson("/api/employee/attendance/$id")->assertUnauthorized();
        $this->postJson('/api/login', ['name' => 'SuperAdmin', 'email' => 'superadmin@example.com', 'password' => 'a-test-password'])->assertOk();
        $this->getJson('/api/companies/1/attendance')->assertJsonMissingPath('data.1.check_in_location');
        $this->getJson("/api/companies/1/attendance/$id")->assertOk()->assertJsonPath('check_out_location.latitude', $end['latitude']);
        $other = $this->legacyCompany(auth()->id());
        $this->getJson("/api/companies/$other/attendance/$id")->assertForbidden();
        DB::table('memberships')->where('company_id', 1)->update(['role' => 'Viewer']);
        $this->getJson("/api/companies/1/attendance/$id")->assertForbidden();
    }

    public function test_hr_can_keep_seconds_in_attendance_edits(): void
    {
        $this->onboard();
        $entry = ['employee_id' => 1, 'day' => '2026-12-13', 'status' => 'Present', 'check_in' => '08:30:15'];
        $this->postJson('/api/companies/1/attendance', $entry + ['check_out' => '08:30:14'])->assertUnprocessable();
        $this->postJson('/api/companies/1/attendance', $entry + ['check_out' => '08:30:21'])->assertOk();
        $this->assertDatabaseHas('attendance', ['employee_id' => 1, 'check_out' => '08:30:21']);
    }

    public function test_password_required_and_must_match_on_creation(): void
    {
        $this->onboard();
        $fields = ['name' => 'Other', 'email' => 'other@example.com', 'department_id' => 1,
            'position' => 'Chef', 'joined' => '2026-01-01'];
        foreach ([[], ['password' => '1234567', 'password_confirmation' => '1234567'],
            ['password' => 'staff-example', 'password_confirmation' => 'other-example']] as $invalid) {
            $this->postJson('/api/companies/1/employee', $fields + $invalid)->assertUnprocessable()->assertJsonValidationErrors('password');
        }
        $this->assertDatabaseCount('employees', 1);
        $this->postJson('/api/companies/1/employee', $fields + [
            'password' => '12345678', 'password_confirmation' => '12345678',
        ])->assertOk();
        $this->postJson('/api/logout')->assertOk();
        $identity = ['name' => $fields['name'], 'email' => $fields['email']];
        $this->postJson('/api/login', $identity + ['password' => '1234567'])->assertJsonValidationErrors('password');
        $this->postJson('/api/login', $identity + ['password' => '12345678'])->assertOk()
            ->assertJsonPath('employee.name', $fields['name']);
    }

    public function test_profile_edits_reset_and_archiving(): void
    {
        $login = $this->onboard();
        $row = $this->getJson('/api/companies/1/employees')->json('data.0');
        $previous = DB::table('employee_logins')->first();
        $this->postJson('/api/companies/1/employee', $row + ['password' => '', 'password_confirmation' => ''])->assertOk();
        $this->assertSame($previous->password_hash, DB::table('employee_logins')->value('password_hash'));
        $this->postJson('/api/companies/1/employee', $row + [
            'password' => 'replacement-pass', 'password_confirmation' => 'replacement-pass',
        ])->assertOk();
        $this->assertNotSame($previous->session_version, DB::table('employee_logins')->value('session_version'));
        $this->postJson('/api/login', $login)->assertUnprocessable();
        $login['password'] = 'replacement-pass';
        $this->postJson('/api/login', array_replace($login, ['company' => 2]))->assertUnprocessable();
        $this->postJson('/api/login', $login)->assertOk();
        DB::table('employees')->update(['archived' => today()->toDateString()]);
        $this->postJson('/api/employee/check-in')->assertUnauthorized();
        $this->getJson('/api/session')->assertJsonPath('employee', null);
        $this->postJson('/api/login', $login)->assertUnprocessable();
    }

    public function test_personal_leave_goes_to_the_company_for_review_and_only_the_requester_can_read_it(): void
    {
        $login = $this->onboard();
        $path = '/api/employee/leaves';
        $leave = ['type' => 'Sick', 'start' => '2026-12-13', 'end' => '2026-12-14', 'reason' => 'Appointment'];
        $this->getJson($path)->assertUnauthorized();
        $this->postJson($path, $leave)->assertUnauthorized();
        $other = ['name' => 'Other', 'email' => 'other@example.com', 'password' => 'staff-example'];
        $this->postJson('/api/companies/1/employee', $other + ['department_id' => 1, 'position' => 'Chef',
            'joined' => '2026-01-01', 'password_confirmation' => 'staff-example'])->assertOk();
        $this->postJson('/api/login', $login)->assertOk();
        $this->postJson($path, $leave + ['company_id' => 2, 'employee_id' => 2, 'status' => 'Approved'])->assertOk();
        $id = $this->getJson($path)->assertOk()->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.status', 'Pending')->assertJsonPath('data.0.reason', 'Appointment')->json('data.0.id');
        $this->getJson('/api/session')->assertJsonPath('employee.on_leave', false)->assertJsonCount(0, 'employee.notifications');
        $this->postJson('/api/login', $other)->assertOk();
        $this->getJson($path.'?employee_id=1')->assertJsonCount(0, 'data');
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', ['name' => 'SuperAdmin', 'email' => 'superadmin@example.com', 'password' => 'a-test-password'])->assertOk();
        $this->getJson('/api/companies/1/dashboard')->assertJsonPath('pending', 1);
        $this->getJson('/api/companies/1/leaves?status=Pending')->assertJsonPath('data.0.name', $login['name'])
            ->assertJsonPath('data.0.id', $id);
        $this->postJson('/api/companies/1/decision', ['id' => $id, 'employee_id' => 1, 'status' => 'Approved'])->assertOk();
        $this->postJson("$path/$id/read")->assertUnauthorized();
        $this->postJson('/api/login', $other)->assertJsonCount(0, 'employee.notifications');
        $this->postJson("$path/$id/read")->assertOk()->assertJsonCount(0, 'employee.notifications');
        $this->postJson('/api/login', $login)->assertJsonPath('employee.on_leave', true)
            ->assertJsonCount(1, 'employee.notifications')->assertJsonPath('employee.notifications.0.id', $id)
            ->assertJsonPath('employee.notifications.0.status', 'Approved')
            ->assertJsonPath('employee.notifications.0.start', $leave['start']);
        $this->postJson("$path/$id/read")->assertOk()->assertJsonCount(0, 'employee.notifications');
        $this->getJson('/api/session')->assertJsonCount(0, 'employee.notifications');
        $this->getJson($path)->assertJsonPath('data.0.status', 'Approved');
        $this->postJson($path, $leave)->assertUnprocessable();
    }

    public function test_personal_leave_validates_dates_and_allows_resubmission_after_rejection(): void
    {
        $login = $this->onboard();
        $path = '/api/employee/leaves';
        $leave = ['type' => 'Annual', 'start' => '2026-12-18', 'end' => '2026-12-18'];
        $this->postJson('/api/login', $login)->assertOk();
        $this->postJson($path, ['type' => 'Other', 'start' => '2026-11-10', 'end' => '2026-11-09',
            'reason' => str_repeat('x', 251)])->assertJsonValidationErrors(['type', 'start', 'end', 'reason']);
        $this->postJson($path, $leave)->assertOk();
        $this->postJson($path, ['end' => '2026-12-19'] + $leave)->assertJsonValidationErrors('start');
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', ['name' => 'SuperAdmin', 'email' => 'superadmin@example.com', 'password' => 'a-test-password'])->assertOk();
        $this->postJson('/api/companies/1/decision', ['id' => 1, 'employee_id' => 1, 'status' => 'Rejected'])->assertOk();
        $this->postJson('/api/login', $login)->assertOk()->assertJsonPath('employee.notifications.0.status', 'Rejected');
        $this->postJson($path, $leave)->assertOk();
        $this->getJson('/api/session')->assertJsonCount(1, 'employee.notifications');
        $this->postJson("$path/1/read")->assertOk()->assertJsonCount(0, 'employee.notifications');
        $this->getJson($path)->assertJsonPath('data.0.status', 'Pending')->assertJsonPath('data.1.status', 'Rejected');
        DB::table('employees')->update(['archived' => today()->toDateString()]);
        $this->getJson($path)->assertUnauthorized();
        $this->postJson($path, $leave)->assertUnauthorized();
    }

    public function test_approved_leave_blocks_punches_and_history_is_private(): void
    {
        $login = $this->onboard();
        DB::table('leaves')->insert(['employee_id' => 1, 'company_id' => 1, 'type' => 'Annual',
            'status' => 'Approved', 'start' => '2026-12-13', 'end' => '2026-12-14']);
        $this->postJson('/api/companies/1/employee', ['name' => 'Other', 'email' => 'other@example.com',
            'password' => 'staff-example', 'password_confirmation' => 'staff-example',
            'department_id' => 1, 'position' => 'Chef', 'joined' => '2026-01-01'])->assertOk();
        $this->postJson('/api/companies/1/attendance', ['employee_id' => 2, 'day' => '2026-12-13', 'status' => 'Present'])->assertOk();
        $this->postJson('/api/login', $login)->assertJsonPath('employee.on_leave', true)
            ->assertJsonCount(0, 'employee.history');
        $this->postJson('/api/employee/check-in', self::LOCATION)->assertUnprocessable();
        $this->assertDatabaseCount('attendance', 1);
    }
}
