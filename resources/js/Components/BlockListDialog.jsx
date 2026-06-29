import { useState, useEffect } from 'react';
import { X, ShieldBan, ShieldOff } from 'lucide-react';

/* Renders a user avatar for the blocked users list */
function Avatar({ user }) {
    if (user?.profile) {
        return <img src={user.profile} alt={user.first_name} className="w-9 h-9 rounded-xl object-cover shrink-0" />;
    }
    return (
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
            {user?.first_name?.[0]?.toUpperCase()}
        </div>
    );
}

/* Block list dialog — shows all users the current user has blocked, with unblock action */
export default function BlockListDialog({ open, onClose, currentUser, onUnblock }) {
    // List of blocked users fetched from the server
    const [blockedUsers, setBlockedUsers] = useState([]);
    // Loading state while fetching the blocked users list
    const [loading, setLoading] = useState(false);

    // Fetch the blocked users list whenever the dialog opens
    useEffect(() => {
        if (!open) return;
        setLoading(true);
        fetch('/blocked-users')
            .then(r => r.json())
            .then(data => {
                setBlockedUsers(data);
                setLoading(false);
            });
    }, [open]);

    // Sends a POST request to unblock a user and removes them from the local list
    async function handleUnblock(user) {
        try {
            const res = await fetch('/unblock', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content,
                },
                body: JSON.stringify({ user_id: user.id }),
            });
            if (!res.ok) throw new Error('Failed to unblock');
            setBlockedUsers(prev => prev.filter(u => u.id !== user.id));
            onUnblock?.(user.id);
        } catch (e) {
            console.error(e);
        }
    }

    // Don't render anything when the dialog is closed
    if (!open) return null;

    return (
        // Overlay backdrop with centered modal card
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-gray-900 border border-white/10 rounded-2xl w-full max-w-sm mx-4 shadow-2xl">
                {/* Dialog header with icon, title, and close button */}
                <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-white/5">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-red-500/10 flex items-center justify-center">
                            <ShieldBan className="w-5 h-5 text-red-400" />
                        </div>
                        <p className="text-white font-semibold text-sm">Blocked users</p>
                    </div>
                    <button onClick={onClose} className="p-1 text-gray-500 hover:text-white hover:bg-white/5 rounded-lg transition">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                {/* Scrollable list of blocked users — each with avatar, name, username, and unblock button */}
                <div className="p-3 space-y-1 max-h-80 overflow-y-auto scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10">
                    {loading ? (
                        <p className="text-gray-500 text-sm text-center py-8">Loading...</p>
                    ) : blockedUsers.length === 0 ? (
                        <p className="text-gray-500 text-sm text-center py-8">No blocked users</p>
                    ) : (
                        blockedUsers.map(u => (
                            <div key={u.id} className="flex items-center gap-3 px-2 py-2">
                                <Avatar user={u} />
                                <div className="min-w-0 flex-1">
                                    <p className="text-white text-sm font-medium truncate">{u.first_name} {u.last_name}</p>
                                    <p className="text-gray-500 text-xs truncate">@{u.username}</p>
                                </div>
                                <button onClick={() => handleUnblock(u)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-indigo-400 hover:text-white bg-indigo-500/10 hover:bg-indigo-500/20 rounded-xl transition font-medium shrink-0">
                                    <ShieldOff className="w-3.5 h-3.5" />
                                    Unblock
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
