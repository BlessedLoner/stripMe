// AccountSettings.jsx
import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  UserRound,
  Shield,
  Bell,
  Lock,
  Pencil,
  Plus,
  ImagePlus,
  Images,
  Trash2,
  ChevronDown,
  Check,
  Ban,
  Flag,
  X,
  Heart,
  Coffee,
  Gem,
  Download,
  Archive,
  ExternalLink,
  Mail,
  Loader2,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import SiteFooter from "../components/SiteFooter";
import toast, { Toaster } from "react-hot-toast";
import LoadingSpinner from "../components/LoadingSpinner";
import ImageModal from "../components/ImageModel";
import DefaultAvatar from "../assets/default-avatar-male.svg";
import { LoveSpinner } from "../components/Spinner";
import { API_URL } from "../lib/payments";

export default function AccountSettings() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("profile");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [sentImages, setSentImages] = useState([]);
  const fileInputRef = useRef(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [provider, setProvider] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [showInterests, setShowInterests] = useState(false);
  const [showPersonal, setShowPersonal] = useState(false);
  const [showLookingFor, setShowLookingFor] = useState(false);
  const [activeImage, setActiveImage] = useState(null);

  const [blockedUsers, setBlockedUsers] = useState([]);
  const [reports, setReports] = useState([]);

  const [showBlocked, setShowBlocked] = useState(false);
  const [showReports, setShowReports] = useState(false);

  const [loadingBlocked, setLoadingBlocked] = useState(false);
  const [loadingReports, setLoadingReports] = useState(false);

  // In AccountSettings component, add:
  const [authUserId, setAuthUserId] = useState(null);
  const [userProfileId, setUserProfileId] = useState(null);

  // Add these with your other useState declarations
  const [galleryPhotos, setGalleryPhotos] = useState([]);
  const [uploadingGallery, setUploadingGallery] = useState(false);

  const [availableStates, setAvailableStates] = useState([]);
  const [loadingStates, setLoadingStates] = useState(false);

  // User profile state
  const EMPTY_PROFILE = {
    id: "",
    displayName: "",
    age: "",
    gender: "",
    bio: "",
    interests: [],
    height: "",
    bodyType: "",
    maritalStatus: "",
    hairColor: "",
    eyeColor: "",
    transportation: "",
    tattoo: "",
    piercing: "",
    smoker: "",
    lookingGender: "",
    lookingState: "",
    city: "",
    country: "",
    profilePicture: "",
    minAgePreference: 18,
    maxAgePreference: 99,
    maxDistanceKm: 50,
    relationshipGoals: [],
    genderPreference: [],
  };

  const [profile, setProfile] = useState(EMPTY_PROFILE);

  // Interest Section
  const INTEREST_OPTIONS = [
    "Kissing",
    "Safe sex",
    "Public sex",
    "Anal sex",
    "Bondage",
    "Erotic massage",
    "Lingerie",
    "Oral sex",
    "Exchanging photos",
    "Threesome",
    "Sadomasochism",
    "Group sex",
  ];

  const HEIGHT_OPTIONS = [
    "",
    "5'0\" and below",
    "5'4\" ",
    "5'8\" ",
    "5'10\" ",
    "5'11\" ",
    "6'0\" ",
    "6'2\" ",
    "6'4\" and above",
  ];
  const BODY_TYPE_OPTIONS = [
    "",
    "Slim",
    "Average",
    "Athletic",
    "Curvy",
    "Slim",
  ];
  const MARITAL_STATUS_OPTIONS = [
    "",
    "Divorced",
    "Married",
    "Relationship",
    "Living together",
    "Living apart together",
    "Single",
    "Widowed",
  ];
  const HAIR_COLOR_OPTIONS = [
    "",
    "Black",
    "Brown",
    "Blonde",
    "Red",
    "Bald",
    "Dark blonde",
    "Other",
  ];
  const EYE_COLOR_OPTIONS = [
    "",
    "Brown",
    "Blue",
    "Green",
    "Hazel",
    "Grey",
    "Other",
  ];
  const TRANSPORTATION_OPTIONS = [
    "",
    "Car",
    "Moped",
    "Bicycle",
    "Motorbike",
    "None",
    "Public transport",
    "Scooter",
    "Mobility scooter",
    "Taxi",
  ];
  const TATTOO_OPTIONS = ["", "Yes", "No"];
  const PIERCING_OPTIONS = ["", "Yes", "No"];
  const SMOKING_OPTIONS = ["", "Yes", "No"];

  // Looking for
  // At the top of your component, ensure GENDER_OPTIONS is defined
  const GENDER_OPTIONS = ["Woman", "Man", "Non-binary", "Any"];

  // Fetch available states based on user's country
  useEffect(() => {
    const fetchStatesByCountry = async () => {
      if (!profile.country) return;

      setLoadingStates(true);
      try {
        const { data, error } = await supabase
          .from("fictional_profiles")
          .select("state")
          .eq("country", profile.country)
          .not("state", "is", null)
          .not("state", "eq", "");

        if (error) throw error;

        // Get unique states
        const uniqueStates = [
          ...new Set(data.map((item) => item.state).filter(Boolean)),
        ];
        uniqueStates.sort();

        setAvailableStates(uniqueStates);
      } catch (err) {
        console.error("Error fetching states:", err);
      } finally {
        setLoadingStates(false);
      }
    };

    fetchStatesByCountry();
  }, [profile.country]);

  const AGE_OPTIONS = Array.from({ length: 83 }, (_, i) => i + 18); // 18 → 100

  // New functions

  const [privacy, setPrivacy] = useState({
    discovery: true,
    showDistance: true,
    showLastActive: false,
    allowDataForMatching: true,
    shareAnalytics: false,
    personalizedRecommendations: true,
  });

  // small helper to toggle boolean nested state
  function togglePrivacy(key) {
    setPrivacy((p) => ({ ...p, [key]: !p[key] }));
  }

  // Second added
  function downloadReceipt(desc = "receipt") {
    // simulate a small text file download
    const blob = new Blob(
      [
        `This is a simulated ${desc} generated on ${new Date().toLocaleString()}`,
      ],
      { type: "text/plain" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${desc.replace(/\s+/g, "-")}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function confirmDeleteAccount() {
    if (
      confirm(
        "Are you sure you want to delete your account? This action is irreversible.",
      )
    ) {
      alert("Account deleted (simulated).");
    }
  }

  // Email settings (saved on the server; both default to on)
  const [emailPrefs, setEmailPrefs] = useState({ messages: true, likes: true });
  const [emailPrefsLoaded, setEmailPrefsLoaded] = useState(false);
  const [savingPref, setSavingPref] = useState(null);

  async function emailPrefsRequest(method, body) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) throw new Error("Please sign in again.");
    const res = await fetch(`${API_URL}/account/email-preferences`, {
      method,
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not reach the server.");
    return data;
  }

  async function fetchEmailPrefs() {
    try {
      setEmailPrefs(await emailPrefsRequest("GET"));
      setEmailPrefsLoaded(true);
    } catch (err) {
      console.error("Email settings load failed:", err);
    }
  }

  async function toggleEmailPref(kind) {
    const next = !emailPrefs[kind];
    setSavingPref(kind);
    setEmailPrefs((p) => ({ ...p, [kind]: next }));
    try {
      setEmailPrefs(await emailPrefsRequest("POST", { [kind]: next }));
      toast.success("Email settings saved");
    } catch (err) {
      setEmailPrefs((p) => ({ ...p, [kind]: !next }));
      toast.error(err.message || "Could not save email settings");
    } finally {
      setSavingPref(null);
    }
  }

  // Sent images: the card shows the latest few, "View all" opens a gallery
  const SENT_PREVIEW_COUNT = 9;
  const [sentImagesTotal, setSentImagesTotal] = useState(0);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryLoading, setGalleryLoading] = useState(false);

  useEffect(() => {
    fetchUserData();
    fetchSentImages();
    fetchEmailPrefs();
  }, []);

  // In fetchUserData function - update the setProfile section
  const fetchUserData = async () => {
    try {
      setLoading(true);

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        navigate("/login");
        return;
      }

      const { data, error } = await supabase
        .from("user_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        setUserProfileId(null);
        setProfile({
          ...EMPTY_PROFILE,
          authUserId: user.id,
          id: null,
          email: user.email,
        });
        return;
      }

      setUserProfileId(data.id);

      setProfile({
        id: user.id,
        authUserId: user.id,
        displayName: data.display_name ?? "",
        email: user.email ?? "",
        age: data.age ?? "",
        gender: data.gender ?? "",
        bio: data.bio ?? "",
        interests: data.interests ?? [],
        height: data.height ?? "",
        bodyType: data.body_type ?? "",
        maritalStatus: data.marital_status ?? "",
        hairColor: data.hair_color ?? "",
        eyeColor: data.eye_color ?? "",
        transportation: data.transportation ?? "",
        tattoo: data.tattoo ?? "",
        piercing: data.piercing ?? "",
        smoker: data.smoker ?? "",

        // ✅ FIXED: Looking For fields - use the correct column names from your database
        lookingGender: data.looking_gender ?? "",
        lookingState: data.looking_state ?? "",

        city: data.city ?? "",
        country: data.country ?? "",
        profilePicture: data.profile_img ?? "",
        minAgePreference: data.min_age_preference ?? 18,
        maxAgePreference: data.max_age_preference ?? 99,
        maxDistanceKm: data.max_distance_km ?? 50,
        relationshipGoals: data.relationship_goals ?? [],
        genderPreference: data.gender_preference ?? [],
      });
    } catch (err) {
      console.error(err);
      toast.error("Unable to load profile");
    } finally {
      setLoading(false);
    }
  };

  // Fetch gallery photos when profile is loaded
  useEffect(() => {
    if (userProfileId) {
      console.log("🖼️ Fetching gallery photos for:", userProfileId);
      fetchGalleryPhotos();
    }
  }, [userProfileId]);

  // ProfileImageSrc
  const profileImageSrc = profile.profilePicture || DefaultAvatar;

  // Fetch sent images
  const fetchSentImages = async (limit = 20) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error, count } = await supabase
        .from("message_images")
        .select(`*`, { count: "exact" })
        .eq("sender_id", user.id)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      setSentImagesTotal(count ?? data.length);

      setSentImages(
        data.map((img) => ({
          id: img.id, // each image row has a unique ID
          url: img.image_url,
          date: img.created_at,
          recipient: img.recipient_id?.display_name || "Unknown", // fetch directly from table
        })),
      );
    } catch (err) {
      console.error(err);
      toast.error("Failed to load sent images");
    }
  };

  // Handle profile picture upload
  // Handle profile picture upload
  const handleProfilePictureUpload = async (file) => {
    if (!file) return;

    const validTypes = ["image/jpeg", "image/png", "image/webp"];
    const maxSize = 5 * 1024 * 1024;

    if (!validTypes.includes(file.type)) {
      toast.error("Upload JPG, PNG, or WebP only");
      return;
    }

    if (file.size > maxSize) {
      toast.error("Image must be under 5MB");
      return;
    }

    try {
      setUploading(true);

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) throw new Error("Not authenticated");

      const userId = user.id;
      const fileExt = file.name.split(".").pop();
      // ✅ Use a clean path for profile pictures
      const fileName = `${Date.now()}.${fileExt}`;
      const filePath = `profile-pictures/${userId}/${fileName}`;

      // Upload to Chat-images bucket but organized in folders
      const { error: uploadError } = await supabase.storage
        .from("Chat-images")
        .upload(filePath, file, {
          upsert: true,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from("Chat-images")
        .getPublicUrl(filePath);

      // Update database
      const { error: updateError } = await supabase
        .from("user_profiles")
        .update({ profile_img: data.publicUrl })
        .eq("user_id", userId);

      if (updateError) throw updateError;

      console.log(
        "Is this the same ID?",
        userId,
        "should equal",
        "42df6609-355d-4f5e-9c4a-0ffde898780b",
      );

      // Update state
      setProfile((p) => ({
        ...p,
        profilePicture: data.publicUrl,
      }));

      toast.success("Profile picture updated!");
      // Refresh to ensure consistency
    } catch (err) {
      console.error(err);
      toast.error("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  // Save profile
  // In saveProfile function - add looking_for fields to payload
  const saveProfile = async () => {
    try {
      setLoading(true);

      if (!profile.id) throw new Error("Missing user id");

      const payload = {
        display_name: profile.displayName || null,
        age: profile.age === "" ? null : Number(profile.age),
        city: profile.city || null,
        bio: profile.bio || null,
        interests: profile.interests.length ? profile.interests : null,
        height: profile.height || null,
        body_type: profile.bodyType || null,
        marital_status: profile.maritalStatus || null,
        hair_color: profile.hairColor || null,
        eye_color: profile.eyeColor || null,
        piercing: profile.piercing || null,
        smoker: profile.smoker || null,
        transportation: profile.transportation || null,
        tattoo: profile.tattoo || null,

        // ✅ FIXED: Save Looking For fields
        looking_gender: profile.lookingGender || null,
        looking_state: profile.lookingState || null,

        profile_img: profile.profilePicture || null,
        min_age_preference: Number(profile.minAgePreference),
        max_age_preference: Number(profile.maxAgePreference),
        max_distance_km: Number(profile.maxDistanceKm),
        relationship_goals: profile.relationshipGoals.length
          ? profile.relationshipGoals
          : null,
        gender_preference: profile.genderPreference.length
          ? profile.genderPreference
          : null,
      };

      // Remove undefined keys
      Object.keys(payload).forEach(
        (k) => payload[k] === undefined && delete payload[k],
      );

      const { error } = await supabase
        .from("user_profiles")
        .update(payload)
        .eq("user_id", profile.id);

      if (error) throw error;

      toast.success("Profile saved successfully!");
    } catch (err) {
      console.error("Save error:", err);
      toast.error(err.message || "Failed to save profile");
    } finally {
      setLoading(false);
    }
  };
  // Navigation
  const handleTabClick = (tab) => {
    // Tabs are always visible (pill row on mobile, sidebar on desktop)
    setActiveTab(tab);
  };

  // Password Update Logic
  const handleChangePassword = async (e) => {
    e.preventDefault();

    if (!currentPassword || !newPassword || !confirmPassword) {
      alert("Please fill all fields");
      return;
    }

    if (newPassword !== confirmPassword) {
      alert("New passwords do not match");
      return;
    }

    if (newPassword.length < 8) {
      alert("Password must be at least 8 characters long");
      return;
    }

    setLoading(true);

    try {
      // Get current user
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("You are not logged in");
      }

      // Re-authenticate
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });

      if (signInError) {
        throw new Error("Current password is incorrect");
      }

      // Update password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        throw updateError;
      }

      alert("Password updated successfully ✅");

      // Clear sensitive fields
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      alert(err.message || "Failed to update password");
    } finally {
      setLoading(false);
    }
  };

  // Detect Login Provider
  useEffect(() => {
    const loadUserProvider = async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error) {
        console.error("Failed to get user:", error.message);
      } else {
        setProvider(user?.app_metadata?.provider || null);
      }

      setCheckingAuth(false);
    };

    loadUserProvider();
  }, []);

  // Replace your existing functions with these:

  async function unblockUser(blockId, name) {
    if (!window.confirm(`Unblock ${name || "this profile"}?`)) return;
    try {
      const { error } = await supabase
        .from("blocked_profiles")
        .delete()
        .eq("id", blockId)
        .eq("user_profile_id", userProfileId);
      if (error) throw error;
      setBlockedUsers((list) => list.filter((b) => b.id !== blockId));
      toast.success(`${name || "Profile"} unblocked`);
    } catch (err) {
      console.error("Unblock failed:", err);
      toast.error("Could not unblock. Please try again.");
    }
  }

  async function loadBlockedUsers() {
    // Wait for profile to be loaded
    if (!userProfileId) {
      toast.error("Loading profile... Please try again in a moment.");
      return;
    }

    setLoadingBlocked(true);
    try {
      console.log("Fetching blocked users for profile ID:", userProfileId);

      const { data, error } = await supabase
        .from("blocked_profiles")
        .select(
          `
        id,
        blocked_at,
        fictional_profiles (
          id,
          display_name,
          image_url
        )
      `,
        )
        .eq("user_profile_id", userProfileId)
        .order("blocked_at", { ascending: false });

      if (error) throw error;

      setBlockedUsers(data || []);

      if (!data || data.length === 0) {
        console.log("You haven't blocked anyone yet.");
      }
    } catch (err) {
      console.error("Blocked users error:", err);
      toast.error("Failed to load blocked users: " + err.message);
    } finally {
      setLoadingBlocked(false);
    }
  }

  async function loadReports() {
    if (!userProfileId) {
      toast.error("User profile not loaded");
      return;
    }

    setLoadingReports(true);
    try {
      const { data, error } = await supabase
        .from("reports")
        .select(
          `
        id,
        reason,
        status,
        reported_at,
        fictional_profiles (
          display_name,
          image_url
        )
      `,
        )
        .eq("reporter_profile_id", userProfileId)
        .order("reported_at", { ascending: false });

      if (error) throw error;

      setReports(data || []);
    } catch (err) {
      console.error("Reports error:", err);
      toast.error("Failed to load reports");
    } finally {
      setLoadingReports(false);
    }
  }

  // Auto‑fetch blocked users and reports once the userProfileId is available
  useEffect(() => {
    if (userProfileId) {
      loadBlockedUsers();
      loadReports();
    }
  }, [userProfileId]);

  // Fetch gallery photos from Supabase
  const fetchGalleryPhotos = async () => {
    if (!userProfileId) return;

    try {
      const { data, error } = await supabase
        .from("user_gallery_photos")
        .select("*")
        .eq("user_profile_id", userProfileId)
        .order("display_order", { ascending: true });

      if (error) throw error;
      setGalleryPhotos(data || []);
    } catch (err) {
      console.error("Error fetching gallery photos:", err);
    }
  };

  // Upload gallery photo
  const handleGalleryUpload = async (file) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be less than 5MB");
      return;
    }

    if (galleryPhotos.length >= 12) {
      toast.error("Maximum 12 photos allowed");
      return;
    }

    setUploadingGallery(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) throw new Error("Not authenticated");

      const fileExt = file.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `gallery-photos/${userProfileId}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("Chat-images")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("Chat-images")
        .getPublicUrl(filePath);

      const { data: inserted, error: dbError } = await supabase
        .from("user_gallery_photos")
        .insert({
          user_profile_id: userProfileId,
          image_url: urlData.publicUrl,
          display_order: galleryPhotos.length,
        })
        .select()
        .single();

      if (dbError) throw dbError;

      setGalleryPhotos((prev) => [...prev, inserted]);
      toast.success("Photo added to gallery!");
    } catch (err) {
      console.error("Upload error:", err);
      toast.error("Failed to upload photo");
    } finally {
      setUploadingGallery(false);
    }
  };

  // Delete gallery photo
  const deleteGalleryPhoto = async (photoId, index) => {
    if (!confirm("Are you sure you want to delete this photo?")) return;

    try {
      const { error } = await supabase
        .from("user_gallery_photos")
        .delete()
        .eq("id", photoId);

      if (error) throw error;

      // Remove from state
      setGalleryPhotos((prev) => prev.filter((_, i) => i !== index));
      toast.success("Photo deleted");
    } catch (err) {
      console.error("Delete error:", err);
      toast.error("Failed to delete photo");
    }
  };

  // Set a gallery photo as profile picture
  const setAsProfilePicture = async (imageUrl) => {
    try {
      const { error } = await supabase
        .from("user_profiles")
        .update({ profile_img: imageUrl })
        .eq("user_id", profile.authUserId);

      if (error) throw error;

      setProfile((prev) => ({ ...prev, profilePicture: imageUrl }));
      toast.success("Profile picture updated!");
    } catch (err) {
      console.error("Set profile picture error:", err);
      toast.error("Failed to update profile picture");
    }
  };

  const openSentGallery = async () => {
    setGalleryOpen(true);
    if (sentImages.length < sentImagesTotal) {
      setGalleryLoading(true);
      await fetchSentImages(500);
      setGalleryLoading(false);
    }
  };

  // Open a sent image in the preview modal
  const handleImageClick = (image) => {
    setSelectedImage(image);
    setIsImageModalOpen(true);
  };

  const profileSelectFields = [
    { label: "Height", field: "height", options: HEIGHT_OPTIONS },
    { label: "Body type", field: "bodyType", options: BODY_TYPE_OPTIONS },
    {
      label: "Marital status",
      field: "maritalStatus",
      options: MARITAL_STATUS_OPTIONS,
    },
    { label: "Hair color", field: "hairColor", options: HAIR_COLOR_OPTIONS },
    { label: "Eye color", field: "eyeColor", options: EYE_COLOR_OPTIONS },
    {
      label: "Transportation",
      field: "transportation",
      options: TRANSPORTATION_OPTIONS,
    },
    { label: "Tattoo", field: "tattoo", options: TATTOO_OPTIONS },
    { label: "Piercing", field: "piercing", options: PIERCING_OPTIONS },
    { label: "Smoker", field: "smoker", options: SMOKING_OPTIONS },
  ];

  const relationshipGoalOptions = [
    { key: "longterm", label: "Long-term", Icon: Heart },
    { key: "casual", label: "Casual dating", Icon: Coffee },
    { key: "marriage", label: "Marriage", Icon: Gem },
  ];

  const openGalleryPicker = () =>
    document.getElementById("gallery-photo-input")?.click();

  if (loading) {
    return (
      <div className="bg-[#fffafc] min-h-screen pt-16 flex items-center justify-center">
        <LoveSpinner size="large" color="#a95f78" />
      </div>
    );
  }

  return (
    <>
      <Toaster position="top-right" />
      {galleryOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4"
          onClick={() => setGalleryOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="All sent images"
        >
          <div
            className="bg-white rounded-3xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div>
                <h2 className="text-lg font-serif font-semibold text-gray-900">
                  Sent images
                </h2>
                <p className="text-sm text-gray-500">
                  {sentImagesTotal} photos shared in conversations
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGalleryOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-6">
              {galleryLoading ? (
                <div className="flex justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {sentImages.map((image) => (
                    <button
                      type="button"
                      key={image.id}
                      className="relative aspect-square rounded-xl overflow-hidden group"
                      onClick={() => handleImageClick(image)}
                    >
                      <img
                        src={image.url}
                        alt="Sent image"
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute bottom-1.5 left-1.5 text-[11px] text-white bg-black/50 rounded-full px-2 py-0.5">
                        {new Date(image.date).toLocaleDateString()}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {isImageModalOpen && selectedImage && (
        <ImageModal
          image={selectedImage}
          onClose={() => {
            setIsImageModalOpen(false);
            setSelectedImage(null);
          }}
        />
      )}

      <main className="min-h-screen pt-16 bg-[#fffafc] text-gray-900">
        {/* Hero */}
        <section
          className="relative overflow-hidden"
          style={{ background: HERO_BACKGROUND }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
            <p className="text-xs uppercase tracking-[0.2em] text-[#f2d0a9] font-semibold mb-2">
              Account
            </p>
            <h1 className="text-3xl sm:text-4xl font-serif font-semibold text-white">
              Settings
            </h1>
            <p className="mt-2 text-white/65 text-sm sm:text-base max-w-xl">
              Update your profile, photos, privacy and password.
            </p>
          </div>
        </section>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16">
          {/* Mobile tab row */}
          <div className="lg:hidden sticky top-16 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 bg-[#fffafc]/95 backdrop-blur border-b border-gray-200/60">
            <nav
              className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              aria-label="Settings sections"
            >
              {SETTINGS_TABS.map((tab) => {
                const { id, label } = tab;
                const Icon = tab.Icon;
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleTabClick(id)}
                    aria-current={active ? "page" : undefined}
                    className={`shrink-0 inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-medium border transition ${
                      active
                        ? "text-white border-transparent shadow-md"
                        : "bg-white text-gray-700 border-gray-200 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b]"
                    }`}
                    style={
                      active ? { backgroundImage: PRIMARY_GRADIENT } : undefined
                    }
                  >
                    <Icon className="w-4 h-4" aria-hidden />
                    {label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="grid lg:grid-cols-[240px_minmax(0,1fr)] gap-6 xl:gap-8 pt-6 sm:pt-8">
            {/* Desktop sidebar */}
            <aside className="hidden lg:block">
              <div className={`${CARD} !p-3 sticky top-24`}>
                <nav className="space-y-1" aria-label="Settings sections">
                  {SETTINGS_TABS.map((tab) => {
                    const { id, label } = tab;
                    const Icon = tab.Icon;
                    const active = activeTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleTabClick(id)}
                        aria-current={active ? "page" : undefined}
                        className={`w-full h-12 px-4 rounded-2xl flex items-center gap-3 text-sm font-medium text-left transition ${
                          active
                            ? "text-white shadow-md"
                            : "text-gray-600 hover:bg-[#8b4b6b]/5 hover:text-[#8b4b6b]"
                        }`}
                        style={
                          active
                            ? { backgroundImage: PRIMARY_GRADIENT }
                            : undefined
                        }
                      >
                        <Icon className="w-5 h-5" aria-hidden />
                        {label}
                      </button>
                    );
                  })}
                </nav>
              </div>
            </aside>

            {/* Content */}
            <div className="min-w-0">
              {/* Profile Tab */}
              {activeTab === "profile" && (
                <div className="grid xl:grid-cols-3 gap-6">
                  <div className="xl:col-span-2 space-y-6 min-w-0">
                    {/* Profile picture */}
                    <section className={CARD}>
                      <SectionHeading
                        title="Profile picture"
                        description="JPG, PNG or WebP, up to 5MB."
                      />
                      <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6">
                        <div className="relative shrink-0">
                          <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-full overflow-hidden border-4 border-white shadow-xl ring-4 ring-[#8b4b6b]/10 cursor-pointer group relative">
                            <img
                              src={profileImageSrc}
                              alt="Profile picture"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              onError={(e) => {
                                e.currentTarget.onerror = null; // prevent infinite loop
                                e.currentTarget.src = DefaultAvatar;
                              }}
                              onClick={() => setActiveImage(profileImageSrc)}
                            />

                            {uploading && (
                              <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center">
                                <Loader2
                                  className="w-9 h-9 text-white animate-spin"
                                  aria-hidden
                                />
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploading}
                            className="absolute bottom-1 right-1 w-11 h-11 rounded-full flex items-center justify-center text-white shadow-lg border-2 border-white transition hover:scale-105 disabled:opacity-50"
                            style={{ backgroundImage: PRIMARY_GRADIENT }}
                            title="Change profile picture"
                            aria-label="Change profile picture"
                          >
                            <Pencil className="w-5 h-5" aria-hidden />
                          </button>

                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) =>
                              handleProfilePictureUpload(e.target.files?.[0])
                            }
                          />
                        </div>

                        <div className="text-center sm:text-left">
                          <p className="text-sm text-gray-600 max-w-sm">
                            Tap your photo to view it full size, or upload a new
                            one.
                          </p>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploading}
                            className={`${BTN_SECONDARY} mt-4 h-11 px-5 inline-flex items-center gap-2 text-sm font-medium disabled:opacity-50`}
                          >
                            <ImagePlus className="w-4 h-4" aria-hidden />
                            {uploading ? "Uploading..." : "Upload new photo"}
                          </button>
                        </div>
                      </div>
                    </section>

                    {/* Photo gallery */}
                    <section className={CARD}>
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
                        <SectionHeading
                          title="Photo gallery"
                          description={`Add up to 12 photos to your profile. ${galleryPhotos.length}/12 used.`}
                          className="!mb-0"
                        />
                        <button
                          type="button"
                          onClick={openGalleryPicker}
                          disabled={uploadingGallery}
                          className={`${BTN_PRIMARY} h-11 px-5 text-sm inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-50`}
                          style={{ backgroundImage: PRIMARY_GRADIENT }}
                        >
                          {uploadingGallery ? (
                            <Loader2
                              className="w-4 h-4 animate-spin"
                              aria-hidden
                            />
                          ) : (
                            <Plus className="w-4 h-4" aria-hidden />
                          )}
                          {uploadingGallery ? "Uploading..." : "Add photo"}
                        </button>
                        <input
                          id="gallery-photo-input"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) =>
                            handleGalleryUpload(e.target.files?.[0])
                          }
                        />
                      </div>

                      {galleryPhotos.length === 0 ? (
                        <div className="text-center py-12 px-4 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                          <Images
                            className="w-12 h-12 mx-auto text-gray-300 mb-3"
                            aria-hidden
                          />
                          <p className="text-gray-700 font-medium">
                            No photos yet
                          </p>
                          <p className="text-sm text-gray-500 mt-1">
                            Use "Add photo" to upload your first one.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                          {galleryPhotos.map((photo, index) => (
                            <div
                              key={photo.id || index}
                              className="relative group rounded-2xl overflow-hidden aspect-square bg-gray-100 shadow-sm ring-1 ring-black/5"
                            >
                              <img
                                src={photo.image_url}
                                alt={`Gallery photo ${index + 1}`}
                                className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-300"
                                onClick={() => setActiveImage(photo.image_url)}
                              />

                              {photo.image_url === profile.profilePicture && (
                                <span className="absolute top-2 left-2 bg-white/90 text-[#683039] text-xs font-semibold px-2 py-1 rounded-full shadow-sm">
                                  Profile
                                </span>
                              )}

                              <div className="absolute bottom-2 right-2 flex gap-1.5 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAsProfilePicture(photo.image_url)
                                  }
                                  className="w-10 h-10 rounded-full bg-white/90 text-[#683039] flex items-center justify-center shadow hover:bg-white transition"
                                  title="Set as profile picture"
                                  aria-label="Set as profile picture"
                                >
                                  <UserRound className="w-4 h-4" aria-hidden />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    deleteGalleryPhoto(photo.id, index)
                                  }
                                  className="w-10 h-10 rounded-full bg-red-500/90 text-white flex items-center justify-center shadow hover:bg-red-600 transition"
                                  title="Delete photo"
                                  aria-label="Delete photo"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden />
                                </button>
                              </div>
                            </div>
                          ))}

                          {galleryPhotos.length < 12 && (
                            <button
                              type="button"
                              onClick={openGalleryPicker}
                              className="aspect-square rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 hover:bg-[#8b4b6b]/5 hover:border-[#8b4b6b]/40 transition flex flex-col items-center justify-center gap-2 text-gray-500 hover:text-[#8b4b6b]"
                            >
                              <Plus className="w-7 h-7" aria-hidden />
                              <span className="text-xs font-medium">
                                Add photo
                              </span>
                            </button>
                          )}
                        </div>
                      )}
                    </section>

                    {/* Basic information */}
                    <section className={CARD}>
                      <SectionHeading
                        title="Basic information"
                        description="How you appear to other members."
                      />
                      <div className="space-y-5">
                        <div>
                          <label
                            htmlFor="settings-display-name"
                            className={LABEL}
                          >
                            Display name
                          </label>
                          <input
                            id="settings-display-name"
                            type="text"
                            value={profile.displayName}
                            onChange={(e) =>
                              setProfile((p) => ({
                                ...p,
                                displayName: e.target.value,
                              }))
                            }
                            className={INPUT}
                            placeholder="Enter a username"
                          />
                        </div>

                        <div>
                          <label htmlFor="settings-email" className={LABEL}>
                            Email address
                          </label>
                          <div className="relative">
                            <Mail
                              className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                              aria-hidden
                            />
                            <input
                              id="settings-email"
                              type="email"
                              value={profile.email}
                              readOnly
                              className={`${INPUT} pl-10 text-gray-500 cursor-default`}
                            />
                          </div>
                          <p className="text-xs text-gray-500 mt-1.5">
                            Your sign-in email. It can't be changed here.
                          </p>
                        </div>

                        <div>
                          <label htmlFor="settings-bio" className={LABEL}>
                            Bio
                          </label>
                          <textarea
                            id="settings-bio"
                            value={profile.bio}
                            onChange={(e) =>
                              setProfile((p) => ({ ...p, bio: e.target.value }))
                            }
                            className={`${TEXTAREA} min-h-[120px] resize-none`}
                            placeholder="Tell others about yourself..."
                            maxLength={500}
                          />
                          <div className="flex justify-between gap-3 text-xs text-gray-500 mt-1.5">
                            <span>Briefly describe yourself</span>
                            <span>{profile.bio?.length || 0}/500</span>
                          </div>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-5">
                          <div>
                            <label htmlFor="settings-age" className={LABEL}>
                              Age
                            </label>
                            <input
                              id="settings-age"
                              type="number"
                              min="18"
                              max="100"
                              value={profile.age}
                              onChange={(e) =>
                                setProfile((p) => ({
                                  ...p,
                                  age: e.target.value,
                                }))
                              }
                              className={INPUT}
                            />
                          </div>
                          <div>
                            <label htmlFor="settings-city" className={LABEL}>
                              Location
                            </label>
                            <input
                              id="settings-city"
                              type="text"
                              value={profile.city}
                              onChange={(e) =>
                                setProfile((p) => ({
                                  ...p,
                                  city: e.target.value,
                                }))
                              }
                              className={INPUT}
                              placeholder="City, State"
                            />
                          </div>
                        </div>

                        {/* Interests */}
                        <Collapsible
                          title="Interests"
                          open={showInterests}
                          onToggle={() => setShowInterests((o) => !o)}
                        >
                          <div className="flex flex-wrap gap-2">
                            {INTEREST_OPTIONS.map((interest) => {
                              const checked =
                                profile.interests.includes(interest);

                              return (
                                <label
                                  key={interest}
                                  className={`inline-flex items-center gap-2 min-h-10 px-4 rounded-full border text-sm cursor-pointer transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[#8b4b6b]/15 ${
                                    checked
                                      ? "bg-[#8b4b6b]/10 border-[#8b4b6b]/40 text-[#683039] font-medium"
                                      : "bg-white border-gray-200 text-gray-700 hover:border-[#8b4b6b]/30"
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    className="sr-only"
                                    checked={checked}
                                    onChange={() =>
                                      setProfile((p) => {
                                        const exists =
                                          p.interests.includes(interest);
                                        return {
                                          ...p,
                                          interests: exists
                                            ? p.interests.filter(
                                                (i) => i !== interest,
                                              )
                                            : [...p.interests, interest],
                                        };
                                      })
                                    }
                                  />
                                  {checked && (
                                    <Check className="w-4 h-4" aria-hidden />
                                  )}
                                  <span>{interest}</span>
                                </label>
                              );
                            })}
                          </div>
                        </Collapsible>

                        {/* Personal information */}
                        <Collapsible
                          title="Personal information"
                          open={showPersonal}
                          onToggle={() => setShowPersonal((o) => !o)}
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {profileSelectFields.map(
                              ({ label, field, options }) => (
                                <div key={field}>
                                  <label
                                    htmlFor={`settings-${field}`}
                                    className={LABEL}
                                  >
                                    {label}
                                  </label>
                                  <select
                                    id={`settings-${field}`}
                                    value={profile[field]}
                                    onChange={(e) =>
                                      setProfile((p) => ({
                                        ...p,
                                        [field]: e.target.value,
                                      }))
                                    }
                                    className={SELECT}
                                  >
                                    {options.map((opt, idx) => (
                                      <option key={`${opt}-${idx}`} value={opt}>
                                        {opt || "Please select"}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              ),
                            )}
                          </div>
                        </Collapsible>

                        {/* Matching preferences */}
                        <div className="pt-6 border-t border-gray-100">
                          <h3 className="text-base font-semibold text-gray-900 mb-4">
                            Matching preferences
                          </h3>
                          <div className="grid sm:grid-cols-2 gap-5">
                            <div>
                              <span className={LABEL}>Age range</span>
                              <div className="flex items-center gap-3">
                                <input
                                  type="number"
                                  aria-label="Minimum age"
                                  value={profile.minAgePreference}
                                  min="18"
                                  max="100"
                                  onChange={(e) =>
                                    setProfile((p) => ({
                                      ...p,
                                      minAgePreference: e.target.value,
                                    }))
                                  }
                                  className={`${INPUT} min-w-0`}
                                />
                                <span className="text-sm text-gray-500 shrink-0">
                                  to
                                </span>
                                <input
                                  type="number"
                                  aria-label="Maximum age"
                                  value={profile.maxAgePreference}
                                  min="18"
                                  max="100"
                                  onChange={(e) =>
                                    setProfile((p) => ({
                                      ...p,
                                      maxAgePreference: e.target.value,
                                    }))
                                  }
                                  className={`${INPUT} min-w-0`}
                                />
                              </div>
                            </div>
                            <div>
                              <label
                                htmlFor="settings-distance"
                                className={LABEL}
                              >
                                Distance
                              </label>
                              <select
                                id="settings-distance"
                                className={SELECT}
                                value={profile.maxDistanceKm}
                                onChange={(e) =>
                                  setProfile((p) => ({
                                    ...p,
                                    maxDistanceKm: e.target.value,
                                  }))
                                }
                              >
                                <option value="10 miles">10 miles</option>
                                <option value="25 miles">25 miles</option>
                                <option value="50 miles">50 miles</option>
                                <option value="100 miles">100 miles</option>
                                <option value="Anywhere">Anywhere</option>
                              </select>
                            </div>
                          </div>

                          <div className="mt-5">
                            <span className={LABEL}>Relationship goals</span>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              {relationshipGoalOptions.map((goal) => {
                                const selected =
                                  profile.relationshipGoals.includes(goal.key);
                                const GoalIcon = goal.Icon;

                                return (
                                  <label
                                    key={goal.key}
                                    className={`flex items-center gap-3 min-h-12 px-4 py-3 rounded-2xl border cursor-pointer transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[#8b4b6b]/15 ${
                                      selected
                                        ? "bg-[#8b4b6b]/10 border-[#8b4b6b]/40 text-[#683039]"
                                        : "bg-white border-gray-200 text-gray-700 hover:border-[#8b4b6b]/30"
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={selected}
                                      onChange={() =>
                                        setProfile((p) => {
                                          const exists =
                                            p.relationshipGoals.includes(
                                              goal.key,
                                            );
                                          return {
                                            ...p,
                                            relationshipGoals: exists
                                              ? p.relationshipGoals.filter(
                                                  (g) => g !== goal.key,
                                                )
                                              : [
                                                  ...p.relationshipGoals,
                                                  goal.key,
                                                ],
                                          };
                                        })
                                      }
                                      className="h-5 w-5 rounded accent-[#8b4b6b] shrink-0"
                                    />
                                    <GoalIcon
                                      className="w-4 h-4 shrink-0"
                                      aria-hidden
                                    />
                                    <span className="text-sm font-medium">
                                      {goal.label}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Looking for */}
                        <Collapsible
                          title="I'm looking for"
                          open={showLookingFor}
                          onToggle={() => setShowLookingFor((o) => !o)}
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label
                                htmlFor="settings-looking-gender"
                                className={LABEL}
                              >
                                Gender
                              </label>
                              <select
                                id="settings-looking-gender"
                                value={profile.lookingGender || ""}
                                onChange={(e) =>
                                  setProfile((p) => ({
                                    ...p,
                                    lookingGender: e.target.value,
                                  }))
                                }
                                className={SELECT}
                              >
                                <option value="">Please select</option>
                                {GENDER_OPTIONS.map((g) => (
                                  <option key={g || "empty"} value={g}>
                                    {g || "Please select"}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label
                                htmlFor="settings-looking-state"
                                className={LABEL}
                              >
                                State
                              </label>
                              {loadingStates ? (
                                <div className="h-12 rounded-2xl bg-gray-100 animate-pulse px-4 flex items-center text-sm text-gray-500">
                                  Loading states...
                                </div>
                              ) : (
                                <select
                                  id="settings-looking-state"
                                  value={profile.lookingState || ""}
                                  onChange={(e) =>
                                    setProfile((p) => ({
                                      ...p,
                                      lookingState: e.target.value,
                                    }))
                                  }
                                  className={SELECT}
                                >
                                  <option value="">All states</option>
                                  {availableStates.map((state) => (
                                    <option key={state} value={state}>
                                      {state}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          </div>
                        </Collapsible>

                        {/* Save */}
                        <div className="sticky bottom-0 z-10 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 px-5 sm:px-6 py-4 mt-6 bg-white/95 backdrop-blur border-t border-gray-100 rounded-b-3xl flex justify-end">
                          <button
                            type="button"
                            onClick={saveProfile}
                            disabled={loading}
                            className={`${BTN_PRIMARY} h-12 px-8 w-full sm:w-auto inline-flex items-center justify-center gap-2 disabled:opacity-60`}
                            style={{ backgroundImage: PRIMARY_GRADIENT }}
                          >
                            {loading ? (
                              <>
                                <Loader2
                                  className="w-5 h-5 animate-spin"
                                  aria-hidden
                                />
                                Saving...
                              </>
                            ) : (
                              "Save changes"
                            )}
                          </button>
                        </div>
                      </div>
                    </section>
                  </div>

                  {/* Sent images */}
                  <div className="min-w-0">
                    <section className={`${CARD} xl:sticky xl:top-24`}>
                      <div className="flex items-start justify-between gap-3 mb-1">
                        <h2 className="text-lg font-serif font-semibold text-gray-900">
                          Sent images
                        </h2>
                        <span className="text-xs font-medium text-gray-500 bg-gray-100 rounded-full px-2.5 py-1 shrink-0">
                          {sentImagesTotal} photos
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mb-4">
                        Images you've shared in conversations.
                      </p>

                      {sentImages.length === 0 ? (
                        <p className="text-sm text-gray-500 text-center py-8 bg-gray-50 rounded-2xl">
                          No images sent yet.
                        </p>
                      ) : (
                        <div className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-3 gap-2.5">
                          {sentImages.slice(0, SENT_PREVIEW_COUNT).map((image) => (
                            <button
                              type="button"
                              key={image.id}
                              className="relative aspect-square rounded-xl overflow-hidden group"
                              onClick={() => handleImageClick(image)}
                            >
                              <img
                                src={image.url}
                                alt={`Sent to ${image.recipient}`}
                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                              <div className="absolute bottom-1.5 left-1.5 right-1.5 text-left text-white text-[11px] leading-tight opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                <div className="truncate">
                                  To: {image.recipient}
                                </div>
                                <div className="opacity-75">
                                  {new Date(image.date).toLocaleDateString()}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}

                      {sentImagesTotal > SENT_PREVIEW_COUNT && (
                        <button
                          type="button"
                          onClick={openSentGallery}
                          className={`${BTN_SECONDARY} w-full mt-4 h-11 text-sm font-medium`}
                        >
                          View all images
                        </button>
                      )}
                    </section>
                  </div>
                </div>
              )}

              {/* Privacy Tab */}
              {activeTab === "privacy" && (
                <div className="space-y-6">
                  <section className={CARD}>
                    <SectionHeading
                      title="Profile visibility"
                      description="Control who can see your profile and activity."
                    />
                    <div className="divide-y divide-gray-100">
                      <ToggleRow
                        title="Show me in discovery"
                        checked={privacy.discovery}
                        onChange={() => togglePrivacy("discovery")}
                      />
                      <ToggleRow
                        title="Show last active status"
                        checked={privacy.showLastActive}
                        onChange={() => togglePrivacy("showLastActive")}
                      />
                    </div>
                  </section>

                  <section className={CARD}>
                    <SectionHeading
                      title="Safety"
                      description="Review the profiles you've blocked or reported."
                    />
                    <div className="grid sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        className={`${BTN_SECONDARY} h-12 px-4 inline-flex items-center justify-center gap-2 text-sm font-medium`}
                        onClick={() => {
                          (loadBlockedUsers(), setShowBlocked(true));
                        }}
                      >
                        <Ban className="w-4 h-4" aria-hidden />
                        Blocked users ({blockedUsers.length})
                      </button>

                      <button
                        type="button"
                        className={`${BTN_SECONDARY} h-12 px-4 inline-flex items-center justify-center gap-2 text-sm font-medium`}
                        onClick={() => {
                          (loadReports(), setShowReports(true));
                        }}
                      >
                        <Flag className="w-4 h-4" aria-hidden />
                        Report history ({reports.length})
                      </button>
                    </div>
                  </section>

                  {showBlocked && (
                    <Modal
                      title="Blocked users"
                      onClose={() => setShowBlocked(false)}
                    >
                      {loadingBlocked ? (
                        <div className="flex justify-center py-8">
                          <LoveSpinner size="small" />
                        </div>
                      ) : blockedUsers.length === 0 ? (
                        <p className="text-center text-gray-500 py-8">
                          You haven't blocked anyone.
                        </p>
                      ) : (
                        blockedUsers.map((block) => (
                          <div
                            key={block.id}
                            className="flex items-center justify-between gap-3 p-3 bg-gray-50 rounded-2xl"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={
                                  block.fictional_profiles?.image_url ||
                                  DefaultAvatar
                                }
                                className="w-10 h-10 rounded-full object-cover shrink-0"
                                alt={block.fictional_profiles?.display_name}
                              />
                              <div className="min-w-0">
                                <p className="font-medium text-gray-900 truncate">
                                  {block.fictional_profiles?.display_name}
                                </p>
                                <p className="text-xs text-gray-500">
                                  Blocked on{" "}
                                  {new Date(
                                    block.blocked_at,
                                  ).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                unblockUser(
                                  block.id,
                                  block.fictional_profiles?.display_name,
                                )
                              }
                              className="shrink-0 h-10 px-4 rounded-2xl border border-gray-200 bg-white text-sm font-medium text-red-600 hover:border-red-200 hover:bg-red-50 transition"
                            >
                              Unblock
                            </button>
                          </div>
                        ))
                      )}
                    </Modal>
                  )}

                  {showReports && (
                    <Modal
                      title="Report history"
                      onClose={() => setShowReports(false)}
                    >
                      {loadingReports ? (
                        <div className="flex justify-center py-8">
                          <LoveSpinner size="small" />
                        </div>
                      ) : reports.length === 0 ? (
                        <p className="text-center text-gray-500 py-8">
                          You haven't reported anyone.
                        </p>
                      ) : (
                        reports.map((report) => (
                          <div
                            key={report.id}
                            className="p-4 bg-gray-50 rounded-2xl space-y-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={
                                  report.fictional_profiles?.image_url ||
                                  DefaultAvatar
                                }
                                className="w-10 h-10 rounded-full object-cover shrink-0"
                                alt={report.fictional_profiles?.display_name}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="font-medium text-gray-900 truncate">
                                  {report.fictional_profiles?.display_name}
                                </p>
                                <p className="text-xs text-gray-500">
                                  Reported on{" "}
                                  {new Date(
                                    report.reported_at,
                                  ).toLocaleDateString()}
                                </p>
                              </div>
                              {report.status && (
                                <span
                                  className={`shrink-0 inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                    report.status === "pending"
                                      ? "bg-amber-100 text-amber-800"
                                      : report.status === "reviewed"
                                        ? "bg-green-100 text-green-700"
                                        : "bg-gray-200 text-gray-700"
                                  }`}
                                >
                                  {report.status.charAt(0).toUpperCase() +
                                    report.status.slice(1)}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-700 break-words">
                              <span className="font-semibold">Reason:</span>{" "}
                              {report.reason}
                            </p>
                          </div>
                        ))
                      )}
                    </Modal>
                  )}

                  {/* Data rights (hidden, simulated actions) */}
                  <section className={`${CARD} hidden`}>
                    <SectionHeading title="Your data" />
                    <div className="grid sm:grid-cols-3 gap-3">
                      <button
                        type="button"
                        className={`${BTN_SECONDARY} h-12 px-4 inline-flex items-center justify-center gap-2 text-sm font-medium`}
                        onClick={() => downloadReceipt("user-data")}
                      >
                        <Download className="w-4 h-4" aria-hidden />
                        Download data
                      </button>
                      <button
                        type="button"
                        className={`${BTN_SECONDARY} h-12 px-4 inline-flex items-center justify-center gap-2 text-sm font-medium`}
                        onClick={() => downloadReceipt("backup-settings")}
                      >
                        <Archive className="w-4 h-4" aria-hidden />
                        Backup settings
                      </button>
                      <button
                        type="button"
                        className="h-12 px-4 rounded-2xl border border-red-200 bg-white text-red-600 hover:bg-red-50 inline-flex items-center justify-center gap-2 text-sm font-medium transition"
                        onClick={confirmDeleteAccount}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden />
                        Delete account
                      </button>
                    </div>
                  </section>
                </div>
              )}

              {/* Notifications Tab */}
              {activeTab === "notifications" && (
                <div className="space-y-6">
                  <section className={CARD}>
                    <SectionHeading
                      title="Email notifications"
                      description="Choose which emails we send you. Changes save straight away."
                    />
                    <div className="divide-y divide-gray-100">
                      {[
                        {
                          kind: "messages",
                          title: "New messages",
                          description: "When someone sends you a message",
                        },
                        {
                          kind: "likes",
                          title: "Profile likes",
                          description:
                            "When someone likes your profile while you're away",
                        },
                      ].map((row) => (
                        <ToggleRow
                          key={row.kind}
                          title={row.title}
                          description={row.description}
                          checked={emailPrefs[row.kind]}
                          onChange={() =>
                            emailPrefsLoaded &&
                            savingPref === null &&
                            toggleEmailPref(row.kind)
                          }
                        />
                      ))}
                    </div>
                    {!emailPrefsLoaded && (
                      <p className="text-sm text-gray-500 mt-4">
                        Loading your email settings…
                      </p>
                    )}
                  </section>
                </div>
              )}

              {/* Security Tab */}
              {activeTab === "security" && (
                <section className={CARD}>
                  <SectionHeading
                    title="Password"
                    description="Change the password you use to sign in."
                  />

                  {checkingAuth ? (
                    <p className="text-sm text-gray-500">
                      Loading security settings...
                    </p>
                  ) : provider === "google" ? (
                    <div className="rounded-2xl bg-gray-50 p-5">
                      <p className="text-sm text-gray-600 mb-4">
                        You signed in with Google. Manage your password in your
                        Google account.
                      </p>
                      <a
                        href="https://myaccount.google.com/security"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${BTN_PRIMARY} h-12 px-6 inline-flex items-center justify-center gap-2 w-full sm:w-auto`}
                        style={{ backgroundImage: PRIMARY_GRADIENT }}
                      >
                        Go to Google security
                        <ExternalLink className="w-4 h-4" aria-hidden />
                      </a>
                    </div>
                  ) : (
                    <form action="" className="space-y-5 max-w-md">
                      <div>
                        <label
                          htmlFor="settings-current-password"
                          className={LABEL}
                        >
                          Current password
                        </label>
                        <input
                          id="settings-current-password"
                          type="password"
                          name="old_password"
                          autoComplete="current-password"
                          className={INPUT}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="settings-new-password"
                          className={LABEL}
                        >
                          New password
                        </label>
                        <input
                          id="settings-new-password"
                          type="password"
                          name="new_password"
                          autoComplete="new-password"
                          className={INPUT}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                        />
                        <p className="text-xs text-gray-500 mt-1.5">
                          At least 8 characters.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="settings-confirm-password"
                          className={LABEL}
                        >
                          Confirm new password
                        </label>
                        <input
                          id="settings-confirm-password"
                          type="password"
                          name="confirm_password"
                          autoComplete="new-password"
                          className={INPUT}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                        />
                      </div>

                      <button
                        type="submit"
                        className={`${BTN_PRIMARY} h-12 px-8 w-full sm:w-auto disabled:opacity-60`}
                        style={{ backgroundImage: PRIMARY_GRADIENT }}
                        onClick={handleChangePassword}
                        disabled={loading}
                      >
                        {loading ? "Saving..." : "Update password"}
                      </button>
                    </form>
                  )}
                </section>
              )}
            </div>
          </div>
        </div>

        {activeImage && (
          <div
            className="fixed inset-0 bg-black/90 flex items-center justify-center z-[60] p-4"
            onClick={() => setActiveImage(null)}
          >
            <button
              type="button"
              className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition"
              aria-label="Close"
            >
              <X className="w-5 h-5" aria-hidden />
            </button>
            <img
              src={activeImage || "No image yet"}
              alt="Full size"
              className="max-w-full max-h-[85vh] rounded-2xl object-contain"
            />
          </div>
        )}
      </main>

      <SiteFooter />
    </>
  );
}

