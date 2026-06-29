<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Model tracking when a user deletes a direct conversation.
 *
 * Stores the user who deleted, the other participant, and the cutoff
 * timestamp after which messages are hidden from the deleting user.
 *
 * Casts:
 * - cutoff_at: cast to Carbon datetime.
 */
class ConversationDeletion extends Model
{
    protected $fillable = [
        'user_id',
        'other_user_id',
        'cutoff_at',
    ];

    protected function casts(): array
    {
        return [
            'cutoff_at' => 'datetime',
        ];
    }
}
