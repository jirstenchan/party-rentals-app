import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState } from "react-native";
import type { EventDto } from "@/lib/events-api";

type EventSchedule = Pick<EventDto, "startTime" | "status">;
type EventEndSchedule = Pick<EventDto, "status"> & { endTime?: string | null };
const MAX_TIMEOUT_MS = 2_147_483_647;

export function isUpcomingEvent(event: EventSchedule, now: number) {
  return getEventStart(event) > now;
}

export function useEventStartClock(events: readonly EventSchedule[]) {
  return useEventClock(events, getEventStart);
}

export function useEventEndClock(events: readonly EventEndSchedule[]) {
  return useEventClock(events, getPublishedEventEnd);
}

export function isSaveableEvent(event: EventEndSchedule, now: number) {
  return getPublishedEventEnd(event) > now;
}

function getEventStart(event: EventSchedule) {
  return event.status === "cancelled" ? NaN : Date.parse(event.startTime);
}

function getPublishedEventEnd(event: EventEndSchedule) {
  return event.status === "published" ? Date.parse(event.endTime ?? "") : NaN;
}

function useEventClock<T>(events: readonly T[], getDeadline: (event: T) => number) {
  const [now, setNow] = useState(Date.now);
  const nextDeadline = events.reduce((next, event) => {
    const deadline = getDeadline(event);
    return deadline > now ? Math.min(next, deadline) : next;
  }, Infinity);

  useFocusEffect(
    useCallback(() => {
      if (!Number.isFinite(nextDeadline)) return;
      let timer: ReturnType<typeof setTimeout> | undefined;

      function updateAtDeadline() {
        clearTimeout(timer);
        const currentTime = Date.now();
        if (currentTime >= nextDeadline) {
          setNow(currentTime);
        } else {
          timer = setTimeout(updateAtDeadline, Math.min(nextDeadline - currentTime, MAX_TIMEOUT_MS));
        }
      }

      updateAtDeadline();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") updateAtDeadline();
      });
      return () => {
        clearTimeout(timer);
        subscription.remove();
      };
    }, [nextDeadline]),
  );

  return now;
}
