// src/pages/admin/CityManagement.jsx
import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabaseClient";
import { authFetch } from "../../lib/authFetch";
import {
  Plus,
  RefreshCw,
  ChevronRight,
  Pencil,
  Trash2,
  ListPlus,
  MapPinned,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import AdminLayout, {
  Badge,
  EmptyState,
  LoadingState,
  Modal,
} from "./AdminLayout";
import {
  PRIMARY_GRADIENT,
  cardCls,
  iconBtnCls,
  iconDangerBtnCls,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
  textareaCls,
} from "./adminUi";

const COUNTRIES = [
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
  { code: "ZA", name: "South Africa" },
];

export default function CityManagement() {
  const [selectedCountry, setSelectedCountry] = useState("US");
  const [states, setStates] = useState([]);
  const [expandedStates, setExpandedStates] = useState({});
  const [cities, setCities] = useState({});
  const [loading, setLoading] = useState(false);
  const [loadingCities, setLoadingCities] = useState({});
  const [toast, setToast] = useState(null);
  const [showAddStateModal, setShowAddStateModal] = useState(false);
  const [newStateName, setNewStateName] = useState("");
  const [showAddCityModal, setShowAddCityModal] = useState(false);
  const [selectedStateId, setSelectedStateId] = useState(null);
  const [newCityData, setNewCityData] = useState({
    city_name: "",
    latitude: "",
    longitude: "",
  });
  const [editingCity, setEditingCity] = useState(null);
  const [editingState, setEditingState] = useState(null);
  const [showBulkAddModal, setShowBulkAddModal] = useState(false);
  const [bulkCityData, setBulkCityData] = useState("");

  // Fetch states when country changes
  useEffect(() => {
    fetchStates();
  }, [selectedCountry]);

  const fetchStates = async () => {
    setLoading(true);
    try {
      const res = await authFetch(
        `https://operator-api-production-de23.up.railway.app/admin/states?country_code=${selectedCountry}`,
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );
      const data = await res.json();
      if (res.ok) {
        setStates(data.states || []);
      } else {
        showToast(data.error || "Failed to fetch states", "error");
      }
    } catch (err) {
      console.error("Error fetching states:", err);
      showToast("Failed to fetch states", "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchCities = async (stateId) => {
    setLoadingCities((prev) => ({ ...prev, [stateId]: true }));
    try {
      const res = await authFetch(
        `https://operator-api-production-de23.up.railway.app/admin/cities?state_id=${stateId}`,
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );
      const data = await res.json();
      if (res.ok) {
        setCities((prev) => ({ ...prev, [stateId]: data.cities || [] }));
      } else {
        showToast(data.error || "Failed to fetch cities", "error");
      }
    } catch (err) {
      console.error("Error fetching cities:", err);
      showToast("Failed to fetch cities", "error");
    } finally {
      setLoadingCities((prev) => ({ ...prev, [stateId]: false }));
    }
  };

  const toggleState = (stateId) => {
    setExpandedStates((prev) => {
      const isExpanded = !prev[stateId];
      if (isExpanded && !cities[stateId]) {
        fetchCities(stateId);
      }
      return { ...prev, [stateId]: isExpanded };
    });
  };

  // Add State
  const handleAddState = async () => {
    if (!newStateName.trim()) {
      showToast("State name is required", "error");
      return;
    }

    try {
      const res = await authFetch(
        "https://operator-api-production-de23.up.railway.app/admin/states",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            country_code: selectedCountry,
            state_name: newStateName.trim(),
          }),
        },
      );
      const data = await res.json();
      if (res.ok) {
        showToast(`✅ State "${newStateName}" added successfully!`, "success");
        setNewStateName("");
        setShowAddStateModal(false);
        fetchStates();
      } else {
        showToast(data.error || "Failed to add state", "error");
      }
    } catch (err) {
      console.error("Error adding state:", err);
      showToast("Failed to add state", "error");
    }
  };

  // Edit State
  const handleEditState = async (stateId, newName) => {
    if (!newName.trim()) {
      showToast("State name is required", "error");
      return;
    }

    try {
      const res = await authFetch(
        `https://operator-api-production-de23.up.railway.app/admin/states/${stateId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ state_name: newName.trim() }),
        },
      );
      const data = await res.json();
      if (res.ok) {
        showToast(`✅ State updated successfully!`, "success");
        setEditingState(null);
        fetchStates();
      } else {
        showToast(data.error || "Failed to update state", "error");
      }
    } catch (err) {
      console.error("Error updating state:", err);
      showToast("Failed to update state", "error");
    }
  };

  // Delete State
  const handleDeleteState = async (stateId, stateName) => {
    if (
      !window.confirm(
        `Are you sure you want to delete "${stateName}" and all its cities?`,
      )
    )
      return;

    try {
      const res = await authFetch(
        `https://operator-api-production-de23.up.railway.app/admin/states/${stateId}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
        },
      );
      const data = await res.json();
      if (res.ok) {
        showToast(`✅ "${stateName}" deleted successfully!`, "success");
        fetchStates();
      } else {
        showToast(data.error || "Failed to delete state", "error");
      }
    } catch (err) {
      console.error("Error deleting state:", err);
      showToast("Failed to delete state", "error");
    }
  };

  // Add City
  const handleAddCity = async () => {
    if (!newCityData.city_name.trim()) {
      showToast("City name is required", "error");
      return;
    }

    try {
      const res = await authFetch(
        "https://operator-api-production-de23.up.railway.app/admin/cities",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            state_id: selectedStateId,
            city_name: newCityData.city_name.trim(),
            latitude: newCityData.latitude || null,
            longitude: newCityData.longitude || null,
          }),
        },
      );
      const data = await res.json();
      if (res.ok) {
        showToast(
          `✅ "${newCityData.city_name}" added successfully!`,
          "success",
        );
        setNewCityData({ city_name: "", latitude: "", longitude: "" });
        setShowAddCityModal(false);
        fetchCities(selectedStateId);
        fetchStates(); // Update count
      } else {
        showToast(data.error || "Failed to add city", "error");
      }
    } catch (err) {
      console.error("Error adding city:", err);
      showToast("Failed to add city", "error");
    }
  };

  // Bulk Add Cities
  const handleBulkAddCities = async () => {
    if (!bulkCityData.trim()) {
      showToast("Please enter city data", "error");
      return;
    }

    try {
      const lines = bulkCityData.split("\n").filter((line) => line.trim());
      const cities = lines.map((line) => {
        const parts = line.split(",").map((s) => s.trim());
        return {
          city_name: parts[0],
          latitude: parts[1] || null,
          longitude: parts[2] || null,
        };
      });

      const res = await authFetch(
        "https://operator-api-production-de23.up.railway.app/admin/cities/bulk",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            state_id: selectedStateId,
            cities: cities,
          }),
        },
      );
      const data = await res.json();
      if (res.ok) {
        showToast(`✅ ${data.added} cities added successfully!`, "success");
        setBulkCityData("");
        setShowBulkAddModal(false);
        fetchCities(selectedStateId);
        fetchStates();
      } else {
        showToast(data.error || "Failed to add cities", "error");
      }
    } catch (err) {
      console.error("Error bulk adding cities:", err);
      showToast("Failed to add cities", "error");
    }
  };

  // Edit City
  const handleEditCity = async (cityId, cityData, stateId = selectedStateId) => {
    try {
      const res = await authFetch(
        `https://operator-api-production-de23.up.railway.app/admin/cities/${cityId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            city_name: cityData.city_name.trim(),
            latitude: cityData.latitude || null,
            longitude: cityData.longitude || null,
          }),
        },
      );
      const data = await res.json();
      if (res.ok) {
        showToast(`✅ City updated successfully!`, "success");
        setEditingCity(null);
        fetchCities(stateId);
        fetchStates();
      } else {
        showToast(data.error || "Failed to update city", "error");
      }
    } catch (err) {
      console.error("Error updating city:", err);
      showToast("Failed to update city", "error");
    }
  };

  // Delete City
  const handleDeleteCity = async (cityId, cityName, stateId = selectedStateId) => {
    if (!window.confirm(`Are you sure you want to delete "${cityName}"?`))
      return;

    try {
      const res = await authFetch(
        `https://operator-api-production-de23.up.railway.app/admin/cities/${cityId}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
        },
      );
      const data = await res.json();
      if (res.ok) {
        showToast(`✅ "${cityName}" deleted successfully!`, "success");
        fetchCities(stateId);
        fetchStates();
      } else {
        showToast(data.error || "Failed to delete city", "error");
      }
    } catch (err) {
      console.error("Error deleting city:", err);
      showToast("Failed to delete city", "error");
    }
  };

  const showToast = (message, type = "info") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const countryName = COUNTRIES.find((c) => c.code === selectedCountry)?.name;

  return (
    <AdminLayout
      eyebrow="Admin · Cities"
      title="States & cities"
      subtitle="Manage the states and cities people can pick for each country."
      actions={
        <button
          onClick={() => setShowAddStateModal(true)}
          className={primaryBtnCls}
          style={PRIMARY_GRADIENT}
        >
          <Plus className="w-4 h-4" />
          Add state
        </button>
      }
    >
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 right-4 left-4 sm:left-auto z-[70] flex justify-end pointer-events-none">
          <div
            role="status"
            className={`pointer-events-auto flex items-start gap-2 max-w-sm px-4 py-3 rounded-2xl shadow-lg border text-sm font-medium ${
              toast.type === "error"
                ? "bg-red-50 border-red-200 text-red-800"
                : toast.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-white border-gray-200 text-gray-800"
            }`}
          >
            {toast.type === "error" ? (
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            )}
            <p className="break-words">{toast.message}</p>
          </div>
        </div>
      )}

      {/* Country Selector */}
      <div className={`${cardCls} p-3 sm:p-4 mb-6`}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <label
            htmlFor="city-admin-country"
            className="text-sm font-medium text-gray-700 shrink-0"
          >
            Country
          </label>
          <select
            id="city-admin-country"
            value={selectedCountry}
            onChange={(e) => setSelectedCountry(e.target.value)}
            className={`${inputCls} sm:max-w-xs`}
          >
            {COUNTRIES.map((country) => (
              <option key={country.code} value={country.code}>
                {country.name}
              </option>
            ))}
          </select>
          <button
            onClick={fetchStates}
            className={`${secondaryBtnCls} sm:ml-auto`}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* States List */}
      <div className={`${cardCls} overflow-hidden`}>
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-gray-100 bg-gray-50/60">
          <h2 className="text-sm font-semibold text-gray-900">
            States in {countryName}
          </h2>
          {!loading && <Badge tone="plum">{states.length}</Badge>}
        </div>
        {loading ? (
          <LoadingState label="Loading states…" />
        ) : states.length === 0 ? (
          <EmptyState icon={MapPinned} title={`No states found for ${countryName}`}>
            Use “Add state” to create one.
          </EmptyState>
        ) : (
          <div className="divide-y divide-gray-100">
            {states.map((state) => (
              <div key={state.id} className="bg-white">
                {/* State Header */}
                <div
                  className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 cursor-pointer hover:bg-[#8b4b6b]/[0.03] transition"
                  onClick={() => toggleState(state.id)}
                >
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <ChevronRight
                      className={`w-5 h-5 shrink-0 text-gray-400 transition-transform ${expandedStates[state.id] ? "rotate-90 text-[#8b4b6b]" : ""}`}
                    />
                    {editingState === state.id ? null : (
                      <span className="font-semibold text-gray-900 truncate">
                        {state.state_name}
                      </span>
                    )}
                    {editingState !== state.id && (
                      <Badge>
                        {state.city_count || 0}{" "}
                        {(state.city_count || 0) === 1 ? "city" : "cities"}
                      </Badge>
                    )}
                  </div>
                  <div
                    className="flex items-center gap-1 min-w-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {editingState === state.id ? (
                      <input
                        type="text"
                        defaultValue={state.state_name}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            handleEditState(state.id, e.target.value);
                          }
                          if (e.key === "Escape") {
                            setEditingState(null);
                          }
                        }}
                        onBlur={(e) => {
                          if (e.target.value !== state.state_name) {
                            handleEditState(state.id, e.target.value);
                          } else {
                            setEditingState(null);
                          }
                        }}
                        className={`${inputCls} h-10 w-full max-w-[16rem]`}
                        aria-label="State name"
                        autoFocus
                      />
                    ) : (
                      <>
                        <button
                          onClick={() => setEditingState(state.id)}
                          className={iconBtnCls}
                          aria-label={`Rename ${state.state_name}`}
                          title="Rename"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() =>
                            handleDeleteState(state.id, state.state_name)
                          }
                          className={iconDangerBtnCls}
                          aria-label={`Delete ${state.state_name}`}
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Cities List */}
                {expandedStates[state.id] && (
                  <div className="px-3 sm:px-5 pb-4 pt-1 bg-[#fffafc]">
                    {loadingCities[state.id] ? (
                      <LoadingState label="Loading cities…" compact />
                    ) : (
                      <>
                        {(cities[state.id] || []).length === 0 ? (
                          <p className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-6 text-center text-sm text-gray-500">
                            No cities in {state.state_name} yet.
                          </p>
                        ) : (
                          <div className="rounded-2xl border border-gray-200/70 bg-white overflow-x-auto max-h-96 overflow-y-auto">
                            <table className="w-full min-w-[480px] text-sm">
                              <thead className="sticky top-0 z-10 bg-gray-50/95 backdrop-blur text-left text-xs uppercase tracking-wide text-gray-500">
                                <tr>
                                  <th className="px-4 py-2.5 font-semibold">
                                    City name
                                  </th>
                                  <th className="px-4 py-2.5 font-semibold">
                                    Latitude
                                  </th>
                                  <th className="px-4 py-2.5 font-semibold">
                                    Longitude
                                  </th>
                                  <th className="px-4 py-2.5 font-semibold text-right">
                                    Actions
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                {(cities[state.id] || []).map((city) => (
                                  <tr
                                    key={city.id}
                                    className="hover:bg-[#8b4b6b]/[0.03]"
                                  >
                                    <td className="px-4 py-1.5 text-gray-900 font-medium">
                                      {editingCity === city.id ? (
                                        <input
                                          type="text"
                                          defaultValue={city.city_name}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              handleEditCity(
                                                city.id,
                                                {
                                                  city_name: e.target.value,
                                                  latitude: city.latitude,
                                                  longitude: city.longitude,
                                                },
                                                state.id,
                                              );
                                            }
                                            if (e.key === "Escape") {
                                              setEditingCity(null);
                                            }
                                          }}
                                          onBlur={(e) => {
                                            if (
                                              e.target.value !== city.city_name
                                            ) {
                                              handleEditCity(
                                                city.id,
                                                {
                                                  city_name: e.target.value,
                                                  latitude: city.latitude,
                                                  longitude: city.longitude,
                                                },
                                                state.id,
                                              );
                                            } else {
                                              setEditingCity(null);
                                            }
                                          }}
                                          className={`${inputCls} h-10`}
                                          aria-label="City name"
                                          autoFocus
                                        />
                                      ) : (
                                        city.city_name
                                      )}
                                    </td>
                                    <td className="px-4 py-1.5 text-gray-600 tabular-nums">
                                      {city.latitude || "-"}
                                    </td>
                                    <td className="px-4 py-1.5 text-gray-600 tabular-nums">
                                      {city.longitude || "-"}
                                    </td>
                                    <td className="px-4 py-1.5">
                                      <div className="flex justify-end gap-1">
                                        <button
                                          onClick={() => setEditingCity(city.id)}
                                          className={iconBtnCls}
                                          aria-label={`Rename ${city.city_name}`}
                                          title="Rename"
                                        >
                                          <Pencil className="w-4 h-4" />
                                        </button>
                                        <button
                                          onClick={() =>
                                            handleDeleteCity(
                                              city.id,
                                              city.city_name,
                                              state.id,
                                            )
                                          }
                                          className={iconDangerBtnCls}
                                          aria-label={`Delete ${city.city_name}`}
                                          title="Delete"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Add City Buttons */}
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            onClick={() => {
                              setSelectedStateId(state.id);
                              setNewCityData({
                                city_name: "",
                                latitude: "",
                                longitude: "",
                              });
                              setShowAddCityModal(true);
                            }}
                            className={`${secondaryBtnCls} h-10`}
                          >
                            <Plus className="w-4 h-4" />
                            Add city
                          </button>
                          <button
                            onClick={() => {
                              setSelectedStateId(state.id);
                              setBulkCityData("");
                              setShowBulkAddModal(true);
                            }}
                            className={`${secondaryBtnCls} h-10`}
                          >
                            <ListPlus className="w-4 h-4" />
                            Bulk add
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add State Modal */}
      {showAddStateModal && (
        <Modal
          title="Add new state"
          icon={MapPinned}
          maxWidth="max-w-md"
          onClose={() => setShowAddStateModal(false)}
          footer={
            <>
              <button
                onClick={() => setShowAddStateModal(false)}
                className={secondaryBtnCls}
              >
                Cancel
              </button>
              <button
                onClick={handleAddState}
                className={primaryBtnCls}
                style={PRIMARY_GRADIENT}
              >
                Add state
              </button>
            </>
          }
        >
          <label className={labelCls}>State name · {countryName}</label>
          <input
            type="text"
            value={newStateName}
            onChange={(e) => setNewStateName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAddState();
              if (e.key === "Escape") setShowAddStateModal(false);
            }}
            className={inputCls}
            placeholder="Enter state name..."
            autoFocus
          />
        </Modal>
      )}

      {/* Add City Modal */}
      {showAddCityModal && (
        <Modal
          title="Add new city"
          icon={Plus}
          maxWidth="max-w-md"
          onClose={() => setShowAddCityModal(false)}
          footer={
            <>
              <button
                onClick={() => setShowAddCityModal(false)}
                className={secondaryBtnCls}
              >
                Cancel
              </button>
              <button
                onClick={handleAddCity}
                className={primaryBtnCls}
                style={PRIMARY_GRADIENT}
              >
                Add city
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <div>
              <label className={labelCls}>City name *</label>
              <input
                type="text"
                value={newCityData.city_name}
                onChange={(e) =>
                  setNewCityData({
                    ...newCityData,
                    city_name: e.target.value,
                  })
                }
                className={inputCls}
                placeholder="Enter city name..."
                autoFocus
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Latitude (optional)</label>
                <input
                  type="number"
                  step="any"
                  value={newCityData.latitude}
                  onChange={(e) =>
                    setNewCityData({ ...newCityData, latitude: e.target.value })
                  }
                  className={inputCls}
                  placeholder="e.g. 34.0522"
                />
              </div>
              <div>
                <label className={labelCls}>Longitude (optional)</label>
                <input
                  type="number"
                  step="any"
                  value={newCityData.longitude}
                  onChange={(e) =>
                    setNewCityData({
                      ...newCityData,
                      longitude: e.target.value,
                    })
                  }
                  className={inputCls}
                  placeholder="e.g. -118.2437"
                />
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Bulk Add Modal */}
      {showBulkAddModal && (
        <Modal
          title="Bulk add cities"
          icon={ListPlus}
          maxWidth="max-w-lg"
          onClose={() => setShowBulkAddModal(false)}
          footer={
            <>
              <button
                onClick={() => setShowBulkAddModal(false)}
                className={secondaryBtnCls}
              >
                Cancel
              </button>
              <button
                onClick={handleBulkAddCities}
                className={primaryBtnCls}
                style={PRIMARY_GRADIENT}
              >
                Add all
              </button>
            </>
          }
        >
          <p className="text-sm text-gray-500 mb-4">
            Enter one city per line in this format:{" "}
            <code className="bg-gray-100 px-2 py-1 rounded-lg text-xs text-gray-700">
              City Name, Latitude, Longitude
            </code>
          </p>
          <label className={labelCls}>Cities</label>
          <textarea
            value={bulkCityData}
            onChange={(e) => setBulkCityData(e.target.value)}
            rows={8}
            className={`${textareaCls} font-mono`}
            placeholder="Los Angeles, 34.0522, -118.2437&#10;San Francisco, 37.7749, -122.4194&#10;San Diego, 32.7157, -117.1611"
          />
        </Modal>
      )}
    </AdminLayout>
  );
}
