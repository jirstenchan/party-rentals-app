// No backend yet
import {
    AccountButton,
    AccountCard,
    AccountMessage,
    AccountSettingsPage,
} from "@/components/settings/account-controls";
import { ThemedText } from "@/components/themed-text";
import { createThemeStyles } from "@/hooks/use-theme";
import { useState } from "react";
import { Alert, StyleSheet, Switch, View } from "react-native";

type PrivacySettings = {
  showProfilePhoto: boolean;
  showPhoneNumber: boolean;
  showEmail: boolean;
  marketingEmails: boolean;
};

type ToggleItem = {
  key: keyof PrivacySettings;
  label: string;
  hint: string;
};

const VISIBILITY_ITEMS: ToggleItem[] = [
  {
    key: "showProfilePhoto",
    label: "Show profile photo",
    hint: "Others can see your photo on your profile and listings.",
  },
  {
    key: "showPhoneNumber",
    label: "Show phone number",
    hint: "Guests can see your mobile number.",
  },
  {
    key: "showEmail",
    label: "Show email address",
    hint: "Guests can see your email address.",
  },
];

const COMMUNICATION_ITEMS: ToggleItem[] = [
  {
    key: "marketingEmails",
    label: "Promotional emails",
    hint: "Receive offers and PartyLink news.",
  },
];

const DEFAULT_SETTINGS: PrivacySettings = {
  showProfilePhoto: true,
  showPhoneNumber: false,
  showEmail: false,
  marketingEmails: false,
};

export default function AccountPrivacyScreen() {
  const { theme, styles } = useStyles();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [notice, setNotice] = useState("");

  function toggle(key: keyof PrivacySettings, value: boolean) {
    setNotice("");
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function save() {
    setNotice("Preview only: changes are not saved permanently.");
  }

  function downloadData() {
    setNotice("Data requests are not available yet.");
  }

  function confirmDeletion() {
    Alert.alert(
      "Delete account?",
      "Do you want to permanently delete your PartyLink account?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Request deletion",
          style: "destructive",
          onPress: () => setNotice("Account deletion is not available yet."),
        },
      ],
    );
  }

  function renderToggles(items: ToggleItem[]) {
    return items.map((item) => (
      <View key={item.key} style={styles.row}>
        <View style={styles.rowText}>
          <ThemedText>{item.label}</ThemedText>
          <ThemedText style={styles.hint}>{item.hint}</ThemedText>
        </View>
        <Switch
          value={settings[item.key]}
          onValueChange={(value) => toggle(item.key, value)}
          trackColor={{ false: "#D1D5DB", true: "#C4B5FD" }}
          thumbColor={settings[item.key] ? "#6B2CF5" : "#F4F4F5"}
          {...{ activeThumbColor: "#6B2CF5" }}
          accessibilityLabel={item.label}
        />
      </View>
    ));
  }

  return (
    <AccountSettingsPage title="ACCOUNT PRIVACY">
      <AccountCard>
        <ThemedText type="subtitle">Profile Visibility</ThemedText>
        {renderToggles(VISIBILITY_ITEMS)}
      </AccountCard>
      <AccountCard>
        <ThemedText type="subtitle">Communication and Activity</ThemedText>
        {renderToggles(COMMUNICATION_ITEMS)}
        <AccountButton label="Save changes" onPress={save} />
      </AccountCard>
      <AccountCard>
        <ThemedText type="subtitle">Your Data</ThemedText>
        <ThemedText style={styles.hint}>
          Request a copy of your information or ask for your account to be
          deleted.
        </ThemedText>
        <AccountButton
          label="Request my data"
          secondary
          onPress={downloadData}
        />
        <AccountButton
          label="Delete my account"
          secondary
          onPress={confirmDeletion}
        />
      </AccountCard>
      {notice !== "" && <AccountMessage>{notice}</AccountMessage>}
    </AccountSettingsPage>
  );
}

const useStyles = createThemeStyles((theme) =>
  StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: 18 },
    rowText: { flex: 1, gap: 4 },
    hint: { fontSize: 13 },
  }),
);
