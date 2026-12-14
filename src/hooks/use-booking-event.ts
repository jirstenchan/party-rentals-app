import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { fetchEvent, type EventDetailDto } from "@/lib/events-api";

export function useBookingEvent(id: string | undefined) {
  const [event, setEvent] = useState<EventDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    const request = new AbortController();
    setLoading(true);
    setError(null);

    async function load() {
      try {
        if (!id) throw new Error("Event not found.");
        const result = await fetchEvent(id, request.signal);
        if (!request.signal.aborted) setEvent(result);
      } catch (e) {
        if (!request.signal.aborted) {
          setError(e instanceof Error ? e.message : "Couldn't load this event.");
        }
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => request.abort();
  }, [id]));

  return { event: event?.id === id ? event : null, loading, error };
}
