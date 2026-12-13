import { StyleSheet, View, type DimensionValue } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { ThemedText } from "@/components/themed-text";
import { BrandColors, Radius } from "@/constants/theme";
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

const ringRadius = 6;
const ringLength = 2 * Math.PI * ringRadius;

export function EventCapacityIndicator({
  capacity,
  reserved,
  compact = false,
}: EventCapacity & { compact?: boolean }) {
  const theme = useTheme();
  const remaining = Math.max(0, capacity - reserved);
  const filled = remaining === 0 ? 1 : reserved / capacity;
  const status =
    remaining === 0 ? "full" : filled >= 0.8 ? "nearlyFull" : "open";
  const { label, color, surface } = statusStyles[status];
  const width: DimensionValue = `${filled * 100}%`;
  const availability = `${remaining.toLocaleString()} of ${capacity.toLocaleString()} spots left`;

  if (compact) {
    const remainingFraction = 1 - filled;
    const ringColor = remainingFraction <= 0.3 ? "#FFAB40" : "#65DF59";

    return (
      <View accessible accessibilityLabel={availability} style={styles.badge}>
        <Svg width={16} height={16} viewBox="0 0 16 16" accessible={false}>
          <Circle cx={8} cy={8} r={ringRadius} stroke="#A780FF" strokeWidth={3} fill="none" />
          {remainingFraction > 0 && (
            <Circle
              cx={8}
              cy={8}
              r={ringRadius}
              stroke={ringColor}
              strokeWidth={3}
              strokeDasharray={[ringLength, ringLength]}
              strokeDashoffset={ringLength * filled}
              rotation={-90}
              origin="8, 8"
              fill="none"
            />
          )}
        </Svg>
        <ThemedText style={styles.badgeText}>
          {remaining.toLocaleString()} of {capacity.toLocaleString()} left
        </ThemedText>
      </View>
    );
  }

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
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 5,
    borderRadius: Radius.full,
    backgroundColor: "#6100FF",
    maxWidth: "100%",
  },
  badgeText: {
    flexShrink: 1,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "700",
    color: BrandColors.white,
  },
  container: {
    borderRadius: Radius.small,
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
