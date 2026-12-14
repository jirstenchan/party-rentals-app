import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Stack, useRouter } from "expo-router";
import type { ComponentPropsWithRef, ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PartyLinkHeader } from "@/components/party-link-header";
import { formatReservationDate } from "@/components/reservations/reservation-card";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BrandColors, Colors, Radius } from "@/constants/theme";
import { createThemeStyles } from "@/hooks/use-theme";
import type { EventDto } from "@/lib/events-api";

const currency = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export const formatBookingPrice = (price: number) => currency.format(price);

type BookingScreenProps = {
  title: string;
  step: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  back?: boolean;
  keyboard?: boolean;
  scrollProps?: ComponentPropsWithRef<typeof ScrollView>;
};

export function BookingScreen({
  title,
  step,
  description,
  children,
  footer,
  back = true,
  keyboard = false,
  scrollProps,
}: BookingScreenProps) {
  const router = useRouter();
  const { styles } = useBookingStyles();

  return (
    <ThemedView style={styles.fill}>
      <Stack.Screen options={{ headerShown: false, title }} />
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={keyboard && Platform.OS === "ios" ? "padding" : undefined}
      >
        <PartyLinkHeader
          title="PartyLink"
          leftAction={back ? {
            icon: "chevron-back",
            label: "Go back",
            onPress: () => {
              if (router.canGoBack()) router.back();
              else router.replace("/reservations");
            },
          } : undefined}
        />
        <SafeAreaView edges={["left", "right", "bottom"]} style={styles.screen}>
          <ScrollView
            {...scrollProps}
            style={styles.fill}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.intro}>
              <ThemedText style={styles.step}>{step}</ThemedText>
              <ThemedText accessibilityRole="header" style={styles.heading}>{title}</ThemedText>
              {description && <ThemedText style={styles.description}>{description}</ThemedText>}
            </View>
            {children}
          </ScrollView>
          {footer && <View style={styles.footer}>{footer}</View>}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

type EventSummary = Pick<EventDto, "name" | "eventImageUrl" | "startTime" | "location">;

export function BookingEventCard({ event }: { event: EventSummary }) {
  const { styles, theme } = useBookingStyles();
  return (
    <View style={[styles.panel, styles.eventCard]}>
      <View style={styles.poster}>
        <Ionicons name="calendar-outline" size={23} color={theme.accent} />
        {!!event.eventImageUrl && (
          <Image source={event.eventImageUrl} style={StyleSheet.absoluteFill} contentFit="cover" />
        )}
      </View>
      <View style={styles.fill}>
        <ThemedText style={styles.eventName}>{event.name}</ThemedText>
        <ThemedText style={styles.caption}>
          {[formatReservationDate(event.startTime), event.location].filter(Boolean).join(" · ")}
        </ThemedText>
      </View>
    </View>
  );
}

export function BookingRow({ label, value, total = false }: { label: string; value: string; total?: boolean }) {
  const { styles } = useBookingStyles();
  return (
    <View style={[styles.row, total && styles.total]}>
      <ThemedText style={styles.caption}>{label}</ThemedText>
      <ThemedText style={styles.rowValue}>{value}</ThemedText>
    </View>
  );
}

export function BookingButton({
  label,
  onPress,
  busy = false,
  disabled = false,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const { styles, theme } = useBookingStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        (disabled || busy) && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {busy ? <ActivityIndicator color={theme.accent} /> : (
        <ThemedText style={[styles.buttonLabel, secondary && styles.secondaryLabel, disabled && styles.disabledLabel]}>
          {label}
        </ThemedText>
      )}
    </Pressable>
  );
}

export const useBookingStyles = createThemeStyles((theme) => {
  const dark = theme === Colors.dark;
  const panel = dark ? "#1E1A23" : theme.surface;
  const border = dark ? "#403548" : theme.border;
  const muted = dark ? "#C5BACD" : theme.textSecondary;
  const link = dark ? "#D7BAFF" : theme.accent;

  return StyleSheet.create({
    fill: { flex: 1 },
    screen: { flex: 1, width: "100%", maxWidth: 560, alignSelf: "center" },
    content: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 24, gap: 24 },
    intro: { gap: 6 },
    step: { color: link, fontSize: 12, lineHeight: 17, fontWeight: "800", marginBottom: 2 },
    heading: { fontSize: 30, lineHeight: 36, fontWeight: "700" },
    description: { color: muted, fontSize: 14, lineHeight: 20, fontWeight: "400" },
    panel: {
      backgroundColor: panel,
      borderColor: border,
      borderWidth: 1,
      borderRadius: Radius.large,
      padding: 15,
      gap: 13,
    },
    eventCard: { flexDirection: "row", alignItems: "center", padding: 11, gap: 12 },
    poster: {
      width: 66,
      height: 60,
      overflow: "hidden",
      borderRadius: Radius.medium,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.accentSurface,
    },
    eventName: { fontSize: 17, lineHeight: 22, fontWeight: "700", marginBottom: 2 },
    sectionTitle: { fontSize: 19, lineHeight: 25, fontWeight: "700" },
    itemTitle: { fontSize: 16, lineHeight: 22, fontWeight: "700" },
    itemPrice: { fontSize: 15, lineHeight: 20, fontWeight: "700", color: link },
    caption: { color: muted, fontSize: 12, lineHeight: 17, fontWeight: "400" },
    link: { color: link, fontSize: 13, lineHeight: 19, fontWeight: "600" },
    stack: { gap: 12 },
    row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 23 },
    rowValue: { flex: 1, textAlign: "right", fontSize: 13, lineHeight: 19, fontWeight: "700" },
    total: { marginTop: 3, paddingTop: 16, borderTopWidth: 1, borderTopColor: border },
    footer: {
      borderTopWidth: 1,
      borderTopColor: border,
      marginHorizontal: 22,
      paddingTop: 14,
      paddingBottom: 20,
      gap: 12,
    },
    button: {
      minHeight: 48,
      borderRadius: Radius.medium,
      backgroundColor: BrandColors.purple,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 9,
      paddingHorizontal: 15,
    },
    buttonLabel: { color: BrandColors.white, fontSize: 14, lineHeight: 20, fontWeight: "700" },
    secondary: { backgroundColor: panel, borderColor: border, borderWidth: 1 },
    secondaryLabel: { color: link },
    disabled: { backgroundColor: dark ? "#2D2833" : theme.backgroundElement },
    disabledLabel: { color: muted },
    pressed: { opacity: 0.8 },
    input: {
      minHeight: 46,
      paddingHorizontal: 13,
      paddingVertical: 9,
      borderWidth: 1,
      borderColor: border,
      borderRadius: Radius.medium,
      backgroundColor: panel,
      color: theme.text,
      fontSize: 14,
    },
    alert: { color: theme.danger, fontSize: 13, lineHeight: 19 },
    pill: { alignSelf: "flex-start", borderRadius: Radius.full, paddingHorizontal: 13, paddingVertical: 4 },
    pillLabel: { fontSize: 11, lineHeight: 16, fontWeight: "800" },
  });
});
