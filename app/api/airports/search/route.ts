// GET /api/airports/search?q= (SR-F-23, BR-09). Max 8.
import { json, parseQuery, route } from "@/lib/api/http";
import { searchQuerySchema } from "@/lib/api/schemas";
import { searchAirports } from "@/lib/services/reference-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route((req) => json({ items: searchAirports(parseQuery(req, searchQuerySchema).q ?? "") }));
