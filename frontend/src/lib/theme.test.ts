import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  THEME_KEY,
  applyTheme,
  getTheme,
  initTheme,
  resolveTheme,
  setTheme,
} from "./theme";

/** A stand-in for the device's setting, which the tests can change while the page is open. */
function device(dark: boolean) {
  let change: (() => void) | undefined;
  const state = { dark };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      get matches() {
        return state.dark;
      },
      addEventListener: (_: string, listener: () => void) => {
        change = listener;
      },
    })),
  );
  return {
    turn(next: boolean) {
      state.dark = next;
      change?.();
    },
  };
}

const attribute = () => document.documentElement.dataset.theme;

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
afterEach(() => vi.unstubAllGlobals());

test("the default is System, and an invalid saved value falls back to it", () => {
  expect(getTheme()).toBe("system");
  localStorage.setItem(THEME_KEY, "purple");
  expect(getTheme()).toBe("system");
  localStorage.setItem(THEME_KEY, "");
  expect(getTheme()).toBe("system");
});

test("a saved choice is read", () => {
  for (const choice of ["light", "dark", "system"] as const) {
    localStorage.setItem(THEME_KEY, choice);
    expect(getTheme()).toBe(choice);
  }
});

test("setTheme writes localStorage and data-theme", () => {
  device(false);
  setTheme("dark");
  expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  expect(attribute()).toBe("dark");
  setTheme("light");
  expect(attribute()).toBe("light");
});

test("System is the device's setting, and an explicit choice beats the device", () => {
  device(true);
  expect(resolveTheme("system")).toBe("dark");
  expect(resolveTheme("light")).toBe("light");
  device(false);
  expect(resolveTheme("system")).toBe("light");
  expect(resolveTheme("dark")).toBe("dark");
});

test("System follows a change of the device's setting while the page is open", () => {
  const screen = device(false);
  initTheme();
  expect(attribute()).toBe("light");
  screen.turn(true);
  expect(attribute()).toBe("dark");
  screen.turn(false);
  expect(attribute()).toBe("light");
});

test("a chosen theme ignores the device", () => {
  const screen = device(false);
  initTheme();
  setTheme("light");
  screen.turn(true);
  expect(attribute()).toBe("light");
});

test("without matchMedia it is light, and storage that refuses is tolerated", () => {
  vi.stubGlobal("matchMedia", undefined);
  expect(resolveTheme("system")).toBe("light");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("refused");
  });
  expect(() => setTheme("dark")).not.toThrow();
  expect(attribute()).toBe("dark");
  vi.restoreAllMocks();
});

// The script in index.html runs before the page paints (R63). It must agree with getTheme.
const html = readFileSync(
  path.resolve(import.meta.dirname, "../../index.html"),
  "utf-8",
);
const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";

test.each([
  ["nothing saved, device light", null, false],
  ["nothing saved, device dark", null, true],
  ["light on a dark device", "light", true],
  ["dark on a light device", "dark", false],
  ["system on a dark device", "system", true],
  ["an invalid value on a dark device", "purple", true],
])(
  "the script in index.html sets what getTheme gives: %s",
  (_name, saved, dark) => {
    device(dark);
    if (saved) localStorage.setItem(THEME_KEY, saved);
    new Function(script)();
    const fromScript = attribute();
    applyTheme();
    expect(fromScript).toBe(attribute());
  },
);
