"use client";
// FlightTable (M03): 7 columns, sortable headers; below 768 px each row is a 2-line card (SR-NF-09).
import type { FlightSort, FlightView, Unit } from "@/lib/types";
import { msg } from "@/lib/messages";
import { formatDate, formatDistanceValue, formatDurationShort } from "@/lib/rules/format";

export interface SortState {
  sort: FlightSort;
  order: "asc" | "desc";
}

const COLS: { key: string; label: string; sort?: FlightSort; numeric?: boolean }[] = [
  { key: "date", label: "Ngày", sort: "date" },
  { key: "flight_number", label: "Số hiệu", sort: "flight_number" },
  { key: "route", label: "Tuyến" },
  { key: "aircraft", label: "Máy bay" },
  { key: "airline", label: "Hãng" },
  { key: "distance", label: "Km", sort: "distance", numeric: true },
  { key: "duration", label: "Thời gian", sort: "duration", numeric: true },
];

export function rowLabel(f: FlightView): string {
  return `Sửa chuyến ${f.flight_number ?? ""} ${f.origin_iata} → ${f.dest_iata} ngày ${formatDate(f.date)}`.replace(/\s{2,}/g, " ");
}

export function FlightTable({
  items,
  unit,
  sort,
  onSort,
  onOpen,
}: {
  items: FlightView[];
  unit: Unit;
  sort: SortState;
  onSort: (s: FlightSort) => void;
  onOpen: (f: FlightView) => void;
}) {
  const distLabel = unit === "km" ? "Km" : "Mi";
  return (
    <table className="w-full border-collapse text-left max-md:block" data-testid="flight-table">
      <caption className="sr-only">Danh sách chuyến bay. Bấm một dòng để sửa.</caption>
      <thead className="max-md:hidden">
        <tr className="border-b">
          {COLS.map((c) => {
            const label = c.key === "distance" ? distLabel : c.label;
            const active = c.sort && sort.sort === c.sort;
            return (
              <th
                key={c.key}
                scope="col"
                aria-sort={active ? (sort.order === "asc" ? "ascending" : "descending") : undefined}
                className={`fl-label px-3 py-2 font-medium ${c.numeric ? "text-right" : ""}`}
              >
                {c.sort ? (
                  <button
                    type="button"
                    className={`inline-flex items-center gap-1 rounded-[6px] uppercase hover:text-text ${active ? "text-text" : ""}`}
                    onClick={() => onSort(c.sort!)}
                    data-testid={`sort-${c.sort}`}
                  >
                    {label}
                    <span aria-hidden="true">{active ? (sort.order === "asc" ? "▲" : "▼") : "↕"}</span>
                  </button>
                ) : (
                  label
                )}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody className="max-md:flex max-md:flex-col max-md:gap-2">
        {items.map((f) => {
          const est = f.duration_source === "estimated";
          return (
            <tr
              key={f.id}
              data-testid="flight-row"
              data-id={f.id}
              tabIndex={0}
              aria-label={rowLabel(f)}
              onClick={() => onOpen(f)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpen(f);
                }
              }}
              className="cursor-pointer border-b hover:bg-surface-2 focus-visible:bg-surface-2 max-md:grid max-md:grid-cols-4 max-md:gap-x-2 max-md:gap-y-1 max-md:rounded-[12px] max-md:border max-md:bg-surface max-md:p-3"
            >
              <td className="px-3 py-2.5 whitespace-nowrap tabular-nums max-md:p-0" data-col="date">
                {formatDate(f.date)}
              </td>
              <td className="fl-code px-3 py-2.5 whitespace-nowrap max-md:p-0" data-col="flight_number">
                {f.flight_number ?? "—"}
              </td>
              <td className="fl-code px-3 py-2.5 whitespace-nowrap max-md:col-span-2 max-md:p-0 max-md:text-right" data-col="route">
                {f.origin_iata} → {f.dest_iata}
              </td>
              <td className="fl-code max-w-48 truncate px-3 py-2.5 max-md:p-0 max-md:text-muted" data-col="aircraft" title={f.aircraft_name ?? undefined}>
                {f.aircraft_icao_type ?? f.aircraft_name ?? "—"}
              </td>
              <td className="max-w-48 truncate px-3 py-2.5 max-md:max-w-none max-md:p-0 max-md:text-muted" data-col="airline">
                {f.airline_name ?? "—"}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums max-md:p-0" data-col="distance">
                {formatDistanceValue(f.distance_km, unit)}
                <span className="md:hidden"> {unit}</span>
              </td>
              <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums max-md:p-0" data-col="duration">
                {est ? (
                  <span title={msg("I-ESTIMATED")} data-estimated="true">
                    {formatDurationShort(f.duration_min, true)}
                    <span className="sr-only"> ({msg("I-ESTIMATED")})</span>
                  </span>
                ) : (
                  formatDurationShort(f.duration_min)
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
