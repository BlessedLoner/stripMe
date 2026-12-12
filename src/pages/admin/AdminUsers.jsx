import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { authFetch } from "../../lib/authFetch";
import {
  Search,
  X,
  Users,
  UserRound,
  Eye,
  Ban,
  ShieldCheck,
  UserX,
  Coins,
} from "lucide-react";
import AdminLayout, {
  Badge,
  EmptyState,
  ErrorBanner,
  LoadingState,
  Modal,
  Pagination,
} from "./AdminLayout";
import {
  cardCls,
  dangerBtnCls,
  inputCls,
  secondaryBtnCls,
} from "./adminUi";
import LikeAsProfile from "./LikeAsProfile";

const ADMIN_API_URL = "https://operator-api-production-de23.up.railway.app";

// List of supported countries
const COUNTRIES = [
  { name: "United States", code: "US" },
  { name: "United Kingdom", code: "GB" },
  { name: "Canada", code: "CA" },
  { name: "Australia", code: "AU" },
  { name: "South Africa", code: "ZA" },
];

// Display helper for detail fields (booleans render as Yes/No).
function show(value) {
  if (value === true) return "Yes";
  if (value === false) return "No";
  if (value === null || value === undefined || value === "") return "N/A";
  return value;
}

function DetailTile({ label, children, center = false }) {
  return (
    <div
      className={`rounded-2xl bg-gray-50 px-3 py-2.5 min-w-0 ${center ? "text-center" : ""}`}
    >
      <span className="block text-xs text-gray-500">{label}</span>
      <p className="font-medium text-gray-900 break-words">{children}</p>
    </div>
  );
}

