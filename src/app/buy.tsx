import { useLocalSearchParams } from "expo-router";

import { BookingReview } from "@/components/reservations/booking-review";

export default function BuyScreen() {
  const { eventId, ticketId } = useLocalSearchParams<{ eventId: string; ticketId: string }>();
  return <BookingReview key={`${eventId}/${ticketId}`} eventId={eventId} itemId={ticketId} itemType="ticket" />;
}
