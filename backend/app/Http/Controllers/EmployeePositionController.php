<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class EmployeePositionController extends Controller
{
    public function createPosition(Request $request, int $company): array
    {
        return $this->save($request, $company, false);
    }

    public function updatePosition(Request $request, int $company): array
    {
        return $this->save($request, $company, true);
    }

    private function save(Request $request, int $company, bool $editing): array
    {
        $allowedDepartment = $this->allowedDepartment($request, $company);
        $input = $request->validate([
            'id' => $editing ? 'required|integer|min:1' : 'prohibited',
            'department_id' => ['required', 'integer', Rule::exists('departments', 'id')->where('company_id', $company)],
            'name' => 'required|string|max:100',
            'permissions' => 'missing',
        ]);
        $name = Str::squish($input['name']);
        $department = (int) $input['department_id'];
        abort_if($allowedDepartment !== null && $allowedDepartment !== $department, 403);

        return DB::transaction(function () use ($company, $input, $editing, $department, $name): array {
            $scope = ['company_id' => $company, 'department_id' => $department];
            DB::table('departments')->where(['company_id' => $company, 'id' => $department])->lockForUpdate()->firstOrFail();
            $positions = DB::table('employee_positions')->where($scope);
            $current = $editing ? (clone $positions)->where('id', $input['id'])->lockForUpdate()->firstOrFail() : null;
            $duplicate = (clone $positions)->when($current, fn ($query) => $query->where('id', '!=', $current->id))
                ->whereRaw('lower(name) = ?', [Str::lower($name)])->exists();
            if ($duplicate || in_array(Str::lower($name), ['admin', 'administrator', 'superadmin'], true)) {
                throw ValidationException::withMessages(['name' => 'This role name is already in use or reserved.']);
            }
            if ($current) {
                $positions->where('id', $current->id)->update(['name' => $name]);
                DB::table('employees')->where($scope)->where('position', $current->name)->update(['position' => $name]);
            } else {
                $positions->insert($scope + ['name' => $name]);
            }

            return ['department_id' => $department];
        });
    }

    public function deletePosition(Request $request, int $company): array
    {
        $allowedDepartment = $this->allowedDepartment($request, $company);
        $input = $request->validate(['id' => 'required|integer|min:1']);

        return DB::transaction(function () use ($company, $input, $allowedDepartment): array {
            $query = DB::table('employee_positions')->where(['company_id' => $company, 'id' => $input['id']]);
            if ($allowedDepartment !== null) {
                $query->where('department_id', $allowedDepartment);
            }
            $position = $query->lockForUpdate()->firstOrFail();
            if (DB::table('employees')->where(['company_id' => $company, 'department_id' => $position->department_id,
                'position' => $position->name])->exists()) {
                throw ValidationException::withMessages(['id' => 'This role is assigned to active or archived employees.']);
            }
            $query->delete();

            return [];
        });
    }

    private function allowedDepartment(Request $request, int $company): ?int
    {
        abort_if(DB::table('companies')->where('id', $company)->value('demo'), 403);

        return $request->attributes->get('department_id');
    }
}
