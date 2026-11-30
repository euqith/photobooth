<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('photo_histories', function (Blueprint $table) {
            $table->string('strip_right_path')->nullable()->after('strip_path');
        });
    }

    public function down(): void
    {
        Schema::table('photo_histories', function (Blueprint $table) {
            $table->dropColumn('strip_right_path');
        });
    }
};
