export default function MessageItem({ message }) {
  const isUser = message.sender_type === "real_user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] sm:max-w-[70%] min-w-0 px-4 py-2.5 rounded-3xl text-[15px] break-words
          ${
            isUser
              ? "text-white rounded-br-lg shadow-[0_6px_18px_rgba(125,63,97,0.25)]"
              : "bg-white text-gray-800 rounded-bl-lg border border-gray-200/70 shadow-sm"
          }
        `}
        style={
          isUser
            ? {
                backgroundImage:
                  "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)",
              }
            : undefined
        }
      >
        {/* Image message */}
        {message.content_type === "image" ? (
          <img
            src={message.content}
            alt="sent"
            className="rounded-xl max-w-full"
          />
        ) : (
          <p className="whitespace-pre-wrap">{message.content}</p>
        )}

        <div className="text-[11px] opacity-70 mt-1 text-right">
          {new Date(message.created_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      </div>
    </div>
  );
}
