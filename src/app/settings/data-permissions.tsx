import {
    AccountButton,
    AccountCard,
    AccountMessage,
    AccountSettingsPage,
} from "@/components/settings/account-controls";
import { ThemedText } from "@/components/themed-text";
import { createThemeStyles } from "@/hooks/use-theme";
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";

const PERMISSIONS = [
  { label: "Photos", hint: "Used when you choose a profile photo." },
  { label: "Location", hint: "Can be used to show places near you." },
  { label: "Notifications", hint: "Can be used for booking updates." },
];

export default function DataPermissionsScreen() {
  const { styles } = useStyles();
  const [problem, setProblem] = useState("");

  async function openDeviceSettings() {
    setProblem("");
    try {
      await Linking.openSettings();
    } catch {
      setProblem("Could not open your device settings.");
    }
  }

  return (
    <AccountSettingsPage title="DATA & PERMISSIONS">
      <AccountCard>
        <ThemedText type="subtitle">App permissions</ThemedText>
        {PERMISSIONS.map((item) => (
          <View key={item.label} style={styles.item}>
            <ThemedText>{item.label}</ThemedText>
            <ThemedText style={styles.hint}>{item.hint}</ThemedText>
          </View>
        ))}
        <ThemedText style={styles.hint}>
          You can allow or block permissions in your device settings.
        </ThemedText>
        {problem !== "" && <AccountMessage error>{problem}</AccountMessage>}
        <AccountButton
          label="Open device settings"
          secondary
          onPress={openDeviceSettings}
        />
      </AccountCard>
    </AccountSettingsPage>
  );
}

const useStyles = createThemeStyles(() =>
  StyleSheet.create({
    item: { gap: 4 },
    hint: { fontSize: 13 },
  }),
);
