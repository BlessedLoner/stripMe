import {
  useEffect,
  useState,
  useRef,
  useCallback,
  useLayoutEffect,
} from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import {
  ArrowLeft,
  Ban,
  Camera,
  Check,
  Clock,
  Coins,
  EllipsisVertical,
  Flag,
  Plus,
  SendHorizontal,
  Smile,
  X,
} from "lucide-react";

export default function Chat() {
  const navigate = useNavigate();
  const { conversationId } = useParams();
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const messagesContainerRef = useRef(null);

  const [sending, setSending] = useState(false);
  const [profileId, setProfileId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [credits, setCredits] = useState(0);
  const [loading, setLoading] = useState(true);

  const [fictionalName, setFictionalName] = useState("");
  const [fictionalImage, setFictionalImage] = useState("");
  const [fictionalState, setFictionalState] = useState("");
  const [fictionalCity, setFictionalCity] = useState("");
  const [fictionalAge, setFictionalAge] = useState("");
  const [recipientId, setRecipientId] = useState(null);

  const [isBlocked, setIsBlocked] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [blockChecked, setBlockChecked] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [activeImage, setActiveImage] = useState(null);

  // Credit warning modals
  const [showLowCreditModal, setShowLowCreditModal] = useState(false);
  const [showOutOfCreditsModal, setShowOutOfCreditsModal] = useState(false);
  const [lowCreditThreshold] = useState(10);
  const [lowCreditWarningShown, setLowCreditWarningShown] = useState(false);

  // Track optimistic messages with status
  const [optimisticMessages, setOptimisticMessages] = useState([]);
  const [initialScrollDone, setInitialScrollDone] = useState(false);

  /* ---------------- Load user profile ---------------- */
  useEffect(() => {
    async function loadProfile() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth?.user) return;

      const { data } = await supabase
        .from("user_profiles")
        .select("id")
        .eq("user_id", auth.user.id)
        .single();

      if (data) setProfileId(data.id);
    }
    loadProfile();
  }, []);

  // Auto-scroll to bottom when messages change
  useLayoutEffect(() => {
    if (!initialScrollDone) return;

    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [optimisticMessages.length]);

  /* ---------------- Credits ---------------- */
  async function loadCredits(pid = profileId) {
    if (!pid) return;
    const { data } = await supabase
      .from("credits")
      .select("balance")
      .eq("user_id", pid)
      .single();
    if (data) {
      const newBalance = data.balance;
      setCredits(newBalance);

      if (
        !lowCreditWarningShown &&
        newBalance > 0 &&
        newBalance < lowCreditThreshold
      ) {
        setShowLowCreditModal(true);
        setLowCreditWarningShown(true);
      }

      if (newBalance >= lowCreditThreshold) {
        setLowCreditWarningShown(false);
      }
    }
  }

  useEffect(() => {
    if (profileId) loadCredits(profileId);
  }, [profileId]);

  /* ---------------- Conversation meta & block status ---------------- */
  useEffect(() => {
    if (!conversationId || !profileId) return;

    let isMounted = true;
    setNotFound(false);

    async function loadMeta() {
      const { data, error } = await supabase
        .from("conversations")
        .select(
          `
          fictional_profile_id,
          fictional_profiles (
            id,
            display_name, 
            image_url, 
            state, 
            city, 
            age
          )
        `,
        )
        .eq("id", conversationId)
        .single();

      if (error || !data) {
        // Bad link (e.g. /chat/admin) or someone else's conversation
        console.error("Meta error:", error);
        if (isMounted) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      if (data && isMounted) {
        const fictionalProfile = data.fictional_profiles;
        const fictionalId = data.fictional_profile_id || fictionalProfile?.id;

        setFictionalName(fictionalProfile?.display_name || "");
        setFictionalImage(fictionalProfile?.image_url || "");
        setFictionalState(fictionalProfile?.state || "");
        setFictionalCity(fictionalProfile?.city || "");
        setFictionalAge(fictionalProfile?.age || "");
        setRecipientId(fictionalId);

        if (fictionalId && profileId) {
          const { data: blockData } = await supabase
            .from("blocked_profiles")
            .select("id")
            .eq("user_profile_id", profileId)
            .eq("blocked_fictional_id", fictionalId)
            .maybeSingle();

          setIsBlocked(!!blockData);
        }
        // Without a profile there's nothing to block-check; don't spin forever
        setBlockChecked(true);
        setLoading(false);
      }
    }

    loadMeta();

    return () => {
      isMounted = false;
    };
  }, [conversationId, profileId]);

  /* ---------------- Fetch messages ---------------- */
  const fetchMessages = useCallback(async () => {
    if (!conversationId) return;

    setInitialScrollDone(false);

    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    if (!error && data) {
      setMessages(data);
      // Clear optimistic messages once real messages load
      setOptimisticMessages([]);

      const hasImages = data.some((m) => m.image_url);

      if (!hasImages) {
        requestAnimationFrame(() => {
          bottomRef.current?.scrollIntoView({
            behavior: "auto",
            block: "end",
          });

          setInitialScrollDone(true);
        });
      }

      if (profileId) {
        await supabase.from("conversation_reads").upsert({
          conversation_id: conversationId,
          user_id: profileId,
          last_read_at: new Date().toISOString(),
        });
      }
    }
  }, [conversationId, profileId]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  /* ---------------- Realtime new messages ---------------- */
  useEffect(() => {
    if (!conversationId || !profileId || !recipientId) return;

    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        async (payload) => {
          const newMsg = payload.new;

          // ✅ FIX: Remove matching optimistic messages
          setOptimisticMessages((prev) => {
            // Check if this real message matches any optimistic message
            const hasMatch = prev.some((opt) => {
              // Match by content if both have content
              if (
                opt.content &&
                newMsg.content &&
                opt.content === newMsg.content
              ) {
                return true;
              }
              // Match by image_url if both have image
              if (
                opt.image_url &&
                newMsg.image_url &&
                opt.image_url === newMsg.image_url
              ) {
                return true;
              }
              return false;
            });

            if (hasMatch) {
              // Remove ALL optimistic messages that match
              return prev.filter((opt) => {
                // Keep if it doesn't match
                if (
                  opt.content &&
                  newMsg.content &&
                  opt.content === newMsg.content
                ) {
                  return false;
                }
                if (
                  opt.image_url &&
                  newMsg.image_url &&
                  opt.image_url === newMsg.image_url
                ) {
                  return false;
                }
                return true;
              });
            }
            return prev;
          });

          // Add the real message
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, profileId, recipientId]);

  /* ---------------- Block handlers ---------------- */
  async function handleBlockProfile() {
    if (!recipientId) {
      alert("Unable to block: recipient not found");
      return;
    }

    const { data: existing } = await supabase
      .from("blocked_profiles")
      .select("id")
      .eq("user_profile_id", profileId)
      .eq("blocked_fictional_id", recipientId)
      .maybeSingle();

    if (existing) {
      alert(`You have already blocked ${fictionalName}.`);
      setShowMenu(false);
      return;
    }

    const confirmBlock = window.confirm(
      `Block ${fictionalName}? You will no longer receive messages from them.`,
    );
    if (!confirmBlock) return;

    setBlocking(true);
    try {
      const { error } = await supabase.from("blocked_profiles").insert({
        user_profile_id: profileId,
        blocked_fictional_id: recipientId,
        blocked_at: new Date().toISOString(),
      });

      if (error) throw error;

      setIsBlocked(true);
      setInput("");
      removeImage();
      alert(`✅ ${fictionalName} has been blocked.`);
      setShowMenu(false);
    } catch (err) {
      console.error("Block error:", err);
      alert(`Failed to block: ${err.message}`);
    } finally {
      setBlocking(false);
    }
  }

  async function handleReportProfile() {
    if (!recipientId) {
      alert("Unable to report: recipient not found");
      return;
    }

    const reason = prompt(
      "Please provide a reason for reporting this profile:",
    );
    if (!reason || reason.trim() === "") return;

    setReporting(true);
    try {
      const { error } = await supabase.from("reports").insert({
        reporter_profile_id: profileId,
        reported_fictional_id: recipientId,
        reason: reason.trim(),
        reported_at: new Date().toISOString(),
        status: "pending",
      });

      if (error) throw error;

      alert(`✅ Thank you. We've received your report about ${fictionalName}.`);
      setShowMenu(false);
    } catch (err) {
      console.error("Report error:", err);
      alert(`Failed to submit report: ${err.message}`);
    } finally {
      setReporting(false);
    }
  }

  async function handleUnblock() {
    if (!profileId || !recipientId) return;

    const confirmUnblock = window.confirm(
      `Unblock ${fictionalName}? You will be able to message them again.`,
    );
    if (!confirmUnblock) return;

    try {
      const { error } = await supabase
        .from("blocked_profiles")
        .delete()
        .eq("user_profile_id", profileId)
        .eq("blocked_fictional_id", recipientId);

      if (error) throw error;

      setIsBlocked(false);
      alert(`✅ ${fictionalName} has been unblocked.`);
    } catch (err) {
      console.error("Unblock error:", err);
      alert(`Failed to unblock: ${err.message}`);
    }
  }

  /* ---------------- Image handlers ---------------- */
  function handleImageChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) return alert("Select an image");
    if (file.size > 5 * 1024 * 1024) return alert("Max 5MB");

    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  function removeImage() {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  /* ---------------- Format time ---------------- */
  function formatMessageTime(dateString) {
    if (!dateString) return "";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  /* ---------------- Send message with optimistic update ---------------- */
  async function sendMessage() {
    if (sending) return;
    if ((!input.trim() && !imageFile) || !conversationId) return;
    if (isBlocked || !blockChecked) {
      alert("You have blocked this profile. Unblock to send messages.");
      return;
    }
    if (credits <= 0) {
      setShowOutOfCreditsModal(true);
      return;
    }

    // Save values before clearing
    const messageText = input.trim();
    const currentImage = imageFile;
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const createdAt = new Date().toISOString();

    // Create optimistic message with "sending" status
    const optimisticMessage = {
      id: tempId,
      conversation_id: conversationId,
      sender_type: "real_user",
      sender_user_id: profileId,
      content: messageText || null,
      image_url: null,
      direction: "user_to_fictional",
      credit_cost: 1,
      is_read: false,
      created_at: createdAt,
      is_optimistic: true,
      status: "sending", // 'sending' or 'sent'
    };

    // Add optimistic message immediately
    setOptimisticMessages((prev) => [...prev, optimisticMessage]);

    // Clear input immediately
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "44px";
    }
    if (currentImage) {
      removeImage();
    }

    // Reset sending state after message is added
    setSending(true);

    try {
      // Extra safety block check from DB
      if (profileId && recipientId) {
        const { data: blockExists } = await supabase
          .from("blocked_profiles")
          .select("id")
          .eq("user_profile_id", profileId)
          .eq("blocked_fictional_id", recipientId)
          .maybeSingle();

        if (blockExists) {
          setIsBlocked(true);
          setOptimisticMessages((prev) => prev.filter((m) => m.id !== tempId));
          alert("You have blocked this profile. Unblock to send messages.");
          return;
        }
      }

      // Get authenticated user
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        console.error("User not authenticated");
        setOptimisticMessages((prev) => prev.filter((m) => m.id !== tempId));
        setInput(messageText);
        return;
      }

      let imageUrl = null;

      // Image upload
      if (currentImage) {
        try {
          const originalName = currentImage.name;
          const fileExt = originalName.split(".").pop();
          let baseName = originalName.slice(0, originalName.lastIndexOf("."));
          baseName = baseName.replace(/[^a-zA-Z0-9]/g, "_");
          baseName = baseName.substring(0, 50);
          const fileName = `${Date.now()}-${baseName}.${fileExt}`;
          const path = `${conversationId}/${fileName}`;

          const { error: uploadError } = await supabase.storage
            .from("Chat-images")
            .upload(path, currentImage, {
              cacheControl: "3600",
              upsert: false,
              contentType: currentImage.type,
            });

          if (uploadError) {
            console.error("Upload error:", uploadError);
            setOptimisticMessages((prev) =>
              prev.filter((m) => m.id !== tempId),
            );
            setInput(messageText);
            alert("Failed to upload image. Please try again.");
            return;
          }

          const { data } = supabase.storage
            .from("Chat-images")
            .getPublicUrl(path);

          imageUrl = data.publicUrl;

          await supabase.from("message_images").insert({
            sender_id: user.id,
            recipient_id: recipientId,
            conversation_id: conversationId,
            image_url: imageUrl,
          });
        } catch (uploadErr) {
          console.error("Upload exception:", uploadErr);
          setOptimisticMessages((prev) => prev.filter((m) => m.id !== tempId));
          setInput(messageText);
          alert("Error uploading image. Please try again.");
          return;
        }
      }

      // Update optimistic message with image URL if needed
      if (imageUrl) {
        setOptimisticMessages((prev) =>
          prev.map((m) =>
            m.id === tempId ? { ...m, image_url: imageUrl } : m,
          ),
        );
      }

      // Send message via RPC
      const CREDIT_COST = 1;

      const { error } = await supabase.rpc("send_message_with_credits", {
        p_conversation_id: conversationId,
        p_sender_type: "real_user",
        p_sender_user_id: profileId,
        p_content: messageText || null,
        p_image_url: imageUrl,
        p_direction: "user_to_fictional",
        p_credit_cost: CREDIT_COST,
      });

      if (error) {
        console.error("RPC send error:", error);
        // Remove optimistic message on failure
        setOptimisticMessages((prev) => prev.filter((m) => m.id !== tempId));
        setInput(messageText);

        if (error.message?.includes("Insufficient credits")) {
          setShowOutOfCreditsModal(true);
        } else {
          alert("Failed to send message");
        }
        return;
      }

      // Update optimistic message status to "sent"
      setOptimisticMessages((prev) =>
        prev.map((m) =>
          m.id === tempId
            ? { ...m, status: "sent", sent_at: new Date().toISOString() }
            : m,
        ),
      );

      // Mark as read
      await supabase.from("conversation_reads").upsert({
        conversation_id: conversationId,
        user_id: profileId,
        last_read_at: new Date().toISOString(),
      });

      // Refresh credits
      await loadCredits();

      // The real-time subscription will add the actual message
      // The optimistic message will be cleaned up there
    } catch (err) {
      console.error("Send message error:", err);
      setOptimisticMessages((prev) => prev.filter((m) => m.id !== tempId));
      alert("Failed to send message");
    } finally {
      setSending(false);
    }
  }

  function goToCredits() {
    setShowLowCreditModal(false);
    setShowOutOfCreditsModal(false);
    navigate("/credits");
  }

  // Combine real messages with optimistic messages (filter out duplicates)
  const allMessages = [...messages, ...optimisticMessages]
    .filter(
      (msg, index, self) =>
        // Remove duplicates by id (keep the first occurrence)
        self.findIndex((m) => m.id === msg.id) === index,
    )
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

  const BRAND_GRADIENT =
    "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)";
  const isLowCredit = credits < lowCreditThreshold && credits > 0;
  const locationText = [fictionalCity, fictionalState]
    .filter(Boolean)
    .join(", ");

  if (notFound) {
    return (
      <div className="flex-1 min-h-0 h-full flex flex-col justify-center items-center gap-3 p-6 bg-[#fffafc] text-center">
        <h2 className="text-xl font-serif font-semibold text-gray-900">
          Conversation not found
        </h2>
        <p className="text-sm text-gray-500 max-w-xs">
          This chat link isn't valid. Pick a conversation from your list.
        </p>
        <button
          onClick={() => navigate("/chat")}
          className="mt-2 h-11 px-5 rounded-2xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] transition"
        >
          Back to messages
        </button>
      </div>
    );
  }

  if (loading || !blockChecked) {
    return (
      <div className="flex-1 min-h-0 h-full flex flex-col justify-center items-center gap-3 p-6 bg-[#fffafc]">
        <svg
          className="animate-spin h-6 w-6 text-[#8b4b6b]"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          ></circle>
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          ></path>
        </svg>
        <span className="text-sm font-medium text-gray-500">
          Opening conversation...
        </span>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 h-full flex flex-col bg-[#fffafc] overflow-hidden">
      {/* Header */}
      <div className="px-2 sm:px-5 py-2.5 border-b border-gray-200/70 bg-white/95 backdrop-blur-xl flex items-center justify-between shrink-0 gap-2 shadow-[0_4px_20px_rgba(50,20,35,0.04)]">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            onClick={() => navigate("/chat")}
            className="md:hidden flex-shrink-0 rounded-full w-10 h-10 flex items-center justify-center text-gray-700 hover:bg-gray-100 transition"
            aria-label="Back to conversations"
          >
            <ArrowLeft size={22} />
          </button>

          <button
            type="button"
            onClick={() => setActiveImage(fictionalImage)}
            className="relative flex-shrink-0 rounded-2xl"
            aria-label={`View ${fictionalName || "profile"} photo`}
          >
            <img
              src={fictionalImage || "/default-avatar.png"}
              alt={fictionalName}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl object-cover ring-2 ring-white shadow-md bg-gradient-to-br from-[#f7e3e9] to-[#f2d0a9]"
              loading="lazy"
            />
          </button>

          <button
            type="button"
            onClick={() => {
              if (recipientId) {
                navigate(`/profile/${recipientId}`);
              }
            }}
            className="flex flex-col min-w-0 flex-1 text-left cursor-pointer hover:opacity-80 transition"
            title="View profile"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-gray-900 truncate text-[15px] sm:text-base">
                {fictionalName || "Unknown"}
                {fictionalAge ? `, ${fictionalAge}` : ""}
              </span>

              {isBlocked && (
                <span className="text-[11px] font-semibold bg-red-50 text-red-600 border border-red-100 px-2 py-0.5 rounded-full flex-shrink-0">
                  Blocked
                </span>
              )}
            </div>

            <span className="text-xs text-gray-500 truncate mt-0.5">
              {locationText || "View profile"}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <button
            onClick={() => navigate("/credits")}
            className="h-10 pl-2.5 pr-3 inline-flex items-center gap-1.5 rounded-2xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] transition"
            title="Your credit balance. Tap to add credits."
            aria-label={`${credits} credits. Add credits`}
          >
            <Coins
              size={16}
              className={isLowCredit ? "text-orange-500" : "text-[#d4a574]"}
            />
            <span className={isLowCredit ? "text-orange-600" : ""}>
              {credits}
            </span>
            <Plus size={14} className="hidden sm:block text-gray-400" />
          </button>

          {recipientId && (
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="w-10 h-10 flex items-center justify-center rounded-full text-gray-600 hover:bg-gray-100 transition"
                aria-label="More options"
                aria-expanded={showMenu}
              >
                <EllipsisVertical size={20} />
              </button>

              {showMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowMenu(false)}
                  />
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-gray-200/70 z-50 overflow-hidden p-1">
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        handleBlockProfile();
                      }}
                      disabled={blocking}
                      className="w-full text-left px-3 h-10 rounded-xl text-sm text-gray-700 hover:bg-red-50 hover:text-red-600 transition flex items-center gap-2"
                    >
                      <Ban size={16} />
                      {blocking ? "Blocking..." : "Block profile"}
                    </button>
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        handleReportProfile();
                      }}
                      disabled={reporting}
                      className="w-full text-left px-3 h-10 rounded-xl text-sm text-gray-700 hover:bg-amber-50 hover:text-amber-700 transition flex items-center gap-2"
                    >
                      <Flag size={16} />
                      {reporting ? "Reporting..." : "Report profile"}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Messages */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 sm:px-6 py-5 space-y-2.5 min-h-0 bg-[radial-gradient(circle_at_top_right,rgba(212,165,116,0.08),transparent_40%),#fffafc]"
      >
        {allMessages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-10">
            <div className="w-16 h-16 rounded-3xl bg-white border border-gray-200/70 shadow-[0_8px_30px_rgba(50,20,35,0.06)] flex items-center justify-center mb-4 overflow-hidden">
              {fictionalImage ? (
                <img
                  src={fictionalImage}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <Smile size={26} className="text-[#8b4b6b]" />
              )}
            </div>
            <p className="font-semibold text-gray-900">
              Say hi to {fictionalName || "them"}
            </p>
            <p className="text-sm text-gray-500 mt-1 max-w-xs">
              Your conversation starts here. Each message costs 1 credit.
            </p>
          </div>
        )}

        {allMessages.map((msg) => {
          const isUser = msg.sender_type === "real_user";
          const isOptimistic = msg.is_optimistic;
          const status = msg.status || "sent";
          const isSending = status === "sending";
          const isSent = status === "sent";

          return (
            <div
              key={msg.id}
              className={`flex ${isUser ? "justify-end" : "justify-start"} ${
                isOptimistic ? "animate-fade-in" : ""
              }`}
            >
              <div
                className={`max-w-[85%] sm:max-w-[70%] lg:max-w-[60%] min-w-0 rounded-3xl overflow-hidden ${
                  isUser
                    ? "text-white rounded-br-lg shadow-[0_6px_18px_rgba(125,63,97,0.25)]"
                    : "bg-white text-gray-800 rounded-bl-lg border border-gray-200/70 shadow-[0_4px_14px_rgba(50,20,35,0.05)]"
                } ${isSending ? "opacity-80" : ""}`}
                style={isUser ? { backgroundImage: BRAND_GRADIENT } : undefined}
              >
                {/* Image attachment */}
                {msg.image_url && (
                  <div className="relative">
                    <img
                      src={msg.image_url}
                      onClick={() => setActiveImage(msg.image_url)}
                      onLoad={() => {
                        if (!initialScrollDone) {
                          bottomRef.current?.scrollIntoView({
                            behavior: "auto",
                            block: "end",
                          });
                          setInitialScrollDone(true);
                        }
                      }}
                      className="w-full object-cover cursor-pointer"
                      alt="attachment"
                      style={{ maxHeight: "400px" }}
                    />
                    {msg.content && (
                      <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-black/30 to-transparent pointer-events-none"></div>
                    )}
                  </div>
                )}

                {/* Text */}
                {msg.content && (
                  <div className="px-4 pt-2.5 pb-1">
                    <p className="text-[15px] break-words [overflow-wrap:anywhere] leading-relaxed whitespace-pre-wrap">
                      {msg.content}
                    </p>
                  </div>
                )}

                {/* Status / time for own messages */}
                {isUser && (
                  <div
                    className={`px-4 pb-2 ${msg.content ? "" : "pt-1.5"} flex items-center justify-end gap-1.5 text-[11px] ${!msg.content && !msg.image_url ? "hidden" : ""}`}
                  >
                    {isSending ? (
                      <>
                        <span className="text-white/75">Sending</span>
                        <div className="flex items-center gap-0.5">
                          <div className="w-1 h-1 bg-white/60 rounded-full animate-pulse"></div>
                          <div className="w-1 h-1 bg-white/60 rounded-full animate-pulse delay-100"></div>
                          <div className="w-1 h-1 bg-white/60 rounded-full animate-pulse delay-200"></div>
                        </div>
                      </>
                    ) : isSent ? (
                      <>
                        <span className="text-white/75">
                          {formatMessageTime(msg.created_at)}
                        </span>
                        <Check size={12} className="text-white/75" />
                      </>
                    ) : null}
                  </div>
                )}

                {/* Time for the other side */}
                {!isUser && (msg.content || msg.image_url) && (
                  <div
                    className={`px-4 pb-2 ${msg.content ? "" : "pt-1.5"} text-[11px] text-gray-400`}
                  >
                    <span>{formatMessageTime(msg.created_at)}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      {isBlocked ? (
        <div className="shrink-0 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-white border-t border-gray-200/70 text-center">
          <p className="text-sm text-gray-600 mb-3">
            You blocked {fictionalName || "this profile"}. Unblock to send
            messages again.
          </p>
          <button
            onClick={handleUnblock}
            className="h-11 px-5 rounded-2xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] transition"
          >
            Unblock profile
          </button>
        </div>
      ) : (
        <div className="bg-white/95 backdrop-blur-xl shrink-0 border-t border-gray-200/70">
          {imagePreview && (
            <div className="mx-3 sm:mx-5 mt-3 p-2 pr-3 bg-gray-50 rounded-2xl border border-gray-200/70 flex items-center gap-3">
              <img
                src={imagePreview}
                alt="Preview"
                className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
              />
              <span className="text-sm text-gray-600 flex-1 min-w-0 truncate">
                Photo ready to send
              </span>
              <button
                onClick={removeImage}
                className="w-10 h-10 flex items-center justify-center rounded-full text-gray-500 hover:bg-red-50 hover:text-red-600 transition flex-shrink-0"
                aria-label="Remove photo"
              >
                <X size={18} />
              </button>
            </div>
          )}

          <div className="px-2 sm:px-5 pt-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <div className="flex gap-1 sm:gap-2 items-end">
              {/* Emoji Button */}
              <div className="relative flex-shrink-0">
                <button
                  onClick={() => {
                    const emojiPicker = document.getElementById("emoji-picker");
                    if (emojiPicker) {
                      emojiPicker.style.display =
                        emojiPicker.style.display === "none" ? "flex" : "none";
                    }
                  }}
                  type="button"
                  className="w-10 h-11 flex items-center justify-center rounded-full text-gray-500 hover:text-[#8b4b6b] hover:bg-gray-100 transition-colors"
                  aria-label="Add emoji"
                >
                  <Smile size={21} />
                </button>

                <div
                  id="emoji-picker"
                  className="absolute bottom-full left-0 mb-3 bg-white rounded-2xl shadow-2xl border border-gray-200/70 p-2 w-64 max-w-[calc(100vw-1.5rem)] z-50 hidden"
                  style={{ display: "none" }}
                >
                  <div className="grid grid-cols-8 gap-1 max-h-48 overflow-y-auto">
                    {[
                      "😀",
                      "😂",
                      "😍",
                      "🤣",
                      "😊",
                      "😉",
                      "😎",
                      "😢",
                      "😡",
                      "👍",
                      "❤️",
                      "🔥",
                      "🎉",
                      "✨",
                      "💀",
                      "👋",
                      "🙏",
                      "💯",
                      "🔞",
                      "🍆",
                      "💦",
                      "👅",
                      "💋",
                      "🌹",
                      "💔",
                      "😘",
                      "🥰",
                      "😈",
                      "🤔",
                      "😴",
                      "🥺",
                      "😱",
                    ].map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => {
                          setInput((prev) => prev + emoji);
                          document.getElementById(
                            "emoji-picker",
                          ).style.display = "none";
                        }}
                        className="text-xl hover:bg-gray-100 rounded-lg p-1 transition-colors"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Photo Button */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-10 h-11 flex items-center justify-center rounded-full text-gray-500 hover:text-[#8b4b6b] hover:bg-gray-100 transition-colors flex-shrink-0"
                aria-label="Attach a photo"
                title="Attach a photo (max 5MB)"
              >
                <Camera size={21} />
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                placeholder="Write a message..."
                aria-label="Message"
                onChange={(e) => {
                  const value = e.target.value;
                  setInput(value);
                  e.target.style.height = "44px";
                  if (value.trim()) {
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (!sending) {
                      sendMessage();
                    }
                  }
                }}
                className="
                  flex-1
                  min-w-0
                  border
                  border-transparent
                  bg-gray-50
                  rounded-3xl
                  px-4
                  py-3
                  text-base
                  sm:text-[15px]
                  text-gray-900
                  placeholder:text-gray-400
                  resize-none
                  outline-none
                  focus:bg-white
                  focus:border-[#8b4b6b]/30
                  focus:ring-4
                  focus:ring-[#8b4b6b]/10
                  transition
                  h-11
                  min-h-[44px]
                  max-h-[120px]
                  leading-5
                "
              />

              {/* Send Button */}
              <button
                onClick={sendMessage}
                disabled={sending || (!input.trim() && !imageFile)}
                aria-label="Send message"
                className={`w-11 h-11 flex items-center justify-center rounded-full flex-shrink-0 transition-all duration-300 ${
                  input.trim() || imageFile
                    ? "text-white shadow-md hover:brightness-105"
                    : "bg-gray-200 text-gray-400 cursor-not-allowed"
                } ${sending ? "opacity-50 cursor-not-allowed" : ""}`}
                style={
                  input.trim() || imageFile
                    ? { backgroundImage: BRAND_GRADIENT }
                    : undefined
                }
              >
                <SendHorizontal size={20} />
              </button>
            </div>

            {/* Credit info */}
            <div className="mt-1.5 px-2 flex items-center justify-between gap-2 text-[11px] text-gray-400">
              <span className="truncate">1 credit per message</span>
              <button
                type="button"
                onClick={() => navigate("/credits")}
                className={`flex-shrink-0 font-medium hover:text-[#8b4b6b] transition ${
                  credits <= 0
                    ? "text-red-500"
                    : isLowCredit
                      ? "text-orange-500"
                      : "text-gray-500"
                }`}
              >
                Balance: {credits} {credits === 1 ? "credit" : "credits"}
                {credits < lowCreditThreshold ? " · Add more" : ""}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Preview Modal */}
      {activeImage && (
        <div
          className="fixed inset-0 bg-black/95 backdrop-blur-sm flex items-center justify-center z-[60] p-4"
          onClick={() => setActiveImage(null)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20"
            aria-label="Close"
          >
            <X size={22} />
          </button>
          <img
            src={activeImage}
            alt="preview"
            className="max-w-[92vw] max-h-[90dvh] rounded-2xl shadow-2xl object-contain"
          />
        </div>
      )}

      {/* Low Credit Warning Modal */}
      {showLowCreditModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200/70">
            <div className="text-center">
              <div className="w-16 h-16 bg-orange-50 rounded-3xl flex items-center justify-center mx-auto mb-4">
                <Coins size={30} className="text-orange-500" />
              </div>
              <h3 className="text-xl font-serif font-semibold text-gray-900 mb-2">
                You're running low on credits
              </h3>
              <p className="text-gray-600 mb-6">
                You have{" "}
                <span className="font-bold text-orange-600">{credits}</span>{" "}
                {credits === 1 ? "credit" : "credits"} left.
                {credits === 1
                  ? " This is your last credit."
                  : " Each message costs 1 credit."}
              </p>
              <div className="flex flex-col-reverse sm:flex-row gap-3">
                <button
                  onClick={() => setShowLowCreditModal(false)}
                  className="flex-1 h-12 px-4 rounded-2xl border border-gray-200 bg-white font-semibold text-gray-700 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] transition"
                >
                  Not now
                </button>
                <button
                  onClick={goToCredits}
                  className="flex-1 h-12 px-4 rounded-2xl text-white font-semibold shadow-md hover:brightness-105 transition"
                  style={{ backgroundImage: BRAND_GRADIENT }}
                >
                  Buy credits
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Out of Credits Modal */}
      {showOutOfCreditsModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200/70">
            <div className="text-center">
              <div className="w-16 h-16 bg-red-50 rounded-3xl flex items-center justify-center mx-auto mb-4">
                <Coins size={30} className="text-red-500" />
              </div>
              <h3 className="text-xl font-serif font-semibold text-gray-900 mb-2">
                You're out of credits
              </h3>
              <p className="text-gray-600 mb-2">
                You need credits to send a message.
              </p>
              <p className="text-sm text-gray-500 mb-6">
                Each message costs <span className="font-medium">1 credit</span>
                .
              </p>
              <div className="flex flex-col-reverse sm:flex-row gap-3">
                <button
                  onClick={() => setShowOutOfCreditsModal(false)}
                  className="flex-1 h-12 px-4 rounded-2xl border border-gray-200 bg-white font-semibold text-gray-700 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] transition"
                >
                  Cancel
                </button>
                <button
                  onClick={goToCredits}
                  className="flex-1 h-12 px-4 rounded-2xl text-white font-semibold shadow-md hover:brightness-105 transition"
                  style={{ backgroundImage: BRAND_GRADIENT }}
                >
                  Buy credits
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
