export const { sin, cos, PI, min, max, abs, hypot, atan2, sqrt, exp, floor } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Smooth step from 0 at `a` to 1 at `b`. Works with a > b too. */
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** The short way round from one angle to another. */
export const angleTo = (from, to) => { let d = (to - from) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return d; };

/** A repeatable random source, so both iPads grow the same island. */
export function random(seed) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, range: (a, b) => a + (b - a) * next(), pick: (list) => list[floor(next() * list.length)] };
}

const hash = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth value noise, 0 to 1. */
export function noise(x, z) {
  const i = floor(x), j = floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}
