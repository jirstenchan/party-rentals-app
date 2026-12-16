import type { Session } from "@supabase/supabase-js";
import { readSession } from "@/lib/session";
import { supabase } from "@/lib/supabase";

const revoked = new Set([
  "refresh_token_not_found", "refresh_token_already_used", "session_expired",
  "session_not_found", "user_not_found", "user_banned",
]);

async function recover(rejected: Session) {
  const active = await readSession();
  if (!active || active.user.id !== rejected.user.id) return null;
  // Another request or the foreground refresh may already have replaced the token.
  if (active.access_token !== rejected.access_token) return active;

  const { data, error } = await supabase.auth.refreshSession();
  if (!error) return data.session?.user.id === rejected.user.id ? data.session : null;

  // The SDK can preserve an unexpired access token even after the refresh
  // credential is revoked. Never clear a newer session or log out on network errors.
  if (error.code && revoked.has(error.code)) {
    const latest = await readSession();
    if (latest?.access_token === rejected.access_token) {
      await supabase.auth.signOut({ scope: "local" });
    }
    return null;
  }
  throw error;
}

export async function authenticatedFetch(url: string, init: RequestInit = {}) {
  const session = await readSession();
  if (!session) throw new Error("Please sign in again.");
  const send = (token: string) => fetch(url, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  });
  const response = await send(session.access_token);
  if (response.status !== 401 || init.signal?.aborted) return response;

  const next = await recover(session);
  if (!next) throw new Error("Please sign in again.");
  // Never replay a payment, reservation, or other mutation automatically.
  if (init.method && init.method !== "GET") {
    throw new Error("Session refreshed. Please try again.");
  }
  const retry = await send(next.access_token);
  if (retry.status === 401) {
    throw new Error("Could not verify your account. Please try again.");
  }
  return retry;
}
