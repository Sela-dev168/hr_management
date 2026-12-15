<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class SuperAdminSeeder extends Seeder
{
    public function run(): void
    {
        $superAdmin = config('seed.superadmin');
        if (DB::table('companies')->exists() || ! array_filter($superAdmin, fn (mixed $value): bool => filled($value))) {
            return;
        }
        $superAdmin['email'] = strtolower(trim((string) $superAdmin['email']));
        $data = Validator::make($superAdmin, [
            'name' => 'required|string|max:100',
            'email' => 'required|email|max:200|not_in:dara@demo.example',
            'password' => 'required|string|min:8|max:72',
            'company' => 'required|string|max:100',
        ])->validate();

        DB::transaction(function () use ($data): void {
            $user = User::firstOrCreate(['email' => $data['email']], [
                'name' => $data['name'], 'password' => $data['password'],
            ]);
            if ($user->wasRecentlyCreated) {
                $company = config('hr.company_id');
                DB::table('companies')->insert(['id' => $company, 'name' => $data['company']]);
                DB::table('memberships')->insert(['company_id' => $company, 'user_id' => $user->id, 'role' => 'SuperAdmin']);
            }
        });
    }
}
