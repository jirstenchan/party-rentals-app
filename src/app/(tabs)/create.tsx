import { createThemeStyles } from "@/hooks/use-theme";
import { useRouter } from "expo-router";
import { useCallback, useRef, useState, type ComponentRef } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { CreateEventForm } from "@/components/event/create-event-form";
import { screenHeaderStyles } from "@/components/screen-header-styles";
import { WebBadge } from "@/components/web-badge";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { useSetTabBarHidden } from "@/lib/tab-bar-visibility";

export default function CreateEventScreen() {
  const { styles } = useStyles();
  const router = useRouter();
  const safeAreaInsets = useSafeAreaInsets();
  const setTabBarHidden = useSetTabBarHidden();
  const scrollAnchor = useRef(0);
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);

  const [scrolled, setScrolled] = useState(false);

  const goHome = useCallback(() => {
    setTabBarHidden(false);
    router.replace("/home");
  }, [router, setTabBarHidden]);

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

  return (
    <View style={styles.screen}>
      {/* Sticky header: lives outside the ScrollView so it never scrolls away */}
      <SafeAreaView
        edges={["top", "left", "right"]}
        style={[styles.headerWrap, scrolled && styles.headerShadow]}
      >
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.headerTitle}>
            CREATE EVENT
          </Text>
        </View>
      </SafeAreaView>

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
            onGoHome={goHome}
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
      paddingHorizontal: Spacing.four,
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
      ...screenHeaderStyles.row,
      width: "100%",
      maxWidth: MaxContentWidth,
      alignSelf: "center",
      paddingHorizontal: Spacing.four,
    },
    headerTitle: {
      color: theme.accent,
      ...screenHeaderStyles.title,
    },
  }),
);
