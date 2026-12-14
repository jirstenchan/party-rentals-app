import { useLocalSearchParams } from "expo-router";

import { BookingStatus } from "@/components/reservations/booking-status";

export default function PaymentProofScreen() {
  const { reservationId, reservationItemId } = useLocalSearchParams<{ reservationId: string; reservationItemId: string }>();
  return <BookingStatus key={reservationItemId} id={reservationItemId} reservationId={reservationId} receipt />;
}
