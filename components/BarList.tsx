"use client";
// BarList: horizontal CSS bars. The visual is aria-hidden; an equivalent table is
// given to screen readers (SR-NF-10).
import Link from "next/link";

export interface BarItem {
  key: string;
  href?: string; // row becomes a link (e.g. /flights?route=HAN-SGN)
  linkLabel?: string; // accessible name of the link
  code?: string | null; // mono part (IATA, ICAO type)
  label: string; // name ("Chưa rõ" for null)
  value: number; // bar length
  valueText: string; // e.g. "2 lần"
  extraText?: string; // e.g. "7.947 km"
}

export function BarList({
  items,
  caption,
  valueHeader,
  extraHeader,
  testId,
  empty,
}: {
  items: BarItem[];
  caption: string;
  valueHeader: string;
  extraHeader?: string;
  testId?: string;
  empty?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const linked = items.some((i) => i.href);
  if (items.length === 0) {
    return <p className="text-muted">{empty ?? "Chưa có dữ liệu."}</p>;
  }
  return (
    <div data-testid={testId}>
      <ul aria-hidden={linked ? undefined : true} className="flex flex-col gap-2.5">
        {items.map((it) => (
          <li key={it.key} data-testid="bar-row" data-key={it.key}>
            <Row item={it}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">
                {it.code && <b className="fl-code mr-2 text-text" data-testid="bar-code">{it.code}</b>}
                <span className={it.code ? "text-muted" : ""} data-testid="bar-label">
                  {it.label}
                </span>
              </span>
              <span className="shrink-0 tabular-nums">
                <span data-testid="bar-value">{it.valueText}</span>
                {it.extraText && (
                  <span className="ml-2 text-muted" data-testid="bar-extra">
                    {it.extraText}
                  </span>
                )}
              </span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-accent" style={{ width: `${(it.value / max) * 100}%` }} />
            </div>
            </Row>
          </li>
        ))}
      </ul>
      <div className="sr-only" aria-hidden={linked ? true : undefined}>
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Tên</th>
            <th scope="col">{valueHeader}</th>
            {extraHeader && <th scope="col">{extraHeader}</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.key}>
              <th scope="row">{[it.code, it.label].filter(Boolean).join(" ")}</th>
              <td>{it.valueText}</td>
              {extraHeader && <td>{it.extraText}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function Row({ item, children }: { item: BarItem; children: React.ReactNode }) {
  if (!item.href) return <>{children}</>;
  return (
    <Link
      href={item.href}
      aria-label={item.linkLabel}
      data-testid="bar-link"
      className="-mx-2 block rounded-[8px] px-2 py-1 hover:bg-surface-2"
    >
      {children}
    </Link>
  );
}
