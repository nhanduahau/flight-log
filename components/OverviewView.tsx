"use client";
// M02 Tổng quan: year filter, map, 4 stat cards, earth/moon cards, top 5 aircraft, 5 recent flights.
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { msg } from "@/lib/messages";
import type { FlightListResponse, StatsResponse } from "@/lib/types";
import {
  formatDistance,
  formatInt,
  formatTotalDuration,
  formatTotalHours,
} from "@/lib/rules/format";
import { api, qs } from "./api";
import { useApp } from "./AppContext";
import { BarList, type BarItem } from "./BarList";
import { EarthLaps } from "./EarthLaps";
import { FlightMap } from "./FlightMap";
import { MoonProgress } from "./MoonProgress";
import { RecentFlights } from "./RecentFlights";
import { StatCard } from "./StatCard";
import { YearFilter } from "./YearFilter";
import { useCountUp } from "./useCountUp";

export const EMPTY_STATS: StatsResponse = {
  year: null,
  years: [],
  totals: { flights: 0, distance_km: 0, duration_min: 0, airports: 0, countries: 0, airlines: 0 },
  comparisons: { earth_laps: 0, moon_ratio: 0 },
  by_aircraft: [],
  by_family: [],
  by_airline: [],
  by_airport: [],
  by_route: [],
  by_year: [],
  records: { longest: null, shortest: null, avg_distance_km: 0, avg_duration_min: 0, estimated_count: 0 },
};

export function useYearParam(): [string | null, (y: string | null) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("year");
  const year = raw && /^\d{4}$/.test(raw) ? raw : null;
  const setYear = (y: string | null) => {
    const p = new URLSearchParams(params.toString());
    if (y) p.set("year", y);
    else p.delete("year");
    const s = p.toString();
    router.push(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };
  return [year, setYear];
}

export function useStats(year: string | null, version: number) {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void api<StatsResponse>(`/api/stats${qs({ year })}`).then((r) => {
      if (!live) return;
      if (r.ok) {
        setStats(r.data);
        setError(null);
      } else setError(r.message);
    });
    return () => {
      live = false;
    };
  }, [year, version]);
  return { stats, error };
}

export function OverviewView() {
  const { unit, version, openAdd } = useApp();
  const [year, setYear] = useYearParam();
  const { stats, error } = useStats(year, version);
  const [recent, setRecent] = useState<FlightListResponse["items"]>([]);

  useEffect(() => {
    let live = true;
    void api<FlightListResponse>(`/api/flights${qs({ year, limit: 5 })}`).then((r) => {
      if (live && r.ok) setRecent(r.data.items.slice(0, 5));
    });
    return () => {
      live = false;
    };
  }, [year, version]);

  const s = stats ?? EMPTY_STATS;
  const t = s.totals;
  const nFlights = useCountUp(t.flights);
  const nKm = useCountUp(t.distance_km);
  const nMin = useCountUp(t.duration_min);
  const nAirports = useCountUp(t.airports);
  const nLaps = useCountUp(s.comparisons.earth_laps);
  const nMoon = useCountUp(s.comparisons.moon_ratio);
  const loaded = stats !== null;
  const empty = loaded && t.flights === 0;

  const topAircraft: BarItem[] = s.by_aircraft.slice(0, 5).map((a) => ({
    key: a.icao_type ?? "__none",
    code: a.icao_type,
    label: a.icao_type ? (a.name ?? "") : "Chưa rõ",
    value: a.count,
    valueText: `${formatInt(a.count)} lần`,
    extraText: formatDistance(a.distance_km, unit),
  }));

  return (
    <div data-testid="overview" data-loaded={loaded ? "1" : "0"}>
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 pt-5 pb-4 md:px-6">
        <h1 className="fl-title">Tổng quan</h1>
        <YearFilter years={s.years} value={year} onChange={setYear} />
      </div>

      <div className="relative">
        <FlightMap airports={s.by_airport} routes={s.by_route} unit={unit} />
        {empty && (
          <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center p-4">
            <div className="pointer-events-auto fl-card max-w-sm text-center" data-testid="empty-state">
              <p>{year ? msg("N-EMPTY-YEAR", { year }) : msg("N-EMPTY")}</p>
              <button type="button" className="fl-btn fl-btn-primary mt-4" onClick={openAdd}>
                + Thêm chuyến bay
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-5 md:px-6">
        {error && (
          <p role="alert" className="rounded-[8px] border border-danger p-3 text-danger">
            {error}
          </p>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard testId="stat-flights" label="Chuyến bay" value={formatInt(Math.round(nFlights))} />
          <StatCard
            testId="stat-distance"
            label="Quãng đường"
            value={formatDistance(nKm, unit)}
            caption={msg("N-DISTANCE")}
          />
          <StatCard
            testId="stat-duration"
            label="Thời gian bay"
            value={formatTotalDuration(Math.round(nMin))}
            sub={formatTotalHours(Math.round(nMin))}
          />
          <StatCard
            testId="stat-airports"
            label="Sân bay"
            value={formatInt(Math.round(nAirports))}
            sub={`${formatInt(t.countries)} quốc gia`}
          />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <EarthLaps laps={nLaps} unit={unit} />
          <MoonProgress ratio={nMoon} unit={unit} />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="fl-card" aria-labelledby="top-aircraft">
            <h2 id="top-aircraft" className="fl-label mb-3">
              Loại máy bay hay đi
            </h2>
            <BarList
              testId="top-aircraft"
              items={topAircraft}
              caption="5 loại máy bay bay nhiều nhất"
              valueHeader="Số lần"
              extraHeader="Quãng đường"
              empty="Chưa có chuyến bay nào."
            />
          </section>
          <section className="fl-card" aria-labelledby="recent-title">
            <h2 id="recent-title" className="fl-label mb-3">
              Chuyến gần đây
            </h2>
            <RecentFlights items={recent} unit={unit} />
          </section>
        </div>
      </div>
    </div>
  );
}
