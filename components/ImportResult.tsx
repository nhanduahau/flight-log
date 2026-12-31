"use client";
// ImportResult (§4.4): I-IMPORT line and at most 20 error rows "Dòng 7: ...".
import { msg } from "@/lib/messages";
import { formatInt } from "@/lib/rules/format";
import type { ImportResult as Result } from "@/lib/types";

export function ImportResult({ result }: { result: Result }) {
  const shown = result.errors.slice(0, 20);
  return (
    <div data-testid="import-result" className="mt-4 rounded-[8px] border bg-surface-2 p-3">
      <p role="status" data-testid="import-summary">
        {msg("I-IMPORT", {
          added: formatInt(result.added),
          skipped: formatInt(result.skipped),
          errors: formatInt(result.errors.length),
        })}
      </p>
      {shown.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1 text-sm text-danger" data-testid="import-errors">
          {shown.map((e, i) => (
            <li key={i} data-testid="import-error" data-row={e.row} data-code={e.code}>
              {e.message || `Dòng ${e.row}: ${msg(e.code)}`}
            </li>
          ))}
        </ul>
      )}
      {result.errors.length > shown.length && (
        <p className="mt-1 text-xs text-muted">Chỉ hiện 20 dòng lỗi đầu tiên.</p>
      )}
    </div>
  );
}
