import type { Page } from "@playwright/test";

export interface Unreadable {
  text: string;
  contrast: number;
  needed: number;
  foreground: string;
  background: string;
}

/**
 * Measure every piece of visible text on the screen against the nearest opaque background
 * behind it (R65). Returns the text that is under 4.5:1, or 3:1 for large text.
 * `known` lists text that is a false positive, each with the reason, rather than switching
 * the check off.
 */
export async function unreadableText(
  page: Page,
  known: Record<string, string> = {},
): Promise<Unreadable[]> {
  const found = await page.evaluate(() => {
    type Rgba = [number, number, number, number];
    const parse = (value: string): Rgba => {
      const m = value.match(/rgba?\(([^)]+)\)/);
      if (!m) return [0, 0, 0, 0];
      const p = m[1]
        .split(/[ ,/]+/)
        .filter(Boolean)
        .map(Number);
      return [p[0], p[1], p[2], p[3] ?? 1];
    };
    const over = (top: Rgba, bottom: Rgba): Rgba => {
      const a = top[3] + bottom[3] * (1 - top[3]);
      const mix = (i: number) =>
        (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / (a || 1);
      return [mix(0), mix(1), mix(2), a];
    };
    const lum = ([r, g, b]: Rgba) => {
      const c = [r, g, b].map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = (a: Rgba, b: Rgba) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    const backdrop = (el: Element): Rgba => {
      let colour: Rgba = [0, 0, 0, 0];
      for (let node: Element | null = el; node; node = node.parentElement) {
        colour = over(colour, parse(getComputedStyle(node).backgroundColor));
        if (colour[3] >= 0.99) return colour;
      }
      return over(colour, [255, 255, 255, 1]);
    };
    const out: Unreadable[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node.textContent ?? "").trim();
      const el = node.parentElement;
      if (!text || !el || ["SCRIPT", "STYLE", "OPTION"].includes(el.tagName)) continue;
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (box.width === 0 || box.height === 0) continue;
      if (style.visibility === "hidden" || style.display === "none") continue;
      if (el.closest(".visually-hidden, [hidden], [inert]")) continue;
      const opacity = Number(style.opacity);
      // Text in a chart sits on shapes, not backgrounds; the stage pairs are in palette.test.ts.
      if (el instanceof SVGElement) continue;
      // Disabled controls are exempt from contrast rules.
      if (el.closest(":disabled")) continue;
      const fore = parse(style.color);
      const back = backdrop(el);
      const foreground = over([fore[0], fore[1], fore[2], fore[3] * opacity], back);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const needed = large ? 3 : 4.5;
      const contrast = ratio(foreground, back);
      if (contrast < needed) {
        out.push({
          text: text.slice(0, 60),
          contrast: Math.round(contrast * 100) / 100,
          needed,
          foreground: `rgb(${foreground.slice(0, 3).map(Math.round)})`,
          background: `rgb(${back.slice(0, 3).map(Math.round)})`,
        });
      }
    }
    return out;
  });
  return found.filter((item) => !Object.keys(known).some((text) => item.text.includes(text)));
}
