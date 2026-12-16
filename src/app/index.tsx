import { Redirect } from "expo-router";
import { useSession } from "@/hooks/use-session";
import { useOnboarding } from "@/lib/onboarding";

export default function Index() {
  const session = useSession();
  const { seen } = useOnboarding();

  if (session === undefined || seen === undefined) return null;
  if (!seen) return <Redirect href="/onboarding" />;
  if (session) return <Redirect href="/home" />;
  return <Redirect href="/login" />;
}
