<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('devices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')
                ->constrained('tenants')
                ->cascadeOnDelete();
            $table->string('license_key', 64)->unique(); // e.g. PEZ-XXXX-XXXX-XXXX
            $table->string('device_name', 191)->nullable();
            $table->string('machine_fingerprint', 128)->nullable();
            $table->string('app_version', 32)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamp('bound_at')->nullable();
            $table->timestamp('last_heartbeat_at')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'is_active']);
            $table->index('machine_fingerprint');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('devices');
    }
};
