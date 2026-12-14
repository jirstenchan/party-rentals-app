import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Colors, Radius } from "@/constants/theme";
import { createThemeStyles } from "@/hooks/use-theme";
import { tableHoldSeconds } from "@/hooks/use-table-hold-clock";
import type { MyTableReservation, MyTicket } from "@/lib/reservation-api";

type Reservation = MyTicket | MyTableReservation;

const dateFormat = new Intl.DateTimeFormat("en-PH", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "Asia/Manila",
});
const clockFormat = new Intl.DateTimeFormat("en-PH", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Manila",
});

export function formatReservationDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" :
    `${dateFormat.format(date)} · ${clockFormat.format(date)}`;
}

export function reservationReference(reference: string) {
  return reference.slice(0, 8).toUpperCase();
}

export function ReservationCard({
  reservation,
  now,
  onPress,
}: {
  reservation: Reservation;
  now: number;
  onPress?: () => void;
}) {
  const { theme, styles } = useStyles();
  const table = "tableLabel" in reservation ? reservation : null;
  const state = table && tableHoldSeconds(table.expiresAt, now) === 0
    ? "Expired"
    : reservation.reservationStatus;
  const status = state === "Pending"
    ? table && table.unitPrice > 0 && !table.paymentSubmitted ? "Awaiting payment" : "Awaiting approval"
    : state;
  const tone = state === "Confirmed" ? "success" : state === "Pending" ? "warning" : "danger";
  const detail = "tableLabel" in reservation
    ? [reservation.tableLabel, reservation.capacity ? `${reservation.capacity} guests` : null].filter(Boolean).join(" · ")
    : reservation.itemName || "Event ticket";
  const ref = reservationReference(reservation.reservationId ?? reservation.reservationItemId);
  const hasQr = !table && state === "Confirmed";

  const content = (
    <>
      <View style={styles.row}>
        <View style={styles.poster}>
          <Ionicons name={table ? "grid-outline" : "ticket-outline"} size={21} color={theme.accent} />
          {reservation.eventImageUrl && (
            <Image
              source={reservation.eventImageUrl}
              recyclingKey={reservation.eventImageUrl}
              contentFit="cover"
              style={StyleSheet.absoluteFill}
            />
          )}
        </View>
        <View style={styles.details}>
          <ThemedText style={styles.name}>{reservation.eventName}</ThemedText>
          <ThemedText style={styles.detail}>{detail}</ThemedText>
          <ThemedText style={styles.metadata}>{formatReservationDate(reservation.eventStartTime)}</ThemedText>
        </View>
      </View>
      <View style={styles.footer}>
        <View style={[styles.status, { backgroundColor: theme[`${tone}Surface`] }]}>
          <ThemedText style={[styles.statusText, { color: theme[tone] }]}>{status}</ThemedText>
        </View>
        {onPress && hasQr && <Ionicons name="qr-code-outline" size={16} color={theme.accent} />}
        <ThemedText style={styles.reference} accessibilityLabel={`Reservation reference ${ref}`}>{ref}</ThemedText>
      </View>
    </>
  );

  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hasQr ? `View QR for ${reservation.eventName}, ${detail}` : `Open ${table ? "table" : "ticket"} reservation for ${reservation.eventName}, ${detail}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  ) : <View style={styles.card}>{content}</View>;
}

const useStyles = createThemeStyles((theme) => {
  const dark = theme === Colors.dark;
  const border = dark ? "#3A303F" : theme.border;
  return StyleSheet.create({
    card: { padding: 13, gap: 11, borderRadius: Radius.large, borderColor: border, borderWidth: 1, backgroundColor: dark ? "#1D1922" : theme.surface },
    row: { flexDirection: "row", gap: 11, alignItems: "center" },
    poster: { width: 56, height: 62, overflow: "hidden", borderRadius: Radius.small, backgroundColor: theme.accentSurface, alignItems: "center", justifyContent: "center" },
    details: { flex: 1, gap: 2 },
    name: { fontSize: 16, lineHeight: 20, fontWeight: "800" },
    detail: { fontSize: 13, lineHeight: 17 },
    metadata: { fontSize: 12, lineHeight: 16, color: theme.textSecondary },
    footer: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: border, paddingTop: 9 },
    status: { borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 3 },
    statusText: { fontSize: 11, lineHeight: 15, fontWeight: "700" },
    reference: { marginStart: "auto", fontSize: 11, lineHeight: 16, color: theme.textSecondary },
    pressed: { opacity: 0.78 },
  });
});
