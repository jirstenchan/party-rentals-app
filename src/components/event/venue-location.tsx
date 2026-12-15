import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { VenueStreetMap } from "@/components/event/venue-street-map";
import { AccountButton, AccountMessage } from "@/components/settings/account-controls";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { androidVenueMapUrl, googleMapsUrl, type VenuePin } from "@/lib/venue-pin";

export function VenuePinField({
  pin,
  location,
  onChange,
  disabled = false,
}: {
  pin: VenuePin | null;
  location?: string;
  onChange: (pin: VenuePin | null) => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<VenuePin | null>(null);

  return (
    <View style={styles.group}>
      <AccountButton
        label={pin ? "Edit location pin" : "Set location pin"}
        secondary
        disabled={disabled}
        onPress={() => { setDraft(pin); setOpen(true); }}
      />
      <ThemedText themeColor="textSecondary">
        {pin ? "Location pin set" : "Optional. Add a pin so guests can get directions."}
      </ThemedText>
      {open && (
        <Modal visible animationType="none" onRequestClose={() => setOpen(false)}>
          <SafeAreaView style={[styles.modal, { backgroundColor: theme.background }]}>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              <ThemedText accessibilityRole="header" type="subtitle">Set location pin</ThemedText>
              <VenueStreetMap pin={draft} label={location?.trim()} onPick={setDraft} />
              <ThemedText themeColor="textSecondary">
                {draft ? location?.trim() || "Location pin placed." : "Choose the exact venue entrance."}
              </ThemedText>
              <AccountButton label="Use this pin" disabled={!draft} onPress={() => {
                if (!draft) return;
                onChange(draft);
                setOpen(false);
              }} />
              {pin && <AccountButton label="Remove pin" secondary onPress={() => {
                onChange(null);
                setOpen(false);
              }} />}
              <AccountButton label="Cancel" secondary onPress={() => setOpen(false)} />
            </ScrollView>
          </SafeAreaView>
        </Modal>
      )}
    </View>
  );
}

export function EventVenueLocation({ location, pin }: { location?: string | null; pin?: VenuePin | null }) {
  const theme = useTheme();
  const [error, setError] = useState(false);
  const venueName = location?.trim();
  if (!venueName && !pin) return null;

  function openMap() {
    if (!pin) return;
    setError(false);
    const fallback = googleMapsUrl(pin);
    const destination = Platform.OS === "android" && venueName
      ? Linking.openURL(androidVenueMapUrl(pin, venueName)).catch(() => Linking.openURL(fallback))
      : Linking.openURL(fallback);
    void destination.catch(() => setError(true));
  }

  return (
    <View style={styles.location}>
      <Pressable
        accessibilityRole={pin ? "link" : undefined}
        accessibilityLabel={pin ? `Open ${venueName || "event location"} in Google Maps` : undefined}
        onPress={pin ? openMap : undefined}
        style={({ pressed }) => [
          styles.venueRow,
          pin && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="location-outline" size={24} color={theme === Colors.dark ? "#FF672E" : "#B94014"} accessible={false} />
        <ThemedText type="smallBold" style={styles.venueName}>{venueName || "Event location"}</ThemedText>
      </Pressable>
      {pin && (
        <VenueStreetMap key={`${pin.latitude},${pin.longitude}`} pin={pin} label={venueName} onOpen={openMap} />
      )}
      {error && <AccountMessage error>Couldn’t open Google Maps. Please try again.</AccountMessage>}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  modal: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.two },
  location: { marginHorizontal: 2, marginTop: Spacing.two, gap: Spacing.two },
  venueRow: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: Spacing.two },
  venueName: { flexShrink: 1 },
  pressed: { opacity: 0.7 },
});
