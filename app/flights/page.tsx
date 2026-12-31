import { Suspense } from "react";
import { isSetup } from "@/lib/services/settings-service";
import { SetupScreen } from "@/components/SetupScreen";
import { FlightsView } from "@/components/FlightsView";
import { safeIsSetup } from "../setup-guard";

export const dynamic = "force-dynamic";

export default function FlightsPage() {
  if (!safeIsSetup(isSetup)) return <SetupScreen />;
  return (
    <Suspense>
      <FlightsView />
    </Suspense>
  );
}
