<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('memberships')->where('role', 'Owner')->update(['role' => 'SuperAdmin']);
    }

    public function down(): void
    {
        DB::table('memberships')->where('role', 'SuperAdmin')->update(['role' => 'Owner']);
    }
};
