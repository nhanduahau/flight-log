"use client";
// Toast: bottom right, auto-dismiss after 3 s (Bảng 26), announced through aria-live.
export interface ToastItem {
  id: number;
  text: string;
  kind: "success" | "error" | "info";
}

export function Toast({ items }: { items: ToastItem[] }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed right-4 bottom-4 z-[2000] flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2"
    >
      {items.map((t) => (
        <div
          key={t.id}
          data-testid="toast"
          data-kind={t.kind}
          className={`pointer-events-auto animate-fl-fade rounded-[8px] border bg-surface px-4 py-3 text-sm ${
            t.kind === "success" ? "border-success" : t.kind === "error" ? "border-danger" : "border-info"
          }`}
        >
          <span
            aria-hidden="true"
            className={`mr-2 inline-block ${
              t.kind === "success"
                ? "text-success before:content-['✓']"
                : t.kind === "error"
                  ? "text-danger before:content-['!']"
                  : "text-info before:content-['i']"
            }`}
          />
          {t.text}
        </div>
      ))}
    </div>
  );
}