const HERO_BACKGROUND =
  "radial-gradient(circle at 85% 15%, rgba(247, 209, 170, 0.25), transparent 45%), linear-gradient(135deg, #20070d 0%, #4a1c25 55%, #683039 100%)";
const PRIMARY_GRADIENT =
  "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)";

const CARD =
  "rounded-3xl bg-white border border-gray-200/70 shadow-[0_8px_30px_rgba(50,20,35,0.06)] p-5 sm:p-6";
const BTN_PRIMARY =
  "rounded-2xl text-white font-semibold shadow-md hover:shadow-lg active:scale-[0.98] transition";
const BTN_SECONDARY =
  "rounded-2xl border border-gray-200 bg-white text-gray-700 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] transition";
const FIELD_BASE =
  "w-full rounded-2xl bg-gray-50 border border-transparent px-4 text-gray-900 placeholder:text-gray-400 outline-none transition focus:bg-white focus:border-[#8b4b6b]/30 focus:ring-4 focus:ring-[#8b4b6b]/10";
const INPUT = `${FIELD_BASE} h-12`;
const SELECT = `${FIELD_BASE} h-12 pr-10`;
const TEXTAREA = `${FIELD_BASE} py-3`;
const LABEL = "block text-sm font-medium text-gray-700 mb-1.5";

