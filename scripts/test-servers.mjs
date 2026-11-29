// Starting the backend and the frontend in test mode, the way the end-to-end tests do (R57, R71).
// Test mode uses a SQLite file of its own and the test sign-in, and never reaches Supabase,
// whatever the settings file holds. Shared by `scripts/dev-test.mjs` and the Playwright config.
import { spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Real-looking but unusable values. Test mode must ignore them; anything that tries to use
// them fails, so a test can't quietly depend on Supabase.
export const BAD_SETTINGS = {
  DATABASE_URL: "postgresql://nobody:nothing@invalid.invalid:1/none",
  SUPABASE_URL: "https://invalid.invalid",
  SUPABASE_PUBLISHABLE_KEY: "not-a-real-key",
};

/** Start from an empty database file, so a file from an older version never gets in the way. */
export function freshDatabase(file) {
  mkdirSync(path.dirname(file), { recursive: true });
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    rmSync(file + suffix, { force: true });
  }
}

const NPM = process.platform === "win32" ? "npm.cmd" : "npm";
const UV = process.platform === "win32" ? "uv.exe" : "uv";

/** The processes to run: the API and the Vite dev server, each in test mode. */
export function testServers({ apiPort, webPort, database }) {
  const env = {
    ...process.env,
    ...BAD_SETTINGS,
    ACCOUNTABLE_TEST: "1",
    ACCOUNTABLE_DB: database,
  };
  return [
    {
      name: "api",
      command: UV,
      args: ["run", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", String(apiPort)],
      env,
    },
    {
      name: "web",
      command: NPM,
      args: ["run", "dev", "--workspace", "frontend", "--", "--bypass-lock"],
      env: { ...env, WEB_PORT: String(webPort), API_TARGET: `http://127.0.0.1:${apiPort}` },
      shell: process.platform === "win32",
    },
  ];
}

/** Run every server until one stops or the person presses Ctrl+C. */
export function run(servers) {
  const children = servers.map((server) =>
    spawn(server.command, server.args, {
      cwd: root,
      env: server.env,
      stdio: "inherit",
      shell: server.shell ?? false,
    }),
  );
  const stop = () => children.forEach((child) => child.kill());
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  children.forEach((child) =>
    child.on("exit", (code) => {
      stop();
      process.exit(code ?? 0);
    }),
  );
}
