import { useEffect, useRef, useState, useCallback } from 'react';
import { Users, LogOut, Trash2, Settings, X, UserPlus, MoreHorizontal, Shield, UserX, AlertTriangle } from 'lucide-react';
import useChatStore from '../stores/chatStore';
import ChatBubble from './ChatBubble';
import MessageInput from './MessageInput';
import GroupAvatar from './GroupAvatar';
import AddGroupMembersDialog from './AddGroupMembersDialog';

/* Renders a small user avatar for the member list — profile image or fallback initial */
function Avatar({ user }) {
    if (user?.profile) {
        return <img src={user.profile} alt={user.first_name} className="w-8 h-8 rounded-lg object-cover shrink-0" />;
    }
    return (
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xs shrink-0">
            {user?.first_name?.[0]?.toUpperCase()}
        </div>
    );
}

/* Group chat area — displays group messages, member management, admin controls, and typing indicators */
export default function GroupChatArea({ group, currentUser, onLeave, onGroupUpdated }) {
    // Ref for auto-scrolling to the latest message
    const bottomRef = useRef(null);
    // Ref for clicking outside the settings dropdown
    const dropdownRef = useRef(null);
    // Local copy of group data that can be updated after mutations (add members, admin changes, etc.)
    const [groupData, setGroupData] = useState(group);
    // Tracks which users are currently typing in this group (userId -> boolean)
    const [typingUsers, setTyping] = useState({});
    // Toggles for the settings dropdown, members panel, and various confirmation modals
    const [showDropdown, setShowDropdown] = useState(false);
    const [showMembers, setShowMembers] = useState(false);
    const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
    const [showAddMembers, setShowAddMembers] = useState(false);
    // Loading state while fetching messages from the server
    const [loading, setLoading] = useState(false);
    // Which member's context menu is open (user id) and its position on screen
    const [memberMenuTarget, setMemberMenuTarget] = useState(null);
    const [memberMenuPos, setMemberMenuPos] = useState({ top: 0, left: 0 });
    // Confirmation state for kicking a specific member
    const [showKickConfirm, setShowKickConfirm] = useState(null);
    // Confirmation state for deleting the conversation
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    // Ref for clicking outside the member context menu
    const memberMenuRef = useRef(null);

    // Chat store accessors for group messages
    const groupMessagesCache = useChatStore(s => s.groupMessagesCache);
    const setGroupMessages = useChatStore(s => s.setGroupMessages);
    const addGroupMessage = useChatStore(s => s.addGroupMessage);
    const replaceTempGroupMessage = useChatStore(s => s.replaceTempGroupMessage);

    // Messages for this specific group, from the shared cache
    const messages = groupData ? groupMessagesCache[groupData.id] || [] : [];

    // Sync local groupData whenever the parent updates the group prop
    useEffect(() => {
        setGroupData(group);
    }, [group]);

    // Determine if the current user is an admin of this group
    const currentMember = groupData?.users?.find(u => u.id === currentUser?.id);
    const isAdmin = currentMember?.pivot?.role === 'admin' || currentUser?.id === groupData?.created_by;
    // Whether anyone in the group is currently typing
    const isTyping = Object.values(typingUsers).some(v => v);

    // Auto-scroll to bottom when messages or typing state change
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isTyping]);

    // Fetch group messages from the server only if they aren't already cached
    useEffect(() => {
        if (!groupData) return;
        const cached = groupMessagesCache[groupData.id];
        if (cached !== undefined) return;
        setLoading(true);
        fetch(`/messages?group_id=${groupData.id}`)
            .then(r => r.json())
            .then(data => {
                setGroupMessages(data, groupData.id);
                setLoading(false);
            });
    }, [groupData?.id]);

    // Subscribe to real-time group events via Laravel Echo (new messages + typing whispers)
    useEffect(() => {
        if (!groupData || !window.Echo) return;
        const channel = window.Echo.private(`group.${groupData.id}`);

        // Listen for new messages sent to this group
        channel.listen('.message.sent', (e) => {
            if (e.sender_id === currentUser.id && e.type !== 'system') return;
            addGroupMessage(e);
            // Mark messages as read for this group
            fetch('/messages/read', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
                },
                body: JSON.stringify({ group_id: groupData.id }),
            });
        });

        // Listen for typing whispers from other group members
        channel.listenForWhisper('typing', (e) => {
            setTyping(prev => ({ ...prev, [e.userId]: e.typing }));
        });

        // Cleanup listeners when switching groups
        return () => {
            channel.stopListening('.message.sent');
            channel.stopListeningForWhisper('typing');
        };
    }, [groupData?.id]);

    // Close dropdowns / context menus when clicking outside their refs
    useEffect(() => {
        function handleClick(e) {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setShowDropdown(false);
            }
            if (memberMenuRef.current && !memberMenuRef.current.contains(e.target)) {
                setMemberMenuTarget(null);
            }
        }
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    // Promote a member to admin via POST request
    async function handleSetAdmin(userId) {
        try {
            const res = await fetch(`/groups/${groupData.id}/set-admin`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
                },
                body: JSON.stringify({ user_id: userId }),
            });
            if (!res.ok) throw new Error('Failed to set admin');
            const updatedGroup = await res.json();
            setGroupData(updatedGroup);
            onGroupUpdated?.(updatedGroup);
            setMemberMenuTarget(null);
        } catch (e) {
            console.error(e);
        }
    }

    // Remove a member from the group via POST request
    async function handleKick(userId) {
        try {
            const res = await fetch(`/groups/${groupData.id}/kick`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
                },
                body: JSON.stringify({ user_id: userId }),
            });
            if (!res.ok) throw new Error('Failed to kick user');
            const updatedGroup = await res.json();
            setGroupData(updatedGroup);
            onGroupUpdated?.(updatedGroup);
            setShowKickConfirm(null);
            setMemberMenuTarget(null);
        } catch (e) {
            console.error(e);
        }
    }

    // Sends a message — creates a temp message optimistically, then replaces it with the real one from the server
    function handleSend(text, imageFile) {
        if ((!text || !text.trim()) && !imageFile) return;
        if (!groupData) return;

        const tempId = `temp-${Date.now()}`;
        const blobUrl = imageFile ? URL.createObjectURL(imageFile) : null;
        const tempMsg = {
            id: tempId,
            sender_id: currentUser.id,
            group_id: groupData.id,
            message: text || null,
            image: blobUrl,
            image_url: blobUrl,
            created_at: new Date().toISOString(),
            sender: { ...currentUser },
        };
        addGroupMessage(tempMsg);

        const data = new FormData();
        data.append('group_id', groupData.id);
        if (text?.trim()) data.append('message', text);
        if (imageFile) data.append('image', imageFile);

        fetch('/messages', {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
            },
            body: data,
        }).then(r => r.json()).then(realMsg => {
            replaceTempGroupMessage(tempId, realMsg);
        });
    }

    // Broadcast typing whisper via Laravel Echo
    function handleTyping(typing) {
        if (!groupData || !window.Echo) return;
        window.Echo.private(`group.${groupData.id}`).whisper('typing', { userId: currentUser.id, typing });
    }

    // Leave the group via DELETE request
    async function handleLeave() {
        try {
            const res = await fetch(`/groups/${groupData.id}/leave`, {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
                },
            });
            if (!res.ok) throw new Error('Failed to leave group');
            setShowLeaveConfirm(false);
            setShowDropdown(false);
            onLeave?.(groupData.id);
        } catch (e) {
            console.error(e);
        }
    }

    // Callback after members are added — updates local group data and notifies parent
    function handleMembersAdded(updatedGroup) {
        setGroupData(updatedGroup);
        onGroupUpdated?.(updatedGroup);
    }

    // Delete the group conversation locally (hides messages for the current user)
    async function handleDeleteConversation() {
        try {
            const res = await fetch('/messages', {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
                },
                body: JSON.stringify({ group_id: groupData.id }),
            });
            if (!res.ok) throw new Error('Failed to delete conversation');
            setShowDeleteConfirm(false);
            setShowDropdown(false);
            setGroupMessages([], groupData.id);
        } catch (e) {
            console.error(e);
        }
    }

    if (!groupData) return null;

    // Resolve names of currently-typing users for display
    const typingNames = Object.entries(typingUsers)
        .filter(([, v]) => v)
        .map(([id]) => groupData.users.find(u => u.id === parseInt(id))?.first_name)
        .filter(Boolean);

    return (
        // Main group chat container
        <div className="flex-1 flex flex-col bg-gradient-to-br from-gray-900 via-gray-900 to-indigo-950/30">
            {/* Group header — avatar, name, member count, add members (admin only), settings dropdown */}
            <div className="bg-gray-900/50 backdrop-blur-sm px-5 py-3 border-b border-white/5 flex items-center gap-3 relative z-10">
                {/* Composite group avatar */}
                <GroupAvatar users={groupData.users} size="md" />
                {/* Group name and member count */}
                <div className="min-w-0 flex-1">
                    <p className="text-white font-semibold text-sm">{groupData.name}</p>
                    <p className="text-gray-500 text-xs">{groupData.users.length} members</p>
                </div>
                {/* Add members button — visible only to group admins */}
                {isAdmin && (
                    <button onClick={() => setShowAddMembers(true)}
                        className="p-2 text-gray-500 hover:text-white hover:bg-white/5 rounded-xl transition">
                        <UserPlus className="w-5 h-5" />
                    </button>
                )}
                {/* Settings dropdown — Members list, Delete conversation, Leave group */}
                <div className="relative" ref={dropdownRef}>
                    <button onClick={() => setShowDropdown(!showDropdown)}
                        className="p-2 text-gray-500 hover:text-white hover:bg-white/5 rounded-xl transition">
                        <Settings className="w-5 h-5" />
                    </button>
                    {showDropdown && (
                        <div className="absolute right-0 top-full mt-1 w-52 bg-gray-800 border border-white/10 rounded-xl shadow-2xl overflow-hidden z-40">
                            <button onClick={() => { setShowMembers(true); setShowDropdown(false); }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-gray-300 hover:bg-white/5 transition">
                                <Users className="w-4 h-4" />
                                Members
                            </button>
                            <button onClick={() => { setShowDeleteConfirm(true); setShowDropdown(false); }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-gray-300 hover:bg-white/5 transition">
                                <Trash2 className="w-4 h-4" />
                                Delete conversation
                            </button>
                            <div className="border-t border-white/5" />
                            <button onClick={() => { setShowLeaveConfirm(true); setShowDropdown(false); }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition">
                                <LogOut className="w-4 h-4" />
                                Leave group
                            </button>
                        </div>
                    )}
                </div>
            </div>
            {/* Scrollable message area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-1.5 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10">
                {loading ? (
                    // Loading spinner while fetching messages
                    <div className="flex items-center justify-center h-full">
                        <p className="text-gray-500 text-sm">Loading messages...</p>
                    </div>
                ) : messages.length === 0 ? (
                    // Empty state when no messages exist yet
                    <div className="flex flex-col items-center justify-center h-full text-center space-y-3">
                        <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                            <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                        </div>
                        <p className="text-gray-400 text-sm font-medium">No messages in {groupData.name}</p>
                        <p className="text-gray-600 text-xs">Send a message to start the conversation</p>
                    </div>
                ) : (
                    // Message list — system messages rendered as centered text, user messages as ChatBubbles
                    <>
                        {messages.map((msg, i) => (
                            msg.type === 'system' ? (
                                <div key={msg.id || i} className="flex justify-center py-1.5">
                                    <span className="text-gray-500 text-[11px] italic">{msg.system_text}</span>
                                </div>
                            ) : (
                                <ChatBubble key={msg.id || i} message={msg} isOwn={msg.sender_id === currentUser.id} showSender={msg.sender_id !== currentUser.id} />
                            )
                        ))}
                        {typingNames.length > 0 && (
                            // Typing indicator with animated dots
                            <div className="flex items-center gap-2 text-gray-400 text-sm pl-2">
                                <div className="flex items-center gap-1">
                                    <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                    <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                    <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                </div>
                                <span className="text-gray-500 italic text-xs">{typingNames.join(', ')} typing...</span>
                            </div>
                        )}
                    </>
                )}
                {/* Auto-scroll anchor */}
                <div ref={bottomRef} />
            </div>
            {/* Message input component */}
            <MessageInput onSend={handleSend} onTyping={handleTyping} />

            {/* Add members dialog — only shown when admin clicks the + button */}
            <AddGroupMembersDialog
                open={showAddMembers}
                onClose={() => setShowAddMembers(false)}
                group={groupData}
                currentUser={currentUser}
                onMembersAdded={handleMembersAdded}
            />

            {/* Members list modal */}
            {showMembers && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="bg-gray-900 border border-white/10 rounded-2xl w-full max-w-sm mx-4 shadow-2xl">
                        {/* Members header */}
                        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-white/5">
                            <p className="text-white font-semibold text-sm">Members ({groupData.users.length})</p>
                            <button onClick={() => { setShowMembers(false); setMemberMenuTarget(null); }} className="p-1 text-gray-500 hover:text-white hover:bg-white/5 rounded-lg transition">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        {/* Scrollable member list — with admin badge and context menu for admins */}
                        <div className={`p-3 space-y-1 ${groupData.users.length >= 5 ? 'max-h-64 overflow-y-auto' : ''} scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10`}>
                            {groupData.users.map(u => {
                                const isTargetAdmin = u.pivot?.role === 'admin' || u.id === groupData.created_by;
                                return (
                                    <div key={u.id} className="flex items-center gap-3 px-2 py-2">
                                        <Avatar user={u} />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-white text-sm font-medium truncate">{u.first_name} {u.last_name}</p>
                                            <p className="text-gray-500 text-xs truncate">@{u.username}</p>
                                        </div>
                                        {isTargetAdmin && (
                                            <span className="text-[10px] text-indigo-400 font-semibold uppercase tracking-wider">Admin</span>
                                        )}
                                        {/* Context menu (three dots) — shown only to admins for non-admin, non-self members */}
                                        {isAdmin && u.id !== currentUser.id && !isTargetAdmin && (
                                            <div className="relative">
                                                <button onMouseDown={e => e.stopPropagation()} onClick={(e) => {
                                                    if (memberMenuTarget === u.id) {
                                                        setMemberMenuTarget(null);
                                                    } else {
                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                        setMemberMenuPos({ top: rect.bottom + 4, left: rect.right - 176 });
                                                        setMemberMenuTarget(u.id);
                                                    }
                                                }}
                                                    className="p-1 text-gray-500 hover:text-white hover:bg-white/5 rounded-lg transition">
                                                    <MoreHorizontal className="w-4 h-4" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
            {/* Member context menu (Set as admin / Kick) */}
            {memberMenuTarget && (() => {
                const targetUser = groupData.users.find(u => u.id === memberMenuTarget);
                const isTargetAdmin = targetUser?.pivot?.role === 'admin' || targetUser?.id === groupData?.created_by;
                return (
                    <div ref={memberMenuRef}
                        style={{
                            position: 'fixed',
                            top: memberMenuPos.top,
                            left: memberMenuPos.left,
                            zIndex: 60,
                        }}
                        className="w-44 bg-gray-800 border border-white/10 rounded-xl shadow-2xl overflow-hidden">
                        {!isTargetAdmin && (
                            <button onClick={() => handleSetAdmin(memberMenuTarget)}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-gray-300 hover:bg-white/5 transition">
                                <Shield className="w-4 h-4" />
                                Set as admin
                            </button>
                        )}
                        {!isTargetAdmin && (
                            <button onClick={() => { const u = groupData.users.find(u => u.id === memberMenuTarget); setShowKickConfirm(u); setMemberMenuTarget(null); }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition">
                                <UserX className="w-4 h-4" />
                                Kick user
                            </button>
                        )}
                    </div>
                );
            })()}

            {/* Kick confirmation modal */}
            {showKickConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="bg-gray-900 border border-white/10 rounded-2xl p-5 w-full max-w-xs mx-4 shadow-2xl space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-red-500/10 flex items-center justify-center shrink-0">
                                <AlertTriangle className="w-5 h-5 text-red-400" />
                            </div>
                            <p className="text-white font-semibold text-sm">Kick member</p>
                        </div>
                        <p className="text-gray-400 text-sm">Are you sure you want to kick <span className="text-white font-medium">{showKickConfirm.first_name} {showKickConfirm.last_name}</span> from the group?</p>
                        <div className="flex gap-2 justify-end">
                            <button onClick={() => setShowKickConfirm(null)}
                                className="px-4 py-2 text-sm text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition">
                                Cancel
                            </button>
                            <button onClick={() => handleKick(showKickConfirm.id)}
                                className="px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-500 rounded-xl transition font-medium">
                                Kick
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Leave group confirmation modal */}
            {showLeaveConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="bg-gray-900 border border-white/10 rounded-2xl p-5 w-full max-w-xs mx-4 shadow-2xl space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-yellow-500/10 flex items-center justify-center shrink-0">
                                <LogOut className="w-5 h-5 text-yellow-400" />
                            </div>
                            <p className="text-white font-semibold text-sm">Leave group</p>
                        </div>
                        <p className="text-gray-400 text-sm">Are you sure you want to leave <span className="text-white font-medium">{groupData.name}</span>?</p>
                        <div className="flex gap-2 justify-end">
                            <button onClick={() => setShowLeaveConfirm(false)}
                                className="px-4 py-2 text-sm text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition">
                                Cancel
                            </button>
                            <button onClick={handleLeave}
                                className="px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-500 rounded-xl transition font-medium">
                                Leave
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete conversation confirmation modal */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="bg-gray-900 border border-white/10 rounded-2xl p-5 w-full max-w-xs mx-4 shadow-2xl space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-yellow-500/10 flex items-center justify-center shrink-0">
                                <Trash2 className="w-5 h-5 text-yellow-400" />
                            </div>
                            <p className="text-white font-semibold text-sm">Delete conversation</p>
                        </div>
                        <p className="text-gray-400 text-sm">This will hide all messages in this group for you. Other members will still see them.</p>
                        <div className="flex gap-2 justify-end">
                            <button onClick={() => setShowDeleteConfirm(false)}
                                className="px-4 py-2 text-sm text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition">
                                Cancel
                            </button>
                            <button onClick={handleDeleteConversation}
                                className="px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-500 rounded-xl transition font-medium">
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
