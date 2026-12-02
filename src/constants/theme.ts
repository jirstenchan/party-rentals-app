/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import "@/global.css";

import { Platform } from "react-native";

/** Fixed brand colors for artwork and filled controls. */
export const BrandColors = {
  purple: "#6B2CF5",
  border: "#D4D4D4",
  muted: "#B3B3B3",
  error: "#B42318",
  pressed: "#6B2CF5",
  white: "#FFFFFF",
  black: "#000000",
} as const;

export const Colors = {
  light: {
    background: "#FFFFFF",
    surface: "#FFFFFF",
    backgroundElement: "#F0F0F3",
    backgroundSelected: "#E0E1E6",
    text: "#000000",
    textSecondary: "#60646C",
    border: "#D4D4D4",
    controlBorder: "#857F8C",
    accent: BrandColors.purple,
    accentSurface: "#F1EDFC",
    accentSurfacePressed: "#E2D5FA",
    danger: "#B42318",
    dangerSurface: "#FDEFF0",
    warning: "#854D0E",
    warningSurface: "#FDF0DA",
    success: "#166534",
    successSurface: "#DCFCE7",
    progress: "#3DB94f",
  },
  dark: {
    background: "#060828",
    surface: "#101535",
    backgroundElement: "#1A2044",
    backgroundSelected: "#292F59",
    text: "#F4F5FF",
    textSecondary: "#B9C0DC",
    border: "#353E65",
    controlBorder: "#8893BF",
    accent: "#BAAAFF",
    accentSurface: "#25234D",
    accentSurfacePressed: "#373061",
    danger: "#FFAFBC",
    dangerSurface: "#3E233A",
    warning: "#FFD198",
    warningSurface: "#352B32",
    success: "#8FE3CD",
    successSurface: "#143338",
    progress: "#55CFAB",
  },
} as const;

export type ThemeColor = keyof typeof Colors.light;
export type AppColors = Record<ThemeColor, string>;

// FontSizes (insert)
/* 
  // Home UI
  headerTitle = fontSize: 22,
  sectionTitle = fontSize: 20,
  cardTtitle = fontSize: 16,
  searchInput = fontSize: 14,
  filterText = fontSize: 12,
  empty = fontSize: 12,
  viewButton = fontSzie: 11,
  infoText = fontSize: 10,

  // Event Details UI
  headerTitle = fontSize: 22,
  titleText = fontSize: 20,
  aboutTitle = fontSize: 18,
  ctaText = fontSize: 18,
  host = fontSize: 14,
  detailLine = fontSize: 14,
  aboutBody = fontSize: 14,
  pesoBadgeText = fontSize: 14,
  notFound = fontSize: 12,

  // Create Event UI (create.tsx)

  // Create Event UI (create-event-form.tsx)

  // Create Event UI (image-picker-field.tsx)

  // Create Event UI (form-input.tsx)

  // Create Modal UI (create-event-confirmation-modal.tsx)
  
  // Account (Profile) UI

  // Account (Profile - Settings) UI (not done)

  // Account (Profile - Settings Modal) UI (not done)

*/
export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: "system-ui",
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: "ui-serif",
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: "ui-rounded",
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "var(--font-display)",
    serif: "var(--font-serif)",
    rounded: "var(--font-rounded)",
    mono: "var(--font-mono)",
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  small: 8,
  medium: 12,
  large: 16,
  full: 999,
} as const;

// ButtonSizes (insert)

// Color Palette for Dark Mode (insert)

export const BottomTabHeight = 56;
export const BottomTabGap = 8;
export const BottomTabInset = BottomTabHeight + BottomTabGap;
export const MaxContentWidth = 800;
