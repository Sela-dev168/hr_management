<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('leaves', function (Blueprint $table) {
            $table->timestamp('decided_at')->nullable();
            $table->timestamp('decision_read_at')->nullable();
            $table->index(['company_id', 'employee_id', 'decision_read_at', 'decided_at'], 'leave_notifications');
        });
    }

    public function down(): void
    {
        Schema::table('leaves', function (Blueprint $table) {
            $table->dropIndex('leave_notifications');
            $table->dropColumn(['decided_at', 'decision_read_at']);
        });
    }
};
