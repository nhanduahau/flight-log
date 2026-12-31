// GET /api/lookup/status (SR-F-48). Never exposes the key.
import { json, route } from "@/lib/api/http";
import { lookupStatus } from "@/lib/lookup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(() => json(lookupStatus()));
