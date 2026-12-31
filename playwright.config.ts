// E2E tests (SRS §5.3) against the production build. One build, three servers:
//   3100: AERODATABOX_API_KEY=test-key, DB .tmp/e2e-key.db (set up)
//   3101: no key,                       DB .tmp/e2e-nokey.db (set up)
//   3102: no setup at all,              DB .tmp/e2e-empty.db (SR-F-05.1)
import { defineConfig } from "@playwright/test";

// Same id in the main process and in workers (they inherit the env).
process.env.E2E_RUN_ID ??= `${Date.now()}-${process.pid}`;

const appEnv = {
  FLIGHTLOG_ENV: "test",
  LOOKUP_FIXTURES_DIR: "tests/fixtures/lookup",
  TEST_TICKETS_FILE: "tests/fixtures/lookup/tickets.json",
  FLIGHTLOG_TODAY: "2026-11-16",
  FLIGHTLOG_LOG: "silent",
  HOST: "127.0.0.1",
  E2E_RUN_ID: process.env.E2E_RUN_ID,
};

export const PORTS = { key: 3100, nokey: 3101, empty: 3102 } as const;

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: /.*\.spec\.ts$/,
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    channel: "chrome",
    locale: "vi-VN",
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 800 },
    acceptDownloads: true,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "key",
      testIgnore: [/nokey\.spec\.ts$/, /nosetup\.spec\.ts$/],
      use: { baseURL: `http://127.0.0.1:${PORTS.key}` },
    },
    {
      name: "nokey",
      testMatch: /nokey\.spec\.ts$/,
      use: { baseURL: `http://127.0.0.1:${PORTS.nokey}` },
    },
    {
      name: "nosetup",
      testMatch: /nosetup\.spec\.ts$/,
      use: { baseURL: `http://127.0.0.1:${PORTS.empty}` },
    },
  ],
  webServer: [
    {
      command: `node tests/e2e/server.mjs build ${PORTS.key}`,
      url: `http://127.0.0.1:${PORTS.key}/api/health`,
      timeout: 600_000,
      reuseExistingServer: false,
      stdout: "pipe",
      stderr: "pipe",
      env: {
        ...appEnv,
        AERODATABOX_API_KEY: "test-key",
        DB_PATH: ".tmp/e2e-key.db",
        E2E_SETUP_DBS: ".tmp/e2e-key.db,.tmp/e2e-nokey.db",
      },
    },
    {
      command: `node tests/e2e/server.mjs wait ${PORTS.nokey}`,
      url: `http://127.0.0.1:${PORTS.nokey}/api/health`,
      timeout: 600_000,
      reuseExistingServer: false,
      env: { ...appEnv, AERODATABOX_API_KEY: "", DB_PATH: ".tmp/e2e-nokey.db" },
    },
    {
      command: `node tests/e2e/server.mjs wait ${PORTS.empty}`,
      url: `http://127.0.0.1:${PORTS.empty}/api/health`,
      timeout: 600_000,
      reuseExistingServer: false,
      env: { ...appEnv, AERODATABOX_API_KEY: "", DB_PATH: ".tmp/e2e-empty.db" },
    },
  ],
});
