import { useEffect, useState } from 'react';
import { usePage, router } from '@inertiajs/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import useChatStore from '../stores/chatStore';
import Sidebar from '../Components/Sidebar';
import ChatArea from '../Components/ChatArea';
import GroupChatDialog from '../Components/GroupChatDialog';
import GroupChatArea from '../Components/GroupChatArea';
import BlockListDialog from '../Components/BlockListDialog';

export default function Messenger() {
    // --- Page props ---
    const { auth } = usePage().props;
    const user = auth?.user;

    // --- Local UI state ---
    const [showGroupDialog, setShowGroupDialog] = useState(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [showBlocklist, setShowBlocklist] = useState(false);
    const [selectedGroup, setSelectedGroup] = useState(null);

    // --- Zustand store selectors (state) ---
    const selectedUser = useChatStore(s => s.selectedUser);
    const messages = useChatStore(s => s.messages);
    const typingUsers = useChatStore(s => s.typingUsers);
    const unreadCounts = useChatStore(s => s.unreadCounts);
    const groupUnreadCounts = useChatStore(s => s.groupUnreadCounts);
    const onlineUsers = useChatStore(s => s.onlineUsers);

    // --- Zustand store selectors (actions) ---
    const setSelectedUser = useChatStore(s => s.setSelectedUser);
    const setMessages = useChatStore(s => s.setMessages);
    const addMessage = useChatStore(s => s.addMessage);
    const replaceTempMessage = useChatStore(s => s.replaceTempMessage);
    const setTyping = useChatStore(s => s.setTyping);
    const setUnreadCounts = useChatStore(s => s.setUnreadCounts);
    const incrementUnread = useChatStore(s => s.incrementUnread);
    const incrementGroupUnread = useChatStore(s => s.incrementGroupUnread);
    const clearUnreadForUser = useChatStore(s => s.clearUnreadForUser);
    const clearUnreadForGroup = useChatStore(s => s.clearUnreadForGroup);
    const setOnlineUsers = useChatStore(s => s.setOnlineUsers);
    const addOnlineUser = useChatStore(s => s.addOnlineUser);
    const removeOnlineUser = useChatStore(s => s.removeOnlineUser);

    // --- React Query: fetch users list ---
    const { data: users = [] } = useQuery({
        queryKey: ['users'],
        queryFn: () => fetch('/users').then(r => r.json()),
        staleTime: 30000,
    });

    const queryClient = useQueryClient();

    // --- React Query: fetch groups list ---
    const { data: groups = [] } = useQuery({
        queryKey: ['groups'],
        queryFn: () => fetch('/groups').then(r => r.json()),
        staleTime: 30000,
    });

    // --- On mount: load initial unread counts from server ---
    useEffect(() => {
        fetch('/unread-counts').then(r => r.json()).then(setUnreadCounts);
    }, []);

    // --- When a user is selected: fetch their messages ---
    useEffect(() => {
        if (!selectedUser) return;
        const userId = selectedUser.id;
        fetch(`/messages?user_id=${userId}`)
            .then(r => r.json())
            .then(data => {
                const current = useChatStore.getState().selectedUser?.id;
                if (current === userId) setMessages(data, userId);
            });
    }, [selectedUser?.id]);

    // --- Subscribe to the private chat channel for the selected user ---
    useEffect(() => {
        if (!user || !selectedUser || !window.Echo) return;
        const ids = [user.id, selectedUser.id].sort();
        const channel = window.Echo.private(`chat.${ids[0]}.${ids[1]}`);

        // Listen for new incoming messages on this chat channel
        channel.listen('.message.sent', (e) => {
            addMessage(e);
            clearUnreadForUser(selectedUser.id);
            // Mark messages as read on the server
            fetch('/messages/read', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
                },
                body: JSON.stringify({ user_id: selectedUser.id }),
            });
        });

        // Listen for typing whispers from the other user
        channel.listenForWhisper('typing', (e) => {
            setTyping(e.userId, e.typing);
        });

        // Cleanup: stop listening and reset typing indicator when selected user changes
        return () => {
            channel.stopListening('.message.sent');
            channel.stopListeningForWhisper('typing');
            setTyping(selectedUser.id, false);
        };
    }, [selectedUser?.id]);

    // --- Reset typing indicator on the channel when switching users ---
    useEffect(() => {
        if (!user || !selectedUser || !window.Echo) return;
        const ids = [user.id, selectedUser.id].sort();
        window.Echo.private(`chat.${ids[0]}.${ids[1]}`).whisper('typing', { userId: user.id, typing: false });
    }, [selectedUser?.id]);

    // --- Subscribe to the authenticated user's private channel for global events ---
    useEffect(() => {
        if (!user || !window.Echo) return;
        const channel = window.Echo.private(`user.${user.id}`);

        // Listen for any new message sent to the current user (both 1-on-1 and group)
        channel.listen('.message.sent', (e) => {
            if (e.type === 'system') return;
            if (e.group_id) {
                // If the group is not currently selected, increment unread count
                if (!selectedGroup || e.group_id !== selectedGroup.id) {
                    incrementGroupUnread(e.group_id);
                }
            } else if (!selectedUser || e.sender_id !== selectedUser.id) {
                // If the sender is not the currently selected user, increment unread count
                incrementUnread(e.sender_id);
            } else {
                clearUnreadForUser(selectedUser.id);
            }
        });

        // Listen for group membership updates
        channel.listen('.group.updated', (e) => {
            queryClient.setQueryData(['groups'], (old = []) => {
                const exists = old.some(g => g.id === e.id);
                if (exists) {
                    return old.map(g => g.id === e.id ? { ...g, users: e.users } : g);
                }
                return [{ id: e.id, name: e.name, created_by: e.created_by, users: e.users }, ...old];
            });
            setSelectedGroup(prev => prev?.id === e.id ? { ...prev, users: e.users } : prev);
        });

        // Listen for when the current user is kicked from a group
        channel.listen('.member.kicked', (e) => {
            queryClient.setQueryData(['groups'], (old = []) => old.filter(g => g.id !== e.group_id));
            setSelectedGroup(prev => prev?.id === e.group_id ? null : prev);
            clearUnreadForGroup(e.group_id);
        });

        // Listen for when the current user blocks someone
        channel.listen('.user.blocked', (e) => {
            queryClient.setQueryData(['users'], (old = []) =>
                old.filter(u => u.id !== e.blocked_by)
            );
            const currentSelected = useChatStore.getState().selectedUser;
            if (currentSelected?.id === e.blocked_by) {
                setSelectedUser(null);
            }
        });

        // Listen for when the current user unblocks someone
        channel.listen('.user.unblocked', (e) => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
        });

        // Cleanup: stop all listeners on this channel
        return () => {
            channel.stopListening('.message.sent');
            channel.stopListening('.group.updated');
            channel.stopListening('.member.kicked');
            channel.stopListening('.user.blocked');
            channel.stopListening('.user.unblocked');
        };
    }, [selectedUser?.id, selectedGroup?.id]);

    // --- Subscribe to the presence channel to track online users ---
    useEffect(() => {
        if (!window.Echo || !user) return;
        const presence = window.Echo.join('online');
        // Initialize the online users map with all currently present users
        presence.here((users) => {
            const map = {};
            users.forEach(u => { map[u.id] = true; });
            setOnlineUsers(map);
        });
        // Add user to the online list when they join
        presence.joining((user) => {
            addOnlineUser(user.id);
        });
        // Remove user from the online list when they leave
        presence.leaving((user) => {
            removeOnlineUser(user.id);
        });
        // Cleanup: leave the presence channel
        return () => {
            try { window.Echo.leave('online'); } catch (e) {}
        };
    }, [user?.id]);

    // --- Handle selecting a user from the sidebar ---
    function handleSelectUser(u) {
        setSelectedGroup(null);
        clearUnreadForUser(u.id);
        // Mark messages as read on the server when opening a chat
        fetch('/messages/read', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
            },
            body: JSON.stringify({ user_id: u.id }),
        });
        setSelectedUser(u);
    }

    // --- Handle selecting a group from the sidebar ---
    function handleSelectGroup(g) {
        setSelectedGroup(g);
        setSelectedUser(null);
        clearUnreadForGroup(g.id);
        // Mark group messages as read on the server when opening the group chat
        fetch('/messages/read', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
            },
            body: JSON.stringify({ group_id: g.id }),
        });
    }

    // --- Handle sending a message (text + optional image) ---
    function handleSend(text, imageFile) {
        if ((!text || !text.trim()) && !imageFile) return;
        if (!selectedUser) return;

        // Create a temporary message with a local ID for optimistic UI update
        const tempId = `temp-${Date.now()}`;
        const blobUrl = imageFile ? URL.createObjectURL(imageFile) : null;
        const tempMsg = {
            id: tempId,
            sender_id: user.id,
            receiver_id: selectedUser.id,
            message: text || null,
            image: blobUrl,
            image_url: blobUrl,
            created_at: new Date().toISOString(),
            sender: { ...user },
        };
        addMessage(tempMsg);

        // Build form data with the message text and optional image file
        const data = new FormData();
        data.append('receiver_id', selectedUser.id);
        if (text?.trim()) data.append('message', text);
        if (imageFile) data.append('image', imageFile);

        // Send the message to the server and replace the temp message with the real one
        fetch('/messages', {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
            },
            body: data,
        }).then(r => r.json()).then(realMsg => {
            replaceTempMessage(tempId, realMsg);
        });
    }

    // --- Handle leaving a group ---
    function handleGroupLeave(groupId) {
        setSelectedGroup(null);
        useChatStore.getState().clearUnreadForGroup(groupId);
        queryClient.setQueryData(['groups'], (old = []) => old.filter(g => g.id !== groupId));
    }

    // --- Handle updating group data after a change (e.g. members added/removed) ---
    function handleGroupUpdated(updatedGroup) {
        setSelectedGroup(updatedGroup);
        queryClient.setQueryData(['groups'], (old = []) => {
            const exists = old.some(g => g.id === updatedGroup.id);
            if (exists) {
                return old.map(g => g.id === updatedGroup.id ? updatedGroup : g);
            }
            return [updatedGroup, ...old];
        });
        queryClient.invalidateQueries({ queryKey: ['groups'] });
    }

    // --- Emit a typing whisper to the currently selected user's chat channel ---
    function handleTyping(typing) {
        if (!selectedUser || !window.Echo) return;
        const ids = [user.id, selectedUser.id].sort();
        window.Echo.private(`chat.${ids[0]}.${ids[1]}`).whisper('typing', { userId: user.id, typing });
    }

    // --- Render ---
    return (
        <div className="h-screen bg-gradient-to-br from-gray-900 via-indigo-950/20 to-gray-900 flex flex-col">
            <header className="bg-gray-900/60 backdrop-blur-md border-b border-white/5 px-6 py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                    </div>
                    <h1 className="text-lg font-bold text-white">Messenger</h1>
                </div>
            </header>
            <div className="flex flex-1 overflow-hidden">
                <Sidebar users={users} groups={groups} selectedUser={selectedUser} selectedGroup={selectedGroup} onSelect={handleSelectUser} onSelectGroup={handleSelectGroup} currentUser={user} unreadCounts={unreadCounts} groupUnreadCounts={groupUnreadCounts} onlineUsers={onlineUsers} onOpenGroupDialog={() => setShowGroupDialog(true)} onLogoutClick={() => setShowLogoutConfirm(true)} onBlocklistClick={() => setShowBlocklist(true)} />
                {selectedGroup ? (
                    <GroupChatArea group={selectedGroup} currentUser={user} onlineUsers={onlineUsers} onLeave={handleGroupLeave} onGroupUpdated={handleGroupUpdated} />
                ) : (
                    <ChatArea
                        messages={messages}
                        selectedUser={selectedUser}
                        currentUser={user}
                        onSend={handleSend}
                        onTyping={handleTyping}
                        typingUsers={typingUsers}
                        onlineUsers={onlineUsers}
                        onBlockChanged={(userId, isUnblock) => {
                            if (isUnblock) {
                                queryClient.invalidateQueries({ queryKey: ['users'] });
                            } else {
                                queryClient.setQueryData(['users'], (old = []) =>
                                    old.filter(u => u.id !== userId)
                                );
                                queryClient.invalidateQueries({ queryKey: ['users'] });
                            }
                        }}
                    />
                )}
            </div>
            <GroupChatDialog open={showGroupDialog} onClose={() => setShowGroupDialog(false)} currentUser={user} onGroupCreated={() => queryClient.invalidateQueries({ queryKey: ['groups'] })} />

            <BlockListDialog open={showBlocklist} onClose={() => setShowBlocklist(false)} currentUser={user} onUnblock={(userId) => {
                queryClient.setQueryData(['users'], (old = []) => {
                    if (old.some(u => u.id === userId)) return old;
                    return [...old];
                });
                queryClient.invalidateQueries({ queryKey: ['users'] });
            }} />

            {showLogoutConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="bg-gray-900 border border-white/10 rounded-2xl p-5 w-full max-w-xs mx-4 shadow-2xl space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-yellow-500/10 flex items-center justify-center shrink-0">
                                <svg className="w-5 h-5 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                            </div>
                            <p className="text-white font-semibold text-sm">Logout</p>
                        </div>
                        <p className="text-gray-400 text-sm">Are you sure you want to logout?</p>
                        <div className="flex gap-2 justify-end">
                            <button onClick={() => setShowLogoutConfirm(false)}
                                className="px-4 py-2 text-sm text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition">
                                Cancel
                            </button>
                            <button onClick={() => router.post('/logout')}
                                className="px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-500 rounded-xl transition font-medium">
                                Logout
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}