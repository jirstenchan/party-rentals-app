import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { isSaveableEvent, useEventEndClock } from "@/hooks/use-event-start-clock";
import { useSavedEvents } from "@/hooks/use-saved-events";
import { EventNotFoundError, fetchEvent, type EventDto } from "@/lib/events-api";

export function useSavedEventList() {
  const { ids, status, load: loadSavedIds } = useSavedEvents();
  const [events, setEvents] = useState<EventDto[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const now = useEventEndClock(events);
  const visibleEvents = events.filter((event) =>
    ids.includes(event.id) && isSaveableEvent(event, now)
  );

  const loadEvents = useCallback(async () => {
    activeRequest.current?.abort();
    if (status !== "ready") return;
    if (ids.length === 0) {
      setEvents([]);
      setRefreshing(false);
      setError(null);
      setLoaded(true);
      return;
    }

    const request = new AbortController();
    activeRequest.current = request;
    setRefreshing(true);
    const results = await Promise.allSettled(ids.map((id) => fetchEvent(id, request.signal)));
    if (request.signal.aborted) return;
    activeRequest.current = null;

    const failed = results.some((result) =>
      result.status === "rejected" && !(result.reason instanceof EventNotFoundError)
    );
    setEvents((previous) => {
      const cached = new Map(previous.map((event) => [event.id, event]));
      return results.flatMap((result, index) => {
        if (result.status === "fulfilled") return [result.value];
        const lastKnown = cached.get(ids[index]);
        return lastKnown && !(result.reason instanceof EventNotFoundError) ? [lastKnown] : [];
      }).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
    });
    setError(failed ? "Couldn't load all saved events." : null);
    setRefreshing(false);
    setLoaded(true);
  }, [ids, status]);

  useFocusEffect(
    useCallback(() => {
      void loadEvents();
      return () => activeRequest.current?.abort();
    }, [loadEvents]),
  );

  return {
    events: visibleEvents,
    loading: status === "loading" || (status === "ready" && ids.length > 0 && !loaded),
    error: status === "error" ? "Couldn't open saved events." : error,
    refreshing,
    refresh: status === "error" ? loadSavedIds : loadEvents,
  };
}
