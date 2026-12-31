// GET /api/stats?year= (SR-F-34..41).
import { json, parseQuery, route } from "@/lib/api/http";
import { statsQuerySchema } from "@/lib/api/schemas";
import { getStats } from "@/lib/services/stats-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route((req) => json(getStats(parseQuery(req, statsQuerySchema).year ?? null)));
