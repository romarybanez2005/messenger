/* Renders a single user avatar — profile image or fallback gradient initial */
function UserAvatar({ user, className }) {
    if (user?.profile) {
        return (
            <img src={user.profile} alt={user.first_name}
                className={`${className} rounded-full object-cover border-2 border-gray-900`} />
        );
    }

    return (
        <div className={`${className} rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-[10px] border-2 border-gray-900`}>
            {user?.first_name?.[0]?.toUpperCase()}
        </div>
    );
}

/* Composite group avatar — shows up to 3 user avatars in an overlapping layout */
export default function GroupAvatar({ users = [], size = 'md' }) {
    // Sizing classes based on the requested size (sm or md)
    const dim = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
    const mini = size === 'sm' ? 'w-5 h-5' : 'w-6 h-6';
    const top = size === 'sm' ? 'w-6 h-6' : 'w-7 h-7';

    // Only the first 3 users are shown in the composite avatar
    const topThree = users.slice(0, 3);

    // No users — show a generic group icon placeholder
    if (topThree.length === 0) {
        return (
            <div className={`${dim} rounded-xl bg-gradient-to-br from-indigo-500/40 to-purple-600/40 flex items-center justify-center shrink-0`}>
                <svg className="w-5 h-5 text-indigo-300/60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </div>
        );
    }

    // Single user — display their full-sized avatar
    if (topThree.length === 1) {
        return <UserAvatar user={topThree[0]} className={`${dim} rounded-xl`} />;
    }

    // Two users — show both as smaller overlapping avatars
    if (topThree.length === 2) {
        return (
            <div className={`${dim} relative shrink-0`}>
                <UserAvatar user={topThree[0]} className={`absolute top-0 left-0 ${mini}`} />
                <UserAvatar user={topThree[1]} className={`absolute bottom-0 right-0 ${mini}`} />
            </div>
        );
    }

    // Three users — one at top center, two at bottom left and right
    return (
        <div className={`${dim} relative shrink-0`}>
            <UserAvatar user={topThree[0]} className={`absolute top-0 left-1/2 -translate-x-1/2 ${top}`} />
            <UserAvatar user={topThree[1]} className={`absolute bottom-0 left-0 ${mini}`} />
            <UserAvatar user={topThree[2]} className={`absolute bottom-0 right-0 ${mini}`} />
        </div>
    );
}
