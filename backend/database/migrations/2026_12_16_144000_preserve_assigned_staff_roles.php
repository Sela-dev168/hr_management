<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $read = ['view:employees', 'view:attendance', 'view:leaves'];
        $previous = [
            'HR' => [...$read, 'department', 'employee', 'archive', 'attendance', 'locations', 'leaves', 'decision'],
            'Manager' => [...$read, 'decision', 'view:users'],
            'Attendance Officer' => [...$read, 'attendance'],
            'Editor' => [...$read, 'employee', 'department', 'attendance', 'leaves', 'editLeave'],
            'Viewer' => $read,
        ];

        $assigned = DB::table('memberships')->whereIn('role', array_keys($previous))
            ->select('company_id', 'role')->selectRaw('MIN(user_id) as user_id')
            ->groupBy('company_id', 'role')->get();

        foreach ($assigned as $membership) {
            DB::table('role_permissions')->insertOrIgnore([
                'company_id' => $membership->company_id,
                'role' => $membership->role,
                'permissions' => json_encode($previous[$membership->role], JSON_THROW_ON_ERROR),
                'updated_by' => $membership->user_id,
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        // These roles may have been edited since the upgrade. Keep their current permissions.
    }
};
