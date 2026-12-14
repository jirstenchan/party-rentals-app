import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { PartyLinkHeader } from "@/components/party-link-header";
import { ReservationCard } from "@/components/reservations/reservation-card";
import { AccountButton } from "@/components/settings/account-controls";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BottomTabInset, BrandColors, Colors, Radius, Spacing } from "@/constants/theme";
import { useReservationPeriods } from "@/hooks/use-reservation-periods";
import { useTableHoldClock } from "@/hooks/use-table-hold-clock";
import { createThemeStyles } from "@/hooks/use-theme";
import { fetchMyTableReservations, fetchMyTickets, type MyTableReservation, type MyTicket } from "@/lib/reservation-api";

const categories = ["Tickets", "Tables"] as const;
type Category = (typeof categories)[number];

export default function ReservationsScreen() {
  const { styles, theme } = useStyles();
  const { bottom } = useSafeAreaInsets();
  const router = useRouter();
  const [category, setCategory] = useState<Category>("Tickets");
  const [history, setHistory] = useState(false);
  const [tickets, setTickets] = useState<MyTicket[] | null>(null);
  const [tables, setTables] = useState<MyTableReservation[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState({ Tickets: false, Tables: false });
  const activeRequest = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    activeRequest.current?.abort();
    const request = new AbortController();
    activeRequest.current = request;
    setLoading(true);
    const [ticketResult, tableResult] = await Promise.allSettled([
      fetchMyTickets(request.signal),
      fetchMyTableReservations(request.signal),
    ]);
    if (request.signal.aborted) return;
    activeRequest.current = null;
    if (ticketResult.status === "fulfilled") setTickets(ticketResult.value);
    if (tableResult.status === "fulfilled") {
      setTables(tableResult.value.filter((row) => row.reservationStatus !== "Cancelled"));
    }
    setFailed({ Tickets: ticketResult.status === "rejected", Tables: tableResult.status === "rejected" });
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
    return () => activeRequest.current?.abort();
  }, [load]));

  const ticketPeriods = useReservationPeriods(tickets);
  const tablePeriods = useReservationPeriods(tables);
  const period = history ? "history" : "upcoming";
  const items = { Tickets: ticketPeriods[period], Tables: tablePeriods[period] };
  const selectedItems = items[category];
  const now = useTableHoldClock(category === "Tables" && items.Tables.some((table) => !!table.expiresAt));
  const hasHistory = ticketPeriods.history.length > 0 || tablePeriods.history.length > 0;
  const initialLoad = loading && (category === "Tickets" ? tickets === null : tables === null);

  return (
    <ThemedView style={styles.fill}>
      <PartyLinkHeader
        title="PartyLink reservations"
        leftAction={{ icon: "add-outline", label: "Create event", onPress: () => router.navigate("/create") }}
        rightAction={{ icon: "menu-outline", label: "Settings", onPress: () => router.push("/settings") }}
      />
      <SafeAreaView edges={["left", "right"]} style={styles.page}>
        <View style={styles.titleRow}>
          <ThemedText accessibilityRole="header" style={styles.heading}>{history ? "Reservation history" : "Reservations"}</ThemedText>
          {(hasHistory || history) && (
            <Pressable accessibilityRole="button" onPress={() => setHistory((current) => !current)} style={styles.history}>
              <ThemedText style={styles.link}>{history ? "Upcoming" : "History"}</ThemedText>
            </Pressable>
          )}
        </View>
        <View style={styles.tabs} accessibilityRole="tablist">
          {categories.map((item) => (
            <Pressable
              key={item}
              accessibilityRole="tab"
              accessibilityState={{ selected: item === category }}
              onPress={() => setCategory(item)}
              style={[styles.tab, item === category && styles.activeTab]}
            >
              <ThemedText style={[styles.tabLabel, item === category && styles.activeLabel]}>
                {item}  {items[item].length}
              </ThemedText>
            </Pressable>
          ))}
        </View>
        {initialLoad ? <ActivityIndicator accessibilityLabel="Loading reservations" color={theme.accent} />
          : (
            <FlatList<MyTicket | MyTableReservation>
              key={`${category}-${period}`}
              data={selectedItems}
              keyExtractor={(item) => item.reservationItemId}
              style={styles.fill}
              contentContainerStyle={[styles.list, { paddingBottom: bottom + BottomTabInset + Spacing.three }]}
              refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.accent} />}
              ListHeaderComponent={failed[category] ? (
                <View style={styles.message}>
                  <ThemedText accessibilityRole="alert">Could not load {category.toLowerCase()}.</ThemedText>
                  <AccountButton label="Try again" onPress={load} secondary />
                </View>
              ) : undefined}
              ListEmptyComponent={failed[category] ? undefined : (
                <ThemedText style={styles.message} themeColor="textSecondary">
                  {history ? `No ${category.toLowerCase()} in your history.` : `No upcoming ${category.toLowerCase()}.`}
                </ThemedText>
              )}
              renderItem={({ item }) => {
                let onPress: (() => void) | undefined;
                if ("tableLabel" in item) {
                  onPress = () => router.push({ pathname: "/my-tables", params: { reservationItemId: item.reservationItemId } });
                } else if (item.reservationStatus === "Confirmed") {
                  onPress = () => router.push({ pathname: "/entry-pass/[id]", params: { id: item.reservationItemId } });
                } else {
                  onPress = () => router.push({ pathname: "/booking/[id]", params: { id: item.reservationItemId, reservationId: item.reservationId } });
                }
                return <ReservationCard reservation={item} now={now} onPress={onPress} />;
              }}
            />
          )}
      </SafeAreaView>
    </ThemedView>
  );
}

const useStyles = createThemeStyles((theme) => StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, width: "100%", maxWidth: 600, alignSelf: "center", paddingHorizontal: 22, gap: 14 },
  titleRow: { flexDirection: "row", gap: 12, justifyContent: "space-between", alignItems: "center", paddingTop: 5 },
  heading: { flexShrink: 1, fontSize: 29, lineHeight: 36, fontWeight: "800" },
  history: { paddingVertical: 8 },
  link: { color: theme.accent, fontSize: 13, fontWeight: "700" },
  tabs: { flexDirection: "row", gap: 4, padding: 3, borderRadius: Radius.medium, borderWidth: 1, borderColor: theme === Colors.dark ? "#362D3F" : theme.border, backgroundColor: theme === Colors.dark ? "#211C26" : theme.backgroundElement },
  tab: { flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: Radius.small },
  activeTab: { backgroundColor: BrandColors.purple },
  tabLabel: { fontSize: 13, lineHeight: 19, color: theme.textSecondary, fontWeight: "800" },
  activeLabel: { color: BrandColors.white },
  list: { gap: 10 },
  message: { paddingVertical: 14, gap: 8, textAlign: "center" },
}));
