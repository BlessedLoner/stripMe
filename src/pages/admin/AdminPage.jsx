import { useEffect, useState, useRef } from "react";
import { supabase } from "../../lib/supabaseClient";
import { authFetch } from "../../lib/authFetch";
import { API_URL } from "../../lib/payments";
import LocationInput from "../../components/LocationInput";
import {
  Heart,
  Globe2,
  Shuffle,
  Plus,
  Search,
  X,
  Trash2,
  UserRound,
  MapPin,
  Image as ImageIcon,
  RotateCcw,
  Pencil,
  Loader2,
  Sparkles,
  Lock,
  Upload,
  HeartHandshake,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import AdminLayout, {
  Badge,
  EmptyState,
  ErrorBanner,
  FormSection,
  LoadingState,
  Modal,
  Pagination,
} from "./AdminLayout";
import {
  PRIMARY_GRADIENT,
  cardCls,
  dangerBtnCls,
  inputCls,
  labelCls,
  primaryBtnCls,
  readOnlyCls,
  secondaryBtnCls,
  segmentCls,
  textareaCls,
} from "./adminUi";

// Interest Options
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

// List of supported countries
const COUNTRIES = [
  { name: "United States", code: "US" },
  { name: "United Kingdom", code: "GB" },
  { name: "Canada", code: "CA" },
  { name: "Australia", code: "AU" },
  { name: "South Africa", code: "ZA" },
];

// Profile status options (from enum)
const STATUS_OPTIONS = ["active", "inactive", "pending"];

// Same choices as the operator Profile Studio
const GENDERS = ["Female", "Male", "Non-binary"];
const LOOKING_FOR = ["Woman", "Man", "Non-binary", "Any"];
const BODY_TYPES = ["Slim", "Average", "Athletic", "Curvy", "Plus size"];
const HAIR_COLORS = ["Black", "Brown", "Blonde", "Red", "Dark blonde", "Grey", "Other"];
const EYE_COLORS = ["Brown", "Blue", "Green", "Hazel", "Grey", "Other"];
const MARITAL_STATUSES = [
  "Single",
  "Divorced",
  "Widowed",
  "Married",
  "Relationship",
  "Living together",
  "Living apart together",
];
const TRANSPORTATION = [
  "Car",
  "Moped",
  "Bicycle",
  "Motorbike",
  "None",
  "Public transport",
  "Scooter",
  "Taxi",
];
const RELATIONSHIP_GOALS = [
  { value: "longterm", label: "Long-term" },
  { value: "casual", label: "Casual dating" },
  { value: "marriage", label: "Marriage" },
];
const AGE_CHOICES = Array.from({ length: 82 }, (_, i) => i + 18);

// Keep an older saved value visible even if it is not in today's list
const withCurrent = (list, value) =>
  value && !list.includes(value) ? [value, ...list] : list;

const EMPTY_PROFILE = {
  display_name: "",
  name: "",
  age: "",
  gender: "",
  bio: "",
  about: "",
  location_latitude: "",
  location_longitude: "",
  photos: [],
  profile_status: "active",
  state: "",
  image_url: "",
  country: "",
  city: "",
  height: "",
  body_type: "",
  hair_color: "",
  eye_color: "",
  tattoo: false,
  piercing: false,
  smoker: false,
  relationship: "",
  interests: [],
  marital_status: "",
  transportation: "",
  looking_for: "",
  looking_min_age: "",
  looking_max_age: "",
  relationship_goals: [],
};

export default function AdminPage() {
  // State
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState("US");
  const [showDeleted, setShowDeleted] = useState(false);
  const [searchQuery, setSearchQuery] = useState(""); // NEW: Search state

  // Likes state
  const [likes, setLikes] = useState([]);
  const [likesLoading, setLikesLoading] = useState(false);
  const [selectedLikeCountry, setSelectedLikeCountry] = useState("US");
  const [showLikesCountryModal, setShowLikesCountryModal] = useState(false);
  const [showLikesDetailsModal, setShowLikesDetailsModal] = useState(false);

  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);

  // Add these states at the top with your other states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const limit = 20; // Profiles per page

  // State Neighbors state
  const [showStateNeighborsModal, setShowStateNeighborsModal] = useState(false);
  const [neighborCountryStates, setNeighborCountryStates] = useState([]);

  const [neighborCountry, setNeighborCountry] = useState("");
  const [neighborState, setNeighborState] = useState("");
  const [neighborStates, setNeighborStates] = useState([]);
  const [selectedNeighbors, setSelectedNeighbors] = useState([]);
  const [searchNeighbor, setSearchNeighbor] = useState("");
  const [savingNeighbors, setSavingNeighbors] = useState(false);

  // Private photos state
  const [privatePhotos, setPrivatePhotos] = useState([]);
  const [privatePhotosInput, setPrivatePhotosInput] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [tempPhotoUrls, setTempPhotoUrls] = useState([]);
  const [privatePhotosLoaded, setPrivatePhotosLoaded] = useState(true);
  const [uploadingMain, setUploadingMain] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [nameCheck, setNameCheck] = useState(null); // null | "checking" | {available, valid}
  const fileInputRef = useRef(null);
  const mainPhotoRef = useRef(null);
  const galleryRef = useRef(null);
  const editingNameRef = useRef("");

  // Form state
  const [formData, setFormData] = useState({ ...EMPTY_PROFILE });

  const [photosInput, setPhotosInput] = useState("");

  // Fetch all profiles on mount
  useEffect(() => {
    fetchProfiles();
  }, []);

  useEffect(() => {
    async function loadStates() {
      const { data, error } = await supabase
        .from("states")
        .select("*")
        .eq("country_code", formData.country)
        .order("state_name");

      if (!error) {
        setStates(data || []);
      }
    }

    if (formData.country) {
      loadStates();
    } else {
      setStates([]);
    }
  }, [formData.country]);

  useEffect(() => {
    async function loadCities() {
      const selectedState = states.find((s) => s.state_name === formData.state);

      if (!selectedState) return;

      const { data, error } = await supabase
        .from("cities")
        .select("*")
        .eq("state_id", selectedState.id)
        .order("city_name");

      if (!error) {
        setCities(data || []);
      }
    }

    if (formData.state) {
      loadCities();
    } else {
      setCities([]);
    }
  }, [formData.state, states]);

  // Load neighbor states when country changes
  useEffect(() => {
    if (!neighborCountry) {
      setNeighborCountryStates([]);
      return;
    }

    loadNeighborCountryStates();
  }, [neighborCountry]);

  async function loadNeighborCountryStates() {
    const { data } = await supabase
      .from("states")
      .select("*")
      .eq("country_code", neighborCountry)
      .order("state_name");

    setNeighborCountryStates(data || []);
  }

  async function loadNeighborStates() {
    // Load every state in this country
    const { data: allStates, error } = await supabase
      .from("states")
      .select("*")
      .eq("country_code", neighborCountry)
      .order("state_name");

    if (error) {
      console.error(error);
      return;
    }

    // Remove the selected state itself
    const availableStates = neighborCountryStates.filter(
      (state) => state.id !== neighborState,
    );

    setNeighborStates(availableStates);

    // Load existing neighbors
    const { data: existing } = await supabase
      .from("state_neighbors")
      .select("neighbor_state_id")
      .eq("state_id", neighborState);

    setSelectedNeighbors(
      existing ? existing.map((row) => row.neighbor_state_id) : [],
    );
  }

  useEffect(() => {
    if (!neighborState) {
      setNeighborStates([]);
      setSelectedNeighbors([]);
      return;
    }

    loadNeighborStates();
  }, [neighborState]);

  async function saveNeighbors() {
    if (!neighborState) {
      alert("Please select a state.");
      return;
    }

    try {
      setSavingNeighbors(true);

      // Delete current neighbors
      const { error: deleteError } = await supabase
        .from("state_neighbors")
        .delete()
        .eq("state_id", neighborState);

      if (deleteError) throw deleteError;

      if (selectedNeighbors.length > 0) {
        const rows = [];

        for (const neighborId of selectedNeighbors) {
          // Texas -> Oklahoma
          rows.push({
            state_id: neighborState,
            neighbor_state_id: neighborId,
          });

          // Oklahoma -> Texas
          rows.push({
            state_id: neighborId,
            neighbor_state_id: neighborState,
          });
        }

        const uniqueRows = [
          ...new Map(
            rows.map((row) => [
              `${row.state_id}-${row.neighbor_state_id}`,
              row,
            ]),
          ).values(),
        ];

        const { error: insertError } = await supabase
          .from("state_neighbors")
          .upsert(uniqueRows);

        if (insertError) throw insertError;
      }

      setShowStateNeighborsModal(false);

      setNeighborState("");
      setSelectedNeighbors([]);
      setSearchNeighbor("");

      alert("State neighbors saved successfully.");
    } catch (err) {
      console.error("Save neighbors failed:", err);
      alert("Unable to save state neighbors.");
    } finally {
      setSavingNeighbors(false);
    }
  }
  // Not ended yet

  // Load all profiles (including deleted) from Supabase
  // async function fetchProfiles() {
  //   setLoading(true);
  //   setError(null);
  //   try {
  //     const { data, error } = await supabase
  //       .from("fictional_profiles")
  //       .select("*")
  //       .order("created_at", { ascending: false });

  //     if (error) throw error;
  //     setProfiles(data || []);
  //   } catch (err) {
  //     console.error("Error fetching profiles:", err);
  //     setError(err.message || "Failed to load profiles");
  //   } finally {
  //     setLoading(false);
  //   }
  // }

  // Load profiles with pagination, search, and country filter
  async function fetchProfiles(page = 1, search = "") {
    setLoading(true);
    setError(null);
    setIsSearching(!!search);

    try {
      let query = supabase
        .from("fictional_profiles")
        .select("*", { count: "exact" })
        .eq("is_deleted", showDeleted) // Active or Deleted tab
        .eq("country", selectedCountry) // ✅ ADD THIS: Filter by selected country
        .order("created_at", { ascending: false });

      // Apply search if provided
      if (search && search.trim().length >= 2) {
        const term = search.trim();
        query = query.or(
          `display_name.ilike.%${term}%,name.ilike.%${term}%,bio.ilike.%${term}%,about.ilike.%${term}%,city.ilike.%${term}%,state.ilike.%${term}%`,
        );
        // For search, get all results (no pagination limit)
        const { data, error, count } = await query;
        if (error) throw error;
        setProfiles(data || []);
        setTotalCount(count || 0);
        setTotalPages(1);
        setLoading(false);
        return;
      }

      // Paginate non-search queries
      const from = (page - 1) * limit;
      const to = from + limit - 1;
      query = query.range(from, to);

      const { data, error, count } = await query;
      if (error) throw error;

      setProfiles(data || []);
      setTotalCount(count || 0);
      setTotalPages(Math.ceil((count || 0) / limit));
    } catch (err) {
      console.error("Error fetching profiles:", err);
      setError(err.message || "Failed to load profiles");
    } finally {
      setLoading(false);
      setIsSearching(false);
    }
  }

  // Fetch private photos for a fictional profile
  async function fetchPrivatePhotos(profileId) {
    if (!profileId) return;
    setPrivatePhotosLoaded(false);
    try {
      const { data, error } = await supabase
        .from("fictional_private_photos")
        .select("*")
        .eq("fictional_profile_id", profileId)
        .order("display_order", { ascending: true });

      if (error) throw error;
      setPrivatePhotos(data || []);

      const urls = (data || []).map((p) => p.image_url);

      setTempPhotoUrls(urls);

      setPrivatePhotosInput(urls.join(", "));
      setPrivatePhotosLoaded(true);
    } catch (err) {
      console.error("Error fetching private photos:", err);
    }
  }

  // Filter profiles: by country + active/deleted status + search query
  const filteredProfiles = profiles.filter((profile) => {
    const countryMatch = profile.country === selectedCountry;
    const statusMatch = showDeleted
      ? profile.is_deleted === true
      : !profile.is_deleted;

    // Search match: check display_name, name, bio, about, city, state
    let searchMatch = true;
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      const displayName = (profile.display_name || "").toLowerCase();
      const name = (profile.name || "").toLowerCase();
      const bio = (profile.bio || "").toLowerCase();
      const about = (profile.about || "").toLowerCase();
      const city = (profile.city || "").toLowerCase();
      const state = (profile.state || "").toLowerCase();

      searchMatch =
        displayName.includes(query) ||
        name.includes(query) ||
        bio.includes(query) ||
        about.includes(query) ||
        city.includes(query) ||
        state.includes(query);
    }

    return countryMatch && statusMatch && searchMatch;
  });

  // Handle search with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.trim().length >= 2 || searchQuery === "") {
        const page = searchQuery.trim().length >= 2 ? 1 : currentPage;
        fetchProfiles(page, searchQuery);
        if (searchQuery.trim().length >= 2) {
          setCurrentPage(1);
        }
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery, selectedCountry]); // ✅ ADD selectedCountry as dependency

  // Refetch when the country or the Active/Deleted tab changes
  useEffect(() => {
    if (selectedCountry) {
      setCurrentPage(1); // Reset to page 1
      fetchProfiles(1, searchQuery);
    }
  }, [selectedCountry, showDeleted]); // ✅ Runs when country or tab changes

  // Handle form input changes
  function handleInputChange(e) {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  // Handle photos array as comma‑separated string
  function handlePhotosChange(e) {
    const value = e.target.value;
    setPhotosInput(value);
    const arr = value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setFormData((prev) => ({ ...prev, photos: arr }));
  }

  // Handle private photos input change
  function handlePrivatePhotosChange(e) {
    const value = e.target.value;
    setPrivatePhotosInput(value);
    const urls = value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setTempPhotoUrls(urls);
  }

  // Upload a single photo to Supabase Storage
  async function uploadPrivatePhoto(file, folder = "private-photos") {
    if (!file) return null;

    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
    const filePath = `${folder}/${fileName}`;

    const { error: uploadError, data } = await supabase.storage
      .from("Chat-images")
      .upload(filePath, file);

    if (uploadError) {
      console.error("Upload error:", uploadError);
      return null;
    }

    const { data: urlData } = supabase.storage
      .from("Chat-images")
      .getPublicUrl(filePath);

    return urlData.publicUrl;
  }

  // Handle file upload for private photos
  async function handleFileUpload(e) {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setUploadingPhoto(true);
    try {
      const newUrls = [];
      for (const file of files) {
        const url = await uploadPrivatePhoto(file);
        if (url) newUrls.push(url);
      }

      const allUrls = [...tempPhotoUrls, ...newUrls];
      setTempPhotoUrls(allUrls);
      setPrivatePhotosInput(allUrls.join(", "));
    } catch (err) {
      console.error("Upload error:", err);
      alert("Failed to upload photos");
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  // Upload the main profile photo
  async function handleMainPhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMain(true);
    try {
      const url = await uploadPrivatePhoto(file, "profile-photos");
      if (!url) throw new Error("upload failed");
      setFormData((prev) => ({ ...prev, image_url: url }));
    } catch {
      setError("Could not upload the main photo. Please try again.");
    } finally {
      setUploadingMain(false);
      if (mainPhotoRef.current) mainPhotoRef.current.value = "";
    }
  }

  // Upload extra gallery photos
  async function handleGalleryUpload(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingGallery(true);
    try {
      const urls = [];
      for (const file of files) {
        const url = await uploadPrivatePhoto(file, "profile-photos");
        if (url) urls.push(url);
      }
      if (urls.length < files.length) {
        setError("Some gallery photos could not be uploaded.");
      }
      setFormData((prev) => {
        const photos = [...new Set([...(prev.photos || []), ...urls])];
        setPhotosInput(photos.join(", "));
        return { ...prev, photos };
      });
    } finally {
      setUploadingGallery(false);
      if (galleryRef.current) galleryRef.current.value = "";
    }
  }

  function removeGalleryPhoto(url) {
    setFormData((prev) => {
      const photos = (prev.photos || []).filter((u) => u !== url);
      setPhotosInput(photos.join(", "));
      return { ...prev, photos };
    });
  }

  function toggleGoal(value) {
    setFormData((prev) => {
      const goals = prev.relationship_goals || [];
      return {
        ...prev,
        relationship_goals: goals.includes(value)
          ? goals.filter((g) => g !== value)
          : [...goals, value],
      };
    });
  }

  // Remove a private photo from the list
  function removePrivatePhoto(index) {
    const newUrls = [...tempPhotoUrls];
    newUrls.splice(index, 1);
    setTempPhotoUrls(newUrls);
    setPrivatePhotosInput(newUrls.join(", "));
  }

  // Reset form to empty/default state
  function resetForm() {
    setFormData({ ...EMPTY_PROFILE, country: selectedCountry });
    setPhotosInput("");
    setPrivatePhotos([]);
    setPrivatePhotosInput("");
    setTempPhotoUrls([]);
    setPrivatePhotosLoaded(true);
    setNameCheck(null);
    editingNameRef.current = "";
    setEditingId(null);
  }

  // Open modal for creating a new profile
  function openCreateModal() {
    resetForm();
    setFormData((prev) => ({ ...prev, country: selectedCountry }));
    setModalOpen(true);
  }

  // Open modal for editing an existing profile
  async function openEditModal(profile) {
    setEditingId(profile.id);
    setFormData({
      display_name: profile.display_name || "",
      name: profile.name || "",
      age: profile.age?.toString() || "",
      gender: profile.gender || "",
      bio: profile.bio || "",
      about: profile.about || "",
      location_latitude: profile.location_latitude?.toString() || "",
      location_longitude: profile.location_longitude?.toString() || "",
      photos: profile.photos || [],
      profile_status: profile.profile_status || "active",
      state: profile.state || "",
      image_url: profile.image_url || "",
      country: profile.country || "",
      city: profile.city || "",
      height: profile.height?.toString() || "",
      hair_color: profile.hair_color || "",
      eye_color: profile.eye_color || "",
      tattoo: profile.tattoo || false,
      piercing: profile.piercing || false,
      smoker: profile.smoker || false,
      relationship: profile.relationship || "",
      interests: profile.interests?.join(", ") || "",
      body_type: profile.body_type || "",
      marital_status: profile.marital_status || "",
      transportation: profile.transportation || "",
      looking_for: profile.looking_for || "",
      looking_min_age: profile.looking_min_age?.toString() || "",
      looking_max_age: profile.looking_max_age?.toString() || "",
      relationship_goals: profile.relationship_goals || [],
    });
    editingNameRef.current = profile.display_name || "";
    setNameCheck(null);
    setPhotosInput((profile.photos || []).join(", "));

    // Fetch existing private photos
    await fetchPrivatePhotos(profile.id);

    setModalOpen(true);
  }

  // Close modal
  function closeModal() {
    setModalOpen(false);
    resetForm();
  }

  // Everything the API needs, in the shape the Profile Studio uses
  function buildPayload() {
    const interests =
      typeof formData.interests === "string"
        ? formData.interests.split(",").map((i) => i.trim()).filter(Boolean)
        : formData.interests || [];
    const body = {
      data: {
        ...formData,
        display_name: formData.display_name.trim(),
        name: formData.name.trim(),
        interests,
        photos: formData.photos || [],
        relationship_goals: formData.relationship_goals || [],
      },
    };
    // Only replace private photos when they loaded correctly
    if (!editingId || privatePhotosLoaded) body.private_photos = tempPhotoUrls;
    return body;
  }

  async function saveProfile() {
    if (!formData.display_name.trim()) {
      setError("Username is required");
      return;
    }
    if (nameCheck && nameCheck !== "checking" && !nameCheck.available) {
      setError("This username is already taken. Choose another one.");
      return;
    }

    setActionLoading(true);
    setError(null);
    try {
      const url = editingId
        ? `${API_URL}/admin/fictional-profiles/${editingId}`
        : `${API_URL}/admin/fictional-profiles`;
      const res = await authFetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        const list = Array.isArray(result.errors) ? result.errors : [];
        throw new Error(
          list.length > 1
            ? list.join(" ")
            : result.error || "Could not save the profile.",
        );
      }

      closeModal();
      fetchProfiles(currentPage, searchQuery);
      if (result.warning) setError(result.warning);
    } catch (err) {
      console.error("Save profile error:", err);
      setError(err.message || "Could not save the profile.");
    } finally {
      setActionLoading(false);
    }
  }

  // Soft delete profile
  async function deleteProfile(id) {
    if (!window.confirm("Are you sure you want to delete this profile?"))
      return;

    setActionLoading(true);
    setError(null);
    try {
      const { error } = await supabase
        .from("fictional_profiles")
        .update({ is_deleted: true })
        .eq("id", id);

      if (error) throw error;
      fetchProfiles();
    } catch (err) {
      console.error("Delete error:", err);
      setError(err.message || "Failed to delete profile");
    } finally {
      setActionLoading(false);
    }
  }

  // Restore soft deleted profile
  async function restoreProfile(id) {
    if (!window.confirm("Restore this profile to active list?")) return;

    setActionLoading(true);
    setError(null);
    try {
      const { error } = await supabase
        .from("fictional_profiles")
        .update({ is_deleted: false })
        .eq("id", id);

      if (error) throw error;
      fetchProfiles();
    } catch (err) {
      console.error("Restore error:", err);
      setError(err.message || "Failed to restore profile");
    } finally {
      setActionLoading(false);
    }
  }

  // Submit handler
  function handleSubmit(e) {
    e.preventDefault();
    saveProfile();
  }

  // Check the username is free (and valid) as it is typed
  useEffect(() => {
    if (!modalOpen) return undefined;
    const name = formData.display_name.trim();
    if (!name || (editingId && name === editingNameRef.current)) {
      setNameCheck(null);
      return undefined;
    }
    setNameCheck("checking");
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ name });
        if (editingId) params.set("profile_id", editingId);
        const res = await authFetch(
          `${API_URL}/admin/fictional-profiles/check-name?${params}`,
        );
        const result = await res.json().catch(() => ({}));
        if (!cancelled) setNameCheck(res.ok ? result : null);
      } catch {
        if (!cancelled) setNameCheck(null);
      }
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [formData.display_name, modalOpen, editingId]);

  // ---------- Likes functions ----------
  async function fetchLikesForCountry(countryCode) {
    setLikesLoading(true);
    try {
      const { data, error } = await supabase
        .from("likes")
        .select(
          `
  id,
  created_at,
  user_profiles:user_id!inner (
    id,
    display_name
  ),
  fictional_profiles:profile_id!inner (
    id,
    display_name,
    image_url,
    country
  )
`,
        )
        .eq("profile_id.country", countryCode)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setLikes(data || []);
    } catch (err) {
      console.error("Error fetching likes:", err);
      setError(err.message);
    } finally {
      setLikesLoading(false);
    }
  }

  function openLikesCountryModal() {
    setShowLikesCountryModal(true);
  }

  async function openLikesDetailsModal(countryCode) {
    setSelectedLikeCountry(countryCode);
    setShowLikesCountryModal(false);
    await fetchLikesForCountry(countryCode);
    setShowLikesDetailsModal(true);
  }

  // ---------- End Likes functions ----------

  const countryName = COUNTRIES.find((c) => c.code === selectedCountry)?.name;
  const heroGhostBtn =
    "inline-flex items-center justify-center gap-2 h-11 px-4 rounded-2xl border border-white/15 bg-white/10 text-sm font-medium text-white transition hover:bg-white/20";

  return (
    <AdminLayout
      eyebrow="Admin · Profiles"
      title={`${countryName || "Profiles"}${showDeleted ? " · Deleted" : ""}`}
      subtitle="Create, edit and organise the profiles shown in each country."
      actions={
        !showDeleted && (
          <>
            <button onClick={openLikesCountryModal} className={heroGhostBtn}>
              <Heart className="w-4 h-4" />
              View likes
            </button>

            <button
              onClick={() => setShowStateNeighborsModal(true)}
              className={heroGhostBtn}
            >
              <Globe2 className="w-4 h-4" />
              State neighbours
            </button>

            <button
              onClick={async () => {
                const confirmed = window.confirm(
                  "🔄 This will shuffle all profiles randomly.\n\n" +
                    "Current page 1 profiles will be moved to the back,\n" +
                    "and deeper profiles will come to the front.\n\n" +
                    "Continue?",
                );
                if (!confirmed) return;

                try {
                  // Get all active profiles
                  const { data: profiles, error: fetchError } = await supabase
                    .from("fictional_profiles")
                    .select("id")
                    .eq("is_deleted", false);

                  if (fetchError) throw fetchError;

                  if (!profiles || profiles.length === 0) {
                    alert("No profiles found to shuffle.");
                    return;
                  }

                  // Shuffle using Fisher-Yates algorithm
                  for (let i = profiles.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [profiles[i], profiles[j]] = [profiles[j], profiles[i]];
                  }

                  // Update each profile with new shuffle_order
                  let updated = 0;
                  for (let i = 0; i < profiles.length; i++) {
                    const { error: updateError } = await supabase
                      .from("fictional_profiles")
                      .update({ shuffle_order: i + 1 })
                      .eq("id", profiles[i].id);

                    if (!updateError) updated++;
                  }

                  alert(`✅ Successfully shuffled ${updated} profiles!`);

                  // Refresh the page
                  window.location.reload();
                } catch (err) {
                  console.error("❌ Shuffle error:", err);
                  alert("❌ Failed to shuffle: " + err.message);
                }
              }}
              className={heroGhostBtn}
            >
              <Shuffle className="w-4 h-4" />
              Shuffle
            </button>

            <button
              onClick={openCreateModal}
              className={primaryBtnCls}
              style={PRIMARY_GRADIENT}
            >
              <Plus className="w-4 h-4" />
              Add profile
            </button>
          </>
        )
      }
      heroExtra={
        <div className="flex gap-1 overflow-x-auto -mx-1 px-1 pb-1">
          {COUNTRIES.map((country) => (
            <button
              key={country.code}
              onClick={() => setSelectedCountry(country.code)}
              className={`inline-flex items-center h-10 px-4 rounded-xl text-sm font-medium whitespace-nowrap transition ${
                selectedCountry === country.code
                  ? "bg-white text-[#683039] shadow-sm"
                  : "text-white/70 hover:text-white hover:bg-white/10"
              }`}
            >
              {country.name}
            </button>
          ))}
        </div>
      }
    >
      {/* Toolbar: search + active/deleted */}
      <div className={`${cardCls} p-3 sm:p-4 mb-6`}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name, bio, city or state…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`search-input ${inputCls} pl-11 pr-11`}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="inline-flex self-start sm:self-auto rounded-2xl bg-gray-50 p-1 gap-1">
            <button
              onClick={() => setShowDeleted(false)}
              className={segmentCls(!showDeleted)}
            >
              Active
            </button>
            <button
              onClick={() => setShowDeleted(true)}
              className={segmentCls(showDeleted)}
            >
              <Trash2 className="w-4 h-4 mr-1.5" />
              Deleted
            </button>
          </div>
        </div>
      </div>

      {/* Search results count */}
      {searchQuery && (
        <p className="mb-4 text-sm text-gray-600">
          Found <span className="font-semibold">{totalCount}</span> profile
          {totalCount !== 1 ? "s" : ""} matching “{searchQuery}”
        </p>
      )}

      {/* Error message */}
      {error && <ErrorBanner onDismiss={() => setError(null)}>{error}</ErrorBanner>}

      {/* Loading indicator */}
      {loading && (
        <div className={cardCls}>
          <LoadingState label="Loading profiles…" />
        </div>
      )}

      {/* Profiles grid */}
      {!loading &&
        (filteredProfiles.length === 0 ? (
          <div className={cardCls}>
            <EmptyState
              icon={searchQuery ? Search : UserRound}
              title={
                searchQuery
                  ? `No profiles match “${searchQuery}”`
                  : showDeleted
                    ? `No deleted profiles for ${countryName}`
                    : "No active profiles yet"
              }
            >
              {!searchQuery &&
                !showDeleted &&
                "Use “Add profile” to create the first one for this country."}
            </EmptyState>
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {filteredProfiles.map((profile) => (
              <article
                key={profile.id}
                className={`${cardCls} overflow-hidden flex flex-col transition hover:-translate-y-0.5 hover:shadow-[0_14px_40px_rgba(50,20,35,0.10)]`}
              >
                <div className="relative aspect-[4/3] bg-gradient-to-br from-[#f7f2f5] to-[#f9efe3]">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <ImageIcon className="w-8 h-8 text-[#8b4b6b]/30" />
                  </div>
                  {profile.image_url && (
                    <img
                      src={profile.image_url}
                      alt={profile.display_name}
                      className="relative w-full h-full object-cover"
                      onError={(e) => (e.target.style.display = "none")}
                    />
                  )}
                  {profile.profile_status && (
                    <span className="absolute top-3 left-3">
                      <Badge
                        tone={
                          profile.profile_status === "active"
                            ? "green"
                            : profile.profile_status === "pending"
                              ? "amber"
                              : "neutral"
                        }
                        className="shadow-sm"
                      >
                        {profile.profile_status}
                      </Badge>
                    </span>
                  )}
                </div>
                <div className="p-4 sm:p-5 flex flex-col flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-lg font-semibold text-gray-900 truncate">
                      {profile.display_name}
                    </h2>
                    {profile.age != null && (
                      <Badge tone="plum">{profile.age}</Badge>
                    )}
                  </div>
                  <p className="mt-1 flex items-start gap-1.5 text-sm text-gray-500">
                    <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
                    <span className="min-w-0 break-words">
                      {profile.city && `${profile.city}, `}
                      {profile.state && `${profile.state}, `}
                      {profile.country}
                    </span>
                  </p>
                  <div className="mt-auto pt-4 flex gap-2">
                    {showDeleted ? (
                      <button
                        onClick={() => restoreProfile(profile.id)}
                        disabled={actionLoading}
                        className={`${secondaryBtnCls} flex-1 h-10`}
                      >
                        <RotateCcw className="w-4 h-4" />
                        Restore
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => openEditModal(profile)}
                          disabled={actionLoading}
                          className={`${secondaryBtnCls} flex-1 h-10`}
                        >
                          <Pencil className="w-4 h-4" />
                          Edit
                        </button>
                        <button
                          onClick={() => deleteProfile(profile.id)}
                          disabled={actionLoading}
                          className={`${dangerBtnCls} h-10`}
                          aria-label={`Delete ${profile.display_name}`}
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ))}

      {/* Pagination */}
      {!loading && !searchQuery && totalPages > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPrev={() => {
            setCurrentPage((p) => Math.max(1, p - 1));
            fetchProfiles(currentPage - 1, searchQuery);
          }}
          onNext={() => {
            setCurrentPage((p) => Math.min(totalPages, p + 1));
            fetchProfiles(currentPage + 1, searchQuery);
          }}
          onPage={(pageNum) => {
            setCurrentPage(pageNum);
            fetchProfiles(pageNum, searchQuery);
          }}
        />
      )}

      {/* Show total count */}
      {!loading && (
        <p className="text-center text-sm text-gray-500 mt-4">
          {searchQuery
            ? `Found ${totalCount} profile${totalCount !== 1 ? "s" : ""} matching "${searchQuery}"`
            : `Showing ${profiles.length} of ${totalCount} profiles`}
        </p>
      )}

      {/* Modal for Create/Edit with Private Photos */}
      {modalOpen && (
        <Modal
          title={editingId ? "Edit profile" : "Create new profile"}
          icon={editingId ? Pencil : Plus}
          onClose={closeModal}
          maxWidth="max-w-4xl"
          footer={
            <>
              <button
                type="button"
                onClick={closeModal}
                className={secondaryBtnCls}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="admin-profile-form"
                disabled={actionLoading}
                className={primaryBtnCls}
                style={PRIMARY_GRADIENT}
              >
                {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                {actionLoading
                  ? "Saving..."
                  : editingId
                    ? "Update"
                    : "Create"}
              </button>
            </>
          }
        >
          {error && (
            <ErrorBanner onDismiss={() => setError(null)}>{error}</ErrorBanner>
          )}
          <form
            id="admin-profile-form"
            onSubmit={handleSubmit}
            className="space-y-5"
          >
            {/* Basic info */}
            <FormSection title="Basic info" icon={UserRound}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Username *</label>
                  <input
                    type="text"
                    name="display_name"
                    value={formData.display_name}
                    onChange={handleInputChange}
                    required
                    maxLength={30}
                    autoComplete="off"
                    className={inputCls}
                  />
                  <p className="text-xs mt-1.5 flex items-center gap-1 min-h-[1rem]">
                    {nameCheck === "checking" ? (
                      <span className="text-gray-500 inline-flex items-center gap-1">
                        <Loader2 className="w-3 h-3 animate-spin" /> Checking...
                      </span>
                    ) : nameCheck && !nameCheck.available ? (
                      <span className="text-red-600 inline-flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> This username is taken.
                      </span>
                    ) : nameCheck && !nameCheck.valid ? (
                      <span className="text-red-600 inline-flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Use 3-30 letters, numbers, _ . or -
                      </span>
                    ) : nameCheck ? (
                      <span className="text-emerald-600 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Available
                      </span>
                    ) : (
                      <span className="text-gray-400">
                        Letters, numbers, _ . - only. Must be unique.
                      </span>
                    )}
                  </p>
                </div>
                <div>
                  <label className={labelCls}>Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Age *</label>
                  <input
                    type="number"
                    name="age"
                    value={formData.age}
                    onChange={handleInputChange}
                    required
                    min="18"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Gender</label>
                  <select
                    name="gender"
                    value={formData.gender || ""}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option value="">Select gender</option>
                    {withCurrent(GENDERS, formData.gender).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Status</label>
                  <select
                    name="profile_status"
                    value={formData.profile_status}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status.charAt(0).toUpperCase() + status.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Relationship</label>
                  <input
                    type="text"
                    name="relationship"
                    value={formData.relationship}
                    onChange={handleInputChange}
                    className={inputCls}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelCls}>Bio *</label>
                  <textarea
                    name="bio"
                    rows="2"
                    value={formData.bio}
                    onChange={handleInputChange}
                    className={textareaCls}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelCls}>About</label>
                  <textarea
                    name="about"
                    rows="3"
                    value={formData.about}
                    onChange={handleInputChange}
                    className={textareaCls}
                  />
                </div>
              </div>
            </FormSection>

            {/* Location */}
            <FormSection
              title="Location"
              icon={MapPin}
              description="Pick a country, then a state and city. Coordinates come from the selected city."
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Country */}
                <div>
                  <label className={labelCls}>Country *</label>
                  <select
                    name="country"
                    value={formData.country}
                    onChange={(e) => {
                      handleInputChange(e);

                      setFormData((prev) => ({
                        ...prev,
                        state: "",
                        city: "",
                        location_latitude: "",
                        location_longitude: "",
                      }));
                    }}
                    required
                    className={inputCls}
                  >
                    <option value="">Select country</option>

                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* State */}
                {formData.country && (
                  <div>
                    <label className={labelCls}>State</label>

                    <select
                      value={formData.state || ""}
                      onChange={(e) => {
                        setFormData((prev) => ({
                          ...prev,
                          state: e.target.value,
                          city: "",
                          location_latitude: "",
                          location_longitude: "",
                        }));
                      }}
                      className={inputCls}
                    >
                      <option value="">Select state</option>

                      {states.map((state) => (
                        <option key={state.id} value={state.state_name}>
                          {state.state_name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* City */}
                {formData.state && (
                  <div>
                    <label className={labelCls}>City</label>

                    <select
                      value={
                        cities.find((c) => c.city_name === formData.city)?.id ??
                        ""
                      }
                      onChange={(e) => {
                        const selectedCity = cities.find(
                          (c) => String(c.id) === e.target.value,
                        );

                        setFormData((prev) => ({
                          ...prev,

                          // save REAL city name
                          city: selectedCity?.city_name || "",

                          // save lat/lng
                          location_latitude: selectedCity?.latitude || "",

                          location_longitude: selectedCity?.longitude || "",
                        }));
                      }}
                      className={inputCls}
                    >
                      <option value="">Select city</option>

                      {cities.map((city) => (
                        <option key={city.id} value={city.id}>
                          {city.city_name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Preview */}
              <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    value={formData.state || ""}
                    readOnly
                    className={readOnlyCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={formData.city || ""}
                    readOnly
                    className={readOnlyCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Latitude
                  </label>
                  <input
                    type="text"
                    value={formData.location_latitude || ""}
                    readOnly
                    className={readOnlyCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Longitude
                  </label>
                  <input
                    type="text"
                    value={formData.location_longitude || ""}
                    readOnly
                    className={readOnlyCls}
                  />
                </div>
              </div>
            </FormSection>

            {/* Appearance */}
            <FormSection title="Appearance & lifestyle" icon={Sparkles}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Body type</label>
                  <select
                    name="body_type"
                    value={formData.body_type || ""}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option value="">Not set</option>
                    {withCurrent(BODY_TYPES, formData.body_type).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Height</label>
                  <select
                    name="height"
                    value={formData.height || ""}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option value="">Select height</option>
                    {formData.height &&
                      (Number(formData.height) < 60 || Number(formData.height) > 90) && (
                        <option value={formData.height}>{formData.height} in</option>
                      )}

                    {Array.from({ length: 31 }, (_, i) => {
                      const totalInches = i + 60; // 5'0 = 60 inches

                      const feet = Math.floor(totalInches / 12);
                      const inches = totalInches % 12;

                      return (
                        <option key={totalInches} value={totalInches}>
                          {feet}' {inches}"
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Hair colour</label>
                  <select
                    name="hair_color"
                    value={formData.hair_color || ""}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option value="">Not set</option>
                    {withCurrent(HAIR_COLORS, formData.hair_color).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Eye colour</label>
                  <select
                    name="eye_color"
                    value={formData.eye_color || ""}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option value="">Not set</option>
                    {withCurrent(EYE_COLORS, formData.eye_color).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Marital status</label>
                  <select
                    name="marital_status"
                    value={formData.marital_status || ""}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option value="">Not set</option>
                    {withCurrent(MARITAL_STATUSES, formData.marital_status).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Transportation</label>
                  <select
                    name="transportation"
                    value={formData.transportation || ""}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option value="">Not set</option>
                    {withCurrent(TRANSPORTATION, formData.transportation).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Lifestyle */}
              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  { name: "tattoo", label: "Tattoo" },
                  { name: "piercing", label: "Piercing" },
                  { name: "smoker", label: "Smoker" },
                ].map((opt) => (
                  <label
                    key={opt.name}
                    className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl border text-sm cursor-pointer transition ${
                      formData[opt.name]
                        ? "border-[#8b4b6b]/40 bg-[#8b4b6b]/10 text-[#683039]"
                        : "border-gray-200 bg-white text-gray-700 hover:border-[#8b4b6b]/30"
                    }`}
                  >
                    <input
                      type="checkbox"
                      name={opt.name}
                      checked={formData[opt.name]}
                      onChange={handleInputChange}
                      className="w-4 h-4 rounded accent-[#8b4b6b]"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>

              {/* Interests - Multi-Select Dropdown */}
              <div className="mt-4">
                <label className={labelCls}>Interests</label>
                <select
                  name="interests"
                  multiple
                  value={
                    typeof formData.interests === "string"
                      ? formData.interests
                          .split(",")
                          .map((i) => i.trim())
                          .filter(Boolean)
                      : formData.interests || []
                  }
                  onChange={(e) => {
                    const selectedOptions = Array.from(
                      e.target.selectedOptions,
                      (option) => option.value,
                    );
                    setFormData((prev) => ({
                      ...prev,
                      interests: selectedOptions.join(", "),
                    }));
                  }}
                  className={`${textareaCls} h-40`}
                >
                  {INTEREST_OPTIONS.map((interest) => (
                    <option key={interest} value={interest} className="py-1">
                      {interest}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1.5">
                  Hold Ctrl (or Cmd on Mac) to select multiple interests.
                </p>

                {/* Selected Interests Display as Tags */}
                {(() => {
                  const interestsArray =
                    typeof formData.interests === "string"
                      ? formData.interests
                          .split(",")
                          .map((i) => i.trim())
                          .filter(Boolean)
                      : formData.interests || [];

                  if (interestsArray.length === 0) return null;

                  return (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {interestsArray.map((interest) => (
                        <span
                          key={interest}
                          className="inline-flex items-center gap-1 rounded-full bg-[#8b4b6b]/10 pl-3 pr-1 py-1 text-xs font-medium text-[#683039]"
                        >
                          {interest}
                          <button
                            type="button"
                            onClick={() => {
                              const currentInterests =
                                typeof formData.interests === "string"
                                  ? formData.interests
                                      .split(",")
                                      .map((i) => i.trim())
                                      .filter(Boolean)
                                  : formData.interests || [];

                              const newInterests = currentInterests.filter(
                                (i) => i !== interest,
                              );
                              setFormData((prev) => ({
                                ...prev,
                                interests: newInterests.join(", "),
                              }));
                            }}
                            className="inline-flex items-center justify-center w-5 h-5 rounded-full hover:bg-[#8b4b6b]/20"
                            aria-label={`Remove ${interest}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </FormSection>

            {/* Looking for */}
            <FormSection
              title="Looking for"
              icon={HeartHandshake}
              description="Who this profile wants to meet. Shown on the profile page."
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Interested in</label>
                  <select
                    name="looking_for"
                    value={formData.looking_for || ""}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option value="">Not set</option>
                    {withCurrent(LOOKING_FOR, formData.looking_for).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Preferred age from</label>
                  <select
                    name="looking_min_age"
                    value={formData.looking_min_age || ""}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option value="">Any</option>
                    {AGE_CHOICES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Preferred age to</label>
                  <select
                    name="looking_max_age"
                    value={formData.looking_max_age || ""}
                    onChange={handleInputChange}
                    className={inputCls}
                  >
                    <option value="">Any</option>
                    {AGE_CHOICES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {formData.looking_min_age &&
                formData.looking_max_age &&
                Number(formData.looking_min_age) > Number(formData.looking_max_age) && (
                  <p className="text-xs text-red-600 mt-2">
                    The "from" age is higher than the "to" age.
                  </p>
                )}
              <div className="mt-4">
                <p className={labelCls}>Relationship goals</p>
                <div className="flex flex-wrap gap-2">
                  {RELATIONSHIP_GOALS.map((goal) => {
                    const on = (formData.relationship_goals || []).includes(goal.value);
                    return (
                      <button
                        key={goal.value}
                        type="button"
                        onClick={() => toggleGoal(goal.value)}
                        aria-pressed={on}
                        className={`inline-flex items-center h-10 px-4 rounded-xl border text-sm transition ${
                          on
                            ? "border-[#8b4b6b]/40 bg-[#8b4b6b]/10 text-[#683039]"
                            : "border-gray-200 bg-white text-gray-700 hover:border-[#8b4b6b]/30"
                        }`}
                      >
                        {goal.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </FormSection>

            {/* Photos */}
            <FormSection title="Photos" icon={ImageIcon}>
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-start">
                <div className="space-y-4 min-w-0">
                  {/* Profile Image URL */}
                  <div>
                    <label className={labelCls}>Main photo *</label>
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={mainPhotoRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleMainPhotoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => mainPhotoRef.current?.click()}
                        disabled={uploadingMain}
                        className={secondaryBtnCls}
                      >
                        {uploadingMain ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        {uploadingMain
                          ? "Uploading..."
                          : formData.image_url
                            ? "Replace photo"
                            : "Upload photo"}
                      </button>
                    </div>
                    <input
                      type="url"
                      name="image_url"
                      value={formData.image_url}
                      onChange={handleInputChange}
                      placeholder="Or paste a link to a photo uploaded here"
                      className={`${inputCls} mt-2`}
                    />
                  </div>

                  {/* Additional Photos */}
                  <div>
                    <label className={labelCls}>Gallery photos</label>
                    <input
                      ref={galleryRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handleGalleryUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => galleryRef.current?.click()}
                      disabled={uploadingGallery}
                      className={`${secondaryBtnCls} mb-2`}
                    >
                      {uploadingGallery ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      {uploadingGallery ? "Uploading..." : "Upload gallery photos"}
                    </button>
                    {formData.photos.length > 0 && (
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 mb-2">
                        {formData.photos.map((url, idx) => (
                          <div key={url} className="relative">
                            <img
                              src={url}
                              alt={`Gallery photo ${idx + 1}`}
                              className="w-full aspect-square object-cover rounded-xl border border-gray-200"
                            />
                            <button
                              type="button"
                              onClick={() => removeGalleryPhoto(url)}
                              className="absolute -top-2 -right-2 inline-flex items-center justify-center w-6 h-6 rounded-full bg-white border border-gray-200 text-gray-500 shadow-sm hover:text-red-600"
                              aria-label={`Remove gallery photo ${idx + 1}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <input
                      type="text"
                      value={photosInput}
                      onChange={handlePhotosChange}
                      placeholder="Or paste links, separated by commas"
                      className={inputCls}
                    />
                    <p className="text-xs text-gray-500 mt-1.5">
                      New photos must be uploaded here. Photos already on a profile are kept.
                      {formData.photos.length > 0 &&
                        ` ${formData.photos.length} added.`}
                    </p>
                  </div>
                </div>
                {formData.image_url && (
                  <img
                    src={formData.image_url}
                    alt="Profile preview"
                    className="w-28 h-28 md:w-32 md:h-32 rounded-2xl object-cover border border-gray-200"
                    onError={(e) => (e.target.style.display = "none")}
                  />
                )}
              </div>
            </FormSection>

            {/* ========== PRIVATE PHOTOS SECTION ========== */}
            <FormSection
              title="Private photos"
              icon={Lock}
              description="Images operators can send in chat (operator gallery). JPG, PNG or GIF."
            >
              {/* File upload button */}
              <div className="mb-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className={secondaryBtnCls}
                >
                  {uploadingPhoto ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  {uploadingPhoto ? "Uploading..." : "Upload images"}
                </button>
              </div>

              {/* URL input alternative */}
              <div className="mb-4">
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Or enter image URLs (comma‑separated)
                </label>
                <textarea
                  value={privatePhotosInput}
                  onChange={handlePrivatePhotosChange}
                  placeholder="https://example.com/photo1.jpg, https://example.com/photo2.jpg"
                  className={textareaCls}
                  rows={2}
                />
              </div>

              {/* Preview of private photos */}
              {tempPhotoUrls.length > 0 ? (
                <div>
                  <p className="text-xs font-medium text-gray-700 mb-2">
                    Preview ({tempPhotoUrls.length} image
                    {tempPhotoUrls.length !== 1 ? "s" : ""})
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
                    {tempPhotoUrls.map((url, idx) => (
                      <div key={idx} className="relative">
                        <img
                          src={url}
                          alt={`Private photo ${idx + 1}`}
                          className="w-full aspect-square object-cover rounded-xl border border-gray-200"
                          onError={(e) => {
                            e.target.src =
                              "https://placehold.co/100x100?text=Invalid+URL";
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => removePrivatePhoto(idx)}
                          className="absolute -top-2 -right-2 inline-flex items-center justify-center w-7 h-7 rounded-full bg-white border border-gray-200 text-gray-500 shadow-sm hover:text-red-600 hover:border-red-200 transition"
                          aria-label={`Remove private photo ${idx + 1}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-gray-400">No private photos yet.</p>
              )}
            </FormSection>
          </form>
        </Modal>
      )}

      {/* Modal: Country selection for Likes */}
      {showLikesCountryModal && (
        <Modal
          title="View likes by country"
          icon={Heart}
          onClose={() => setShowLikesCountryModal(false)}
          maxWidth="max-w-3xl"
          footer={
            <button
              onClick={() => setShowLikesCountryModal(false)}
              className={secondaryBtnCls}
            >
              Close
            </button>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {COUNTRIES.map((country) => (
              <button
                key={country.code}
                onClick={() => openLikesDetailsModal(country.code)}
                className="group flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 text-left transition hover:border-[#8b4b6b]/40 hover:shadow-md"
              >
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#8b4b6b]/10 text-[#8b4b6b] text-xs font-bold">
                  {country.code}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-gray-900">
                    {country.name}
                  </span>
                  <span className="block text-xs text-gray-500 group-hover:text-[#8b4b6b]">
                    View likes
                  </span>
                </span>
              </button>
            ))}
          </div>
        </Modal>
      )}

      {/* Modal: State Neighbors */}
      {showStateNeighborsModal && (
        <Modal
          title="Configure state neighbours"
          icon={Globe2}
          onClose={() => setShowStateNeighborsModal(false)}
          maxWidth="max-w-3xl"
          footer={
            <>
              <button
                onClick={() => setShowStateNeighborsModal(false)}
                className={secondaryBtnCls}
              >
                Cancel
              </button>
              <button
                onClick={saveNeighbors}
                disabled={savingNeighbors}
                className={primaryBtnCls}
                style={PRIMARY_GRADIENT}
              >
                {savingNeighbors && <Loader2 className="w-4 h-4 animate-spin" />}
                {savingNeighbors ? "Saving..." : "Save"}
              </button>
            </>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            {/* Country */}
            <div>
              <label className={labelCls}>Country</label>
              <select
                value={neighborCountry}
                onChange={(e) => {
                  setNeighborCountry(e.target.value);
                  setNeighborState("");
                  setSearchNeighbor("");
                }}
                className={inputCls}
              >
                <option value="">Select Country</option>

                {COUNTRIES.map((country) => (
                  <option key={country.code} value={country.code}>
                    {country.name}
                  </option>
                ))}
              </select>
            </div>

            {/* State */}
            {neighborCountry && (
              <div>
                <label className={labelCls}>State</label>
                <select
                  value={neighborState}
                  onChange={(e) => setNeighborState(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select State</option>

                  {neighborCountryStates.map((state) => (
                    <option key={state.id} value={state.id}>
                      {state.state_name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {!neighborState && (
            <p className="text-sm text-gray-500">
              Choose a country and a state to pick its neighbouring states.
            </p>
          )}

          {/* Search */}
          {neighborState && (
            <div className="relative mb-3">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search state..."
                value={searchNeighbor}
                onChange={(e) => setSearchNeighbor(e.target.value)}
                className={`${inputCls} pl-11`}
              />
            </div>
          )}

          {/* Checkbox List */}
          {neighborState && (
            <>
              <p className="mb-2 text-xs text-gray-500">
                {selectedNeighbors.length} selected
              </p>
              <div className="rounded-2xl border border-gray-200 p-2 max-h-80 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1">
                {neighborStates
                  .filter((state) =>
                    state.state_name
                      .toLowerCase()
                      .includes(searchNeighbor.toLowerCase()),
                  )
                  .map((state) => (
                    <label
                      key={state.id}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm cursor-pointer transition ${
                        selectedNeighbors.includes(state.id)
                          ? "bg-[#8b4b6b]/10 text-[#683039]"
                          : "hover:bg-gray-50 text-gray-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="w-4 h-4 rounded accent-[#8b4b6b]"
                        checked={selectedNeighbors.includes(state.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedNeighbors((prev) => [...prev, state.id]);
                          } else {
                            setSelectedNeighbors((prev) =>
                              prev.filter((id) => id !== state.id),
                            );
                          }
                        }}
                      />

                      {state.state_name}
                    </label>
                  ))}
              </div>
            </>
          )}
        </Modal>
      )}

      {/* Modal: Actual likes for a specific country */}
      {showLikesDetailsModal && (
        <Modal
          title={`Likes · ${
            COUNTRIES.find((c) => c.code === selectedLikeCountry)?.name || ""
          }`}
          icon={Heart}
          onClose={() => setShowLikesDetailsModal(false)}
          footer={
            <button
              onClick={() => setShowLikesDetailsModal(false)}
              className={secondaryBtnCls}
            >
              Close
            </button>
          }
        >
          {likesLoading ? (
            <LoadingState label="Loading likes…" />
          ) : likes.length === 0 ? (
            <EmptyState icon={Heart} title="No likes yet for this country" />
          ) : (
            <ul className="divide-y divide-gray-100 -my-2">
              {likes.map((like) => (
                <li key={like.id} className="flex items-center gap-3 py-3">
                  {like.fictional_profiles?.image_url ? (
                    <img
                      src={like.fictional_profiles.image_url}
                      alt={like.fictional_profiles.display_name}
                      className="w-12 h-12 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-12 h-12 rounded-full bg-[#8b4b6b]/10 shrink-0 flex items-center justify-center">
                      <UserRound className="w-5 h-5 text-[#8b4b6b]/60" />
                    </span>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 truncate">
                      {like.user_profiles?.display_name || "Unknown user"}
                    </p>
                    <p className="text-sm text-gray-500 truncate">
                      Liked{" "}
                      <span className="font-medium text-[#683039]">
                        {like.fictional_profiles?.display_name}
                      </span>
                    </p>
                  </div>
                  <p className="text-xs text-gray-400 text-right shrink-0">
                    {new Date(like.created_at).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </AdminLayout>
  );
}
