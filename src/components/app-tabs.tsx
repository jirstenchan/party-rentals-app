import { Tabs, useSegments } from "expo-router";
import {
  BottomTabBar,
  type BottomTabBarButtonProps,
  type BottomTabBarProps,
} from "expo-router/js-tabs";
import { PlatformPressable } from "expo-router/react-navigation";
import {
  Animated,
  Image,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
} from "react-native";
import { createContext, useContext, useEffect, useState } from "react";
import Reanimated, {
  interpolateColor,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  BottomTabGap,
  BottomTabHeight,
  BottomTabInset,
} from "@/constants/theme";
import { TabBarVisibilityContext } from "@/lib/tab-bar-visibility";

const barColor = "#6C2CF5";
const inactiveTint = "#FFFFFF";
const TabLabelAnimationContext = createContext<{
  labelTab: SharedValue<string>;
  expansion: SharedValue<number>;
} | null>(null);

function SequentialTabBar(props: BottomTabBarProps) {
  const activeTab = props.state.routes[props.state.index].name;
  const requestedTab = useSharedValue(activeTab);
  const labelTab = useSharedValue(activeTab);
  const expansion = useSharedValue(1);

  useEffect(() => {
    requestedTab.set(activeTab);
  }, [activeTab, requestedTab]);

  useAnimatedReaction(
    () => requestedTab.get(),
    (nextTab, previousTab) => {
      if (previousTab === null) return;
      if (labelTab.get() === nextTab) {
        expansion.set(withTiming(1, { duration: 180 }));
        return;
      }

      // Switch labels only after the outgoing icon returns to center.
      expansion.set(
        withTiming(0, { duration: 140 }, (finished) => {
          if (!finished) return;
          labelTab.set(nextTab);
          expansion.set(withTiming(1, { duration: 180 }));
        }),
      );
    },
  );

  return (
    <TabLabelAnimationContext.Provider value={{ labelTab, expansion }}>
      <BottomTabBar {...props} />
    </TabLabelAnimationContext.Provider>
  );
}

type ExpandingTabButtonProps = BottomTabBarButtonProps & {
  name: string;
  label: string;
  icon: ImageSourcePropType;
};

function ExpandingTabButton({
  name,
  label,
  icon,
  ...buttonProps
}: ExpandingTabButtonProps) {
  const animation = useContext(TabLabelAnimationContext);
  const { fontScale } = useWindowDimensions();
  const progress = useDerivedValue(() =>
    animation?.labelTab.get() === name ? animation.expansion.get() : 0,
  );

  const pillStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [barColor, inactiveTint]),
  }));
  const activeIconStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
  }));
  const labelStyle = useAnimatedStyle(() => {
    const expansion = progress.get();
    return {
      maxWidth: 72 * fontScale * expansion,
      opacity: expansion,
    };
  });

  return (
    <PlatformPressable
      {...buttonProps}
      style={[buttonProps.style, styles.button]}
      pressOpacity={0.8}
    >
      <Reanimated.View aria-hidden style={[styles.pill, pillStyle]}>
        <View style={styles.icon}>
          <Image
            source={icon}
            style={[styles.icon, styles.inactiveIcon]}
            resizeMode="contain"
          />
          <Reanimated.View style={[StyleSheet.absoluteFill, activeIconStyle]}>
            <Image
              source={icon}
              style={[styles.icon, styles.activeIcon]}
              resizeMode="contain"
            />
          </Reanimated.View>
        </View>
        <Reanimated.View style={[styles.labelClip, labelStyle]}>
          <Text numberOfLines={1} style={styles.label}>
            {label}
          </Text>
        </Reanimated.View>
      </Reanimated.View>
    </PlatformPressable>
  );
}

function expandingTabOptions(
  name: string,
  title: string,
  icon: ImageSourcePropType,
) {
  return {
    title,
    tabBarAccessibilityLabel: title,
    tabBarButton: (props: BottomTabBarButtonProps) => (
      <ExpandingTabButton {...props} name={name} label={title} icon={icon} />
    ),
  };
}

const homeTab = expandingTabOptions(
  "home",
  "Home",
  require("@/assets/images/tabIcons/home-hollow.png"),
);
const createTab = expandingTabOptions(
  "create",
  "Create",
  require("@/assets/images/tabIcons/create.png"),
);
const accountTab = expandingTabOptions(
  "account",
  "Account",
  require("@/assets/images/tabIcons/profile.png"),
);

export default function AppTabs() {
  const segments: readonly string[] = useSegments();
  const activeTab = segments[1];
  const { width } = useWindowDimensions();
  const { bottom, left, right } = useSafeAreaInsets();
  const horizontalMargin = Math.max(
    12 + Math.max(left, right),
    (width - 300) / 2,
  );

  const [hiddenOnCreate, setHiddenOnCreate] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());
  const hidden = keyboardVisible || (activeTab === "create" && hiddenOnCreate);

  const [translateY] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardVisible(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    const animation = Animated.parallel([
      Animated.timing(translateY, {
        toValue: hidden ? bottom + BottomTabInset + 16 : 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: hidden ? 0 : 1,
        duration: 250,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [bottom, hidden, translateY, opacity]);

  return (
    <TabBarVisibilityContext.Provider value={setHiddenOnCreate}>
      <Tabs
        tabBar={(props) => <SequentialTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: false,
          tabBarStyle: {
            ...styles.bar,
            bottom: bottom + BottomTabGap,
            start: horizontalMargin,
            end: horizontalMargin,
            pointerEvents: hidden ? "none" : "auto",
            transform: [{ translateY }],
            opacity,
          },
        }}
      >
        <Tabs.Screen name="home" options={homeTab} />
        <Tabs.Screen name="create" options={createTab} />
        <Tabs.Screen name="account" options={accountTab} />
      </Tabs>
    </TabBarVisibilityContext.Provider>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    height: BottomTabHeight,
    paddingBottom: 0,
    paddingHorizontal: 8,
    backgroundColor: barColor,
    borderRadius: 999,
    borderTopWidth: 0,
    elevation: 0,
    boxShadow: "0 6px 18px rgba(0, 0, 0, 0.25)",
  },
  button: {
    alignItems: "center",
    flexDirection: "column",
    justifyContent: "center",
    padding: 0,
    borderRadius: 999,
  },
  pill: {
    height: 40,
    maxWidth: "100%",
    paddingHorizontal: 7,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
  },
  icon: {
    width: 20,
    height: 20,
    flexShrink: 0,
  },
  inactiveIcon: {
    tintColor: inactiveTint,
  },
  activeIcon: {
    tintColor: barColor,
  },
  labelClip: {
    flexShrink: 1,
    overflow: "hidden",
  },
  label: {
    color: barColor,
    fontSize: 14,
    fontWeight: "600",
    paddingStart: 4,
  },
});
