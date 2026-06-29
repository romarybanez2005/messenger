import { useState, useEffect, useRef } from 'react';
import { Users, X, Search, AlertTriangle } from 'lucide-react';

/* Renders a user avatar — profile image or fallback gradient initial */
function Avatar({ user, size = 'md' }) {
    const sizes = { sm: 'w-8 h-8', md: 'w-10 h-10', lg: 'w-12 h-12' };
    const classSize = sizes[size] || sizes.md;
    const textSize = size === 'lg' ? 'text-lg' : 'text-sm';

    if (user?.profile) {
        return (
            <img src={user.profile} alt={user.first_name}
                className={`${classSize} rounded-xl object-cover shrink-0`} />
        );
    }

    return (
        <div className={`${classSize} rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold ${textSize} shrink-0`}>
            {user?.first_name?.[0]?.toUpperCase()}
        </div>
    );
}

/* Create Group Chat dialog — lets user name a group and select members before creating */
export default function GroupChatDialog({ open, onClose, currentUser, onGroupCreated }) {
    // Custom group name (auto-generated from selected member names if left blank)
    const [groupName, setGroupName] = useState('');
    // Search query for filtering the user list
    const [search, setSearch] = useState('');
    // Array of user objects selected as group members
    const [selected, setSelected] = useState([]);
    // Full list of available users (excluding current user)
    const [users, setUsers] = useState([]);
    // Loading state while fetching users
    const [loading, setLoading] = useState(false);
    // Submitting state while creating the group
    const [submitting, setSubmitting] = useState(false);
    // Whether to show the discard confirmation overlay
    const [showDiscard, setShowDiscard] = useState(false);
    // Ref for auto-focusing the search input
    const searchRef = useRef(null);

    // If there are unsaved selections/name, prompt discard confirmation before closing
    function handleClose() {
        if (selected.length > 0 || groupName.trim()) {
            setShowDiscard(true);
        } else {
            onClose();
        }
    }

    // Discard changes and close the dialog
    function handleDiscard() {
        setShowDiscard(false);
        onClose();
    }

    // Creates a new group via POST request (requires at least 2 selected members)
    async function handleCreate() {
        if (selected.length < 2) return;
        setSubmitting(true);
        try {
            const name = groupName.trim() || selected.map(u => u.first_name).join(', ');
            const res = await fetch('/groups', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
                },
                body: JSON.stringify({
                    name,
                    user_ids: selected.map(u => u.id),
                }),
            });
            if (!res.ok) throw new Error('Failed to create group');
            onClose();
            onGroupCreated?.();
        } catch (e) {
            console.error(e);
        } finally {
            setSubmitting(false);
        }
    }

    // Fetch available users when opening; reset state when closing
    useEffect(() => {
        if (!open) {
            setGroupName('');
            setSearch('');
            setSelected([]);
            return;
        }
        setLoading(true);
        fetch('/users')
            .then(r => r.json())
            .then(data => {
                setUsers(data.filter(u => u.id !== currentUser?.id));
                setLoading(false);
            });
        setTimeout(() => searchRef.current?.focus(), 100);
    }, [open]);

    // Toggle a user's selection for the group
    function toggleUser(u) {
        setSelected(prev =>
            prev.some(s => s.id === u.id)
                ? prev.filter(s => s.id !== u.id)
                : [...prev, u]
        );
    }

    // Remove a user from the selected list
    function removeUser(u) {
        setSelected(prev => prev.filter(s => s.id !== u.id));
    }

    // Filter users by search query, excluding already-selected ones
    const filtered = users.filter(u =>
        `${u.first_name} ${u.middle_name || ''} ${u.last_name} ${u.username}`
            .toLowerCase().includes(search.toLowerCase()) &&
        !selected.some(s => s.id === u.id)
    );

    if (!open) return null;

    return (
        // Overlay backdrop with centered modal card
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-gray-900 border border-white/10 rounded-2xl w-full max-w-lg mx-4 shadow-2xl flex flex-col max-h-[80vh] relative">
                {/* Dialog header — icon, title, subtitle, and close button */}
                <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-white/5">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center">
                            <Users className="w-5 h-5 text-indigo-400" />
                        </div>
                        <div>
                            <p className="text-white font-semibold text-sm">Create Group Chat</p>
                            <p className="text-gray-500 text-xs mt-0.5">Add members to start chatting</p>
                        </div>
                    </div>
                    <button onClick={handleClose} className="p-1.5 text-gray-500 hover:text-white hover:bg-white/5 rounded-lg transition">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Group name input and selected member chips */}
                <div className="px-6 py-3 space-y-3">
                    <input type="text" value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="Group name..."
                        className="w-full px-4 py-2.5 bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 transition text-sm" />

                    {selected.length > 0 && (
                        // Selected member chips with remove button
                        <div className="flex flex-wrap gap-3">
                            {selected.map(u => (
                                <div key={u.id} className="relative flex flex-col items-center gap-1 bg-indigo-500/15 border border-indigo-500/30 rounded-xl px-3 py-2 min-w-[72px]">
                                    <button onClick={() => removeUser(u)} className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-600 rounded-full flex items-center justify-center hover:bg-red-500 transition">
                                        <X className="w-3 h-3 text-white" />
                                    </button>
                                    <Avatar user={u} size="sm" />
                                    <span className="text-white text-[11px] font-medium text-center leading-tight max-w-[56px] truncate">{u.first_name}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="border-t border-white/5" />

                {/* Search input for filtering available users */}
                <div className="px-6 py-3">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                        <input ref={searchRef} type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search users..."
                            className="w-full pl-9 pr-3 h-9 bg-white/5 border border-white/10 text-white text-sm placeholder-gray-500 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 transition" />
                    </div>
                </div>

                {/* Scrollable list of available users with avatar, name, and username */}
                <div className="overflow-y-auto px-6 pb-4 flex-1 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10">
                    {loading ? (
                        <p className="text-gray-500 text-sm text-center py-8">Loading users...</p>
                    ) : filtered.length === 0 ? (
                        <p className="text-gray-500 text-sm text-center py-8">No users found</p>
                    ) : (
                        <div className="space-y-0.5">
                            {filtered.map(u => (
                                <button key={u.id} onClick={() => toggleUser(u)}
                                    className="w-full flex items-center gap-3 px-3 py-2.5 text-left rounded-xl hover:bg-white/5 transition">
                                    <Avatar user={u} size="sm" />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-white text-sm font-medium truncate">{u.first_name} {u.last_name}</p>
                                        <p className="text-gray-500 text-xs truncate">@{u.username}</p>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Footer with Cancel / Create Group buttons — shown only when members are selected */}
                {selected.length > 0 && (
                    <div className="px-6 py-3 border-t border-white/5 flex justify-end gap-2">
                        <button onClick={handleClose}
                            className="px-4 py-2 text-sm text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition">
                            Cancel
                        </button>
                        <button onClick={handleCreate}
                            className="px-4 py-2 text-sm text-white bg-indigo-500 hover:bg-indigo-400 rounded-xl transition font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                            disabled={submitting || selected.length < 2}>
                            {submitting ? 'Creating...' : 'Create Group'}
                        </button>
                    </div>
                )}

                {/* Discard confirmation overlay */}
                {showDiscard && (
                    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm rounded-2xl">
                        <div className="bg-gray-800 border border-white/10 rounded-2xl p-5 w-full max-w-xs mx-4 shadow-2xl space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-yellow-500/10 flex items-center justify-center shrink-0">
                                    <AlertTriangle className="w-5 h-5 text-yellow-400" />
                                </div>
                                <p className="text-white font-semibold text-sm">Discard group?</p>
                            </div>
                            <p className="text-gray-400 text-sm">You have unsaved changes. Are you sure you want to discard?</p>
                            <div className="flex gap-2 justify-end">
                                <button onClick={() => setShowDiscard(false)}
                                    className="px-4 py-2 text-sm text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition">
                                    Keep editing
                                </button>
                                <button onClick={handleDiscard}
                                    className="px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-500 rounded-xl transition font-medium">
                                    Discard
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
