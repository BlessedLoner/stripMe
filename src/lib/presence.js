// ==========================================
// "On the site" check-in + unseen likes count
// ==========================================
// While a signed-in member has the site open and visible, tell the API
// once a minute. Members seen in the last few minutes count as active,
// so profile likes reach them as a badge instead of an email.
// The reply carries the unseen likes count for the header badge.

import { useEffect, useSyncExternalStore } from "react";
import { authFetch } from "./authFetch";
import { API_URL } from "./payments";

const INTERVAL_MS = 60 * 1000;

let unseenLikes = 0;
const listeners = new Set();

function setUnseenLikes(n) {
  const next = Math.max(0, Number(n) || 0);
  if (next === unseenLikes) return;
  unseenLikes = next;
  listeners.forEach((l) => l());
}

export function useUnseenLikes() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => unseenLikes,
  );
}

export function clearUnseenLikes() {
  setUnseenLikes(0);
}

async function ping() {
  if (document.visibilityState !== "visible") return;
  try {
    const res = await authFetch(`${API_URL}/account/heartbeat`, { method: "POST" });
    if (!res.ok) return;
    const data = await res.json().catch(() => ({}));
    setUnseenLikes(data.unseen_likes);
  } catch {
    // Offline or API down: try again next minute
  }
}

export function usePresence(user) {
  useEffect(() => {
    if (!user) {
      setUnseenLikes(0);
      return;
    }
    ping();
    const timer = setInterval(ping, INTERVAL_MS);
    const onVisible = () => document.visibilityState === "visible" && ping();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
}

export async function fetchLikes() {
  const res = await authFetch(`${API_URL}/account/likes`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not load likes.");
  return data.likes || [];
}

export async function markLikesSeen() {
  clearUnseenLikes();
  try {
    await authFetch(`${API_URL}/account/likes/seen`, { method: "POST" });
  } catch {
    // Not critical
  }
}
