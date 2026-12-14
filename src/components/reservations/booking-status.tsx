import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import {
  BookingButton,
  BookingRow,
  BookingScreen,
  formatBookingPrice,
  useBookingStyles,
} from "@/components/reservations/booking-layout";
import { formatReservationDate, reservationReference } from "@/components/reservations/reservation-card";
import { ThemedText } from "@/components/themed-text";
import { fetchMyBooking, hasSubmittedBookingPayment, type ReservationRowDto } from "@/lib/reservation-api";

type Props = {
  id?: string;
  reservationId?: string;
  receipt?: boolean;
};

export function BookingStatus({ id, reservationId, receipt = false }: Props) {
  const router = useRouter();
  const { theme, styles } = useBookingStyles();
  const [booking, setBooking] = useState<ReservationRowDto | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    const request = new AbortController();
    setLoading(true);
    setError(null);

    async function load() {
      try {
        if (!id) throw new Error("Reservation not found.");
        const result = await fetchMyBooking(id, reservationId, request.signal);
        const paymentSubmitted = result.reservationStatus === "Pending" && result.unitPrice > 0
          ? await hasSubmittedBookingPayment(result, request.signal)
          : false;
        if (!request.signal.aborted) {
          setBooking(result);
          setSubmitted(paymentSubmitted);
        }
      } catch (e) {
        if (!request.signal.aborted) {
          setError(e instanceof Error ? e.message : "Couldn't load this reservation.");
        }
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => request.abort();
  }, [id, reservationId]));

  const ready = !loading && !error && booking;
  const state = booking?.reservationStatus;
  const table = booking?.itemType === "table";
  const awaitingPayment = state === "Pending" && !submitted && (booking?.unitPrice ?? 0) > 0;
  const reference = booking ? reservationReference(booking.reservationId) : null;
  const tone = state === "Confirmed" ? "success" : state === "Pending" ? "warning" : "danger";
  const status = state === "Pending"
    ? submitted ? (receipt ? "Under review" : "Payment under review")
      : awaitingPayment ? "Awaiting payment" : "Awaiting approval"
    : state;
  const title = !receipt ? "Booking details" :
    submitted ? "Receipt submitted" :
    state === "Confirmed" ? "Booking confirmed" :
    state === "Pending" && !awaitingPayment ? "Request submitted" : "Booking status";

  function viewReservation() {
    if (!booking) return;
    router.replace({
      pathname: "/booking/[id]",
      params: { id: booking.reservationItemId, reservationId: booking.reservationId },
    });
  }

  return (
    <BookingScreen
      back={false}
      step={receipt ? "PAYMENT REVIEW" : "MY RESERVATIONS"}
      title={title}
      description={ready ? (
        receipt && submitted ? "Your receipt has been sent to the event host for review." :
          !receipt ? `${reference} · ${table ? "Table" : "Ticket"} booking` : undefined
      ) : undefined}
      footer={
        receipt && ready ? <BookingButton label="View reservation" onPress={viewReservation} /> : (
          <>
            {!receipt && ready && awaitingPayment && (
              <BookingButton
                label="Continue to payment"
                secondary
                onPress={() => router.push({
                  pathname: "/payment",
                  params: {
                    reservationId: booking.reservationId,
                    reservationItemId: booking.reservationItemId,
                    itemType: booking.itemType,
                  },
                })}
              />
            )}
            {!receipt && ready && !table && state === "Confirmed" && (
              <BookingButton label="View entry pass" secondary onPress={() => router.push({
                pathname: "/entry-pass/[id]",
                params: { id: booking.reservationItemId },
              })} />
            )}
            {!receipt && ready && table && (
              <BookingButton label="Manage table reservation" secondary onPress={() => router.push({
                pathname: "/my-tables",
                params: { reservationItemId: booking.reservationItemId },
              })} />
            )}
            <BookingButton label="Back to reservations" onPress={() => router.dismissTo("/reservations")} />
          </>
        )
      }
    >
      {loading ? <ActivityIndicator accessibilityLabel="Loading reservation" color={theme.accent} /> :
        ready ? (
          <>
            <View style={styles.panel}>
              <View style={[styles.pill, { backgroundColor: theme[`${tone}Surface`] }]}>
                <ThemedText style={[styles.pillLabel, { color: theme[tone] }]}>{status}</ThemedText>
              </View>
              <ThemedText accessibilityRole="header" style={styles.sectionTitle}>{booking.eventName}</ThemedText>
              {receipt && reference && <BookingRow label="Booking reference" value={reference} />}
              <BookingRow
                label={receipt ? "Selection" : "Reservation"}
                value={booking.itemName || (table ? "Event table" : "Event ticket")}
              />
              {!receipt && <BookingRow label="Date and time" value={formatReservationDate(booking.eventStartTime)} />}
              <BookingRow label={receipt && submitted ? "Amount submitted" : "Total"} value={formatBookingPrice(booking.unitPrice)} />
            </View>
            {receipt && state === "Pending" && !awaitingPayment && (
              <View style={styles.stack}>
                <ThemedText accessibilityRole="header" style={styles.sectionTitle}>What happens next?</ThemedText>
                <ThemedText style={styles.description}>
                  {submitted
                    ? `Your ${table ? "table" : "ticket"} reservation will show Confirmed once the host verifies your payment.`
                    : "Your table reservation will show Confirmed once the host approves your request."}
                </ThemedText>
              </View>
            )}
          </>
        ) : <ThemedText accessibilityRole="alert" style={styles.alert}>{error ?? "Reservation not found."}</ThemedText>}
    </BookingScreen>
  );
}
