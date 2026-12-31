// Error type thrown by services and turned into the §4.8 error body by lib/api/http.ts.
import type { FieldErrorCode, MessageCode } from "./messages";

export const HTTP_STATUS: Partial<Record<MessageCode, number>> = {
  "E-VALID": 400,
  "E-FN": 400,
  "E-FILE-TYPE": 400,
  "E-FILE-FORMAT": 400,
  "E-NOTFOUND": 404,
  "E-DUP": 409,
  "E-FILE-SIZE": 413,
  "E-SETUP": 503,
  "E-SERVER": 500,
};

export class AppError extends Error {
  constructor(
    public code: MessageCode,
    public fields?: Record<string, FieldErrorCode>,
    /** Placeholder values for msg(code, params), e.g. { flight_number, date } for E-DUP. */
    public params?: Record<string, string | number>,
  ) {
    super(code);
  }
  get status(): number {
    return HTTP_STATUS[this.code] ?? 400;
  }
}
