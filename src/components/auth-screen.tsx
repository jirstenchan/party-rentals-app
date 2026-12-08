import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandColors } from "@/constants/theme";
import { useFocusedInputScroll } from "@/hooks/use-focused-input-scroll";
import { createThemeStyles } from "@/hooks/use-theme";

const useNativeDriver = Platform.OS !== "web";
const circleRadius = 128;
const solidFraction = 0.86;
const redGlow = {
  light: { x: 90, color: "255, 90, 98" },
  dark: { x: 92, color: "148, 49, 47" },
};

const authGlows = {
  light: [
    `radial-gradient(ellipse 58% 28% at ${redGlow.light.x}% 0%, rgba(255, 76, 84, 0.92) 4%, rgba(255, 93, 98, 0.56) 38%, rgba(255, 93, 98, 0) 100%)`,
    "radial-gradient(ellipse 64% 35% at 0% 41%, rgba(73, 225, 175, 0.58) 2%, rgba(73, 225, 175, 0) 100%)",
    "radial-gradient(ellipse 55% 25% at 56% 100%, rgba(91, 241, 248, 0.62) 0%, rgba(91, 241, 248, 0) 100%)",
    "radial-gradient(ellipse 45% 31% at 100% 84%, rgba(228, 158, 244, 0.44) 0%, rgba(228, 158, 244, 0) 100%)",
  ].join(", "),
  dark: [
    `radial-gradient(ellipse 59% 28% at ${redGlow.dark.x}% 0%, rgba(198, 63, 53, 0.74) 6%, rgba(198, 63, 53, 0.36) 47%, rgba(198, 63, 53, 0) 100%)`,
    "radial-gradient(ellipse 66% 34% at 0% 40%, rgba(82, 146, 100, 0.44) 4%, rgba(82, 146, 100, 0) 100%)",
    "radial-gradient(ellipse 55% 27% at 29% 100%, rgba(102, 175, 181, 0.58) 5%, rgba(102, 175, 181, 0) 100%)",
    "radial-gradient(ellipse 52% 31% at 103% 87%, rgba(173, 15, 192, 0.72) 0%, rgba(173, 15, 192, 0) 100%)",
  ].join(", "),
};

type AuthScreenProps = {
  signingUp: boolean;
  children: ReactNode;
  onSwitch: () => void;
  busy: boolean;
};

export function AuthScreen({ signingUp, children, onSwitch, busy }: AuthScreenProps) {
  const { scheme, styles } = useAuthStyles();
  const { scrollProps: formScroll } = useFocusedInputScroll();
  const { width, height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const dark = scheme === "dark";
  const glow = redGlow[scheme];
  const [coverage] = useState(() => new Animated.Value(0));
  const [loginPanelY] = useState(() => new Animated.Value(0));
  const [switching, setSwitching] = useState(false);
  const animation = useRef<Animated.CompositeAnimation | null>(null);
  const reduceMotion = useRef(true);
  const circleScale = useMemo(() => {
    // The opaque part of the circle must reach the bottom-left corner before the form switches.
    const distance = Math.hypot(width * glow.x / 100, height);
    return coverage.interpolate({
      inputRange: [0, 1],
      outputRange: [0, (distance + 2) / (circleRadius * solidFraction)],
    });
  }, [coverage, width, height, glow.x]);

  useEffect(() => {
    let active = true;
    function updatePreference(enabled: boolean) {
      if (active) reduceMotion.current = enabled;
    }

    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", updatePreference);
    void AccessibilityInfo.isReduceMotionEnabled().then(updatePreference, () => {});
    return () => {
      active = false;
      subscription?.remove();
      animation.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (!animation.current) return;

    const retract = Animated.timing(coverage, {
      toValue: 0,
      duration: reduceMotion.current ? 0 : 360,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver,
    });
    const reveal = signingUp ? retract : Animated.parallel([
      retract,
      Animated.timing(loginPanelY, {
        toValue: 0,
        delay: reduceMotion.current ? 0 : 60,
        duration: reduceMotion.current ? 0 : 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver,
      }),
    ]);
    animation.current = reveal;
    reveal.start(({ finished }) => {
      if (finished) {
        animation.current = null;
        setSwitching(false);
      }
    });
  }, [signingUp, coverage, loginPanelY]);

  function switchForm() {
    if (busy || animation.current) return;
    Keyboard.dismiss();
    if (reduceMotion.current) {
      onSwitch();
      return;
    }

    setSwitching(true);
    const cover = Animated.timing(coverage, {
      toValue: 1,
      duration: 340,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver,
    });
    animation.current = cover;
    cover.start(({ finished }) => {
      if (!finished) return;
      if (signingUp) loginPanelY.setValue(height);
      onSwitch();
    });
  }

  return (
    <View style={styles.screen}>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundImage: authGlows[scheme] }]}
      />
      <SafeAreaView style={styles.fill} edges={["top", "left", "right"]}>
        <KeyboardAvoidingView
          style={styles.fill}
          pointerEvents={switching ? "none" : "auto"}
          behavior="padding"
        >
          <ScrollView
            {...formScroll}
            key={signingUp ? "signup" : "login"}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={Platform.OS === "web"}
          >
            {!signingUp && (
              <View style={styles.hero}>
                <Image
                  source={require("../../assets/images/setup/logo.png")}
                  alt="PartyLink"
                  resizeMode="contain"
                  style={[styles.logo, { height: Math.min(height * 0.28, 258) }]}
                />
              </View>
            )}
            <Animated.View style={[
              styles.panel,
              signingUp ? styles.signupPanel : dark && styles.darkPanel,
              { paddingBottom: Math.max(16, bottom + 8) },
              !signingUp && { transform: [{ translateY: loginPanelY }] },
            ]}>
              <View style={signingUp ? styles.signupHeading : styles.loginHeading}>
                <Text accessibilityRole="header" style={signingUp ? styles.signupTitle : styles.loginTitle}>
                  {signingUp ? "Create Account" : "Welcome Back!"}
                </Text>
                <Text style={styles.subtitle}>
                  {signingUp ? (
                    <>Discover, book, and enjoy with <Text style={styles.accent}>PartyLink</Text></>
                  ) : "Ready to find your next spot?"}
                </Text>
              </View>
              {children}
              <View style={[styles.footer, signingUp && styles.signupFooter]}>
                <Text style={styles.footerText}>
                  {signingUp ? "Already have an account?" : "Don’t have an account?"}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={switchForm}
                  disabled={busy || switching}
                  style={styles.switchButton}
                >
                  <Text style={styles.link}>{signingUp ? "Login" : "Sign Up"}</Text>
                </Pressable>
              </View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
      <Animated.View
        aria-hidden
        pointerEvents="none"
        style={[styles.wipeCircle, {
          left: `${glow.x}%`,
          backgroundImage: `radial-gradient(ellipse 50% 50% at 50% 50%, rgb(${glow.color}) ${solidFraction * 100}%, rgba(${glow.color}, 0) 100%)`,
          transform: [{ scale: circleScale }],
        }]}
      />
    </View>
  );
}

