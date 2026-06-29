<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\GroupController;
use App\Http\Controllers\MessageController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

// Guest routes — authentication pages (login & register)
Route::middleware('guest')->group(function () {
    Route::get('/', [AuthController::class, 'showLogin'])->name('login');
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/register', [AuthController::class, 'register']);
});

// Authenticated routes — messaging, groups, user management, block/unblock
Route::middleware('auth')->group(function () {
    // Main Inertia-powered messenger SPA
    Route::get('/messenger', function () {
        return Inertia\Inertia::render('Messenger');
    })->name('messenger');

    // User listing
    Route::get('/users', [UserController::class, 'index'])->name('users.index');
    // Messages: fetch, send, delete, unread counts, mark-as-read
    Route::get('/messages', [MessageController::class, 'index'])->name('messages.index');
    Route::post('/messages', [MessageController::class, 'store'])->name('messages.store');
    Route::delete('/messages', [MessageController::class, 'destroy'])->name('messages.destroy');
    Route::get('/unread-counts', [MessageController::class, 'unreadCounts'])->name('messages.unread');
    Route::post('/messages/read', [MessageController::class, 'markAsRead'])->name('messages.read');
    // Groups: create, list, leave, manage members, admins, kick
    Route::post('/groups', [GroupController::class, 'store'])->name('groups.store');
    Route::get('/groups', [GroupController::class, 'index'])->name('groups.index');
    Route::delete('/groups/{group}/leave', [GroupController::class, 'leave'])->name('groups.leave');
    Route::get('/groups/{group}/non-members', [GroupController::class, 'nonMembers'])->name('groups.non-members');
    Route::post('/groups/{group}/members', [GroupController::class, 'addMembers'])->name('groups.members');
    Route::post('/groups/{group}/set-admin', [GroupController::class, 'setAdmin'])->name('groups.set-admin');
    Route::post('/groups/{group}/kick', [GroupController::class, 'kick'])->name('groups.kick');
    // Blocking: block, unblock, list blocked, check status
    Route::post('/block', [UserController::class, 'block'])->name('block');
    Route::post('/unblock', [UserController::class, 'unblock'])->name('unblock');
    Route::get('/blocked-users', [UserController::class, 'blockedUsers'])->name('blocked-users');
    Route::get('/block-status/{user}', [UserController::class, 'blockStatus'])->name('block-status');
    // Logout
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
});
