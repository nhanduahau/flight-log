// GET /api/health (SR-F-05). Works before setup.
import { json, route } from "@/lib/api/http";
import { getHealth } from "@/lib/services/settings-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(() => json(getHealth()), { requireSetup: false });
