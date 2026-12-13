import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Alert, Platform, Pressable, type StyleProp, type ViewStyle } from "react-native";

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
  const saved = ids.includes(event.id);
  const disabled = !setSaved || status === "loading" || pending;

  if (!saved && !canSave) return null;

  async function toggle() {
    if (!setSaved || disabled || (!saved && !isSaveableEvent(event, Date.now()))) return;

    setPending(true);
    try {
      await setSaved(event.id, !saved);
    } catch {
      const message = "Couldn't update saved events. Please try again.";
      if (Platform.OS === "web") globalThis.alert(message);
      else Alert.alert(message);
    } finally {
      setPending(false);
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
      <Ionicons name={saved ? "heart" : "heart-outline"} size={size} color={color ?? theme.accent} />
    </Pressable>
  );
}
