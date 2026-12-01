import { createThemeStyles } from "@/hooks/use-theme";
import type { ReactNode } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";

type Props = TextInputProps & {
  label?: string;
  icon?: ReactNode;
  trailingAction?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  cardStyle?: StyleProp<ViewStyle>;
};

export function FormInput({
  label,
  icon,
  trailingAction,
  containerStyle,
  cardStyle,
  style,
  ...inputProps
}: Props) {
  const { scheme, theme, styles } = useStyles();
  const hasSideContent = !!(icon || trailingAction);
  return (
    <View style={containerStyle}>
      <View style={[styles.card, hasSideContent && styles.rowCard, cardStyle]}>
        {icon}

        <View style={hasSideContent ? styles.flex : undefined}>
          {label ? <Text style={styles.label}>{label}</Text> : null}

          <TextInput
            placeholderTextColor={theme.textSecondary}
            keyboardAppearance={scheme}
            {...inputProps}
            style={[styles.input, style]}
          />
        </View>

        {trailingAction}
      </View>
    </View>
  );
}

const useStyles = createThemeStyles((theme) => StyleSheet.create({
  flex: {
    flex: 1,
  },
  card: {
    borderWidth: 1.5,
    borderColor: theme.controlBorder,
    borderRadius: 14,
    backgroundColor: theme.surface,
  },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
  },
  label: {
    fontSize: 16,
    fontWeight: "700",
    color: theme.text,
  },
  input: {
    fontSize: 13,
    color: theme.text,
    paddingVertical: 4,
    paddingHorizontal: 0,
  },
}));

// import { StyleSheet, TextInput, TextInputProps } from "react-native";

// export function FormInput(props: TextInputProps) {
//   return (
//     <TextInput
//       placeholderTextColor="gray"
//       {...props}
//       style={[styles.input, props.style]}
//     />
//   );
// }

// const styles = StyleSheet.create({
//   input: {
//     borderWidth: 1,
//     borderRadius: 8,
//     padding: 12,
//     borderColor: "white",
//     color: "white",
//   },
// });
