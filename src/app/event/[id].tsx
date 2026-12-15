import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { EventScreenSkeleton } from "@/components/event/event-screen-skeleton";
import { SaveEventButton } from "@/components/event/save-event-button";
import { TicketScanner } from "@/components/event/ticket-scanner";
import { VenueMapCard } from "@/components/event/venue-map-card";
import { EventVenueLocation } from "@/components/event/venue-location";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BrandColors, Colors, Radius } from "@/constants/theme";
import {
  isSaveableEvent,
  isUpcomingEvent,
  useEventEndClock,
  useEventStartClock,
} from "@/hooks/use-event-start-clock";
import { useSession } from "@/hooks/use-session";
import { createThemeStyles } from "@/hooks/use-theme";
import { fetchEvent, type EventDetailDto } from "@/lib/events-api";
import { getTicketPurchaseBlockReason } from "@/lib/ticket-availability";

const MARGIN = 22;
const MAX_COVER_HEIGHT = 236;

const dateFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  month: "long",
  day: "numeric",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});
const shortDateFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});
const priceFormat = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatEventTime(start: Date, end: Date | null) {
  if (Number.isNaN(start.getTime())) return "Time not specified";
  if (!end || Number.isNaN(end.getTime())) return timeFormat.format(start);
  if (start.toDateString() === end.toDateString()) {
    return `${timeFormat.format(start)} – ${timeFormat.format(end)}`;
  }
  return `${shortDateFormat.format(start)}, ${timeFormat.format(start)} – ${shortDateFormat.format(end)}, ${timeFormat.format(end)}`;
}

