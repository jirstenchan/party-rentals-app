import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PartyLinkHeader } from "@/components/party-link-header";
import { formatReservationDate, reservationReference } from "@/components/reservations/reservation-card";
import { AccountButton } from "@/components/settings/account-controls";
import { TicketQrCode } from "@/components/settings/ticket-qr-modal";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BrandColors, Colors, Radius } from "@/constants/theme";
import { createThemeStyles } from "@/hooks/use-theme";
import { fetchMyTickets, type MyTicket } from "@/lib/reservation-api";

export default function EntryPassScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { styles, theme } = useStyles();
  const [ticket, setTicket] = useState<MyTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);

  const load = useCallback(() => {
    activeRequest.current?.abort();
    const request = new AbortController();
    activeRequest.current = request;
    setLoading(true);
    setFailed(false);
    fetchMyTickets(request.signal)
      .then((tickets) => {
        if (!request.signal.aborted) {
          setTicket(tickets.find((item) => item.reservationItemId === id && item.reservationStatus === "Confirmed") ?? null);
        }
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!request.signal.aborted) {
          activeRequest.current = null;
          setLoading(false);
        }
      });
  }, [id]);

  useFocusEffect(useCallback(() => {
    load();
    return () => activeRequest.current?.abort();
  }, [load]));

  return (
    <ThemedView style={styles.fill}>
      <PartyLinkHeader
        title="PartyLink entry pass"
        leftAction={{ icon: "add-outline", label: "Create event", onPress: () => router.navigate("/create") }}
        rightAction={{ icon: "menu-outline", label: "Settings", onPress: () => router.push("/settings") }}
      />
      <SafeAreaView edges={["left", "right", "bottom"]} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Reservations"
            onPress={() => router.dismissTo("/reservations")}
            style={styles.back}
          >
            <Ionicons name="chevron-back" size={15} color={theme.accent} />
            <ThemedText style={styles.link}>Reservations</ThemedText>
          </Pressable>

          <ThemedText accessibilityRole="header" style={styles.heading}>Entry pass</ThemedText>

          {loading ? <ActivityIndicator accessibilityLabel="Loading entry pass" color={theme.accent} />
            : failed ? (
              <View style={styles.message}>
                <ThemedText accessibilityRole="alert">Could not load this entry pass.</ThemedText>
                <AccountButton label="Try again" onPress={load} secondary />
              </View>
            ) : ticket && ticket.reservationItemId === id ? (
              <>
                <View style={styles.card}>
                  <View style={styles.cardTop}>
                    <ThemedText style={styles.link}>{reservationReference(ticket.reservationId)}</ThemedText>
                    <ThemedText style={styles.status}>Confirmed</ThemedText>
                  </View>
                  <ThemedText style={styles.event}>{ticket.eventName}</ThemedText>
                  <View style={styles.qr}><TicketQrCode ticket={ticket} size={174} /></View>
                  <ThemedText style={styles.metadata}>Show this QR at the entrance</ThemedText>
                  <ThemedText style={styles.admission}>{ticket.itemName || "Event ticket"}</ThemedText>
                  <ThemedText style={styles.metadata}>
                    {[formatReservationDate(ticket.eventStartTime), ticket.eventLocation].filter(Boolean).join(" · ")}
                  </ThemedText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  style={styles.details}
                  onPress={() => router.push({ pathname: "/event/[id]", params: { id: ticket.eventId } })}
                >
                  <ThemedText style={styles.detailsLabel}>View event details</ThemedText>
                </Pressable>
              </>
            ) : (
              <ThemedText style={styles.metadata}>Only confirmed tickets have an entry pass.</ThemedText>
            )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const useStyles = createThemeStyles((theme) => StyleSheet.create({
  fill: { flex: 1 },
  content: { width: "100%", maxWidth: 460, alignSelf: "center", paddingHorizontal: 16, paddingBottom: 24, gap: 20 },
  back: { flexDirection: "row", alignItems: "center", gap: 3, alignSelf: "flex-start", minHeight: 36 },
  link: { fontSize: 13, lineHeight: 18, fontWeight: "700", color: theme.accent },
  heading: { fontSize: 30, lineHeight: 37, fontWeight: "800" },
  card: {
    paddingHorizontal: 20,
    paddingVertical: 25,
    alignItems: "center",
    gap: 9,
    borderRadius: Radius.large,
    borderWidth: 1,
    borderColor: theme === Colors.dark ? "#44364D" : theme.border,
    backgroundColor: theme === Colors.dark ? "#1F1925" : theme.backgroundElement,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignSelf: "stretch", gap: 10 },
  status: { fontSize: 13, lineHeight: 18, fontWeight: "700", color: theme.success },
  event: { fontSize: 21, lineHeight: 26, fontWeight: "800", textAlign: "center" },
  qr: { borderRadius: Radius.medium, overflow: "hidden", backgroundColor: BrandColors.white },
  metadata: { fontSize: 13, lineHeight: 18, color: theme.textSecondary, textAlign: "center" },
  admission: { fontSize: 15, lineHeight: 20, fontWeight: "800", textAlign: "center" },
  details: { minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: Radius.medium, backgroundColor: BrandColors.purple },
  detailsLabel: { fontSize: 15, lineHeight: 20, fontWeight: "800", color: BrandColors.white },
  message: { gap: 8 },
}));
