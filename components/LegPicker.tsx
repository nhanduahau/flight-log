"use client";
// LegPicker (M04): cards "HAN → DAD, 07:00" when a lookup returns several legs (SR-F-11).
import { msg } from "@/lib/messages";
import type { LookupLeg } from "@/lib/types";

export function legLabel(l: LookupLeg): string {
  const route = `${l.origin?.iata ?? "?"} → ${l.dest?.iata ?? "?"}`;
  return l.dep_time ? `${route}, ${l.dep_time}` : route;
}

export function LegPicker({
  legs,
  onPick,
  unverified,
}: {
  legs: LookupLeg[];
  onPick: (l: LookupLeg) => void;
  unverified: boolean;
}) {
  return (
    <div data-testid="leg-picker">
      <p role="status" className={`mb-4 text-sm ${unverified ? "text-accent" : "text-muted"}`}>
        {unverified
          ? "adsbdb chỉ gợi ý đường bay theo số hiệu. Hãy đối chiếu với vé vì tuyến có thể thay đổi theo ngày."
          : msg("I-MULTI", { n: legs.length })}
      </p>
      <ul className="flex flex-col gap-2">
        {legs.map((l, i) => (
          <li key={i}>
            <button
              type="button"
              data-testid="leg-card"
              onClick={() => onPick(l)}
              className="group flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-600 bg-surface-2 px-4 py-4 text-left transition-colors hover:border-info"
            >
              <span>
                <span className="block font-mono text-lg font-semibold tracking-wide">{legLabel(l)}</span>
                <span className="mt-1 block text-[13px] text-slate-300">
                  {[l.origin?.city, l.dest?.city].filter(Boolean).join(" → ")}
                  {l.arr_time ? ` · hạ cánh ${l.arr_time}` : ""}
                </span>
                {(l.aircraft_name || l.aircraft_icao_type || l.registration) && (
                  <span className="mt-1 block text-xs text-muted">
                    {[l.aircraft_name ?? l.aircraft_icao_type, l.registration].filter(Boolean).join(" · ")}
                  </span>
                )}
              </span>
              <span className="text-sm font-medium text-info">
                {unverified ? "Đúng tuyến này" : "Chọn chặng"} <span aria-hidden="true">→</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
