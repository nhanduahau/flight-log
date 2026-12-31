import { Suspense } from "react";
import { isSetup } from "@/lib/services/settings-service";
import { SetupScreen } from "@/components/SetupScreen";
import { SettingsView } from "@/components/SettingsView";
import { safeIsSetup } from "../setup-guard";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  if (!safeIsSetup(isSetup)) return <SetupScreen />;
  return (
    <Suspense>
      <SettingsView />
    </Suspense>
  );
}
