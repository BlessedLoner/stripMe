// *************************MembersPage.jsx*************************
// src/components/MembersFromDB.jsx
import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Search, MapPin, MessageCircle, SlidersHorizontal } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import LoveButton from "../components/LoveButton";
import SiteFooter from "../components/SiteFooter";

const FILTERS_STORAGE_KEY = "members_filters";

// PostgREST filter strings treat , ( ) * % \ as syntax, so strip them
// from free-text search before building the .or() filter.
const sanitizeSearch = (value) => value.replace(/[,()*%\\]/g, " ").trim();

export default function MembersFromDB() {
  const navigate = useNavigate();
  const location = useLocation();

  // Get initial filter values from URL
  const queryParams = new URLSearchParams(location.search);

  // Save filters to localStorage
  const saveFiltersToStorage = (filtersData) => {
    try {
      localStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(filtersData));
    } catch (e) {
      console.error("Failed to save filters:", e);
    }
  };

  // Load filters from localStorage
  const loadFiltersFromStorage = () => {
    try {
      const stored = localStorage.getItem(FILTERS_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.error("Failed to load filters:", e);
    }
    return null;
  };

  // Get initial filters from URL or localStorage
  const getInitialFilters = () => {
    const hasUrlParams =
      queryParams.get("minAge") ||
      queryParams.get("maxAge") ||
      queryParams.get("distance") ||
      queryParams.get("lookingFor") ||
      queryParams.get("state") ||
      queryParams.get("search");

    if (hasUrlParams) {
      return {
        minAge: parseInt(queryParams.get("minAge")) || 18,
        maxAge: parseInt(queryParams.get("maxAge")) || 90,
        distance: queryParams.get("distance") || "50",
        lookingFor: queryParams.get("lookingFor") || "",
        state: queryParams.get("state") || "",
        searchQuery: queryParams.get("search") || "",
      };
    }

    const stored = loadFiltersFromStorage();
    if (stored) {
      return {
        minAge: stored.minAge || 18,
        maxAge: stored.maxAge || 90,
        distance: stored.distance || "50",
        lookingFor: stored.lookingFor || "",
        state: stored.state || "",
        searchQuery: stored.searchQuery || "",
      };
    }

    return {
      minAge: 18,
      maxAge: 90,
      distance: "50",
      lookingFor: "",
      state: "",
      searchQuery: "",
    };
  };

  const getInitialPage = () => {
    const urlPage = parseInt(queryParams.get("page"));
    if (urlPage) return urlPage;

    const stored = loadFiltersFromStorage();
    if (stored && stored.page) {
      return stored.page;
    }
    return 1;
  };

  const [filters, setFilters] = useState(getInitialFilters);
  const [filteredMembers, setFilteredMembers] = useState([]);
  const [allMembers, setAllMembers] = useState([]);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfileId, setUserProfileId] = useState(null);
  const [toast, setToast] = useState(null);

  const [regions, setRegions] = useState([]);
  const [showFallbackMessage, setShowFallbackMessage] = useState(false);
  const [selectedState, setSelectedState] = useState("");
  const [neighborStates, setNeighborStates] = useState([]);

  const [currentPage, setCurrentPage] = useState(getInitialPage);
  const [reloadKey, setReloadKey] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [windowStart, setWindowStart] = useState(1);
  const membersPerPage = 20;

  const totalPages = Math.ceil(totalCount / membersPerPage);

  // Update URL when filters change
  const updateURL = (newFilters, page = currentPage) => {
    const params = new URLSearchParams();

    if (newFilters.minAge && newFilters.minAge !== 18) {
      params.set("minAge", newFilters.minAge);
    }
    if (newFilters.maxAge && newFilters.maxAge !== 90) {
      params.set("maxAge", newFilters.maxAge);
    }
    if (newFilters.distance && newFilters.distance !== "50") {
      params.set("distance", newFilters.distance);
    }
    if (newFilters.lookingFor) {
      params.set("lookingFor", newFilters.lookingFor);
    }
    if (newFilters.state) {
      params.set("state", newFilters.state);
    }
    if (newFilters.searchQuery) {
      params.set("search", newFilters.searchQuery);
    }
    if (page && page > 1) {
      params.set("page", page);
    }

    const searchString = params.toString();
    const newURL = searchString ? `?${searchString}` : location.pathname;

    navigate(newURL, { replace: true });

    saveFiltersToStorage({
      ...newFilters,
      page: page,
    });
  };

  const handleFilterChange = (key, value) => {
    const newFilters = {
      ...filters,
      [key]: value,
    };
    setFilters(newFilters);
    setCurrentPage(1);
    updateURL(newFilters, 1);
  };

  const changePage = (page) => {
    if (page < 1 || page > totalPages) return;

    setCurrentPage(page);

    const windowSize = 7;
    let newStart = Math.max(1, page - 3);
    if (newStart + windowSize - 1 > totalPages) {
      newStart = Math.max(1, totalPages - windowSize + 1);
    }
    setWindowStart(newStart);

    updateURL(filters, page);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const [debouncedQuery, setDebouncedQuery] = useState(filters.searchQuery);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(filters.searchQuery), 300);
    return () => clearTimeout(t);
  }, [filters.searchQuery]);

  useEffect(() => {
    const getCurrentUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data, error } = await supabase
        .from("user_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error || !data) {
        console.error("Failed loading your profile:", error);
        setError(error || new Error("Profile not found"));
        setLoading(false);
        return;
      }

      setUserProfileId(data.id);
      setCurrentUser(data);
    };

    getCurrentUser();
  }, [reloadKey]);

  useEffect(() => {
    if (!currentUser?.country) return;

    async function loadStates() {
      const { data, error } = await supabase
        .from("states")
        .select("state_name")
        .eq("country_code", currentUser.country)
        .order("state_name");

      if (error) {
        console.error("Failed loading states:", error);
        return;
      }

      setRegions(data || []);
    }

    loadStates();
  }, [currentUser?.country]);

  useEffect(() => {
    if (!filters.state || !currentUser?.country) {
      setNeighborStates([]);
      return;
    }

    async function loadNeighbors() {
      const { data, error } = await supabase
        .from("state_neighbors")
        .select("*")
        .eq("state_name", filters.state)
        .eq("country_code", currentUser.country);

      if (error) {
        console.error("Failed loading neighbors:", error);
        return;
      }

      setNeighborStates(data.map((item) => item) || []);
    }

    loadNeighbors();
  }, [filters.state, currentUser?.country]);

  useEffect(() => {
    if (!currentUser) return;

    let mounted = true;
    setLoading(true);
    setError(null);

    async function fetchFiltered() {
      try {
        const search = sanitizeSearch(debouncedQuery || "");

        const buildQuery = () => {
          let q = supabase.from("fictional_profiles").select("*");

          if (currentUser?.country) {
            q = q.eq("country", currentUser.country);
          }

          q = q.eq("is_deleted", false);

          if (filters.minAge != null) q = q.gte("age", filters.minAge);
          if (filters.maxAge != null) q = q.lte("age", filters.maxAge);

          if (search) {
            const like = `%${search}%`;
            q = q.or(`display_name.ilike.${like},bio.ilike.${like}`);
          }

          // Stable order so batches never skip or repeat a profile
          return q.order("id", { ascending: true });
        };

        // The database returns at most 1,000 rows per request, so load
        // every matching profile in batches.
        const BATCH_SIZE = 1000;
        const MAX_BATCHES = 50;
        let results = [];

        for (let batch = 0; batch < MAX_BATCHES; batch++) {
          const from = batch * BATCH_SIZE;
          const { data, error: qErr } = await buildQuery().range(
            from,
            from + BATCH_SIZE - 1,
          );

          if (!mounted) return;
          if (qErr) throw qErr;

          const rows = Array.isArray(data) ? data : [];
          results = results.concat(rows);
          if (rows.length < BATCH_SIZE) break;
        }

        const normalize = (v) => v?.toLowerCase()?.trim();
        const userState = normalize(currentUser.state);
        const userCity = normalize(currentUser.city);
        const selectedState = normalize(filters.state);

        const getPriority = (profile) => {
          const profileState = normalize(profile.state);
          const profileCity = normalize(profile.city);

          if (!selectedState) {
            if (profileCity === userCity) return 1;
            if (profileState === userState) return 2;
            return 3;
          }

          if (profileState === selectedState) return 1;
          if (neighborStates.includes(profileState)) return 2;
          return 3;
        };

        results.sort((a, b) => {
          const priorityDiff = getPriority(a) - getPriority(b);
          if (priorityDiff !== 0) return priorityDiff;
          return (a.shuffle_order || 999999) - (b.shuffle_order || 999999);
        });

        if (selectedState) {
          const hasProfilesInSelectedState = results.some(
            (profile) => normalize(profile.state) === selectedState,
          );
          setShowFallbackMessage(!hasProfilesInSelectedState);
          setSelectedState(filters.state);
        } else {
          setShowFallbackMessage(false);
        }

        setAllMembers(results);
        setTotalCount(results.length);
        setHasLoadedOnce(true);
      } catch (err) {
        if (mounted) {
          setError(err);
          setAllMembers([]);
          setFilteredMembers([]);
          setHasLoadedOnce(true);
          setShowFallbackMessage(false);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    fetchFiltered();

    return () => {
      mounted = false;
    };
  }, [
    currentUser,
    filters.minAge,
    filters.maxAge,
    filters.state,
    debouncedQuery,
    neighborStates,
    reloadKey,
  ]);

  // Paginate locally so changing pages is instant and never refetches Supabase.
  useEffect(() => {
    const from = (currentPage - 1) * membersPerPage;
    const to = from + membersPerPage;
    setFilteredMembers(allMembers.slice(from, to));
  }, [allMembers, currentPage]);

  useEffect(() => {
    const windowSize = 7;

    if (
      currentPage < windowStart ||
      currentPage > windowStart + windowSize - 1
    ) {
      let newStart = Math.max(1, currentPage - 3);
      if (newStart + windowSize - 1 > totalPages) {
        newStart = Math.max(1, totalPages - windowSize + 1);
      }
      setWindowStart(newStart);
    }
  }, [currentPage, totalPages]);

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  };

  const activeFilterCount = [
    filters.searchQuery,
    filters.state,
    filters.minAge !== 18 ? filters.minAge : null,
    filters.maxAge !== 90 ? filters.maxAge : null,
  ].filter(Boolean).length;

  const resetFilters = () => {
    const defaults = {
      minAge: 18,
      maxAge: 90,
      distance: "50",
      lookingFor: "",
      state: "",
      searchQuery: "",
    };
    setFilters(defaults);
    setCurrentPage(1);
    updateURL(defaults, 1);
  };

  return (
    <div className="pt-16 min-h-screen bg-[#fffafc] text-gray-900">
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 w-full max-w-sm">
          <div className="bg-gray-950/95 backdrop-blur text-white px-4 py-3 rounded-2xl shadow-2xl text-sm text-center animate-fadeIn">
            {toast}
          </div>
        </div>
      )}

      {/* Search / discovery hero */}
      <section className="relative overflow-hidden border-b border-rose-100 bg-white">
        <div
          className="absolute inset-0 z-0"
          style={{
            background:
              "radial-gradient(circle at 85% 15%, rgba(247, 209, 170, 0.25), transparent 45%), linear-gradient(135deg, #20070d 0%, #4a1c25 55%, #683039 100%)",
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="mb-6 sm:mb-8">
            <p className="text-xs uppercase tracking-[0.2em] text-[#f2d0a9] font-semibold mb-2">
              Discover
            </p>
            <h1 className="text-3xl sm:text-4xl font-serif font-semibold text-white">
              Find someone to chat with
            </h1>
            <p className="mt-2 text-white/65 text-sm sm:text-base max-w-xl">
              Browse members near you, open a profile you like, and send a
              message to start the conversation.
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.06] backdrop-blur p-3 sm:p-4 shadow-[0_18px_55px_rgba(0,0,0,0.25)]">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
              <div className="sm:col-span-2 lg:col-span-5">
                <label
                  htmlFor="member-search"
                  className="block text-[11px] uppercase tracking-[0.14em] font-bold text-white/70 mb-1.5 ml-1"
                >
                  Search members
                </label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  <input
                    id="member-search"
                    type="text"
                    placeholder="Name or interests..."
                    className="w-full h-12 pl-11 pr-4 bg-white border border-transparent rounded-2xl outline-none focus:border-[#8b4b6b]/30 focus:ring-4 focus:ring-[#8b4b6b]/20 transition"
                    value={filters.searchQuery}
                    onChange={(e) =>
                      handleFilterChange("searchQuery", e.target.value)
                    }
                  />
                </div>
              </div>

              <div className="lg:col-span-4">
                <label className="block text-[11px] uppercase tracking-[0.14em] font-bold text-white/70 mb-1.5 ml-1">
                  Age
                </label>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <select
                    aria-label="Minimum age"
                    className="h-12 w-full bg-white border border-transparent rounded-2xl px-3 outline-none focus:border-[#8b4b6b]/30 focus:ring-4 focus:ring-[#8b4b6b]/20 transition"
                    value={filters.minAge}
                    onChange={(e) =>
                      handleFilterChange("minAge", parseInt(e.target.value))
                    }
                  >
                    {Array.from({ length: 82 }, (_, i) => i + 18).map((age) => (
                      <option key={age} value={age}>
                        {age}
                      </option>
                    ))}
                  </select>
                  <span className="text-white/60 text-sm">—</span>
                  <select
                    aria-label="Maximum age"
                    className="h-12 w-full bg-white border border-transparent rounded-2xl px-3 outline-none focus:border-[#8b4b6b]/30 focus:ring-4 focus:ring-[#8b4b6b]/20 transition"
                    value={filters.maxAge}
                    onChange={(e) =>
                      handleFilterChange("maxAge", parseInt(e.target.value))
                    }
                  >
                    {Array.from({ length: 82 }, (_, i) => i + 18)
                      .reverse()
                      .map((age) => (
                        <option key={age} value={age}>
                          {age}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="lg:col-span-3">
                <label
                  htmlFor="member-region"
                  className="block text-[11px] uppercase tracking-[0.14em] font-bold text-white/70 mb-1.5 ml-1"
                >
                  Location
                </label>
                <select
                  id="member-region"
                  className="h-12 w-full bg-white border border-transparent rounded-2xl px-4 outline-none focus:border-[#8b4b6b]/30 focus:ring-4 focus:ring-[#8b4b6b]/20 transition"
                  value={filters.state}
                  onChange={(e) => handleFilterChange("state", e.target.value)}
                >
                  <option value="">All regions</option>
                  {regions.map((state) => (
                    <option key={state.state_name} value={state.state_name}>
                      {state.state_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-7 sm:py-10">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold">Members for you</h2>
          </div>
          {activeFilterCount > 0 && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] transition"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Clear filters ({activeFilterCount})
            </button>
          )}
        </div>

        {loading && !hasLoadedOnce ? (
          <div
            className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6"
            aria-label="Loading members"
          >
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-[22px] sm:rounded-[28px] border border-gray-200/70 bg-white shadow-[0_8px_30px_rgba(50,20,35,0.05)]"
              >
                <div className="aspect-[4/5] bg-gray-200 animate-pulse" />
                <div className="p-3 sm:p-4">
                  <div className="h-3 sm:h-4 w-4/5 rounded-full bg-gray-200 animate-pulse" />
                  <div className="mt-2 h-3 w-3/5 rounded-full bg-gray-100 animate-pulse" />
                  <div className="mt-4 flex items-center gap-2">
                    <div className="h-9 sm:h-11 flex-1 rounded-xl sm:rounded-2xl bg-gray-200 animate-pulse" />
                    <div className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl sm:rounded-2xl bg-gray-100 animate-pulse" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-20 rounded-3xl bg-white border border-gray-100 shadow-sm">
            <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-2xl">
              ♡
            </div>
            <h3 className="text-xl font-bold">We couldn't load members</h3>
            <p className="text-gray-500 mt-2">
              Check your connection and try again.
            </p>
            <button
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-5 px-5 py-2.5 rounded-xl bg-gray-950 text-white text-sm font-semibold"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            {showFallbackMessage && (
              <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:p-5 flex gap-3">
                <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm shrink-0">
                  📍
                </div>
                <div>
                  <h3 className="font-bold text-amber-950">
                    No members available in {selectedState} yet
                  </h3>
                  <p className="mt-1 text-sm text-amber-800/80">
                    We're growing every day. For now, we're showing people from
                    nearby regions you may also like.
                  </p>
                  {neighborStates.length > 0 && (
                    <p className="mt-1 text-xs font-semibold text-amber-900">
                      Nearby: {neighborStates.join(", ")}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
              {filteredMembers.map((m) => {
                let imgSrc = null;
                if (m.image_url && m.image_url.startsWith("http"))
                  imgSrc = m.image_url;
                else if (Array.isArray(m.photos) && m.photos.length > 0)
                  imgSrc = m.photos[0];
                else if (
                  typeof m.photos === "string" &&
                  m.photos.startsWith("{")
                ) {
                  const arr = m.photos
                    .slice(1, -1)
                    .split(",")
                    .map((s) => s.trim());
                  if (arr.length) imgSrc = arr[0];
                }
                return (
                  <article
                    key={m.id}
                    className="group relative bg-white rounded-[22px] sm:rounded-[28px] overflow-hidden border border-gray-200/70 shadow-[0_8px_30px_rgba(50,20,35,0.06)] hover:shadow-[0_18px_45px_rgba(80,30,55,0.14)] hover:-translate-y-1 transition-all duration-300 flex flex-col"
                  >
                    <button
                      onClick={() =>
                        navigate(`/profile/${m.id}`, { state: { member: m } })
                      }
                      className="relative block w-full aspect-[4/5] overflow-hidden bg-gray-100 text-left"
                    >
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={m.display_name}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">
                          No image
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                      <div className="absolute bottom-3 left-3 right-3 text-white">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h3 className="text-base sm:text-xl font-bold truncate drop-shadow">
                            {m.display_name}
                          </h3>
                          {m.age && (
                            <span className="text-sm sm:text-base font-medium opacity-90">
                              {m.age}
                            </span>
                          )}
                        </div>
                        {(m.city || m.state) && (
                          <p className="mt-0.5 flex items-center gap-1 text-[10px] sm:text-xs text-white/85 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {[m.city, m.state].filter(Boolean).join(", ")}
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="p-3 sm:p-4 flex flex-col flex-1">
                      <p className="text-gray-500 text-[11px] sm:text-sm leading-relaxed line-clamp-2 min-h-[2.5em]">
                        {m.bio ||
                          "Say hello and discover more about this member."}
                      </p>
                      <div className="flex items-center gap-2 mt-3 sm:mt-4">
                        <button
                          onClick={() =>
                            navigate(`/profile/${m.id}`, {
                              state: { member: m },
                            })
                          }
                          className="flex-1 h-9 sm:h-11 flex items-center justify-center gap-2 text-white rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold shadow-md hover:shadow-lg active:scale-[0.98] transition-all"
                          style={{
                            backgroundImage:
                              "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)",
                          }}
                        >
                          <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          <span>Message</span>
                        </button>
                        <div className="shrink-0">
                          <LoveButton
                            showToast={showToast}
                            fictionalProfileId={m.id}
                            userProfileId={userProfileId}
                          />
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {hasLoadedOnce && filteredMembers.length === 0 && (
              <div className="text-center py-16 rounded-3xl bg-white border border-gray-100">
                <div className="text-4xl mb-3">♡</div>
                <h3 className="font-bold text-lg">Nothing here yet</h3>
                <p className="text-gray-500 text-sm mt-1">
                  Try a broader search or clear your filters.
                </p>
                <button
                  onClick={resetFilters}
                  className="mt-5 px-5 py-2.5 rounded-xl bg-gray-950 text-white text-sm font-semibold"
                >
                  Clear filters
                </button>
              </div>
            )}

            {totalPages > 1 && (
              <nav
                className="flex justify-center items-center gap-2 mt-10 sm:mt-14"
                aria-label="Pagination"
              >
                <button
                  aria-label="Previous page"
                  onClick={() => changePage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-700 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] disabled:opacity-30 disabled:cursor-not-allowed transition"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M15 19l-7-7 7-7"
                    />
                  </svg>
                </button>
                <div className="flex items-center gap-1 bg-white border border-gray-200 shadow-sm rounded-2xl p-1 overflow-x-auto max-w-[70vw]">
                  {(() => {
                    const pages = [];
                    const total = totalPages;
                    const current = currentPage;
                    const windowSize =
                      typeof window !== "undefined" && window.innerWidth < 640
                        ? 5
                        : 7;
                    let start = Math.max(1, current - 3);
                    let end = Math.min(total, start + windowSize - 1);
                    if (end - start < windowSize - 1)
                      start = Math.max(1, end - windowSize + 1);
                    if (total <= windowSize) {
                      start = 1;
                      end = total;
                    }
                    for (let i = start; i <= end; i++) pages.push(i);
                    return pages;
                  })().map((page) => (
                    <button
                      key={page}
                      onClick={() => changePage(page)}
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-sm font-bold transition-all ${currentPage === page ? "text-white shadow-md scale-105" : "text-gray-500 hover:bg-gray-100"}`}
                      style={
                        currentPage === page
                          ? {
                              backgroundImage:
                                "linear-gradient(135deg, #8b4b6b, #d4a574)",
                            }
                          : undefined
                      }
                    >
                      {page}
                    </button>
                  ))}
                </div>
                <button
                  aria-label="Next page"
                  onClick={() => changePage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-700 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] disabled:opacity-30 disabled:cursor-not-allowed transition"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </button>
              </nav>
            )}
          </>
        )}
      </main>

      <SiteFooter className="mt-8" />
    </div>
  );
}
