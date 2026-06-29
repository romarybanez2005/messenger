<?php

namespace App\Http\Controllers;

use App\Events\MessageSent;
use App\Models\Block;
use App\Models\ConversationDeletion;
use App\Models\Group;
use App\Models\GroupConversationDeletion;
use App\Models\Message;
use Illuminate\Http\Request;

/* Message controller — handles sending, fetching, deleting conversations,
   unread counts, and read receipts for both private and group messages. */
class MessageController extends Controller
{
    /* GET /api/messages — retrieve messages for a group (if group_id param is present)
       or a private conversation (if user_id param is present). Respects conversation
       deletion cutoffs so deleted conversations are hidden from the caller. */
    public function index(Request $request)
    {
        $userId = $request->user()->id;

        if ($request->has('group_id')) {
            $groupId = $request->input('group_id');

            $deleted = GroupConversationDeletion::where('user_id', $userId)
                ->where('group_id', $groupId)
                ->first();

            $messages = Message::where('group_id', $groupId)
                ->with('sender')
                ->orderBy('created_at');

            if ($deleted) {
                $messages->where('created_at', '>=', $deleted->cutoff_at);
            }

            return response()->json($messages->get());
        }

        $otherUserId = $request->input('user_id');

        $deleted = ConversationDeletion::where('user_id', $userId)
            ->where('other_user_id', $otherUserId)
            ->first();

        $messages = Message::where(function ($q) use ($userId, $otherUserId) {
            $q->where(function ($sub) use ($userId, $otherUserId) {
                $sub->where('sender_id', $userId)->where('receiver_id', $otherUserId);
            })->orWhere(function ($sub) use ($userId, $otherUserId) {
                $sub->where('sender_id', $otherUserId)->where('receiver_id', $userId);
            });
        });

        if ($deleted) {
            $messages->where('created_at', '>=', $deleted->cutoff_at);
        }

        $messages = $messages->with('sender')->orderBy('created_at')->get();

        return response()->json($messages);
    }

    /* POST /api/messages — send a message (text and/or image) to a group or a user.
       Validates inputs, checks block status for private messages, verifies group membership,
       stores the image if provided, persists the message, and broadcasts it via MessageSent. */
    public function store(Request $request)
    {
        $rules = [
            'message' => 'nullable|string',
            'image' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:5120',
            'group_id' => 'nullable|exists:groups,id',
        ];

        if ($request->has('group_id')) {
            $rules['receiver_id'] = 'nullable|exists:users,id';
        } else {
            $rules['receiver_id'] = 'required|exists:users,id';
        }

        $validated = $request->validate($rules);

        if (empty($validated['message'] ?? null) && !$request->hasFile('image')) {
            return response()->json(['error' => 'Message or image is required.'], 422);
        }

        $userId = $request->user()->id;
        $validated['sender_id'] = $userId;
        $validated['message'] = $validated['message'] ?? null;

        if ($request->has('group_id')) {
            $group = Group::findOrFail($validated['group_id']);
            $group->users()->findOrFail($userId);
            $validated['receiver_id'] = $userId;
        } else {
            $receiverId = $validated['receiver_id'];
            $blocked = Block::where(function ($q) use ($userId, $receiverId) {
                $q->where('user_id', $userId)->where('blocked_user_id', $receiverId);
            })->orWhere(function ($q) use ($userId, $receiverId) {
                $q->where('user_id', $receiverId)->where('blocked_user_id', $userId);
            })->exists();
            if ($blocked) {
                return response()->json(['error' => 'Cannot send message.'], 403);
            }
        }

        if ($request->hasFile('image')) {
            $path = $request->file('image')->store('message_images', 'public');
            $validated['image'] = $path;
        }

        $message = Message::create($validated);
        $message->load('sender');

        MessageSent::dispatch($message);

        return response()->json($message);
    }

    /* DELETE /api/messages — soft-delete a conversation for the caller by recording a cutoff
       timestamp. Accepts either group_id (group conversation) or user_id (private conversation). */
    public function destroy(Request $request)
    {
        if ($request->has('group_id')) {
            $request->validate(['group_id' => 'required|exists:groups,id']);

            $userId = $request->user()->id;
            $groupId = $request->input('group_id');

            GroupConversationDeletion::updateOrCreate(
                ['user_id' => $userId, 'group_id' => $groupId],
                ['cutoff_at' => now()],
            );

            return response()->json(['message' => 'Group conversation deleted.']);
        }

        $request->validate(['user_id' => 'required|exists:users,id']);

        $userId = $request->user()->id;
        $otherUserId = $request->input('user_id');

        ConversationDeletion::updateOrCreate(
            ['user_id' => $userId, 'other_user_id' => $otherUserId],
            ['cutoff_at' => now()],
        );

        return response()->json(['message' => 'Conversation deleted.']);
    }

    /* GET /api/messages/unread-counts — return the number of unread messages grouped by
       sender_id (private) and by group_id (group chats) for the authenticated user. */
    public function unreadCounts(Request $request)
    {
        $userId = $request->user()->id;

        $counts = Message::where('receiver_id', $userId)
            ->whereNull('read_at')
            ->groupBy('sender_id')
            ->selectRaw('sender_id, count(*) as count')
            ->get()
            ->pluck('count', 'sender_id');

        $groupCounts = Message::whereNotNull('group_id')
            ->where('sender_id', '!=', $userId)
            ->whereNull('read_at')
            ->whereIn('group_id', function ($q) use ($userId) {
                $q->select('group_id')->from('group_user')->where('user_id', $userId);
            })
            ->groupBy('group_id')
            ->selectRaw('group_id, count(*) as count')
            ->get()
            ->pluck('count', 'group_id');

        return response()->json([
            'users' => $counts,
            'groups' => $groupCounts,
        ]);
    }

    /* POST /api/messages/read — mark unread messages as read. Accepts a group_id to mark
       all messages in a group as read, or a user_id to mark a private conversation as read. */
    public function markAsRead(Request $request)
    {
        $userId = $request->user()->id;

        if ($request->has('group_id')) {
            Message::where('group_id', $request->input('group_id'))
                ->where('sender_id', '!=', $userId)
                ->whereNull('read_at')
                ->update(['read_at' => now()]);
        } else {
            $request->validate(['user_id' => 'required|exists:users,id']);
            $otherUserId = $request->input('user_id');

            Message::where('sender_id', $otherUserId)
                ->where('receiver_id', $userId)
                ->whereNull('read_at')
                ->update(['read_at' => now()]);
        }

        return response()->json(['message' => 'Marked as read.']);
    }
}
