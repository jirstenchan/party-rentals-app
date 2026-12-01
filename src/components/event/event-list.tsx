// Just the scrolling list. The screen decides the layout around it.
import { useFocusEffect } from "expo-router";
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

import { EVENT_CARD_GAP, EventCard } from "@/components/event/event-card";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { isUpcomingEvent, useEventEndClock, useEventStartClock } from "@/hooks/use-event-start-clock";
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
  const now = useEventEndClock(events);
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
        <EventCard
          event={item}
          now={now}
          showStatus={showStatus}
          showSaveButton={showSaveButton}
          showStartTime
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 }, // fills the space left by the rest of the screen, scrolls on its own
  content: { gap: EVENT_CARD_GAP, paddingBottom: Spacing.four },
  loading: { marginTop: Spacing.five },
  empty: { textAlign: "center", marginTop: Spacing.five },
  message: { alignItems: "center", marginVertical: Spacing.three },
  centerText: { textAlign: "center" },
  retry: { minHeight: 44, justifyContent: "center", paddingHorizontal: Spacing.three },
});
