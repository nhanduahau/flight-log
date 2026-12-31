// GET /api/flights (SR-F-25..28), POST /api/flights?allowDuplicate=true (SR-F-15..20).
import { json, parseQuery, readJson, route } from "@/lib/api/http";
import { listQuerySchema } from "@/lib/rules/schemas";
import { createFlight, listFlights } from "@/lib/services/flight-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route((req) => json(listFlights(parseQuery(req, listQuerySchema))));

export const POST = route(async (req) => {
  const allowDuplicate = new URL(req.url).searchParams.get("allowDuplicate") === "true";
  const body = await readJson(req);
  return json(createFlight(body, { allowDuplicate }), 201);
});