function DetailHeading({ children }) {
  return (
    <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#683039] mb-2">
      {children}
    </h3>
  );
}

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("US");
  const [selectedUser, setSelectedUser] = useState(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState([]);
  // Shown in the user modal when a suspend/unsuspend (role change) fails.
  const [roleError, setRoleError] = useState(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const limit = 20;

  // Fetch users with pagination, search, and country filter
  async function fetchUsers(page = 1, search = "") {
    setLoading(true);
    setError(null);

    try {
      const response = await authFetch(`${ADMIN_API_URL}/admin/users`);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to load users");
      }

      let allUsers = result.users || [];

      // Country filter
      if (selectedCountry) {
        allUsers = allUsers.filter((user) => user.country === selectedCountry);
      }

      // Search
      if (search && search.trim().length >= 2) {
        const term = search.trim().toLowerCase();

        allUsers = allUsers.filter((user) => {
          return (
            user.display_name?.toLowerCase().includes(term) ||
            user.email?.toLowerCase().includes(term) ||
            user.bio?.toLowerCase().includes(term) ||
            user.city?.toLowerCase().includes(term) ||
            user.state?.toLowerCase().includes(term)
          );
        });
      }

      // Total count after filtering/search
      const total = allUsers.length;

      setTotalCount(total);
      setTotalPages(Math.max(1, Math.ceil(total / limit)));

      // Pagination
      const from = (page - 1) * limit;
      const to = from + limit;

      const paginatedUsers = allUsers.slice(from, to);

      setUsers(paginatedUsers);

      console.log("👥 ADMIN USERS:", {
        totalUsers: total,
        currentPage: page,
        returnedUsers: paginatedUsers.length,
      });
    } catch (err) {
      console.error("Error fetching users:", err);
      setError(err.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  }

  // Load blocked users
  async function fetchBlockedUsers() {
    try {
      const { data, error } = await supabase
        .from("blocked_profiles")
        .select("user_profile_id, blocked_fictional_id");

      if (!error) {
        setBlockedUsers(data || []);
      }
    } catch (err) {
      console.error("Error fetching blocked users:", err);
    }
  }

  // Check if a user is blocked
  function isUserBlocked(userId) {
    return blockedUsers.some((block) => block.user_profile_id === userId);
  }

  // Block a user - FIXED
  async function blockUser(userId) {
    if (
      !window.confirm(
        `Are you sure you want to block this user? They won't be able to message any fictional profiles.`,
      )
    )
      return;

    setActionLoading(true);
    try {
      // Get all fictional profiles to block
      const { data: fictionalProfiles, error: fetchError } = await supabase
        .from("fictional_profiles")
        .select("id")
        .eq("is_deleted", false);

      if (fetchError) throw fetchError;

      if (fictionalProfiles && fictionalProfiles.length > 0) {
        // ✅ FIX: Use upsert with proper conflict handling
        const blocks = fictionalProfiles.map((fp) => ({
          user_profile_id: userId,
          blocked_fictional_id: fp.id,
        }));

        // Delete existing blocks first to avoid conflicts
        const { error: deleteError } = await supabase
          .from("blocked_profiles")
          .delete()
          .eq("user_profile_id", userId);

        if (deleteError) {
          console.error("Delete error:", deleteError);
        }

        // Insert new blocks
        const { error: insertError } = await supabase
          .from("blocked_profiles")
          .insert(blocks);

        if (insertError) {
          // If insert fails, try upsert as fallback
          const { error: upsertError } = await supabase
            .from("blocked_profiles")
            .upsert(blocks, {
              onConflict: "user_profile_id, blocked_fictional_id",
            });

          if (upsertError) throw upsertError;
        }
      }

      await fetchBlockedUsers();
      alert("✅ User blocked successfully!");
    } catch (err) {
      console.error("Error blocking user:", err);
      alert("❌ Failed to block user: " + err.message);
    } finally {
      setActionLoading(false);
    }
  }

  // Unblock a user
  async function unblockUser(userId) {
    if (!window.confirm(`Are you sure you want to unblock this user?`)) return;

    setActionLoading(true);
    try {
      const { error } = await supabase
        .from("blocked_profiles")
        .delete()
        .eq("user_profile_id", userId);

      if (error) throw error;

      await fetchBlockedUsers();
      alert("✅ User unblocked successfully!");
    } catch (err) {
      console.error("Error unblocking user:", err);
      alert("❌ Failed to unblock user: " + err.message);
    } finally {
      setActionLoading(false);
    }
  }

  // Suspend a user (by updating their role)
  async function suspendUser(userId, currentRole) {
    const action = currentRole === "suspended" ? "unsuspend" : "suspend";
    const confirmMsg =
      action === "suspend"
        ? "Are you sure you want to SUSPEND this user? They won't be able to log in or use the app."
        : "Are you sure you want to UNSUSPEND this user?";

    if (!window.confirm(confirmMsg)) return;

    setActionLoading(true);
    setRoleError(null);
    try {
      const newRole = action === "suspend" ? "suspended" : "user";

      // Role changes go through operator-api: the database blocks browsers
      // from changing user_profiles.role directly.
      const response = await authFetch(
        `${ADMIN_API_URL}/admin/users/${userId}/status`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newRole }),
        },
      );
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.error || "the server did not save the change");
      }

      // Update the user in the list
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)),
      );

      // If modal is open, update selected user
      if (selectedUser && selectedUser.id === userId) {
        setSelectedUser((prev) => ({ ...prev, role: newRole }));
      }

      alert(
        `✅ User ${action === "suspend" ? "suspended" : "unsuspended"} successfully!`,
      );
    } catch (err) {
      console.error("Error suspending user:", err);
      setRoleError(
        `Couldn't ${action} this user: ${err.message}.`,
      );
      alert("❌ Failed to " + action + " user: " + err.message);
    } finally {
      setActionLoading(false);
    }
  }

  // Open user details modal
  function openUserModal(user) {
    setRoleError(null);
    setSelectedUser(user);
    setShowUserModal(true);
  }

  // Close modal
  function closeModal() {
    setShowUserModal(false);
    setSelectedUser(null);
  }

  // Handle search with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.trim().length >= 2 || searchQuery === "") {
        const page = searchQuery.trim().length >= 2 ? 1 : currentPage;
        fetchUsers(page, searchQuery);
        if (searchQuery.trim().length >= 2) {
          setCurrentPage(1);
        }
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery, selectedCountry]);

  // Initial fetch
  useEffect(() => {
    fetchUsers(1, "");
    fetchBlockedUsers();
  }, []);

  // Refetch when country changes
  useEffect(() => {
    setCurrentPage(1);
    fetchUsers(1, searchQuery);
  }, [selectedCountry]);

  // Format date
  function formatDate(dateString) {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  // Render user details in modal
  function renderUserDetails() {
    if (!selectedUser) return null;

    const isBlocked = isUserBlocked(selectedUser.user_id);
    const isSuspended = selectedUser.role === "suspended";
    const credits = selectedUser.credits;

    return (
      <div className="space-y-6">
        {/* Header with avatar and basic info */}
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <div className="flex items-start gap-4 flex-1 min-w-0">
            {selectedUser.profile_img ? (
              <img
                src={selectedUser.profile_img}
                alt={selectedUser.display_name}
                className="w-20 h-20 rounded-full object-cover border-4 border-[#f2d0a9] shrink-0"
              />
            ) : (
              <div className="w-20 h-20 shrink-0 rounded-full bg-[#8b4b6b]/10 flex items-center justify-center text-3xl font-serif font-semibold text-[#8b4b6b]">
                {selectedUser.display_name?.charAt(0) || "U"}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h2 className="text-2xl font-serif font-semibold text-gray-900 break-words">
                {selectedUser.display_name}
              </h2>
              <p className="text-gray-500 break-all text-sm">
                {selectedUser.email || "No email found"}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <Badge>Age: {selectedUser.age || "N/A"}</Badge>
                <Badge>{selectedUser.gender || "No gender"}</Badge>
                <Badge tone={isSuspended ? "red" : "green"}>
                  {selectedUser.role || "user"}
                </Badge>
                {isBlocked && (
                  <Badge tone="red">
                    <Ban className="w-3 h-3" />
                    Blocked
                  </Badge>
                )}
              </div>
            </div>
          </div>
          <div className="flex sm:flex-col gap-2 sm:w-44 shrink-0">
            {isBlocked ? (
              <button
                onClick={() => unblockUser(selectedUser.user_id)}
                disabled={actionLoading}
                className={`${secondaryBtnCls} flex-1 sm:w-full`}
              >
                <ShieldCheck className="w-4 h-4" />
                Unblock user
              </button>
            ) : (
              <button
                onClick={() => blockUser(selectedUser.user_id)}
                disabled={actionLoading}
                className={`${dangerBtnCls} flex-1 sm:w-full`}
              >
                <Ban className="w-4 h-4" />
                Block user
              </button>
            )}
            <button
              onClick={() => suspendUser(selectedUser.id, selectedUser.role)}
              disabled={actionLoading}
              className={`${isSuspended ? secondaryBtnCls : dangerBtnCls} flex-1 sm:w-full`}
            >
              <UserX className="w-4 h-4" />
              {isSuspended ? "Unsuspend user" : "Suspend user"}
            </button>
          </div>
        </div>

        {roleError && (
          <ErrorBanner onDismiss={() => setRoleError(null)}>
            {roleError}
          </ErrorBanner>
        )}

        <LikeAsProfile key={selectedUser.id} member={selectedUser} />

        {/* Credits Section */}
        <div className="rounded-2xl border border-[#d4a574]/40 bg-gradient-to-r from-[#fdf8f3] to-[#f7f2f5] p-4">
          <DetailHeading>
            <span className="inline-flex items-center gap-1.5">
              <Coins className="w-4 h-4" />
              Credits
            </span>
          </DetailHeading>

          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <div className="text-center">
              <p className="text-xl sm:text-2xl font-semibold text-[#683039]">
                {credits ? credits.balance : "N/A"}
              </p>
              <p className="text-xs text-gray-500">Balance</p>
            </div>

            <div className="text-center">
              <p className="text-xl sm:text-2xl font-semibold text-emerald-700">
                {credits?.total_purchased ?? 0}
              </p>
              <p className="text-xs text-gray-500">Total purchased</p>
            </div>

            <div className="text-center">
              <p className="text-xl sm:text-2xl font-semibold text-[#a67d4d]">
                {credits?.total_used ?? 0}
              </p>
              <p className="text-xs text-gray-500">Total used</p>
            </div>
          </div>
        </div>

        {/* Bio */}
        {selectedUser.bio && (
          <div>
            <DetailHeading>Bio</DetailHeading>
            <p className="text-gray-700 bg-gray-50 p-3 rounded-2xl text-sm break-words">
              {selectedUser.bio}
            </p>
          </div>
        )}

        {/* Location */}
        <div>
          <DetailHeading>Location</DetailHeading>
          <div className="grid grid-cols-2 gap-2">
            <DetailTile label="Country">{show(selectedUser.country)}</DetailTile>
            <DetailTile label="State">{show(selectedUser.state)}</DetailTile>
            <DetailTile label="City">{show(selectedUser.city)}</DetailTile>
            <DetailTile label="Member since">
              {formatDate(selectedUser.created_at)}
            </DetailTile>
          </div>
        </div>

        {/* Appearance */}
        <div>
          <DetailHeading>Appearance</DetailHeading>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <DetailTile label="Height">{show(selectedUser.height)}</DetailTile>
            <DetailTile label="Body type">
              {show(selectedUser.body_type)}
            </DetailTile>
            <DetailTile label="Hair colour">
              {show(selectedUser.hair_color)}
            </DetailTile>
            <DetailTile label="Eye colour">
              {show(selectedUser.eye_color)}
            </DetailTile>
          </div>
        </div>

        {/* Preferences */}
        <div>
          <DetailHeading>Preferences</DetailHeading>
          <div className="grid grid-cols-2 gap-2">
            <DetailTile label="Looking for">
              {show(selectedUser.looking_gender)}
            </DetailTile>
            <DetailTile label="Marital status">
              {show(selectedUser.marital_status)}
            </DetailTile>
            <DetailTile label="Age range">
              {selectedUser.min_age_preference} -{" "}
              {selectedUser.max_age_preference}
            </DetailTile>
            <DetailTile label="Max distance">
              {selectedUser.max_distance_km || 50} km
            </DetailTile>
          </div>
        </div>

        {/* Interests */}
        {selectedUser.interests && selectedUser.interests.length > 0 && (
          <div>
            <DetailHeading>Interests</DetailHeading>
            <div className="flex flex-wrap gap-2">
              {Array.isArray(selectedUser.interests) ? (
                selectedUser.interests.map((interest, idx) => (
                  <Badge key={idx} tone="plum">
                    {interest}
                  </Badge>
                ))
              ) : (
                <p className="text-gray-500 text-sm">No interests listed</p>
              )}
            </div>
          </div>
        )}

        {/* Relationship Goals */}
        {selectedUser.relationship_goals &&
          selectedUser.relationship_goals.length > 0 && (
            <div>
              <DetailHeading>Relationship goals</DetailHeading>
              <div className="flex flex-wrap gap-2">
                {Array.isArray(selectedUser.relationship_goals) ? (
                  selectedUser.relationship_goals.map((goal, idx) => (
                    <Badge key={idx} tone="gold">
                      {goal}
                    </Badge>
                  ))
                ) : (
                  <p className="text-gray-500 text-sm">No goals listed</p>
                )}
              </div>
            </div>
          )}

        {/* Lifestyle */}
        <div>
          <DetailHeading>Lifestyle</DetailHeading>
          <div className="grid grid-cols-3 gap-2">
            <DetailTile label="Smoker" center>
              {show(selectedUser.smoker)}
            </DetailTile>
            <DetailTile label="Tattoo" center>
              {show(selectedUser.tattoo)}
            </DetailTile>
            <DetailTile label="Piercing" center>
              {show(selectedUser.piercing)}
            </DetailTile>
          </div>
        </div>

        {/* Transportation */}
        {selectedUser.transportation && (
          <div>
            <DetailHeading>Transportation</DetailHeading>
            <p className="text-gray-700 text-sm">{selectedUser.transportation}</p>
          </div>
        )}
      </div>
    );
  }

  const countryName = COUNTRIES.find((c) => c.code === selectedCountry)?.name;

  return (
    <AdminLayout
      eyebrow="Admin · Users"
      title={`Users · ${countryName || ""}`}
      subtitle="Look up members, check their credits, and block or suspend accounts."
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
      {/* Toolbar */}
      <div className={`${cardCls} p-3 sm:p-4 mb-6`}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name, email, bio, city or state…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`${inputCls} pl-11 pr-11`}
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
          {!loading && (
            <p className="text-sm text-gray-500 sm:text-right shrink-0">
              {searchQuery
                ? `Found ${totalCount} user${totalCount !== 1 ? "s" : ""} matching "${searchQuery}"`
                : `Showing ${users.length} of ${totalCount} users`}
            </p>
          )}
        </div>
      </div>

      {/* Error message */}
      {error && (
        <ErrorBanner onDismiss={() => setError(null)}>
          Couldn’t load users: {error}
        </ErrorBanner>
      )}

      <div className={`${cardCls} overflow-hidden`}>
        {/* Loading indicator */}
        {loading ? (
          <LoadingState label="Loading users…" />
        ) : users.length === 0 ? (
          <EmptyState
            icon={searchQuery ? Search : Users}
            title={
              searchQuery
                ? `No users match “${searchQuery}”`
                : `No users found for ${countryName}`
            }
          />
        ) : (
          /* Users table */
          <div className="overflow-x-auto max-h-[70vh] overflow-y-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="sticky top-0 z-10 bg-gray-50/95 backdrop-blur text-left text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 sm:px-5 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Age / gender</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 sm:px-5 py-3 font-semibold text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((user) => {
                  const isBlocked = isUserBlocked(user.user_id);
                  const isSuspended = user.role === "suspended";
                  return (
                    <tr
                      key={user.id}
                      onClick={() => openUserModal(user)}
                      className={`cursor-pointer transition hover:bg-[#8b4b6b]/[0.04] ${
                        isSuspended ? "bg-red-50/40" : ""
                      }`}
                    >
                      <td className="px-4 sm:px-5 py-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {user.profile_img ? (
                            <img
                              src={user.profile_img}
                              alt={user.display_name}
                              className="w-10 h-10 rounded-full object-cover shrink-0"
                              onError={(e) => (e.target.style.display = "none")}
                            />
                          ) : (
                            <div className="w-10 h-10 shrink-0 rounded-full bg-[#8b4b6b]/10 flex items-center justify-center font-semibold text-[#8b4b6b]">
                              {user.display_name?.charAt(0) || "U"}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate max-w-[220px]">
                              {user.display_name}
                            </p>
                            <p className="text-xs text-gray-500 truncate max-w-[220px]">
                              {user.email || "No email"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                        {user.age ? `${user.age} yrs` : "–"}
                        {user.gender && ` · ${user.gender}`}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {user.city && `${user.city}, `}
                        {user.state && `${user.state}, `}
                        {user.country}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {isBlocked && <Badge tone="red">Blocked</Badge>}
                          {isSuspended && <Badge tone="amber">Suspended</Badge>}
                          {!isBlocked && !isSuspended && (
                            <Badge tone="green">{user.role || "user"}</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 sm:px-5 py-3 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openUserModal(user);
                          }}
                          className={`${secondaryBtnCls} h-9 px-3`}
                        >
                          <Eye className="w-4 h-4" />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {!loading && !searchQuery && totalPages > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPrev={() => {
            setCurrentPage((p) => Math.max(1, p - 1));
            fetchUsers(currentPage - 1, searchQuery);
          }}
          onNext={() => {
            setCurrentPage((p) => Math.min(totalPages, p + 1));
            fetchUsers(currentPage + 1, searchQuery);
          }}
          onPage={(pageNum) => {
            setCurrentPage(pageNum);
            fetchUsers(pageNum, searchQuery);
          }}
        />
      )}

      {/* User Details Modal */}
      {showUserModal && selectedUser && (
        <Modal
          title="User details"
          icon={UserRound}
          onClose={closeModal}
          footer={
            <button onClick={closeModal} className={secondaryBtnCls}>
              Close
            </button>
          }
        >
          {renderUserDetails()}
        </Modal>
      )}
    </AdminLayout>
  );
}
