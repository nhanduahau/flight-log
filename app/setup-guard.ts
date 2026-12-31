// Server-side helper for pages: SR-F-05 setup check that never throws.
export function safeIsSetup(check: () => boolean): boolean {
  try {
    return check();
  } catch {
    return false;
  }
}
