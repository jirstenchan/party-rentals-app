import { createThemeStyles } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { BrandColors } from "@/constants/theme";

type ConfirmCreateModalProps = {
  visible: boolean;
  creating: boolean;
  result: { name: string; incompleteTables: boolean } | null;
  onCancel: () => void;
  onConfirm: () => void;
  onDone: () => void;
};

export function HostVerificationModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { theme, styles } = useStyles();

  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.iconCircle} aria-hidden>
            <Ionicons name="lock-closed-outline" size={38} color={theme.accent} />
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            Host verification required
          </Text>
          <Text style={styles.question}>Only verified hosts can create events.</Text>
          <View style={styles.buttonRow}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                styles.confirmButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.buttonText, styles.confirmText]}>Got it</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function ConfirmCreateModal({
  visible,
  creating,
  result,
  onCancel,
  onConfirm,
  onDone,
}: ConfirmCreateModalProps) {
  const { theme, styles } = useStyles();
  const [scale] = useState(() => new Animated.Value(0.8));

  useEffect(() => {
    if (!visible) scale.setValue(0.8);
  }, [scale, visible]);

  function playPop() {
    Animated.spring(scale, {
      toValue: 1,
      friction: 6,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }
  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      statusBarTranslucent
      onShow={playPop}
      onRequestClose={() => {
        if (visible && result) onDone();
        else if (visible && !creating) onCancel();
      }}
    >
      <View style={styles.backdrop}>
        <Animated.View
          style={[styles.sheet, { transform: [{ scale }] }]}
          accessibilityViewIsModal
        >
          {result ? (
            <View style={[styles.iconCircle, styles.successCircle]}>
              <Ionicons
                name="checkmark"
                size={54}
                color={theme.success}
              />
            </View>
          ) : (
            <View style={styles.iconWrapper}>
              <View style={styles.iconCircle}>
                <Ionicons name="document-text-outline" size={54} color={theme.accent} />
              </View>
              <View style={styles.checkBadge}>
                <Ionicons name="checkmark" size={22} color={BrandColors.white} />
              </View>
            </View>
          )}

          <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>
            {result ? "Event created" : creating ? "Create Event" : "Create Event?"}
          </Text>
          {!creating && (
            <>
              <Text style={styles.question}>
                {result ? result.name : "Would you like to create this event?"}
              </Text>
              <Text style={styles.note}>
                {result?.incompleteTables
                  ? "Some tables couldn't be saved. Returning to Home…"
                  : result
                    ? "Returning to Home…"
                    : "Once created, the event will be visible to other users."}
              </Text>
            </>
          )}

          <View style={styles.buttonRow}>
            {!result && !creating && (
              <Pressable
                onPress={onCancel}
                disabled={!visible}
                accessibilityRole="button"
                accessibilityState={{ disabled: !visible }}
                style={({ pressed }) => [
                  styles.button,
                  styles.cancelButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.buttonText, styles.cancelText]}>Cancel</Text>
              </Pressable>
            )}
            <Pressable
              onPress={result ? onDone : onConfirm}
              disabled={!visible || creating}
              accessibilityRole="button"
              accessibilityState={{ disabled: !visible || creating, busy: creating }}
              style={({ pressed }) => [
                styles.button,
                styles.confirmButton,
                (pressed || creating) && styles.pressed,
              ]}
            >
              {creating && <ActivityIndicator size="small" color={BrandColors.white} />}
              <Text style={[styles.buttonText, styles.confirmText]}>
                {result ? "Back to Home" : creating ? "Creating event…" : "Confirm"}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const useStyles = createThemeStyles((theme) => StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  sheet: {
    width: "90%",
    maxWidth: 340,
    alignItems: "center",
    backgroundColor: theme.surface,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 18,
  },

  // Icon
  iconWrapper: {
    width: 82,
    height: 82,
  },
  iconCircle: {
    width: 82,
    height: 82,
    borderRadius: 40,
    backgroundColor: theme.accentSurface,
    alignItems: "center",
    justifyContent: "center",
  },
  successCircle: {
    backgroundColor: theme.successSurface,
  },
  checkBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: theme.surface,
    backgroundColor: BrandColors.purple,
    alignItems: "center",
    justifyContent: "center",
  },

  // Text
  title: {
    marginTop: 10,
    fontSize: 24,
    fontWeight: "800",
    color: theme.text,
    textAlign: "center",
  },
  question: {
    marginTop: 10,
    fontSize: 14,
    color: theme.text,
    textAlign: "center",
  },
  note: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 20,
    color: theme.textSecondary,
    textAlign: "center",
  },

  // Buttons
  buttonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 20,
    width: "100%",
  },
  button: {
    flex: 1,
    minHeight: 45,
    paddingHorizontal: 6,
    paddingVertical: 6,
    flexDirection: "row",
    gap: 6,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButton: {
    backgroundColor: theme.backgroundSelected,
  },
  confirmButton: {
    backgroundColor: BrandColors.purple,
  },
  buttonText: {
    flexShrink: 1,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
  },
  cancelText: {
    color: theme.text,
  },
  confirmText: {
    color: "#FFFFFF",
  },
  pressed: {
    opacity: 0.85,
  },
}));
