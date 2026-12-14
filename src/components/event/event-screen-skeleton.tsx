import {
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { Radius, Spacing } from "@/constants/theme";
import { createThemeStyles } from "@/hooks/use-theme";

const labels = {
  details: "Loading event details",
  venue: "Loading venue map",
  ticket: "Loading reservation details",
  table: "Loading table reservation",
  payment: "Loading payment details",
} as const;

type Props = { screen: keyof typeof labels; bottomInset?: number; coverHeight?: number };

export function EventScreenSkeleton({ screen, bottomInset = 0, coverHeight = 236 }: Props) {
  const { styles } = useStyles();
  const bone = (style: StyleProp<ViewStyle>) => <View style={[styles.bone, style]} />;
  const details = screen === "details";
  const venue = screen === "venue";

  const optionCard = () => (
    <View style={[styles.panel, styles.option]}>
      {bone(styles.optionIcon)}
      <View style={styles.optionText}>
        {bone(styles.mediumLine)}
        {bone(styles.shortLine)}
      </View>
      {bone(styles.smallButton)}
    </View>
  );

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={labels[screen]}
      aria-busy
      style={styles.fill}
    >
      {details && bone([styles.cover, { height: coverHeight }])}
      <ScrollView
        style={styles.fill}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, (details || venue) && styles.wideMargins]}
      >
        {details ? (
          <>
            <View style={styles.row}>
              {bone(styles.detailAvatar)}
              <View style={styles.optionText}>
                {bone(styles.heading)}
                {bone(styles.mediumLine)}
              </View>
            </View>
            {bone(styles.mediumLine)}
            {bone(styles.longLine)}
            {bone(styles.shortLine)}
            <View style={styles.about}>
              {bone(styles.heading)}
              {bone(styles.fullLine)}
              {bone(styles.longLine)}
              {bone(styles.mediumLine)}
            </View>
          </>
        ) : venue ? (
          <>
            {bone(styles.map)}
            {bone(styles.heading)}
            {optionCard()}
            {optionCard()}
            {bone(styles.heading)}
            {optionCard()}
          </>
        ) : screen === "payment" ? (
          <>
            {bone(styles.heading)}
            <View style={[styles.panel, styles.paymentPanel]}>
              <View style={styles.hostRow}>
                {bone(styles.avatar)}
                <View style={styles.optionText}>
                  {bone(styles.fullLine)}
                  {bone(styles.mediumLine)}
                </View>
              </View>
              {bone(styles.qr)}
            </View>
            {bone(styles.heading)}
            {bone(styles.upload)}
            {bone(styles.mediumLine)}
            {bone(styles.input)}
          </>
        ) : screen === "table" ? (
          <>
            {bone(styles.heading)}
            <View style={styles.panel}>
              {bone(styles.longLine)}
              {bone(styles.mediumLine)}
            </View>
            {bone(styles.heading)}
            <View style={styles.panel}>
              {bone(styles.mediumLine)}
              {bone(styles.shortLine)}
              {bone(styles.shortLine)}
            </View>
          </>
        ) : (
          <>
            <View style={[styles.panel, styles.row]}>
              {bone(styles.poster)}
              <View style={styles.optionText}>
                {bone(styles.heading)}
                {bone(styles.longLine)}
                {bone(styles.mediumLine)}
                {bone(styles.longLine)}
                {bone(styles.shortLine)}
              </View>
            </View>
            {optionCard()}
            <View style={styles.panel}>
              {bone(styles.mediumLine)}
              {bone(styles.longLine)}
            </View>
          </>
        )}
      </ScrollView>
      {!venue && (
        <View
          style={[
            styles.footer,
            details && styles.wideMargins,
            { paddingBottom: bottomInset + Spacing.three },
          ]}
        >
          {screen === "ticket" && (
            <View style={styles.totalRow}>
              {bone(styles.shortLine)}
              {bone(styles.shortLine)}
            </View>
          )}
          {details ? (
            <View style={[styles.totalRow, styles.detailFooter]}>
              <View style={styles.optionText}>
                {bone(styles.longLine)}
                {bone(styles.mediumLine)}
              </View>
              {bone(styles.attendButton)}
            </View>
          ) : bone(styles.button)}
        </View>
      )}
    </View>
  );
}

const useStyles = createThemeStyles((theme) =>
  StyleSheet.create({
    fill: { flex: 1 },
    content: { padding: Spacing.three, gap: Spacing.three },
    wideMargins: { paddingHorizontal: 25 },
    bone: { backgroundColor: theme.backgroundSelected, borderRadius: Radius.small },
    cover: { borderRadius: 0 },
    map: { aspectRatio: 3 / 2, borderRadius: Radius.large, marginHorizontal: 3 },
    row: { flexDirection: "row", alignItems: "center", gap: Spacing.three },
    avatar: { width: 55, height: 55, borderRadius: Radius.full },
    detailAvatar: { width: 41, height: 41, borderRadius: Radius.full },
    heading: { height: 16, width: "46%" },
    longLine: { height: 10, width: "78%" },
    mediumLine: { height: 10, width: "57%" },
    shortLine: { height: 10, width: "34%" },
    fullLine: { height: 10, width: "100%" },
    about: {
      gap: Spacing.two,
      paddingTop: Spacing.three,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    panel: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: Radius.large,
      backgroundColor: theme.surface,
      padding: Spacing.three,
      gap: Spacing.two,
    },
    option: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 84,
      gap: Spacing.two,
    },
    optionIcon: { width: 44, height: 40 },
    optionText: { flex: 1, gap: Spacing.two },
    smallButton: { width: 66, height: 28 },
    poster: { width: 105, height: 160, borderRadius: Radius.medium },
    paymentPanel: { alignItems: "center", gap: Spacing.three },
    hostRow: {
      width: "65%",
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.three,
    },
    qr: { width: "100%", aspectRatio: 1, borderRadius: Radius.medium },
    upload: { height: 160, borderRadius: Radius.large },
    input: { height: 48, borderRadius: Radius.medium },
    footer: {
      paddingHorizontal: Spacing.three,
      paddingTop: Spacing.two,
      gap: Spacing.two,
    },
    totalRow: { flexDirection: "row", justifyContent: "space-between" },
    detailFooter: { minHeight: 60, gap: Spacing.two, alignItems: "center" },
    attendButton: { width: 120, height: 44, borderRadius: Radius.large },
    button: { height: 55, borderRadius: Radius.large },
  }),
);
