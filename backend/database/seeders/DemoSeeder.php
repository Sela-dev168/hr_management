<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DemoSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local', 'testing') || DB::table('companies')->exists()) {
            return;
        }
        DB::transaction(function (): void {
            $user = User::create(['name' => 'Dara Sok', 'email' => 'dara@demo.example', 'password' => Str::random(60)]);
            $company = config('hr.company_id');
            DB::table('companies')->insert(['id' => $company, 'name' => 'Mekong Group', 'demo' => true]);
            DB::table('memberships')->insert(['company_id' => $company, 'user_id' => $user->id, 'role' => 'Owner']);
            $this->team($company, 128);
        });
    }

    private function team(int $company, int $size): void
    {
        $departments = [];
        foreach (['Engineering', 'Sales', 'Marketing', 'Operations', 'Human Resources'] as $name) {
            $departments[] = DB::table('departments')->insertGetId(['name' => $name, 'company_id' => $company]);
        }
        $titles = ['Software Engineer', 'Sales Executive', 'Marketing Specialist', 'Operations Officer', 'HR Officer'];
        $first = explode(' ', 'Sokha Dara Sopheak Vannak Sophea Piseth Chenda Bopha Vicheka Rithy Sovann Kanha Sreymom Malis Visal Sreypov');
        $last = explode(' ', 'Chan Sok Lim Kim Heng Chea Ly Keo Meas Ouk Chhun Phan');
        $employees = [];
        for ($i = 0; $i < $size; $i++) {
            $group = match (true) {
                $i < 0.35 * $size => 0,$i < 0.59 * $size => 1,$i < 0.77 * $size => 2,$i < 0.91 * $size => 3,default => 4
            };
            $joined = $i < ($size - 5) ? 50 + $i * 3 : ($size - 1 - $i) * 2;
            $id = DB::table('employees')->insertGetId(['company_id' => $company, 'department_id' => $departments[$group],
                'name' => $first[$i % 16].' '.$last[($i + intdiv($i, 16)) % 12], 'position' => $titles[$group],
                'email' => "staff$i@team$company.example", 'salary' => 500 + ($i % 8) * 125, 'joined' => today()->subDays($joined)->toDateString()]);
            $employees[] = ['id' => $id, 'days' => $joined];
        }
        for ($i = 0; $i < 14; $i++) {
            $day = today()->subDays($i)->toDateString();
            $batch = [];
            foreach ($employees as $j => $emp) {
                if ($emp['days'] < $i) {
                    continue;
                }
                $key = ['company_id' => $company, 'employee_id' => $emp['id']];
                $score = ($j * 17 + $i * 31) % $size;
                $away = [8, 5, 9, 6, 7, 4, 6, 5, 3, 7, 6, 8, 5, 4][$i];
                if ($score < $away) {
                    DB::table('leaves')->insert($key + ['status' => 'Approved', 'type' => 'Annual', 'start' => $day, 'end' => $day]);

                    continue;
                }
                $status = match (true) {
                    $score < $away + [4, 7, 3, 6, 4, 8, 3, 7, 4, 8, 3, 6, 7, 3][$i] => 'Absent',$score < $away + 13 + $i % 4 => 'Late',default => 'Present'
                };
                $batch[] = $key + ['day' => $day, 'status' => $status, 'check_in' => match ($status) {
                    'Absent' => null,'Late' => '09:20',default => '08:45'
                },
                    'check_out' => $status === 'Absent' || ! $i ? null : '17:30'];
            }
            DB::table('attendance')->insert($batch);
        }
        foreach (['Annual', 'Sick', 'Personal', 'Annual', 'Parental'] as $i => $type) {
            DB::table('leaves')->insert(['company_id' => $company, 'employee_id' => $employees[$i + 4]['id'], 'type' => $type,
                'start' => today()->addDays($i + 1)->toDateString(), 'end' => today()->addDays($i + 2)->toDateString(), 'status' => 'Pending']);
        }
    }
}
