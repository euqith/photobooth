<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('strip_templates', function (Blueprint $table) {
            $table->string('local_id', 100)->nullable()->after('tenant_id');
            $table->index(['tenant_id', 'local_id']);
        });
    }

    public function down(): void
    {
        Schema::table('strip_templates', function (Blueprint $table) {
            $table->dropIndex(['tenant_id', 'local_id']);
            $table->dropColumn('local_id');
        });
    }
};
