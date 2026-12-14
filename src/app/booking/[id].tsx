import { useLocalSearchParams } from "expo-router";

import { BookingStatus } from "@/components/reservations/booking-status";

export default function BookingDetailsScreen() {
  const { id, reservationId } = useLocalSearchParams<{ id: string; reservationId?: string }>();
  return <BookingStatus key={id} id={id} reservationId={reservationId} />;
}
