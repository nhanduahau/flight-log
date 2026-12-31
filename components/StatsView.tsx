"use client";
// M06 Thống kê: 6 cards (SR-F-36..40); each chart has an equivalent table (SR-NF-10).
import { useId, useState } from "react";
import { msg } from "@/lib/messages";
import type { StatsResponse, Unit } from "@/lib/types";
import {
  formatDistance,
  formatDistanceValue,
  formatDurationLong,
  formatInt,
  kmToUnit,
} from "@/lib/rules/format";
import { useApp } from "./AppContext";
import { BarList, type BarItem } from "./BarList";
import { EMPTY_STATS, useStats, useYearParam } from "./OverviewView";
import { YearFilter } from "./YearFilter";

const NONE = "Chưa rõ";

function Card({ title, children, testId, action }: { title: string; children: React.ReactNode; testId: string; action?: React.ReactNode }) {
  const id = useId();
  return (
    <section className="fl-card" aria-labelledby={id} data-testid={testId}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="fl-label">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function YearBars({ rows, mode, unit }: { rows: StatsResponse["by_year"]; mode: "flights" | "km"; unit: Unit }) {
  const values = rows.map((r) => (mode === "flights" ? r.flights : safeUnit(r.distance_km, unit)));
  const max = Math.max(1, ...values);
  const label = (i: number) =>
    mode === "flights" ? formatInt(rows[i].flights) : formatDistanceValue(rows[i].distance_km, unit);
  if (rows.length === 0) return <p className="text-muted">Chưa có dữ liệu.</p>;
  return (
    <div>
      <div aria-hidden="true" className="flex h-48 items-end gap-3 overflow-x-auto pb-1" data-testid="year-bars">
        {rows.map((r, i) => (
          <div key={r.year} className="flex min-w-10 flex-1 flex-col items-center gap-1" data-testid="year-bar" data-year={r.year}>
            <span className="text-xs tabular-nums" data-testid="year-bar-value">
              {label(i)}
            </span>
            <div className="w-full max-w-14 rounded-t-[6px] bg-accent" style={{ height: `${Math.max(2, (values[i] / max) * 140)}px` }} />
            <span className="fl-code text-muted">{r.year}</span>
          </div>
        ))}
      </div>
      <div className="sr-only">
      <table>
        <caption>Số chuyến và quãng đường theo năm</caption>
        <thead>
          <tr>
            <th scope="col">Năm</th>
            <th scope="col">Chuyến</th>
            <th scope="col">Quãng đường</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.year}>
              <th scope="row">{r.year}</th>
              <td>{formatInt(r.flights)}</td>
              <td>{formatDistance(r.distance_km, unit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function safeUnit(km: number, unit: Unit): number {
  try {
    return kmToUnit(km, unit);
  } catch {
    return km;
  }
}

export function StatsView() {
  const { unit, version } = useApp();
  const [year, setYear] = useYearParam();
  const { stats, error } = useStats(year, version);
  const [byFamily, setByFamily] = useState(false);
  const [yearMode, setYearMode] = useState<"flights" | "km">("flights");
  const s = stats ?? EMPTY_STATS;
  const empty = stats !== null && s.totals.flights === 0;

  const times = (n: number) => `${formatInt(n)} lần`;
  const km = (n: number) => formatDistance(n, unit);

  const aircraft: BarItem[] = byFamily
    ? s.by_family.map((f) => ({
        key: f.family ?? "__none",
        label: f.family ?? NONE,
        value: f.count,
        valueText: times(f.count),
        extraText: km(f.distance_km),
      }))
    : s.by_aircraft.map((a) => ({
        key: a.icao_type ?? "__none",
        code: a.icao_type,
        label: a.icao_type ? (a.name ?? "") : NONE,
        value: a.count,
        valueText: times(a.count),
        extraText: km(a.distance_km),
      }));

  const airlines: BarItem[] = s.by_airline.map((a) => ({
    key: a.name ?? "__none",
    label: a.name ?? NONE,
    value: a.count,
    valueText: times(a.count),
    extraText: km(a.distance_km),
  }));

  const airports: BarItem[] = [...s.by_airport]
    .sort((a, b) => b.visits - a.visits || a.iata.localeCompare(b.iata))
    .slice(0, 10)
    .map((a) => ({
      key: a.iata,
      code: a.iata,
      label: [a.city, a.country_iso].filter(Boolean).join(", ") || a.name,
      value: a.visits,
      valueText: `${formatInt(a.visits)} lượt`,
    }));

  const routes: BarItem[] = [...s.by_route]
    .sort((a, b) => b.count - a.count || b.distance_km - a.distance_km)
    .slice(0, 10)
    .map((r) => {
      const [a, b] = [r.a, r.b].sort();
      return {
        key: `${a}-${b}`,
        href: `/flights?route=${a}-${b}`,
        linkLabel: `Xem chuyến tuyến ${a} ⇄ ${b}, ${times(r.count)}, ${km(r.distance_km)}`,
        code: `${a} ⇄ ${b}`,
        label: "",
        value: r.count,
        valueText: times(r.count),
        extraText: km(r.distance_km),
      };
    });

  const rec = s.records;
  const durText = (min: number, src?: string, testId?: string) => {
    const est = src === "estimated";
    const t = formatDurationLong(Math.round(min), est);
    return (
      <span title={est ? msg("I-ESTIMATED") : undefined} data-estimated={est || undefined}>
        <span data-testid={testId}>{t}</span>
        {est && <span className="sr-only"> ({msg("I-ESTIMATED")})</span>}
      </span>
    );
  };
  const route = (r: { origin_iata: string; dest_iata: string }, testId: string) => (
    <span className="fl-code" data-testid={testId}>
      {r.origin_iata} → {r.dest_iata}
    </span>
  );

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-5 md:px-6" data-testid="stats-page" data-loaded={stats ? "1" : "0"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="fl-title">Thống kê</h1>
        <YearFilter years={s.years} value={year} onChange={setYear} />
      </div>
      {error && (
        <p role="alert" className="mt-4 rounded-[8px] border border-danger p-3 text-danger">
          {error}
        </p>
      )}
      {empty && (
        <p className="mt-4 fl-card text-center" data-testid="empty-state">
          {year ? msg("N-EMPTY-YEAR", { year }) : msg("N-EMPTY")}
        </p>
      )}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title="Theo loại máy bay"
          testId="card-aircraft"
          action={
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                role="switch"
                aria-checked={byFamily}
                className="h-4 w-4 accent-[var(--color-accent)]"
                checked={byFamily}
                onChange={(e) => setByFamily(e.target.checked)}
              />
              Gộp theo họ
            </label>
          }
        >
          <BarList
            items={aircraft}
            caption={byFamily ? "Số chuyến theo họ máy bay" : "Số chuyến theo loại máy bay"}
            valueHeader="Số lần"
            extraHeader="Quãng đường"
          />
        </Card>
        <Card title="Hãng bay" testId="card-airline">
          <BarList items={airlines} caption="Số chuyến theo hãng bay" valueHeader="Số lần" extraHeader="Quãng đường" />
        </Card>
        <Card title="Sân bay ghé nhiều nhất" testId="card-airports">
          <BarList items={airports} caption="10 sân bay ghé nhiều nhất" valueHeader="Lượt ghé" />
        </Card>
        <Card title="Tuyến bay nhiều nhất" testId="card-routes">
          <BarList items={routes} caption="10 tuyến bay nhiều nhất" valueHeader="Số lần" extraHeader="Quãng đường" />
        </Card>
        <Card
          title="Theo năm"
          testId="card-years"
          action={
            <div role="group" aria-label="Hiển thị theo" className="flex rounded-[8px] border p-0.5">
              {(["flights", "km"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={yearMode === m}
                  onClick={() => setYearMode(m)}
                  className={`rounded-[6px] px-3 py-1 text-sm ${yearMode === m ? "bg-accent text-bg" : "text-muted"}`}
                >
                  {m === "flights" ? "Chuyến" : unit === "km" ? "Km" : "Mi"}
                </button>
              ))}
            </div>
          }
        >
          <YearBars rows={s.by_year} mode={yearMode} unit={unit} />
        </Card>
        <Card title="Kỷ lục" testId="card-records">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div data-testid="record-longest">
              <dt className="text-muted">Chuyến dài nhất</dt>
              <dd>
                {rec.longest ? (
                  <>
                    {route(rec.longest, "record-longest-route")}
                    <span className="block tabular-nums">
                      <span data-testid="record-longest-distance">{km(rec.longest.distance_km)}</span> ·{" "}
                      {durText(rec.longest.duration_min, rec.longest.duration_source, "record-longest-duration")}
                    </span>
                  </>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div data-testid="record-shortest">
              <dt className="text-muted">Chuyến ngắn nhất</dt>
              <dd>
                {rec.shortest ? (
                  <>
                    {route(rec.shortest, "record-shortest-route")}
                    <span className="block tabular-nums">
                      <span data-testid="record-shortest-distance">{km(rec.shortest.distance_km)}</span> ·{" "}
                      {durText(rec.shortest.duration_min, rec.shortest.duration_source, "record-shortest-duration")}
                    </span>
                  </>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div data-testid="record-average">
              <dt className="text-muted">Trung bình mỗi chuyến</dt>
              <dd className="tabular-nums">
                <span data-testid="record-average-distance">{km(rec.avg_distance_km)}</span> ·{" "}
                {durText(rec.avg_duration_min, undefined, "record-average-duration")}
              </dd>
            </div>
            <div data-testid="record-estimated">
              <dt className="text-muted">Chuyến có thời gian ước lượng</dt>
              <dd className="tabular-nums" data-testid="record-estimated-count">
                {formatInt(rec.estimated_count)}
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
