// Public entry points of the lookup subsystem.
import type { LookupStatusResponse } from "../types";
import { getLookupStatus, resolveOptions, runLookup } from "./service";
import type { LookupOutcome, RefData } from "./types";

export interface LookupOptions {
  today?: string; // default todayLocal()
  ref?: RefData; // default DB-backed RefData
  now?: () => Date; // for cache expiry tests
}

/** §4.7.2 end to end: validate, cache, providers in BR-04 order, map, cache write. */
export async function lookupFlight(flightNumber: string, date: string, opts: LookupOptions = {}): Promise<LookupOutcome> {
  return runLookup(flightNumber, date, resolveOptions(opts));
}

/** SR-F-48: never exposes the key itself. */
export function lookupStatus(): LookupStatusResponse {
  return getLookupStatus();
}

export { checkLookupDate } from "./service";
export { createDbRef, matchAircraftByName } from "./ref";
export type { LookupOutcome, ProviderLeg, ProviderResult, Provider, RefData } from "./types";
