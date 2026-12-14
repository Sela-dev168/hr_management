<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('role_permissions', function (Blueprint $table) {
            $table->foreignId('company_id')->constrained();
            $table->string('role');
            $table->json('permissions');
            $table->foreignId('updated_by')->constrained('users');
            $table->timestamp('updated_at');
            $table->primary(['company_id', 'role']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('role_permissions');
    }
};
