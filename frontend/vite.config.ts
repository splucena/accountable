/// <reference types="vitest/config" />
import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { publicDefines } from "./vite.env.ts";

const apiTarget = process.env.API_TARGET ?? "http://127.0.0.1:8000";
const port = Number(process.env.WEB_PORT ?? 5173);
const repoRoot = path.resolve(import.meta.dirname, "..");

export default defineConfig(({ mode }) => {
  // The settings file at the repo root, with real environment variables over it.
  const settings = loadEnv(mode, repoRoot, "");
  const env = { ...settings, ...process.env };
  return {
    plugins: [react()],
    define: publicDefines(env),
    server: {
      port,
      strictPort: true,
      host: "localhost",
      proxy: { "/api": { target: apiTarget, changeOrigin: true } },
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      include: ["src/**/*.test.{ts,tsx}"],
      css: false,
      // A unit test that takes a second or more fails. With a worker per CPU the files
      // starve each other and the first render in a file can pass a second on its own.
      testTimeout: 1000,
      maxWorkers: 4,
      coverage: {
        provider: "v8",
        include: ["src/**/*.{ts,tsx}"],
        exclude: ["src/**/*.test.{ts,tsx}", "src/test/**", "src/main.tsx"],
        reporter: ["text-summary", "text"],
        thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
      },
    },
  };
});
