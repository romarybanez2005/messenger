<?php

namespace App\Http\Controllers;

use App\Events\UserBlocked;
use App\Events\UserUnblocked;
use App\Models\Block;
use App\Models\User;
use Illuminate\Http\Request;

/* User controller — handles listing available users and managing block/unblock relationships. */
class UserController extends Controller
{
    /* GET /api/users — list all users the authenticated user can chat with
       (excludes themselves, users they blocked, and users who blocked them). */
    public function index(Request $request)
    {
        $userId = $request->user()->id;
        $blockedIds = Block::where('user_id', $userId)->pluck('blocked_user_id');
        $blockedMeIds = Block::where('blocked_user_id', $userId)->pluck('user_id');
        $excludeIds = $blockedIds->merge($blockedMeIds)->unique();

        return User::where('id', '!=', $userId)
            ->whereNotIn('id', $excludeIds)
            ->select('id', 'profile', 'first_name', 'middle_name', 'last_name', 'username')
            ->get();
    }

    /* POST /api/users/block — block another user. Prevents self-blocking,
       creates the block record, and dispatches the UserBlocked event. */
    public function block(Request $request)
    {
        $data = $request->validate([
            'user_id' => 'required|exists:users,id',
        ]);

        $userId = $request->user()->id;
        $blockedUserId = $data['user_id'];

        if ($blockedUserId == $userId) {
            return response()->json(['error' => 'Cannot block yourself.'], 422);
        }

    Block::firstOrCreate([
        'user_id' => $userId,
        'blocked_user_id' => $blockedUserId,
    ]);

    UserBlocked::dispatch($blockedUserId, $userId);

    return response()->json(['message' => 'User blocked.']);
    }

    /* POST /api/users/unblock — remove a block on another user. */
    public function unblock(Request $request)
    {
        $data = $request->validate([
            'user_id' => 'required|exists:users,id',
        ]);

        $userId = $request->user()->id;

        Block::where('user_id', $userId)
            ->where('blocked_user_id', $data['user_id'])
            ->delete();

        UserUnblocked::dispatch($data['user_id'], $userId);

        return response()->json(['message' => 'User unblocked.']);
    }

    /* GET /api/users/blocked — return the list of users the authenticated user has blocked. */
    public function blockedUsers(Request $request)
    {
        $userId = $request->user()->id;

        $blocks = Block::with('blockedUser')
            ->where('user_id', $userId)
            ->get();

        return response()->json($blocks->pluck('blockedUser'));
    }

    /* GET /api/users/{user}/block-status — check whether the authenticated user has blocked
       the given user and whether the given user has blocked them. */
    public function blockStatus(Request $request, User $user)
    {
        $userId = $request->user()->id;

        return response()->json([
            'blocked_by_me' => Block::where('user_id', $userId)->where('blocked_user_id', $user->id)->exists(),
            'blocked_me' => Block::where('user_id', $user->id)->where('blocked_user_id', $userId)->exists(),
        ]);
    }
}
