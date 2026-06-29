import { useState, useRef, useEffect } from 'react';
import { Smile, Hand, Heart, Sparkles, Cat, UtensilsCrossed, Trophy } from 'lucide-react';

const EMOJI_CATEGORIES = [
    {
        name: 'Smileys',
        items: ['😀','😃','😄','😁','😅','😂','🤣','😊','😇','🙂','😉','😌','😍','🥰','😘','😗','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🤫','🤔','🤐','😐','😑','😶','😏','😒','🙄','😬','🤥','😌','😔','😪','🤤','😴','😷','🤒','🤕','🤢','🤮','🥴','😵','🤯','🤠','🥳','😎','🤓','🧐','😕','😟','🙁','😮','😯','😲','😳','🥺','😢','😭','😤','😠','😡','🤬','😈','👿','💀','☠️','💩','🤡','👹','👺','👻','👽','👾','🤖','🎃'],
    },
    {
        name: 'Gestures',
        items: ['👍','👎','👊','✊','🤛','🤜','👏','🙌','👐','🤲','🤝','🙏','✌️','🤞','🤟','🤘'],
    },
    {
        name: 'Hearts',
        items: ['💖','💗','💙','💚','💛','🧡','💜','🖤','🤍','🤎','💕','💞','💓','💘','💝','❤️'],
    },
    {
        name: 'Nature',
        items: ['🔥','⭐','✨','💫','🌟','⚡','☀️','🌙','🌈','🌊','💧','❄️','🎉','🎊','🎈'],
    },
    {
        name: 'Animals',
        items: ['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🐔'],
    },
    {
        name: 'Food',
        items: ['🍕','🍔','🌭','🥪','🥙','🍟','🥓','🥩','🍗','🍖','🌮','🌯','🥗','🥘','🍝','🍜','🍰','🎂','🍦','🍩','🍪','🍫','🍬','🍭','🍮','☕','🍵','🥤','🧃','🍺','🍻','🥂'],
    },
    {
        name: 'Sports',
        items: ['⚽','🏀','🏈','⚾','🎾','🏐','🏉','🎱','🏓','🏸','🏒','🏑','🥊','🥋','⛳','🎣'],
    },
];

