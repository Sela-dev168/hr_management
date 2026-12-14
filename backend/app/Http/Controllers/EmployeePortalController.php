<?php

namespace App\Http\Controllers;

use App\Http\SubmitLeaveRequest;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class EmployeePortalController extends Controller
{
    private function accounts(): Builder
    {
        return DB::table('employees')
            ->join('employee_logins', 'employees.id', '=', 'employee_logins.employee_id')
            ->where('employees.company_id', config('hr.company_id'))
            ->whereNull('employees.archived');
    }

    /** @param array{name: string, email: string, password: string} $data */
    public function signIn(Request $request, array $data): void
    {
        $matches = $this->accounts()->where('email', $data['email'])
            ->whereRaw('lower(name) = lower(?)', [$data['name']])
            ->whereNotNull('password_hash')->limit(2)->get(['employees.id', 'session_version', 'password_hash']);
        $employee = $matches->count() === 1 ? $matches->first() : null;
        if (! $employee || mb_strlen($data['password']) < 10 || strlen($data['password']) > 72
            || ! Hash::check($data['password'], $employee->password_hash)) {
            throw ValidationException::withMessages([
                'password' => 'Check your name, email and password.',
            ]);
        }

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        $request->session()->put(['employee_id' => $employee->id, 'employee_version' => $employee->session_version]);
    }

    private function current(Request $request): Builder
    {
        return $this->accounts()->where('employees.id', $request->session()->get('employee_id'))
            ->where('session_version', $request->session()->get('employee_version'))->whereNotNull('password_hash');
    }

    private function onLeave(object $employee, string $day): bool
    {
        return DB::table('leaves')->where('company_id', $employee->company_id)
            ->where('employee_id', $employee->id)->where('status', 'Approved')
            ->where('start', '<=', $day)->where('end', '>=', $day)->exists();
    }

    private function unreadDecisions(object $employee): Builder
    {
        return DB::table('leaves')->where('company_id', $employee->company_id)->where('employee_id', $employee->id)
            ->whereIn('status', ['Approved', 'Rejected'])->whereNotNull('decided_at')->whereNull('decision_read_at');
    }

    public function readDecision(Request $request, int $leave): array
    {
        $employee = $this->current($request)->first(['employees.id', 'employees.company_id']);
        abort_unless($employee && ! $request->user(), 401);
        $this->unreadDecisions($employee)->where('id', $leave)->update(['decision_read_at' => now()]);

        return ['employee' => $this->profile($request)];
    }

    public function profile(Request $request): ?array
    {
        if (! $request->session()->has('employee_id')) {
            return null;
        }
        $employee = $this->current($request)->join('companies', 'companies.id', '=', 'employees.company_id')
            ->first(['employees.id', 'employees.name', 'employees.company_id', 'joined', 'position', 'companies.name as company', 'companies.demo']);
        if (! $employee) {
            $request->session()->forget(['employee_id', 'employee_version']);

            return null;
        }
        $day = today()->toDateString();
        $daily = DB::table('attendance')->where('company_id', $employee->company_id)
            ->where('employee_id', $employee->id)->where('day', '<=', $day);
        $days = (clone $daily)->distinct()->orderByDesc('day')->limit(14)->pluck('day');
        $history = $daily->whereIn('day', $days)->orderByDesc('day')->orderByDesc('session_no')
            ->get(['id as attendance_id', 'day', 'session_no as number', 'check_in', 'check_out', 'status']);

        return ['name' => $employee->name, 'position' => $employee->position, 'company' => $employee->company,
            'company_id' => $employee->company_id, 'demo' => (bool) $employee->demo, 'day' => $day, 'now' => now()->toIso8601String(),
            'joined' => $employee->joined, 'on_leave' => $this->onLeave($employee, $day), 'history' => $history,
            'notifications' => $this->unreadDecisions($employee)->orderByDesc('decided_at')->orderByDesc('id')
                ->get(['id', 'type', 'start', 'end', 'status', 'decided_at'])];
    }

    public function leaves(Request $request): array
    {
        $employee = $this->current($request)->first(['employees.id', 'employees.company_id']);
        abort_unless($employee && ! $request->user(), 401);
        $request->validate(['page' => 'sometimes|integer|min:1']);

        return DB::table('leaves')->where('company_id', $employee->company_id)->where('employee_id', $employee->id)
            ->orderByDesc('id')->paginate(6, ['id', 'type', 'start', 'end', 'reason', 'status'])->toArray();
    }

    public function requestLeave(Request $request): array
    {
        DB::transaction(function () use ($request): void {
            $employee = $this->current($request)->lockForUpdate()->first(['employees.id', 'employees.company_id', 'joined']);
            abort_unless($employee && ! $request->user(), 401);
            SubmitLeaveRequest::store($request, $employee);
        });

        return [];
    }

    public function details(Request $request, int $attendance): array
    {
        $employee = $this->current($request)->first(['employees.id', 'employees.company_id']);
        abort_unless($employee && ! $request->user(), 401);

        return self::sessionDetails($attendance, $employee->company_id, $employee->id);
    }

    public static function sessionDetails(int $attendance, int $company, ?int $employee = null): array
    {
        $row = DB::table('attendance')->where('company_id', $company)->where('id', $attendance)
            ->when($employee, fn (Builder $query) => $query->where('employee_id', $employee))
            ->firstOrFail(['day', 'session_no', 'check_in', 'check_out', 'check_in_location', 'check_out_location']);
        foreach (['check_in_location', 'check_out_location'] as $field) {
            $row->$field = json_decode($row->$field ?? 'null', true, flags: JSON_THROW_ON_ERROR);
        }

        return (array) $row;
    }

    private function punchLocation(Request $request): string
    {
        $data = $request->validate([
            'latitude' => 'required|numeric|between:-90,90',
            'longitude' => 'required|numeric|between:-180,180',
            'accuracy' => 'sometimes|numeric|between:0,40075000',
        ]);

        return json_encode([
            'latitude' => round((float) $data['latitude'], 6),
            'longitude' => round((float) $data['longitude'], 6),
            'accuracy' => isset($data['accuracy']) ? round((float) $data['accuracy'], 1) : null,
        ], JSON_THROW_ON_ERROR);
    }

    public function punch(Request $request, string $action): array
    {
        abort_unless($request->session()->has('employee_id') && ! $request->user(), 401);
        DB::transaction(function () use ($request, $action): void {
            $employee = $this->current($request)->lockForUpdate()->first(['employees.id', 'employees.company_id', 'joined']);
            abort_unless($employee, 401);
            $location = $this->punchLocation($request);
            $now = now();
            $day = $now->toDateString();
            $time = $now->toTimeString();
            if ($employee->joined > $day || $this->onLeave($employee, $day)) {
                throw ValidationException::withMessages(['day' => 'Attendance is unavailable today.']);
            }
            $key = ['company_id' => $employee->company_id, 'employee_id' => $employee->id, 'day' => $day];
            $row = DB::table('attendance')->where($key)->orderByDesc('session_no')->lockForUpdate()->first();
            if ($action === 'check-in') {
                if ($row && ($row->status === 'Absent' || ($row->check_in && ! $row->check_out))) {
                    throw ValidationException::withMessages(['day' => 'Attendance already recorded.']);
                }
                if ($row?->check_out && (! $row->check_in || $time < $row->check_out)) {
                    throw ValidationException::withMessages(['day' => 'Check in cannot precede the previous check-out.']);
                }
                $values = ['check_in' => $time, 'check_in_location' => $location, 'status' => $row->status ?? 'Present'];
                if ($row && ! $row->check_in) {
                    DB::table('attendance')->where('id', $row->id)->update($values);
                } else {
                    DB::table('attendance')->insert($key + $values + ['session_no' => ($row->session_no ?? 0) + 1]);
                }
            } else {
                if (! $row?->check_in || $row->check_out || $time <= $row->check_in) {
                    throw ValidationException::withMessages(['day' => 'Check out requires an earlier open check-in today.']);
                }
                DB::table('attendance')->where('id', $row->id)->update(['check_out' => $time, 'check_out_location' => $location]);
            }
        });

        return ['employee' => $this->profile($request)];
    }
}
