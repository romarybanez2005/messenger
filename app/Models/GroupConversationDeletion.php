<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Model tracking when a user deletes a group conversation.
 *
 * Stores the user who deleted, the group id, and the cutoff
 * timestamp after which messages are hidden from the deleting user.
 *
 * Casts:
 * - cutoff_at: cast to Carbon datetime.
 */
class GroupConversationDeletion extends Model
{
    protected $fillable = [
        'user_id',
        'group_id',
        'cutoff_at',
    ];

    protected function casts(): array
    {
        return [
            'cutoff_at' => 'datetime',
        ];
    }
}
