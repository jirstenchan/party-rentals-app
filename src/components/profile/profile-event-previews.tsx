import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { BrandColors, Colors, Radius } from "@/constants/theme";
import { createThemeStyles } from "@/hooks/use-theme";
import type { EventDto } from "@/lib/events-api";

const shortDate = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric" });
const dateMonth = new Intl.DateTimeFormat("en-PH", { month: "short" });
const dateDay = new Intl.DateTimeFormat("en-PH", { day: "numeric" });
const clock = new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit" });

type EventPreviewProps = { event: EventDto; onPress: () => void };

function EventArtwork({ url }: { url: string | null }) {
  const { theme } = useStyles();
  return (
    <>
      <Ionicons name="calendar-outline" size={24} color={theme.textSecondary} />
      {url && <Image source={url} recyclingKey={url} style={StyleSheet.absoluteFill} contentFit="cover" />}
    </>
  );
}

export function HostedEventCard({ event, onPress }: EventPreviewProps) {
  const { styles, theme } = useStyles();
  const start = new Date(event.startTime);
  const end = new Date(event.endTime);
  const dateAvailable = Number.isFinite(start.getTime());
  const time = dateAvailable ? clock.format(start) : "Time not set";
  const sameDay = dateAvailable &&
    Number.isFinite(end.getTime()) &&
    start.toDateString() === end.toDateString();
  const timeRange = sameDay ? `${time} – ${clock.format(end)}` : time;
  const status = event.status === "draft" ? "Draft" : null;
  const subtitle = [status, event.location, timeRange].filter(Boolean).join(" · ");

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View hosted event ${event.name}, ${subtitle}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.poster}>
        <EventArtwork url={event.eventImageUrl} />
        {dateAvailable && (
          <View style={styles.dateBadge}>
            <ThemedText style={styles.month}>{dateMonth.format(start).toUpperCase()}</ThemedText>
            <ThemedText style={styles.day}>{dateDay.format(start)}</ThemedText>
          </View>
        )}
      </View>
      <View style={styles.cardBody}>
        <View style={styles.cardText}>
          <ThemedText style={styles.title} numberOfLines={1}>{event.name}</ThemedText>
          <ThemedText style={styles.subtitle} numberOfLines={1}>{subtitle}</ThemedText>
        </View>
        <View style={styles.arrow}>
          <Ionicons name="arrow-up-outline" size={18} color={theme.accent} style={styles.arrowIcon} />
        </View>
      </View>
    </Pressable>
  );
}

export function SavedEventPreview({ event, onPress }: EventPreviewProps) {
  const { styles } = useStyles();
  const start = new Date(event.startTime);
  const schedule = Number.isFinite(start.getTime())
    ? `${shortDate.format(start)} · ${clock.format(start)}`
    : "Date unavailable";
  const subtitle = [schedule, event.location].filter(Boolean).join(" · ");

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View saved event ${event.name}, ${subtitle}`}
      onPress={onPress}
      style={({ pressed }) => [styles.savedRow, pressed && styles.pressed]}
    >
      <View style={styles.thumbnail}>
        <EventArtwork url={event.eventImageUrl} />
      </View>
      <View style={styles.savedDetails}>
        <ThemedText style={styles.savedTitle} numberOfLines={2}>{event.name}</ThemedText>
        <ThemedText style={styles.subtitle} numberOfLines={2}>{subtitle}</ThemedText>
      </View>
    </Pressable>
  );
}

const useStyles = createThemeStyles((theme) => {
  const dark = theme === Colors.dark;
  const artwork = dark ? "#242126" : theme.backgroundElement;
  return StyleSheet.create({
    card: {
      width: 182,
      borderRadius: Radius.large,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: dark ? "#342B3E" : theme.border,
      backgroundColor: dark ? "#1D1922" : theme.surface,
    },
    poster: {
      height: 134,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      backgroundColor: artwork,
    },
    dateBadge: {
      position: "absolute",
      top: 10,
      start: 10,
      minWidth: 42,
      borderRadius: Radius.medium,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 6,
      paddingVertical: 5,
      backgroundColor: "#1D1425",
    },
    month: { fontSize: 10, lineHeight: 12, fontWeight: "700", color: "#DEC8FF" },
    day: { fontSize: 21, lineHeight: 22, fontWeight: "800", color: BrandColors.white },
    cardBody: {
      minHeight: 66,
      paddingHorizontal: 10,
      paddingVertical: 8,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    cardText: { flex: 1, gap: 4 },
    title: { fontSize: 18, fontWeight: "700", lineHeight: 23 },
    subtitle: { fontSize: 13, lineHeight: 17, color: dark ? "#B9B1C2" : theme.textSecondary },
    arrow: {
      width: 30,
      height: 30,
      borderRadius: Radius.full,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: dark ? "#30253C" : theme.accentSurface,
    },
    arrowIcon: { transform: [{ rotate: "45deg" }] },
    savedRow: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 13 },
    thumbnail: {
      width: 64,
      height: 64,
      borderRadius: Radius.medium,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      backgroundColor: artwork,
    },
    savedDetails: { flex: 1, gap: 4 },
    savedTitle: { fontSize: 14, lineHeight: 19, fontWeight: "700" },
    pressed: { opacity: 0.75 },
  });
});
