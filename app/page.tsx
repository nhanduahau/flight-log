import { Suspense } from "react";
import { isSetup } from "@/lib/services/settings-service";
import { SetupScreen } from "@/components/SetupScreen";
import { OverviewView } from "@/components/OverviewView";
import { safeIsSetup } from "./setup-guard";

export const dynamic = "force-dynamic";

export default function OverviewPage() {
  if (!safeIsSetup(isSetup)) return <SetupScreen />;
  return (
    <Suspense>
      <OverviewView />
    </Suspense>
  );
}
