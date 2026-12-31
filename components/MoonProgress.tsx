"use client";
// Moon card (§4.3): bar from earth (left) to moon (right), plane at the percentage; full at ≥ 100%.
import { formatDistance, formatMoonRatio } from "@/lib/rules/format";
import { EARTH_MOON_KM } from "@/lib/rules/constants";
import type { Unit } from "@/lib/types";

export function MoonProgress({ ratio, unit }: { ratio: number; unit: Unit }) {
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  const text = formatMoonRatio(ratio);
  return (
    <section className="fl-card" data-testid="moon-card" aria-label="Đường lên mặt trăng">
      <h2 className="fl-label">Đường lên mặt trăng</h2>
      <p className="fl-num mt-2" data-testid="moon-value">
        {text}
      </p>
      <div className="mt-4 flex items-center gap-3" role="img" aria-label={`Đã đi ${text} quãng đường từ trái đất tới mặt trăng`}>
        <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="#1d4ed8" />
          <path d="M6 8c2 0 3 2 5 2s2-3 4-3 3 2 3 4-3 2-4 4-1 4-3 4-2-3-4-4-3-3-1-7z" fill="#22c55e" opacity="0.85" />
        </svg>
        <div className="relative h-2 flex-1 rounded-full bg-surface-2">
          <div className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${pct}%` }} data-testid="moon-bar" />
          <svg
            viewBox="0 0 24 24"
            className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rotate-90 text-text"
            style={{ left: `${pct}%` }}
            fill="currentColor"
            data-testid="moon-plane"
            data-percent={pct.toFixed(1)}
            aria-hidden="true"
          >
            <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
          </svg>
        </div>
        <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="#cbd5e1" />
          <circle cx="9" cy="9" r="2" fill="#94a3b8" />
          <circle cx="15" cy="14" r="2.5" fill="#94a3b8" />
        </svg>
      </div>
      <p className="mt-2 text-xs text-muted">Khoảng cách trung bình {formatDistance(EARTH_MOON_KM, unit)}</p>
    </section>
  );
}
