import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { AuthButton, AuthField, AuthScreen, useAuthStyles } from "@/components/auth-screen";
import { DataCollectionConsent } from "@/components/data-collection-consent";
import { DateOfBirthField } from "@/components/date-of-birth-field";
import {
  isUnconfirmedEmailError,
  rememberPendingEmail,
} from "@/lib/email-verification";
import { getSignupError, getSignupMetadata } from "@/lib/signup";
import { supabase } from "@/lib/supabase";

export function SignIn() {
  const { styles } = useAuthStyles();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agreed, setAgreed] = useState(false);

  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");

  const signingUp = mode === "signup";

  function switchMode(next: "login" | "signup") {
    setMode(next);
    setProblem("");
    setNotice("");
  }

  async function handleLogin() {
    if (busy) return;

    if (!email.trim().includes("@") || password.length === 0) {
      setProblem("Enter your email and password.");
      return;
    }

    setBusy(true);
    setProblem("");

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (isUnconfirmedEmailError(error)) {
        await rememberPendingEmail(email.trim());
        router.push({
          pathname: "/verify-email",
          params: { email: email.trim() },
        });
      } else if (error) setProblem(error.message);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignup() {
    if (busy) return;

    const details = {
      fullName,
      email,
      dateOfBirth,
      password,
      confirmPassword: confirm,
      agreed,
    };
    const validationError = getSignupError(details);
    if (validationError) return setProblem(validationError);

    setBusy(true);
    setProblem("");
    setNotice("");

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: getSignupMetadata(details) },
      });

      if (error) setProblem(error.message);
      else if (!data.session) {
        await rememberPendingEmail(email.trim(), Date.now());
        setPassword("");
        setConfirm("");
        router.push({
          pathname: "/verify-email",
          params: { email: email.trim() },
        });
      } else {
        await supabase.auth.signOut();
        setProblem("Email confirmation must be enabled before signing up.");
      }
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotPassword() {
    if (!email.trim().includes("@")) {
      setProblem("Enter your email first, then tap Forgot Password.");
      return;
    }

    setProblem("");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    if (error) setProblem(error.message);
    else setNotice("Password reset email sent.");
  }

  return (
    <AuthScreen
      signingUp={signingUp}
      busy={busy}
      onSwitch={() => switchMode(signingUp ? "login" : "signup")}
    >
      <View style={styles.fields}>
        {signingUp && (
          <AuthField
            icon="person-outline"
            placeholder="Full Name"
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
            editable={!busy}
          />
        )}
        <AuthField
          icon="mail-outline"
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          editable={!busy}
        />
        {signingUp && (
          <DateOfBirthField value={dateOfBirth} onChange={setDateOfBirth} disabled={busy} />
        )}
        <AuthField
          icon="lock-closed-outline"
          placeholder="Password"
          hint={signingUp ? "Use at least 8 characters." : undefined}
          value={password}
          onChangeText={setPassword}
          secure
          editable={!busy}
        />
        {signingUp && (
          <>
            <AuthField
              icon="lock-closed-outline"
              placeholder="Confirm Password"
              value={confirm}
              onChangeText={setConfirm}
              secure
              editable={!busy}
            />
            <DataCollectionConsent agreed={agreed} onChange={setAgreed} disabled={busy} />
          </>
        )}
      </View>

      {!signingUp && (
        <Pressable
          accessibilityRole="button"
          onPress={handleForgotPassword}
          disabled={busy}
          style={styles.forgotButton}
        >
          <Text style={styles.link}>Forgot Password?</Text>
        </Pressable>
      )}
      {!!problem && <Text accessibilityRole="alert" style={styles.problem}>{problem}</Text>}
      {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
      <AuthButton
        label={signingUp ? "Signup" : "Login"}
        onPress={signingUp ? handleSignup : handleLogin}
        busy={busy}
      />
    </AuthScreen>
  );
}
