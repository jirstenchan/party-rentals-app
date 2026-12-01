import { createThemeStyles } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { screenHeaderStyles } from "@/components/screen-header-styles";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { EventScreenSkeleton } from "@/components/event/event-screen-skeleton";
import { VenueMapPreview } from "@/components/event/venue-map-preview";
import { BrandColors, Radius, Spacing } from "@/constants/theme";
import { useEventEndClock } from "@/hooks/use-event-start-clock";
import { EventDetailDto, EventTicketDto, fetchEvent } from "@/lib/events-api";
import { getTicketPurchaseBlockReason } from "@/lib/ticket-availability";

const MARGIN = 25;

// Format ticket price
const formatPrice = (price: number) =>
  price === 0 ? "Free" : `₱ ${price.toLocaleString("en-PH")}`;

// Convert date string into a Date object
const parseDay = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
};

// Format ticket sale dates
const formatDay = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

// Get ticket sales status label
const salesLabel = (ticket: EventTicketDto) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (ticket.salesStart && parseDay(ticket.salesStart) > today) {
    return `On sale ${formatDay(ticket.salesStart)}`;
  }

  if (ticket.salesEnd && parseDay(ticket.salesEnd) < today) {
    return "Sales ended";
  }

  if (ticket.salesEnd) {
    return `On sale until ${formatDay(ticket.salesEnd)}`;
  }

  return null;
};

// Check if tickets are currently available for purchase
const isOnSale = (ticket: EventTicketDto) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (ticket.salesStart && parseDay(ticket.salesStart) > today) {
    return false;
  }

  if (ticket.salesEnd && parseDay(ticket.salesEnd) < today) {
    return false;
  }

  return true;
};

/** Round table with 8 chairs around it. */
function TableIcon({ color }: { color: string }) {
  const SIZE = 50;

  return (
    <View style={{ width: SIZE, height: SIZE }}>
      {Array.from({ length: 8 }).map((_, i) => (
        <View
          key={i}
          style={[
            StyleSheet.absoluteFill,
            {
              alignItems: "center",
              transform: [{ rotate: `${i * 45}deg` }],
            },
          ]}
        >
          <View
            style={{
              width: 15,
              height: 7,
              borderRadius: 3,
              backgroundColor: color,
            }}
          />
        </View>
      ))}

      <View
        style={{
          position: "absolute",
          top: 9,
          left: 9,
          width: SIZE - 18,
          height: SIZE - 18,
          borderRadius: (SIZE - 18) / 2,
          borderWidth: 1,
          borderColor: color,
        }}
      />
    </View>
  );
}

// Buy button
function BuyButton({
  disabled,
  label,
  text = "Buy",
  onPress,
}: {
  disabled?: boolean;
  label: string;
  text?: string;
  onPress: () => void;
}) {
  const { styles } = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.buy,
        disabled && styles.buyDisabled,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={label}
    >
      <ThemedText style={[styles.buyText, disabled && styles.buyTextDisabled]}>
        {text}
      </ThemedText>
    </Pressable>
  );
}

