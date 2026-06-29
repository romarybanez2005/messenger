import { useState, useRef, useEffect } from "react";
import { router } from "@inertiajs/react";
import { Users, MessageSquare } from "lucide-react";
import GroupAvatar from "./GroupAvatar";

/* Renders a user avatar — shows profile image if available, otherwise a gradient circle with the user's first initial */
function Avatar({ user, size = "md" }) {
    const sizes = { sm: "w-10 h-10", md: "w-11 h-11", lg: "w-14 h-14" };
    const classSize = sizes[size] || sizes.md;
    const textSize = size === "lg" ? "text-lg" : "text-sm";

    if (user?.profile) {
        return (
            <img
                src={user.profile}
                alt={user.first_name}
                className={`${classSize} rounded-xl object-cover shrink-0`}
            />
        );
    }

    return (
        <div
            className={`${classSize} rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold ${textSize} shrink-0 shadow-lg shadow-indigo-500/20`}
        >
            {user?.first_name?.[0]?.toUpperCase()}
        </div>
    );
}

export default function Sidebar({
    users,
    groups = [],
    selectedUser,
    selectedGroup,
    onSelect,
    onSelectGroup,
    currentUser,
    unreadCounts,
    groupUnreadCounts = {},
    onlineUsers = {},
    onOpenGroupDialog,
    onLogoutClick,
    onBlocklistClick,
}) {
    // Search query for filtering the user list
    const [search, setSearch] = useState("");
    // Whether the profile dropdown menu (blocklist/logout) is visible
    const [showProfileMenu, setShowProfileMenu] = useState(false);
    // Ref to the profile menu container for click-outside detection
    const profileMenuRef = useRef(null);

    // Closes the profile menu when clicking outside of it
    useEffect(() => {
        function handleClick(e) {
            if (
                profileMenuRef.current &&
                !profileMenuRef.current.contains(e.target)
            ) {
                setShowProfileMenu(false);
            }
        }
        document.addEventListener("mousedown", handleClick);
        return () => document.removeEventListener("mousedown", handleClick);
    }, []);

    // Filters users by search query and sorts so online users appear first
    const filtered = users
        .filter((u) =>
            `${u.first_name} ${u.middle_name || ""} ${u.last_name} ${u.username}`
                .toLowerCase()
                .includes(search.toLowerCase()),
        )
        .sort((a, b) => (onlineUsers[b.id] ? 1 : 0) - (onlineUsers[a.id] ? 1 : 0));

    return (
        // Main sidebar container — dark panel with user profile, search, groups, and user list
        <div className="w-80 bg-gray-900/90 border-r border-white/5 flex flex-col overflow-y-auto backdrop-blur-sm">
            {/* Current user profile section — avatar, name, username, and dropdown menu */}
            <div className="p-4">
                <div className="flex items-center gap-3">
                    {/* Current user avatar with online indicator dot */}
                    <div className="relative shrink-0">
                        <Avatar user={currentUser} />
                        {/*
                          Online status dot — green if online, gray if offline
                          Positioned at bottom-right of the avatar
                        */}
                        <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 border-2 border-gray-900 rounded-full ${onlineUsers[currentUser?.id] ? 'bg-emerald-500' : 'bg-gray-500'}`} />
                    </div>
                    {/* Current user name and username */}
                    <div className="min-w-0 flex-1">
                        <p className="text-white font-semibold truncate">
                            {currentUser?.first_name} {currentUser?.last_name}
                        </p>
                        <p className="text-gray-500 text-xs truncate">
                            @{currentUser?.username}
                        </p>
                    </div>
                    {/* Dropdown toggle and menu for blocklist / logout */}
                    <div className="relative" ref={profileMenuRef}>
                        <button
                            onClick={() => setShowProfileMenu(!showProfileMenu)}
                            className="p-1.5 text-gray-500 hover:text-white hover:bg-white/5 rounded-lg transition"
                        >
                            <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M19 9l-7 7-7-7"
                                />
                            </svg>
                        </button>
                        {showProfileMenu && (
                            // Dropdown menu with Blocklist and Logout options
                            <div className="absolute right-0 top-full mt-1 w-44 bg-gray-800 border border-white/10 rounded-xl shadow-2xl overflow-hidden z-50">
                                <button
                                    onClick={() => {
                                        setShowProfileMenu(false);
                                        onBlocklistClick?.();
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-gray-300 hover:bg-white/5 transition"
                                >
                                    <svg
                                        className="w-4 h-4"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                                        />
                                    </svg>
                                    Blocklist
                                </button>
                                <div className="border-t border-white/5" />
                                <button
                                    onClick={onLogoutClick}
                                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition"
                                >
                                    <svg
                                        className="w-4 h-4"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                                        />
                                    </svg>
                                    Logout
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            {/* Search bar for filtering users and button to open group creation dialog */}
            <div className="px-4 pb-3.5 flex items-center gap-2 border-b border-white/5">
                <div className="relative flex-1">
                    <svg
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                        />
                    </svg>
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search users..."
                        className="w-full pl-9 pr-3 h-9 bg-white/5 border border-white/10 text-white text-sm placeholder-gray-500 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 transition"
                    />
                </div>
                <button
                    onClick={onOpenGroupDialog}
                    className="p-2 text-gray-500 hover:text-white bg-white/5 border border-white/10 hover:bg-white/10 rounded-xl transition shrink-0"
                >
                    <Users className="w-4 h-4" />
                </button>
            </div>
            {/* Groups section — rendered only when the user belongs to at least one group */}
            {groups.length > 0 && (
                <div className="px-2">
                    <div className="px-2 pt-3 pb-1.5">
                        <p className="text-gray-500 text-[10px] font-semibold uppercase tracking-wider">
                            Groups
                        </p>
                    </div>
                    {groups.map((g) => (
                        <button
                            key={`group-${g.id}`}
                            onClick={() => onSelectGroup(g)}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 text-left rounded-xl transition-all duration-200 ${
                                selectedGroup?.id === g.id
                                    ? "bg-indigo-500/15 ring-1 ring-indigo-500/30"
                                    : "hover:bg-white/5"
                            }`}
                        >
                            {/* Group composite avatar */}
                            <GroupAvatar users={g.users} size="sm" />
                            {/* Group name and member count */}
                            <div className="min-w-0 flex-1">
                                <p className="text-white font-medium text-sm truncate">
                                    {g.name}
                                </p>
                                <p className="text-gray-500 text-xs truncate">
                                    {g.users.length} members
                                </p>
                            </div>
                            {/* Unread count badge for this group */}
                            {groupUnreadCounts[g.id] > 0 && (
                                <div className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-indigo-500 flex items-center justify-center">
                                    <span className="text-[10px] font-bold text-white leading-none">
                                        {groupUnreadCounts[g.id] >= 9
                                            ? "9+"
                                            : groupUnreadCounts[g.id]}
                                    </span>
                                </div>
                            )}
                        </button>
                    ))}
                    <div className="border-t border-white/5 my-1 mx-2" />
                </div>
            )}
            {/* Online count header — shows how many users are currently online */}
            <div className="px-4 pt-1 pb-2 flex items-center gap-2">
                <svg
                    className="w-3.5 h-3.5 text-gray-500"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                </svg>
                <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">
                    Online — {users.filter(u => onlineUsers[u.id]).length}
                </span>
            </div>
            {/* Filtered user list — each entry shows avatar, name, online dot, and unread count */}
            <div className="flex-1 space-y-0.5 px-2 pb-2">
                {filtered.map((u) => (
                    <button
                        key={u.id}
                        onClick={() => onSelect(u)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 text-left rounded-xl transition-all duration-200 ${
                            selectedUser?.id === u.id
                                ? "bg-indigo-500/15 ring-1 ring-indigo-500/30"
                                : "hover:bg-white/5"
                        }`}
                    >
                        {/* User avatar with online status dot */}
                        <div className="relative shrink-0">
                            <Avatar user={u} size="sm" />
                            <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 border-2 border-gray-900 rounded-full ${onlineUsers[u.id] ? 'bg-emerald-500' : 'bg-gray-500'}`} />
                        </div>
                        {/* User name and username */}
                        <div className="min-w-0 flex-1">
                            <p className="text-white font-medium text-sm truncate">
                                {u.first_name} {u.last_name}
                            </p>
                            <p className="text-gray-500 text-xs truncate">
                                @{u.username}
                            </p>
                        </div>
                        {/* Unread message count badge for this user */}
                        {unreadCounts?.[u.id] > 0 && (
                            <div className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-indigo-500 flex items-center justify-center">
                                <span className="text-[10px] font-bold text-white leading-none">
                                    {unreadCounts[u.id] >= 9
                                        ? "9+"
                                        : unreadCounts[u.id]}
                                </span>
                            </div>
                        )}
                    </button>
                ))}
            </div>
        </div>
    );
}
