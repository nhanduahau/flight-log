// GET /api/lookup?flightNumber=&date= (SR-F-06..13). Always 200 except E-FN and E-VALID.
import { AppError } from "@/lib/errors";
import { json, route } from "@/lib/api/http";
import { lookupFlight } from "@/lib/lookup";
import { lookupQuerySchema } from "@/lib/rules/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const sp = new URL(req.url).searchParams;
  const raw = { flightNumber: sp.get("flightNumber") ?? "", date: sp.get("date") ?? "" };
  const q = lookupQuerySchema.safeParse(raw);
  if (!q.success) {
    const bad = new Set(q.error.issues.map((i) => String(i.path[0])));
    if (bad.has("flightNumber")) throw new AppError("E-FN", { flight_number: "E-FN" });
    throw new AppError("E-VALID", { date: "E-DATE" });
  }
  const out = await lookupFlight(q.data.flightNumber, q.data.date);
  if (!out.ok) throw new AppError(out.code, out.fields);
  return json(out.response);
});