type AuthFieldProps = TextInputProps & {
  icon: keyof typeof Ionicons.glyphMap;
  secure?: boolean;
  hint?: string;
};

export function AuthField({ icon, secure, placeholder, hint, ...props }: AuthFieldProps) {
  const { scheme, theme, styles } = useAuthStyles();
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.fieldGroup}>
      <View style={styles.field}>
        <Ionicons name={icon} size={21} color={theme.text} />
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={placeholder}
          accessibilityHint={hint}
          {...props}
          placeholder={placeholder}
          placeholderTextColor={theme.textSecondary}
          keyboardAppearance={scheme}
          secureTextEntry={secure && !visible}
          style={styles.input}
        />
        {secure && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? "Hide password" : "Show password"}
            hitSlop={6}
            onPress={() => setVisible((value) => !value)}
            style={styles.passwordButton}
          >
            <Ionicons
              name={visible ? "eye-off-outline" : "eye-outline"}
              size={21}
              color={theme.textSecondary}
            />
          </Pressable>
        )}
      </View>
      {hint && <Text style={styles.fieldHint}>{hint}</Text>}
    </View>
  );
}

export function AuthButton({ label, onPress, busy, disabled }: {
  label: string;
  onPress: () => void;
  busy: boolean;
  disabled?: boolean;
}) {
  const { styles } = useAuthStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy || !!disabled }}
      onPress={onPress}
      disabled={busy || disabled}
      style={({ pressed }) => [
        styles.primaryButton,
        (pressed || busy || disabled) && styles.dimmed,
      ]}
    >
      {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryText}>{label}</Text>}
    </Pressable>
  );
}

export const useAuthStyles = createThemeStyles((theme) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.background, overflow: "hidden" },
  wipeCircle: {
    position: "absolute",
    top: -circleRadius,
    marginLeft: -circleRadius,
    width: circleRadius * 2,
    height: circleRadius * 2,
  },
  fill: { flex: 1 },
  content: { flexGrow: 1, alignItems: "center" },
  hero: { width: "100%", alignItems: "center", paddingTop: 14, paddingBottom: 24 },
  logo: { width: "72%", maxWidth: 248 },
  panel: {
    width: "100%",
    maxWidth: 520,
    flexGrow: 1,
    backgroundColor: theme.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 24,
    boxShadow: "0 -3px 12px rgba(13, 15, 37, 0.14)",
  },
  darkPanel: { boxShadow: "none" },
  signupPanel: { backgroundColor: "transparent", boxShadow: "none", paddingTop: 48 },
  signupHeading: { marginBottom: 22, gap: 5 },
  loginHeading: { alignItems: "center", marginBottom: 24, gap: 4 },
  signupTitle: { color: theme.text, fontSize: 28, fontWeight: "800" },
  loginTitle: { color: theme.accent, fontSize: 26, fontWeight: "800", textAlign: "center" },
  subtitle: { color: theme.text, fontSize: 14, fontWeight: "500" },
  accent: { color: theme.accent, fontWeight: "700" },
  fields: { gap: 14 },
  fieldGroup: { gap: 5 },
  fieldHint: { color: theme.textSecondary, fontSize: 13 },
  field: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: theme.controlBorder,
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  input: { flex: 1, minWidth: 0, minHeight: 52, color: theme.text, fontSize: 16, fontWeight: "500" },
  passwordButton: { minHeight: 44, minWidth: 28, alignItems: "center", justifyContent: "center" },
  primaryButton: {
    minHeight: 56,
    marginTop: 16,
    borderRadius: 16,
    backgroundColor: BrandColors.purple,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
  dimmed: { opacity: 0.65 },
  forgotButton: { alignSelf: "flex-end", minHeight: 44, justifyContent: "center" },
  footer: { alignItems: "center", paddingTop: 16 },
  signupFooter: { marginTop: "auto", paddingTop: 28 },
  footerText: { color: theme.text, fontSize: 14, textAlign: "center" },
  switchButton: { minHeight: 44, paddingHorizontal: 12, alignItems: "center", justifyContent: "center" },
  link: { color: theme.accent, fontSize: 15, fontWeight: "600", textDecorationLine: "underline" },
  problem: { color: theme.danger, fontSize: 15, marginTop: 8 },
  notice: { color: theme.accent, fontSize: 15, marginTop: 8 },
}));
