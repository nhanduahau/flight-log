"use client";
// AirportCombobox: GET /api/airports/search, ranked by BR-09 on the server (SR-F-23).
import { useCallback, useState } from "react";
import type { Airport } from "@/lib/types";
import { api, qs, rememberAirport, resolveAirport } from "./api";
import { Combobox } from "./Combobox";

export function airportText(a: Airport | null, code: string): string {
  if (a) return `${a.iata} · ${a.city || a.name}`;
  return code;
}

export function AirportCombobox({
  id,
  label,
  code,
  airport,
  onChange,
  invalid,
  describedBy,
  disabled,
}: {
  id: string;
  label: string;
  code: string;
  airport: Airport | null;
  /** `user` is false when the value only got resolved (blur), not edited (SR-F-13). */
  onChange: (code: string, airport: Airport | null, user: boolean) => void;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState<{ code: string; text: string } | null>(null);
  // Keep the free-text query only while it belongs to the current code.
  const text = !airport && draft?.code === code ? draft.text : airportText(airport, code);

  const search = useCallback(async (q: string, signal: AbortSignal) => {
    const r = await api<{ items: Airport[] }>(`/api/airports/search${qs({ q })}`, { signal });
    if (!r.ok) return [];
    r.data.items.forEach(rememberAirport);
    return r.data.items;
  }, []);

  return (
    <Combobox<Airport>
      id={id}
      label={label}
      required
      text={text}
      testId={`airport-${id}`}
      placeholder="Mã hoặc thành phố"
      invalid={invalid}
      describedBy={describedBy}
      disabled={disabled}
      onTextChange={(t) => {
        const c = t.trim().toUpperCase();
        const iata = /^[A-Z]{3}$/.test(c) ? c : "";
        setDraft({ code: iata, text: t });
        onChange(iata, null, true);
      }}
      onSelect={(a) => {
        setDraft(null);
        onChange(a.iata, a, true);
      }}
      onBlur={() => {
        if (code && !airport) {
          void resolveAirport(code).then((a) => {
            if (a) onChange(a.iata, a, false);
          });
        }
      }}
      search={search}
      itemKey={(a) => a.iata}
      renderItem={(a) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <b className="shrink-0 font-mono text-[13px] font-bold text-accent" data-testid="opt-code">
            {a.iata}
          </b>
          <span className="min-w-0">
            <span className="block text-[13px] leading-snug" data-testid="opt-name">
              {a.name}
            </span>
            <span className="block truncate text-xs text-muted">
              {a.city && <span data-testid="opt-city">{a.city}</span>}
              {a.city && a.country_iso ? ", " : ""}
              {a.country_iso && <span data-testid="opt-country">{a.country_iso}</span>}
            </span>
          </span>
        </div>
      )}
    />
  );
}