const SETTINGS_TABS = [
  { id: "profile", label: "Profile", Icon: User },
  { id: "privacy", label: "Privacy & Safety", Icon: Shield },
  { id: "notifications", label: "Notifications", Icon: Bell },
  { id: "security", label: "Security", Icon: Lock },
];

function SectionHeading({ title, description, className = "" }) {
  return (
    <div className={`mb-5 ${className}`}>
      <h2 className="text-xl sm:text-2xl font-serif font-semibold text-gray-900">
        {title}
      </h2>
      {description && (
        <p className="text-sm text-gray-500 mt-1">{description}</p>
      )}
    </div>
  );
}

function Collapsible({ title, open, onToggle, children }) {
  return (
    <div className="border border-gray-200/80 rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full min-h-12 flex justify-between items-center gap-3 px-4 py-3 bg-gray-50 hover:bg-[#8b4b6b]/5 text-gray-900 font-semibold text-sm sm:text-base text-left transition-colors"
      >
        <span>{title}</span>
        <ChevronDown
          className={`w-5 h-5 text-gray-500 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open && <div className="p-4 bg-white">{children}</div>}
    </div>
  );
}

function SwitchTrack() {
  return (
    <>
      <span className="block h-7 w-12 rounded-full bg-gray-300 transition peer-checked:bg-[#8b4b6b] peer-focus-visible:ring-4 peer-focus-visible:ring-[#8b4b6b]/20" />
      <span className="pointer-events-none absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
    </>
  );
}

function ToggleRow({ title, description, checked, onChange }) {
  return (
    <label className="flex items-center justify-between gap-4 py-3 min-h-12 cursor-pointer">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-gray-900">{title}</span>
        {description && (
          <span className="block text-sm text-gray-500 mt-0.5">
            {description}
          </span>
        )}
      </span>
      <span className="relative inline-flex shrink-0">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          onChange={onChange}
        />
        <SwitchTrack />
      </span>
    </label>
  );
}

function InlineToggle({ label, checked, onChange }) {
  return (
    <label className="inline-flex items-center gap-2.5 min-h-10 cursor-pointer">
      <span className="relative inline-flex shrink-0">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          onChange={onChange}
        />
        <SwitchTrack />
      </span>
      <span className="text-sm text-gray-700">{label}</span>
    </label>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-[60] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[85vh] flex flex-col shadow-2xl">
        <div className="px-5 sm:px-6 py-4 border-b border-gray-100 flex justify-between items-center gap-3">
          <h3 className="text-lg font-serif font-semibold text-gray-900">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-3">
          {children}
        </div>
      </div>
    </div>
  );
}
