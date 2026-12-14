<?php

namespace App\Http;

use Illuminate\Support\Facades\DB;

class RolePermissions
{
    /** @return array<string, list<string>> */
    public static function forCompany(int $company): array
    {
        $roles = config('hr.role_actions');
        $rules = config('hr.permission_dependencies');
        $overrides = DB::table('role_permissions')->where('company_id', $company)
            ->whereIn('role', config('hr.editable_roles'))->pluck('permissions', 'role');
        foreach ($overrides as $role => $json) {
            $permissions = json_decode($json, true, flags: JSON_THROW_ON_ERROR);
            $roles[$role] = array_values(array_intersect(array_keys($rules), $permissions));
        }

        return $roles;
    }
}
