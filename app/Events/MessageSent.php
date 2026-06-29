<?php

namespace App\Events;

use App\Models\Message;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Broadcast when a new message is sent (direct or group).
 *
 * For group messages: broadcasts on the group channel (group.{id})
 * and each member's private channel (user.{id}), excluding the sender.
 * For direct messages: broadcasts on the chat channel (chat.{id1}.{id2})
 * and the receiver's private channel (user.{id}).
 *
 * Broadcast name is "message.sent".
 * Sends the full message payload including sender info.
 */
class MessageSent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets;

    public Message $message;

    public function __construct(Message $message)
    {
        $this->message = $message;
    }

    public function broadcastOn(): array
    {
        if ($this->message->group_id) {
            $group = \App\Models\Group::with('users')->find($this->message->group_id);
            $channels = [new PrivateChannel('group.' . $this->message->group_id)];
            if ($group) {
                foreach ($group->users as $member) {
                    if ($member->id !== $this->message->sender_id) {
                        $channels[] = new PrivateChannel('user.' . $member->id);
                    }
                }
            }
            return $channels;
        }

        $ids = [$this->message->sender_id, $this->message->receiver_id];
        sort($ids);

        return [
            new PrivateChannel('chat.' . $ids[0] . '.' . $ids[1]),
            new PrivateChannel('user.' . $this->message->receiver_id),
        ];
    }

    public function broadcastAs(): string
    {
        return 'message.sent';
    }

    public function broadcastWith(): array
    {
        return [
            'id' => $this->message->id,
            'sender_id' => $this->message->sender_id,
            'group_id' => $this->message->group_id,
            'receiver_id' => $this->message->receiver_id,
            'type' => $this->message->type,
            'system_text' => $this->message->system_text,
            'message' => $this->message->message,
            'image' => $this->message->image_url,
            'created_at' => $this->message->created_at,
            'sender' => $this->message->sender ? [
                'id' => $this->message->sender->id,
                'first_name' => $this->message->sender->first_name,
                'last_name' => $this->message->sender->last_name,
                'profile' => $this->message->sender->profile,
                'username' => $this->message->sender->username,
            ] : null,
        ];
    }
}
