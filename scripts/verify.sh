#!/usr/bin/env bash
# npm run verify: every gate in order. Prints a summary and exits non-zero if any gate fails.
# The fix loop is: run this, fix what failed, run it again, until every line says OK.
set -u
cd "$(dirname "$0")/.."
mkdir -p .tmp
declare -a NAMES=() RESULTS=()

gate() {
  local name="$1"; shift
  echo -e "\n===== $name: $* ====="
  if "$@" > ".tmp/verify-${name}.log" 2>&1; then
    NAMES+=("$name"); RESULTS+=("OK")
    tail -n 5 ".tmp/verify-${name}.log"
  else
    NAMES+=("$name"); RESULTS+=("LỖI (xem .tmp/verify-${name}.log)")
    tail -n 40 ".tmp/verify-${name}.log"
  fi
}

gate typecheck npx tsc --noEmit
gate lint npx eslint .
gate unit-integration npx vitest run --coverage
gate trace npx tsx scripts/check-test-coverage.ts
gate gitignore bash -c 'touch .env.local.verify-probe && git check-ignore -q .env.local && rm -f .env.local.verify-probe'
gate build env AERODATABOX_API_KEY=test-key npx next build
gate key-not-in-bundle bash -c '! grep -rq "test-key" .next/static'
if [ "${SKIP_E2E:-0}" != "1" ]; then gate e2e npx playwright test; fi

echo -e "\n===== Tổng kết ====="
fail=0
for i in "${!NAMES[@]}"; do
  printf '%-18s %s\n' "${NAMES[$i]}" "${RESULTS[$i]}"
  [ "${RESULTS[$i]}" = "OK" ] || fail=1
done
exit $fail
