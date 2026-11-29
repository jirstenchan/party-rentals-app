import {
    AccountCard,
    AccountSettingsPage,
} from "@/components/settings/account-controls";
import { ThemedText } from "@/components/themed-text";
import { createThemeStyles } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

// Add your team's support email between the quotes.
const SUPPORT_EMAIL: string = "";

const FAQS = [
  {
    title: "How do I update my personal information?",
    body: "Go to Settings, then Personal Information. Edit your details and tap Save changes.",
  },
  {
    title: "How do I verify my account?",
    body: "Go to Settings, then Account Verification, and follow the steps shown.",
  },
  {
    title: "Where can I find my tickets and tables?",
    body: "Open the Profile tab, then tap My Tickets or My Tables.",
  },
  {
    title: "Where can I see my events?",
    body: "Open the Profile tab and tap My Events, or tap See All.",
  },
  {
    title: "What does a Pending reservation mean?",
    body: "A Pending reservation is not confirmed yet. Check its status again before going to the event.",
  },
  {
    title: "How do I change my profile photo?",
    body: "Go to Settings, then Personal Information, tap Change photo, and save. The upload limit is 2 MB.",
  },
  {
    title: "How do I log out?",
    body: "Go to Settings and tap Log Out at the bottom of the screen.",
  },
];

export default function HelpSupportScreen() {
  const { theme, styles } = useStyles();
  const [openTitle, setOpenTitle] = useState<string | null>(null);

  return (
    <AccountSettingsPage title="HELP & SUPPORT">
      <AccountCard>
        <ThemedText type="subtitle">Frequently Asked Questions</ThemedText>
        {FAQS.map((item) => {
          const open = openTitle === item.title;
          return (
            <View key={item.title} style={styles.dropdown}>
              <Pressable
                onPress={() => setOpenTitle(open ? null : item.title)}
                style={styles.header}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
              >
                <ThemedText style={styles.title}>{item.title}</ThemedText>
                <Ionicons
                  name={open ? "chevron-up" : "chevron-down"}
                  size={20}
                  color={theme.accent}
                />
              </Pressable>
              {open && <ThemedText style={styles.body}>{item.body}</ThemedText>}
            </View>
          );
        })}
      </AccountCard>
      <AccountCard>
        <ThemedText type="subtitle">Contact us</ThemedText>
        <ThemedText>
          {SUPPORT_EMAIL
            ? `Email us at ${SUPPORT_EMAIL}`
            : "Support contact details coming soon."}
        </ThemedText>
      </AccountCard>
    </AccountSettingsPage>
  );
}

const useStyles = createThemeStyles((theme) =>
  StyleSheet.create({
    dropdown: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      paddingHorizontal: 14,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      minHeight: 52,
    },
    title: { flex: 1, fontWeight: "600" },
    body: { fontSize: 14, lineHeight: 21, paddingBottom: 14 },
  }),
);
