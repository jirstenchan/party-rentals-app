import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { SaveEventButton } from "@/components/event/save-event-button";
import { EventCapacityIndicator } from "@/components/home/event-capacity-indicator";
import { ThemedText } from "@/components/themed-text";
import { BrandColors, Colors, Radius } from "@/constants/theme";
import { createThemeStyles } from "@/hooks/use-theme";
import type { EventDto } from "@/lib/events-api";
import { getTicketPurchaseBlockReason } from "@/lib/ticket-availability";

export const FEED_EVENT_CARD_GAP = 16;
const calendarFormat = new Intl.DateTimeFormat("en-PH", {
  weekday: "long",
  month: "long",
  day: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("en-PH", {
  hour: "numeric",
  minute: "2-digit",
});
const priceFormat = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return `${calendarFormat.format(date)} · ${timeFormat.format(date)}`;
}

function formatTicketInfo(event: EventDto, salesOpen: boolean, now: number) {
  if (!salesOpen) {
    return Date.parse(event.endTime) <= now ? "Event ended" : "Tickets unavailable";
  }

  const price = event.startingTicketPrice;
  if (price === undefined) return "View ticket prices";
  if (price === null) return "No tickets listed";
  return price === 0 ? "Free" : `From ${priceFormat.format(price)}`;
}

export function FeedEventCard({ event, now }: { event: EventDto; now: number }) {
  const { styles, theme, scheme } = useStyles();
  const router = useRouter();
  const hostName = event.hostName?.trim();
  const date = formatDate(event.startTime);
  const location = event.location || "Location not specified";
  const salesOpen = getTicketPurchaseBlockReason(event, now) === null;
  const availability = salesOpen ? event.ticketAvailability : null;
  const capacity = availability
    ? `${Math.max(0, availability.capacity - availability.reserved)} of ${availability.capacity} spots left`
    : event.capacity != null && event.capacity > 0
      ? `Capacity: ${event.capacity.toLocaleString()}`
      : undefined;
  const ticketInfo = formatTicketInfo(event, salesOpen, now);
  const iconColors = scheme === "dark"
    ? { date: "#F1BE27", location: "#FF7300", favorite: "#FF005C" }
    : { date: "#866008", location: "#B74C00", favorite: "#D9004E" };
  const detailsLabel = [
    `View ${event.name}`,
    hostName && `Hosted by ${hostName}`,
    date,
    location,
    ticketInfo,
    capacity,
  ]
    .filter(Boolean)
    .join(", ");

  function openEvent() {
    router.push({ pathname: "/event/[id]", params: { id: event.id } });
  }

  return (
    <View>
      <Pressable
        onPress={openEvent}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        tabIndex={-1}
        style={({ pressed }) => [styles.poster, pressed && styles.pressed]}
      >
        {event.eventImageUrl ? (
          <Image
            source={event.eventImageUrl}
            recyclingKey={event.eventImageUrl}
            contentFit="cover"
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <Ionicons name="calendar-outline" size={36} color={theme.textSecondary} />
        )}
      </Pressable>

      <View style={styles.body}>
        <Pressable
          onPress={openEvent}
          accessibilityRole="button"
          accessibilityLabel={detailsLabel}
          style={({ pressed }) => [styles.details, pressed && styles.pressed]}
        >
          <ThemedText style={styles.title}>
            {event.name}
            {hostName ? (
              <ThemedText style={styles.host}>{`  by\u00a0${hostName}`}</ThemedText>
            ) : null}
          </ThemedText>
          <View style={styles.info}>
            <View style={styles.metadata}>
              <View style={styles.infoRow}>
                <Ionicons name="calendar-outline" size={14} color={iconColors.date} />
                <ThemedText style={styles.infoText}>{date}</ThemedText>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="location-outline" size={14} color={iconColors.location} />
                <ThemedText style={styles.infoText}>{location}</ThemedText>
              </View>
              <View style={styles.infoRow}>
                <View style={[styles.priceIcon, { backgroundColor: iconColors.favorite }]}>
                  <ThemedText style={styles.peso}>₱</ThemedText>
                </View>
                <ThemedText style={styles.infoText}>{ticketInfo}</ThemedText>
              </View>
            </View>
            {availability ? (
              <EventCapacityIndicator {...availability} compact />
            ) : capacity ? (
              <ThemedText style={styles.capacityText}>{capacity}</ThemedText>
            ) : null}
          </View>
        </Pressable>

        <SaveEventButton
          event={event}
          canSave={salesOpen}
          color={iconColors.favorite}
          style={styles.favorite}
        />
      </View>
    </View>
  );
}

export function FeedEventSkeleton() {
  const { styles } = useStyles();

  return (
    <View
      style={styles.skeletonList}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading events"
      aria-busy
    >
      {[1, 2, 3].map((placeholder) => (
        <View key={placeholder}>
          <View style={styles.poster} />
          <View style={styles.details}>
            <View style={[styles.skeletonLine, styles.skeletonTitle]} />
            <View style={[styles.skeletonLine, styles.skeletonDate]} />
            <View style={[styles.skeletonLine, styles.skeletonLocation]} />
            <View style={[styles.skeletonLine, styles.skeletonPrice]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = createThemeStyles((theme) => {
  const dark = theme === Colors.dark;
  const mutedText = dark ? "#A3A3A3" : theme.textSecondary;
  const placeholder = dark ? "#242424" : theme.backgroundElement;

  return StyleSheet.create({
    poster: {
      aspectRatio: 1.53,
      borderRadius: Radius.medium,
      overflow: "hidden",
      backgroundColor: placeholder,
      alignItems: "center",
      justifyContent: "center",
    },
    body: { position: "relative" },
    details: { gap: 4, paddingHorizontal: 2, paddingTop: 5 },
    title: {
      fontSize: 17,
      lineHeight: 21,
      fontWeight: "700",
      paddingEnd: 44,
    },
    host: {
      fontSize: 12,
      lineHeight: 21,
      fontWeight: "400",
      color: mutedText,
    },
    info: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "flex-end",
      gap: 6,
    },
    metadata: { flex: 1, minWidth: 145, gap: 3 },
    infoRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    infoText: {
      flexShrink: 1,
      fontSize: 11,
      lineHeight: 15,
      color: mutedText,
    },
    capacityText: { fontSize: 10, lineHeight: 14, color: mutedText },
    priceIcon: {
      width: 14,
      height: 14,
      borderRadius: Radius.full,
      alignItems: "center",
      justifyContent: "center",
    },
    peso: {
      color: BrandColors.white,
      fontSize: 9,
      lineHeight: 12,
      fontWeight: "700",
      includeFontPadding: false,
    },
    favorite: {
      position: "absolute",
      top: 0,
      end: 0,
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
    },
    pressed: { opacity: 0.82 },
    skeletonList: { gap: FEED_EVENT_CARD_GAP },
    skeletonLine: {
      height: 9,
      marginVertical: 2,
      borderRadius: Radius.full,
      backgroundColor: placeholder,
    },
    skeletonTitle: { width: "64%", height: 16 },
    skeletonDate: { width: "44%" },
    skeletonLocation: { width: "24%" },
    skeletonPrice: { width: "30%" },
  });
});
