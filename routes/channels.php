<?php

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

// Direct-message chat channel — only participants can listen
Broadcast::channel('chat.{id1}.{id2}', function (User $user, $id1, $id2) {
    return (int) $user->id === (int) $id1 || (int) $user->id === (int) $id2;
});

// Per-user private channel — only the user themselves can listen
Broadcast::channel('user.{id}', function (User $user, $id) {
    return (int) $user->id === (int) $id;
});

// Group channel — only group members can listen
Broadcast::channel('group.{id}', function (User $user, $id) {
    return $user->groups()->where('group_id', $id)->exists();
});

// Global online presence channel — any authenticated user can see who is online
Broadcast::channel('online', function (User $user) {
    return ['id' => $user->id];
});
