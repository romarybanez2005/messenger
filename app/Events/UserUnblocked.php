<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Broadcast when a user is unblocked by another user.
 *
 * Broadcasts on the previously-blocked user's private channel (user.{id})
 * with the broadcast name "user.unblocked".
 * Sends the unblocker's id so the user can restore messaging capability.
 */
class UserUnblocked implements ShouldBroadcastNow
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
        return 'user.unblocked';
    }

    public function broadcastWith(): array
    {
        return [
            'unblocked_by' => $this->blockerId,
        ];
    }
}
