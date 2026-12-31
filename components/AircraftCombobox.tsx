"use client";
// AircraftCombobox: GET /api/aircraft-types/search; free text allowed (SR-F-24).
import { useCallback } from "react";
import type { AircraftType } from "@/lib/types";
import { api, qs } from "./api";
import { Combobox } from "./Combobox";

export function AircraftCombobox({
  id,
  label,
  value,
  name,
  onChange,
  invalid,
  describedBy,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  name?: string | null;
  onChange: (code: string, name: string | null) => void;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
}) {
  const search = useCallback(async (q: string, signal: AbortSignal) => {
    const r = await api<{ items: AircraftType[] }>(`/api/aircraft-types/search${qs({ q })}`, { signal });
    return r.ok ? r.data.items : [];
  }, []);

  return (
    <Combobox<AircraftType>
      id={id}
      label={label}
      text={value}
      testId={`aircraft-${id}`}
      placeholder={name && !value ? "Chưa có mã ICAO" : "A321, 787…"}
      invalid={invalid}
      describedBy={describedBy}
      disabled={disabled}
      inputClassName="fl-code uppercase"
      onTextChange={(t) => onChange(t.toUpperCase(), null)}
      onSelect={(a) => onChange(a.icao_type, a.name)}
      search={search}
      itemKey={(a) => a.icao_type}
      renderItem={(a) => (
        <div className="flex min-w-0 items-baseline gap-2">
          <b className="w-12 shrink-0 font-mono text-[13px] font-bold text-accent">{a.icao_type}</b>
          <span className="text-[13px] leading-snug">{a.name}</span>
        </div>
      )}
    />
  );
}
