<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('memberships', function (Blueprint $table): void {
            $table->foreignId('department_id')->nullable();
            $table->index(['company_id', 'department_id']);
            $table->foreign(['company_id', 'department_id'])->references(['company_id', 'id'])->on('departments');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('memberships', function (Blueprint $table): void {
            $table->dropForeign(['company_id', 'department_id']);
            $table->dropIndex(['company_id', 'department_id']);
            $table->dropColumn('department_id');
        });
    }
};
