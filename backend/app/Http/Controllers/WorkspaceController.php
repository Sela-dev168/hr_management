<?php

namespace App\Http\Controllers;

use App\Http\ProfilePhoto;
use App\Http\RolePermissions;
use App\Http\SubmitLeaveRequest;
use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class WorkspaceController extends Controller
{
    private function rows(string $table, int $company): Builder
    {
        $query = DB::table($table)->where("$table.company_id", $company);
        $department = request()->attributes->get('department_id');
        if ($department === null) {
            return $query;
        }

        return match ($table) {
            'departments' => $query->where('departments.id', $department),
            'employees', 'employee_positions' => $query->where("$table.department_id", $department),
            'attendance', 'leaves', 'payroll' => $query->whereIn("$table.employee_id",
                $this->rows('employees', $company)->select('id')),
        };
    }

    private function employees(int $company): Builder
    {
        return $this->rows('employees', $company)->whereNull('archived');
    }

    private function leave(int $company): Builder
    {
        return $this->rows('leaves', $company)->join('employees', 'employee_id', '=', 'employees.id')
            ->select('leaves.id', 'leaves.company_id', 'leaves.employee_id', 'leaves.status', 'leaves.type',
                'leaves.start', 'leaves.end', 'leaves.reason', 'employees.name', 'employees.position');
    }

    public function dashboard(Request $request, int $company): array
    {
        $actions = $request->attributes->get('actions');
        $role = $request->attributes->get('role');
        $showLeaves = in_array('view:leaves', $actions, true);
        $showEmployees = in_array('view:employees', $actions, true);
        $departments = $this->rows('departments', $company)
            ->select('departments.*')->selectSub($this->employees($company)
            ->whereColumn('department_id', 'departments.id')->selectRaw('count(*)'), 'count')
            ->orderByDesc('count')->orderBy('id')->get();
        $positions = $this->rows('employee_positions', $company)
            ->select('id', 'department_id', 'name')
            ->selectSub($this->employees($company)
                ->whereColumn('employees.department_id', 'employee_positions.department_id')
                ->whereColumn('employees.position', 'employee_positions.name')->selectRaw('count(*)'), 'count')
            ->orderBy('name')->get();
        $dates = array_map(fn (int $i): string => today()->subDays($i)->toDateString(), range(13, 0));
        $headcounts = $this->rows('employees', $company)->where(fn (Builder $q) => $q->whereNull('archived')->orWhere('archived', '>', $dates[0]));
        $leaveCounts = $this->rows('leaves', $company)->where('status', 'Approved')->where('end', '>=', $dates[0])->where('start', '<=', $dates[13]);
        foreach ($dates as $index => $day) {
            $headcounts->selectRaw("count(case when joined <= ? and (archived is null or archived > ?) then 1 end) as d$index", [$day, $day]);
            $leaveCounts->selectRaw("count(case when start <= ? and \"end\" >= ? then 1 end) as d$index", [$day, $day]);
        }
        $totals = $headcounts->first();
        $approved = $leaveCounts->first();
        $attendance = $this->rows('attendance', $company)->where('session_no', 1)->where('day', '>=', $dates[0])
            ->join('employees', 'employees.id', '=', 'attendance.employee_id')
            ->where(fn (Builder $q) => $q->whereNull('archived')->orWhereColumn('archived', '>', 'day'))
            ->selectRaw("day, sum(case when status = 'Present' then 1 else 0 end) as present, sum(case when status = 'Late' then 1 else 0 end) as late, sum(case when status = 'Absent' then 1 else 0 end) as absent")
            ->groupBy('day')->get()->keyBy('day');
        $days = [];
        foreach ($dates as $index => $day) {
            $row = $attendance->get($day);
            $days[] = [
                'day' => $day,
                'total' => (int) $totals->{"d$index"},
                'present' => (int) ($row->present ?? 0) + (int) ($row->late ?? 0),
                'late' => (int) ($row->late ?? 0),
                'absent' => (int) ($row->absent ?? 0),
                'leave' => (int) $approved->{"d$index"},
            ];
        }
        $requestCounts = $showLeaves ? $this->rows('leaves', $company)
            ->selectRaw("count(*) as total, count(case when status = 'Pending' then 1 end) as pending")
            ->first() : null;
        $requests = $showLeaves ? $this->leave($company)->orderByDesc('leaves.id')->limit(5)->get() : [];
        $recent = $showEmployees ? $this->employees($company)->join('departments', 'department_id', '=', 'departments.id')
            ->orderByDesc('joined')->orderByDesc('employees.id')->limit(5)
            ->get(['employees.id', 'employees.name', 'position', 'joined', 'departments.name as department']) : [];
        $assignable = $request->attributes->get('assignable_roles');
        $editable = $request->attributes->get('editable_roles');
        $allDepartmentRoles = [];
        if (in_array('createUser', $actions, true)) {
            foreach (config('hr.all_department_user_roles') as $name => $label) {
                $allDepartmentRoles[] = [
                    'role' => $name,
                    'label' => $label,
                    'assignable' => in_array($name, $assignable, true),
                ];
            }
        }
        $members = in_array('view:users', $actions, true) ? RolePermissions::directoryMembers($company, $request->attributes->get('department_id'))
            ->orderByRaw("case role when 'SuperAdmin' then 0 when 'Admin' then 1 else 2 end")->orderBy('name')->orderBy('user_id')
            ->get(['user_id', 'name', 'email', 'role', 'department_id', 'profile_photo', ...($assignable ? ['profile_access'] : [])]) : [];

        return ['days' => $days, 'departments' => $departments, 'employee_positions' => $positions,
            'pending' => (int) $requestCounts?->pending,
            'request_total' => (int) $requestCounts?->total, 'requests' => $requests, 'recent' => $recent, 'members' => $members,
            'actions' => $actions, 'role' => $role, 'assignable_roles' => $assignable,
            'all_department_user_roles' => $allDepartmentRoles,
            'department_id' => $request->attributes->get('department_id'),
            'role_permissions' => $request->attributes->get('role_permissions'),
            'role_departments' => (object) $request->attributes->get('role_departments'),
            'permission_defaults' => $assignable ? array_intersect_key(config('hr.role_actions'), $request->attributes->get('role_permissions')) + array_fill_keys($editable, []) : [],
            'editable_roles' => $assignable ? $editable : [],
            'permission_dependencies' => config('hr.permission_dependencies')];
    }

    public function departmentEmployees(Request $request, int $company, int $department): array
    {
        abort_unless(in_array('view:employees', $request->attributes->get('actions'), true), 403);
        $this->rows('departments', $company)->where('id', $department)->firstOrFail(['id']);

        return $this->employees($company)->where('department_id', $department)
            ->orderBy('name')->orderBy('id')->get(['id', 'name', 'position'])->all();
    }

    public function listing(Request $request, int $company, string $section): array
    {
        $actions = $request->attributes->get('actions');
        abort_unless(in_array('view:'.$section, $actions, true), 403);
        $showContacts = in_array('view:employees', $actions, true);
        $request->validate(['q' => 'nullable|string|max:200', 'day' => 'sometimes|date_format:Y-m-d', 'month' => 'sometimes|date_format:Y-m',
            'department' => 'nullable|integer', 'page' => 'nullable|integer|min:1', 'status' => 'nullable|string|max:50']);
        $day = $request->input('day', today()->toDateString());
        $query = $this->rows('employees', $company)
            ->join('departments', 'departments.id', '=', 'employees.department_id')
            ->select('employees.id', 'employees.name', 'position', 'department_id', 'departments.name as department');
        if ($showContacts) {
            $query->addSelect('joined', 'email', 'phone', 'archived');
        }
        if ($section === 'employees') {
            if (in_array('employee', $request->attributes->get('actions'), true)) {
                $query->leftJoin('employee_logins', 'employee_logins.employee_id', '=', 'employees.id')
                    ->selectRaw("case when employee_logins.password_hash is not null then 'Active' else 'None' end as login_status");
            }
            if (in_array('view:payroll', $actions, true)) {
                $query->addSelect('salary');
            }
            if ($request->status === 'Archived') {
                $query->whereNotNull('archived');
            } else {
                $query->whereNull('archived');
            }
            $query->orderByDesc('employees.id');
        } elseif ($section === 'attendance') {
            $query->where('joined', '<=', $day)->where(fn (Builder $q) => $q->whereNull('archived')->orWhere('archived', '>', $day))
                ->leftJoin('attendance', fn ($join) => $join->on('attendance.employee_id', '=', 'employees.id')->where('day', $day))
                ->leftJoin('leaves', fn ($join) => $join->on('leaves.employee_id', '=', 'employees.id')
                    ->where('leaves.status', 'Approved')->where('start', '<=', $day)->where('end', '>=', $day))
                ->addSelect('attendance.id as attendance_id', 'attendance.day', 'attendance.session_no as number', 'check_in', 'check_out')
                ->selectRaw('count(attendance.id) over (partition by employees.id) as session_count')
                ->selectRaw("case when leaves.id is not null then 'On leave' else coalesce(attendance.status,'Unmarked') end as status")
                ->orderByRaw('case when check_in is null then 1 else 0 end')
                ->orderByDesc('check_in')->orderBy('employees.name')->orderBy('employees.id')->orderByDesc('session_no');
        } elseif ($section === 'leaves') {
            $query = $this->leave($company);
            if ($request->status) {
                $query->where('leaves.status', $request->status);
            } elseif ($request->filled('reviewed')) {
                $request->validate(['reviewed' => 'integer|min:1']);
                $query->orderByRaw('case when leaves.id = ? then 0 else 1 end', [$request->integer('reviewed')]);
            }
            $query->orderByDesc('leaves.id');
        } else {
            abort_unless($section === 'payroll', 403);
            $month = $request->input('month', today()->format('Y-m'));
            $query->leftJoin('payroll', fn ($join) => $join->on('employee_id', '=', 'employees.id')->where('month', $month))
                ->where(fn (Builder $q) => $q->whereNotNull('payroll.id')->orWhere(fn (Builder $q) => $q->whereNull('archived')->where('joined', '<=', date('Y-m-t', strtotime("$month-01")))))
                ->addSelect('salary', 'base', 'bonus', 'deductions', 'net', 'status')->orderBy('employees.id');
        }
        if ($request->department) {
            $query->where('department_id', $request->department);
        }
        if ($request->q) {
            $search = '%'.$request->q.'%';
            $query->where(function (Builder $q) use ($search, $showContacts): void {
                $q->whereLike('employees.name', $search)->orWhereLike('position', $search);
                if ($showContacts) {
                    $q->orWhereLike('email', $search);
                }
            });
        }

        return $query->paginate(12)->toArray();
    }

    public function attendanceDetails(Request $request, int $company, int $attendance): array
    {
        abort_unless(in_array('locations', $request->attributes->get('actions'), true), 403);

        return EmployeePortalController::sessionDetails($attendance, $this->rows('attendance', $company));
    }

    public function department(Request $request, int $company): array
    {
        $request->validate(['id' => 'nullable|integer']);
        $data = $request->validate(['name' => ['required', 'string', 'max:80', Rule::unique('departments')->where('company_id', $company)->ignore($request->integer('id'))]]);
        if ($request->filled('id')) {
            $row = $this->rows('departments', $company)->where('id', $request->id);
            $row->firstOrFail();
            $row->update($data);
        } else {
            DB::table('departments')->insert(['company_id' => $company] + $data);
        }

        return [];
    }

    public function deleteDepartment(Request $request, int $company): array
    {
        $this->assignableRoles($request, $company);
        abort_if($request->attributes->get('department_id') !== null, 403);
        $request->validate(['id' => 'required|integer|min:1']);
        $id = $request->integer('id');

        DB::transaction(function () use ($company, $id): void {
            $department = DB::table('departments')->where(['company_id' => $company, 'id' => $id]);
            $department->lockForUpdate()->firstOrFail();
            $scope = ['company_id' => $company, 'department_id' => $id];
            $this->reject(DB::table('employees')->where($scope)->exists(),
                'This department still has employees, including archived records.');
            $this->reject(DB::table('memberships')->where($scope)->exists(),
                'Reassign users before deleting this department.');
            $this->reject(DB::table('role_permissions')->where($scope)->whereNull('deleted_at')->exists(),
                'Move or delete system roles in User Management first.');
            $this->reject(DB::table('employee_positions')->where($scope)->exists(),
                'Remove employee roles from this department first.');
            DB::table('role_permissions')->where($scope)->whereNotNull('deleted_at')->update(['department_id' => null]);
            $department->delete();
        });

        return [];
    }

    public function employee(Request $request, int $company): array
    {
        return DB::transaction(fn (): array => $this->saveEmployee($request, $company));
    }

    private function saveEmployee(Request $request, int $company): array
    {
        $request->validate([
            'id' => 'nullable|integer|min:1',
            'email' => 'required|email',
            'password' => ['required_without:id', 'nullable', 'string', 'min:8', 'max:72', 'confirmed'],
        ]);
        $password = $request->input('password');
        $this->reject($password !== null && strlen($password) > 72, 'Password must be at most 72 bytes.');
        $request->merge(['email' => strtolower($request->email)]);
        $department = $request->attributes->get('department_id');
        abort_if($department !== null && $request->integer('department_id') !== $department, 403);
        $positionField = $request->has('position_role') ? 'position_role' : 'position';
        $selected = $request->validate([$positionField => 'required|string|max:100'])[$positionField];
        $legacyTitle = $positionField === 'position' && $request->filled('id')
            && $this->employees($company)->where(['id' => $request->integer('id'),
                'department_id' => $request->integer('department_id'), 'position' => $selected])->exists();
        if (! $legacyTitle && ($positionField === 'position_role' || $this->rows('employee_positions', $company)->exists())) {
            $position = $this->rows('employee_positions', $company)
                ->where(['department_id' => $request->integer('department_id'), 'name' => $selected])
                ->sharedLock()->first();
            if (! $position) {
                throw ValidationException::withMessages([$positionField => 'Select an available role in this department.']);
            }
            $request->merge(['position' => $position->name]);
        }
        $data = $request->validate(['name' => 'required|string|max:100', 'position' => 'required|string|max:100',
            'joined' => 'required|date_format:Y-m-d|before_or_equal:today', 'phone' => 'nullable|string|max:40',
            'department_id' => ['required', 'integer', Rule::exists('departments', 'id')->where('company_id', $company)],
            'email' => ['max:200', Rule::unique('employees')->where('company_id', $company)->ignore($request->integer('id'))],
            'salary' => in_array('payroll', $request->attributes->get('actions'), true) ? 'sometimes|required|numeric|decimal:0,2|between:0,99999999' : 'exclude']);
        if ($request->id) {
            $row = $this->employees($company)->where('id', $request->id);
            $employee = $row->lockForUpdate()->firstOrFail();
            if ($data['joined'] !== $employee->joined) {
                $this->reject($this->rows('attendance', $company)->where('employee_id', $employee->id)->where('day', '<', $data['joined'])->exists()
                    || $this->rows('leaves', $company)->where('employee_id', $employee->id)->where('start', '<', $data['joined'])->exists(),
                    'Start date conflicts with existing records.');
            }
            $row->update($data);
            $id = $employee->id;
            if ($password === null) {
                if ($data['email'] !== $employee->email || $data['name'] !== $employee->name) {
                    DB::table('employee_logins')->where('employee_id', $id)->update(['session_version' => Str::random(40)]);
                }

                return [];
            }
        } else {
            $id = DB::table('employees')->insertGetId(['company_id' => $company] + $data);
        }

        DB::table('employee_logins')->updateOrInsert(['employee_id' => $id], [
            'password_hash' => Hash::make($password),
            'session_version' => Str::random(40),
            'code_hash' => null,
            'expires_at' => null,
        ]);

        return [];
    }

    private function reject(bool $condition, string $message): void
    {
        if ($condition) {
            throw ValidationException::withMessages(['record' => $message]);
        }
    }

    public function record(Request $request, int $company, string $action): array
    {
        $request->validate(['employee_id' => 'required|integer']);

        return DB::transaction(function () use ($request, $company, $action): array {
            $employee = $this->employees($company)->where('id', $request->employee_id)->lockForUpdate()->firstOrFail();
            $key = ['company_id' => $company, 'employee_id' => $employee->id];
            $leaves = DB::table('leaves')->where($key);
            if ($action === 'archive') {
                $this->reject($leaves->where(fn (Builder $q) => $q->where('status', 'Pending')->orWhere(fn (Builder $q) => $q->where('status', 'Approved')->where('end', '>=', today()->toDateString())))->exists(),
                    'Resolve pending or upcoming leave before archiving.');
                $this->employees($company)->where('id', $employee->id)->update(['archived' => today()->toDateString()]);
            } elseif ($action === 'attendance') {
                $request->validate(['attendance_id' => 'nullable|integer|min:1']);
                $data = $request->validate(['day' => "required|date_format:Y-m-d|after_or_equal:$employee->joined|before_or_equal:today",
                    'status' => 'required|in:Present,Late,Absent', 'check_in' => 'nullable|date_format:H:i,H:i:s|required_with:check_out',
                    'check_out' => 'nullable|date_format:H:i,H:i:s']);
                if ($data['status'] !== 'Absent' && ! empty($data['check_out'])) {
                    $this->reject(strtotime($data['check_out']) <= strtotime($data['check_in']), 'Check out must be after check in.');
                }
                $this->reject($leaves->where('status', 'Approved')->where('start', '<=', $data['day'])->where('end', '>=', $data['day'])->exists(),
                    'Already on approved leave.');
                if ($data['status'] === 'Absent') {
                    $data['check_in'] = $data['check_out'] = null;
                }
                $dayKey = $key + ['day' => $data['day']];
                $sessions = DB::table('attendance')->where($dayKey)->orderBy('session_no')->lockForUpdate()->get();
                $current = $request->filled('attendance_id') ? $sessions->firstWhere('id', $request->integer('attendance_id')) : $sessions->last();
                abort_if($request->filled('attendance_id') && ! $current, 404);
                $data += ['check_in' => null, 'check_out' => null];
                if (! $current) {
                    DB::table('attendance')->insert($dayKey + $data);
                } else {
                    if ($sessions->count() > 1) {
                        $before = $sessions->firstWhere('session_no', $current->session_no - 1);
                        $after = $sessions->firstWhere('session_no', $current->session_no + 1);
                        $this->reject(! $data['check_in']
                            || ($before && strtotime($data['check_in']) < strtotime($before->check_out))
                            || ($after && (! $data['check_out'] || strtotime($data['check_out']) > strtotime($after->check_in))),
                            'Times must not overlap another session.');
                    }
                    foreach (['check_in', 'check_out'] as $field) {
                        if (! $data[$field]) {
                            $data[$field.'_location'] = null;
                        } elseif ($current->{$field.'_location'} && strtotime($data[$field]) !== strtotime($current->$field)) {
                            $point = json_decode($current->{$field.'_location'}, true, flags: JSON_THROW_ON_ERROR);
                            $point['original_time'] ??= $current->$field;
                            $data[$field.'_location'] = json_encode($point, JSON_THROW_ON_ERROR);
                        }
                    }
                    DB::table('attendance')->where('id', $current->id)->update($data);
                    if ($current->status !== $data['status']) {
                        DB::table('attendance')->where($dayKey)->update(['status' => $data['status']]);
                    }
                }
            } elseif ($action === 'leaves') {
                SubmitLeaveRequest::store($request, $employee);
            } elseif ($action === 'editLeave') {
                $request->validate(['id' => 'required|integer|min:1']);
                SubmitLeaveRequest::store($request, $employee, $request->integer('id'));
            } elseif ($action === 'decision') {
                $request->validate(['id' => 'required|integer', 'status' => 'required|in:Approved,Rejected']);
                $row = $leaves->where('id', $request->id)->where('status', 'Pending');
                $leave = $row->firstOrFail();
                if ($request->status === 'Approved') {
                    $attendance = DB::table('attendance')->where($key)->whereBetween('day', [$leave->start, $leave->end]);
                    $this->reject((clone $attendance)->whereIn('status', ['Present', 'Late'])->exists(), 'Attendance conflicts with leave dates.');
                    $attendance->where('status', 'Absent')->delete();
                }
                $row->update(['status' => $request->status, 'decided_at' => now()]);
            } else {
                abort_unless($action === 'payroll' && in_array('payroll', $request->attributes->get('actions'), true), 403);
                $data = $request->validate(['month' => 'required|date_format:Y-m', 'bonus' => 'required|numeric|decimal:0,2|between:0,99999999',
                    'deductions' => 'required|numeric|decimal:0,2|between:0,99999999']);
                $this->reject($data['month'] < substr($employee->joined, 0, 7), 'Payroll predates employment.');
                $net = round($employee->salary + $data['bonus'] - $data['deductions'], 2);
                $this->reject($net < 0, 'Deductions exceed gross pay.');
                $this->reject(DB::table('payroll')->where($key)->where('month', $data['month'])->exists(), 'Already recorded for this month.');
                DB::table('payroll')->insert($key + $data + ['base' => $employee->salary, 'net' => $net, 'status' => 'Recorded']);
            }

            return [];
        });
    }

    public function createRole(Request $request, int $company): array
    {
        $this->assignableRoles($request, $company);

        return $this->saveRole($request, $company);
    }

    public function updateRole(Request $request, int $company): array
    {
        $this->assignableRoles($request, $company);
        $data = $request->validate([
            'original_role' => ['required', 'string', Rule::in($request->attributes->get('editable_roles'))],
        ]);

        return $this->saveRole($request, $company, $data['original_role']);
    }

    private function saveRole(Request $request, int $company, ?string $original = null): array
    {
        $data = $request->validate([
            'role' => ['required', 'string', 'max:60', 'regex:/^\p{L}[\p{L}\p{M}\p{N}\p{Zs}\x{200B}\x{200C}\x{200D}&()_.\/-]*$/u'],
            'department_id' => ['present', 'nullable', 'integer', Rule::exists('departments', 'id')->where('company_id', $company)],
        ], ['role.regex' => 'Start the role name with a letter and use a valid name.']);
        $role = Str::squish($data['role']);
        $department = isset($data['department_id']) ? (int) $data['department_id'] : null;
        $permissions = $this->validatedPermissions($request);
        DB::transaction(function () use ($request, $company, $role, $department, $permissions, $original): void {
            $roles = $this->lockRoles($company, $original);
            $existing = [...array_keys($roles['permissions']), 'Remove', 'Owner', 'Administrator'];
            foreach ($existing as $name) {
                if ($name !== $original && Str::lower($name) === Str::lower($role)) {
                    throw ValidationException::withMessages(['role' => 'This role name is already in use or reserved.']);
                }
            }
            $values = [
                'company_id' => $company, 'role' => $role, 'department_id' => $department,
                'permissions' => json_encode($permissions, JSON_THROW_ON_ERROR),
                'updated_by' => $request->user()->id, 'updated_at' => now(), 'deleted_at' => null,
            ];
            if ($original !== null) {
                $key = ['company_id' => $company, 'role' => $original];
                $members = DB::table('memberships')->where($key);
                $this->reject(($roles['departments'][$original] ?? null) !== $department && $members->exists(),
                    'Reassign users before moving this role to another department.');
                if ($original !== $role) {
                    DB::table('role_permissions')->where($key)->delete();
                    $members->update(['role' => $role]);
                }
            }
            DB::table('role_permissions')->upsert([$values], ['company_id', 'role'],
                ['department_id', 'permissions', 'updated_by', 'updated_at', 'deleted_at']);
        });

        return ['role' => $role, 'permissions' => $permissions, 'department_id' => $department];
    }

    public function deleteRole(Request $request, int $company): array
    {
        $this->assignableRoles($request, $company);
        $data = $request->validate([
            'role' => ['required', 'string', Rule::in($request->attributes->get('editable_roles'))],
        ]);
        $key = ['company_id' => $company, 'role' => $data['role']];
        DB::transaction(function () use ($key): void {
            $this->lockRoles($key['company_id'], $key['role']);
            $this->reject(DB::table('memberships')->where($key)->exists(), 'Reassign users before deleting this role.');
            DB::table('role_permissions')->where($key)->delete();
        });

        return [];
    }

    // Configured roles may have no row yet. Lock their company before checking current access.
    private function lockRoles(int $company, ?string $role, bool $write = true): array
    {
        DB::table('companies')->where('id', $company)->lock($write)->firstOrFail();
        $roles = RolePermissions::forCompany($company);
        abort_if($role !== null && ! isset($roles['permissions'][$role]), 404);

        return $roles;
    }

    /** @return list<string> */
    private function validatedPermissions(Request $request): array
    {
        $rules = config('hr.permission_dependencies');
        $data = $request->validate([
            'permissions' => ['present', 'array', 'list', 'max:'.count($rules)],
            'permissions.*' => ['string', 'distinct', Rule::in(array_keys($rules))],
        ]);
        $permissions = $data['permissions'];
        foreach ($permissions as $permission) {
            $this->reject(array_diff($rules[$permission], $permissions) !== [], 'Required permissions are missing.');
        }

        return $permissions;
    }

    public function rolePermissions(Request $request, int $company): array
    {
        $this->assignableRoles($request, $company);
        $data = $request->validate([
            'role' => ['required', 'string', Rule::in($request->attributes->get('editable_roles'))],
        ]);
        $permissions = $this->validatedPermissions($request);
        $key = ['company_id' => $company, 'role' => $data['role']];
        $values = [
            'permissions' => json_encode($permissions, JSON_THROW_ON_ERROR),
            'updated_by' => $request->user()->id, 'updated_at' => now(),
        ];
        DB::transaction(function () use ($key, $values): void {
            $this->lockRoles($key['company_id'], $key['role']);
            DB::table('role_permissions')->upsert([$key + $values], ['company_id', 'role'], array_keys($values));
        });

        return ['role' => $data['role'], 'permissions' => $permissions];
    }

    /** @return list<string> */
    private function assignableRoles(Request $request, int $company): array
    {
        $assignable = $request->attributes->get('assignable_roles');
        abort_if(! isset(config('hr.assignable_roles')[$request->attributes->get('role')])
            || DB::table('companies')->where('id', $company)->value('demo'), 403);

        return $assignable;
    }

    private function departmentRules(int $company): array
    {
        return ['nullable', 'integer', 'prohibited_if:role,Admin', Rule::exists('departments', 'id')->where('company_id', $company)];
    }

    private function applyRoleDepartment(int $company, array $data): array
    {
        if ($data['role'] === 'Remove') {
            return $data;
        }
        // Keep the role stable until the membership is written.
        $roles = $this->lockRoles($company, $data['role'], false);
        $department = $roles['departments'][$data['role']] ?? null;
        if ($department !== null) {
            if (array_key_exists('department_id', $data) && (int) $data['department_id'] !== $department) {
                throw ValidationException::withMessages(['department_id' => 'This role belongs to a different department.']);
            }
            $data['department_id'] = $department;
        }

        return $data;
    }

    public function createUser(Request $request, int $company): array
    {
        $assignable = $this->assignableRoles($request, $company);
        if (is_string($request->input('email'))) {
            $request->merge(['email' => strtolower($request->input('email'))]);
        }
        $duplicate = 'This email already has a management account. Use Grant access instead.';
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'email' => 'required|string|email|max:200|unique:users,email',
            'password' => 'required|string|min:8|max:72|confirmed',
            'role' => ['required', 'string', Rule::in($assignable)],
            'department_id' => $this->departmentRules($company),
            'profile_access' => 'nullable|in:allow,deny|prohibited_if:role,Admin',
            'photo' => ProfilePhoto::RULES,
        ], ['email.unique' => $duplicate, 'photo.*' => ProfilePhoto::ERROR]);
        $this->reject(strlen($data['password']) > 72, 'Password must be at most 72 bytes.');

        try {
            ProfilePhoto::transaction($data['photo'] ?? null, function (?string $photo) use ($data, $company): void {
                $data = $this->applyRoleDepartment($company, $data);
                $user = new User([
                    'name' => $data['name'],
                    'email' => $data['email'],
                    'password' => Hash::make($data['password']),
                ]);
                $user->profile_photo = $photo;
                $user->save();
                DB::table('memberships')->insert([
                    'company_id' => $company, 'user_id' => $user->id, 'role' => $data['role'],
                    'department_id' => $data['department_id'] ?? null,
                    'profile_access' => $data['profile_access'] ?? null,
                ]);
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => $duplicate]);
        }

        return [];
    }

    public function resetUserPassword(Request $request, int $company): array
    {
        $assignable = $this->assignableRoles($request, $company);
        $data = $request->validate([
            'user_id' => 'required|integer|min:1',
            'current_password' => 'required|string|min:8|current_password',
            'password' => 'required|string|min:8|max:72|confirmed|different:current_password',
        ], [
            'current_password.current_password' => 'Your current password is incorrect.',
            'password.different' => 'Choose a password different from your own.',
        ]);
        $this->reject(strlen($data['password']) > 72, 'Password must be at most 72 bytes.');

        DB::transaction(function () use ($company, $assignable, $data): void {
            $user = User::whereKey($data['user_id'])->lockForUpdate()->firstOrFail();
            $memberships = DB::table('memberships')->where('user_id', $user->id)
                ->lockForUpdate()->pluck('role', 'company_id');
            abort_unless($memberships->count() === 1 && in_array($memberships->get($company), $assignable, true), 403);

            $user->password = Hash::make($data['password']);
            $user->setRememberToken(Str::random(60));
            $user->save();
            if (config('session.driver') === 'database') {
                DB::connection(config('session.connection'))->table(config('session.table'))
                    ->where('user_id', $user->id)->delete();
            }
        });

        return [];
    }

    public function availableAccounts(Request $request, int $company): array
    {
        $this->assignableRoles($request, $company);

        return DB::table('users')
            ->whereNotExists(DB::table('memberships')->whereColumn('memberships.user_id', 'users.id'))
            ->orderBy('name')->orderBy('email')->get(['name', 'email'])->all();
    }

    public function settings(Request $request, int $company): array
    {
        $companyRow = DB::table('companies')->where('id', $company);
        if ($request->has('name')) {
            $companyRow->update($request->validate(['name' => 'required|string|max:100']));

            return [];
        }

        $assignable = $this->assignableRoles($request, $company);
        $data = $request->validate([
            'email' => 'required|email',
            'role' => ['required', 'string', Rule::in([...$assignable, 'Remove'])],
            'previous_role' => 'sometimes|nullable|string',
            'department_id' => $this->departmentRules($company),
            'previous_department_id' => 'sometimes|nullable|integer',
            'profile_access' => 'nullable|in:allow,deny|prohibited_if:role,Admin',
        ]);
        DB::transaction(function () use ($company, $data, $assignable): void {
            $data = $this->applyRoleDepartment($company, $data);
            $id = DB::table('users')->where('email', strtolower($data['email']))->lockForUpdate()->value('id');
            $this->reject(! $id || DB::table('memberships')->join('companies', 'company_id', '=', 'companies.id')
                ->where('demo', true)->where('user_id', $id)->exists(), 'Choose another registered account.');
            $key = ['company_id' => $company, 'user_id' => $id];
            $membership = DB::table('memberships')->where($key)->first(['role', 'department_id']);
            $current = $membership?->role;
            $this->reject($current === 'SuperAdmin', 'SuperAdmin access cannot be changed.');
            $this->reject($current !== null && ! in_array($current, $assignable, true), 'Only the SuperAdmin can manage admins.');
            $this->reject((array_key_exists('previous_role', $data) && $data['previous_role'] !== $current)
                || (array_key_exists('previous_department_id', $data) && (string) $data['previous_department_id'] !== (string) $membership?->department_id),
                'Access changed. Reopen the account list and try again.');
            if ($data['role'] === 'Remove') {
                DB::table('memberships')->where($key)->delete();
            } else {
                $changes = ['role' => $data['role']];
                if (array_key_exists('department_id', $data) || $data['role'] === 'Admin') {
                    $changes['department_id'] = $data['department_id'] ?? null;
                }
                if (array_key_exists('profile_access', $data) || $current !== $data['role']) {
                    $changes['profile_access'] = $data['profile_access'] ?? null;
                }
                DB::table('memberships')->updateOrInsert($key, $changes);
            }
        });

        return [];
    }
}
