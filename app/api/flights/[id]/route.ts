// GET, PUT, DELETE /api/flights/:id (SR-F-21, SR-F-22).
import { json, readJson, route } from "@/lib/api/http";
import { deleteFlight, getFlight, updateFlight } from "@/lib/services/flight-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { id: string };

export const GET = route<Params>(async (_req, { params }) => json(getFlight((await params).id)));

export const PUT = route<Params>(async (req, { params }) => {
  const { id } = await params;
  const body = await readJson(req);
  return json(updateFlight(id, body));
});

export const DELETE = route<Params>(async (_req, { params }) => {
  deleteFlight((await params).id);
  return new Response(null, { status: 204 });
});
