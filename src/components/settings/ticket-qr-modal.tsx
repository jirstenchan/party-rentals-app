import { Modal, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";

import { AccountButton } from "@/components/settings/account-controls";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BrandColors, Radius, Spacing } from "@/constants/theme";
import type { MyTicket } from "@/lib/reservation-api";

export function TicketQrCode({ ticket, size }: { ticket: MyTicket; size: number }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Ticket QR code">
      <QRCode
        value={ticket.reservationItemId}
        size={size}
        quietZone={size / 6}
        color={BrandColors.black}
        backgroundColor={BrandColors.white}
      />
    </View>
  );
}

export function TicketQrModal({ ticket, onClose }: { ticket: MyTicket; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const size = Math.max(1, Math.min(width - 80, 260));

  return (
    <Modal animationType="fade" transparent onRequestClose={onClose}>
      <SafeAreaView style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <ThemedView type="surface" style={styles.card} accessibilityViewIsModal>
            <ThemedText type="subtitle" accessibilityRole="header" style={styles.centered}>
              {ticket.eventName}
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.centered}>
              {ticket.itemName || "Event ticket"}
            </ThemedText>
            <TicketQrCode ticket={ticket} size={size} />
            <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
              Show this QR code at the entrance.
            </ThemedText>
            <AccountButton label="Done" onPress={onClose} />
          </ThemedView>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0, 0, 0, 0.65)" },
  scrollContent: { flexGrow: 1, justifyContent: "center", alignItems: "center", padding: Spacing.three },
  card: {
    width: "100%",
    maxWidth: 380,
    alignItems: "center",
    gap: Spacing.three,
    padding: Spacing.four,
    borderRadius: Radius.large,
  },
  centered: { textAlign: "center" },
});
