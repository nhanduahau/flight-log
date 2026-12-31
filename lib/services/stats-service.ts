// StatsService (§3.3, §4.3 Bảng 13). One call feeds Tổng quan, Thống kê and the map.
import { getSqlite } from "../db/client";
import { AppError } from "../errors";
import { comparisons } from "../rules/format";
import type { RecordFlight, StatsResponse } from "../types";

/** Decimal rounding without binary drift (3274.05 stays 3274.05). */
export function roundTo(x: number, digits: number): number {
  if (!Number.isFinite(x)) return 0;
  const shifted = Math.round(Number(`${Number(x.toPrecision(15))}e${digits}`));
  return Number(`${shifted}e-${digits}`);
}

const r1 = (x: number) => roundTo(x, 1);

type Group<K extends string> = Record<K, string | null> & { count: number; distance_km: number };

/** count desc, km desc, key asc, null key last (SR-F-36, SR-F-37). */
function sortGroups<K extends string>(rows: Group<K>[], key: K): Group<K>[] {
  return rows.sort((a, b) => {
    const an = a[key] === null;
    const bn = b[key] === null;
    if (an !== bn) return an ? 1 : -1;
    return b.count - a.count || b.distance_km - a.distance_km || String(a[key]).localeCompare(String(b[key]));
  });
}

