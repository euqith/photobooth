<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('tenant_id')
                ->nullable()
                ->after('id')
                ->constrained('tenants')
                ->cascadeOnDelete();
            $table->enum('role', ['super_admin', 'tenant', 'operator'])
                ->default('tenant')
                ->after('email');
            $table->string('admin_pin_hash', 255)->nullable()->after('password');
            $table->boolean('is_active')->default(true)->after('admin_pin_hash');

            $table->index(['tenant_id', 'role']);
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['tenant_id']);
            $table->dropIndex(['tenant_id', 'role']);
            $table->dropColumn(['tenant_id', 'role', 'admin_pin_hash', 'is_active']);
        });
    }
};
