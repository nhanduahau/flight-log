// GET, PUT /api/settings (SR-F-47).
import { json, parseJsonBody, route } from "@/lib/api/http";
import { settingsSchema } from "@/lib/rules/schemas";
import { getSettings, updateSettings } from "@/lib/services/settings-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(() => json(getSettings()));

export const PUT = route(async (req) => {
  const { unit } = await parseJsonBody(req, settingsSchema);
  return json(updateSettings(unit));
});
