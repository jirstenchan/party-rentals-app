import { decode } from "base64-arraybuffer";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, usePreventRemove, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";

import { ImageZoomPreview } from "@/components/image-zoom-preview";
import {
  BookingButton,
  BookingRow,
  BookingScreen,
  formatBookingPrice,
  useBookingStyles,
} from "@/components/reservations/booking-layout";
import { ThemedText } from "@/components/themed-text";
import { Radius } from "@/constants/theme";
import { uploadProofImage, type PickedImage } from "@/data/image";
import { useFocusedInputScroll } from "@/hooks/use-focused-input-scroll";
import { formatTableHoldTime, tableHoldSeconds, useTableHoldClock } from "@/hooks/use-table-hold-clock";
import { fetchEvent, submitPayment, type EventDetailDto } from "@/lib/events-api";
import { finishPayment } from "@/lib/payment-navigation";
import {
  cancelTableReservation,
  cancelTicketHold,
  fetchMyBooking,
  fetchMyTableReservations,
  hasSubmittedBookingPayment,
  type ReservationRowDto,
} from "@/lib/reservation-api";

const RECEIPT_LIMIT = 5 * 1024 * 1024;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];

type Payment = {
  event: EventDetailDto;
  booking: ReservationRowDto;
  expiresAt?: string | null;
};

export default function PaymentScreen() {
  const { reservationId, reservationItemId } = useLocalSearchParams<{
    reservationId?: string;
    reservationItemId?: string;
  }>();

  return (
    <PaymentCheckout
      key={reservationItemId}
      reservationId={reservationId}
      reservationItemId={reservationItemId}
    />
  );
}

