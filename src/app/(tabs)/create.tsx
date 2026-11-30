import { createThemeStyles } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CreateEventForm } from "@/components/event/create-event-form";
import { WebBadge } from "@/components/web-badge";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { deleteEvent, listMyEvents, type Event } from "@/data/event";
import { problemFor } from "@/data/problem";
import { useSetTabBarHidden } from "@/lib/tab-bar-visibility";

export default function CreateEventScreen() {
  const { theme, styles } = useStyles();
  const router = useRouter();
  const safeAreaInsets = useSafeAreaInsets();
  const setTabBarHidden = useSetTabBarHidden();
  const scrollAnchor = useRef(0);
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);

  const [events, setEvents] = useState<Event[]>([]);
  const [status, setStatus] = useState("");
  const [scrolled, setScrolled] = useState(false);

  const insets = {
    top: 0,
    left: safeAreaInsets.left,
    right: safeAreaInsets.right,
    bottom: safeAreaInsets.bottom + Spacing.four,
  };

  const contentPlatformStyle = Platform.select({
    android: {
      paddingLeft: insets.left,
      paddingRight: insets.right,
      paddingBottom: insets.bottom,
    },
    web: {
      paddingBottom: Spacing.four,
    },
  });

  function scrollToInvalidField(field: ComponentRef<typeof View>) {
    const scroll = scrollView.current;
    const content = scroll?.getInnerViewRef();
    if (!scroll || !content) return;

    // The header sits outside the ScrollView, so content already starts below it.
    field.measureLayout(content, (_x, y) => {
      scroll.scrollTo({ y: Math.max(0, y - Spacing.two), animated: true });
    });
  }

  function handleScroll({
    nativeEvent,
  }: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentInset, contentSize, layoutMeasurement } =
      nativeEvent;
    const maxOffset = Math.max(
      0,
      contentSize.height -
        layoutMeasurement.height +
        contentInset.top +
        contentInset.bottom,
    );
    // Ignore overscroll bounce at either end of the form.
    const offset = Math.min(
      maxOffset,
      Math.max(0, contentOffset.y + contentInset.top),
    );
    const delta = offset - scrollAnchor.current;

    // Header shadow appears as soon as the content moves under the header.
    setScrolled(offset > 0);

    if (offset === 0) {
      scrollAnchor.current = 0;
      setTabBarHidden(false);
    } else if (Math.abs(delta) >= 12) {
      scrollAnchor.current = offset;
      setTabBarHidden(delta > 0);
    }
  }

  async function handleRefresh() {
    try {
      setEvents(await listMyEvents());
    } catch (e) {
      setStatus("List failed: " + problemFor(e));
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteEvent(id);
      setStatus("Deleted");
      await handleRefresh();
    } catch (e) {
      setStatus("Delete failed: " + problemFor(e));
    }
  }

  return (
    <View style={styles.screen}>
      {/* Sticky header: lives outside the ScrollView so it never scrolls away */}
      <View
        style={[
          styles.headerWrap,
          {
            paddingTop:
              Platform.OS === "web" ? Spacing.six : safeAreaInsets.top,
          },
          scrolled && styles.headerShadow,
        ]}
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => router.replace("/home")}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Go to home"
          >
            <Ionicons name="chevron-back" size={28} color={theme.accent} />
          </Pressable>

          <Text style={styles.headerTitle}>CREATE EVENT</Text>
        </View>
      </View>

      <ScrollView
        ref={scrollView}
        style={styles.scrollView}
        keyboardShouldPersistTaps="handled"
        contentInset={insets}
        contentContainerStyle={[styles.contentContainer, contentPlatformStyle]}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.container}>
          <CreateEventForm
            onCreated={handleRefresh}
            onInvalidField={scrollToInvalidField}
          />

          {Platform.OS === "web" && <WebBadge />}
        </View>
      </ScrollView>
    </View>
  );
}

const useStyles = createThemeStyles((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },
    scrollView: {
      flex: 1,
      backgroundColor: theme.background,
    },
    contentContainer: {
      flexDirection: "row",
      justifyContent: "center",
    },
    container: {
      maxWidth: MaxContentWidth,
      flexGrow: 1,
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 0,
      gap: 14,
    },

    // Sticky header
    headerWrap: {
      backgroundColor: theme.background, // must be opaque so content doesn't show through
      zIndex: 10,
      elevation: 0,
    },
    headerShadow: {
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.15,
      shadowRadius: 6,
      elevation: 6, // Android
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      width: "100%",
      maxWidth: MaxContentWidth,
      alignSelf: "center",
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 10,
    },
    headerTitle: {
      color: theme.accent,
      fontSize: 22,
      fontWeight: "800",
    },

    eventsSection: {
      gap: 14,
    },
    refreshButton: {
      alignSelf: "center",
      paddingHorizontal: 18,
      paddingVertical: 10,
    },
    refreshText: {
      color: theme.accent,
      fontSize: 14,
      fontWeight: "600",
    },
    status: {
      color: theme.text,
      fontSize: 14,
      textAlign: "center",
    },
  }),
);