/* Message input component — handles text input, image upload, emoji picker, and typing indicators */
export default function MessageInput({ onSend, onTyping }) {
    // Current text content of the message input
    const [text, setText] = useState('');
    // Selected image file (if any)
    const [imageFile, setImageFile] = useState(null);
    // Blob URL preview of the selected image
    const [preview, setPreview] = useState(null);
    // Whether the emoji picker is visible
    const [showEmoji, setShowEmoji] = useState(false);
    // Ref for the typing debounce timeout
    const typingTimeout = useRef(null);
    // Ref for the text input element
    const inputRef = useRef(null);
    // Ref for the hidden file input
    const fileRef = useRef(null);
    // Ref for the emoji picker container (for click-outside detection)
    const emojiRef = useRef(null);
    // Ref for the emoji picker scrollable content
    const emojiScrollRef = useRef(null);
    // Refs for each emoji category header (used for scroll-to-category)
    const categoryRefs = useRef({});

    // Closes the emoji picker when clicking outside of it
    useEffect(() => {
        function handleClick(e) {
            if (emojiRef.current && !emojiRef.current.contains(e.target)) {
                setShowEmoji(false);
            }
        }
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    // Scrolls the emoji picker to a specific category by name
    function scrollToCategory(name) {
        const el = categoryRefs.current[name];
        if (el && emojiScrollRef.current) {
            emojiScrollRef.current.scrollTo({ top: el.offsetTop - emojiScrollRef.current.offsetTop - 8, behavior: 'smooth' });
        }
    }

    // Updates text state and fires typing indicator with a 1.5s debounce
    function handleChange(e) {
        setText(e.target.value);
        onTyping(true);
        clearTimeout(typingTimeout.current);
        typingTimeout.current = setTimeout(() => onTyping(false), 1500);
    }

    // Handles image file selection — stores the file and creates a blob preview URL
    function handleFile(e) {
        const file = e.target.files[0];
        if (!file) return;
        setImageFile(file);
        setPreview(URL.createObjectURL(file));
    }

    // Removes the selected image and revokes its preview URL
    function removeImage() {
        setImageFile(null);
        setPreview(null);
        if (fileRef.current) fileRef.current.value = '';
    }

    // Inserts an emoji at the cursor position in the text input
    function insertEmoji(emoji) {
        const el = inputRef.current;
        if (!el) return;
        const start = el.selectionStart ?? text.length;
        const end = el.selectionEnd ?? text.length;
        const next = text.slice(0, start) + emoji + text.slice(end);
        setText(next);
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start + emoji.length, start + emoji.length);
        });
        onTyping(true);
        clearTimeout(typingTimeout.current);
        typingTimeout.current = setTimeout(() => onTyping(false), 1500);
    }

    // Submits the message — calls onSend, then resets input and clears typing state
    function handleSubmit(e) {
        e.preventDefault();
        if (!text.trim() && !imageFile) return;
        onSend(text, imageFile);
        setText('');
        removeImage();
        onTyping(false);
        clearTimeout(typingTimeout.current);
        inputRef.current?.focus();
    }

    // Submits on Enter (without Shift)
    function handleKeyDown(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit(e);
        }
    }

    return (
        // Message input form — text field with emoji picker, image upload, and send button
        <form onSubmit={handleSubmit} className="bg-gray-900/50 backdrop-blur-sm px-4 py-3 border-t border-white/5 flex gap-3 items-end">
            <div className="flex-1 space-y-2">
                {/* Image preview thumbnail with remove button */}
                {preview && (
                    <div className="relative inline-flex">
                        <img src={preview} alt="preview" className="h-16 w-16 rounded-lg object-cover border border-white/10" />
                        <button type="button" onClick={removeImage}
                            className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-600 rounded-full flex items-center justify-center hover:bg-red-500 transition">
                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                    </div>
                )}
                {/* Text input with right-aligned action buttons (emoji + image) */}
                <div className="relative">
                    <input
                        ref={inputRef}
                        type="text"
                        value={text}
                        onChange={handleChange}
                        onKeyDown={handleKeyDown}
                        placeholder={imageFile ? 'Add a caption...' : 'Type a message...'}
                        className="w-full px-4 py-2.5 bg-white/5 border border-white/10 text-white placeholder-gray-500 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 transition pr-20"
                    />
                    {/* Inline emoji toggle and image attach button */}
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                        {/* Emoji picker trigger */}
                        <div className="relative" ref={emojiRef}>
                            <button type="button" onClick={() => setShowEmoji(!showEmoji)} className="p-1 text-gray-500 hover:text-indigo-400 transition">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            </button>
                            {showEmoji && (
                                // Emoji picker panel with category tabs and scrollable grid
                                <div className="absolute bottom-full right-0 mb-2 w-80 h-72 bg-gray-800 border border-white/10 rounded-xl shadow-2xl z-50 flex flex-col">
                                    {/* Category navigation tabs */}
                                    <div className="flex gap-0.5 p-1.5 border-b border-white/5 bg-gray-800/90 shrink-0">
                                        {EMOJI_CATEGORIES.map((cat) => {
                                            const icons = {
                                                Smileys: <Smile className="w-4 h-4" />,
                                                Gestures: <Hand className="w-4 h-4" />,
                                                Hearts: <Heart className="w-4 h-4" />,
                                                Nature: <Sparkles className="w-4 h-4" />,
                                                Animals: <Cat className="w-4 h-4" />,
                                                Food: <UtensilsCrossed className="w-4 h-4" />,
                                                Sports: <Trophy className="w-4 h-4" />,
                                            };
                                            return (
                                                <button key={cat.name} type="button" onClick={() => scrollToCategory(cat.name)}
                                                    className="flex-1 py-1.5 flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition"
                                                    title={cat.name}>
                                                    {icons[cat.name]}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    {/* Scrollable emoji grid grouped by category */}
                                    <div ref={emojiScrollRef} className="flex-1 overflow-y-auto p-2 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/20">
                                        {EMOJI_CATEGORIES.map((cat) => (
                                            <div key={cat.name} className="mb-2" ref={(el) => { categoryRefs.current[cat.name] = el; }}>
                                                <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider px-1 mb-1">{cat.name}</p>
                                                <div className="flex flex-wrap gap-1">
                                                    {cat.items.map((emoji, i) => (
                                                        <button key={`${cat.name}-${i}`} type="button" onClick={() => insertEmoji(emoji)}
                                                            className="w-8 h-8 flex items-center justify-center text-lg hover:bg-white/10 rounded-lg transition">
                                                            {emoji}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        {/* Image attach button */}
                        <button type="button" onClick={() => fileRef.current?.click()} className="p-1 text-gray-500 hover:text-indigo-400 transition">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" /></svg>
                        </button>
                        {/* Hidden file input for image selection */}
                        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
                    </div>
                </div>
            </div>
            {/* Send button — disabled when both text and image are empty */}
            <button
                type="submit"
                disabled={!text.trim() && !imageFile}
                className="px-5 py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-xl font-semibold transition-all duration-200 shadow-lg shadow-indigo-500/20 hover:shadow-xl hover:shadow-indigo-500/30 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:shadow-none active:scale-[0.97] flex items-center gap-2 shrink-0"
            >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
                Send
            </button>
        </form>
    );
}