function PaymentCheckout({
  reservationItemId,
  reservationId,
}: {
  reservationItemId?: string;
  reservationId?: string;
}) {
  const { scheme, theme, styles } = useBookingStyles();
  const { scrollProps } = useFocusedInputScroll();
  const router = useRouter();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [proof, setProof] = useState<PickedImage | null>(null);
  const [reference, setReference] = useState("");
  const [working, setWorking] = useState<"submit" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [holdFinished, setHoldFinished] = useState(false);
  const picking = useRef(false);
  const inFlight = useRef(false);
  const uploadedUrl = useRef<string | null>(null);
  const deadline = payment?.expiresAt;
  const secondsLeft = tableHoldSeconds(deadline, useTableHoldClock(!!deadline));
  const expired = secondsLeft === 0;
  const table = payment?.booking.itemType === "table";
  const hasTicketHold = !!payment && !table && !expired && !holdFinished;

  const allowLeaving = usePreventRemove(
    hasTicketHold || (working === "submit" && !holdFinished),
    ({ repeat }) => {
      if (hasTicketHold && !inFlight.current) void abandonTicketHold(repeat);
    },
  );

  useEffect(() => {
    const request = new AbortController();
    async function load() {
      try {
        if (!reservationItemId) throw new Error("Reservation not found.");
        const booking = await fetchMyBooking(reservationItemId, reservationId, request.signal);
        const [event, tables, submitted] = await Promise.all([
          fetchEvent(booking.eventId, request.signal),
          booking.itemType === "table"
            ? fetchMyTableReservations(request.signal, reservationItemId)
            : Promise.resolve([]),
          booking.reservationStatus === "Pending" && booking.unitPrice > 0
            ? hasSubmittedBookingPayment(booking, request.signal)
            : Promise.resolve(false),
        ]);
        if (request.signal.aborted) return;
        if (booking.reservationStatus === "Expired") {
          throw new Error("This reservation hold has expired.");
        }
        if (booking.reservationStatus !== "Pending" || booking.unitPrice <= 0 || submitted || tables[0]?.paymentSubmitted) {
          finishPayment(router, booking, "details");
          return;
        }
        if (booking.itemType === "table" && !tables[0]) throw new Error("Table reservation not found.");
        setPayment({ event, booking, expiresAt: tables[0]?.expiresAt ?? booking.expiresAt });
      } catch (e) {
        if (!request.signal.aborted) {
          setLoadError(e instanceof Error ? e.message : "Couldn't load this payment.");
        }
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => request.abort();
  }, [reservationItemId, reservationId, router]);

  async function chooseReceipt() {
    if (picking.current || inFlight.current || expired) return;
    picking.current = true;
    setError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: false,
        allowsEditing: false,
        quality: 1,
        base64: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset?.base64) throw new Error("This image could not be read. Choose another receipt.");
      if ((asset.fileSize ?? 0) > RECEIPT_LIMIT) throw new Error("Choose a receipt up to 5 MB.");
      const bytes = new Uint8Array(decode(asset.base64));
      if (bytes.byteLength > RECEIPT_LIMIT) throw new Error("Choose a receipt up to 5 MB.");
      const mimeType = PNG_SIGNATURE.every((byte, index) => bytes[index] === byte) ? "image/png" :
        JPEG_SIGNATURE.every((byte, index) => bytes[index] === byte) ? "image/jpeg" : null;
      if (!mimeType) throw new Error("Choose a PNG or JPG receipt.");
      uploadedUrl.current = null;
      setProof({
        uri: asset.uri,
        base64: asset.base64,
        mimeType,
        fileName: asset.fileName,
        width: asset.width,
        height: asset.height,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't choose a receipt.");
    } finally {
      picking.current = false;
    }
  }

  const canSend = !!payment && !!proof && !!reference.trim() && !working && !expired;

  async function sendProof() {
    if (!canSend || !payment || !proof || inFlight.current || picking.current ||
      tableHoldSeconds(deadline, Date.now()) === 0) return;

    inFlight.current = true;
    setWorking("submit");
    setError(null);
    try {
      const { booking } = payment;
      const alreadySubmitted = uploadedUrl.current && await hasSubmittedBookingPayment(booking);
      if (!alreadySubmitted) {
        const url = uploadedUrl.current ?? (await uploadProofImage(proof)).publicUrl;
        uploadedUrl.current = url;
        try {
          await submitPayment(booking.reservationItemId, reference.trim(), url);
        } catch (e) {
          // The host may have received the proof even if the response was lost.
          if (!(await hasSubmittedBookingPayment(booking).catch(() => false))) throw e;
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't submit your receipt.");
      inFlight.current = false;
      setWorking(null);
      return;
    }

    // Keep submission locked until checkout unmounts, including during the transition.
    setHoldFinished(true);
    allowLeaving();
    finishPayment(router, payment.booking, "receipt");
  }

  async function abandonTicketHold(leave: () => void) {
    if (inFlight.current || !reservationItemId) return;
    inFlight.current = true;
    setWorking("cancel");
    setError(null);
    try {
      await cancelTicketHold(reservationItemId);
      setHoldFinished(true);
      leave();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't cancel your ticket hold.");
    } finally {
      inFlight.current = false;
      setWorking(null);
    }
  }

  function leaveTicketCheckout() {
    void abandonTicketHold(() => {
      allowLeaving();
      if (router.canGoBack()) router.back();
      else router.replace("/reservations");
    });
  }

  async function cancelHold() {
    if (inFlight.current || !reservationItemId) return;
    inFlight.current = true;
    setWorking("cancel");
    setError(null);
    try {
      await cancelTableReservation(reservationItemId);
      router.replace("/my-tables");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't cancel this reservation.");
    } finally {
      inFlight.current = false;
      setWorking(null);
    }
  }

  const ready = payment && (!expired || working === "submit");
  const proofRatio = proof?.width && proof.height ? proof.width / proof.height : 1;
  const host = payment?.event.host?.name || payment?.event.hostName || "Event host";
  return (
    <BookingScreen
      step="03 / 03 · PAYMENT"
      title="Pay the host"
      description="Send the exact amount using GCash, then attach your transfer receipt."
      back={working !== "submit"}
      keyboard
      scrollProps={scrollProps}
      footer={ready ? (
        <>
          {error && <ThemedText accessibilityRole="alert" style={styles.alert}>{error}</ThemedText>}
          {proof && <ThemedText style={styles.caption}>The host will review your receipt.</ThemedText>}
          <BookingButton label="Submit payment proof" onPress={() => void sendProof()} busy={working === "submit"} disabled={!canSend} />
          <BookingButton
            label={table ? "Cancel reservation" : "Cancel ticket checkout"}
            onPress={table ? () => void cancelHold() : leaveTicketCheckout}
            secondary
            busy={working === "cancel"}
            disabled={working === "submit"}
          />
        </>
      ) : undefined}
    >
      {loading ? <ActivityIndicator accessibilityLabel="Loading payment" color={theme.accent} /> :
        ready && payment ? (
          <>
            <View style={styles.panel}>
              <ThemedText accessibilityRole="header" style={styles.sectionTitle}>GCash transfer</ThemedText>
              <BookingRow label="Event host" value={host} />
              {payment.event.paymentQrUrl ? (
                <PaymentQrCode key={payment.event.paymentQrUrl} uri={payment.event.paymentQrUrl} />
              ) : <ThemedText style={styles.caption}>The host has not uploaded a payment QR code.</ThemedText>}
              <BookingRow label="Amount to send" value={formatBookingPrice(payment.booking.unitPrice)} total />
              {secondsLeft != null && (
                <ThemedText style={styles.caption}>
                  {table ? "Table" : "Ticket"} hold expires in {formatTableHoldTime(secondsLeft)}
                </ThemedText>
              )}
            </View>

            <View style={styles.stack}>
              <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Payment receipt</ThemedText>
              <ThemedText style={styles.caption}>PNG or JPG · Up to 5 MB</ThemedText>
              {proof ? (
                <>
                  <View style={styles.panel}>
                    <ThemedText style={styles.itemTitle}>{proof.fileName ?? "Payment receipt"}</ThemedText>
                    <Image
                      source={proof.uri}
                      contentFit="contain"
                      accessibilityLabel="Attached payment receipt"
                      style={[local.receipt, { aspectRatio: proofRatio }]}
                    />
                  </View>
                  <View style={local.replace}>
                    <BookingButton label="Replace receipt" onPress={() => void chooseReceipt()} secondary disabled={!!working} />
                  </View>
                </>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Attach your GCash receipt"
                  onPress={() => void chooseReceipt()}
                  style={({ pressed }) => [styles.panel, local.attach, pressed && styles.pressed]}
                >
                  <ThemedText style={styles.itemTitle}>Attach your GCash receipt</ThemedText>
                  <ThemedText style={styles.link}>Choose a payment screenshot</ThemedText>
                </Pressable>
              )}
              <ThemedText style={styles.itemTitle}>Payment reference number</ThemedText>
              <TextInput
                accessibilityLabel="Payment reference number"
                value={reference}
                onChangeText={setReference}
                editable={!working}
                placeholder="Enter your transaction reference"
                placeholderTextColor={theme.textSecondary}
                keyboardAppearance={scheme}
                maxLength={100}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
            </View>
          </>
        ) : (
          <ThemedText accessibilityRole="alert" style={styles.alert}>
            {expired ? "The time to submit payment proof has ended." : loadError ?? "Reservation not found."}
          </ThemedText>
        )}
    </BookingScreen>
  );
}

function PaymentQrCode({ uri }: { uri: string }) {
  const { styles } = useBookingStyles();
  const [ratio, setRatio] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  if (failed) return <ThemedText style={styles.caption}>The payment QR code could not be loaded.</ThemedText>;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Enlarge payment QR code"
        disabled={ratio === null}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [local.qrButton, pressed && styles.pressed]}
      >
        <Image
          source={uri}
          style={local.qr}
          contentFit="contain"
          onLoad={({ source: { width, height } }) => {
            if (width > 0 && height > 0) setRatio(width / height);
          }}
          onError={() => setFailed(true)}
        />
        <ThemedText style={styles.link}>Tap to enlarge</ThemedText>
      </Pressable>
      {open && ratio !== null && (
        <ImageZoomPreview
          uri={uri}
          aspectRatio={ratio}
          dialogLabel="Payment QR preview"
          imageLabel="Host's payment QR code"
          closeLabel="Close payment QR preview"
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

const local = StyleSheet.create({
  qrButton: { alignSelf: "center", alignItems: "center", gap: 5 },
  qr: { width: 166, height: 166, alignSelf: "center", backgroundColor: "#fff", borderRadius: Radius.small },
  receipt: { width: "100%", maxHeight: 260, minHeight: 65, borderRadius: Radius.small },
  attach: { minHeight: 95, gap: 6, justifyContent: "center" },
  replace: { alignSelf: "flex-start" },
});
