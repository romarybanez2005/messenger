<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Model representing a block relationship between two users.
 *
 * Relationships:
 * - user(): the User who performed the block.
 * - blockedUser(): the User who was blocked.
 */
class Block extends Model
{
    protected $fillable = ['user_id', 'blocked_user_id'];

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function blockedUser()
    {
        return $this->belongsTo(User::class, 'blocked_user_id');
    }
}
