import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EventCards } from "@/components/event/event-list";
import { screenHeaderStyles } from "@/components/screen-header-styles";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { isSaveableEvent, useEventEndClock } from "@/hooks/use-event-start-clock";
import { useSavedEvents } from "@/hooks/use-saved-events";
import { useTheme } from "@/hooks/use-theme";
import { EventNotFoundError, fetchEvent, type EventDto } from "@/lib/events-api";

export default function SavedEventsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { ids, status, load: loadSavedIds } = useSavedEvents();
  const [events, setEvents] = useState<EventDto[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const now = useEventEndClock(events);
  const visibleEvents = events.filter((event) => ids.includes(event.id) && isSaveableEvent(event, now));

  const loadEvents = useCallback(async () => {
    activeRequest.current?.abort();
    if (status !== "ready") return;
    if (ids.length === 0) {
      setEvents([]);
      setRefreshing(false);
      setError(null);
      setLoaded(true);
      return;
    }

    const request = new AbortController();
    activeRequest.current = request;
    setRefreshing(true);
    const results = await Promise.allSettled(ids.map((id) => fetchEvent(id, request.signal)));
    if (request.signal.aborted) return;

    const failed = results.some((result) =>
      result.status === "rejected" && !(result.reason instanceof EventNotFoundError)
    );
    setEvents((previous) => {
      const cached = new Map(previous.map((event) => [event.id, event]));
      return results.flatMap((result, index) => {
        if (result.status === "fulfilled") return [result.value];
        const lastKnown = cached.get(ids[index]);
        return lastKnown && !(result.reason instanceof EventNotFoundError) ? [lastKnown] : [];
      }).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
    });
    setError(failed ? "Couldn't load all saved events." : null);
    setRefreshing(false);
    setLoaded(true);
  }, [ids, status]);

  useFocusEffect(
    useCallback(() => {
      void loadEvents();
      return () => activeRequest.current?.abort();
    }, [loadEvents]),
  );

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.page}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={12}
            onPress={() => router.canGoBack() ? router.back() : router.replace("/account")}
          >
            <Ionicons name="chevron-back" size={28} color={theme.accent} />
          </Pressable>
          <ThemedText accessibilityRole="header" style={screenHeaderStyles.title} themeColor="accent">
            SAVED EVENTS
          </ThemedText>
        </View>
        {status === "loading" || (status === "ready" && ids.length > 0 && !loaded) ? (
          <ActivityIndicator color={theme.accent} style={styles.loading} />
        ) : (
          <EventCards
            events={visibleEvents}
            emptyText="No saved events. Tap the heart on an event to save it."
            message={status === "error" ? "Couldn't open saved events." : error}
            refreshing={refreshing}
            onRefresh={() => void (status === "error" ? loadSavedIds?.() : loadEvents())}
            showSaveButton
          />
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, width: "100%", maxWidth: MaxContentWidth, alignSelf: "center", paddingHorizontal: Spacing.four },
  header: { ...screenHeaderStyles.row, gap: Spacing.three },
  loading: { marginTop: Spacing.five },
});
