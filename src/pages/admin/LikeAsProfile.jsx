import { useEffect, useState } from "react";
import { Heart, Search, Check, Loader2 } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { authFetch } from "../../lib/authFetch";
import { inputCls } from "./adminUi";

const API_URL = "https://operator-api-production-de23.up.railway.app";

// Admin tool: make one of the site's profiles like this member.
// Profiles in the member's state are suggested first.
export default function LikeAsProfile({ member }) {
  const [query, setQuery] = useState("");
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [likingId, setLikingId] = useState(null);
  const [likedIds, setLikedIds] = useState(() => new Set());
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      let q = supabase
        .from("fictional_profiles")
        .select("id, display_name, age, city, state, image_url")
        .eq("is_deleted", false)
        .limit(12);
      const term = query.trim().replace(/[%_,()]/g, "");
      if (term.length >= 2) {
        q = q.ilike("display_name", `%${term}%`);
      } else {
        if (member.country) q = q.eq("country", member.country);
        if (member.state) q = q.eq("state", member.state);
      }
      const { data, error } = await q;
      if (!cancelled) {
        setProfiles(error ? [] : data || []);
        setLoading(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, member.country, member.state]);

  async function like(profile) {
    setLikingId(profile.id);
    setMessage(null);
    try {
      const res = await authFetch(`${API_URL}/admin/users/${member.id}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fictional_profile_id: profile.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok || data.already) {
        setLikedIds((s) => new Set(s).add(profile.id));
        setMessage({
          ok: true,
          text: data.already
            ? data.error
            : `${profile.display_name} liked ${member.display_name}.${
                data.emailed
                  ? " An email was sent."
                  : data.member_active
                    ? " They're on the site, so they'll see the badge."
                    : ""
              }`,
        });
      } else {
        setMessage({ ok: false, text: data.error || "Could not like this member." });
      }
    } catch {
      setMessage({ ok: false, text: "Could not like this member." });
    } finally {
      setLikingId(null);
    }
  }

  return (
    <section>
      <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#683039] mb-2">
        Like as a profile
      </h3>
      <div className="relative mb-3">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search profiles by name (or pick one nearby)"
          className={`${inputCls} pl-9`}
        />
      </div>

      {message && (
        <p
          className={`text-sm mb-3 rounded-xl px-3 py-2 ${
            message.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-6">
          <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
        </div>
      ) : profiles.length === 0 ? (
        <p className="text-sm text-gray-500 py-3">
          {query.trim().length >= 2
            ? "No profiles match that name."
            : "No profiles in this member's state. Search by name instead."}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {profiles.map((p) => {
            const liked = likedIds.has(p.id);
            return (
              <div
                key={p.id}
                className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-2.5 min-w-0"
              >
                {p.image_url ? (
                  <img
                    src={p.image_url}
                    alt=""
                    className="w-10 h-10 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#8b4b6b]/10 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {p.display_name}
                    {p.age ? `, ${p.age}` : ""}
                  </p>
                  <p className="text-xs text-gray-500 truncate">
                    {[p.city, p.state].filter(Boolean).join(", ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => like(p)}
                  disabled={liked || likingId !== null}
                  className={`inline-flex items-center gap-1 h-8 px-3 rounded-full text-xs font-semibold border shrink-0 transition ${
                    liked
                      ? "bg-[#8b4b6b] text-white border-[#8b4b6b]"
                      : "text-[#8b4b6b] border-[#8b4b6b]/30 hover:bg-[#8b4b6b]/5 disabled:opacity-50"
                  }`}
                >
                  {liked ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : likingId === p.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Heart className="w-3.5 h-3.5" />
                  )}
                  {liked ? "Liked" : "Like"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
