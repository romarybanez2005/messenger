<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Broadcast when a user is blocked by another user.
 *
 * Broadcasts on the blocked user's private channel (user.{id})
 * with the broadcast name "user.blocked".
 * Sends the blocker's id so the blocked user can reflect the block.
 */
class UserBlocked implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets;

    public int $blockedUserId;
    public int $blockerId;

    public function __construct(int $blockedUserId, int $blockerId)
    {
        $this->blockedUserId = $blockedUserId;
        $this->blockerId = $blockerId;
    }

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('user.' . $this->blockedUserId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'user.blocked';
    }

    public function broadcastWith(): array
    {
        return [
            'blocked_by' => $this->blockerId,
        ];
    }
}
