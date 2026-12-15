import * as Notifications from "expo-notifications";
import { useRootNavigationState, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";

import { reservationNotificationRoute } from "@/lib/reservation-notification";

export function useReservationNotifications(userId: string | undefined) {
  const router = useRouter();
  const navigationReady = !!useRootNavigationState()?.key;
  const handled = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (Platform.OS === "web" || !userId || !navigationReady) return;

    const openReservation = (response: Notifications.NotificationResponse) => {
      const { identifier, content } = response.notification.request;
      if (
        response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER ||
        identifier === handled.current
      ) return;

      const route = reservationNotificationRoute(content.data, userId);
      if (!route) return;

      handled.current = identifier;
      router.push(route);
      if (Notifications.getLastNotificationResponse()?.notification.request.identifier === identifier) {
        Notifications.clearLastNotificationResponse();
      }
    };

    const subscription = Notifications.addNotificationResponseReceivedListener(openReservation);
    const initial = Notifications.getLastNotificationResponse();
    if (initial) openReservation(initial);
    return () => subscription.remove();
  }, [navigationReady, router, userId]);
}
