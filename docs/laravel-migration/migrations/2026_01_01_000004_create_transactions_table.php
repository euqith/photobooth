<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')
                ->constrained('tenants')
                ->cascadeOnDelete();
            $table->foreignId('device_id')
                ->nullable()
                ->constrained('devices')
                ->nullOnDelete();
            $table->string('order_id', 100)->unique();
            $table->string('session_uid', 100)->index();
            $table->unsignedInteger('amount')->default(0);
            $table->unsignedInteger('original_amount')->default(0);
            $table->unsignedInteger('discount_amount')->default(0);
            $table->string('voucher_code', 64)->nullable();
            $table->enum('provider', ['sandbox', 'midtrans', 'xendit', 'free', 'voucher'])->default('midtrans');
            $table->enum('status', ['PENDING', 'PAID', 'VOUCHER', 'EXPIRED', 'CANCELLED'])->default('PENDING');
            $table->json('gateway_payload')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('transactions');
    }
};
