// The theme: Light, Dark or System (R62 to R64). The choice is kept in this browser, and
// `<html data-theme>` is always `light` or `dark`, which is what the CSS reads. The same logic
// runs in the small script in index.html, so the first paint is already the right theme (R63).
import { useSyncExternalStore } from "react";

export type ThemeChoice = "light" | "dark" | "system";
export type AppliedTheme = "light" | "dark";

export const THEME_KEY = "accountable-theme";
const CHOICES: ThemeChoice[] = ["light", "dark", "system"];
const DARK_QUERY = "(prefers-color-scheme: dark)";

const listeners = new Set<() => void>();

function deviceIsDark(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia(DARK_QUERY).matches
  );
}

/** The saved choice. Nothing saved, or something that isn't a choice, means System. */
export function getTheme(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return CHOICES.find((choice) => choice === saved) ?? "system";
  } catch {
    return "system";
  }
}

/** Light or dark: System follows the device. */
export function resolveTheme(choice: ThemeChoice): AppliedTheme {
  if (choice === "system") return deviceIsDark() ? "dark" : "light";
  return choice;
}

export function applyTheme(choice: ThemeChoice = getTheme()): void {
  document.documentElement.dataset.theme = resolveTheme(choice);
}

/** Save the choice, apply it at once and tell whoever is showing it. */
export function setTheme(choice: ThemeChoice): void {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Private browsing may refuse; the choice still applies until the page closes.
  }
  applyTheme(choice);
  listeners.forEach((listener) => listener());
}

let watching = false;

/** Apply the theme now, and keep following the device's setting while the choice is System (R64). */
export function initTheme(): void {
  applyTheme();
  if (watching || typeof window.matchMedia !== "function") return;
  watching = true;
  window.matchMedia(DARK_QUERY).addEventListener("change", () => {
    if (getTheme() === "system") {
      applyTheme("system");
      listeners.forEach((listener) => listener());
    }
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The saved choice, kept up to date for a component. */
export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribe, getTheme, () => "system");
}
