import { useLocalSearchParams } from "expo-router";

import { BookingReview } from "@/components/reservations/booking-review";

export default function TableBuyScreen() {
  const { eventId, tableId } = useLocalSearchParams<{ eventId: string; tableId: string }>();
  return <BookingReview key={`${eventId}/${tableId}`} eventId={eventId} itemId={tableId} itemType="table" />;
}
