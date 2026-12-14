import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import {
  AccountButton,
  AccountCard,
  AccountField,
  AccountMessage,
  AccountSettingsPage,
} from "@/components/settings/account-controls";
import {
  ReservationPeriodTabs,
  type ReservationPeriod,
} from "@/components/settings/reservation-period-tabs";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useReservationPeriods } from "@/hooks/use-reservation-periods";
import {
  formatTableHoldTime,
  tableHoldSeconds,
  useTableHoldClock,
} from "@/hooks/use-table-hold-clock";
import {
  cancelTableReservation,
  fetchMyTableReservations,
  saveTableGuestNames,
  type MyTableReservation,
} from "@/lib/reservation-api";

const eventDate = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium" });
const price = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});
const reservationStatus = {
  Pending: "Awaiting host approval",
  Confirmed: "Confirmed",
  Denied: "Reservation declined",
  Cancelled: "Reservation cancelled",
  Expired: "Table hold expired",
};

type GuestDraft = { id: number; name: string };
type GuestListDraft = { expectedNames: string[]; guests: GuestDraft[] };

function GuestList({
  booking,
  onSaved,
}: {
  booking: MyTableReservation;
  onSaved?: (names: string[]) => void;
}) {
  const [draft, setDraft] = useState<GuestListDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    text: string;
    error?: boolean;
  } | null>(null);
  const saveInProgress = useRef(false);
  const nextGuestId = useRef(0);
  const capacity = booking.capacity ?? Infinity;
  const names = draft?.guests.map(({ name }) => name.trim()) ?? [];
  const hasChanges =
    draft !== null &&
    (names.length !== draft.expectedNames.length ||
      names.some((name, index) => name !== draft.expectedNames[index]));

  function startEditing() {
    const expectedNames = booking.guestNames;
    const guests = (expectedNames.length ? expectedNames : [""]).map(
      (name, id) => ({ id, name }),
    );
    nextGuestId.current = guests.length;
    setDraft({ expectedNames, guests });
    setMessage(null);
  }

  function changeGuests(update: (guests: GuestDraft[]) => GuestDraft[]) {
    setDraft(
      (current) => current && { ...current, guests: update(current.guests) },
    );
    setMessage(null);
  }

  function cancelEditing() {
    if (saveInProgress.current) return;
    setDraft(null);
    setMessage(null);
  }

  async function save() {
    if (!onSaved || !draft || !hasChanges || saveInProgress.current) return;
    if (names.some((name) => !name || name.length > 120)) {
      setMessage({
        error: true,
        text: "Enter 1 to 120 characters for each guest, or remove the empty field.",
      });
      return;
    }
    if (names.length > capacity) {
      setMessage({
        error: true,
        text: "Remove a guest to fit the table capacity.",
      });
      return;
    }

    saveInProgress.current = true;
    setSaving(true);
    setMessage(null);
    try {
      const savedNames = await saveTableGuestNames(
        booking.reservationItemId,
        names,
        draft.expectedNames,
      );
      onSaved(savedNames);
      setDraft(null);
      setMessage({ text: "Guest names saved." });
    } catch (err) {
      setMessage({
        error: true,
        text: err instanceof Error ? err.message : "Couldn't save guest names.",
      });
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  }

  return (
    <View style={styles.guestList}>
      <ThemedText type="smallBold">Guest names</ThemedText>
      {onSaved && draft ? (
        <>
          {draft.guests.map((guest, index) => (
            <View key={guest.id} style={styles.guestRow}>
              <View style={styles.guestField}>
                <AccountField
                  label={`Guest ${index + 1}`}
                  value={guest.name}
                  editable={!saving}
                  onChangeText={(name) =>
                    changeGuests((guests) =>
                      guests.map((entry) =>
                        entry.id === guest.id ? { ...entry, name } : entry,
                      ),
                    )
                  }
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove guest ${index + 1}`}
                accessibilityState={{ disabled: saving }}
                disabled={saving}
                onPress={() =>
                  changeGuests((guests) =>
                    guests.filter(({ id }) => id !== guest.id),
                  )
                }
                style={({ pressed }) => [
                  styles.removeGuest,
                  (pressed || saving) && styles.dimmed,
                ]}
              >
                <ThemedText type="smallBold" themeColor="danger">
                  Remove
                </ThemedText>
              </Pressable>
            </View>
          ))}
          {draft.guests.length < capacity && (
            <AccountButton
              label={draft.guests.length ? "Add another guest" : "Add guest"}
              onPress={() => {
                const id = nextGuestId.current++;
                changeGuests((guests) => [...guests, { id, name: "" }]);
              }}
              disabled={saving || names.some((name) => !name)}
              secondary
            />
          )}
          <AccountButton
            label="Save guest names"
            onPress={save}
            busy={saving}
            disabled={!hasChanges}
          />
          <AccountButton
            label="Cancel"
            onPress={cancelEditing}
            disabled={saving}
            secondary
          />
        </>
      ) : (
        <>
          {booking.guestNames.map((name, index) => (
            <ThemedText key={index} type="small">
              {index + 1}. {name}
            </ThemedText>
          ))}
          {onSaved && (
            <AccountButton
              label={
                booking.guestNames.length
                  ? "Edit guest list"
                  : "Add guest names"
              }
              onPress={startEditing}
              secondary
            />
          )}
        </>
      )}
      {message && (
        <AccountMessage error={message.error}>{message.text}</AccountMessage>
      )}
    </View>
  );
}

export default function MyTablesScreen() {
  const router = useRouter();
  const { reservationItemId } = useLocalSearchParams<{ reservationItemId?: string }>();
  const [period, setPeriod] = useState<ReservationPeriod>("Upcoming");
  const [bookings, setBookings] = useState<MyTableReservation[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const reservations = useMemo(
    () =>
      bookings?.filter(
        (booking) => booking.reservationStatus !== "Cancelled",
      ) ?? null,
    [bookings],
  );
  const { upcoming, history } = useReservationPeriods(reservations);
  const isUpcoming = reservationItemId ? upcoming.length > 0 : period === "Upcoming";
  const visibleBookings = isUpcoming ? upcoming : history;
  const now = useTableHoldClock(
    visibleBookings.some((booking) => !!booking.expiresAt),
  );

  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    try {
      const rows = await fetchMyTableReservations(controller.signal, reservationItemId);
      if (!controller.signal.aborted) setBookings(rows);
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(
          err instanceof Error
            ? err.message
            : "Couldn't load table reservations.",
        );
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [reservationItemId]);

  useFocusEffect(
    useCallback(() => {
      void load();
      return () => request.current?.abort();
    }, [load]),
  );

  async function cancel(reservationItemId: string) {
    if (cancelling) return;
    setCancelling(reservationItemId);
    setError("");
    try {
      await cancelTableReservation(reservationItemId);
      setBookings(
        (current) =>
          current?.map((booking) =>
            booking.reservationItemId === reservationItemId
              ? { ...booking, reservationStatus: "Cancelled", expiresAt: null }
              : booking,
          ) ?? null,
      );
    } catch (err) {
      await load();
      setError(
        err instanceof Error
          ? err.message
          : "Couldn't cancel this reservation.",
      );
    } finally {
      setCancelling(null);
    }
  }

  function updateGuestNames(reservationItemId: string, guestNames: string[]) {
    // A refresh started before the save can still return the old guest names.
    request.current?.abort();
    setLoading(false);
    setBookings(
      (current) =>
        current?.map((booking) =>
          booking.reservationItemId === reservationItemId
            ? { ...booking, guestNames }
            : booking,
        ) ?? null,
    );
  }

  return (
    <AccountSettingsPage title={reservationItemId ? "TABLE RESERVATION" : "MY TABLES"}>
      {!reservationItemId && <ReservationPeriodTabs period={period} onChange={setPeriod} />}
      {bookings === null && loading ? (
        <ActivityIndicator />
      ) : (
        <>
          <AccountButton
            label="Refresh reservations"
            onPress={load}
            busy={loading}
            disabled={cancelling !== null}
            secondary
          />
          {error && <AccountMessage error>{error}</AccountMessage>}
          {!error && bookings !== null && visibleBookings.length === 0 && (
            <AccountMessage>
              {reservationItemId
                ? "This reservation is no longer available."
                : isUpcoming
                ? "No upcoming table reservations."
                : "No table reservation history yet."}
            </AccountMessage>
          )}
          {visibleBookings.map((booking) => {
            const secondsLeft = tableHoldSeconds(booking.expiresAt, now);
            const state =
              secondsLeft === 0 ? "Expired" : booking.reservationStatus;
            const pending = state === "Pending";
            const canCancel = pending && !booking.paymentSubmitted;
            const needsPayment = canCancel && booking.unitPrice > 0;
            const status = needsPayment
              ? "Awaiting payment proof"
              : pending && booking.unitPrice > 0
                ? "Payment awaiting host approval"
                : reservationStatus[state];

            return (
              <AccountCard key={booking.reservationItemId}>
                <ThemedText type="subtitle">{booking.tableLabel}</ThemedText>
                <ThemedText type="small">
                  {booking.eventName} ·{" "}
                  {eventDate.format(new Date(booking.eventStartTime))}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {booking.unitPrice === 0
                    ? "Free"
                    : price.format(booking.unitPrice)}
                </ThemedText>
                <ThemedText type="smallBold">{status}</ThemedText>
                {isUpcoming && needsPayment && secondsLeft !== null && (
                  <ThemedText type="small">
                    Time left to submit proof {formatTableHoldTime(secondsLeft)}
                  </ThemedText>
                )}
                {isUpcoming && needsPayment && (
                  <AccountButton
                    label="Submit payment proof"
                    disabled={loading || cancelling !== null}
                    onPress={() =>
                      router.push({
                        pathname: "/payment",
                        params: {
                          itemType: "table",
                          reservationItemId: booking.reservationItemId,
                        },
                      })
                    }
                  />
                )}
                {isUpcoming && canCancel && (
                  <AccountButton
                    label="Cancel reservation"
                    onPress={() => cancel(booking.reservationItemId)}
                    busy={cancelling === booking.reservationItemId}
                    disabled={loading || cancelling !== null}
                    secondary
                  />
                )}
                {booking.reservationStatus === "Confirmed" &&
                  (isUpcoming || booking.guestNames.length > 0) && (
                    <GuestList
                      booking={booking}
                      onSaved={
                        isUpcoming
                          ? (names) =>
                              updateGuestNames(booking.reservationItemId, names)
                          : undefined
                      }
                    />
                  )}
              </AccountCard>
            );
          })}
        </>
      )}
    </AccountSettingsPage>
  );
}

const styles = StyleSheet.create({
  guestList: { gap: Spacing.two, marginTop: Spacing.two },
  guestRow: { flexDirection: "row", alignItems: "flex-end", gap: Spacing.two },
  guestField: { flex: 1 },
  removeGuest: {
    minHeight: 50,
    justifyContent: "center",
    paddingHorizontal: Spacing.two,
  },
  dimmed: { opacity: 0.55 },
});
