import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const SRC = path.resolve(import.meta.dirname, "..");
// The palette and its CSS mirror are the only files that hold a color (R65).
const ALLOWED = new Set(["lib/palette.ts", "styles/tokens.css"]);
const COLOR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/;

function files(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const full = path.join(folder, name);
    if (statSync(full).isDirectory()) return files(full);
    return /\.(tsx?|css)$/.test(name) ? [full] : [];
  });
}

test("no hex or rgb color is left in src/ outside the palette and its CSS", () => {
  const found: string[] = [];
  for (const file of files(SRC)) {
    const relative = path.relative(SRC, file).split(path.sep).join("/");
    if (ALLOWED.has(relative) || /\.test\.tsx?$/.test(relative)) continue;
    readFileSync(file, "utf-8")
      .split("\n")
      .forEach((line, index) => {
        // A fragment link such as "#root" isn't a color; a hex color is followed by non-word text.
        if (COLOR.test(line))
          found.push(`${relative}:${index + 1}: ${line.trim()}`);
      });
  }
  expect(found).toEqual([]);
});
