<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class ViewerSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->isLocal()) {
            throw new RuntimeException('This seeder is for local development only.');
        }

        $company = config('hr.company_id');
        $email = 'test2@gmail.com';
        $password = Str::random(18);
        $created = DB::transaction(function () use ($company, $email, $password): bool {
            DB::table('companies')->where('id', $company)->where('demo', false)->lockForUpdate()->firstOrFail();
            if (User::whereRaw('lower(email) = ?', [$email])->exists()
                || DB::table('employees')->whereRaw('lower(email) = ?', [$email])->exists()) {
                return false;
            }

            $user = User::create(['name' => 'test2', 'email' => $email, 'password' => $password]);
            DB::table('memberships')->insert([
                'company_id' => $company, 'user_id' => $user->id, 'role' => 'Viewer',
            ]);

            return true;
        });

        if ($created) {
            $this->command?->info("Created local Viewer test2 ($email)");
            $this->command?->line("Password: $password");
        } else {
            $this->command?->warn('Email already in use. No account changed.');
        }
    }
}
