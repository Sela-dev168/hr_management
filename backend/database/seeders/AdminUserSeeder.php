<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use RuntimeException;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            throw new RuntimeException('This account is for local development only.');
        }

        $admin = config('seed.admin');
        $admin['email'] = strtolower(trim((string) $admin['email']));
        $data = Validator::make($admin, [
            'name' => 'required|string|max:100',
            'email' => 'required|email|max:200|not_in:dara@demo.example',
            'password' => 'required|string|min:8|max:72',
        ])->validate();

        DB::transaction(function () use ($data): void {
            $company = config('hr.company_id');
            if (! DB::table('companies')->where('id', $company)->where('demo', false)->lockForUpdate()->first()) {
                $this->command?->warn('Seed a private company SuperAdmin before creating the local admin.');

                return;
            }

            $email = $data['email'];
            if (User::whereRaw('lower(email) = ?', [$email])->exists()
                || DB::table('employees')->whereRaw('lower(email) = ?', [$email])->exists()) {
                $this->command?->warn("Skipped existing email $email");

                return;
            }

            $user = User::create($data);
            DB::table('memberships')->insert([
                'company_id' => $company, 'user_id' => $user->id, 'role' => 'Admin',
            ]);
        });
    }
}
