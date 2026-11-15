import { useState } from "react";
import EmojiPicker from "emoji-picker-react";

export default function MessageInput({ onSend }) {
  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);

  function handleEmojiClick(emojiData) {
    setText((prev) => prev + emojiData.emoji);
  }

  function submit(e) {
    e.preventDefault();
    if (!text.trim()) return;
    onSend({ type: "text", content: text });
    setText("");
  }

  return (
    <div className="border-t border-gray-200/70 bg-white px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] relative">
      {showEmoji && (
        <div className="absolute bottom-16 left-3 z-10 max-w-[calc(100vw-1.5rem)]">
          <EmojiPicker onEmojiClick={handleEmojiClick} />
        </div>
      )}

      <form onSubmit={submit} className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowEmoji((v) => !v)}
          className="w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-full text-xl hover:bg-gray-100"
          aria-label="Add emoji"
        >
          😊
        </button>

        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message…"
          className="flex-1 min-w-0 h-11 px-4 rounded-3xl bg-gray-50 border border-transparent text-base sm:text-[15px] outline-none focus:bg-white focus:border-[#8b4b6b]/30 focus:ring-4 focus:ring-[#8b4b6b]/10"
        />

        <button
          type="submit"
          className="h-11 px-4 flex-shrink-0 rounded-2xl text-white font-semibold shadow-md"
          style={{
            backgroundImage:
              "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)",
          }}
        >
          Send
        </button>
      </form>
    </div>
  );
}
