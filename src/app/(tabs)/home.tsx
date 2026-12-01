import { createThemeStyles } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EventCapacityIndicator } from "@/components/home/event-capacity-indicator";
import { screenHeaderStyles } from "@/components/screen-header-styles";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BottomTabInset, BrandColors, Radius, Spacing } from "@/constants/theme";
import { EventDto, fetchEvents } from "@/lib/events-api";

// Logo
const LOGO = require("../../../assets/images/home/partylink-logo.png");
const EVENT_CARD_GAP = 18;
const SKELETON_TITLE_WIDTHS = ["68%", "56%", "74%", "62%"] as const;

// TODO: hook up the filters and header icons. UI only for now.
const FILTERS = [
  { id: "dates", label: "All Dates", active: true },
  { id: "types", label: "All Types", active: false },
  { id: "distance", label: "Distance", active: false },
] as const;

const HEADER_ICONS = [
  { id: "calendar", icon: "calendar-outline", label: "Calendar" },
  {
    id: "notifications",
    icon: "notifications-outline",
    label: "Notifications",
  },
  // { id: "saved", icon: "heart-outline", label: "Saved events" }, - remove this if saved (heart icon) is needed
] as const;

// Format the API date for the event card.
function formatEventDate(date: string): string {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Date unavailable";
  }

  return parsedDate.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function HomeScreen() {
  const { scheme, theme, styles } = useStyles();
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);

  // Backend event data
  const [allEvents, setAllEvents] = useState<EventDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);

  // Fetch events from the backend
  const loadEvents = useCallback(async () => {
    activeRequest.current?.abort();
    const request = new AbortController();
    activeRequest.current = request;
    setLoading(true);
    setError(null);

    try {
      const data = await fetchEvents(undefined, request.signal);
      if (!request.signal.aborted) setAllEvents(data);
    } catch (err) {
      if (!request.signal.aborted) {
        setError(
          err instanceof Error
            ? err.message
            : "Couldn't load events. Please try again.",
        );
      }
    } finally {
      if (!request.signal.aborted) {
        activeRequest.current = null;
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadEvents();
      return () => activeRequest.current?.abort();
    }, [loadEvents]),
  );

  // Pull-to-refresh
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadEvents();
  }, [loadEvents]);

  // Search through the backend events
  const events = useMemo(() => {
    const q = query.trim().toLowerCase();

    if (!q) return allEvents;

    return allEvents.filter(
      (event) =>
        event.name.toLowerCase().includes(q) ||
        (event.location ?? "").toLowerCase().includes(q),
    );
  }, [allEvents, query]);
  const showSkeletons = loading && allEvents.length === 0;

  // Toggle saved events
  const toggleFavorite = (id: string) =>
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        {/* Header */}
        <View style={styles.header}>
          <Image
            source={LOGO}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="PartyLink"
          />

          <View style={styles.headerIcons}>
            {HEADER_ICONS.map((h) => (
              <Pressable
                key={h.id}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={h.label}
              >
                <Ionicons name={h.icon} size={24} color={theme.accent} />
              </Pressable>
            ))}
          </View>
        </View>

        {/* Search */}
        <View style={styles.search}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search events"
            placeholderTextColor={theme.textSecondary}
            style={styles.searchInput}
            keyboardAppearance={scheme}
            returnKeyType="search"
          />
          <Ionicons name="search" size={22} color={theme.textSecondary} />
        </View>

        {/* Filters */}
        <View style={styles.filters}>
          {FILTERS.map((f) => (
            <Pressable
              key={f.id}
              style={({ pressed }) => [
                styles.filter,
                f.active && styles.filterActive,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={f.label}
            >
              <ThemedText
                style={[styles.filterText, f.active && styles.filterTextActive]}
              >
                {f.label}
              </ThemedText>

              <Ionicons
                name="chevron-down"
                size={18}
                color={f.active ? BrandColors.white : theme.textSecondary}
              />
            </Pressable>
          ))}
        </View>

        {/* Events */}
        <FlatList
          data={events}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing && !showSkeletons}
              onRefresh={onRefresh}
              tintColor={theme.accent}
            />
          }
          ListEmptyComponent={
            showSkeletons ? (
              <EventListSkeleton />
            ) : (
              <View style={styles.emptyContainer}>
                {error ? (
                  <>
                    <ThemedText themeColor="textSecondary" style={styles.empty}>
                      {error}
                    </ThemedText>

                    <Pressable onPress={loadEvents} style={styles.retryButton}>
                      <ThemedText style={styles.retryText}>
                        Try Again
                      </ThemedText>
                    </Pressable>
                  </>
                ) : (
                  <ThemedText themeColor="textSecondary" style={styles.empty}>
                    {query.trim()
                      ? "No events match your search."
                      : "No events available right now."}
                  </ThemedText>
                )}
              </View>
            )
          }
          renderItem={({ item }) => {
            const isFavorite = favorites.includes(item.id);

            return (
              <View>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: "/event/[id]",
                      params: { id: item.id },
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`View ${item.name}`}
                  accessibilityHint={
                    item.ticketAvailability
                      ? `${Math.max(0, item.ticketAvailability.capacity - item.ticketAvailability.reserved)} spots left`
                      : undefined
                  }
                  style={({ pressed }) => [
                    styles.card,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.cardMain}>
                    {/* Event Cover */}
                    {item.eventImageUrl ? (
                      <Image
                        source={{ uri: item.eventImageUrl }}
                        style={styles.cover}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.cover} />
                    )}

                    <View style={styles.cardBody}>
                      {/* Event Title */}
                      <View style={[styles.titleRow, styles.eventTitleRow]}>
                        <ThemedText style={styles.cardTitle} numberOfLines={1}>
                          {item.name}
                        </ThemedText>
                      </View>

                      {/* Event Date */}
                      <View style={styles.infoRow}>
                        <Ionicons
                          name="calendar-outline"
                          size={15}
                          color={theme.textSecondary}
                        />
                        <ThemedText style={styles.infoText} numberOfLines={1}>
                          {formatEventDate(item.startTime)}
                        </ThemedText>
                      </View>

                      {/* Event Location */}
                      <View style={[styles.infoRow, styles.rowGap]}>
                        <Ionicons
                          name="location-outline"
                          size={15}
                          color={theme.textSecondary}
                        />
                        <ThemedText style={styles.infoText} numberOfLines={1}>
                          {item.location || "Location not specified"}
                        </ThemedText>
                      </View>

                      {/* Event Footer */}
                      <View style={[styles.footer, styles.rowGap]}>
                        <View style={styles.infoRow}>
                          <Ionicons
                            name="cash-outline"
                            size={15}
                            color={theme.textSecondary}
                          />
                          <ThemedText style={styles.infoText}>
                            View ticket prices
                          </ThemedText>
                        </View>

                        <View style={styles.viewButton}>
                          <ThemedText style={styles.viewButtonText}>
                            View Event
                          </ThemedText>
                        </View>
                      </View>
                    </View>
                  </View>
                  {item.ticketAvailability && (
                    <EventCapacityIndicator {...item.ticketAvailability} />
                  )}
                </Pressable>
                <Pressable
                  onPress={() => toggleFavorite(item.id)}
                  hitSlop={8}
                  style={styles.favorite}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isFavorite ? "Remove from saved" : "Save event"
                  }
                >
                  <Ionicons
                    name={isFavorite ? "heart" : "heart-outline"}
                    size={24}
                    color={theme.accent}
                  />
                </Pressable>
              </View>
            );
          }}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

