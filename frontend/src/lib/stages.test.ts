import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { palette } from "./palette";
import { STAGES } from "./stages";

const tokens = readFileSync(
  path.resolve(import.meta.dirname, "../styles/tokens.css"),
  "utf-8",
);

/** Whether `name` has a value in `theme`: its own, or the light theme's, which dark builds on. */
function defined(name: string, theme: "light" | "dark"): boolean {
  return theme === "dark"
    ? name in palette.dark || name in palette.light
    : name in palette.light;
}

test("every variable a stage names exists in both themes of tokens.css", () => {
  const named = STAGES.flatMap((s) => [s.color, s.fill, s.ink]).map((value) => {
    const match = /^var\((--[a-z-]+)\)$/.exec(value);
    expect(match, `${value} should be a CSS variable`).not.toBeNull();
    return match![1];
  });
  expect(new Set(named).size).toBe(STAGES.length * 3);
  for (const name of named) {
    expect(tokens, name).toContain(`${name}:`);
    expect(defined(name, "light"), `${name} in light`).toBe(true);
    expect(defined(name, "dark"), `${name} in dark`).toBe(true);
  }
});

test("Won is Sea Mist with Midnight text in the dark theme", () => {
  expect(palette.dark["--stage-won-fill"]).toBe("#cdd8db");
  expect(palette.dark["--stage-won-ink"]).toBe("#073b4c");
  expect(palette.light["--stage-won-fill"]).toBe("#073b4c");
});
