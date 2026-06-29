/* Chat bubble component — renders a single message with avatar, sender name, image, text, and timestamp */
export default function ChatBubble({ message, isOwn, showSender }) {
    // Format the message timestamp into a readable 12-hour time string
    const time = new Date(message.created_at || Date.now());
    let hours = time.getHours();
    const amPm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    const mins = time.getMinutes().toString().padStart(2, '0');

    /* Small avatar shown next to the bubble — profile image or fallback initial */
    function Avatar({ user }) {
        if (user?.profile) {
            return (
                <img src={user.profile} alt={user.first_name}
                    className="w-7 h-7 rounded-lg object-cover shrink-0" />
            );
        }
        return (
            <div className="w-7 h-7 rounded-lg bg-gray-800 flex items-center justify-center text-white font-bold text-xs shrink-0">
                {user?.first_name?.[0]?.toUpperCase() || '?'}
            </div>
        );
    }

    return (
        // Message row — aligned right for own messages, left for others
        <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} items-end gap-2`}>
            {/* Other user's avatar shown on the left side */}
            {!isOwn && <Avatar user={message.sender} />}
            {/* Message content container */}
            <div className={`max-w-[70%] group ${isOwn ? 'items-end' : 'items-start'}`}>
                {/* Sender name label (only for group messages from other users) */}
                {showSender && !isOwn && (
                    <p className="text-[11px] text-indigo-400 font-medium px-1 mb-0.5 truncate max-w-[200px]">{message.sender?.first_name} {message.sender?.last_name}</p>
                )}
                {/* Message bubble with gradient (own) or solid (other) background */}
                <div
                    className={`relative overflow-hidden ${
                        isOwn
                            ? 'bg-gradient-to-r from-indigo-500 to-indigo-600 text-white rounded-2xl rounded-br-md shadow-lg shadow-indigo-500/20'
                            : 'bg-gray-800/80 text-gray-100 rounded-2xl rounded-bl-md border border-white/5'
                    }`}
                >
                    {/* Shared image (if any) displayed above the text */}
                    {(message.image_url || message.image) && (
                        <img src={message.image_url || message.image} alt="shared image"
                            className="w-full max-h-60 object-cover" />
                    )}
                    {/* Message text content */}
                    {message.message && (
                        <p className={`px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${message.image ? 'border-t border-white/10' : ''}`}>
                            {message.message}
                        </p>
                    )}
                </div>
                {/* Timestamp below the bubble */}
                <p className={`text-[10px] mt-1 px-1 text-gray-600 ${isOwn ? 'text-right' : 'text-left'}`}>
                    {hours}:{mins} {amPm}
                </p>
            </div>
            {/* Own avatar shown on the right side for own messages */}
            {isOwn && (
                message.sender?.profile ? (
                    <img src={message.sender.profile} alt={message.sender.first_name}
                        className="w-7 h-7 rounded-lg object-cover shrink-0" />
                ) : (
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-lg shadow-indigo-500/10">
                        {message.sender?.first_name?.[0]?.toUpperCase() || '?'}
                    </div>
                )
            )}
        </div>
    );
}