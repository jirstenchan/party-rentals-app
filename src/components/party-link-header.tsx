import { Ionicons } from "@expo/vector-icons";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BrandColors, Spacing } from "@/constants/theme";
import { useThemeScheme } from "@/hooks/use-theme";

const wordmark = require("@/assets/images/home/partylink-logo.png");

type HeaderAction = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
};

type PartyLinkHeaderProps = {
  title: string;
  leftAction?: HeaderAction;
  rightAction?: HeaderAction;
};

function HeaderButton({ action }: { action?: HeaderAction }) {
  if (!action) return <View style={styles.action} />;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.label}
      onPress={action.onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <Ionicons name={action.icon} size={24} color={BrandColors.purple} />
    </Pressable>
  );
}

export function PartyLinkHeader({
  title,
  leftAction,
  rightAction,
}: PartyLinkHeaderProps) {
  const scheme = useThemeScheme();

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={scheme === "dark" ? styles.dark : styles.light}
    >
      <View style={styles.row}>
        <HeaderButton action={leftAction} />
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={title}
          style={styles.center}
        >
          <Image
            accessible={false}
            source={wordmark}
            resizeMode="contain"
            style={styles.wordmark}
          />
        </View>
        <HeaderButton action={rightAction} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  dark: { backgroundColor: "#101010" },
  light: { backgroundColor: BrandColors.white },
  row: {
    minHeight: 64,
    paddingHorizontal: Spacing.three,
    flexDirection: "row",
    alignItems: "center",
  },
  center: {
    flex: 1,
    alignItems: "center",
  },
  wordmark: {
    width: "100%",
    maxWidth: 144,
    height: 16,
  },
  action: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.65 },
});