function EventListSkeleton() {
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
    container: { flex: 1 },
    safeArea: { flex: 1, paddingHorizontal: Spacing.four },

    // Header
    header: {
      ...screenHeaderStyles.row,
      justifyContent: "space-between",
    },
    logo: { width: 180, height: 20, flexShrink: 1 },
    headerIcons: { flexDirection: "row", alignItems: "center", gap: 12 },

    // Search
    search: {
      flexDirection: "row",
      alignItems: "center",
      height: 42,
      paddingHorizontal: 10,
      borderRadius: Radius.medium,
      borderWidth: 1,
      borderColor: theme.controlBorder,
      gap: 8,
      backgroundColor: theme.surface,
      marginBottom: 18,
    },
    searchInput: { flex: 1, fontSize: 14, height: "100%", color: theme.text },

    // Filters
    filters: { flexDirection: "row", gap: 10, marginBottom: 18 },
    filter: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      height: 34,
      borderRadius: Radius.small,
      borderWidth: 1,
      borderColor: theme.border,
    },
    filterActive: {
      backgroundColor: BrandColors.purple,
      borderColor: BrandColors.purple,
    },
    filterText: { fontSize: 12, lineHeight: 14, fontWeight: "500" },
    filterTextActive: { color: BrandColors.white },

    // List
    list: {
      gap: EVENT_CARD_GAP,
      paddingBottom: BottomTabInset + 12,
    },
    emptyContainer: {
      alignItems: "center",
      justifyContent: "center",
      marginTop: 32,
      gap: 12,
    },
    empty: { textAlign: "center", fontSize: 12 },
    retryButton: {
      backgroundColor: BrandColors.purple,
      paddingHorizontal: 18,
      paddingVertical: 8,
      borderRadius: Radius.small,
    },
    retryText: {
      color: BrandColors.white,
      fontSize: 12,
      fontWeight: "700",
    },

    // Card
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
    cardBody: { flex: 1 },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      height: 24,
    },
    eventTitleRow: { paddingRight: 38 },
    favorite: { position: "absolute", top: 11, right: 15 },
    cardTitle: { flex: 1, fontSize: 16, lineHeight: 15, fontWeight: "700" },
    infoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      height: 16,
    },
    infoText: { flexShrink: 1, fontSize: 10, lineHeight: 15 },
    rowGap: { marginTop: 7 },
    footer: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
    },
    viewButton: {
      backgroundColor: BrandColors.purple,
      paddingHorizontal: 10,
      width: 80,
      height: 25,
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
