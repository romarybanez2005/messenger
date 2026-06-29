import { create } from 'zustand';

const useChatStore = create((set, get) => ({
    // The currently selected user for 1-on-1 chat
    selectedUser: null,
    // The currently selected group chat
    selectedGroup: null,
    // Messages for the currently active conversation
    messages: [],
    // Cached messages keyed by user ID for fast switching between conversations
    messagesCache: {},
    // Cached messages keyed by group ID for fast switching between group chats
    groupMessagesCache: {},
    // Map of user IDs to boolean indicating whether they are currently typing
    typingUsers: {},
    // Map of user IDs to their unread message count
    unreadCounts: {},
    // Map of group IDs to their unread message count
    groupUnreadCounts: {},
    // Map of user IDs to boolean indicating whether they are currently online
    onlineUsers: {},

    // Select a user for 1-on-1 chat; deselects any group and loads cached messages for that user
    setSelectedUser: (user) =>
        set((state) => ({
            selectedUser: user,
            selectedGroup: null,
            messages: user ? state.messagesCache[user.id] || [] : [],
        })),

    // Select a group chat; deselects any user and resets the messages array
    setSelectedGroup: (group) =>
        set((state) => ({
            selectedGroup: group,
            selectedUser: null,
            messages: [],
        })),

    // Set messages for a given user and cache them for future re-selection
    setMessages: (messages, forUserId) =>
        set((state) => {
            const id = forUserId || state.selectedUser?.id;
            if (!id) return { messages };
            return {
                messages,
                messagesCache: { ...state.messagesCache, [id]: messages },
            };
        }),

    // Cache messages for a specific group (used when switching between groups)
    setGroupMessages: (messages, groupId) =>
        set((state) => ({
            groupMessagesCache: { ...state.groupMessagesCache, [groupId]: messages },
        })),

    // Append a new message to the cached group messages, preventing duplicates
    addGroupMessage: (message) =>
        set((state) => {
            const gid = message.group_id;
            if (!gid) return {};
            const cached = state.groupMessagesCache[gid] || [];
            if (cached.some(m => m.id === message.id)) return {};
            return {
                groupMessagesCache: {
                    ...state.groupMessagesCache,
                    [gid]: [...cached, message],
                },
            };
        }),

    // Replace a temporary group message (created optimistically) with the real server response
    replaceTempGroupMessage: (tempId, realMessage) =>
        set((state) => {
            const gid = realMessage.group_id;
            if (!gid) return {};
            const cached = state.groupMessagesCache[gid] || [];
            const hasReal = cached.some(m => m.id === realMessage.id);
            let updated;
            if (hasReal) {
                updated = cached.filter(m => m.id !== tempId);
            } else {
                updated = cached.map(m => m.id === tempId ? realMessage : m);
            }
            return {
                groupMessagesCache: { ...state.groupMessagesCache, [gid]: updated },
            };
        }),

    // Append a new 1-on-1 message to the current messages list and cache it, avoiding duplicates
    addMessage: (message) =>
        set((state) => {
            if (state.messages.some(m => m.id === message.id)) return state;
            const id = state.selectedUser?.id;
            if (!id) return { messages: [...state.messages, message] };
            const updated = [...state.messages, message];
            return {
                messages: updated,
                messagesCache: { ...state.messagesCache, [id]: updated },
            };
        }),
    // Replace a temporary 1-on-1 message (sent optimistically) with the real server response
    replaceTempMessage: (tempId, realMessage) =>
        set((state) => {
            const hasReal = state.messages.some(m => m.id === realMessage.id);
            let updated;
            if (hasReal) {
                updated = state.messages.filter(m => m.id !== tempId);
            } else {
                updated = state.messages.map(m => m.id === tempId ? realMessage : m);
            }
            const id = state.selectedUser?.id;
            if (!id) return { messages: updated };
            return {
                messages: updated,
                messagesCache: { ...state.messagesCache, [id]: updated },
            };
        }),

    // Set the typing indicator for a specific user (true = typing, false = stopped)
    setTyping: (userId, isTyping) =>
        set((state) => ({
            typingUsers: { ...state.typingUsers, [userId]: isTyping },
        })),

    // Initialize unread counts from server data (both user and group unread counts)
    setUnreadCounts: (data) =>
        set({
            unreadCounts: data.users || {},
            groupUnreadCounts: data.groups || {},
        }),

    // Increment the unread count for a specific user (when a new message arrives)
    incrementUnread: (userId) =>
        set((state) => ({
            unreadCounts: {
                ...state.unreadCounts,
                [userId]: (state.unreadCounts[userId] || 0) + 1,
            },
        })),

    // Increment the unread count for a specific group (when a new group message arrives)
    incrementGroupUnread: (groupId) =>
        set((state) => ({
            groupUnreadCounts: {
                ...state.groupUnreadCounts,
                [groupId]: (state.groupUnreadCounts[groupId] || 0) + 1,
            },
        })),

    // Remove the unread count entry for a user (when their chat is opened)
    clearUnreadForUser: (userId) =>
        set((state) => {
            const { [userId]: _, ...rest } = state.unreadCounts;
            return { unreadCounts: rest };
        }),

    // Remove the unread count entry for a group (when the group chat is opened)
    clearUnreadForGroup: (groupId) =>
        set((state) => {
            const { [groupId]: _, ...rest } = state.groupUnreadCounts;
            return { groupUnreadCounts: rest };
        }),

    // Set the full map of online users (used when presence channel initializes)
    setOnlineUsers: (users) => set({ onlineUsers: users }),

    // Mark a user as online (when they join the presence channel)
    addOnlineUser: (userId) =>
        set((state) => ({ onlineUsers: { ...state.onlineUsers, [userId]: true } })),

    // Mark a user as offline (when they leave the presence channel)
    removeOnlineUser: (userId) =>
        set((state) => {
            const { [userId]: _, ...rest } = state.onlineUsers;
            return { onlineUsers: rest };
        }),
}));

export default useChatStore;
