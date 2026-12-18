<?php

namespace App\Http;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class RolePermissions
{
    public static function directoryMembers(int $company, ?int $department): Builder
    {
        $members = DB::table('memberships')->join('users', 'users.id', '=', 'memberships.user_id')
            ->where('memberships.company_id', $company);
        if ($department !== null) {
            $members->where(fn (Builder $query) => $query->where('memberships.department_id', $department)
                ->orWhereIn('memberships.role', ['SuperAdmin', 'Admin']));
        }

        return $members;
    }

    /** @return array{permissions: array<string, list<string>>, departments: array<string, int>} */
    public static function forCompany(int $company, ?int $department = null): array
    {
        $roles = config('hr.role_actions');
        $rules = config('hr.permission_dependencies');
        $departments = [];
        $custom = DB::table('role_permissions')->where('company_id', $company)
            ->whereNull('deleted_at')->whereNotIn('role', array_keys($roles))
            ->orderBy('role')->get(['role', 'permissions', 'department_id']);
        foreach ($custom as $row) {
            if ($row->department_id !== null) {
                if ($department !== null && $department !== $row->department_id) {
                    continue;
                }
                $departments[$row->role] = $row->department_id;
            }
            $permissions = json_decode($row->permissions, true, flags: JSON_THROW_ON_ERROR);
            $roles[$row->role] = array_values(array_intersect(array_keys($rules), $permissions));
        }

        return ['permissions' => $roles, 'departments' => $departments];
    }
}
