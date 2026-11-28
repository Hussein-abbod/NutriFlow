/** Angles are in degrees, clockwise from 12 o'clock. */
export interface Point {
  x: number;
  y: number;
}

/** The gauges sweep 270°, open at the bottom. */
export const GAUGE_START = -135;
export const GAUGE_END = 135;
/** How long the rings and numbers take to glide to a new value. */
export const GAUGE_ANIMATION_MS = 650;

const round2 = (value: number) => Math.round(value * 100) / 100;

export function polarPoint(cx: number, cy: number, radius: number, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180;
  return { x: round2(cx + radius * Math.sin(radians)), y: round2(cy - radius * Math.cos(radians)) };
}

/** The angle for `progress` (0–1) along the sweep. */
export function angleAt(progress: number): number {
  return GAUGE_START + (GAUGE_END - GAUGE_START) * Math.min(1, Math.max(0, progress));
}

/** SVG path of a clockwise arc; empty when the arc is too short to draw. */
export function arcPath(cx: number, cy: number, radius: number, from: number, to: number): string {
  if (to - from < 0.5) return '';
  const start = polarPoint(cx, cy, radius, from);
  const end = polarPoint(cx, cy, radius, to);
  const largeArc = to - from > 180 ? 1 : 0;
  return `M${start.x} ${start.y}A${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

/**
 * Radial tick marks `first..last` (inclusive) of `count + 1` evenly spaced over the sweep,
 * from `inner` to `outer` radius, as one SVG path.
 */
export function tickPath(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  count: number,
  first: number,
  last: number,
): string {
  let path = '';
  for (let index = Math.max(0, first); index <= Math.min(count, last); index++) {
    const angle = angleAt(index / count);
    const from = polarPoint(cx, cy, inner, angle);
    const to = polarPoint(cx, cy, outer, angle);
    path += `M${from.x} ${from.y}L${to.x} ${to.y}`;
  }
  return path;
}
