// Query schemas for routes that are not in lib/rules/schemas.ts (SR-NF-08).
import { z } from "zod";

export const searchQuerySchema = z.object({ q: z.string().max(100).optional() });
export const statsQuerySchema = z.object({ year: z.string().regex(/^\d{4}$/).optional() });
export const exportQuerySchema = z.object({ format: z.enum(["json", "csv"]).optional() });
