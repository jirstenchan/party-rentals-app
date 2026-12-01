import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { FormInput } from "@/components/event/form-input";
import { createThemeStyles } from "@/hooks/use-theme";

type Props = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  presets: readonly string[];
  disabled: boolean;
  cardStyle: StyleProp<ViewStyle>;
};

export function EventNameField({ label, value, onChangeText, presets, disabled, cardStyle }: Props) {
  const { theme, styles } = useStyles();
  const [expanded, setExpanded] = useState(false);
  const showOptions = expanded && !disabled;

  function toggleOptions() {
    if (!expanded) Keyboard.dismiss();
    setExpanded(!expanded);
  }

  return (
    <View>
      <FormInput
        label={label}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setExpanded(false)}
        placeholder="Choose or type a name"
        maxLength={255}
        editable={!disabled}
        cardStyle={cardStyle}
        trailingAction={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${label} presets`}
            accessibilityState={{ expanded: showOptions, disabled }}
            disabled={disabled}
            onPress={toggleOptions}
            style={styles.toggle}
          >
            <Ionicons
              name={showOptions ? "chevron-up" : "chevron-down"}
              size={20}
              color={theme.accent}
            />
          </Pressable>
        }
      />
      {showOptions && (
        <View style={styles.menu}>
          {presets.map((preset) => {
            const selected = preset === value;
            return (
              <Pressable
                key={preset}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  onChangeText(preset);
                  setExpanded(false);
                }}
                style={({ pressed }) => [
                  styles.option,
                  (selected || pressed) && styles.activeOption,
                ]}
              >
                <Text style={styles.optionText}>{preset}</Text>
                {selected && <Ionicons name="checkmark" size={18} color={theme.accent} />}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const useStyles = createThemeStyles((theme) => StyleSheet.create({
  toggle: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  menu: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: theme.controlBorder,
    borderRadius: 12,
    backgroundColor: theme.surface,
    overflow: "hidden",
  },
  option: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  activeOption: {
    backgroundColor: theme.accentSurface,
  },
  optionText: {
    flexShrink: 1,
    color: theme.text,
    fontSize: 15,
  },
}));
