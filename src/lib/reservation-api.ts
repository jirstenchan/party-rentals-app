import { supabase } from "@/lib/supabase";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

type ReservationStatus = "Pending" | "Confirmed" | "Denied" | "Cancelled" | "Expired";

export type ReservationRowDto = {
  reservationId: string;
  reservationStatus: ReservationStatus;
  reservationItemId: string;
  itemType: "ticket" | "table";
  itemName: string | null;
  unitPrice: number;
  eventId: string;
  eventName: string;
  eventImageUrl?: string | null;
  eventLocation?: string | null;
  eventStartTime: string;
  eventEndTime: string;
  expiresAt?: string | null;
};

export type MyTicket = ReservationRowDto & {
  itemType: "ticket";
  reservationStatus: "Pending" | "Confirmed";
};

export type TicketScanResult =
  | { status: "invalid_ticket" }
  | {
      status: "checked_in" | "already_used";
      attendeeName: string;
      ticketName: string;
      eventName: string;
      scannedAt: string | null;
    };

export type MyTableReservation = {
  reservationId?: string;
  reservationItemId: string;
  reservationStatus: ReservationStatus;
  eventId: string;
  eventName: string;
  eventImageUrl?: string | null;
  eventLocation?: string | null;
  eventStartTime: string;
  eventEndTime?: string;
  tableLabel: string;
  capacity: number | null;
  unitPrice: number;
  paymentSubmitted: boolean;
  expiresAt: string | null;
  guestNames: string[];
};

export type ReservationSchedule = Pick<
  ReservationRowDto,
  "reservationItemId" | "eventStartTime"
> & { eventEndTime?: string };

function authHeaders(token: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function getToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function fetchMyReservations(
  signal?: AbortSignal,
  reservationId?: string,
): Promise<ReservationRowDto[]> {
  const token = await getToken();
  const filter = reservationId ? `&reservationId=${encodeURIComponent(reservationId)}` : "";
  const res = await fetch(`${API_URL}/api/reservations?scope=mine${filter}`, {
    headers: authHeaders(token),
    signal,
  });

  if (res.status === 401) throw new Error("You need to sign in.");
  if (!res.ok) throw new Error("Couldn't load reservations.");
  const body: { data: ReservationRowDto[] } = await res.json();
  return body.data;
}

export async function fetchMyBooking(
  reservationItemId: string,
  reservationId?: string,
  signal?: AbortSignal,
) {
  const reservations = await fetchMyReservations(signal, reservationId);
  const booking = reservations.find((row) => row.reservationItemId === reservationItemId);
  if (!booking) throw new Error("Reservation not found.");
  return booking;
}

export async function hasSubmittedBookingPayment(booking: ReservationRowDto, signal?: AbortSignal) {
  const token = await getToken();
  const id = encodeURIComponent(booking.reservationId);
  const res = await fetch(`${API_URL}/api/payments?reservationId=${id}`, {
    headers: authHeaders(token),
    signal,
  });
  if (!res.ok) throw new Error("Couldn't load the payment status.");
  const { data }: { data: { reservationItemId: string; paymentStatus: string | null }[] } = await res.json();
  return data.some((row) => row.reservationItemId === booking.reservationItemId && !!row.paymentStatus);
}

export async function fetchMyTableReservations(
  signal?: AbortSignal,
  reservationItemId?: string,
): Promise<MyTableReservation[]> {
  const token = await getToken();
  const filter = reservationItemId
    ? `?reservationItemId=${encodeURIComponent(reservationItemId)}`
    : "";
  const res = await fetch(`${API_URL}/api/reservations/tables${filter}`, {
    headers: authHeaders(token),
    signal,
  });
  if (res.status === 401) throw new Error("You need to sign in.");
  if (!res.ok) throw new Error("Couldn't load table reservations.");
  const body: { data: MyTableReservation[] } = await res.json();
  if (reservationItemId || body.data.every((booking) => booking.eventEndTime)) {
    return body.data;
  }

  // Older versions of the tables endpoint omit the end time.
  const reservations = await fetchMyReservations(signal);
  const eventEndTimes = new Map(
    reservations.map((row) => [row.eventId, row.eventEndTime] as const),
  );
  return body.data.map((booking) => ({
    ...booking,
    eventEndTime: booking.eventEndTime ?? eventEndTimes.get(booking.eventId),
  }));
}

export async function saveTableGuestNames(
  reservationItemId: string,
  names: string[],
  expectedNames: string[],
): Promise<string[]> {
  const token = await getToken();
  const res = await fetch(`${API_URL}/api/reservations/tables`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify({ reservationItemId, names, expectedNames }),
  });
  if (res.status === 401) throw new Error("You need to sign in.");
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "Couldn't save guest names.");
  return body.data;
}

export async function cancelTableReservation(reservationItemId: string): Promise<void> {
  const token = await getToken();
  const id = encodeURIComponent(reservationItemId);
  const res = await fetch(`${API_URL}/api/reservations/tables?reservationItemId=${id}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  if (res.status === 401) throw new Error("You need to sign in.");
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? "Couldn't cancel this reservation.");
  }
}

export async function cancelTicketHold(reservationItemId: string): Promise<void> {
  const token = await getToken();
  const id = encodeURIComponent(reservationItemId);
  const res = await fetch(`${API_URL}/api/reservations?reservationItemId=${id}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  if (res.status === 401) throw new Error("You need to sign in.");
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? "Couldn't cancel this ticket hold.");
  }
}

export async function fetchMyTickets(signal?: AbortSignal): Promise<MyTicket[]> {
  const reservations = await fetchMyReservations(signal);

  return reservations.filter(
    (row): row is MyTicket =>
      row.itemType === "ticket" &&
      (row.reservationStatus === "Pending" ||
        row.reservationStatus === "Confirmed"),
  );
}

export async function checkInTicket(
  eventId: string | undefined,
  ticketCode: string,
  signal: AbortSignal,
): Promise<TicketScanResult> {
  const token = await getToken();
  const path = eventId
    ? `/api/events/${encodeURIComponent(eventId)}/guests`
    : "/api/ticket/check-in";
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify({ itemId: ticketCode }),
    signal,
  });

  const result: TicketScanResult | null = await res.json().catch(() => null);
  if (res.ok && result?.status === "checked_in") return result;
  if (res.status === 409 && result?.status === "already_used") return result;
  if ((res.status === 400 || res.status === 404) && result?.status === "invalid_ticket") {
    return result;
  }
  throw new Error("Could not verify ticket.");
}

export function groupReservationsByEventTime<T extends ReservationSchedule>(
  reservations: readonly T[],
  now: number,
) {
  const upcoming: T[] = [];
  const history: T[] = [];
  let nextEventEnd = Infinity;

  for (const reservation of reservations) {
    const end = Date.parse(reservation.eventEndTime ?? "");
    if (end <= now) {
      history.push(reservation);
    } else {
      upcoming.push(reservation);
      if (end < nextEventEnd) nextEventEnd = end;
    }
  }

  upcoming.sort(
    (a, b) =>
      Date.parse(a.eventStartTime) - Date.parse(b.eventStartTime) ||
      a.reservationItemId.localeCompare(b.reservationItemId),
  );
  history.sort(
    (a, b) =>
      Date.parse(b.eventEndTime ?? "") - Date.parse(a.eventEndTime ?? "") ||
      a.reservationItemId.localeCompare(b.reservationItemId),
  );

  return { upcoming, history, nextEventEnd };
}