export function getStats(year?: string | null): StatsResponse {
  const y = year === undefined || year === null || year === "" ? null : year;
  if (y !== null && !/^\d{4}$/.test(y)) throw new AppError("E-VALID", { year: "E-VALID" });
  const db = getSqlite();
  const where = y ? "WHERE f.date >= ? AND f.date <= ?" : "";
  const p: string[] = y ? [`${y}-01-01`, `${y}-12-31`] : [];

  const years = (
    db.prepare("SELECT DISTINCT substr(date, 1, 4) AS y FROM flights ORDER BY y DESC").all() as { y: string }[]
  ).map((r) => r.y);

  const t = db
    .prepare(
      `SELECT COUNT(*) AS n, COALESCE(SUM(f.distance_km), 0) AS km, COALESCE(SUM(f.duration_min), 0) AS min,
        COALESCE(SUM(CASE WHEN f.duration_source = 'estimated' THEN 1 ELSE 0 END), 0) AS est
       FROM flights f ${where}`,
    )
    .get(...p) as { n: number; km: number; min: number; est: number };

  const totalKm = r1(t.km);

  const by_airport = db
    .prepare(
      `SELECT v.iata AS iata, a.name AS name, a.city AS city, a.country_iso AS country_iso, a.lat AS lat, a.lon AS lon,
         COUNT(*) AS visits
       FROM (SELECT f.origin_iata AS iata FROM flights f ${where}
             UNION ALL SELECT f.dest_iata AS iata FROM flights f ${where}) v
       JOIN airports a ON a.iata = v.iata
       GROUP BY v.iata
       ORDER BY visits DESC, v.iata ASC`,
    )
    .all(...p, ...p) as StatsResponse["by_airport"];

  const countries = new Set(by_airport.map((a) => a.country_iso).filter((c): c is string => !!c)).size;

  const airlines = (
    db
      .prepare(
        `SELECT COUNT(DISTINCT NULLIF(TRIM(f.airline_name), '')) AS n FROM flights f ${where}`,
      )
      .get(...p) as { n: number }
  ).n;

  const by_aircraft = sortGroups(
    (
      db
        .prepare(
          `SELECT f.aircraft_icao_type AS icao_type, t.name AS name, t.family AS family,
             COUNT(*) AS count, SUM(f.distance_km) AS distance_km
           FROM flights f LEFT JOIN aircraft_types t ON t.icao_type = f.aircraft_icao_type
           ${where}
           GROUP BY f.aircraft_icao_type`,
        )
        .all(...p) as StatsResponse["by_aircraft"]
    ).map((r) => ({ ...r, distance_km: r1(r.distance_km) })),
    "icao_type",
  ) as StatsResponse["by_aircraft"];

  const by_family = sortGroups(
    (
      db
        .prepare(
          `SELECT t.family AS family, COUNT(*) AS count, SUM(f.distance_km) AS distance_km
           FROM flights f LEFT JOIN aircraft_types t ON t.icao_type = f.aircraft_icao_type
           ${where}
           GROUP BY t.family`,
        )
        .all(...p) as StatsResponse["by_family"]
    ).map((r) => ({ ...r, distance_km: r1(r.distance_km) })),
    "family",
  ) as StatsResponse["by_family"];

  const by_airline = sortGroups(
    (
      db
        .prepare(
          `SELECT NULLIF(TRIM(f.airline_name), '') AS name, COUNT(*) AS count, SUM(f.distance_km) AS distance_km
           FROM flights f ${where}
           GROUP BY NULLIF(TRIM(f.airline_name), '')`,
        )
        .all(...p) as StatsResponse["by_airline"]
    ).map((r) => ({ ...r, distance_km: r1(r.distance_km) })),
    "name",
  ) as StatsResponse["by_airline"];

  // Routes merged both directions; a < b alphabetically. distance_km is the route's own distance (§4.8 example).
  const by_route = (
    db
      .prepare(
        `SELECT r.a AS a, r.b AS b, r.count AS count, r.distance_km AS distance_km,
           pa.lat AS a_lat, pa.lon AS a_lon, pb.lat AS b_lat, pb.lon AS b_lon
         FROM (
           SELECT MIN(f.origin_iata, f.dest_iata) AS a, MAX(f.origin_iata, f.dest_iata) AS b,
             COUNT(*) AS count, MAX(f.distance_km) AS distance_km
           FROM flights f ${where}
           GROUP BY 1, 2
         ) r
         JOIN airports pa ON pa.iata = r.a
         JOIN airports pb ON pb.iata = r.b
         ORDER BY r.count DESC, r.distance_km DESC, r.a ASC, r.b ASC`,
      )
      .all(...p) as StatsResponse["by_route"]
  ).map((r) => ({ ...r, distance_km: r1(r.distance_km) }));

  const by_year = (
    db
      .prepare(
        `SELECT substr(f.date, 1, 4) AS year, COUNT(*) AS flights, SUM(f.distance_km) AS distance_km
         FROM flights f ${where}
         GROUP BY 1 ORDER BY 1 ASC`,
      )
      .all(...p) as StatsResponse["by_year"]
  ).map((r) => ({ ...r, distance_km: r1(r.distance_km) }));

  const recordSql = (dir: "ASC" | "DESC") =>
    `SELECT f.id, f.flight_number, f.date, f.origin_iata, f.dest_iata, f.distance_km, f.duration_min, f.duration_source
     FROM flights f ${where}
     ORDER BY f.distance_km ${dir}, f.date DESC, f.id ASC LIMIT 1`;
  const longest = (db.prepare(recordSql("DESC")).get(...p) as RecordFlight | undefined) ?? null;
  const shortest = (db.prepare(recordSql("ASC")).get(...p) as RecordFlight | undefined) ?? null;

  const cmp = comparisons(totalKm);

  return {
    year: y,
    years,
    totals: {
      flights: t.n,
      distance_km: totalKm,
      duration_min: t.min,
      airports: by_airport.length,
      countries,
      airlines,
    },
    comparisons: { earth_laps: roundTo(cmp.earth_laps, 4), moon_ratio: roundTo(cmp.moon_ratio, 4) },
    by_aircraft,
    by_family,
    by_airline,
    by_airport,
    by_route,
    by_year,
    records: {
      longest,
      shortest,
      avg_distance_km: t.n ? roundTo(totalKm / t.n, 2) : 0,
      avg_duration_min: t.n ? roundTo(t.min / t.n, 1) : 0,
      estimated_count: t.est,
    },
  };
}
