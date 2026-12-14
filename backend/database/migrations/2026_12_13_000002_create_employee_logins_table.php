<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('employee_logins', function (Blueprint $table) {
            $table->foreignId('employee_id')->primary()->constrained()->cascadeOnDelete();
            $table->string('password_hash')->nullable();
            $table->string('code_hash')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->string('session_version', 40);
        });
        Schema::table('employees', function (Blueprint $table) {
            $table->index('email');
        });
    }

    public function down(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->dropIndex(['email']);
        });
        Schema::dropIfExists('employee_logins');
    }
};
