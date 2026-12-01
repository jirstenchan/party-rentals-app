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
  const router = useRouter();
  const { styles } = useAuthStyles();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const valid = email.includes("@") && password.length >= (creating ? 8 : 6);
  async function submit() {
    if (busy) return;
    const details = {
      fullName,
      email,
      dateOfBirth,
      password,
      confirmPassword,
      agreed,
    };
    if (creating) {
      const validationError = getSignupError(details);
      if (validationError) return setProblem(validationError);
    }
    setBusy(true);
    setProblem("");
    setNotice("");
    try {
      if (creating) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: getSignupMetadata(details) },
        });
        if (error) setProblem(error.message);
        else if (!data.session) {
          await rememberPendingEmail(email.trim(), Date.now());
          setPassword("");
          setConfirmPassword("");
          router.push({
            pathname: "/verify-email",
            params: { email: email.trim() },
          });
        } else {
          await supabase.auth.signOut();
          setProblem("Email confirmation must be enabled before signing up.");
        }
      } else {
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
      }
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen
      signingUp={creating}
      busy={busy}
      onSwitch={() => {
        setCreating(!creating);
        setProblem("");
        setNotice("");
      }}
    >
      <View style={styles.fields}>
        {creating && (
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
        {creating && (
          <DateOfBirthField value={dateOfBirth} onChange={setDateOfBirth} disabled={busy} />
        )}
        <AuthField
          icon="lock-closed-outline"
          placeholder="Password"
          hint={creating ? "Use at least 8 characters." : undefined}
          value={password}
          onChangeText={setPassword}
          secure
          editable={!busy}
        />
        {creating && (
          <>
            <AuthField
              icon="lock-closed-outline"
              placeholder="Confirm Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secure
              editable={!busy}
            />
            <DataCollectionConsent agreed={agreed} onChange={setAgreed} disabled={busy} />
          </>
        )}
      </View>

      {!!problem && <Text accessibilityRole="alert" style={styles.problem}>{problem}</Text>}
      {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
      <AuthButton
        label={creating ? "Signup" : "Login"}
        onPress={submit}
        busy={busy}
        disabled={!valid}
      />
      {!creating && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() =>
            router.push({
              pathname: "/verify-email",
              params: { email: email.trim() },
            })
          }
          style={styles.switchButton}
        >
          <Text style={styles.link}>Enter verification code</Text>
        </Pressable>
      )}
    </AuthScreen>
  );
}
