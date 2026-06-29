<?php

namespace App\Http\Controllers;

use App\Events\GroupUpdated;
use App\Events\MemberKicked;
use App\Events\MessageSent;
use App\Models\Group;
use App\Models\Message;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/* Group controller — handles group chat CRUD, member management, and admin promotion. */
class GroupController extends Controller
{
    /* POST /api/groups — create a new group chat. Validates member IDs, auto-generates a name
       from member first names if none provided, attaches the creator as admin and others as members,
       then broadcasts the group via GroupUpdated. */
    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'nullable|string|max:255',
            'user_ids' => 'required|array|min:2',
            'user_ids.*' => 'exists:users,id',
        ]);

        $name = $data['name'] ?? null;
        if (!$name) {
            $names = User::whereIn('id', $data['user_ids'])->pluck('first_name')->toArray();
            $name = implode(', ', $names);
        }

        $group = Group::create([
            'name' => $name,
            'created_by' => $request->user()->id,
        ]);

        $allIds = array_unique([$request->user()->id, ...$data['user_ids']]);
        foreach ($allIds as $uid) {
            $role = $uid === $request->user()->id ? 'admin' : 'member';
            $group->users()->attach($uid, ['role' => $role]);
        }

        $group->load('users');

        GroupUpdated::dispatch($group);

        return response()->json($group, 201);
    }

    /* GET /api/groups — list all groups the authenticated user belongs to, ordered by join time. */
    public function index(Request $request)
    {
        $userId = $request->user()->id;
        $groups = Group::with('users')
            ->whereHas('users', fn($sub) => $sub->where('user_id', $userId))
            ->orderByDesc(
                DB::table('group_user')
                    ->whereColumn('group_id', 'groups.id')
                    ->where('user_id', $userId)
                    ->select('created_at')
                    ->latest()
                    ->take(1)
            )
            ->get();

        return response()->json($groups);
    }

    /* POST /api/groups/{group}/leave — leave a group chat. Deletes the user's messages from the
       group, detaches the user, and if the leaving user was the last admin, promotes the next member. */
    public function leave(Request $request, Group $group)
    {
        $userId = $request->user()->id;
        $user = $request->user();

        $leavingPivot = $group->users()->where('user_id', $userId)->first()?->pivot;
        $isAdmin = $leavingPivot && ($leavingPivot->role === 'admin' || $userId === $group->created_by);

        Message::where('group_id', $group->id)
            ->where('sender_id', $userId)
            ->delete();

        $group->users()->detach($userId);

        $systemMsgs = [];
        $systemMsgs[] = Message::create([
            'sender_id' => $userId,
            'group_id' => $group->id,
            'type' => 'system',
            'system_text' => $user->first_name . ' has left the group chat.',
            'receiver_id' => $userId,
        ]);

        if ($isAdmin) {
            $remainingAdmins = $group->users()
                ->wherePivot('role', 'admin')
                ->where('user_id', '!=', $userId)
                ->count();

            if ($remainingAdmins === 0) {
                $nextMember = $group->users()
                    ->orderByPivot('created_at', 'asc')
                    ->where('user_id', '!=', $userId)
                    ->first();

                if ($nextMember) {
                    $group->users()->updateExistingPivot($nextMember->id, ['role' => 'admin']);
                    $systemMsgs[] = Message::create([
                        'sender_id' => $userId,
                        'group_id' => $group->id,
                        'type' => 'system',
                        'system_text' => $nextMember->first_name . ' has been promoted to admin.',
                        'receiver_id' => $userId,
                    ]);
                }
            }
        }

        $group->load('users');
        GroupUpdated::dispatch($group);

        foreach ($systemMsgs as $msg) {
            $msg->load('sender');
            MessageSent::dispatch($msg);
        }

        return response()->json(['message' => 'Left group.']);
    }

    /* GET /api/groups/{group}/non-members — list users who are not yet members of the group
       (for the "add members" UI). */
    public function nonMembers(Request $request, Group $group)
    {
        $memberIds = $group->users()->pluck('user_id');
        $users = User::whereNotIn('id', $memberIds)->get();
        return response()->json($users);
    }

    /* POST /api/groups/{group}/members — add one or more new members to the group.
       Skips already-existing members, broadcasts the updated group and system messages. */
    public function addMembers(Request $request, Group $group)
    {
        $data = $request->validate([
            'user_ids' => 'required|array|min:1',
            'user_ids.*' => 'exists:users,id',
        ]);

        $admin = $request->user();
        $existingIds = $group->users()->pluck('user_id')->toArray();
        $newIds = array_diff($data['user_ids'], $existingIds);

        foreach ($newIds as $newId) {
            $group->users()->attach($newId, ['role' => 'member']);
        }

        $group->load('users');
        GroupUpdated::dispatch($group->fresh()->load('users'));

        $newUsers = User::whereIn('id', $newIds)->get();
        foreach ($newUsers as $newUser) {
            $systemMsg = Message::create([
                'sender_id' => $admin->id,
                'group_id' => $group->id,
                'type' => 'system',
                'system_text' => $admin->first_name . ' has added ' . $newUser->first_name . ' to the group chat.',
                'receiver_id' => $admin->id,
            ]);
            $systemMsg->load('sender');
            MessageSent::dispatch($systemMsg);
        }

        return response()->json($group);
    }

    /* PATCH /api/groups/{group}/admin — promote a member to admin.
       Only an existing admin can perform this action. Validates the target is a non-admin member. */
    public function setAdmin(Request $request, Group $group)
    {
        $data = $request->validate([
            'user_id' => 'required|exists:users,id',
        ]);

        $userId = $data['user_id'];
        $actor = $request->user();

        $actorPivot = $group->users()->where('user_id', $actor->id)->first()?->pivot;
        if (!$actorPivot || ($actorPivot->role !== 'admin' && $actor->id !== $group->created_by)) {
            return response()->json(['error' => 'Only admins can set admins.'], 403);
        }

        $targetPivot = $group->users()->where('user_id', $userId)->first()?->pivot;
        if (!$targetPivot) {
            return response()->json(['error' => 'User is not a member.'], 404);
        }

        if ($targetPivot->role === 'admin') {
            return response()->json(['error' => 'User is already an admin.'], 422);
        }

        $group->users()->updateExistingPivot($userId, ['role' => 'admin']);
        $group->load('users');
        GroupUpdated::dispatch($group->fresh()->load('users'));

        $systemMsg = Message::create([
            'sender_id' => $actor->id,
            'group_id' => $group->id,
            'type' => 'system',
            'system_text' => $actor->first_name . ' has set ' . User::find($userId)->first_name . ' as admin.',
            'receiver_id' => $actor->id,
        ]);
        $systemMsg->load('sender');
        MessageSent::dispatch($systemMsg);

        return response()->json($group);
    }

    /* DELETE /api/groups/{group}/members — kick a member from the group.
       Only admins can kick non-admin members. Deletes the user's messages, detaches them,
       and dispatches MemberKicked + GroupUpdated events. */
    public function kick(Request $request, Group $group)
    {
        $data = $request->validate([
            'user_id' => 'required|exists:users,id',
        ]);

        $userId = $data['user_id'];
        $actor = $request->user();

        $actorPivot = $group->users()->where('user_id', $actor->id)->first()?->pivot;
        if (!$actorPivot || ($actorPivot->role !== 'admin' && $actor->id !== $group->created_by)) {
            return response()->json(['error' => 'Only admins can kick users.'], 403);
        }

        $targetPivot = $group->users()->where('user_id', $userId)->first()?->pivot;
        if (!$targetPivot) {
            return response()->json(['error' => 'User is not a member.'], 404);
        }

        if ($targetPivot->role === 'admin' || $userId === $group->created_by) {
            return response()->json(['error' => 'Cannot kick another admin.'], 403);
        }

        $kickedUser = User::find($userId);

        Message::where('group_id', $group->id)
            ->where('sender_id', $userId)
            ->delete();

        $group->users()->detach($userId);

        MemberKicked::dispatch($group, $kickedUser);

        $systemMsg = Message::create([
            'sender_id' => $actor->id,
            'group_id' => $group->id,
            'type' => 'system',
            'system_text' => $kickedUser->first_name . ' has been removed from the group chat.',
            'receiver_id' => $actor->id,
        ]);
        $systemMsg->load('sender');
        MessageSent::dispatch($systemMsg);

        $group->load('users');
        GroupUpdated::dispatch($group);

        return response()->json($group);
    }
}
