import type { Session } from "@supabase/supabase-js";
import { confirmedSession } from "@/lib/email-verification";
import { supabase } from "@/lib/supabase";

// All screens, including the root route guard, must observe the same snapshot.
// undefined means storage is still loading. null means signed out.
let current: Session | null | undefined;
const listeners = new Set<() => void>();
let unsubscribe: (() => void) | undefined;

export const sessionSnapshot = () => current;

function publish(session: Session | null) {
  current = confirmedSession(session);
  listeners.forEach((listener) => listener());
}

export function subscribeSession(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // A delayed initial read must not undo a later sign-in or sign-out.
      if (event === "INITIAL_SESSION" && current !== undefined) return;
      publish(event === "SIGNED_OUT" ? null : session);
    });
    unsubscribe = () => data.subscription.unsubscribe();
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      unsubscribe?.();
      unsubscribe = undefined;
      current = undefined;
    }
  };
}

export async function readSession() {
  const before = current;
  const { data, error } = await supabase.auth.getSession();
  // A temporary failure to refresh is different from an empty session store.
  if (error) throw error;
  if (current !== before) {
    if (current?.user.id !== before?.user.id) throw new Error("The account changed. Please try again.");
    return current;
  }
  if (!data.session && current) publish(null);
  return data.session;
}
