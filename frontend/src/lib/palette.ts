// Both themes' colors in one place (R65; look-and-feel.md, Brand and Dark theme).
// `styles/tokens.css` mirrors these values as CSS variables, and a test checks that it does.
// No other file in `src/` holds a color: components use the variables.

/** The brand's colors, which are the same in both themes. */
const brand = {
  "--sea-green": "#06d6a0",
  "--marigold": "#ffc145",
  "--coral": "#f78c6b",
  "--cerulean": "#118ab2",
  "--raspberry": "#ef476f",
  "--slate": "#9fb0b5",
  "--midnight": "#073b4c",
  "--sea-mist": "#cdd8db",
  "--cerulean-deep": "#0b6a8a",
  "--raspberry-deep": "#c42350",
  "--white": "#ffffff",
  "--on-dark-muted": "#9fb6bd",
} as const;

/** Surfaces that stay the same in both themes: the rail, the hero and summary bars. */
const onMidnight = {
  "--rail-hover": "rgba(205, 216, 219, 0.08)",
  "--rail-active": "rgba(6, 214, 160, 0.16)",
  "--hero-tab-bg": "rgba(205, 216, 219, 0.1)",
  "--chart-grid-on-midnight": "rgba(205, 216, 219, 0.14)",
  "--chart-cursor-on-midnight": "rgba(205, 216, 219, 0.4)",
  "--primary-hover": "#05c393",
  "--danger-hover": "#a91d45",
  "--glass-count": "rgba(255, 255, 255, 0.45)",
  "--glass-plus": "rgba(255, 255, 255, 0.55)",
  "--glass-plus-hover": "rgba(255, 255, 255, 0.8)",
  "--glass-on-cerulean": "rgba(0, 0, 0, 0.2)",
} as const;

/** Each stage's color (dots, bars), fill (chips, headers) and ink (text on the fill). */
const stages = {
  light: {
    "--stage-new-color": "#06d6a0",
    "--stage-new-fill": "#06d6a0",
    "--stage-new-ink": "#073b4c",
    "--stage-qualified-color": "#ffc145",
    "--stage-qualified-fill": "#ffc145",
    "--stage-qualified-ink": "#073b4c",
    "--stage-proposal-color": "#f78c6b",
    "--stage-proposal-fill": "#f78c6b",
    "--stage-proposal-ink": "#073b4c",
    "--stage-negotiation-color": "#118ab2",
    "--stage-negotiation-fill": "#0b6a8a",
    "--stage-negotiation-ink": "#ffffff",
    "--stage-won-color": "#073b4c",
    "--stage-won-fill": "#073b4c",
    "--stage-won-ink": "#cdd8db",
    "--stage-lost-color": "#9fb0b5",
    "--stage-lost-fill": "#9fb0b5",
    "--stage-lost-ink": "#073b4c",
  },
  // Won is Sea Mist with Midnight text, since Midnight is too close to black to read there.
  dark: {
    "--stage-won-color": "#cdd8db",
    "--stage-won-fill": "#cdd8db",
    "--stage-won-ink": "#073b4c",
  },
} as const;

/** What changes between the themes. */
const themed = {
  light: {
    "--page": "#f0f4f5",
    "--panel": "#ffffff",
    "--well": "#f6f8f9",
    "--line": "#eef2f3",
    "--field-line": "#d3dde0",
    "--ink": "#073b4c",
    "--muted": "#566b73",
    "--sea-green-text": "#037a5c",
    "--marigold-text": "#8a5a00",
    "--coral-text": "#b4532f",
    "--link": "#0b6a8a",
    "--alert-text": "#c42350",
    "--tint-raspberry": "#fdebf0",
    "--tint-marigold": "#fff5de",
    "--tint-sea-green": "#e2faf2",
    "--secondary-hover": "#e2e9eb",
    "--row-hover": "#f8fafb",
    "--overlay": "rgba(7, 59, 76, 0.45)",
    "--focus-ring": "rgba(11, 106, 138, 0.2)",
    "--glass-on-won": "rgba(205, 216, 219, 0.2)",
    "--drop-zone": "rgba(7, 59, 76, 0.05)",
    "--card-closed": "rgba(255, 255, 255, 0.72)",
    "--showall-fill": "rgba(255, 255, 255, 0.6)",
    "--chart-grid": "#eef2f3",
    "--chart-axis": "#566b73",
    "--chart-cursor": "rgba(7, 59, 76, 0.04)",
    "--chart-past-bar": "#cdd8db",
  },
  dark: {
    "--page": "#04232e",
    "--panel": "#000000",
    "--well": "#0b1a20",
    "--line": "#1c2c33",
    "--field-line": "#3a4d55",
    "--ink": "#cdd8db",
    "--muted": "#9fb6bd",
    "--sea-green-text": "#06d6a0",
    "--marigold-text": "#ffc145",
    "--coral-text": "#f78c6b",
    "--link": "#4fb3d9",
    "--alert-text": "#ff7a99",
    // The brand color at 20% over black.
    "--tint-raspberry": "#300e16",
    "--tint-marigold": "#33270e",
    "--tint-sea-green": "#012b20",
    "--secondary-hover": "#2a3d45",
    "--row-hover": "#0a1a20",
    "--overlay": "rgba(0, 0, 0, 0.6)",
    "--focus-ring": "rgba(79, 179, 217, 0.3)",
    "--glass-on-won": "rgba(7, 59, 76, 0.15)",
    "--drop-zone": "rgba(205, 216, 219, 0.06)",
    "--card-closed": "rgba(0, 0, 0, 0.6)",
    "--showall-fill": "rgba(0, 0, 0, 0.5)",
    "--chart-grid": "rgba(205, 216, 219, 0.14)",
    "--chart-axis": "#9fb6bd",
    "--chart-cursor": "rgba(205, 216, 219, 0.08)",
    "--chart-past-bar": "#3d555d",
  },
} as const;

export type Theme = "light" | "dark";

/** Every variable and its value in each theme. `tokens.css` holds exactly these. */
export const palette: Record<Theme, Record<string, string>> = {
  light: { ...brand, ...onMidnight, ...stages.light, ...themed.light },
  dark: { ...stages.dark, ...themed.dark },
};

/** The page and panel colors, which the contrast sweep and the theme tests check against. */
export const surfaces = {
  light: { page: themed.light["--page"], panel: themed.light["--panel"] },
  dark: { page: themed.dark["--page"], panel: themed.dark["--panel"] },
} as const;
