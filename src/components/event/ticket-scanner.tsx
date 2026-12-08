import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Linking, Modal, Platform, StyleSheet, View } from "react-native";

import { AccountButton, AccountSettingsPage } from "@/components/settings/account-controls";
import { ThemedText } from "@/components/themed-text";
import { Radius, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { checkInTicket, type TicketScanResult } from "@/lib/reservation-api";

type ScannerState =
  | { kind: "scan" | "verifying" | "camera_error" }
  | { kind: "retry"; code: string }
  | { kind: "result"; result: TicketScanResult };

const scanTime = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Manila",
});

export function TicketScanner({
  eventId,
  eventName,
  onClose,
}: {
  eventId: string;
  eventName: string;
  onClose: () => void;
}) {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [state, setState] = useState<ScannerState>({ kind: "scan" });
  const request = useRef<AbortController | "finished" | null>(null);
  const theme = useTheme();

  useEffect(() => () => {
    if (request.current instanceof AbortController) request.current.abort();
    request.current = null;
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (appState) => {
      if (appState === "active") void getPermission().catch(() => undefined);
    });
    return () => subscription.remove();
  }, [getPermission]);

  async function verify(code: string, retry = false) {
    if (request.current !== (retry ? "finished" : null)) return;
    const controller = new AbortController();
    request.current = controller;
    setState({ kind: "verifying" });
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
      const result = await checkInTicket(eventId, code, controller.signal);
      if (request.current === controller) setState({ kind: "result", result });
    } catch {
      if (request.current === controller) setState({ kind: "retry", code });
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) request.current = "finished";
    }
  }

  function scanAgain() {
    request.current = null;
    setState({ kind: "scan" });
  }

  function requestCamera() {
    void requestPermission().catch(() => setState({ kind: "camera_error" }));
  }

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <AccountSettingsPage title="Scan Ticket QR" onBack={onClose}>
        <View style={styles.content}>
          <ThemedText type="subtitle" style={styles.centered}>{eventName}</ThemedText>
          {state.kind === "result" ? (
            <>
              <ScanResult result={state.result} />
              <AccountButton label="Scan another ticket" onPress={scanAgain} />
            </>
          ) : state.kind === "retry" ? (
            <>
              <ThemedText accessibilityRole="alert" style={styles.centered}>
                Could not verify the ticket. Try again.
              </ThemedText>
              <AccountButton label="Try again" onPress={() => void verify(state.code, true)} />
              <AccountButton label="Scan another ticket" onPress={scanAgain} secondary />
            </>
          ) : state.kind === "verifying" ? (
            <>
              <ActivityIndicator color={theme.accent} />
              <ThemedText accessibilityLiveRegion="polite">Verifying ticket…</ThemedText>
            </>
          ) : state.kind === "camera_error" ? (
            <>
              <ThemedText accessibilityRole="alert" style={styles.centered}>
                Could not open the camera.
              </ThemedText>
              <AccountButton label="Try again" onPress={scanAgain} />
            </>
          ) : !permission ? (
            <ActivityIndicator accessibilityLabel="Checking camera access" color={theme.accent} />
          ) : !permission.granted ? (
            <>
              <ThemedText style={styles.centered}>
                Allow camera access to scan tickets.
              </ThemedText>
              {permission.canAskAgain ? (
                <AccountButton label="Allow camera access" onPress={requestCamera} />
              ) : Platform.OS === "web" ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
                  Enable the camera in your browser’s site settings, then reopen the scanner.
                </ThemedText>
              ) : (
                <AccountButton label="Open settings" onPress={() => {
                  void Linking.openSettings().catch(() => setState({ kind: "camera_error" }));
                }} />
              )}
            </>
          ) : (
            <>
              <View style={styles.preview}>
                <CameraView
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                  onBarcodeScanned={({ data }) => void verify(data)}
                  onMountError={() => {
                    if (!request.current) setState({ kind: "camera_error" });
                  }}
                />
              </View>
              <ThemedText themeColor="textSecondary" style={styles.centered}>
                Point the camera at the attendee’s ticket QR code.
              </ThemedText>
            </>
          )}
        </View>
      </AccountSettingsPage>
    </Modal>
  );
}

function ScanResult({ result }: { result: TicketScanResult }) {
  const theme = useTheme();
  if (result.status === "invalid_ticket") {
    return <ThemedText type="subtitle" themeColor="danger" accessibilityRole="alert">Invalid ticket QR</ThemedText>;
  }

  const checkedIn = result.status === "checked_in";
  const title = checkedIn
    ? "Attendee checked in"
    : result.scannedAt
      ? `Already scanned at ${scanTime.format(new Date(result.scannedAt))}`
      : "Attendee already marked arrived";

  return (
    <View style={styles.result} accessibilityLiveRegion="polite">
      <Ionicons
        name={checkedIn ? "checkmark-circle-outline" : "time-outline"}
        size={40}
        color={checkedIn ? theme.success : theme.warning}
      />
      <ThemedText type="subtitle" style={styles.centered}>{title}</ThemedText>
      <ThemedText type="smallBold" style={styles.centered}>{result.attendeeName}</ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.centered}>{result.ticketName}</ThemedText>
      {result.status === "already_used" && (
        <ThemedText themeColor="textSecondary" style={styles.centered}>
          {`For ${result.eventName}`}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: "center", gap: Spacing.three },
  centered: { textAlign: "center" },
  preview: {
    width: "100%",
    maxWidth: 420,
    aspectRatio: 1,
    position: "relative",
    overflow: "hidden",
    borderRadius: Radius.large,
    backgroundColor: "black",
  },
  result: { alignItems: "center", gap: Spacing.one },
});
