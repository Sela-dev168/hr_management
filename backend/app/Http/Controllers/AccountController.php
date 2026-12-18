<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class AccountController extends Controller
{
    public function __construct(private EmployeePortalController $portal) {}

    public function session(Request $request): array
    {
        $user = $request->user();
        $company = config('hr.company_id');
        $companies = [];
        if ($user) {
            $request->session()->forget(['employee_id', 'employee_version']);
            $companies = DB::table('memberships')->join('companies', 'company_id', '=', 'companies.id')
                ->where('company_id', $company)->where('user_id', $user->id)->get(['companies.*', 'role']);
            if ($companies->isEmpty()) {
                return $this->logout($request);
            }
        }

        return ['token' => csrf_token(), 'user' => $user?->only('id', 'name', 'email', 'profile_photo'), 'companies' => $companies,
            'employee' => $this->portal->profile($request),
            'demo' => app()->isLocal() && DB::table('companies')->where('id', $company)->where('demo', true)->exists()];
    }

    public function demo(Request $request): array
    {
        abort_unless(app()->isLocal(), 404);
        $id = DB::table('memberships')->join('companies', 'companies.id', '=', 'company_id')
            ->where('company_id', config('hr.company_id'))->where('demo', true)->where('role', 'SuperAdmin')->value('user_id');
        abort_unless($id, 404);
        Auth::loginUsingId($id);
        $request->session()->regenerate();

        return $this->session($request);
    }

    public function login(Request $request): array
    {
        $fields = $request->validate([
            'name' => 'required|string|max:100',
            'email' => 'required|email|max:200',
            'password' => 'required|string|min:8',
            'company' => 'prohibited',
            'code' => 'prohibited',
        ]);
        $fields['email'] = strtolower($fields['email']);
        $credentials = ['email' => $fields['email'], 'password' => $fields['password']];
        $canSignIn = fn (User $user): bool => mb_strtolower($user->name) === mb_strtolower($fields['name'])
            && DB::table('memberships')->where('user_id', $user->id)->where('company_id', config('hr.company_id'))->exists();

        if (Auth::attemptWhen($credentials, $canSignIn)) {
            $request->session()->regenerate();
        } else {
            $this->portal->signIn($request, $fields);
        }

        return $this->session($request);
    }

    public function logout(Request $request): array
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return $this->session($request);
    }
}
