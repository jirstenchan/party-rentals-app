import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Image, Pressable, StyleSheet, View } from "react-native";

import { SaveEventButton } from "@/components/event/save-event-button";
import { EventCapacityIndicator } from "@/components/home/event-capacity-indicator";
import { ThemedText } from "@/components/themed-text";
import { BrandColors, Radius } from "@/constants/theme";
import { createThemeStyles } from "@/hooks/use-theme";
import type { EventDto } from "@/lib/events-api";
import { getTicketPurchaseBlockReason } from "@/lib/ticket-availability";

export const EVENT_CARD_GAP = 18;
const SKELETON_TITLE_WIDTHS = ["68%", "56%", "74%", "62%"] as const;
const hostedStatusLabels = { draft: "Draft", cancelled: "Cancelled", published: null };

// Format the API date for the event card.
function formatEventDate(date: string, showStartTime: boolean): string {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Date unavailable";
  }

  return parsedDate.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    ...(showStartTime && { hour: "numeric", minute: "2-digit" }),
    year: "numeric",
  });
}

export function EventCard({
  event,
  now,
  showStatus = false,
  showStartTime = false,
  showSaveButton = false,
}: {
  event: EventDto;
  now: number;
  showStatus?: boolean;
  showStartTime?: boolean;
  showSaveButton?: boolean;
}) {
  const { styles, theme } = useStyles();
  const router = useRouter();
  const ticketSalesOpen = getTicketPurchaseBlockReason(event, now) === null;
  const availability = ticketSalesOpen ? event.ticketAvailability : null;
  const hostedStatus = showStatus ? hostedStatusLabels[event.status] : null;
  const status = hostedStatus ?? (Date.parse(event.endTime) <= now ? "Event ended" : null);

  return (
    <View>
      <Pressable
        onPress={() => router.push({ pathname: "/event/[id]", params: { id: event.id } })}
        accessibilityRole="button"
        accessibilityLabel={`View ${event.name}`}
        accessibilityHint={availability
          ? `${Math.max(0, availability.capacity - availability.reserved)} spots left`
          : status ?? undefined}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.cardMain}>
          {event.eventImageUrl ? (
            <Image
              source={{ uri: event.eventImageUrl }}
              style={styles.cover}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.cover} />
          )}

          <View style={styles.cardBody}>
            <View style={[styles.titleRow, showSaveButton && styles.titleWithSaveButton]}>
              <ThemedText style={styles.cardTitle} numberOfLines={2}>
                {event.name}
              </ThemedText>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="calendar-outline" size={15} color={theme.textSecondary} />
              <ThemedText style={styles.infoText} numberOfLines={1}>
                {formatEventDate(event.startTime, showStartTime)}
              </ThemedText>
            </View>

            <View style={[styles.infoRow, styles.rowGap]}>
              <Ionicons name="location-outline" size={15} color={theme.textSecondary} />
              <ThemedText style={styles.infoText} numberOfLines={1}>
                {event.location || "Location not specified"}
              </ThemedText>
            </View>

            <View style={[styles.footer, styles.rowGap]}>
              {ticketSalesOpen ? (
                <View style={styles.infoRow}>
                  <Ionicons name="cash-outline" size={15} color={theme.textSecondary} />
                  <ThemedText style={styles.infoText}>Ticket prices</ThemedText>
                </View>
              ) : (
                <ThemedText
                  themeColor="textSecondary"
                  style={[styles.infoText, styles.statusText]}
                >
                  {status ?? "Tickets unavailable"}
                </ThemedText>
              )}
              <View style={styles.viewButton}>
                <ThemedText style={styles.viewButtonText}>View Event</ThemedText>
              </View>
            </View>
          </View>
        </View>

        {availability ? <EventCapacityIndicator {...availability} /> : null}
        {!availability && event.capacity != null && (
          <ThemedText themeColor="textSecondary" style={styles.infoText}>
            Capacity: {event.capacity.toLocaleString()}
          </ThemedText>
        )}
      </Pressable>

      {showSaveButton && (
        <SaveEventButton event={event} canSave={ticketSalesOpen} style={styles.favorite} />
      )}
    </View>
  );
}

