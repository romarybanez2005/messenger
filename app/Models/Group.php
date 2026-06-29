<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Model representing a chat group with multiple members.
 *
 * Relationships:
 * - users(): many-to-many with User via group_user pivot (includes role).
 * - creator(): the User who created the group.
 */
class Group extends Model
{
    protected $fillable = ['name', 'created_by'];

    public function users()
    {
        return $this->belongsToMany(User::class, 'group_user')
            ->withPivot('role')
            ->withTimestamps();
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
