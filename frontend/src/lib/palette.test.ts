import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { palette, type Theme } from "./palette";

const css = readFileSync(
  path.resolve(import.meta.dirname, "../styles/tokens.css"),
  "utf-8",
);

/** The `--name: value` pairs in the block that starts with `selector`. */
function variables(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf("\n}", start));
  const found: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) {
    found[name] = value.trim();
  }
  return found;
}

const root = variables(":root");
const dark = variables('[data-theme="dark"]');
const NOT_COLORS = /^--(shadow-|font-|radius-|gap)/;

test("tokens.css holds exactly the palette's values in the light theme", () => {
  for (const [name, value] of Object.entries(palette.light)) {
    expect(root[name], name).toBe(value);
  }
  const colorsNotInPalette = Object.entries(root)
    .filter(
      ([name, value]) => !NOT_COLORS.test(name) && /#|rgba?\(/.test(value),
    )
    .map(([name]) => name)
    .filter((name) => !(name in palette.light));
  expect(colorsNotInPalette).toEqual([]);
});

test("tokens.css holds exactly the palette's values in the dark theme", () => {
  for (const [name, value] of Object.entries(palette.dark)) {
    expect(dark[name], name).toBe(value);
  }
  const overrides = Object.keys(dark).filter(
    (name) => !NOT_COLORS.test(name) && name !== "--color-scheme",
  );
  expect(overrides.filter((name) => !(name in palette.dark))).toEqual([]);
});

test("every dark override changes something in the light theme", () => {
  for (const name of Object.keys(palette.dark)) {
    expect(name in palette.light, `${name} has no light value`).toBe(true);
  }
});

// WCAG contrast between two solid colors.
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function contrast(a: string, b: string): number {
  const [light, dim] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dim + 0.05);
}

function color(theme: Theme, name: string): string {
  const value = palette[theme][name] ?? palette.light[name];
  expect(value, `${name} in ${theme}`).toMatch(/^#[0-9a-f]{6}$/);
  return value;
}

// [text or shape, what it's on, the least contrast it needs]. The darker themes' figures are
// the ones in the spec's Dark theme table (R65).
const TEXT = 4.5;
const SHAPE = 3;
type Pair = [string, string, number];

const BOTH: Pair[] = [
  ["--ink", "--panel", TEXT],
  ["--ink", "--page", TEXT],
  ["--ink", "--well", TEXT],
  ["--ink", "--line", TEXT],
  ["--muted", "--panel", TEXT],
  ["--stage-won-ink", "--stage-won-fill", TEXT],
  ["--stage-new-ink", "--stage-new-fill", TEXT],
  ["--stage-qualified-ink", "--stage-qualified-fill", TEXT],
  ["--stage-proposal-ink", "--stage-proposal-fill", TEXT],
  ["--stage-negotiation-ink", "--stage-negotiation-fill", TEXT],
  ["--stage-lost-ink", "--stage-lost-fill", TEXT],
  ["--white", "--cerulean-deep", TEXT],
  ["--white", "--raspberry-deep", TEXT],
  ["--sea-mist", "--midnight", TEXT],
  ["--on-dark-muted", "--midnight", TEXT],
  ["--midnight", "--sea-green", TEXT],
  ["--ink", "--tint-raspberry", TEXT],
  ["--ink", "--tint-marigold", TEXT],
  ["--ink", "--tint-sea-green", TEXT],
  ["--sea-green-text", "--tint-sea-green", TEXT],
  ["--marigold-text", "--panel", TEXT],
  ["--coral-text", "--panel", TEXT],
  ["--sea-green-text", "--panel", TEXT],
  ["--link", "--panel", TEXT],
  ["--alert-text", "--panel", TEXT],
  ["--link", "--page", TEXT],
  ["--alert-text", "--page", TEXT],
];

const DARK_ONLY: Pair[] = [
  // On the light theme these shapes sit on white by design: they are never small text.
  ["--muted", "--page", TEXT],
  ["--sea-green", "--panel", SHAPE],
  ["--marigold", "--panel", SHAPE],
  ["--coral", "--panel", SHAPE],
  ["--cerulean", "--panel", SHAPE],
  ["--raspberry", "--panel", SHAPE],
  ["--stage-won-color", "--panel", SHAPE],
  // The figures in the spec's Dark theme table.
  ["--ink", "--panel", 14.4],
  ["--ink", "--page", 11.2],
  ["--stage-won-ink", "--stage-won-fill", 8.3],
  ["--sea-green-text", "--panel", 8.9],
  ["--marigold-text", "--panel", 8.9],
  ["--coral-text", "--panel", 8.9],
  ["--sea-green-text", "--page", 6.9],
  ["--marigold-text", "--page", 6.9],
  ["--coral-text", "--page", 6.9],
  ["--link", "--panel", 8.8],
  ["--link", "--page", 6.8],
  ["--alert-text", "--panel", 8.5],
  ["--alert-text", "--page", 6.6],
  ["--cerulean", "--panel", 5.3],
  ["--raspberry", "--panel", 5.8],
  ["--cerulean", "--page", SHAPE],
  ["--raspberry", "--page", SHAPE],
  ["--sea-green", "--page", SHAPE],
  ["--stage-won-color", "--page", SHAPE],
  ["--slate", "--page", SHAPE],
];

test.each([
  ["light", BOTH],
  ["dark", [...BOTH, ...DARK_ONLY]],
] as const)(
  "every pair in the %s theme has the contrast the spec gives",
  (theme, pairs) => {
    const failures = pairs
      .map(([front, back, needed]) => {
        const got = contrast(color(theme, front), color(theme, back));
        return got + 0.05 >= needed
          ? null
          : `${front} on ${back}: ${got.toFixed(2)} < ${needed}`;
      })
      .filter(Boolean);
    expect(failures).toEqual([]);
  },
);

test("the brand's bright colors are the same in both themes", () => {
  for (const name of [
    "--sea-green",
    "--marigold",
    "--coral",
    "--cerulean",
    "--raspberry",
    "--slate",
  ]) {
    expect(palette.dark[name], name).toBeUndefined();
  }
});