export default function EventDetailsScreen() {
  const { theme, styles, scheme } = useStyles();
  const { id, scan } = useLocalSearchParams<{ id: string; scan?: string }>();
  const router = useRouter();
  const session = useSession();
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [scrollY] = useState(() => new Animated.Value(0));
  const [scrollHeight, setScrollHeight] = useState(0);

  const [event, setEvent] = useState<EventDetailDto | null>(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const now = useEventStartClock(event ? [event] : []);
  const eventEndClock = useEventEndClock(event ? [event] : []);
  const isHost = !!event && session?.user.id === event.hostId;
  const canEdit = isHost && isUpcomingEvent(event, now);
  const canScan = isHost && event.status !== "cancelled";

  const loadEvent = useCallback(async (showLoading = true) => {
    if (showLoading) {
      scrollY.setValue(0);
      setLoading(true);
    }
    try {
      if (!id) {
        setError("Invalid event ID.");
        setEvent(null);
        return;
      }

      setError(null);
      const result = await fetchEvent(id);
      setFailedAvatarUrl(null);
      setEvent(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load this event. Please try again.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [id, scrollY]);

  useFocusEffect(
    useCallback(() => {
      void loadEvent();
    }, [loadEvent]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadEvent(false);
    setRefreshing(false);
  }

  const coverHeight = Math.max(1, Math.round(Math.min(MAX_COVER_HEIGHT, height * 0.30)));
  const coverOffset = scrollY.interpolate({
    inputRange: [0, coverHeight],
    outputRange: [0, coverHeight * 0.25],
    extrapolate: "clamp",
  });
  const coverOpacity = scrollY.interpolate({
    inputRange: [0, coverHeight * 0.35, coverHeight],
    outputRange: [1, 1, 0],
    extrapolate: "clamp",
  });
  const accentColors = scheme === "dark"
    ? { date: "#FFBF00", location: "#FF6400", heart: "#FF005C", guests: "#E52A8B" }
    : { date: "#916300", location: "#B74C00", heart: "#D9004E", guests: "#A5005F" };
  const startingPrice = event?.tickets?.length
    ? Math.min(...event.tickets.map((ticket) => ticket.ticketPrice))
    : null;
  const purchaseBlock = event ? getTicketPurchaseBlockReason(event, eventEndClock) : null;
  const availability = event?.ticketAvailability;
  const capacity = event?.capacity;
  const availabilityLabel = purchaseBlock
    ? (event && Date.parse(event.endTime ?? "") <= eventEndClock ? "Event ended" : "Tickets unavailable")
    : availability
      ? `${Math.max(0, availability.capacity - availability.reserved).toLocaleString()} of ${availability.capacity.toLocaleString()} available`
      : capacity != null
        ? `Capacity: ${capacity.toLocaleString()}`
        : null;

  const start = event ? new Date(event.startTime) : null;
  const end = event?.endTime ? new Date(event.endTime) : null;
  const dateLabel = start && !Number.isNaN(start.getTime()) ? dateFormat.format(start) : "Date unavailable";
  const timeLabel = start ? formatEventTime(start, end) : "Time not specified";
  const hostName = event?.host?.name || event?.hostName;
  const avatarUrl = event?.host?.avatarUrl;

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: "Event details", headerShown: false }} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace("/home");
            }}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={24} color={BrandColors.purple} />
          </Pressable>
          {!loading && !error && event?.id === id && (
            <SaveEventButton
              event={event}
              canSave={isSaveableEvent(event, eventEndClock)}
              color={accentColors.heart}
              size={24}
              style={styles.headerButton}
            />
          )}
        </View>

        {loading ? (
          <EventScreenSkeleton screen="details" coverHeight={coverHeight} />
        ) : error ? (
          <View style={styles.stateContainer}>
            <Ionicons name="alert-circle-outline" size={42} color={theme.accent} />
            <ThemedText style={styles.stateText}>{error}</ThemedText>
            <Pressable
              onPress={() => void loadEvent()}
              accessibilityRole="button"
              style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            >
              <ThemedText style={styles.retryText}>Try Again</ThemedText>
            </Pressable>
          </View>
        ) : !event ? (
          <ThemedText themeColor="textSecondary" style={styles.notFound}>
            This event could not be found.
          </ThemedText>
        ) : (
          <>
            <Animated.ScrollView
              style={styles.scroll}
              showsVerticalScrollIndicator={false}
              onLayout={({ nativeEvent }) => setScrollHeight(nativeEvent.layout.height)}
              contentContainerStyle={[
                styles.content,
                event.eventImageUrl && { minHeight: scrollHeight + coverHeight },
              ]}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { y: scrollY } } }],
                { useNativeDriver: Platform.OS !== "web" },
              )}
              scrollEventThrottle={16}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={theme.accent}
                />
              }
            >
              {event.eventImageUrl && (
                <View style={[styles.cover, { height: coverHeight }]}>
                  <Animated.View
                    style={[
                      StyleSheet.absoluteFill,
                      !reduceMotion && {
                        opacity: coverOpacity,
                        transform: [{ translateY: coverOffset }],
                      },
                    ]}
                  >
                    <Image
                      source={{ uri: event.eventImageUrl }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />
                    <LinearGradient
                      colors={[
                        `${theme.background}00`,
                        `${theme.background}A6`,
                        theme.background,
                      ]}
                      locations={[0, 0.70, 1]}
                      style={StyleSheet.absoluteFill}
                      pointerEvents="none"
                    />
                  </Animated.View>
                </View>
              )}

              <View style={styles.titleRow}>
                {avatarUrl && avatarUrl !== failedAvatarUrl ? (
                  <Image
                    key={avatarUrl}
                    source={{ uri: avatarUrl }}
                    onError={() => setFailedAvatarUrl(avatarUrl)}
                    style={styles.avatar}
                  />
                ) : (
                  <View style={styles.avatar}>
                    <Ionicons name="person" size={19} color={theme.accent} />
                  </View>
                )}

                <View style={styles.titleText}>
                  <ThemedText accessibilityRole="header" style={styles.title}>
                    {event.name}
                  </ThemedText>
                  <ThemedText style={styles.host}>
                    {hostName ? `Hosted by: ${hostName}` : "Host name unavailable"}
                  </ThemedText>
                </View>
              </View>

              <View style={styles.details}>
                <View style={styles.detailRow}>
                  <View style={styles.detailIcon}>
                    <Ionicons name="calendar-outline" size={25} color={accentColors.date} />
                  </View>
                  <View style={styles.detailText}>
                    <ThemedText style={styles.detailLine}>{dateLabel}</ThemedText>
                    <ThemedText style={[styles.detailLine, styles.muted]}>{timeLabel}</ThemedText>
                  </View>
                </View>

                <View style={[styles.detailRow, styles.detailSeparator]}>
                  <View style={styles.detailIcon}>
                    <Ionicons name="location-outline" size={26} color={accentColors.location} />
                  </View>
                  <ThemedText style={[styles.detailText, styles.detailLine]}>
                    {event.location || "Location not specified"}
                  </ThemedText>
                </View>

                <View style={[styles.detailRow, styles.detailSeparator]}>
                  <View style={styles.detailIcon}>
                    <View style={[styles.pesoBadge, { backgroundColor: accentColors.heart }]}>
                      <ThemedText style={styles.pesoBadgeText}>₱</ThemedText>
                    </View>
                  </View>
                  <ThemedText style={[styles.detailText, styles.detailLine]}>
                    {purchaseBlock ?? (startingPrice == null
                      ? "Ticket price unavailable"
                      : `Starting Price: ${priceFormat.format(startingPrice)}`)}
                  </ThemedText>
                </View>

                {capacity != null && (
                  <View style={[styles.detailRow, styles.detailSeparator]}>
                    <View style={styles.detailIcon}>
                      <Ionicons name="people-outline" size={25} color={accentColors.guests} />
                    </View>
                    <ThemedText style={[styles.detailText, styles.detailLine]}>
                      Capacity: {capacity.toLocaleString()} guests
                    </ThemedText>
                  </View>
                )}
              </View>

              {(canEdit || canScan) && (
                <View style={styles.hostActions}>
                  {canEdit && (
                    <Pressable
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.hostButton, pressed && styles.pressed]}
                      onPress={() => router.push({
                        pathname: "/event/[id]/edit",
                        params: { id: event.id },
                      })}
                    >
                      <Ionicons name="pencil-outline" size={18} color={theme.accent} />
                      <ThemedText themeColor="accent" type="smallBold">Edit Event</ThemedText>
                    </Pressable>
                  )}
                  {canScan && (
                    <Pressable
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.hostButton, pressed && styles.pressed]}
                      onPress={() => setScanning(true)}
                    >
                      <Ionicons name="scan-outline" size={18} color={theme.accent} />
                      <ThemedText themeColor="accent" type="smallBold">Scan Ticket QR</ThemedText>
                    </Pressable>
                  )}
                </View>
              )}

              <View style={styles.about}>
                <ThemedText accessibilityRole="header" style={styles.aboutTitle}>
                  About this event
                </ThemedText>
                <ThemedText style={styles.aboutBody}>
                  {event.description || "No event description available."}
                </ThemedText>
                {event.mapUrl && (
                  <View style={styles.map}>
                    <VenueMapCard key={event.mapUrl} uri={event.mapUrl} eventName={event.name} />
                  </View>
                )}
                <EventVenueLocation location={event.location} pin={event.venuePin} />
              </View>
            </Animated.ScrollView>

            <View style={styles.footer}>
              <View style={styles.titleText}>
                <ThemedText style={styles.footerTitle} numberOfLines={2}>
                  {event.name}
                </ThemedText>
                {availabilityLabel != null && (
                  <ThemedText style={styles.footerAvailability}>{availabilityLabel}</ThemedText>
                )}
              </View>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/venue-map/[id]",
                    params: { id: event.id },
                  })
                }
                style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <ThemedText style={styles.ctaText}>
                  {purchaseBlock ? "View options" : "Attend"}
                </ThemedText>
              </Pressable>
            </View>
          </>
        )}
      </SafeAreaView>
      {(scanning || scan === "1") && canScan && event.id === id && (
        <TicketScanner
          eventId={event.id}
          eventName={event.name}
          onClose={() => {
            setScanning(false);
            if (scan === "1") router.setParams({ scan: "0" });
          }}
        />
      )}
    </ThemedView>
  );
}

