import { StyleSheet, View } from "react-native";

import { DraftItemCard } from "@/components/event/draft-item-card";
import type { NewTicket } from "@/data/ticket";

export function TicketDraftList({ tickets, onRemove }: {
  tickets: NewTicket[];
  onRemove: (index: number) => void;
}) {
  if (tickets.length === 0) return null;

  return (
    <View style={styles.list}>
      {tickets.map((ticket, index) => (
        <DraftItemCard
          key={index}
          name={ticket.name}
          price={ticket.ticketPrice}
          detail={ticket.salesStart && ticket.salesEnd ? `${ticket.salesStart} – ${ticket.salesEnd}` : "Event admission"}
          onRemove={() => onRemove(index)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: 8 } });
