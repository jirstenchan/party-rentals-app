// src/components/event-list.tsx
// Just the scrolling list. The screen decides the layout around it.
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";

import { SaveEventButton } from "@/components/event/save-event-button";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Spacing } from "@/constants/theme";
import { isUpcomingEvent, useEventStartClock } from "@/hooks/use-event-start-clock";
import { EventDto, fetchEvents } from "@/lib/events-api";

type Props = {
  scope?: "mine"; // omit for the Home list
  emptyText: string;
  showStatus?: boolean; // show draft/cancelled labels
  upcomingOnly?: boolean;
  style?: StyleProp<ViewStyle>; // style for the list itself
  contentContainerStyle?: StyleProp<ViewStyle>; // padding inside the scroll area
  //onPress?: (event: EventDto) => void;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export function EventList({
  scope,
  emptyText,
  showStatus,
  upcomingOnly = false,
  style,
  contentContainerStyle,
}: Props) {
  const [events, setEvents] = useState<EventDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = useEventStartClock(upcomingOnly ? events : []);
  const displayedEvents = upcomingOnly
    ? events.filter((event) => isUpcomingEvent(event, now))
    : events;

  const load = useCallback(async () => {
    try {
      setError(null);
      setEvents(await fetchEvents(scope));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }, [scope]);

  // Reload whenever the screen comes into focus, so new events show up right away.
  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load().finally(() => setLoading(false));
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading) return <ActivityIndicator style={styles.loading} />;

  return (
    <EventCards
      events={displayedEvents}
      emptyText={error ?? emptyText}
      refreshing={refreshing}
      onRefresh={onRefresh}
      showStatus={showStatus}
      style={style}
      contentContainerStyle={contentContainerStyle}
    />
  );
}

export function EventCards({
  events,
  emptyText,
  refreshing,
  onRefresh,
  showStatus,
  showSaveButton,
  message,
  style,
  contentContainerStyle,
}: Pick<Props, "emptyText" | "showStatus" | "style" | "contentContainerStyle"> & {
  events: readonly EventDto[];
  refreshing: boolean;
  onRefresh: () => void;
  showSaveButton?: boolean;
  message?: string | null;
}) {
  const router = useRouter();
  return (
    <FlatList
      style={[styles.list, style]}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      data={events}
      keyExtractor={(item) => item.id}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      ListEmptyComponent={
        message ? undefined : (
          <ThemedText type="small" style={styles.empty}>{emptyText}</ThemedText>
        )
      }
      ListHeaderComponent={message ? (
        <View style={styles.message}>
          <ThemedText accessibilityRole="alert" type="small" themeColor="danger" style={styles.centerText}>
            {message}
          </ThemedText>
          <Pressable accessibilityRole="button" onPress={onRefresh} style={styles.retry}>
            <ThemedText type="linkPrimary">Try again</ThemedText>
          </Pressable>
        </View>
      ) : undefined}
      renderItem={({ item }) => (
        <View>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({ pathname: "/event/[id]", params: { id: item.id } })
            }
            style={({ pressed }) => pressed && { opacity: 0.7 }}
          >
            <ThemedView type="backgroundElement" style={[styles.card, showSaveButton && styles.savedCard]}>
              <ThemedText type="default" style={styles.cardTitle}>
                {item.name}
              </ThemedText>
              <ThemedText type="small">{formatDate(item.startTime)}</ThemedText>
              {item.location ? (
                <ThemedText type="small">{item.location}</ThemedText>
              ) : null}
              {item.capacity ? (
                <ThemedText type="small">Capacity: {item.capacity}</ThemedText>
              ) : null}
              {showStatus && item.status !== "published" ? (
                <ThemedText type="code">{item.status}</ThemedText>
              ) : null}
            </ThemedView>
          </Pressable>
          {showSaveButton && <SaveEventButton event={item} style={styles.saveButton} />}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 }, // fills the space left by the rest of the screen, scrolls on its own
  content: { gap: Spacing.two, paddingBottom: Spacing.four },
  loading: { marginTop: Spacing.five },
  empty: { textAlign: "center", marginTop: Spacing.five },
  message: { alignItems: "center", marginVertical: Spacing.three },
  centerText: { textAlign: "center" },
  retry: { minHeight: 44, justifyContent: "center", paddingHorizontal: Spacing.three },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
  },
  cardTitle: { fontWeight: "600" },
  savedCard: { paddingRight: 56 },
  saveButton: {
    position: "absolute",
    top: Spacing.one,
    right: Spacing.one,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
