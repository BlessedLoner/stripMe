import {
  Link,
  Outlet,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { supabase } from "../../lib/supabaseClient";
import { ChatListSkeleton } from "./ChatListSkeleton";
import { Heart, MessageSquare, RefreshCw, Search, Star } from "lucide-react";

export default function ChatLayout() {
  const navigate = useNavigate();
  const { conversationId } = useParams();
  const [searchParams] = useSearchParams();

  const profileId = searchParams.get("profile");

  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isMobileListOpen, setIsMobileListOpen] = useState(false);
  const [filter, setFilter] = useState("all");
  const [currentUser, setCurrentUser] = useState(null);
  const [readMap, setReadMap] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [flirtConversations, setFlirtConversations] = useState([]);
  const [loadingFlirts, setLoadingFlirts] = useState(false);
  const [toast, setToast] = useState(null);
  const [, forceTimeUpdate] = useState(Date.now());

  // Debounce search term
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const searchTimeoutRef = useRef(null);

  function showToast(message, type = "info") {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }

  /* ============================= */
  /* 1️⃣ Load Auth User */
  /* ============================= */

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) return;

        const { data: profile, error } = await supabase
          .from("user_profiles")
          .select("id")
          .eq("user_id", user.id)
          .single();

        if (error) {
          console.error("Failed to load profile:", error);
          showToast("Failed to load your profile", "error");
          return;
        }

        setCurrentUser(profile);
      } catch (err) {
        console.error("Error loading profile:", err);
        showToast("Something went wrong", "error");
      }
    };

    loadProfile();
  }, []);

  /* ============================= */
  /* Fetch Flirt Conversations (for Flirt tab) */
  /* ============================= */
  const fetchFlirtConversations = useCallback(async () => {
    if (!currentUser) return;

    setLoadingFlirts(true);
    try {
      const { data, error } = await supabase
        .from("conversations")
        .select(
          `
          id,
          last_message_at,
          last_message_sender_id,
          last_message_preview,
          fictional_profiles (
            display_name,
            image_url
          ),
          messages!inner (
            id,
            content,
            created_at,
            is_flirt
          )
        `,
        )
        .eq("user_id", currentUser.id)
        .eq("messages.is_flirt", true)
        .order("last_message_at", { ascending: false, nullsFirst: false });

      if (error) throw error;

      const formatted = (data || []).map((conv) => ({
        id: conv.id,
        last_message_at: conv.last_message_at,
        last_message_preview: conv.last_message_preview,
        fictional_profiles: conv.fictional_profiles,
        is_flirt_conversation: true,
      }));

      setFlirtConversations(formatted);
    } catch (err) {
      console.error("Error fetching flirt conversations:", err);
      showToast("Failed to load flirt conversations", "error");
    } finally {
      setLoadingFlirts(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      fetchFlirtConversations();
    }
  }, [currentUser, fetchFlirtConversations]);

  /* =======================================================
     2️⃣ START CONVERSATION FROM PROFILE PAGE
  ======================================================= */

  const startConversation = useCallback(
    async (profileId) => {
      if (!profileId || !currentUser) return;

      try {
        const { data: existing } = await supabase
          .from("conversations")
          .select("id")
          .eq("user_id", currentUser.id)
          .eq("fictional_profile_id", profileId)
          .maybeSingle();

        if (existing) {
          navigate(`/chat/${existing.id}`);
          return;
        }

        const { data: created, error } = await supabase
          .from("conversations")
          .insert({
            user_id: currentUser.id,
            fictional_profile_id: profileId,
            is_favorite: false,
          })
          .select()
          .single();

        if (error) throw error;

        navigate(`/chat/${created.id}`);
      } catch (err) {
        console.error("Start conversation error:", err);
        showToast("Failed to start conversation", "error");
      }
    },
    [currentUser, navigate],
  );

  useEffect(() => {
    if (profileId && currentUser) {
      startConversation(profileId);
    }
  }, [profileId, currentUser, startConversation]);

  /* ============================= */
  /* 2️⃣ Load Conversations + Reads
  /* ============================= */

  const loadConversations = useCallback(async () => {
    if (!currentUser) return;

    try {
      setLoading(true);
      setError(null);

      const { data: convs, error: convError } = await supabase
        .from("conversations")
        .select(
          `
          id,
          last_message_at,
          last_message_sender_id,
          last_message_preview,
          is_favorite,
          category,
          fictional_profiles (
            display_name,
            image_url,
            last_active_at
          )
        `,
        )
        .eq("user_id", currentUser.id)
        .order("last_message_at", { ascending: false, nullsFirst: false });

      if (convError) throw convError;

      if (!convs || convs.length === 0) {
        setConversations([]);
        return;
      }

      const { data: reads, error: readError } = await supabase
        .from("conversation_reads")
        .select("conversation_id, last_read_at")
        .eq("user_id", currentUser.id);

      if (readError) throw readError;

      const map = {};
      reads?.forEach((r) => {
        map[r.conversation_id] = r.last_read_at;
      });

      setReadMap(map);

      const merged = convs.map((c) => {
        let unread = 0;
        const lastMsgAt = c.last_message_at
          ? new Date(c.last_message_at)
          : null;
        const lastReadAt = map[c.id] ? new Date(map[c.id]) : null;

        const condition =
          lastMsgAt &&
          c.last_message_sender_id !== currentUser.id &&
          (!lastReadAt || lastMsgAt > lastReadAt);

        if (condition) unread = 1;

        return {
          ...c,
          unread_count: unread,
          last_read_at: map[c.id] || null,
        };
      });
      setConversations(merged);
    } catch (err) {
      console.error("Failed to load conversations:", err);
      setError(err.message);
      showToast("Failed to load conversations", "error");
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) loadConversations();
  }, [currentUser, loadConversations]);

  /* ============================= */
  /* 3️⃣ Real-Time Conversation Updates
/* ============================= */
  useEffect(() => {
    if (!currentUser) return;

    const channel = supabase
      .channel("conversation-updates")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "conversations",
        },
        async (payload) => {
          const updated = payload.new;
          console.log("📡 Received conversation update:", updated);

          const senderId = updated.last_message_sender_id;
          if (!senderId) return;

          if (senderId !== currentUser.id) {
            const { data: blockCheck } = await supabase
              .from("blocked_profiles")
              .select("id")
              .eq("user_profile_id", currentUser.id)
              .eq("blocked_fictional_id", senderId)
              .maybeSingle();

            if (blockCheck) {
              console.log(
                `🚫 Blocked profile ${senderId} – conversation update ignored`,
              );
              return;
            }
          }

          setConversations((prev) =>
            prev
              .map((c) => {
                if (c.id !== updated.id) return c;

                // ✅ FIX: Check if the message is from the current user
                const isFromCurrentUser =
                  updated.last_message_sender_id === currentUser.id;

                // If from current user, always mark as read
                let isUnread = false;
                if (!isFromCurrentUser) {
                  isUnread =
                    !c.last_read_at ||
                    new Date(updated.last_message_at) >
                      new Date(c.last_read_at);
                }

                return {
                  ...c,
                  ...updated,
                  unread_count: isUnread ? 1 : 0,
                };
              })
              .sort(
                (a, b) =>
                  new Date(b.last_message_at || 0) -
                  new Date(a.last_message_at || 0),
              ),
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser]);

  /* ============================= */
  /* 4️⃣ Real-Time Message Subscription (Optimized) */
  /* ============================= */
  useEffect(() => {
    if (!currentUser) return;

    const messageChannel = supabase
      .channel("message-updates")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        async (payload) => {
          const newMessage = payload.new;

          // Only care about messages from this user
          if (newMessage.sender_user_id !== currentUser.id) return;
          if (newMessage.sender_type !== "real_user") return;

          console.log(
            "📨 User sent a new message, updating conversation:",
            newMessage,
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(messageChannel);
    };
  }, [currentUser]);

  /* ============================= */
  /* 5️⃣ Real-Time Notification Subscription */
  /* ============================= */
  const notificationSoundRef = useRef(null);

  useEffect(() => {
    try {
      notificationSoundRef.current = new Audio("/notification.mp3");
    } catch (err) {
      console.error("Audio init failed:", err);
    }
  }, []);

  useEffect(() => {
    if (
      typeof Notification !== "undefined" &&
      Notification.permission === "default"
    ) {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    const channel = supabase
      .channel("new-message-notifications")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        async (payload) => {
          const newMessage = payload.new;

          const { data: conversation, error: convError } = await supabase
            .from("conversations")
            .select("user_id")
            .eq("id", newMessage.conversation_id)
            .single();

          if (convError || !conversation) return;

          if (conversation.user_id !== currentUser.id) return;

          if (
            newMessage.sender_type === "real_user" &&
            newMessage.sender_user_id === currentUser.id
          ) {
            return;
          }

          if (newMessage.conversation_id === conversationId) return;

          let senderName = "Someone";
          if (newMessage.sender_type === "fictional") {
            const { data: sender } = await supabase
              .from("fictional_profiles")
              .select("display_name")
              .eq("id", newMessage.sender_fictional_id)
              .single();
            senderName = sender?.display_name || "Fictional user";
          }

          showToast(`${senderName} sent a message`, "info");

          if (notificationSoundRef.current) {
            notificationSoundRef.current.currentTime = 0;
            notificationSoundRef.current.play().catch((err) => {
              console.error("Sound play failed:", err);
            });
          }

          if (
            typeof Notification !== "undefined" &&
            Notification.permission === "granted" &&
            document.hidden
          ) {
            new Notification("New message", {
              body: `${senderName} sent you a message`,
              icon: "/favicon.ico",
            });
          }

          const { data: blockCheck } = await supabase
            .from("blocked_profiles")
            .select("id")
            .eq("user_profile_id", currentUser.id)
            .eq("blocked_fictional_id", newMessage.sender_fictional_id)
            .maybeSingle();

          if (blockCheck) {
            console.log("🚫 Message from blocked profile ignored");
            return;
          }
        },
      )
      .subscribe((status) => {
        console.log("📡 Notification channel:", status);
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser, conversationId]);

  /* ============================= */
  /* 6️⃣ Debounced Search */
  /* ============================= */
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 300);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchTerm]);

  // ************Timer Useeffect*********
  useEffect(() => {
    const interval = setInterval(() => {
      forceTimeUpdate(Date.now());
    }, 60000); // every 60 seconds

    return () => clearInterval(interval);
  }, []);

  /* ============================= */
  /* 7️⃣ Filters */
  /* ============================= */

  const filteredConversations = useMemo(() => {
    let result = conversations;

    switch (filter) {
      case "unread":
        result = result.filter((c) => c.unread_count > 0);
        break;
      case "flirts":
        return flirtConversations;
      case "favorites":
        result = result.filter((c) => c.is_favorite);
        break;
      default:
        break;
    }

    if (debouncedSearchTerm.trim()) {
      const term = debouncedSearchTerm.toLowerCase();

      result = result.filter((c) => {
        const name = c.fictional_profiles?.display_name?.toLowerCase() || "";
        const lastMessage = c.last_message_preview?.toLowerCase() || "";
        return name.includes(term) || lastMessage.includes(term);
      });
    }

    return result;
  }, [conversations, flirtConversations, filter, debouncedSearchTerm]);

  const totalUnread = conversations.reduce(
    (sum, c) => sum + (c.unread_count || 0),
    0,
  );

  /* ============================= */
  /* 8️⃣ Mark As Read */
  /* ============================= */

  const handleConversationSelect = async (id) => {
    if (!currentUser) {
      console.warn("No current user to mark conversation as read");
      return;
    }

    setIsMobileListOpen(false);
    navigate(`/chat/${id}`);

    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c)),
    );

    try {
      await supabase.from("conversation_reads").upsert({
        conversation_id: id,
        user_id: currentUser.id,
        last_read_at: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Failed to mark conversation as read:", err);
    }
  };

  /* ============================= */
  /* 9️⃣ UI Helpers */
  /* ============================= */

  const getInitials = (name = "") => {
    return name
      .split(" ")
      .map((word) => word[0] || "")
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const formatTime = (dateString) => {
    if (!dateString) return "";

    const date = new Date(dateString);

    if (isNaN(date.getTime())) {
      return "";
    }

    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);

    if (diffInHours < 1) {
      const minutes = Math.floor(diffInHours * 60);
      return minutes < 1 ? "Just now" : `${minutes}m ago`;
    } else if (diffInHours < 24) {
      return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    } else if (diffInHours < 48) {
      return "Yesterday";
    }

    return date.toLocaleDateString([], {
      month: "short",
      day: "numeric",
    });
  };

  const handleToggleFavoriteFromList = async (e, conversation) => {
    e.stopPropagation();

    if (!currentUser) {
      showToast("Please log in to favorite conversations", "error");
      return;
    }

    const newValue = !conversation.is_favorite;

    try {
      const { error } = await supabase
        .from("conversations")
        .update({ is_favorite: newValue })
        .eq("id", conversation.id);

      if (error) throw error;

      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversation.id ? { ...c, is_favorite: newValue } : c,
        ),
      );
    } catch (err) {
      console.error("DB update failed:", err);
      showToast("Failed to update favorite", "error");
    }
  };

  // Determine which conversations to display
  const displayConversations =
    filter === "flirts" ? flirtConversations : filteredConversations;
  const isLoading = filter === "flirts" ? loadingFlirts : loading;

  const filterTabs = [
    { key: "all", label: "All", count: 0 },
    { key: "unread", label: "Unread", count: totalUnread },
    { key: "flirts", label: "Flirts", count: flirtConversations.length },
    { key: "favorites", label: "Favorites", count: 0 },
  ];

  return (
    <main className="h-[100dvh] pt-16 flex flex-col md:flex-row bg-[#fffafc] overflow-hidden">
      {/* Toast Notification */}
      {toast && (
        <div
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-sm animate-slide-up"
          role="status"
        >
          <div
            className={`px-4 py-3 rounded-2xl shadow-2xl border text-center ${
              toast.type === "error"
                ? "bg-red-600 border-red-500 text-white"
                : toast.type === "success"
                  ? "bg-emerald-600 border-emerald-500 text-white"
                  : "bg-[#14060a] border-white/10 text-white"
            }`}
          >
            <p className="text-sm font-medium">{toast.message}</p>
          </div>
        </div>
      )}

      {/* Sidebar: conversation list (full screen on mobile when no conversation is open) */}
      <aside
        className={`
          ${conversationId ? "hidden md:flex" : "flex"}
          w-full md:w-[340px] lg:w-[380px] md:flex-shrink-0 min-h-0 flex-1 md:flex-none flex-col
          bg-white border-r border-gray-200/70
        `}
      >
        {/* Fixed Header Section */}
        <div className="flex-shrink-0">
          <div
            className="px-4 sm:px-5 pt-5 pb-4"
            style={{
              background:
                "radial-gradient(circle at 85% 15%, rgba(247, 209, 170, 0.25), transparent 45%), linear-gradient(135deg, #20070d 0%, #4a1c25 55%, #683039 100%)",
            }}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-[0.2em] text-[#f2d0a9] font-semibold">
                  Inbox
                </p>
                <h1 className="text-2xl font-serif font-semibold text-white">
                  Messages
                </h1>
              </div>
              <button
                onClick={loadConversations}
                disabled={loading}
                className="w-10 h-10 rounded-2xl text-white/80 bg-white/10 hover:bg-white/15 hover:text-white flex items-center justify-center transition disabled:opacity-50 flex-shrink-0"
                aria-label="Refresh conversations"
                title="Refresh"
              >
                <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
              </button>
            </div>

            <div className="relative">
              <Search
                size={16}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              />
              <input
                type="search"
                placeholder="Search conversations"
                aria-label="Search conversations"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-11 pl-10 pr-4 rounded-2xl bg-white/95 border border-transparent text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:bg-white focus:ring-4 focus:ring-[#f2d0a9]/30 transition"
              />
            </div>
          </div>

          {/* Filter Buttons */}
          <div className="px-3 sm:px-4 py-3 border-b border-gray-100 overflow-x-auto scrollbar-hide">
            <div className="flex gap-1.5 whitespace-nowrap w-max min-w-full">
              {filterTabs.map((tab) => {
                const active = filter === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setFilter(tab.key)}
                    aria-pressed={active}
                    className={`h-9 px-3.5 inline-flex items-center gap-1.5 text-sm font-semibold rounded-xl transition-all ${
                      active
                        ? "text-white shadow-sm"
                        : "text-gray-600 bg-gray-50 hover:text-[#8b4b6b] hover:bg-[#8b4b6b]/10"
                    }`}
                    style={
                      active
                        ? {
                            backgroundImage:
                              "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)",
                          }
                        : undefined
                    }
                  >
                    {tab.label}
                    {tab.count > 0 && (
                      <span
                        className={`min-w-5 h-5 px-1.5 inline-flex items-center justify-center rounded-full text-[11px] font-bold ${
                          active
                            ? "bg-white/25 text-white"
                            : "bg-[#8b4b6b]/10 text-[#8b4b6b]"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Scrollable Conversation List */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          {isLoading ? (
            <ChatListSkeleton />
          ) : error ? (
            <div className="p-6 text-center">
              <p className="text-sm font-medium text-red-600 mb-3">
                Couldn't load your conversations.
              </p>
              <button
                onClick={loadConversations}
                className="h-10 px-4 rounded-2xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] transition"
              >
                Try again
              </button>
            </div>
          ) : displayConversations.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-3xl bg-[#8b4b6b]/10 flex items-center justify-center">
                {filter === "flirts" ? (
                  <Heart size={26} className="text-[#8b4b6b]" />
                ) : (
                  <MessageSquare size={26} className="text-[#8b4b6b]" />
                )}
              </div>
              <p className="font-semibold text-gray-900">
                {filter === "flirts"
                  ? "No flirts yet"
                  : searchTerm
                    ? "No matching conversations"
                    : filter === "unread"
                      ? "You're all caught up"
                      : filter === "favorites"
                        ? "No favorites yet"
                        : "No conversations yet"}
              </p>
              <p className="text-sm text-gray-500 mt-1">
                {filter === "flirts"
                  ? "Flirts you receive will show up here."
                  : searchTerm
                    ? "Try a different name or word."
                    : filter === "unread"
                      ? "New messages will show up here."
                      : filter === "favorites"
                        ? "Tap the star on a conversation to add it here."
                        : "Find someone you like and send the first message."}
              </p>
              {filter === "all" && !searchTerm && (
                <Link
                  to="/members"
                  className="mt-5 inline-flex h-11 items-center justify-center px-5 rounded-2xl text-sm text-white font-semibold shadow-md"
                  style={{
                    backgroundImage:
                      "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)",
                  }}
                >
                  Browse members
                </Link>
              )}
            </div>
          ) : (
            <ul className="p-2 space-y-1">
              {displayConversations.map((conversation) => {
                const isActive = conversationId === conversation.id;
                const isUnread =
                  !conversation.is_flirt_conversation &&
                  conversation.unread_count > 0;
                const name =
                  conversation.fictional_profiles?.display_name || "Unknown";

                return (
                  <li key={conversation.id}>
                    <div
                      onClick={() => handleConversationSelect(conversation.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleConversationSelect(conversation.id);
                        }
                      }}
                      className={`w-full px-3 py-3 flex items-center gap-3 rounded-2xl text-left cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#8b4b6b]/40 ${
                        isActive
                          ? "bg-[#8b4b6b]/10 ring-1 ring-[#8b4b6b]/20"
                          : "hover:bg-gray-50 active:bg-[#8b4b6b]/5"
                      }`}
                      aria-current={isActive ? "page" : undefined}
                    >
                      {/* Avatar */}
                      <div className="relative flex-shrink-0">
                        <div className="w-12 h-12 rounded-2xl overflow-hidden bg-gradient-to-br from-[#f7e3e9] to-[#f2d0a9] flex items-center justify-center">
                          {conversation.fictional_profiles?.image_url ? (
                            <img
                              src={conversation.fictional_profiles.image_url}
                              alt={name}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <span className="font-semibold text-[#683039]">
                              {getInitials(
                                conversation.fictional_profiles
                                  ?.display_name || "U",
                              )}
                            </span>
                          )}
                        </div>
                        {filter === "flirts" && (
                          <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white shadow flex items-center justify-center">
                            <Heart
                              size={11}
                              className="text-[#a95f78] fill-[#a95f78]"
                            />
                          </span>
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3
                            className={`truncate text-[15px] ${
                              isUnread
                                ? "font-bold text-gray-950"
                                : "font-semibold text-gray-900"
                            }`}
                          >
                            {name}
                          </h3>
                          {conversation.last_message_at && (
                            <span
                              className={`text-xs whitespace-nowrap flex-shrink-0 ${
                                isUnread
                                  ? "text-[#8b4b6b] font-semibold"
                                  : "text-gray-400"
                              }`}
                            >
                              {formatTime(conversation.last_message_at)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <p
                            className={`text-sm truncate flex-1 min-w-0 ${
                              isUnread ? "text-gray-800" : "text-gray-500"
                            }`}
                          >
                            {conversation.last_message_preview ||
                              "No messages yet"}
                          </p>
                          {!conversation.is_flirt_conversation && (
                            <button
                              onClick={(e) =>
                                handleToggleFavoriteFromList(e, conversation)
                              }
                              title={
                                conversation.is_favorite
                                  ? "Remove from favorites"
                                  : "Add to favorites"
                              }
                              aria-label={
                                conversation.is_favorite
                                  ? "Remove from favorites"
                                  : "Add to favorites"
                              }
                              className="-my-2 w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 hover:bg-gray-100 transition-colors"
                            >
                              <Star
                                size={15}
                                className={
                                  conversation.is_favorite
                                    ? "text-[#d4a574] fill-[#d4a574]"
                                    : "text-gray-300"
                                }
                              />
                            </button>
                          )}
                          {isUnread && (
                            <span
                              className="min-w-5 h-5 px-1.5 inline-flex items-center justify-center text-[11px] font-bold text-white rounded-full flex-shrink-0"
                              style={{
                                backgroundImage:
                                  "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)",
                              }}
                              aria-label="Unread"
                            >
                              {conversation.unread_count}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* Mobile Overlay */}
      {isMobileListOpen && !conversationId && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setIsMobileListOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Chat Area (full screen on mobile when a conversation is open) */}
      <section
        className={`
          flex-1 min-h-0 min-w-0 flex-col overflow-hidden
          ${!conversationId ? "hidden md:flex" : "flex"}
        `}
      >
        {conversationId ? (
          <Outlet context={{ onBack: () => setIsMobileListOpen(true) }} />
        ) : (
          <div className="flex-1 flex items-center justify-center p-6 bg-[radial-gradient(circle_at_top_right,rgba(212,165,116,0.14),transparent_35%),radial-gradient(circle_at_bottom_left,rgba(139,75,107,0.10),transparent_38%),#fffafc]">
            <div className="text-center max-w-sm">
              <div className="w-20 h-20 mx-auto mb-6 rounded-3xl bg-white border border-gray-200/70 shadow-[0_8px_30px_rgba(50,20,35,0.06)] flex items-center justify-center">
                <MessageSquare size={30} className="text-[#8b4b6b]" />
              </div>
              <h2 className="text-2xl font-serif font-semibold text-gray-900 mb-2">
                Select a conversation
              </h2>
              <p className="text-gray-500">
                Pick a chat from the list to keep talking, or find someone new
                on the members page.
              </p>
              <Link
                to="/members"
                className="mt-6 inline-flex h-11 items-center justify-center px-5 rounded-2xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] transition"
              >
                Browse members
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
