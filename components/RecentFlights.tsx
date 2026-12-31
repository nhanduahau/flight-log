"use client";
// RecentFlights: the 5 latest flights on Tổng quan; a row opens the edit drawer.
import type { FlightView, Unit } from "@/lib/types";
import { formatDate, formatDistance, formatDurationShort } from "@/lib/rules/format";
import { msg } from "@/lib/messages";
import { useApp } from "./AppContext";

export function RecentFlights({ items, unit }: { items: FlightView[]; unit: Unit }) {
  const { openEdit } = useApp();
  if (items.length === 0) return <p className="text-muted">Chưa có chuyến bay nào.</p>;
  return (
    <ul className="flex flex-col divide-y divide-border" data-testid="recent-flights">
      {items.map((f) => (
        <li key={f.id}>
          <button
            type="button"
            data-testid="recent-row"
            data-id={f.id}
            onClick={() => openEdit(f)}
            className="flex w-full items-center gap-3 rounded-[8px] px-1 py-2.5 text-left hover:bg-surface-2"
            aria-label={`Sửa chuyến ${f.flight_number ?? ""} ${f.origin_iata} → ${f.dest_iata} ngày ${formatDate(f.date)}`.replace(/\s{2,}/g, " ")}
          >
            <span className="w-24 shrink-0 text-muted tabular-nums">{formatDate(f.date)}</span>
            <span className="fl-code w-16 shrink-0">{f.flight_number ?? "—"}</span>
            <span className="fl-code min-w-0 flex-1 truncate">
              {f.origin_iata} → {f.dest_iata}
            </span>
            <span className="shrink-0 text-muted tabular-nums max-sm:hidden">{formatDistance(f.distance_km, unit)}</span>
            <span
              className="w-14 shrink-0 text-right tabular-nums"
              title={f.duration_source === "estimated" ? msg("I-ESTIMATED") : undefined}
            >
              {formatDurationShort(f.duration_min, f.duration_source === "estimated")}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
