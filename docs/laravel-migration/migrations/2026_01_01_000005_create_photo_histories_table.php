<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('photo_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')
                ->constrained('tenants')
                ->cascadeOnDelete();
            $table->foreignId('device_id')
                ->nullable()
                ->constrained('devices')
                ->nullOnDelete();
            $table->foreignId('transaction_id')
                ->nullable()
                ->constrained('transactions')
                ->nullOnDelete();
            $table->string('session_uid', 100)->unique();
            $table->string('template_id', 64);
            $table->unsignedTinyInteger('strip_count')->default(2); // 1 = 1 Strip 4x6, 2 = 2 Strip 2x6
            $table->unsignedTinyInteger('pose_count')->default(3);
            $table->string('color_filter', 32)->default('original');
            $table->string('print_path')->nullable();     // Path relatif di storage/app/public/
            $table->string('strip_path')->nullable();     // Path relatif single strip untuk QR share
            $table->string('boomerang_path')->nullable(); // Path relatif MP4/GIF boomerang
            $table->string('public_share_url')->nullable();
            $table->timestamp('captured_at')->nullable();
            $table->timestamp('media_purged_at')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('photo_histories');
    }
};
