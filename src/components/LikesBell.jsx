import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Heart, Loader2 } from "lucide-react";
import { fetchLikes, markLikesSeen, useUnseenLikes } from "../lib/presence";

function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

// Header heart: badge with unseen likes, opens "Who liked you"
export default function LikesBell() {
  const unseen = useUnseenLikes();
  const [open, setOpen] = useState(false);
  const [likes, setLikes] = useState(null);
  const [error, setError] = useState(null);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError(null);
    fetchLikes()
      .then((list) => {
        if (cancelled) return;
        setLikes(list);
        if (list.some((l) => !l.seen)) markLikesSeen();
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative w-9 h-9 inline-flex items-center justify-center rounded-full text-white/75 hover:text-white hover:bg-white/10 transition"
        aria-label={unseen ? `${unseen} new likes` : "Who liked you"}
        aria-expanded={open}
        title="Who liked you"
      >
        <Heart className="w-[18px] h-[18px]" />
        {unseen > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#e0457b] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#14060a]">
            {unseen > 9 ? "9+" : unseen}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl bg-white text-gray-900 shadow-2xl border border-gray-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100">
            <p className="font-serif font-semibold">Who liked you</p>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {error ? (
              <p className="px-4 py-6 text-sm text-red-600">{error}</p>
            ) : likes === null ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
              </div>
            ) : likes.length === 0 ? (
              <p className="px-4 py-8 text-sm text-gray-500 text-center">
                No likes yet. They'll show up here.
              </p>
            ) : (
              likes.map((l) => (
                <Link
                  key={l.id}
                  to={`/profile/${l.profile.id}`}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition ${
                    l.seen ? "" : "bg-[#fdf2f6]"
                  }`}
                >
                  {l.profile.image_url ? (
                    <img
                      src={l.profile.image_url}
                      alt=""
                      className="w-11 h-11 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-[#8b4b6b]/10 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm truncate">
                      <span className="font-semibold">{l.profile.display_name}</span>
                      {l.profile.age ? `, ${l.profile.age}` : ""} liked you
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {[l.profile.city, l.profile.state].filter(Boolean).join(", ")}
                      {" · "}
                      {timeAgo(l.created_at)}
                    </p>
                  </div>
                  {!l.seen && (
                    <span className="w-2 h-2 rounded-full bg-[#e0457b] shrink-0" />
                  )}
                </Link>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
