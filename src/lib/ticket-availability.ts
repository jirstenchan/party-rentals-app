import type { EventDto } from "@/lib/events-api";

type EventSchedule = Pick<EventDto, "status"> & { endTime?: string | null };

export function getTicketPurchaseBlockReason(event: EventSchedule, now: number) {
  const end = Date.parse(event.endTime ?? "");
  if (end <= now) return "This event has ended. Ticket sales are closed.";
  if (event.status !== "published" || !Number.isFinite(end)) {
    return "Tickets are unavailable for this event.";
  }
  return null;
}
