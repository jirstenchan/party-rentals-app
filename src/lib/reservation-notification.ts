const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function reservationNotificationRoute(data: Record<string, unknown> | null | undefined, userId: string) {
  if (!data) return null;
  const { kind, recipientId, reservationId, reservationItemId } = data;
  if (
    kind !== "reservation-decision" ||
    recipientId !== userId ||
    typeof reservationId !== "string" ||
    !uuid.test(reservationId) ||
    typeof reservationItemId !== "string" ||
    !uuid.test(reservationItemId)
  ) return null;

  return {
    pathname: "/booking/[id]" as const,
    params: { id: reservationItemId, reservationId },
  };
}
