import AsyncStorage from "@react-native-async-storage/async-storage";

type SavedEventsSnapshot = {
  ids: readonly string[];
  status: "loading" | "ready" | "error";
};

export const initialSavedEvents: SavedEventsSnapshot = { ids: [], status: "loading" };
const stores = new Map<string, ReturnType<typeof createStore>>();

export function getSavedEventsStore(userId: string) {
  const existing = stores.get(userId);
  if (existing) return existing;

  const store = createStore(`saved-events:v1:${userId}`);
  stores.set(userId, store);
  return store;
}

function createStore(key: string) {
  const listeners = new Set<() => void>();
  let snapshot = initialSavedEvents;
  let read: Promise<void> | null = null;
  let write = Promise.resolve();

  function publish(next: SavedEventsSnapshot) {
    snapshot = next;
    listeners.forEach((listener) => listener());
  }

  function load() {
    if (snapshot.status === "ready") return Promise.resolve();
    if (!read) {
      publish(initialSavedEvents);
      read = AsyncStorage.getItem(key)
        .then((value) => {
          const parsed: unknown = value ? JSON.parse(value) : [];
          const ids = Array.isArray(parsed)
            ? [...new Set(parsed.filter((id): id is string => typeof id === "string" && id.length > 0))]
            : [];
          publish({ ids, status: "ready" });
        })
        .catch(() => publish({ ids: [], status: "error" }))
        .finally(() => { read = null; });
    }
    return read;
  }

  function setSaved(id: string, saved: boolean) {
    const update = write.then(async () => {
      await load();
      if (snapshot.status !== "ready") throw new Error("Couldn't read saved events.");
      if (snapshot.ids.includes(id) === saved) return;

      const ids = saved ? [...snapshot.ids, id] : snapshot.ids.filter((item) => item !== id);
      await AsyncStorage.setItem(key, JSON.stringify(ids));
      publish({ ids, status: "ready" });
    });
    // One failed write must not prevent queued changes or a retry.
    write = update.catch(() => {});
    return update;
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    load,
    setSaved,
  };
}