export default function VenueMapScreen() {
  const { theme, styles } = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [error, setError] = useState<string | null>(null);
  const [event, setEvent] = useState<EventDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const now = useEventEndClock(event ? [event] : []);

  // Shape (width / height) of the uploaded map, read when the image loads
  const [mapSize, setMapSize] = useState<{ uri: string; ratio: number } | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchEvent(id)
        .then((result) => {
          if (!active) return;
          setEvent(result);
          setError(null);
        })
        .catch((err) => {
          if (active) {
            setError(err instanceof Error ? err.message : "Something went wrong.");
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [id]),
  );

  if (loading || !event) {
    return (
      <ThemedView style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.header}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="chevron-back" size={24} color={theme.accent} />
            </Pressable>

            <ThemedText style={styles.headerTitle}>VENUE MAP</ThemedText>
          </View>

          {loading ? (
            <EventScreenSkeleton screen="venue" />
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.notFound}>
              {error ?? "This event could not be found."}
            </ThemedText>
          )}
        </SafeAreaView>
      </ThemedView>
    );
  }

  const tickets = event.tickets ?? [];
  const purchaseBlock = getTicketPurchaseBlockReason(event, now);
  const mapUrl = event.mapUrl;
  const loadedMap = mapSize?.uri === mapUrl ? mapSize : null;
  const mapRatio = loadedMap?.ratio ?? 3 / 2;

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <SafeAreaView style={styles.safeArea}>
        {/* Fixed header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={24} color={theme.accent} />
          </Pressable>

          <ThemedText style={styles.headerTitle}>VENUE MAP</ThemedText>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {/* Floor plan uploaded in Create Event */}
          <View style={styles.mapFrame}>
            {mapUrl ? (
              <Pressable
                onPress={() => setPreviewUri(mapUrl)}
                accessibilityRole="button"
                accessibilityLabel={`Zoom ${event.name} venue map`}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <Image
                  key={mapUrl}
                  source={{ uri: mapUrl }}
                  style={[styles.mapImage, { aspectRatio: mapRatio }]}
                  contentFit="contain"
                  onLoad={({ source: { width, height } }) => {
                    if (width > 0 && height > 0) {
                      setMapSize((current) =>
                        current?.uri === mapUrl ? current : { uri: mapUrl, ratio: width / height },
                      );
                    }
                  }}
                />
                <View pointerEvents="none" style={styles.expandMap}>
                  <Ionicons name="expand-outline" size={20} color={theme.accent} />
                </View>
              </Pressable>
            ) : (
              <View style={[styles.mapImage, styles.noMap]}>
                <ThemedText themeColor="textSecondary">
                  No venue map uploaded for this event.
                </ThemedText>
              </View>
            )}
          </View>

          {/* Tickets */}
          <ThemedText style={styles.sectionTitle}>Tickets</ThemedText>

          {purchaseBlock && (
            <ThemedText accessibilityLiveRegion="polite" themeColor="textSecondary">
              {purchaseBlock}
            </ThemedText>
          )}
          {tickets.length === 0 ? (
            !purchaseBlock && (
              <ThemedText themeColor="textSecondary">No tickets available yet.</ThemedText>
            )
          ) : (
            <View style={styles.cards}>
              {tickets.map((ticket) => {
                const label = purchaseBlock ? null : salesLabel(ticket);
                const canBuy = !purchaseBlock && isOnSale(ticket);

                return (
                  <View key={ticket.ticketId} style={styles.card}>
                    <View style={styles.cardIcon}>
                      <Ionicons
                        name="ticket-outline"
                        size={46}
                        color={theme.accent}
                      />
                    </View>

                    <View style={styles.cardInfo}>
                      <ThemedText style={styles.cardName} numberOfLines={1}>
                        {ticket.name}
                      </ThemedText>

                      <ThemedText style={styles.cardSub}>
                        {formatPrice(ticket.ticketPrice)}
                      </ThemedText>

                      {label ? (
                        <ThemedText style={styles.cardSub}>{label}</ThemedText>
                      ) : null}
                    </View>

                    <BuyButton
                      disabled={!canBuy}
                      text={purchaseBlock ? "Closed" : "Buy"}
                      label={purchaseBlock ? `Sales closed for ${ticket.name}` : `Buy ${ticket.name}`}
                      onPress={() => {
                        if (getTicketPurchaseBlockReason(event, Date.now())) return;
                        router.push({
                          pathname: "/buy",
                          params: {
                            eventId: event.id,
                            ticketId: ticket.ticketId,
                          },
                        });
                      }}
                    />
                  </View>
                );
              })}
            </View>
          )}

          {event.tables.length > 0 && (
            <>
              <ThemedText style={styles.sectionTitle}>Tables</ThemedText>
              <View style={styles.cards}>
                {event.tables.map((table) => {
                  const available = table.status === "Available";
                  return (
                    <View key={table.tableId} style={styles.card}>
                      <View style={styles.cardIcon}>
                        <TableIcon color={theme.accent} />
                      </View>
                      <View style={styles.cardInfo}>
                        <ThemedText style={styles.cardName}>{table.label}</ThemedText>
                        <ThemedText style={styles.cardSub}>
                          {formatPrice(table.tablePrice)}
                        </ThemedText>
                        {table.capacity !== null && (
                          <ThemedText style={styles.cardSub}>
                            {table.capacity} {table.capacity === 1 ? "seat" : "seats"}
                          </ThemedText>
                        )}
                      </View>
                      <BuyButton
                        disabled={!available}
                        label={
                          available
                            ? `Reserve ${table.label}`
                            : `${table.label} is reserved`
                        }
                        text={available ? "Reserve" : "Reserved"}
                        onPress={() =>
                          router.push({
                            pathname: "/tableBuy",
                            params: { eventId: event.id, tableId: table.tableId },
                          })
                        }
                      />
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
      {previewUri && loadedMap?.uri === previewUri && (
        <VenueMapPreview uri={previewUri} aspectRatio={loadedMap.ratio} onClose={() => setPreviewUri(null)} />
      )}
    </ThemedView>
  );
}

const useStyles = createThemeStyles((theme) => StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },

  // Header
  header: {
    ...screenHeaderStyles.row,
    paddingLeft: 16,
    paddingRight: 26,
    gap: 20,
  },
  headerTitle: {
    color: theme.accent,
    fontSize: 22,
    lineHeight: 30,
    fontWeight: "800",
  },
  notFound: {
    textAlign: "center",
    marginTop: 64,
    fontSize: 16,
  },

  content: {
    paddingHorizontal: MARGIN,
    paddingTop: 16,
    paddingBottom: 40,
  },

  // Map
  mapFrame: {
    marginHorizontal: 3,
    borderWidth: 1.5,
    borderColor: theme.accent,
    borderRadius: Radius.large,
    overflow: "hidden",
    backgroundColor: theme.surface,
  },
  mapImage: {
    width: "100%",
    aspectRatio: 3 / 2, // fallback; the photo uses mapRatio once it loads
  },
  expandMap: {
    position: "absolute",
    right: Spacing.two,
    bottom: Spacing.two,
    padding: Spacing.two,
    borderRadius: Radius.medium,
    backgroundColor: theme.surface,
  },
  noMap: {
    alignItems: "center",
    justifyContent: "center",
  },

  // Sections
  sectionTitle: {
    marginTop: 22,
    marginBottom: 20,
    marginLeft: 3,
    color: theme.accent,
    fontSize: 22,
    lineHeight: 30,
    fontWeight: "700",
  },
  sectionGap: { marginTop: 22 },
  cards: { gap: 18 },

  // Ticket / table card
  card: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 84,
    paddingLeft: 13,
    paddingRight: 19,
    borderRadius: Radius.medium,
    borderWidth: 1,
    borderColor: theme.border,
  },
  cardIcon: {
    width: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  cardInfo: {
    flex: 1,
    marginLeft: 14,
    marginRight: 8,
  },
  cardName: {
    fontSize: 14,
    fontWeight: "700",
  },
  cardSub: {
    fontSize: 13,
    color: theme.textSecondary,
  },

  // Buy
  buy: {
    width: 66,
    height: 28,
    borderRadius: Radius.medium,
    backgroundColor: BrandColors.purple,
    alignItems: "center",
    justifyContent: "center",
  },
  buyDisabled: { backgroundColor: theme.backgroundSelected },
  buyText: {
    color: BrandColors.white,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  buyTextDisabled: { color: theme.textSecondary },
  pressed: { opacity: 0.85 },
}));
