// GET /api/export?format=json|csv (SR-F-43, SR-F-44). File download.
import { parseQuery, route } from "@/lib/api/http";
import { exportQuerySchema } from "@/lib/api/schemas";
import { exportFlights } from "@/lib/services/import-export-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route((req) => {
  const f = exportFlights(parseQuery(req, exportQuerySchema).format ?? "json");
  return new Response(f.body, {
    status: 200,
    headers: {
      "Content-Type": f.contentType,
      "Content-Disposition": `attachment; filename="${f.filename}"`,
      "Cache-Control": "no-store",
    },
  });
});
