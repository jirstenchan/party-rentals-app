import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EventCards } from "@/components/event/event-list";
import { screenHeaderStyles } from "@/components/screen-header-styles";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { useSavedEventList } from "@/hooks/use-saved-event-list";
import { useTheme } from "@/hooks/use-theme";

export default function SavedEventsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { events, loading, error, refreshing, refresh } = useSavedEventList();

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.page}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={12}
            onPress={() => router.canGoBack() ? router.back() : router.replace("/account")}
          >
            <Ionicons name="chevron-back" size={28} color={theme.accent} />
          </Pressable>
          <ThemedText accessibilityRole="header" style={screenHeaderStyles.title} themeColor="accent">
            SAVED EVENTS
          </ThemedText>
        </View>
        {loading ? (
          <ActivityIndicator color={theme.accent} style={styles.loading} />
        ) : (
          <EventCards
            events={events}
            emptyText="No saved events. Tap the heart on an event to save it."
            message={error}
            refreshing={refreshing}
            onRefresh={() => void refresh?.()}
            showSaveButton
          />
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, width: "100%", maxWidth: MaxContentWidth, alignSelf: "center", paddingHorizontal: Spacing.four },
  header: { ...screenHeaderStyles.row, gap: Spacing.three },
  loading: { marginTop: Spacing.five },
});
