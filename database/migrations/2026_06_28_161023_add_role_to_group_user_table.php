<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('group_user', function (Blueprint $table) {
            $table->string('role', 20)->default('member')->after('user_id');
        });

        DB::table('group_user')->whereNull('role')->update(['role' => 'member']);

        $groups = DB::table('groups')->get();
        foreach ($groups as $group) {
            DB::table('group_user')
                ->where('group_id', $group->id)
                ->where('user_id', $group->created_by)
                ->update(['role' => 'admin']);
        }
    }

    public function down(): void
    {
        Schema::table('group_user', function (Blueprint $table) {
            $table->dropColumn('role');
        });
    }
};
