// Shared Playwright fixtures and helpers for the SRS §5.3 UI tests.
import { test as base, expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { DEMO_FLIGHTS } from "../../lib/setup/demo-flights";
import type { FlightInput, FlightListResponse, FlightView } from "../../lib/types";

export { expect };

export const TODAY = "2026-11-16";
export const TOMORROW = "2026-11-17";

/** Deletes every flight, resets unit to km, then re-creates F1..F8 (Bảng 30). */
export async function resetData(request: APIRequestContext): Promise<Record<string, FlightView>> {
  const ids: string[] = [];
  let cursor: string | null = null;
  for (let guard = 0; guard < 200; guard++) {
    const url: string = `/api/flights?limit=200${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
    const r = await request.get(url);
    expect(r.status(), `GET ${url}`).toBe(200);
    const body = (await r.json()) as FlightListResponse;
    ids.push(...body.items.map((f) => f.id));
    cursor = body.next_cursor;
    if (!cursor) break;
  }
  for (const id of ids) {
    const d = await request.delete(`/api/flights/${id}`);
    expect([204, 404]).toContain(d.status());
  }
  const s = await request.put("/api/settings", { data: { unit: "km" } });
  expect(s.status()).toBe(200);
  const byRef: Record<string, FlightView> = {};
  for (const f of DEMO_FLIGHTS) {
    const { ref, ...input } = f;
    byRef[ref] = await createFlight(request, input);
  }
  return byRef;
}

export async function deleteAll(request: APIRequestContext) {
  const r = await request.get("/api/flights?limit=200");
  const body = (await r.json()) as FlightListResponse;
  for (const f of body.items) await request.delete(`/api/flights/${f.id}`);
}

export async function createFlight(request: APIRequestContext, input: FlightInput): Promise<FlightView> {
  const r = await request.post("/api/flights?allowDuplicate=true", { data: input });
  expect(r.status(), `POST /api/flights ${JSON.stringify(input)}: ${await r.text()}`).toBe(201);
  return (await r.json()) as FlightView;
}

export async function listFlights(request: APIRequestContext, query = ""): Promise<FlightListResponse> {
  const r = await request.get(`/api/flights?limit=200${query ? `&${query}` : ""}`);
  expect(r.status()).toBe(200);
  return (await r.json()) as FlightListResponse;
}

export async function getFlight(request: APIRequestContext, id: string): Promise<FlightView> {
  const r = await request.get(`/api/flights/${id}`);
  expect(r.status()).toBe(200);
  return (await r.json()) as FlightView;
}

type Fixtures = { reset: boolean; demo: Record<string, FlightView> };

export const test = base.extend<Fixtures>({
  reset: [true, { option: true }],
  demo: [
    async ({ request, reset }, provide) => {
      await provide(reset ? await resetData(request) : {});
    },
    { auto: true },
  ],
});

// ---------- UI helpers ----------

export function drawer(page: Page): Locator {
  return page.getByTestId("flight-drawer");
}

export async function openAdd(page: Page) {
  await page.getByTestId("add-flight").click();
  await expect(drawer(page)).toBeVisible();
}

/** Step 1: type number + date and press Tra cứu. */
export async function lookup(page: Page, fn: string, date: string) {
  const d = drawer(page);
  await d.getByLabel("Số hiệu", { exact: true }).fill(fn);
  await d.getByLabel("Ngày bay", { exact: true }).fill(date);
  await d.getByRole("button", { name: "Tra cứu" }).click();
}

export async function skipToManual(page: Page) {
  await drawer(page).getByRole("button", { name: "Bỏ qua, nhập tay" }).click();
  await expect(drawer(page)).toHaveAttribute("data-step", "form");
}

/** Pick an airport in the Từ / Đến combobox by typing its code and choosing the option. */
export async function pickAirport(page: Page, label: "Từ" | "Đến", iata: string) {
  const input = drawer(page).getByRole("combobox", { name: label, exact: true });
  await input.fill(iata.toLowerCase());
  const option = page.getByRole("listbox", { name: `Gợi ý ${label}` }).locator(`[role="option"][data-value="${iata}"]`);
  await option.click();
  await expect(input).toHaveValue(new RegExp(`^${iata}`));
}

export async function save(page: Page) {
  await drawer(page).getByRole("button", { name: "Lưu", exact: true }).click();
}

export function fieldError(page: Page, field: string): Locator {
  return drawer(page).locator(`[data-error-for="${field}"]`);
}

export function row(page: Page, text: string | RegExp): Locator {
  return page.getByTestId("flight-row").filter({ hasText: text });
}

export async function openFlightsAndEdit(page: Page, id: string) {
  await page.goto("/flights");
  await page.locator(`[data-testid="flight-row"][data-id="${id}"]`).click();
  await expect(drawer(page)).toBeVisible();
  await expect(drawer(page)).toHaveAttribute("data-step", "form");
}

export async function toast(page: Page): Promise<Locator> {
  const t = page.getByTestId("toast").last();
  await expect(t).toBeVisible();
  return t;
}

/** A file from tests/fixtures/files, or the local copy under tests/e2e/fixtures. */
export function fixtureFile(name: string): string {
  const shared = path.resolve("tests/fixtures/files", name);
  if (fs.existsSync(shared)) return shared;
  return path.resolve("tests/e2e/fixtures", name);
}

/** Opens the e2e DB of the key server read-only (lookup_cache checks). */
export async function withDb<T>(file: string, fn: (db: import("better-sqlite3").Database) => T): Promise<T> {
  const { default: Database } = await import("better-sqlite3");
  const db = new Database(path.resolve(file), { readonly: true, fileMustExist: true });
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

/** Press Tab until the focused element matches `match` (accessible text / label), max n presses. */
export async function tabTo(page: Page, match: RegExp, n = 60) {
  for (let i = 0; i < n; i++) {
    await page.keyboard.press("Tab");
    const name = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return "";
      return (el.getAttribute("aria-label") || el.innerText || (el as HTMLInputElement).value || "").trim();
    });
    if (match.test(name)) return;
  }
  throw new Error(`tabTo: nothing matching ${match} after ${n} Tab presses`);
}
