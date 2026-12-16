import AppTabs from "@/components/app-tabs";
import { useSession } from "@/hooks/use-session";
import { registerForPushNotifications } from "@/lib/notifications";
import { useEffect, useEffectEvent } from "react";
import { Redirect } from "expo-router";

export default function TabsLayout() {
  const session = useSession();

  // Register once per account, without prompting again when its access token rotates.
  const register = useEffectEvent(() => {
    if (session?.access_token) {
      registerForPushNotifications(session.access_token).catch(console.error);
    }
  });
  useEffect(() => {
    register();
  }, [session?.user?.id]);

  if (session === undefined) return null;
  if (!session) return <Redirect href="/login" />;

  return <AppTabs />;
}
