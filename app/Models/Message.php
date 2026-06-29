<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Model representing a chat message (direct or group).
 *
 * Appends:
 * - image_url: accessor that returns the full storage path for the image.
 *
 * Casts:
 * - read_at: cast to Carbon datetime.
 *
 * Relationships:
 * - sender(): the User who sent the message.
 * - receiver(): the User who received the message (direct messages only).
 */
class Message extends Model
{
    protected $fillable = [
        'sender_id',
        'receiver_id',
        'group_id',
        'type',
        'system_text',
        'message',
        'image',
        'read_at',
    ];

    protected $appends = ['image_url'];

    protected function casts(): array
    {
        return [
            'read_at' => 'datetime',
        ];
    }

    public function getImageUrlAttribute(): ?string
    {
        return $this->image ? '/storage/' . $this->image : null;
    }

    public function sender()
    {
        return $this->belongsTo(User::class, 'sender_id');
    }

    public function receiver()
    {
        return $this->belongsTo(User::class, 'receiver_id');
    }
}
