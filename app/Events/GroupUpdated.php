<?php

namespace App\Events;

use App\Models\Group;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Broadcast when a group's details or membership is updated.
 *
 * Broadcasts on a private channel for each group member (user.{id})
 * with the broadcast name "group.updated".
 * Sends the group id, name, creator id, and full users list.
 */
class GroupUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets;

    public Group $group;

    public function __construct(Group $group)
    {
        $this->group = $group;
    }

    public function broadcastOn(): array
    {
        $channels = [];
        foreach ($this->group->users as $member) {
            $channels[] = new PrivateChannel('user.' . $member->id);
        }
        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'group.updated';
    }

    public function broadcastWith(): array
    {
        $this->group->load('users');
        return [
            'id' => $this->group->id,
            'name' => $this->group->name,
            'created_by' => $this->group->created_by,
            'users' => $this->group->users->toArray(),
        ];
    }
}
