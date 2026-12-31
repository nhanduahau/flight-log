"use client";
// M08 (delete) and M09 (duplicate) confirmation dialog.
import { useEffect, useId, useRef } from "react";
import { useFocusTrap } from "./useFocusTrap";

export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  cancelLabel = "Huỷ",
  danger,
  busy,
  onConfirm,
  onCancel,
  testId,
  returnFocus,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  testId?: string;
  /** Fallback focus target when the element focused before the dialog is gone or disabled. */
  returnFocus?: () => HTMLElement | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const textId = useId();
  useFocusTrap(ref, true, onCancel);
  const fallback = useRef(returnFocus);
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus();
    const fb = fallback.current;
    return () => {
      // Restore focus after the dialog closes (never leave it on <body>).
      setTimeout(() => {
        const ok = (el: HTMLElement | null) =>
          !!el && el.isConnected && !(el as HTMLButtonElement).disabled && el.offsetParent !== null;
        if (ok(before)) before!.focus();
        else fb?.()?.focus();
      }, 0);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[1600] flex items-center justify-center bg-black/60 p-4">
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        data-testid={testId}
        className="fl-card w-full max-w-md animate-fl-fade"
      >
        <h2 id={titleId} className="text-base font-semibold">
          {title}
        </h2>
        <p id={textId} className="mt-2 text-text">
          {text}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button ref={cancelRef} type="button" className="fl-btn" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`fl-btn ${danger ? "fl-btn-danger" : "fl-btn-primary"}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
