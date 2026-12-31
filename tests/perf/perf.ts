// SR-NF-02.1 / SR-NF-04.1: p95 of key API calls against a running server.
// Usage: npx tsx tests/perf/perf.ts [baseUrl] [--runs 50]
//   (start the server first: npm run build && npm start; data: npm run seed:bench)
const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:\/\//.test(a)) ?? process.env.PERF_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const runsIdx = args.indexOf("--runs");
const RUNS = runsIdx >= 0 ? Number(args[runsIdx + 1]) : 50;

const TARGETS: { name: string; path: string; limitMs: number }[] = [
  { name: "GET /api/stats", path: "/api/stats", limitMs: 300 },
  { name: "GET /api/airports/search?q=han", path: "/api/airports/search?q=han", limitMs: 150 },
  { name: "GET /api/flights", path: "/api/flights", limitMs: 200 },
];

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const i = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, i)];
}

async function measure(path: string): Promise<number[]> {
  const out: number[] = [];
  await fetch(base + path); // warm-up, not counted
  for (let i = 0; i < RUNS; i++) {
    const t0 = performance.now();
    const res = await fetch(base + path);
    await res.arrayBuffer();
    if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
    out.push(performance.now() - t0);
  }
  return out.sort((a, b) => a - b);
}

async function main() {
  console.log(`Base URL: ${base}, ${RUNS} lần mỗi thao tác`);
  let failed = false;
  for (const t of TARGETS) {
    const times = await measure(t.path);
    const p95 = percentile(times, 95);
    const ok = p95 <= t.limitMs;
    if (!ok) failed = true;
    console.log(
      `${ok ? "ĐẠT " : "KHÔNG"} ${t.name.padEnd(36)} p50 ${percentile(times, 50).toFixed(1)} ms  p95 ${p95.toFixed(1)} ms  (giới hạn ${t.limitMs} ms)`,
    );
  }
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
