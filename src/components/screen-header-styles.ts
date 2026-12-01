import type { TextStyle, ViewStyle } from "react-native";

export const screenHeaderStyles = {
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
  },
  title: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: "800",
  },
} as const satisfies { row: ViewStyle; title: TextStyle };
