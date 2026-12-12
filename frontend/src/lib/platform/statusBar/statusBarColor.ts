/**
 * Works out the colour painted at a point of the screen from the elements stacked there, so
 * the phone's status bar (`theme-color`) can match the top of the current page.
 */

export interface Rgba {
  red: number;
  green: number;
  blue: number;
  alpha: number;
}

/** The parts of a computed style that paint a background. */
export interface BackgroundStyle {
  backgroundColor: string;
  backgroundImage: string;
}

const COLOR_FUNCTION = /rgba?\(([^)]+)\)/g;
const OPAQUE = 0.99;

/** Reads `rgb(…)` / `rgba(…)` as getComputedStyle returns them; `null` for anything else. */
export function parseRgb(value: string): Rgba | null {
  const match = /^rgba?\(([^)]+)\)$/.exec(value.trim());
  if (!match?.[1]) return null;
  const parts = match[1]
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  const [red, green, blue, alpha = 1] = parts;
  if (red === undefined || green === undefined || blue === undefined) return null;
  if (parts.some(Number.isNaN)) return null;
  return { red, green, blue, alpha };
}

/** Reads a `#rgb` / `#rrggbb` colour (the design tokens); `null` for anything else. */
export function parseHex(value: string): Rgba | null {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(value.trim())?.[1];
  if (!hex) return null;
  const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex;
  const channel = (index: number) => parseInt(full.slice(index, index + 2), 16);
  return { red: channel(0), green: channel(2), blue: channel(4), alpha: 1 };
}

/** The colour at the top of a CSS gradient: its first stop, or its last for "to top". */
export function gradientTopColor(backgroundImage: string): Rgba | null {
  if (!backgroundImage.includes('gradient(')) return null;
  const stops = [...backgroundImage.matchAll(COLOR_FUNCTION)].map((match) => match[0]);
  const stop = /\bto top\b/.test(backgroundImage) ? stops.at(-1) : stops[0];
  return stop ? parseRgb(stop) : null;
}

function layerColor(style: BackgroundStyle): Rgba | null {
  const color = gradientTopColor(style.backgroundImage) ?? parseRgb(style.backgroundColor);
  return color && color.alpha > 0 ? color : null;
}

/** Paints `top` over an opaque `bottom`. */
function blend(top: Rgba, bottom: Rgba): Rgba {
  const mix = (over: number, under: number) =>
    Math.round(over * top.alpha + under * (1 - top.alpha));
  return {
    red: mix(top.red, bottom.red),
    green: mix(top.green, bottom.green),
    blue: mix(top.blue, bottom.blue),
    alpha: 1,
  };
}

/**
 * The colour seen through `layers`, topmost first (as `document.elementsFromPoint` lists
 * them). Transparent layers are skipped, see-through ones are blended over what is below;
 * `fallback` (the page background) shows when no layer is opaque.
 */
export function visibleColor(layers: readonly BackgroundStyle[], fallback: Rgba): Rgba {
  const seeThrough: Rgba[] = [];
  let result = fallback;
  for (const layer of layers) {
    const color = layerColor(layer);
    if (!color) continue;
    if (color.alpha >= OPAQUE) {
      result = { ...color, alpha: 1 };
      break;
    }
    seeThrough.push(color);
  }
  for (const color of seeThrough.reverse()) result = blend(color, result);
  return result;
}

const hexByte = (value: number) =>
  Math.min(255, Math.max(0, Math.round(value)))
    .toString(16)
    .padStart(2, '0');

export function toHex({ red, green, blue }: Rgba): string {
  return `#${hexByte(red)}${hexByte(green)}${hexByte(blue)}`;
}
