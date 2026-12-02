import { BrandColors } from "@/constants/theme";
import { createThemeStyles } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { openBrowserAsync } from "expo-web-browser";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { LEGAL_VERSION } from "@/lib/signup";

type Props = {
  agreed: boolean;
  onChange: (agreed: boolean) => void;
  disabled?: boolean;
};

export function DataCollectionConsent({ agreed, onChange, disabled }: Props) {
  const { styles } = useStyles();
  const [problem, setProblem] = useState("");

  async function openNotice(page: "terms" | "privacy" | "privacy#data-collection") {
    const website = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";
    setProblem("");
    try {
      await openBrowserAsync(`${website.replace(/\/$/, "")}/${page}`);
    } catch {
      setProblem("Could not open the notice. Please try again.");
    }
  }

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => onChange(!agreed)}
        disabled={disabled}
        style={styles.row}
        accessibilityRole="checkbox"
        accessibilityLabel={`I agree to the data collection notice, terms, and privacy notice (${LEGAL_VERSION}).`}
        accessibilityState={{ checked: agreed, disabled: !!disabled }}
      >
        <View style={[styles.checkbox, agreed && styles.checked]}>
          {agreed && <Ionicons name="checkmark" size={20} color="#FFFFFF" />}
        </View>
        <Text style={[styles.text, styles.agreement]}>
          I agree to the data collection notice, terms, and privacy notice{" "}
          ({LEGAL_VERSION}).
        </Text>
      </Pressable>
      <View style={styles.links}>
        <Pressable
          onPress={() => openNotice("privacy#data-collection")}
          disabled={disabled}
          accessibilityRole="link"
          accessibilityLabel="Read data collection notice"
          style={styles.linkButton}
        >
          <Text style={styles.link}>Data collection</Text>
        </Pressable>
        <Pressable
          onPress={() => openNotice("terms")}
          disabled={disabled}
          accessibilityRole="link"
          style={styles.linkButton}
        >
          <Text style={styles.link}>Terms</Text>
        </Pressable>
        <Pressable
          onPress={() => openNotice("privacy")}
          disabled={disabled}
          accessibilityRole="link"
          style={styles.linkButton}
        >
          <Text style={styles.link}>Privacy notice</Text>
        </Pressable>
      </View>
      {problem !== "" && <Text style={styles.problem}>{problem}</Text>}
    </View>
  );
}

const useStyles = createThemeStyles((theme) => StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: theme.controlBorder,
    borderRadius: 15,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 4,
    backgroundColor: theme.surface,
  },
  text: { fontSize: 14, lineHeight: 21, color: theme.textSecondary },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  agreement: { flex: 1 },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: theme.controlBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  checked: { backgroundColor: BrandColors.purple, borderColor: BrandColors.purple },
  links: { flexDirection: "row", flexWrap: "wrap", columnGap: 12 },
  linkButton: { minHeight: 44, justifyContent: "center" },
  link: { fontSize: 14, color: theme.accent, textDecorationLine: "underline" },
  problem: { fontSize: 14, color: theme.danger },
}));
