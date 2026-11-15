// fetch() that sends the logged-in user's Supabase token to operator-api.
// The API verifies the token (admin routes also check the admin role).
import { supabase } from "./supabaseClient";

export async function authFetch(url, options = {}) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const headers = new Headers(options.headers || {});
  if (session?.access_token) {
    headers.set("Authorization", `Bearer ${session.access_token}`);
  }

  return fetch(url, { ...options, headers });
}
