import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, StyleSheet, View } from "react-native";

import { CreateEventForm } from "@/components/event/create-event-form";
import { HostVerificationModal } from "@/components/event/create-event-confirmation-modal";
import { PartyLinkHeader } from "@/components/party-link-header";
import { AccountButton } from "@/components/settings/account-controls";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Spacing } from "@/constants/theme";
import { fetchAccountProfile } from "@/lib/account-api";

type CreateAccess = "checking" | "allowed" | "blocked" | "unavailable";

export default function CreateEventScreen() {
  const router = useRouter();
  const [access, setAccess] = useState<CreateAccess>("checking");
  const profileRequest = useRef<ReturnType<typeof fetchAccountProfile> | null>(null);

  const checkAccess = useCallback(() => {
    const request = fetchAccountProfile();
    profileRequest.current = request;
    void request.then(
      (profile) => {
        if (profileRequest.current === request) {
          setAccess(profile.tier === "verified_host" ? "allowed" : "blocked");
        }
      },
      () => {
        if (profileRequest.current === request) setAccess("unavailable");
      },
    );
  }, []);

  useFocusEffect(useCallback(() => {
    checkAccess();
    return () => { profileRequest.current = null; };
  }, [checkAccess]));

  const leave = () => router.canGoBack() ? router.back() : router.replace("/home");

  return (
    <ThemedView style={styles.fill}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        {access === "allowed" ? (
          <CreateEventForm onGoHome={() => router.dismissTo("/home")} onExit={leave} />
        ) : (
          <>
            <PartyLinkHeader
              title="PartyLink create event"
              leftAction={{ icon: "chevron-back", label: "Go back", onPress: leave }}
            />
            <View style={styles.accessStatus}>
              {access === "checking" && <ActivityIndicator accessibilityLabel="Checking host verification" />}
              {access === "unavailable" && (
                <>
                  <ThemedText>Could not check your host verification.</ThemedText>
                  <AccountButton label="Try again" onPress={() => {
                    setAccess("checking");
                    checkAccess();
                  }} />
                </>
              )}
            </View>
            <HostVerificationModal visible={access === "blocked"} onClose={leave} />
          </>
        )}
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  accessStatus: { flex: 1, justifyContent: "center", padding: Spacing.four, gap: Spacing.three },
});
