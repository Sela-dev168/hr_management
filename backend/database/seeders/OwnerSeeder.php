<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class OwnerSeeder extends Seeder
{
    public function run(): void
    {
        $owner = config('seed.owner');
        if (DB::table('companies')->exists() || ! array_filter($owner, fn (mixed $value): bool => filled($value))) {
            return;
        }
        $owner['email'] = strtolower(trim((string) $owner['email']));
        $data = Validator::make($owner, [
            'name' => 'required|string|max:100',
            'email' => 'required|email|max:200|not_in:dara@demo.example',
            'password' => 'required|string|min:10|max:72',
            'company' => 'required|string|max:100',
        ])->validate();

        DB::transaction(function () use ($data): void {
            $user = User::firstOrCreate(['email' => $data['email']], [
                'name' => $data['name'], 'password' => $data['password'],
            ]);
            if ($user->wasRecentlyCreated) {
                $company = config('hr.company_id');
                DB::table('companies')->insert(['id' => $company, 'name' => $data['company']]);
                DB::table('memberships')->insert(['company_id' => $company, 'user_id' => $user->id, 'role' => 'Owner']);
                DB::table('departments')->insert(['company_id' => $company, 'name' => 'General']);
            }
        });
    }
}
