import { createThemeStyles } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  RefreshControl as GestureRefreshControl,
  ScrollView as GestureScrollView,
} from "react-native-gesture-handler";
import Animated from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import {
  FEED_EVENT_CARD_GAP,
  FeedEventCard,
  FeedEventSkeleton,
} from "@/components/home/feed-event-card";
import { PartyLinkHeader } from "@/components/party-link-header";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import {
  BottomTabInset,
  BrandColors,
  Colors,
  Radius,
} from "@/constants/theme";
import { useEventEndClock } from "@/hooks/use-event-start-clock";
import { useBottomRubberBand } from "@/hooks/use-bottom-rubber-band";
import { EventDto, fetchEvents } from "@/lib/events-api";

export default function HomeScreen() {
  const { scheme, theme, styles } = useStyles();
  const { bottom } = useSafeAreaInsets();
  const router = useRouter();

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
      const data = await fetchEvents("feed", request.signal);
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
        (event.location ?? "").toLowerCase().includes(q) ||
        (event.hostName ?? "").toLowerCase().includes(q),
    );
  }, [allEvents, query]);
  const showSkeletons = loading && allEvents.length === 0;
  const rubberBand = useBottomRubberBand(events.length > 0);
  const FeedRefreshControl = rubberBand.useCustomBounce ? GestureRefreshControl : RefreshControl;

  const eventList = (
    <Animated.FlatList
      data={events}
      keyExtractor={(item) => item.id}
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      overScrollMode={Platform.OS === "android" ? "never" : undefined}
      renderScrollComponent={rubberBand.useCustomBounce ? (props) => (
        <GestureScrollView {...props} simultaneousWith={rubberBand.pullGesture} />
      ) : undefined}
      onLayout={rubberBand.useCustomBounce ? rubberBand.onLayout : undefined}
      onContentSizeChange={rubberBand.useCustomBounce ? rubberBand.onContentSizeChange : undefined}
      onScroll={rubberBand.useCustomBounce ? rubberBand.onScroll : undefined}
      scrollEventThrottle={rubberBand.useCustomBounce ? 1 : undefined}
      contentContainerStyle={[
        styles.list,
        { paddingBottom: bottom + BottomTabInset + 12 },
      ]}
      refreshControl={
        <FeedRefreshControl
          refreshing={refreshing && !showSkeletons}
          onRefresh={onRefresh}
          tintColor={theme.accent}
        />
      }
      ListEmptyComponent={
        showSkeletons ? (
          <FeedEventSkeleton />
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
        <FeedEventCard event={item} now={eventEndClock} />
      )}
    />
  );

  return (
    <ThemedView style={styles.container}>
      <PartyLinkHeader
        title="PartyLink event feed"
        leftAction={{
          icon: "add-outline",
          label: "Create event",
          onPress: () => router.navigate("/create"),
        }}
        rightAction={{
          icon: "heart-outline",
          label: "Saved events",
          onPress: () => router.push("/saved-events"),
        }}
      />
      <SafeAreaView style={styles.safeArea} edges={["left", "right"]}>
        {/* Search */}
        <View style={styles.search}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            accessibilityLabel="Search events, venues, or hosts"
            placeholder="Search events, venues, or hosts..."
            placeholderTextColor={theme.textSecondary}
            style={styles.searchInput}
            keyboardAppearance={scheme}
            returnKeyType="search"
          />
          <Ionicons name="search-outline" size={24} color={theme.textSecondary} />
        </View>

        {rubberBand.useCustomBounce ? (
          <GestureHandlerRootView style={styles.listViewport}>
            <GestureDetector gesture={rubberBand.pullGesture}>
              <Animated.View style={[styles.listViewport, rubberBand.stretchStyle]}>
                {eventList}
              </Animated.View>
            </GestureDetector>
          </GestureHandlerRootView>
        ) : eventList}
      </SafeAreaView>
    </ThemedView>
  );
}

const useStyles = createThemeStyles((theme) =>
  StyleSheet.create({
    container: { flex: 1 },
    safeArea: {
      flex: 1,
      alignSelf: "center",
      width: "100%",
      maxWidth: 600,
      paddingHorizontal: 28,
    },

    // Search
    search: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 44,
      paddingHorizontal: 10,
      borderRadius: Radius.small,
      borderWidth: 1,
      borderColor: theme === Colors.dark ? "#A3A3A3" : theme.controlBorder,
      gap: 8,
      backgroundColor: theme.background,
      marginHorizontal: 2,
      marginBottom: 16,
    },
    searchInput: { flex: 1, fontSize: 15, minHeight: 42, color: theme.text },

    // List
    listViewport: { flex: 1, overflow: "hidden" },
    list: {
      gap: FEED_EVENT_CARD_GAP,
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
  }),
);
