import path from "node:path";
import { defineConfig } from "@playwright/test";

// The end-to-end tests run their own backend and frontend, on their own ports,
// with their own database, so they never touch the student's data. Both run in test mode: the
// sign-in is the test sign-in, and the settings for Supabase are deliberately bad ones, so any
// use of them fails the run (R57, R71).
const root = path.resolve(__dirname, "..");
const API_PORT = 8100;
const WEB_PORT = 5180;

// Unusable values, the same as scripts/test-servers.mjs. Test mode must ignore them.
const BAD_SETTINGS = {
  DATABASE_URL: "postgresql://nobody:nothing@invalid.invalid:1/none",
  SUPABASE_URL: "https://invalid.invalid",
  SUPABASE_PUBLISHABLE_KEY: "not-a-real-key",
};

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  outputDir: path.join(root, "test-results"),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      // Starts from an empty database file. /api/health answers 401 once the server is up, and
      // Playwright counts that as ready.
      command: `node scripts/test-api.mjs e2e/.tmp/e2e.db ${API_PORT}`,
      cwd: root,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { ...BAD_SETTINGS, ACCOUNTABLE_TEST: "1" },
    },
    {
      // Its own port, so it can run beside `npm run dev`; Vite would otherwise refuse a second server.
      command: "npm run dev --workspace frontend -- --bypass-lock",
      cwd: root,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ...BAD_SETTINGS,
        ACCOUNTABLE_TEST: "1",
        WEB_PORT: String(WEB_PORT),
        API_TARGET: `http://127.0.0.1:${API_PORT}`,
      },
    },
  ],
});
