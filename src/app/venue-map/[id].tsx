import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import {
  BookingEventCard,
  BookingScreen,
  formatBookingPrice,
  useBookingStyles,
} from "@/components/reservations/booking-layout";
import { ThemedText } from "@/components/themed-text";
import { BrandColors, Radius } from "@/constants/theme";
import { useBookingEvent } from "@/hooks/use-booking-event";
import { useEventEndClock } from "@/hooks/use-event-start-clock";
import type { EventTicketDto } from "@/lib/events-api";
import { getTicketPurchaseBlockReason } from "@/lib/ticket-availability";

const categories = ["Tickets", "Tables"] as const;

function ticketSaleMessage(ticket: EventTicketDto, now: number) {
  const day = new Date(now).toISOString().slice(0, 10);
  if (ticket.salesStart && day < ticket.salesStart) return `On sale from ${ticket.salesStart}`;
  if (ticket.salesEnd && day > ticket.salesEnd) return "Sales ended";
  return null;
}

export default function BookingSelectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { styles, theme } = useBookingStyles();
  const [category, setCategory] = useState<(typeof categories)[number]>("Tickets");
  const { event, loading, error } = useBookingEvent(id);
  const endClock = useEventEndClock(event ? [event] : []);
  const block = event && getTicketPurchaseBlockReason(event, endClock);
  const tickets = event?.tickets ?? [];
  const tables = event?.tables ?? [];

  function option(name: string, description: string, price: number, onPress: () => void, disabled: boolean) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.panel,
          local.option,
          (pressed || disabled) && styles.pressed,
        ]}
      >
        <View style={[styles.fill, local.optionText]}>
          <ThemedText style={styles.itemTitle}>{name}</ThemedText>
          <ThemedText style={styles.caption}>{description}</ThemedText>
        </View>
        <ThemedText style={styles.itemPrice}>{price === 0 ? "Free" : formatBookingPrice(price)}</ThemedText>
      </Pressable>
    );
  }

  return (
    <BookingScreen
      step="01 / 03 · SELECTION"
      title="Choose your booking"
      description="Select admission or reserve a table for your group."
    >
      {loading ? <ActivityIndicator accessibilityLabel="Loading booking options" color={theme.accent} /> :
        error || !event ? <ThemedText accessibilityRole="alert" style={styles.alert}>{error ?? "Event not found."}</ThemedText> : (
          <>
            <BookingEventCard event={event} />
            <View style={[styles.panel, local.tabs]} accessibilityRole="tablist">
              {categories.map((tab) => (
                <Pressable
                  key={tab}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab === category }}
                  onPress={() => setCategory(tab)}
                  style={[local.tab, category === tab && local.selected]}
                >
                  <ThemedText style={[styles.itemTitle, category === tab && local.selectedLabel]}>{tab}</ThemedText>
                </Pressable>
              ))}
            </View>
            <View style={styles.stack}>
              <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
                {category === "Tickets" ? "Ticket options" : "Table options"}
              </ThemedText>
              {category === "Tickets" ? (
                <>
                  {block && <ThemedText style={styles.caption}>{block}</ThemedText>}
                  {tickets.length === 0 && !block && <ThemedText style={styles.caption}>No tickets available.</ThemedText>}
                  {tickets.map((ticket) => {
                    const salesMessage = ticketSaleMessage(ticket, endClock);
                    return (
                      <View key={ticket.ticketId}>
                        {option(
                          ticket.name,
                          salesMessage ?? (block ? "Ticket sales closed" : "Entry for one attendee"),
                          ticket.ticketPrice,
                          () => router.push({ pathname: "/buy", params: { eventId: event.id, ticketId: ticket.ticketId } }),
                          !!block || !!salesMessage,
                        )}
                      </View>
                    );
                  })}
                </>
              ) : (
                <>
                  {tables.length === 0 && <ThemedText style={styles.caption}>No tables available.</ThemedText>}
                  {tables.map((table) => (
                    <View key={table.tableId}>
                      {option(
                        table.label,
                        table.status !== "Available"
                          ? "Reserved"
                          : table.capacity != null ? `Seats up to ${table.capacity} guests` : "Reserve this table",
                        table.tablePrice,
                        () => router.push({ pathname: "/tableBuy", params: { eventId: event.id, tableId: table.tableId } }),
                        table.status !== "Available" || event.status !== "published",
                      )}
                    </View>
                  ))}
                </>
              )}
            </View>
          </>
        )}
    </BookingScreen>
  );
}

const local = StyleSheet.create({
  tabs: { flexDirection: "row", gap: 4, padding: 4 },
  tab: { flex: 1, minHeight: 40, borderRadius: Radius.medium, alignItems: "center", justifyContent: "center" },
  selected: { backgroundColor: BrandColors.purple },
  selectedLabel: { color: BrandColors.white },
  option: { flexDirection: "row", alignItems: "center", minHeight: 76 },
  optionText: { gap: 3 },
});
