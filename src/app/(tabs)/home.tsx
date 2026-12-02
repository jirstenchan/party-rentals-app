import { createThemeStyles } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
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
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { EVENT_CARD_GAP, EventCard, EventListSkeleton } from "@/components/event/event-card";
import { screenHeaderStyles } from "@/components/screen-header-styles";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BottomTabInset, BrandColors, Radius, Spacing } from "@/constants/theme";
import { useEventEndClock } from "@/hooks/use-event-start-clock";
import { EventDto, fetchEvents } from "@/lib/events-api";

// Logo
const LOGO = require("../../../assets/images/home/partylink-logo.png");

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
] as const;

export default function HomeScreen() {
  const { scheme, theme, styles } = useStyles();
  const { bottom } = useSafeAreaInsets();

  const [query, setQuery] = useState("");

  // Backend event data
  const [allEvents, setAllEvents] = useState<EventDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const eventEndClock = useEventEndClock(allEvents);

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
          contentContainerStyle={[
            styles.list,
            { paddingBottom: bottom + BottomTabInset + 12 },
          ]}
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
          renderItem={({ item }) => (
            <EventCard event={item} now={eventEndClock} showSaveButton />
          )}
        />
      </SafeAreaView>
    </ThemedView>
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

    pressed: { opacity: 0.85 },
  }),
);
