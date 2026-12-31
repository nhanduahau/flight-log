import { Suspense } from "react";
import { isSetup } from "@/lib/services/settings-service";
import { SetupScreen } from "@/components/SetupScreen";
import { StatsView } from "@/components/StatsView";
import { safeIsSetup } from "../setup-guard";

export const dynamic = "force-dynamic";

export default function StatsPage() {
  if (!safeIsSetup(isSetup)) return <SetupScreen />;
  return (
    <Suspense>
      <StatsView />
    </Suspense>
  );
}
