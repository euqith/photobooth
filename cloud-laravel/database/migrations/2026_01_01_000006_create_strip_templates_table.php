<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('strip_templates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')
                ->nullable()
                ->constrained('tenants')
                ->cascadeOnDelete();
            $table->string('title', 191);
            $table->string('image_path');
            $table->unsignedTinyInteger('strip_count')->default(2); // 1 = 1 Strip 4x6, 2 = 2 Strip 2x6
            $table->unsignedTinyInteger('pose_count')->default(3);  // 1..10
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['tenant_id', 'is_active']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('strip_templates');
    }
};
