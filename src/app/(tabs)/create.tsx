import { useFocusedInputScroll } from "@/hooks/use-focused-input-scroll";
import { createThemeStyles } from "@/hooks/use-theme";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { HostVerificationModal } from "@/components/event/create-event-confirmation-modal";
import { CreateEventForm } from "@/components/event/create-event-form";
import { screenHeaderStyles } from "@/components/screen-header-styles";
import { AccountButton } from "@/components/settings/account-controls";
import { WebBadge } from "@/components/web-badge";
import { BottomTabInset, MaxContentWidth, Spacing } from "@/constants/theme";
import { fetchAccountProfile } from "@/lib/account-api";
import { useSetTabBarHidden } from "@/lib/tab-bar-visibility";

type CreateAccess = "checking" | "allowed" | "blocked" | "unavailable";

export default function CreateEventScreen() {
  const { theme, styles } = useStyles();
  const router = useRouter();
  const safeAreaInsets = useSafeAreaInsets();
  const setTabBarHidden = useSetTabBarHidden();
  const scrollAnchor = useRef(0);
  const { scrollRef, scrollProps: formScroll } = useFocusedInputScroll();
  const profileRequest = useRef<ReturnType<typeof fetchAccountProfile> | null>(null);

  const [scrolled, setScrolled] = useState(false);
  const [access, setAccess] = useState<CreateAccess>("checking");

  const checkAccess = useCallback(() => {
    const request = fetchAccountProfile();
    profileRequest.current = request;

    request.then(
      (profile) => {
        if (profileRequest.current === request) {
          setAccess(profile.tier === "verified_host" ? "allowed" : "blocked");
        }
      },
      () => {
        if (profileRequest.current === request) {
          setAccess((current) => (current === "allowed" ? current : "unavailable"));
        }
      },
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      checkAccess();
      return () => {
        profileRequest.current = null;
        // Keep the form and its draft mounted when a host switches tabs.
        setAccess((current) => (current === "allowed" ? current : "checking"));
      };
    }, [checkAccess]),
  );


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
      paddingBottom: insets.bottom + BottomTabInset,
    },
  });

  function scrollToInvalidField(field: ComponentRef<typeof View>) {
    const scroll = scrollRef.current;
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
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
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

      {access === "allowed" && (
        <ScrollView
          {...formScroll}
          style={styles.scrollView}
          keyboardShouldPersistTaps="handled"
          contentInset={insets}
          contentContainerStyle={[styles.contentContainer, contentPlatformStyle]}
          onScroll={(event) => {
            formScroll.onScroll(event);
            handleScroll(event);
          }}
        >
          <View style={styles.container}>
            <CreateEventForm
              onGoHome={goHome}
              onInvalidField={scrollToInvalidField}
            />

            {Platform.OS === "web" && <WebBadge />}
          </View>
        </ScrollView>
      )}
      {access === "checking" && (
        <View style={styles.accessStatus}>
          <ActivityIndicator
            accessibilityLabel="Checking host verification"
            color={theme.accent}
          />
        </View>
      )}
      {access === "unavailable" && (
        <View style={styles.accessStatus}>
          <Text style={styles.accessMessage}>
            Could not check your host verification.
          </Text>
          <AccountButton
            label="Try again"
            onPress={() => {
              setAccess("checking");
              checkAccess();
            }}
          />
        </View>
      )}
      <HostVerificationModal visible={access === "blocked"} onClose={goHome} />
    </KeyboardAvoidingView>
  );
}

const useStyles = createThemeStyles((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },
    accessStatus: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: Spacing.four,
      gap: Spacing.three,
    },
    accessMessage: {
      color: theme.text,
      textAlign: "center",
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
