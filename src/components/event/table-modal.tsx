import { BrandColors } from "@/constants/theme";
import { useFocusedInputScroll } from "@/hooks/use-focused-input-scroll";
import { createThemeStyles } from "@/hooks/use-theme";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
} from "react-native";

import { EventNameField } from "@/components/event/event-name-field";
import { FormInput } from "@/components/event/form-input";
import { TABLE_NAME_PRESETS } from "@/data/event-name-presets";
import { problemFor } from "@/data/problem";
import type { NewTable } from "@/data/table";

type Props = {
  visible: boolean;
  onClose: () => void;
  // Parent decides what to do with the table. Throw to show an error in the modal.
  onSave: (table: NewTable) => Promise<void> | void;
};

export function TableModal({ visible, onClose, onSave }: Props) {
  const { styles } = useStyles();
  const { scrollProps: formScroll } = useFocusedInputScroll();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [capacity, setCapacity] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const pendingSave = useRef(false);

  const [mounted, setMounted] = useState(visible);
  const scale = useRef(new Animated.Value(0.8)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  function playPop() {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        friction: 6,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();
  }

  function playClose() {
    Animated.parallel([
      Animated.timing(scale, {
        toValue: 0.8,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) setMounted(false);
    });
  }

  useEffect(() => {
    if (visible) {
      setName("");
      setPrice("");
      setCapacity("");
      setError("");

      if (mounted) {
        playPop(); // reopened while the close animation was still running
      } else {
        setMounted(true); // fresh open, onShow plays the pop
      }
    } else if (mounted) {
      playClose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  async function handleSave() {
    if (pendingSave.current) return;

    const label = name.trim();
    const priceNumber = Number(price);
    const capacityNumber = Number(capacity);

    if (!label) {
      setError("Enter a table name.");
      return;
    }
    if (label.length > 255) {
      setError("Table name must be 255 characters or fewer.");
      return;
    }

    if (!price || !Number.isFinite(priceNumber) || priceNumber < 0 || priceNumber > 99999999.99) {
      setError("Enter a price from 0 to 99,999,999.99. Use 0 for a free table.");
      return;
    }

    if (!Number.isInteger(capacityNumber) || capacityNumber < 1 || capacityNumber > 255) {
      setError("Capacity must be a whole number from 1 to 255.");
      return;
    }

    pendingSave.current = true;
    setSaving(true);
    setError("");
    try {
      await onSave({
        label,
        tablePrice: priceNumber,
        status: "Available",
        capacity: capacityNumber,
      });

      onClose();
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : problemFor(e));
    } finally {
      pendingSave.current = false;
      setSaving(false);
    }
  }

  function cancel() {
    if (!pendingSave.current) onClose();
  }

  return (
    <Modal
      visible={mounted}
      animationType="fade"
      transparent
      onShow={playPop}
      onRequestClose={cancel}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.backdrop}
      >
        <Animated.ScrollView
          {...formScroll}
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
          style={[styles.card, { opacity, transform: [{ scale }] }]}
        >
          <Text style={styles.title}>Add table</Text>

          <Text style={styles.description}>
            Fill in the details for this table.
          </Text>

          <EventNameField
            label="Table Name"
            value={name}
            onChangeText={setName}
            presets={TABLE_NAME_PRESETS}
            disabled={!visible || saving}
            cardStyle={styles.inputCard}
          />

          <FormInput
            label="Price"
            value={price}
            onChangeText={(value) => setPrice(value.replace(/[^0-9.]/g, ""))}
            placeholder="0 for free"
            keyboardType="decimal-pad"
            cardStyle={styles.inputCard}
          />

          <FormInput
            label="Capacity"
            value={capacity}
            onChangeText={(value) => setCapacity(value.replace(/[^0-9]/g, ""))}
            placeholder="Minimum of 1"
            keyboardType="number-pad"
            cardStyle={styles.inputCard}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            onPress={handleSave}
            disabled={saving}
            style={[styles.saveButton, saving && styles.disabled]}
          >
            <Text style={styles.saveText}>
              {saving ? "Saving..." : "Save table"}
            </Text>
          </Pressable>

          <Pressable
            onPress={cancel}
            disabled={saving}
            style={styles.cancelButton}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </Animated.ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = createThemeStyles((theme) => StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  card: {
    flexGrow: 0,
    flexShrink: 1,
    marginBottom: 20,
    borderRadius: 20,
    backgroundColor: theme.surface,
  },
  form: {
    gap: 14,
    padding: 20,
  },
  title: {
    color: theme.accent,
    fontSize: 24,
    fontWeight: "800",
  },
  description: {
    color: theme.textSecondary,
    fontSize: 14,
  },
  inputCard: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  error: {
    color: theme.danger,
    fontSize: 13,
  },
  saveButton: {
    backgroundColor: BrandColors.purple,
    borderRadius: 14,
    alignItems: "center",
    paddingVertical: 14,
  },
  saveText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  cancelButton: {
    alignItems: "center",
    paddingVertical: 10,
  },
  cancelText: {
    color: theme.accent,
    fontSize: 16,
    fontWeight: "600",
  },
  disabled: {
    opacity: 0.6,
  },
}));
