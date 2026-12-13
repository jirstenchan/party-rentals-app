import { useSegments } from "expo-router";
import { Tabs, TabList, TabTrigger, TabSlot, type TabTriggerSlotProps } from "expo-router/ui";
import { useState, type ComponentProps } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  type ImageSourcePropType,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomTabGap, BottomTabHeight, BrandColors } from "@/constants/theme";
import { TabBarVisibilityContext } from "@/lib/tab-bar-visibility";

const tabs = [
  {
    name: "home",
    label: "Home",
    href: "/home",
    icon: require("@/assets/images/tabIcons/home-hollow.png"),
  },
  {
    name: "create",
    label: "Create",
    href: "/create",
    icon: require("@/assets/images/tabIcons/create.png"),
  },
  {
    name: "account",
    label: "Profile",
    href: "/account",
    icon: require("@/assets/images/tabIcons/profile.png"),
  },
] as const;

export default function AppTabs() {
  const segments: readonly string[] = useSegments();
  const { width } = useWindowDimensions();
  const { bottom, left, right } = useSafeAreaInsets();
  const [hiddenOnCreate, setHiddenOnCreate] = useState(false);
  const horizontalMargin = Math.max(12 + Math.max(left, right), (width - 300) / 2);
  const hideBar = segments[1] === "create" && hiddenOnCreate;

  return (
    <TabBarVisibilityContext.Provider value={setHiddenOnCreate}>
      <Tabs style={styles.root}>
        <TabSlot style={styles.tabSlot} />
        <TabList
          style={[
            styles.bar,
            { bottom: bottom + BottomTabGap, start: horizontalMargin, end: horizontalMargin },
            hideBar && styles.hidden,
          ]}
        >
          {tabs.map(({ name, label, href, icon }) => (
            <TabTrigger key={name} name={name} href={href} asChild>
              <TabButton label={label} icon={icon} />
            </TabTrigger>
          ))}
        </TabList>
      </Tabs>
    </TabBarVisibilityContext.Provider>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, "ref"> &
  Pick<ComponentProps<typeof Pressable>, "ref"> & {
    label: string;
    icon: ImageSourcePropType;
  };

function TabButton({ label, icon, isFocused, ...props }: TabButtonProps) {
  return (
    <Pressable
      {...props}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.button, isFocused && styles.active, pressed && styles.pressed]}
    >
      <Image
        source={icon}
        style={[styles.icon, isFocused && styles.activeIcon]}
        resizeMode="contain"
      />
      {isFocused && <Text style={styles.label} numberOfLines={1}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  tabSlot: { flex: 1, minHeight: 0 },
  bar: {
    position: "absolute",
    zIndex: 1,
    height: BottomTabHeight,
    borderRadius: 999,
    backgroundColor: BrandColors.purple,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 8,
    boxShadow: "0 6px 18px rgba(0, 0, 0, 0.25)",
  },
  hidden: { display: "none" },
  button: {
    height: 40,
    minWidth: 44,
    maxWidth: "50%",
    paddingHorizontal: 10,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  active: { backgroundColor: BrandColors.white },
  pressed: { opacity: 0.75 },
  icon: { width: 20, height: 20, tintColor: BrandColors.white },
  activeIcon: { tintColor: BrandColors.purple },
  label: { color: BrandColors.purple, fontSize: 14, fontWeight: "600", flexShrink: 1 },
});
