<?php

namespace App\Http\Middleware;

use App\Http\RolePermissions;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class CompanyAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $company = config('hr.company_id');
        abort_unless($request->route('company') === (string) $company, 403);
        $membership = DB::table('memberships')->where('company_id', $company)
            ->where('user_id', $request->user()->id)->first(['role', 'profile_access', 'department_id']);
        $role = $membership?->role;
        $roles = RolePermissions::forCompany($company, $membership?->department_id);
        $permissions = $roles['permissions'];
        $actions = $permissions[$role] ?? null;
        abort_if($actions === null, 403);
        abort_if(isset($roles['departments'][$role]) && $roles['departments'][$role] !== $membership->department_id, 403);
        $editable = array_keys(array_diff_key($permissions, config('hr.role_actions')));
        $systemGrants = config('hr.assignable_roles')[$role] ?? null;
        if ($membership->profile_access !== null && in_array($role, $editable, true)) {
            $actions = array_values(array_diff($actions, ['editProfile']));
            if ($membership->profile_access === 'allow') {
                $actions[] = 'editProfile';
            }
        }
        if (! $request->isMethod('GET')) {
            $action = $request->route('action') ?? $request->route()->getActionMethod();
            if ($action === 'department' && ! $request->filled('id')) {
                $action = 'createDepartment';
            }
            abort_unless(in_array($action, $actions, true), 403);
        }
        $request->attributes->set('role', $role);
        $request->attributes->set('department_id', $membership->department_id);
        $request->attributes->set('actions', $actions);
        $request->attributes->set('role_permissions', $permissions);
        $request->attributes->set('role_departments', $roles['departments']);
        $request->attributes->set('editable_roles', $editable);
        $request->attributes->set('assignable_roles', $systemGrants === null ? [] : [...$systemGrants, ...$editable]);

        return $next($request);
    }
}
