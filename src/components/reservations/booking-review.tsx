import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import {
  BookingButton,
  BookingEventCard,
  BookingRow,
  BookingScreen,
  formatBookingPrice,
  useBookingStyles,
} from "@/components/reservations/booking-layout";
import { ThemedText } from "@/components/themed-text";
import { useBookingEvent } from "@/hooks/use-booking-event";
import { useEventEndClock } from "@/hooks/use-event-start-clock";
import { createTableReservation, createTicketReservation, TicketSalesClosedError } from "@/lib/events-api";
import { getTicketPurchaseBlockReason } from "@/lib/ticket-availability";

type Props = {
  eventId?: string;
  itemId?: string;
  itemType: "ticket" | "table";
};

export function BookingReview({ eventId, itemId, itemType }: Props) {
  const { styles, theme } = useBookingStyles();
  const router = useRouter();
  const { event, loading, error } = useBookingEvent(eventId);
  const endClock = useEventEndClock(event ? [event] : []);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<Error | null>(null);
  const inFlight = useRef(false);
  const [reservation, setReservation] = useState<{
    reservationId: string;
    reservationItemId: string;
    paymentRequired: boolean;
  } | null>(null);
  const table = itemType === "table" ? event?.tables.find((row) => row.tableId === itemId) : null;
  const ticket = itemType === "ticket" ? event?.tickets.find((row) => row.ticketId === itemId) : null;
  const price = table?.tablePrice ?? ticket?.ticketPrice;
  const selection = table?.label ?? ticket?.name;
  const block = event && itemType === "ticket"
    ? getTicketPurchaseBlockReason(event, endClock)
    : table?.status !== "Available" && !reservation ? "This table is no longer available." : null;

  async function continueBooking() {
    if (!itemId || !event || block || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setSubmitError(null);

    try {
      let booking = reservation;
      if (!booking) {
        if (itemType === "table") {
          const result = await createTableReservation(itemId);
          booking = {
            ...result,
            paymentRequired: result.paymentRequired && !result.paymentSubmitted && result.reservationStatus === "Pending",
          };
        } else {
          booking = await createTicketReservation(itemId);
        }
        if (itemType === "table") setReservation(booking);
      }
      const { reservationId, reservationItemId, paymentRequired } = booking;

      if (paymentRequired) {
        router.push({
          pathname: "/payment",
          params: { reservationId, reservationItemId, itemType },
        });
      } else {
        router.replace({
          pathname: "/payment-proof",
          params: { reservationId, reservationItemId },
        });
      }
    } catch (e) {
      setSubmitError(e instanceof Error ? e : new Error("Couldn't reserve this booking."));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  const available = !loading && !error && event && selection && price != null;
  const failure = submitError?.message ?? block;
  return (
    <BookingScreen
      step="02 / 03 · REVIEW"
      title="Review booking"
      description="Check your selection before paying the event host."
      footer={available ? (
        <>
          {failure && <ThemedText accessibilityRole="alert" style={styles.alert}>{failure}</ThemedText>}
          <ThemedText style={styles.caption}>Total due · {formatBookingPrice(price)}</ThemedText>
          <BookingButton
            label={price > 0 ? "Continue to payment" : "Confirm booking"}
            onPress={() => void continueBooking()}
            busy={submitting}
            disabled={!!block || submitError instanceof TicketSalesClosedError}
          />
        </>
      ) : undefined}
    >
      {loading ? <ActivityIndicator accessibilityLabel="Loading booking" color={theme.accent} /> :
        available ? (
          <>
            <BookingEventCard event={event} />
            <View style={styles.panel}>
              <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Order summary</ThemedText>
              <BookingRow label="Reservation" value={selection} />
              {table?.capacity != null && <BookingRow label="Table capacity" value={`${table.capacity} guests`} />}
              <BookingRow label="Total due" value={formatBookingPrice(price)} total />
            </View>
          </>
        ) : <ThemedText accessibilityRole="alert" style={styles.alert}>{error ?? "This booking option could not be found."}</ThemedText>}
    </BookingScreen>
  );
}
