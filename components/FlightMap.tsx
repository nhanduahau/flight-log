"use client";
// FlightMap: dots per airport (BR-10, SR-F-29), great-circle routes (§4.7.4, SR-F-30),
// click a route -> /flights?route= (SR-F-31). Leaflet is client-only (next/dynamic ssr:false).
// A visually hidden table lists the same data (SR-NF-10) and gives tests stable values.
import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { StatsResponse, Unit } from "@/lib/types";
import { dotRadius, lineWeight } from "@/lib/rules/map-scale";
import { greatCircleSegments } from "@/lib/rules/geo";
import { formatDecimal, formatDistance, formatInt } from "@/lib/rules/format";

export interface MapDot {
  iata: string;
  name: string;
  city: string | null;
  lat: number;
  lon: number;
  visits: number;
  radius: number;
  tooltip: string;
}
export interface MapRoute {
  key: string; // "HAN-SGN"
  a: string;
  b: string;
  count: number;
  distance_km: number;
  weight: number;
  segments: [number, number][][];
  tooltip: string;
}

const Inner = dynamic(() => import("./FlightMapInner"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-surface" aria-hidden="true" />,
});

function safe<T>(f: () => T, fallback: T): T {
  try {
    return f();
  } catch {
    return fallback;
  }
}

export function FlightMap({
  airports,
  routes,
  unit,
}: {
  airports: StatsResponse["by_airport"];
  routes: StatsResponse["by_route"];
  unit: Unit;
}) {
  const dots = useMemo<MapDot[]>(() => {
    const v = airports.map((a) => a.visits);
    const min = Math.min(...v);
    const max = Math.max(...v);
    return airports.map((a) => ({
      iata: a.iata,
      name: a.name,
      city: a.city,
      lat: a.lat,
      lon: a.lon,
      visits: a.visits,
      radius: safe(() => dotRadius(a.visits, min, max), 7),
      tooltip: `${a.iata} ${a.name} ${a.city ?? ""} ${formatInt(a.visits)} lượt`,
    }));
  }, [airports]);

  const lines = useMemo<MapRoute[]>(() => {
    const c = routes.map((r) => r.count);
    const min = Math.min(...c);
    const max = Math.max(...c);
    return routes.map((r) => {
      const [a, b] = [r.a, r.b].sort();
      return {
        key: `${a}-${b}`,
        a,
        b,
        count: r.count,
        distance_km: r.distance_km,
        weight: safe(() => lineWeight(r.count, min, max), 2),
        segments: safe(() => greatCircleSegments({ lat: r.a_lat, lon: r.a_lon }, { lat: r.b_lat, lon: r.b_lon }), []),
        tooltip: `${a} ⇄ ${b}, ${formatInt(r.count)} lần, ${formatDistance(r.distance_km, unit)}`,
      };
    });
  }, [routes, unit]);

  return (
    <div className="relative">
      <div className="isolate h-[56vh] min-h-[280px] w-full" data-testid="flight-map">
        <Inner dots={dots} routes={lines} />
      </div>
      <div className="sr-only">
      <table data-testid="map-table">
        <caption>Sân bay và tuyến bay trên bản đồ</caption>
        <thead>
          <tr>
            <th scope="col">Sân bay hoặc tuyến</th>
            <th scope="col">Chi tiết</th>
            <th scope="col">Số lần</th>
          </tr>
        </thead>
        <tbody>
          {dots.map((d) => (
            <tr key={d.iata} data-testid="map-airport" data-iata={d.iata} data-radius={String(Math.round(d.radius * 100) / 100)}>
              <th scope="row">{d.iata}</th>
              <td>
                {d.name}
                {d.city ? `, ${d.city}` : ""} · bán kính {formatDecimal(d.radius, 1)} px
              </td>
              <td>{formatInt(d.visits)} lượt</td>
            </tr>
          ))}
          {lines.map((r) => (
            <tr
              key={r.key}
              data-testid="map-route"
              data-route={r.key}
              data-weight={String(Math.round(r.weight * 100) / 100)}
              data-segments={r.segments.length}
            >
              <th scope="row">
                {r.a} ⇄ {r.b}
              </th>
              <td>
                {formatDistance(r.distance_km, unit)} · {r.segments.length} đoạn
              </td>
              <td>{formatInt(r.count)} lần</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
