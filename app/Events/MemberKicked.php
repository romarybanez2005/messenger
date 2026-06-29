<?php

namespace App\Events;

use App\Models\Group;
use App\Models\User;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Broadcast when a member is kicked from a group.
 *
 * Broadcasts on the kicked user's private channel (user.{id})
 * with the broadcast name "member.kicked".
 * Sends the group id so the kicked user's UI can react.
 */
class MemberKicked implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets;

    public Group $group;
    public User $kickedUser;

    public function __construct(Group $group, User $kickedUser)
    {
        $this->group = $group;
        $this->kickedUser = $kickedUser;
    }

    public function broadcastOn(): array
    {
        return [new PrivateChannel('user.' . $this->kickedUser->id)];
    }

    public function broadcastAs(): string
    {
        return 'member.kicked';
    }

    public function broadcastWith(): array
    {
        return [
            'group_id' => $this->group->id,
        ];
    }
}
