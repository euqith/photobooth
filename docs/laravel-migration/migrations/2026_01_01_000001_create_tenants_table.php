<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tenants', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('business_name', 191);
            $table->string('slug', 191)->unique();
            $table->enum('subscription_status', ['TRIAL', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'PAUSED'])
                ->default('TRIAL');
            $table->string('plan_name', 100)->default('Starter Trial');
            $table->unsignedInteger('max_devices')->default(1);
            $table->timestamp('subscription_expires_at')->nullable();
            $table->timestamp('paused_at')->nullable();
            $table->unsignedBigInteger('remaining_ms_when_paused')->nullable();
            $table->json('booth_settings')->nullable(); // Harga sesi, mode paid/free, gateway config, voucher
            $table->timestamps();
            $table->softDeletes();

            $table->index('subscription_status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tenants');
    }
};
