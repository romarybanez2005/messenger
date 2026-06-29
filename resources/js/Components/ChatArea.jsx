import { useEffect, useRef, useState } from 'react';
import { ShieldOff, ShieldBan } from 'lucide-react';
import ChatBubble from './ChatBubble';
import MessageInput from './MessageInput';
import useChatStore from '../stores/chatStore';

/* Renders a user avatar — profile image or fallback initial */
function Avatar({ user, size = 'md' }) {
    const sizes = { sm: 'w-9 h-9', md: 'w-10 h-10' };
    const classSize = sizes[size] || sizes.md;

    if (user?.profile) {
        return (
            <img src={user.profile} alt={user.first_name}
                className={`${classSize} rounded-xl object-cover shrink-0`} />
        );
    }

    return (
        <div className={`${classSize} rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold shrink-0 shadow-lg shadow-indigo-500/10`}>
            {user?.first_name?.[0]?.toUpperCase()}
        </div>
    );
}

/* Generic confirmation modal dialog — used for delete/block/unblock confirmations */
function ConfirmModal({ open, onClose, onConfirm, title, message, confirmText = 'Confirm', icon }) {
    if (!open) return null;
    return (
        // Overlay backdrop with centered modal card
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-gray-900 border border-white/10 rounded-2xl p-6 w-full max-w-sm mx-4 shadow-2xl space-y-4">
                {/* Icon + title row */}
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center shrink-0">
                        {icon || (
                            <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        )}
                    </div>
                    <div>
                        <p className="text-white font-semibold text-sm">{title}</p>
                    </div>
                </div>
                {/* Confirmation message */}
                <p className="text-gray-300 text-sm">{message}</p>
                {/* Cancel / Confirm action buttons */}
                <div className="flex gap-2 justify-end">
                    <button onClick={onClose}
                        className="px-4 py-2 text-sm text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition">
                        Cancel
                    </button>
                    <button onClick={onConfirm}
                        className="px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-500 rounded-xl transition font-medium">
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
}

/* Main chat area for one-on-one conversations — displays messages, handles block/unblock, and delete conversation */
export default function ChatArea({ messages, selectedUser, currentUser, onSend, onTyping, typingUsers, onlineUsers = {}, onBlockChanged }) {
    // Ref for auto-scrolling to the latest message
    const bottomRef = useRef(null);
    // Whether the selected user is currently typing
    const isTyping = selectedUser && typingUsers[selectedUser.id];
    // Toggles for the settings dropdown and confirmation modals
    const [showDropdown, setShowDropdown] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [showBlockConfirm, setShowBlockConfirm] = useState(false);
    const [showUnblockConfirm, setShowUnblockConfirm] = useState(false);
    // Ref for detecting clicks outside the dropdown
    const dropdownRef = useRef(null);
    // Accessor to clear messages in the chat store after deletion
    const setMessages = useChatStore(s => s.setMessages);
    // Block relationship status from the server (blocked_by_me / blocked_me)
    const [blockStatus, setBlockStatus] = useState(null);
    // Loading state while fetching block status
    const [loadingBlock, setLoadingBlock] = useState(false);

    // Auto-scroll to the bottom when new messages arrive or typing state changes
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isTyping]);

    // Fetch block status for the currently selected user
    useEffect(() => {
        if (!selectedUser) return;
        setLoadingBlock(true);
        setBlockStatus(null);
        fetch(`/block-status/${selectedUser.id}`, {
            headers: { 'Accept': 'application/json' }
        })
            .then(r => r.json())
            .then(data => {
                setBlockStatus(data);
                setLoadingBlock(false);
            });
    }, [selectedUser?.id]);

    // Close the dropdown when clicking outside of it
    useEffect(() => {
        function handleClick(e) {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setShowDropdown(false);
            }
        }
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    // Sends a DELETE request to remove all messages with the selected user
    function handleDelete() {
        setShowDeleteConfirm(false);
        setShowDropdown(false);
        fetch('/messages', {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
            },
            body: JSON.stringify({ user_id: selectedUser.id }),
        }).then(() => setMessages([]));
    }

    // Sends a POST request to block the selected user and updates local state
    async function handleBlock() {
        setShowBlockConfirm(false);
        setShowDropdown(false);
        try {
            const res = await fetch('/block', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
                },
                body: JSON.stringify({ user_id: selectedUser.id }),
            });
            if (!res.ok) throw new Error('Failed to block');
            setBlockStatus({ blocked_by_me: true, blocked_me: false });
            onBlockChanged?.(selectedUser.id);
        } catch (e) {
            console.error(e);
        }
    }

    // Sends a POST request to unblock the selected user and updates local state
    async function handleUnblock() {
        setShowUnblockConfirm(false);
        setShowDropdown(false);
        try {
            const res = await fetch('/unblock', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
                },
                body: JSON.stringify({ user_id: selectedUser.id }),
            });
            if (!res.ok) throw new Error('Failed to unblock');
            setBlockStatus({ blocked_by_me: false, blocked_me: false });
            onBlockChanged?.(selectedUser.id, true);
        } catch (e) {
            console.error(e);
        }
    }

    // Alert shown when user tries to send a message while blocked
    function handleSendBlocked() {
        alert('You cannot message this user.');
    }

    // Empty state when no user is selected — prompts user to pick a conversation
    if (!selectedUser) {
        return (
            <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-gray-900 via-gray-900 to-indigo-950/30">
                <div className="text-center space-y-4">
                    <div className="mx-auto w-20 h-20 rounded-3xl bg-gradient-to-br from-indigo-500/20 to-purple-600/20 border border-white/5 flex items-center justify-center">
                        <svg className="w-10 h-10 text-indigo-400/60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                    </div>
                    <div>
                        <p className="text-gray-300 text-lg font-medium">Select a conversation</p>
                        <p className="text-gray-600 text-sm mt-1">Choose a user from the sidebar to start chatting</p>
                    </div>
                </div>
            </div>
        );
    }

    // Derived booleans for the block relationship
    const isBlockedByMe = blockStatus?.blocked_by_me;
    const isBlockedByOther = blockStatus?.blocked_me;

    return (
        // Main chat container — gradient background with header, message list, and input area
        <div className="flex-1 flex flex-col bg-gradient-to-br from-gray-900 via-gray-900 to-indigo-950/30">
            {/* Chat header — selected user avatar, name, and settings dropdown */}
            <div className="bg-gray-900/50 backdrop-blur-sm px-5 py-3 border-b border-white/5 flex items-center gap-3 relative z-10">
                {/* Selected user avatar with online status dot */}
                <div className="relative shrink-0">
                    <Avatar user={selectedUser} />
                    <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 border-2 border-gray-900 rounded-full ${onlineUsers[selectedUser.id] ? 'bg-emerald-500' : 'bg-gray-500'}`} />
                </div>
                {/* Selected user name and username */}
                <div className="min-w-0 flex-1">
                    <p className="text-white font-semibold text-sm">{selectedUser.first_name} {selectedUser.last_name}</p>
                    <p className="text-gray-500 text-xs">@{selectedUser.username}</p>
                </div>
                {/* Settings dropdown — block/unblock and delete conversation */}
                <div className="relative" ref={dropdownRef}>
                    <button onClick={() => setShowDropdown(!showDropdown)}
                        className="p-2 text-gray-500 hover:text-white hover:bg-white/5 rounded-xl transition">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    </button>
                    {showDropdown && (
                        <div className="absolute right-0 top-full mt-1 w-52 bg-gray-800 border border-white/10 rounded-xl shadow-2xl overflow-hidden z-40">
                            {isBlockedByMe ? (
                                // Show "Unblock user" if we blocked them
                                <button onClick={() => { setShowUnblockConfirm(true); }}
                                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-gray-300 hover:bg-white/5 transition">
                                    <ShieldOff className="w-4 h-4" />
                                    Unblock user
                                </button>
                            ) : (
                                // Show "Block user" if not blocked yet
                                <button onClick={() => { setShowBlockConfirm(true); }}
                                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-gray-300 hover:bg-white/5 transition">
                                    <ShieldBan className="w-4 h-4" />
                                    Block user
                                </button>
                            )}
                            <button onClick={() => { setShowDeleteConfirm(true); }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                Delete conversation
                            </button>
                        </div>
                    )}
                </div>
            </div>
            {/* Scrollable message list area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-1.5 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10">
                {isBlockedByOther ? (
                    // The other user blocked us — show a restriction message
                    <div className="flex flex-col items-center justify-center h-full text-center space-y-3 px-8">
                        <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                            <ShieldBan className="w-7 h-7 text-gray-500" />
                        </div>
                        <p className="text-gray-400 text-sm font-medium">This person isn't available right now</p>
                        <p className="text-gray-600 text-xs">You cannot message this user.</p>
                    </div>
                ) : isBlockedByMe ? (
                    // We blocked this user — show unblock option
                    <div className="flex flex-col items-center justify-center h-full text-center space-y-3 px-8">
                        <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                            <ShieldOff className="w-7 h-7 text-gray-500" />
                        </div>
                        <p className="text-gray-400 text-sm font-medium">You blocked {selectedUser.first_name}</p>
                        <p className="text-gray-600 text-xs">Messages from this user are hidden.</p>
                        <button onClick={handleUnblock}
                            className="mt-2 px-4 py-2 text-sm text-white bg-indigo-500 hover:bg-indigo-400 rounded-xl transition font-medium">
                            Unblock
                        </button>
                    </div>
                ) : messages.length === 0 ? (
                    // No messages yet — empty state prompt
                    <div className="flex flex-col items-center justify-center h-full text-center space-y-3">
                        <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                            <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                        </div>
                        <p className="text-gray-400 text-sm font-medium">No chat history with {selectedUser.first_name}</p>
                        <p className="text-gray-600 text-xs">Send a message to start the conversation</p>
                    </div>
                ) : (
                    // Render message bubbles and typing indicator
                    <>
                        {messages.map((msg, i) => (
                            <ChatBubble key={msg.id || i} message={msg} isOwn={msg.sender_id === currentUser.id} />
                        ))}
                        {isTyping && (
                            // Animated typing indicator with bouncing dots
                            <div className="flex items-center gap-2 text-gray-400 text-sm pl-2">
                                <div className="flex items-center gap-1">
                                    <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                    <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                    <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                </div>
                                <span className="text-gray-500 italic text-xs">{selectedUser.first_name} is typing...</span>
                            </div>
                        )}
                    </>
                )}
                {/* Invisible anchor element for auto-scrolling */}
                <div ref={bottomRef} />
            </div>
            {/* Message input or blocked placeholder at the bottom */}
            {isBlockedByMe || isBlockedByOther ? (
                <div className="px-4 py-3 border-t border-white/5 bg-gray-900/50">
                    <div className="text-center">
                        <p className="text-gray-500 text-xs">
                            {isBlockedByMe ? 'You have blocked this user.' : 'This person is not available.'}
                        </p>
                    </div>
                </div>
            ) : (
                <MessageInput onSend={onSend} onTyping={onTyping} />
            )}

            {/* Confirmation modals for delete, block, and unblock actions */}
            <ConfirmModal
                open={showDeleteConfirm}
                onClose={() => setShowDeleteConfirm(false)}
                onConfirm={handleDelete}
                title="Delete conversation"
                message={`Are you sure you want to delete the conversation with ${selectedUser.first_name} ${selectedUser.last_name}?`}
                confirmText="Delete"
            />

            <ConfirmModal
                open={showBlockConfirm}
                onClose={() => setShowBlockConfirm(false)}
                onConfirm={handleBlock}
                title="Block user"
                message={`Are you sure you want to block ${selectedUser.first_name} ${selectedUser.last_name}? They will not be able to message you and will disappear from your sidebar.`}
                confirmText="Block"
            />

            <ConfirmModal
                open={showUnblockConfirm}
                onClose={() => setShowUnblockConfirm(false)}
                onConfirm={handleUnblock}
                title="Unblock user"
                message={`Are you sure you want to unblock ${selectedUser.first_name} ${selectedUser.last_name}? You will be able to chat again.`}
                confirmText="Unblock"
            />
        </div>
    );
}
