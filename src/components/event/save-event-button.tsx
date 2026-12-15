import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { isSaveableEvent } from "@/hooks/use-event-start-clock";
import { useSavedEvents } from "@/hooks/use-saved-events";
import { useTheme } from "@/hooks/use-theme";
import type { EventDto } from "@/lib/events-api";

type Props = {
  event: Pick<EventDto, "id" | "name" | "status" | "endTime">;
  canSave?: boolean;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

export function SaveEventButton({ event, canSave = true, size = 24, color, style }: Props) {
  const { ids, status, setSaved } = useSavedEvents();
  const theme = useTheme();
  const [pending, setPending] = useState(false);
  const reduceMotion = useReducedMotion();
  const confirmation = useSharedValue(1);
  const saved = ids.includes(event.id);
  const disabled = !setSaved || status === "loading" || pending;
  const tint = color ?? theme.accent;

  const heartMotion = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(confirmation.get(), [0, 0.32, 0.72, 1], [1, 1.3, 0.97, 1]) }],
  }));

  const ringMotion = useAnimatedStyle(() => {
    const progress = confirmation.get();
    return {
      opacity: interpolate(progress, [0, 0.18, 1], [0, 0.75, 0]),
      transform: [{ scale: interpolate(progress, [0, 1], [0.8, 1.5]) }],
    };
  });

  if (!saved && !canSave) return null;

  async function toggle() {
    if (!setSaved || disabled || (!saved && !isSaveableEvent(event, Date.now()))) return;

    const nextSaved = !saved;
    setPending(true);
    try {
      await setSaved(event.id, nextSaved);
    } catch {
      const message = "Couldn't update saved events. Please try again.";
      if (Platform.OS === "web") globalThis.alert(message);
      else Alert.alert(message);
      return;
    } finally {
      setPending(false);
    }

    if (nextSaved) {
      if (!reduceMotion) {
        confirmation.set(0);
        confirmation.set(withTiming(1, { duration: 420, easing: Easing.linear }));
      }
      AccessibilityInfo.announceForAccessibility(`Saved ${event.name}`);
    }
  }

  return (
    <Pressable
      onPress={() => void toggle()}
      hitSlop={8}
      style={style}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={saved ? `Remove ${event.name} from saved events` : `Save ${event.name}`}
      accessibilityState={{ selected: saved, disabled, busy: pending }}
    >
      <View style={[styles.icon, { width: size, height: size }]}>
        {saved && !reduceMotion && (
          <Animated.View
            pointerEvents="none"
            style={[styles.ring, { borderRadius: size / 2, borderColor: tint }, ringMotion]}
          />
        )}
        <Animated.View style={saved ? heartMotion : undefined}>
          <Ionicons name={saved ? "heart" : "heart-outline"} size={size} color={tint} />
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  icon: { alignItems: "center", justifyContent: "center" },
  ring: { ...StyleSheet.absoluteFill, borderWidth: 1.5 },
});
