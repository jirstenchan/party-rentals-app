import { createThemeStyles } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AccountButton } from "@/components/settings/account-controls";
import { TicketQrModal } from "@/components/settings/ticket-qr-modal";
import {
  ReservationPeriodTabs,
  type ReservationPeriod,
} from "@/components/settings/reservation-period-tabs";
import { screenHeaderStyles } from "@/components/screen-header-styles";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import { useReservationPeriods } from "@/hooks/use-reservation-periods";
import { fetchMyTickets, type MyTicket } from "@/lib/reservation-api";

const FILTERS = ["All", "Pending", "Confirmed"] as const;
const STATUS = {
  Pending: {
    icon: "time-outline",
    tone: "warning",
    background: "warningSurface",
  },
  Confirmed: {
    icon: "checkmark-circle-outline",
    tone: "success",
    background: "successSurface",
  },
} as const;

const eventDate = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Manila",
});
const ticketPrice = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});

function TicketCard({ ticket, onPress }: { ticket: MyTicket; onPress?: () => void }) {
  const { theme, styles } = useStyles();
  const status = STATUS[ticket.reservationStatus];

  const card = (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.iconTile}>
          <Ionicons name="ticket-outline" size={22} color={theme.accent} />
        </View>
        <View style={styles.ticketDetails}>
          <ThemedText style={styles.eventName}>{ticket.eventName}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {ticket.itemName || "Event ticket"}
          </ThemedText>
        </View>
      </View>

      <View style={styles.dateRow}>
        <Ionicons
          name="calendar-outline"
          size={16}
          color={theme.textSecondary}
        />
        <ThemedText type="small" themeColor="textSecondary" style={styles.date}>
          {eventDate.format(new Date(ticket.eventStartTime))}
        </ThemedText>
      </View>

      <View
        style={[styles.cardFooter, { borderColor: theme.backgroundSelected }]}
      >
        <View
          style={[styles.status, { backgroundColor: theme[status.background] }]}
        >
          <Ionicons name={status.icon} size={16} color={theme[status.tone]} />
          <ThemedText type="smallBold" style={{ color: theme[status.tone] }}>
            {ticket.reservationStatus}
          </ThemedText>
        </View>
        <View style={styles.cardActions}>
          <ThemedText type="smallBold">
            {ticket.unitPrice === 0 ? "Free" : ticketPrice.format(ticket.unitPrice)}
          </ThemedText>
          {onPress && (
            <View style={styles.qrAction}>
              <Ionicons name="qr-code-outline" size={17} color={theme.accent} />
              <ThemedText type="smallBold" themeColor="accent">View QR</ThemedText>
            </View>
          )}
        </View>
      </View>
    </ThemedView>
  );

  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View QR for ${ticket.eventName}, ${ticket.itemName || "event ticket"}`}
      style={({ pressed }) => pressed && styles.pressed}
    >
      {card}
    </Pressable>
  ) : card;
}

export default function MyTicketsScreen() {
  const { theme, styles } = useStyles();
  const router = useRouter();
  const [view, setView] = useState<ReservationPeriod>("Upcoming");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Confirmed");
  const [tickets, setTickets] = useState<MyTicket[] | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const request = useRef<AbortController | null>(null);

  const loadTickets = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(false);

    try {
      const rows = await fetchMyTickets(controller.signal);
      if (!controller.signal.aborted) setTickets(rows);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadTickets();
      return () => request.current?.abort();
    }, [loadTickets]),
  );

  const { upcoming, history } = useReservationPeriods(tickets);
  const selectedTicket = tickets?.find(
    (ticket) => ticket.reservationItemId === selectedTicketId && ticket.reservationStatus === "Confirmed",
  );
  const viewTickets = view === "Upcoming" ? upcoming : history;
  const visibleTickets =
    filter === "All"
      ? viewTickets
      : viewTickets.filter((ticket) => ticket.reservationStatus === filter);

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.page}>
        <View style={styles.header}>
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/account")
            }
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={styles.iconButton}
          >
            <Ionicons name="chevron-back" size={26} color={theme.text} />
          </Pressable>
          <ThemedText accessibilityRole="header" style={styles.heading}>
            MY TICKETS
          </ThemedText>
          <Pressable
            onPress={loadTickets}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Refresh tickets"
            accessibilityState={{ disabled: loading, busy: loading }}
            style={styles.iconButton}
          >
            {loading && tickets !== null ? (
              <ActivityIndicator color={theme.textSecondary} />
            ) : (
              <Ionicons name="refresh" size={22} color={theme.textSecondary} />
            )}
          </Pressable>
        </View>

        <ReservationPeriodTabs
          period={view}
          onChange={(period) => {
            setView(period);
            setFilter("Confirmed");
          }}
          style={styles.tabs}
        />

        {viewTickets.length > 0 && (
          <View style={styles.filters}>
            {FILTERS.map((label) => (
              <Pressable
                key={label}
                onPress={() => setFilter(label)}
                accessibilityRole="button"
                accessibilityState={{ selected: filter === label }}
                style={({ pressed }) => [
                  styles.filter,
                  {
                    backgroundColor:
                      filter === label || pressed
                        ? theme.backgroundSelected
                        : theme.backgroundElement,
                  },
                ]}
              >
                <ThemedText
                  type="smallBold"
                  themeColor={filter === label ? "text" : "textSecondary"}
                >
                  {label}
                </ThemedText>
              </Pressable>
            ))}
          </View>
        )}

        {tickets === null && loading ? (
          <View style={styles.message}>
            <ActivityIndicator color={theme.accent} />
            <ThemedText type="small" themeColor="textSecondary">
              Loading tickets...
            </ThemedText>
          </View>
        ) : (
          <FlatList
            key={view}
            style={styles.fill}
            contentContainerStyle={styles.list}
            data={visibleTickets}
            keyExtractor={(ticket) => ticket.reservationItemId}
            renderItem={({ item }) => (
              <TicketCard
                ticket={item}
                onPress={item.reservationStatus === "Confirmed"
                  ? () => setSelectedTicketId(item.reservationItemId)
                  : undefined}
              />
            )}
            refreshControl={
              <RefreshControl refreshing={loading} onRefresh={loadTickets} />
            }
            ListHeaderComponent={
              error ? (
                <View style={styles.message}>
                  <ThemedText accessibilityRole="alert" style={styles.centered}>
                    {tickets
                      ? "Couldn't refresh your tickets."
                      : "Couldn't load your tickets."}
                  </ThemedText>
                  <AccountButton
                    label="Try again"
                    onPress={loadTickets}
                    secondary
                  />
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              error ? undefined : (
                <View style={styles.message}>
                  <View style={styles.iconTile}>
                    <Ionicons
                      name="ticket-outline"
                      size={24}
                      color={theme.accent}
                    />
                  </View>
                  <ThemedText style={styles.eventName}>
                    {viewTickets.length > 0
                      ? `No ${filter.toLowerCase()} tickets`
                      : view === "Upcoming"
                        ? "No upcoming tickets"
                        : "No ticket history yet"}
                  </ThemedText>
                </View>
              )
            }
          />
        )}
      </SafeAreaView>
      {selectedTicket && (
        <TicketQrModal ticket={selectedTicket} onClose={() => setSelectedTicketId(null)} />
      )}
    </ThemedView>
  );
}

const useStyles = createThemeStyles((theme) =>
  StyleSheet.create({
    fill: { flex: 1 },
    page: {
      flex: 1,
      width: "100%",
      maxWidth: MaxContentWidth,
      alignSelf: "center",
      paddingHorizontal: Spacing.three,
    },
    header: {
      ...screenHeaderStyles.row,
      gap: Spacing.two,
    },
    heading: { flex: 1, fontSize: 24, lineHeight: 30, fontWeight: "800" },
    iconButton: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    tabs: { marginBottom: Spacing.three },
    filters: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: Spacing.two,
      marginBottom: Spacing.three,
    },
    filter: {
      minHeight: 44,
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.two,
      justifyContent: "center",
      borderRadius: Radius.full,
    },
    list: { gap: Spacing.three, paddingBottom: Spacing.four },
    card: {
      padding: Spacing.three,
      borderRadius: Radius.large,
      gap: Spacing.three,
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.two,
    },
    iconTile: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: Radius.medium,
      backgroundColor: theme.accentSurface,
    },
    ticketDetails: { flex: 1 },
    eventName: { fontSize: 18, fontWeight: "700" },
    dateRow: { flexDirection: "row", alignItems: "center", gap: Spacing.two },
    date: { flex: 1 },
    cardFooter: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      gap: Spacing.two,
      paddingTop: Spacing.two,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    status: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.one,
      paddingVertical: Spacing.one,
      paddingHorizontal: Spacing.two,
      borderRadius: Radius.full,
    },
    cardActions: { flexDirection: "row", alignItems: "center", gap: Spacing.three },
    qrAction: { flexDirection: "row", alignItems: "center", gap: Spacing.one },
    pressed: { opacity: 0.8 },
    message: {
      alignItems: "center",
      gap: Spacing.two,
      padding: Spacing.three,
      marginTop: Spacing.three,
    },
    centered: { textAlign: "center" },
  }),
);
