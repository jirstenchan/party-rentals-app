import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Colors, Radius } from "@/constants/theme";
import { createThemeStyles } from "@/hooks/use-theme";

const pesos = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function DraftItemCard({ name, detail, price, onRemove }: {
  name: string;
  detail: string;
  price: number;
  onRemove: () => void;
}) {
  const { styles, theme } = useStyles();
  return (
    <View style={styles.card}>
      <View style={styles.details}>
        <ThemedText style={styles.name}>{name}</ThemedText>
        <ThemedText style={styles.detail}>{detail}</ThemedText>
      </View>
      <ThemedText style={styles.price}>{price === 0 ? "Free" : pesos.format(price)}</ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${name}`} hitSlop={6} onPress={onRemove}>
        <Ionicons name="close-circle-outline" size={21} color={theme.textSecondary} />
      </Pressable>
    </View>
  );
}

const useStyles = createThemeStyles((theme) => StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    minHeight: 65,
    borderRadius: Radius.medium,
    borderWidth: 1,
    borderColor: theme === Colors.dark ? "#39313F" : theme.border,
    backgroundColor: theme === Colors.dark ? "#211C26" : theme.backgroundElement,
  },
  details: { flex: 1, gap: 2 },
  name: { fontSize: 15, lineHeight: 20, fontWeight: "800" },
  detail: { fontSize: 12, lineHeight: 17, color: theme.textSecondary },
  price: { fontSize: 13, lineHeight: 18, fontWeight: "800", color: theme.accent },
}));