export function EventListSkeleton() {
  const { styles } = useStyles();

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading events"
      aria-busy
      style={styles.skeletonList}
    >
      {SKELETON_TITLE_WIDTHS.map((width) => (
        <View key={width} style={styles.card}>
          <View style={styles.cardMain}>
            <View style={styles.cover} />
            <View style={styles.cardBody}>
              <View style={styles.titleRow}>
                <View
                  style={[styles.skeletonLine, styles.skeletonTitle, { width }]}
                />
                <View style={styles.skeletonFavorite} />
              </View>
              <View style={styles.infoRow}>
                <View style={styles.skeletonIcon} />
                <View style={[styles.skeletonLine, styles.skeletonShortLine]} />
              </View>
              <View style={[styles.infoRow, styles.rowGap]}>
                <View style={styles.skeletonIcon} />
                <View
                  style={[styles.skeletonLine, styles.skeletonMediumLine]}
                />
              </View>
              <View style={[styles.footer, styles.rowGap]}>
                <View style={[styles.infoRow, styles.skeletonPriceRow]}>
                  <View style={styles.skeletonIcon} />
                  <View style={[styles.skeletonLine, styles.skeletonPrice]} />
                </View>
                <View style={[styles.viewButton, styles.skeletonButton]} />
              </View>
            </View>
          </View>
          <View style={styles.skeletonCapacity}>
            <View style={styles.skeletonCapacityLabels}>
              <View style={[styles.skeletonLine, styles.skeletonShortLine]} />
              <View style={[styles.skeletonLine, styles.skeletonMediumLine]} />
            </View>
            <View style={[styles.skeletonLine, styles.skeletonTrack]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = createThemeStyles((theme) =>
  StyleSheet.create({
    card: {
      gap: 10,
      paddingTop: 10,
      paddingBottom: 10,
      paddingHorizontal: 10,
      borderRadius: Radius.large,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    cardMain: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
    cover: {
      width: 90,
      height: 95,
      borderRadius: Radius.medium,
      backgroundColor: theme.backgroundElement,
    },
    cardBody: { flex: 1, minWidth: 0 },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      minHeight: 24,
    },
    titleWithSaveButton: { paddingRight: 38 },
    favorite: { position: "absolute", top: 11, right: 15 },
    cardTitle: { flex: 1, fontSize: 16, lineHeight: 20, fontWeight: "700" },
    infoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      minHeight: 16,
      flexShrink: 1,
    },
    infoText: { flexShrink: 1, fontSize: 10, lineHeight: 15 },
    statusText: { fontWeight: "700" },
    rowGap: { marginTop: 7 },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 6,
    },
    viewButton: {
      backgroundColor: BrandColors.purple,
      paddingHorizontal: 10,
      width: 80,
      minHeight: 25,
      flexShrink: 0,
      borderRadius: Radius.small,
      alignItems: "center",
      justifyContent: "center",
    },
    viewButtonText: {
      color: BrandColors.white,
      fontSize: 11,
      lineHeight: 14,
      fontWeight: "700",
    },

    skeletonList: { gap: EVENT_CARD_GAP },
    skeletonLine: {
      height: 8,
      borderRadius: Radius.full,
      backgroundColor: theme.backgroundSelected,
    },
    skeletonTitle: { height: 12 },
    skeletonFavorite: {
      width: 18,
      height: 18,
      marginRight: 4,
      borderRadius: Radius.full,
      backgroundColor: theme.backgroundElement,
    },
    skeletonIcon: {
      width: 15,
      height: 10,
      borderRadius: Radius.small,
      backgroundColor: theme.backgroundElement,
    },
    skeletonShortLine: { width: "34%" },
    skeletonMediumLine: { width: "44%" },
    skeletonPriceRow: { flexShrink: 1 },
    skeletonPrice: { width: 54, flexShrink: 1 },
    skeletonButton: { backgroundColor: theme.backgroundSelected },
    skeletonCapacity: {
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: Radius.medium,
      gap: 5,
      backgroundColor: theme.backgroundElement,
    },
    skeletonCapacityLabels: {
      height: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    skeletonTrack: { height: 5 },

    pressed: { opacity: 0.85 },
  }),
);
