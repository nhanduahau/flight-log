"use client";
// StatCard: label, big number, optional sub line and caption.
import type { ReactNode } from "react";

export function StatCard({
  label,
  value,
  sub,
  caption,
  testId,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  caption?: ReactNode;
  testId?: string;
}) {
  return (
    <section className="fl-card" data-testid={testId} aria-label={label}>
      <h2 className="fl-label">{label}</h2>
      <p className="fl-num mt-2 break-words" data-testid={testId ? `${testId}-value` : undefined}>
        {value}
      </p>
      {sub && (
        <p className="mt-1 text-muted" data-testid={testId ? `${testId}-sub` : undefined}>
          {sub}
        </p>
      )}
      {caption && (
        <p className="mt-2 text-xs text-muted" data-testid={testId ? `${testId}-caption` : undefined}>
          {caption}
        </p>
      )}
    </section>
  );
}
