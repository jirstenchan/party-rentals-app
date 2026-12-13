import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { PartyLinkHeader } from "@/components/party-link-header";
import { HostedEventCard, SavedEventPreview } from "@/components/profile/profile-event-previews";
import { AccountButton, AccountSettingsPage, AccountTierBadge } from "@/components/settings/account-controls";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BottomTabInset, BrandColors, Colors, Radius, Spacing } from "@/constants/theme";
import { isUpcomingEvent, useEventStartClock } from "@/hooks/use-event-start-clock";
import { useProfile } from "@/hooks/use-profile";
import { useSavedEventList } from "@/hooks/use-saved-event-list";
import { createThemeStyles } from "@/hooks/use-theme";
import { fetchEvents, type EventDto } from "@/lib/events-api";
import { fetchMyReservations } from "@/lib/reservation-api";

const SAVED_PREVIEW_LIMIT = 3;
const HOSTED_CARD_INSET = 14;
const HOSTED_CARD_GAP = 12;
const scanDate = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short" });

function SectionHeading({
  title,
  onViewAll,
}: {
  title: string;
  onViewAll: () => void;
}) {
  const { theme, styles } = useStyles();
  return (
    <View style={styles.sectionHeading}>
      <ThemedText accessibilityRole="header" style={styles.sectionTitle}>{title}</ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View all ${title.toLowerCase()}`}
        hitSlop={8}
        onPress={onViewAll}
        style={({ pressed }) => [styles.viewAll, pressed && styles.pressed]}
      >
        <ThemedText style={styles.viewAllLabel}>View all</ThemedText>
        <Ionicons name="chevron-forward" size={15} color={theme.accent} />
      </Pressable>
    </View>
  );
}

export default function AccountScreen() {
  const { theme, styles } = useStyles();
  const { bottom } = useSafeAreaInsets();
  const profile = useProfile();
  const router = useRouter();
  const saved = useSavedEventList();
  const [hosted, setHosted] = useState<EventDto[]>([]);
  const [hostedLoading, setHostedLoading] = useState(true);
  const [hostedError, setHostedError] = useState(false);
  const [hostedPageWidth, setHostedPageWidth] = useState(0);
  const [reservationCount, setReservationCount] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [dialog, setDialog] = useState<"reservations" | "scan" | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const now = useEventStartClock(hosted);

  const loadSummary = useCallback(async () => {
    activeRequest.current?.abort();
    const request = new AbortController();
    activeRequest.current = request;

    const [events, reservations] = await Promise.allSettled([
      fetchEvents("mine", request.signal),
      fetchMyReservations(request.signal),
    ]);
    if (request.signal.aborted) return;
    activeRequest.current = null;
    if (events.status === "fulfilled") setHosted(events.value);
    setHostedError(events.status === "rejected");
    setHostedLoading(false);
    if (reservations.status === "fulfilled") {
      const active = reservations.value.filter(
        (row) => row.reservationStatus === "Pending" || row.reservationStatus === "Confirmed",
      );
      setReservationCount(new Set(active.map((row) => row.reservationId)).size);
    }
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadSummary();
      return () => activeRequest.current?.abort();
    }, [loadSummary]),
  );

  const name = profile?.host_name || profile?.name || "User";
  const upcoming = hosted.filter((event) => isUpcomingEvent(event, now));
  const scannable = hosted.filter((event) => event.status === "published");
  const savedPreview = saved.events.slice(0, SAVED_PREVIEW_LIMIT);

  function openEvent(event: EventDto) {
    router.push({ pathname: "/event/[id]", params: { id: event.id } });
  }

  function openScanner(event: EventDto) {
    setDialog(null);
    router.push({ pathname: "/event/[id]", params: { id: event.id, scan: "1" } });
  }

  function startScan() {
    if (scannable.length === 1) openScanner(scannable[0]);
    else setDialog("scan");
  }

  function refresh() {
    setRefreshing(true);
    void loadSummary();
    void saved.refresh?.();
  }

  return (
    <ThemedView style={styles.fill}>
      <PartyLinkHeader
        title="PartyLink profile"
        leftAction={{
          icon: "add-outline",
          label: "Create event",
          onPress: () => router.navigate("/create"),
        }}
        rightAction={{
          icon: "menu-outline",
          label: "Settings",
          onPress: () => router.push("/settings"),
        }}
      />

      <SafeAreaView style={styles.page} edges={["left", "right"]}>
        <ScrollView
          style={styles.fill}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: bottom + BottomTabInset + Spacing.three }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />}
        >
          <View style={styles.profile}>
            <View style={styles.identity}>
              <View style={styles.avatar}>
                <ThemedText style={styles.avatarLetter}>{name.charAt(0).toUpperCase()}</ThemedText>
                {profile?.avatar_url && (
                  <Image
                    source={profile.avatar_url}
                    recyclingKey={profile.avatar_url}
                    contentFit="cover"
                    style={StyleSheet.absoluteFill}
                  />
                )}
              </View>

              <View style={styles.identityDetails}>
                <ThemedText style={styles.name}>{name}</ThemedText>
                {profile && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="View account verification"
                    hitSlop={8}
                    onPress={() => router.push("/settings/verify-identity")}
                    style={styles.verification}
                  >
                    <AccountTierBadge tier={profile.tier} compact />
                  </Pressable>
                )}

                <View style={styles.stats}>
                  <View style={styles.stat}>
                    <ThemedText style={styles.count}>{hostedLoading || (hostedError && hosted.length === 0) ? "–" : hosted.length}</ThemedText>
                    <ThemedText style={styles.statLabel}>Events Created</ThemedText>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Reservations${reservationCount === null ? "" : `, ${reservationCount} active`}`}
                    onPress={() => setDialog("reservations")}
                    style={({ pressed }) => [styles.stat, pressed && styles.pressed]}
                  >
                    <ThemedText style={styles.count}>{reservationCount ?? "–"}</ThemedText>
                    <ThemedText style={styles.statLabel}>Reservations</ThemedText>
                  </Pressable>
                </View>
              </View>
            </View>

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/settings/personal-information")}
                style={({ pressed }) => [styles.action, styles.edit, pressed && styles.pressed]}
              >
                <Ionicons name="pencil-outline" size={19} color={theme.text} />
                <ThemedText style={styles.editLabel}>Edit profile</ThemedText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={startScan}
                style={({ pressed }) => [styles.action, styles.scan, pressed && styles.pressed]}
              >
                <ThemedText style={styles.scanLabel}>Scan QR</ThemedText>
              </Pressable>
            </View>
          </View>

          <View style={styles.section}>
            <SectionHeading
              title="Hosted events"
              onViewAll={() => router.push({ pathname: "/my-events", params: { view: "all" } })}
            />
            {hostedLoading ? (
              <ActivityIndicator accessibilityLabel="Loading hosted events" color={theme.accent} />
            ) : (
              <>
                {hostedError && <ThemedText style={styles.message}>Couldn’t refresh hosted events.</ThemedText>}
                {upcoming.length > 0 ? (
                  <View
                    style={styles.carousel}
                    onLayout={({ nativeEvent }) => setHostedPageWidth(nativeEvent.layout.width)}
                  >
                    {hostedPageWidth > 0 && (
                      <FlatList
                        horizontal
                        pagingEnabled
                        scrollEnabled={upcoming.length > 1}
                        showsHorizontalScrollIndicator={false}
                        data={upcoming}
                        keyExtractor={(event) => event.id}
                        renderItem={({ item }) => (
                          <View style={[styles.carouselPage, { width: hostedPageWidth }]}>
                            <HostedEventCard event={item} onPress={() => openEvent(item)} />
                          </View>
                        )}
                      />
                    )}
                  </View>
                ) : !hostedError && (
                  <ThemedText style={styles.message}>No upcoming hosted events.</ThemedText>
                )}
              </>
            )}
          </View>

          <View style={styles.section}>
            <SectionHeading title="Saved events" onViewAll={() => router.push("/saved-events")} />
            {saved.loading ? (
              <ActivityIndicator accessibilityLabel="Loading saved events" color={theme.accent} />
            ) : (
              <View style={styles.savedList}>
                {saved.error && <ThemedText style={styles.statLabel}>{saved.error}</ThemedText>}
                {savedPreview.map((event, index) => (
                  <View key={event.id} style={index > 0 && styles.savedDivider}>
                    <SavedEventPreview event={event} onPress={() => openEvent(event)} />
                  </View>
                ))}
                {!savedPreview.length && !saved.error && (
                  <ThemedText style={styles.statLabel}>No saved events yet.</ThemedText>
                )}
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>

      {dialog && (
        <Modal animationType="slide" onRequestClose={() => setDialog(null)}>
          <AccountSettingsPage
            title={dialog === "scan" ? "Choose an event" : "Reservations"}
            onBack={() => setDialog(null)}
          >
            {dialog === "scan" ? (
              scannable.length > 0
                ? scannable.map((event) => (
                    <AccountButton
                      key={event.id}
                      label={`${event.name} · ${scanDate.format(new Date(event.startTime))}`}
                      onPress={() => openScanner(event)}
                      secondary
                    />
                  ))
                : <ThemedText>{hostedLoading ? "Loading hosted events…" : hostedError
                    ? "Couldn't load hosted events. Try refreshing your profile."
                    : "Publish a hosted event to scan its tickets."}</ThemedText>
            ) : (
              <>
                <AccountButton
                  label="My Tickets"
                  onPress={() => {
                    setDialog(null);
                    router.push("/my-tickets");
                  }}
                />
                <AccountButton
                  label="My Tables"
                  onPress={() => {
                    setDialog(null);
                    router.push("/my-tables");
                  }}
                  secondary
                />
              </>
            )}
          </AccountSettingsPage>
        </Modal>
      )}
    </ThemedView>
  );
}

const useStyles = createThemeStyles((theme) => {
  const dark = theme === Colors.dark;
  const muted = dark ? "#A49CAB" : theme.textSecondary;

  return StyleSheet.create({
    fill: { flex: 1 },
    page: { flex: 1, width: "100%", maxWidth: 600, alignSelf: "center" },
    content: { paddingTop: Spacing.three, gap: Spacing.four },
    profile: { gap: 22, paddingHorizontal: 22 },
    identity: { flexDirection: "row", alignItems: "center", gap: 16 },
    avatar: {
      width: 80,
      height: 80,
      borderRadius: Radius.full,
      backgroundColor: dark ? "#211A2B" : theme.accentSurface,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    avatarLetter: { fontSize: 25, lineHeight: 30, fontWeight: "800", color: theme.accent },
    identityDetails: { flex: 1, minWidth: 0, gap: 5 },
    name: { fontSize: 25, lineHeight: 31, fontWeight: "700" },
    verification: { alignSelf: "flex-start", maxWidth: "100%" },
    stats: { flexDirection: "row", flexWrap: "wrap", columnGap: 13, rowGap: 5 },
    stat: { gap: 1 },
    count: { fontSize: 16, lineHeight: 19, fontWeight: "800" },
    statLabel: { fontSize: 14, lineHeight: 18, color: muted },
    actions: { flexDirection: "row", gap: 10 },
    action: {
      flex: 1,
      minHeight: 44,
      padding: 8,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: Radius.small,
    },
    edit: { backgroundColor: dark ? "#251C36" : theme.accentSurface },
    scan: { backgroundColor: BrandColors.purple },
    editLabel: { fontSize: 14, lineHeight: 19, fontWeight: "700", flexShrink: 1 },
    scanLabel: { color: BrandColors.white, fontSize: 14, lineHeight: 19, fontWeight: "700" },

    section: { gap: 11 },
    sectionHeading: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 22,
      gap: 8,
    },
    sectionTitle: { flexShrink: 1, fontSize: 22, lineHeight: 28, fontWeight: "700" },
    viewAll: { flexDirection: "row", alignItems: "center", gap: 4 },
    viewAllLabel: { color: theme.accent, fontSize: 13, lineHeight: 18, fontWeight: "700" },
    carousel: { marginHorizontal: HOSTED_CARD_INSET - HOSTED_CARD_GAP / 2 },
    carouselPage: { paddingHorizontal: HOSTED_CARD_GAP / 2 },
    message: { marginHorizontal: 22, color: muted, fontSize: 14, lineHeight: 20 },
    savedList: { paddingHorizontal: 22 },
    savedDivider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: dark ? "#3A323D" : theme.border,
      marginTop: 12,
      paddingTop: 12,
    },
    pressed: { opacity: 0.72 },
  });
});
