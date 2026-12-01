import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { getSavedEventsStore, initialSavedEvents } from "@/lib/saved-events";

const SavedEventsContext = createContext<ReturnType<typeof getSavedEventsStore> | null>(null);
const emptySnapshot = () => initialSavedEvents;
const emptySubscription = () => () => {};

export function SavedEventsProvider({ userId, children }: { userId?: string; children: ReactNode }) {
  const store = userId ? getSavedEventsStore(userId) : null;
  useEffect(() => { void store?.load(); }, [store]);

  return <SavedEventsContext.Provider value={store}>{children}</SavedEventsContext.Provider>;
}

export function useSavedEvents() {
  const store = useContext(SavedEventsContext);
  const snapshot = useSyncExternalStore(
    store?.subscribe ?? emptySubscription,
    store?.getSnapshot ?? emptySnapshot,
    emptySnapshot,
  );
  return { ...snapshot, load: store?.load, setSaved: store?.setSaved };
}
