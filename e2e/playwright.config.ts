import path from "node:path";
import { defineConfig } from "@playwright/test";

// The end-to-end tests run their own backend and frontend, on their own ports,
// with their own database, so they never touch the student's data.
const root = path.resolve(__dirname, "..");
const API_PORT = 8100;
const WEB_PORT = 5180;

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
      command: `uv run uvicorn backend.main:app --host 127.0.0.1 --port ${API_PORT}`,
      cwd: root,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ACCOUNTABLE_DB: path.join(root, "e2e", ".tmp", "e2e.db"),
        ACCOUNTABLE_TEST: "1",
      },
    },
    {
      // Its own port, so it can run beside `npm run dev`; Vite would otherwise refuse a second server.
      command: "npm run dev --workspace frontend -- --bypass-lock",
      cwd: root,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        WEB_PORT: String(WEB_PORT),
        API_TARGET: `http://127.0.0.1:${API_PORT}`,
      },
    },
  ],
});
