import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabaseClient";

export default function ConversationList() {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);

  useEffect(() => {
    async function loadConversations() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth?.user) return;

      const { data: profile } = await supabase
        .from("user_profiles")
        .select("id")
        .eq("user_id", auth.user.id)
        .single();

      if (!profile) return;

      const { data } = await supabase
        .from("conversations")
        .select(
          `
          id,
          fictional_profiles (
            id,
            display_name
          )
        `,
        )
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false });

      setConversations(data || []);
    }

    loadConversations();
  }, []);

  return (
    <div className="h-full overflow-y-auto bg-white">
      <h2 className="px-4 py-4 text-xl font-serif font-semibold text-gray-900 border-b border-gray-100">
        Messages
      </h2>

      {conversations.map((c) => (
        <div
          key={c.id}
          onClick={() =>
            navigate(`/chat/${c.id}`, {
              state: { member: c.fictional_profiles },
            })
          }
          className="mx-2 my-1 px-4 py-3 rounded-2xl cursor-pointer hover:bg-gray-50 active:bg-[#8b4b6b]/5 transition-colors"
        >
          <p className="font-semibold text-gray-900 truncate">
            {c.fictional_profiles?.display_name || "Unknown"}
          </p>
        </div>
      ))}
    </div>
  );
}
