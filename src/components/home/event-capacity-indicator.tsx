import { StyleSheet, View, type DimensionValue } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Radius } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { EventCapacity } from "@/lib/events-api";

const statusStyles = {
  open: {
    label: "Event capacity",
    color: "progress",
    surface: "accentSurface",
  },
  nearlyFull: {
    label: "Nearly full",
    color: "warning",
    surface: "warningSurface",
  },
  full: { label: "Sold out", color: "danger", surface: "dangerSurface" },
} as const;

export function EventCapacityIndicator({ capacity, reserved }: EventCapacity) {
  const theme = useTheme();
  const remaining = Math.max(0, capacity - reserved);
  const filled = remaining === 0 ? 1 : reserved / capacity;
  const status =
    remaining === 0 ? "full" : filled >= 0.8 ? "nearlyFull" : "open";
  const { label, color, surface } = statusStyles[status];
  const width: DimensionValue = `${filled * 100}%`;
  const availability = `${remaining.toLocaleString()} of ${capacity.toLocaleString()} spots left`;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(filled * 100)}
      aria-valuetext={availability}
      style={[styles.container, { backgroundColor: theme[surface] }]}
    >
      <View style={styles.labels}>
        <ThemedText style={[styles.label, { color: theme[color] }]}>
          {label}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.count}>
          {availability}
        </ThemedText>
      </View>
      <View
        style={[styles.track, { backgroundColor: theme.backgroundSelected }]}
      >
        <View style={[styles.fill, { width, backgroundColor: theme[color] }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: Radius.medium,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 5,
  },
  labels: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: 8,
  },
  label: { fontSize: 11, lineHeight: 16, fontWeight: "700" },
  count: { fontSize: 11, lineHeight: 16, fontVariant: ["tabular-nums"] },
  track: { height: 5, borderRadius: Radius.full, overflow: "hidden" },
  fill: { height: "100%", borderRadius: Radius.full },
});
