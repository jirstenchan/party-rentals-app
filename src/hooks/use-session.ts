import { useEffect, useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";
import { readSession, sessionSnapshot, subscribeSession } from "@/lib/session";
import { supabase } from "@/lib/supabase";

export function useSession() {
  return useSyncExternalStore(subscribeSession, sessionSnapshot, () => undefined);
}

// Called once by the root layout. The browser manages its own visibility changes.
export function useSessionRefresh() {
  useEffect(() => {
    if (Platform.OS === "web") return;
    function update(state: string) {
      if (state === "active") {
        void supabase.auth.startAutoRefresh();
        if (sessionSnapshot()) void readSession().catch(() => {
          // Supabase retries network failures. Keep the current screen until sign-out.
        });
      } else {
        void supabase.auth.stopAutoRefresh();
      }
    }
    const subscription = AppState.addEventListener("change", update);
    if (AppState.currentState) update(AppState.currentState);
    return () => {
      subscription.remove();
      void supabase.auth.stopAutoRefresh();
    };
  }, []);
}
