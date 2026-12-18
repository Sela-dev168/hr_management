<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('employee_positions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id');
            $table->foreignId('department_id');
            $table->foreign(['company_id', 'department_id'])->references(['company_id', 'id'])->on('departments');
            $table->string('name');
            $table->unique(['company_id', 'department_id', 'name']);
        });

        $reserved = ['SuperAdmin', 'Admin', 'Administrator'];
        $titles = DB::table('employees')->whereNotIn('position', $reserved)->select('company_id', 'department_id', 'position');
        $previousOptions = DB::table('role_permissions as r')
            ->join('departments as d', 'd.company_id', '=', 'r.company_id')
            ->whereNull('r.deleted_at')->whereNotIn('r.role', $reserved)
            ->where(fn ($query) => $query->whereNull('r.department_id')->orWhereColumn('r.department_id', 'd.id'))
            ->select('r.company_id', 'd.id', 'r.role');
        DB::table('employee_positions')->insertUsing(
            ['company_id', 'department_id', 'name'], $titles->union($previousOptions)
        );

        // Keep configured permissions and every assigned role, even if its permission list is empty.
        DB::table('role_permissions')->whereNull('deleted_at')->whereNotIn('role', $reserved)
            ->whereNotNull('department_id')->whereJsonLength('permissions', 0)
            ->whereNotExists(fn ($query) => $query->selectRaw('1')->from('memberships')
                ->whereColumn('memberships.company_id', 'role_permissions.company_id')
                ->whereColumn('memberships.role', 'role_permissions.role'))
            ->update(['deleted_at' => now()]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('employee_positions');
    }
};
