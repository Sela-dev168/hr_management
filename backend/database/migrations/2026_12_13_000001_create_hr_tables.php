<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('companies', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->boolean('demo')->default(false);
        });
        Schema::create('memberships', function (Blueprint $table) {
            $table->foreignId('company_id')->constrained();
            $table->foreignId('user_id')->constrained();
            $table->string('role');
            $table->primary(['company_id', 'user_id']);
            $table->index('user_id');
        });
        Schema::create('departments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained();
            $table->string('name');
            $table->unique(['company_id', 'name']);
            $table->unique(['company_id', 'id']);
        });
        Schema::create('employees', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained();
            $table->foreignId('department_id');
            $table->foreign(['company_id', 'department_id'])->references(['company_id', 'id'])->on('departments');
            $table->string('name');
            $table->string('position');
            $table->string('email');
            $table->string('phone')->nullable();
            $table->date('joined');
            $table->date('archived')->nullable();
            $table->decimal('salary', 12, 2)->default(0);
            $table->unique(['company_id', 'email']);
            $table->index(['company_id', 'archived', 'department_id']);
            $table->unique(['company_id', 'id']);
        });
        foreach (['attendance', 'leaves', 'payroll'] as $name) {
            Schema::create($name, function (Blueprint $table) use ($name) {
                $table->id();
                $table->foreignId('company_id');
                $table->foreignId('employee_id');
                $table->foreign(['company_id', 'employee_id'])->references(['company_id', 'id'])->on('employees');
                $table->string('status');
                if ($name === 'leaves') {
                    $table->string('type');
                    $table->date('start');
                    $table->date('end');
                    $table->string('reason')->nullable();
                    $table->index(['company_id', 'status', 'start', 'end']);
                } elseif ($name === 'attendance') {
                    $table->date('day');
                    $table->time('check_in')->nullable();
                    $table->time('check_out')->nullable();
                    $table->unique(['company_id', 'day', 'employee_id']);
                } else {
                    $table->string('month', 7);
                    foreach (['base', 'bonus', 'deductions', 'net'] as $amount) {
                        $table->decimal($amount, 12, 2);
                    }
                    $table->unique(['company_id', 'month', 'employee_id']);
                }
            });
        }
    }

    public function down(): void
    {
        foreach (['payroll', 'leaves', 'attendance', 'employees', 'departments', 'memberships', 'companies'] as $name) {
            Schema::dropIfExists($name);
        }
    }
};
