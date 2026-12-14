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
        $role = DB::table('memberships')->where('company_id', $company)
            ->where('user_id', $request->user()->id)->value('role');
        $permissions = RolePermissions::forCompany($company);
        $actions = $permissions[$role] ?? null;
        abort_if($actions === null, 403);
        if (! $request->isMethod('GET')) {
            $action = $request->route('action') ?? $request->route()->getActionMethod();
            abort_unless(in_array($action, $actions, true), 403);
        }
        $request->attributes->set('role', $role);
        $request->attributes->set('actions', $actions);
        $request->attributes->set('role_permissions', $permissions);

        return $next($request);
    }
}
