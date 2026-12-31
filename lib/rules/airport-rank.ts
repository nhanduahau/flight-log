// BR-09 §4.7.6
import type { AirportSize } from "../types";
import { SEARCH_LIMIT } from "./constants";
import { foldText } from "./text";

export interface RankCandidate { iata: string; icao: string | null; name: string; city: string | null; size: AirportSize }

const SIZE_ORDER: Record<AirportSize, number> = { large: 0, medium: 1, small: 2 };

function rankFolded(q: string, a: RankCandidate): number | null {
  if (q === "") return null;
  const iata = foldText(a.iata);
  const city = a.city ? foldText(a.city) : "";
  if (iata === q) return 1;
  if (a.icao && foldText(a.icao) === q) return 2;
  if (iata.startsWith(q)) return 3;
  if (city.startsWith(q)) return 4;
  if (foldText(a.name).includes(q) || city.includes(q)) return 5;
  return null;
}

/** 1..5, or null when the candidate does not match at all. q is raw user text. */
export function airportRank(q: string, a: RankCandidate): number | null { return rankFolded(foldText(q ?? ""), a); }

function cmp(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0; }

/** Sort by (rank, size large>medium>small, name A-Z), drop non-matches, take limit (default SEARCH_LIMIT). */
export function rankAirports<T extends RankCandidate>(q: string, rows: T[], limit: number = SEARCH_LIMIT): T[] {
  const fq = foldText(q ?? "");
  const ranked: { row: T; rank: number; key: string }[] = [];
  for (const row of rows) {
    const rank = rankFolded(fq, row);
    if (rank !== null) ranked.push({ row, rank, key: foldText(row.name) });
  }
  ranked.sort(
    (x, y) =>
      x.rank - y.rank ||
      (SIZE_ORDER[x.row.size] ?? 3) - (SIZE_ORDER[y.row.size] ?? 3) ||
      cmp(x.key, y.key) ||
      cmp(x.row.name, y.row.name) ||
      cmp(x.row.iata, y.row.iata),
  );
  return ranked.slice(0, Math.max(0, limit)).map((r) => r.row);
}
