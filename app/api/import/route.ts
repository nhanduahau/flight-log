// POST /api/import, multipart field "file" (SR-F-45, SR-F-46).
import { AppError } from "@/lib/errors";
import { json, readBodyBytes, route } from "@/lib/api/http";
import { importFlights } from "@/lib/services/import-export-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = route(async (req) => {
  // Read with the size cap first, even without Content-Length (SR-NF-08), then parse multipart.
  const bytes = await readBodyBytes(req);
  let form: FormData;
  try {
    form = await new Response(bytes as BodyInit, { headers: { "content-type": req.headers.get("content-type") ?? "" } }).formData();
  } catch {
    throw new AppError("E-VALID", { file: "E-REQUIRED" });
  }
  const file = form.get("file");
  if (!file || typeof file === "string") throw new AppError("E-VALID", { file: "E-REQUIRED" });
  const data = Buffer.from(await file.arrayBuffer());
  return json(importFlights(file.name, data));
});
