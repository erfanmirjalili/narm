import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./e2e",
  globalTeardown: "./e2e/global-teardown.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    locale: "fa-IR",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run start",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // E2E must be hermetic. A developer may keep real providers in `.env` to
    // try the live adapter, but the suite relies on the deterministic mock and
    // must never make network calls. Values here win over `.env`.
    env: {
      ...process.env,
      // Local production servers do not set AUTH_URL; pin the test origin so
      // Auth.js trusts the canonical URL rather than the request Host header.
      AUTH_URL: baseURL,
      LLM_PROVIDER: "mock",
      TUTOR_PROVIDER: "mock",
      FEEDBACK_PROVIDER: "mock",
      // Password-reset and reminder emails go to a temp JSON outbox the test
      // can read, never to a real inbox or the network.
      EMAIL_PROVIDER: "outbox",
      EMAIL_OUTBOX_DIR: path.join(os.tmpdir(), "narm-e2e-outbox"),
      REMINDER_CRON_SECRET: "e2e-reminder-secret",
    },
  },
});
