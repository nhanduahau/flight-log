// BR-14 §4.7.7
export interface DedupeFields { flight_number: string | null; date: string; origin_iata: string; dest_iata: string; dep_local: string | null }

/** Key used for duplicate detection on import. */
export function dedupeKey(f: DedupeFields): string {
  if (f.flight_number) return `${f.flight_number}|${f.date}|${f.origin_iata}|${f.dest_iata}`;
  // Without a flight number dep_local joins the key; two empty values count as equal.
  return `${f.date}|${f.origin_iata}|${f.dest_iata}|${f.dep_local ?? ""}`;
}
