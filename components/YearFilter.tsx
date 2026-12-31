"use client";
// YearFilter: "Tất cả" + only years that have flights (SR-F-41).
import { useId } from "react";

export function YearFilter({
  years,
  value,
  onChange,
  label = "Năm",
}: {
  years: string[];
  value: string | null;
  onChange: (year: string | null) => void;
  label?: string;
}) {
  const id = useId();
  // Only years with flights are listed (SR-F-41). A ?year= without flights still works:
  // it is kept as a hidden option so the select shows it, but it is not offered in the list.
  const extra = value && !years.includes(value) ? value : null;
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="fl-label">
        {label}
      </label>
      <select
        id={id}
        data-testid="year-filter"
        className="fl-input w-auto min-w-28"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
      >
        <option value="">Tất cả</option>
        {extra && (
          <option value={extra} hidden disabled>
            {extra}
          </option>
        )}
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </div>
  );
}
