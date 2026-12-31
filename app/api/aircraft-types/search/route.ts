// GET /api/aircraft-types/search?q= (SR-F-24). Max 8.
import { json, parseQuery, route } from "@/lib/api/http";
import { searchQuerySchema } from "@/lib/api/schemas";
import { searchAircraftTypes } from "@/lib/services/reference-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route((req) => json({ items: searchAircraftTypes(parseQuery(req, searchQuerySchema).q ?? "") }));
