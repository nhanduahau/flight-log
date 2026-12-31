// Starts one e2e server (`next start`) for playwright.config.ts.
//   node tests/e2e/server.mjs build <port>   -> delete stale .tmp/e2e-*.db, set up DBs, next build, start
//   node tests/e2e/server.mjs wait  <port>   -> wait for the build of this run, then start
// Env from the config: DB_PATH, E2E_RUN_ID, E2E_SETUP_DBS (comma list), plus the app env.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const tmp = path.join(root, ".tmp");
const marker = path.join(tmp, "e2e-build.done");
const [mode, port] = process.argv.slice(2);
const runId = process.env.E2E_RUN_ID ?? "";
// Resolve the JS entry points directly. Windows cannot spawn the POSIX .bin shims.
const tsx = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const next = path.join(root, "node_modules", "next", "dist", "bin", "next");

function run(cmd, args, env) {
  const r = spawnSync(process.execPath, [cmd, ...args], { stdio: "inherit", env: { ...process.env, ...env } });
  if (r.status !== 0) {
    console.error(`[e2e] ${cmd} ${args.join(" ")} failed with ${r.status}`);
    process.exit(r.status ?? 1);
  }
}

if (mode === "build") {
  fs.mkdirSync(tmp, { recursive: true });
  fs.rmSync(marker, { force: true });
  for (const f of fs.readdirSync(tmp)) {
    if (/^e2e-.*\.db(-wal|-shm|-journal)?$/.test(f)) fs.rmSync(path.join(tmp, f), { force: true });
  }
  const dbs = (process.env.E2E_SETUP_DBS ?? "").split(",").filter(Boolean);
  for (const db of dbs) {
    run(tsx, ["scripts/setup.ts"], {
      DB_PATH: db,
      AIRPORTS_CSV_URL: "tests/fixtures/files/airports-small.csv",
    });
  }
  if (process.env.E2E_SKIP_BUILD !== "1") run(next, ["build"], { NEXT_TELEMETRY_DISABLED: "1" });
  fs.writeFileSync(marker, runId);
} else if (mode === "wait") {
  const deadline = Date.now() + 15 * 60 * 1000;
  while (!(fs.existsSync(marker) && fs.readFileSync(marker, "utf8") === runId)) {
    if (Date.now() > deadline) {
      console.error("[e2e] timed out waiting for the build");
      process.exit(1);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
} else {
  console.error("usage: server.mjs build|wait <port>");
  process.exit(2);
}

const child = spawn(process.execPath, [next, "start", "-H", "127.0.0.1", "-p", port], {
  stdio: "inherit",
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
});
const stop = () => child.kill("SIGTERM");
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
child.on("exit", (code) => process.exit(code ?? 0));
