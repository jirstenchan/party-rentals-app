import type { ImperativeRouter } from "expo-router";

type BookingIds = { reservationId: string; reservationItemId: string };

export function finishPayment(
  router: Pick<ImperativeRouter, "canDismiss" | "dismissAll" | "replace" | "push">,
  { reservationId, reservationItemId }: BookingIds,
  destination: "receipt" | "details",
) {
  // Remove selection, review and any stale payment screens before showing the
  // result. A direct link may have started at checkout without a tabs screen.
  if (router.canDismiss()) router.dismissAll();
  router.replace("/reservations");
  router.push(destination === "receipt"
    ? { pathname: "/payment-proof", params: { reservationId, reservationItemId } }
    : { pathname: "/booking/[id]", params: { id: reservationItemId, reservationId } });
}
