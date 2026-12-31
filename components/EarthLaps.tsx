"use client";
// Earth laps card (§4.3): one amber ring per full lap, the last ring filled by the fraction.
// More than 5 laps: one ring with "× N".
import { formatDistance, formatEarthLaps, formatInt } from "@/lib/rules/format";
import { EARTH_CIRCUMFERENCE_KM } from "@/lib/rules/constants";
import type { Unit } from "@/lib/types";

const R = 22;
const C = 2 * Math.PI * R;

function Ring({ fill }: { fill: number }) {
  const f = Math.max(0, Math.min(1, fill));
  return (
    <svg viewBox="0 0 56 56" className="h-14 w-14 shrink-0" data-testid="earth-ring" data-fill={f.toFixed(2)} aria-hidden="true">
      <circle cx="28" cy="28" r={R} fill="none" stroke="var(--color-border)" strokeWidth="6" />
      {f > 0 && (
        <circle
          cx="28"
          cy="28"
          r={R}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="6"
          strokeLinecap={f >= 1 ? "butt" : "round"}
          strokeDasharray={`${(f * C).toFixed(2)} ${C.toFixed(2)}`}
          transform="rotate(-90 28 28)"
        />
      )}
    </svg>
  );
}

export function EarthLaps({ laps, unit }: { laps: number; unit: Unit }) {
  const whole = Math.floor(laps);
  const frac = laps - whole;
  let rings: number[];
  let times: number | null = null;
  if (laps > 5) {
    rings = [1];
    times = whole;
  } else {
    rings = Array.from({ length: whole }, () => 1);
    if (frac > 0 || whole === 0) rings.push(frac);
  }
  const text = formatEarthLaps(laps);
  return (
    <section className="fl-card" data-testid="earth-card" aria-label="Vòng quanh trái đất">
      <h2 className="fl-label">Vòng quanh trái đất</h2>
      <p className="fl-num mt-2" data-testid="earth-value">
        {text}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2" role="img" aria-label={`${text} quanh xích đạo`}>
        {rings.map((f, i) => (
          <Ring key={i} fill={f} />
        ))}
        {times !== null && (
          <span className="fl-num text-accent" data-testid="earth-times">
            × {formatInt(times)}
          </span>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">Chu vi xích đạo {formatDistance(EARTH_CIRCUMFERENCE_KM, unit)}</p>
    </section>
  );
}