const useStyles = createThemeStyles((theme) => {
  const dark = theme === Colors.dark;
  const muted = dark ? "#A3A3A3" : theme.textSecondary;
  const separator = dark ? "#2B2B2B" : theme.border;
  const strongSeparator = dark ? "#D4D4D4" : theme.controlBorder;
  const placeholder = dark ? "#242424" : theme.backgroundElement;

  return StyleSheet.create({
    container: { flex: 1 },
    safeArea: { flex: 1, width: "100%", maxWidth: 600, alignSelf: "center" },
    header: {
      height: 56,
      paddingHorizontal: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerButton: {
      width: 48,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    stateContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: MARGIN,
      gap: 14,
    },
    stateText: { textAlign: "center", fontSize: 14, lineHeight: 22 },
    retryButton: {
      backgroundColor: BrandColors.purple,
      paddingHorizontal: 28,
      paddingVertical: 12,
      borderRadius: Radius.large,
    },
    retryText: { color: BrandColors.white, fontSize: 14, fontWeight: "700" },
    notFound: { textAlign: "center", marginTop: 64, fontSize: 12 },

    cover: { marginHorizontal: -MARGIN, overflow: "hidden" },
    scroll: { flex: 1 },
    content: { paddingHorizontal: MARGIN, paddingBottom: 20 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 2 },
    avatar: {
      width: 41,
      height: 41,
      borderRadius: Radius.full,
      backgroundColor: placeholder,
      alignItems: "center",
      justifyContent: "center",
    },
    titleText: { flex: 1, minWidth: 0 },
    title: { fontSize: 20, lineHeight: 24, fontWeight: "700" },
    host: { fontSize: 11, lineHeight: 15, fontWeight: "400" },
    details: { marginTop: 6 },
    detailRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      paddingVertical: 6,
      minHeight: 42,
    },
    detailSeparator: { borderTopWidth: 1, borderTopColor: separator },
    detailIcon: { width: 30, alignItems: "center" },
    detailText: { flex: 1 },
    detailLine: { fontSize: 12, lineHeight: 15, fontWeight: "500" },
    muted: { color: muted },
    pesoBadge: {
      width: 24,
      height: 24,
      borderRadius: Radius.full,
      alignItems: "center",
      justifyContent: "center",
    },
    pesoBadgeText: { color: BrandColors.white, fontSize: 15, lineHeight: 19, fontWeight: "800" },

    hostActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
    hostButton: {
      flexGrow: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 44,
      paddingHorizontal: 10,
      borderRadius: Radius.medium,
      backgroundColor: theme.accentSurface,
    },
    about: {
      borderTopWidth: 1,
      borderTopColor: strongSeparator,
      marginTop: 8,
      paddingTop: 15,
    },
    aboutTitle: { fontSize: 18, lineHeight: 23, fontWeight: "700" },
    aboutBody: { marginTop: 3, fontSize: 12, lineHeight: 19, fontWeight: "400" },
    map: { marginTop: 10, marginHorizontal: 2 },

    footer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      minHeight: 82,
      borderTopWidth: 1,
      borderTopColor: strongSeparator,
      paddingStart: MARGIN,
      paddingEnd: 13,
      paddingVertical: 13,
      backgroundColor: theme.background,
    },
    footerTitle: { fontSize: 18, lineHeight: 22, fontWeight: "700" },
    footerAvailability: { color: muted, fontSize: 14, lineHeight: 19, fontWeight: "400" },
    cta: {
      minHeight: 44,
      minWidth: 120,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: Radius.large,
      backgroundColor: BrandColors.purple,
      alignItems: "center",
      justifyContent: "center",
    },
    ctaText: { color: BrandColors.white, fontSize: 18, lineHeight: 23, fontWeight: "700" },
    pressed: { opacity: 0.85 },
  });
});
