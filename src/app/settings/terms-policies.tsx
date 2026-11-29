import {
    AccountCard,
    AccountSettingsPage,
} from "@/components/settings/account-controls";
import { ThemedText } from "@/components/themed-text";
import { createThemeStyles } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

// Draft wording for a student project. Review with your team before release.
const POLICIES = [
  {
    title: "Using PartyLink",
    body: "By using PartyLink, you agree to follow these terms. Provide accurate information, keep your login details private, and use the app only for lawful purposes.",
  },
  {
    title: "Accounts and verification",
    body: "You are responsible for activity on your account. Some features may require identity verification. Accounts with false information or misuse may be restricted.",
  },
  {
    title: "Events and reservations",
    body: "Hosts are responsible for the accuracy of their event details. A reservation marked Pending is not yet confirmed. Follow the rules of the host and venue.",
  },
  {
    title: "Payments",
    body: "Check the price and payment instructions before paying. If proof of payment is requested, submit a genuine and readable copy.",
  },
  {
    title: "Cancellations and refunds",
    body: "Cancellation and refund conditions may differ per event. Ask the host about them before you pay.",
  },
  {
    title: "Privacy Policy",
    body: "PartyLink may collect your name, email, phone number, date of birth, host name, profile photo, verification details, reservations and proof of payment. This information is used to manage your account and bookings. Some of it may be shown to hosts or guests when needed.",
  },
  {
    title: "Your data privacy rights",
    body: "Under the Data Privacy Act of 2012 (Republic Act No. 10173), you have rights over your personal data, including to be informed, to access it, to correct it, to object, and to request erasure or blocking, subject to legal limits. You may also file a complaint with the National Privacy Commission.",
  },
  {
    title: "Changes to these terms",
    body: "These terms may be updated. Continued use of PartyLink after an update means you accept the new version.",
  },
];

export default function TermsPoliciesScreen() {
  const { theme, styles } = useStyles();
  const [openTitle, setOpenTitle] = useState<string | null>(null);

  return (
    <AccountSettingsPage title="TERMS & POLICIES">
      <AccountCard>
        <ThemedText type="subtitle">Terms and Privacy</ThemedText>
        {POLICIES.map((item) => {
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
