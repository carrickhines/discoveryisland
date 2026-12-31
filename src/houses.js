// Houses the mayors build themselves. Each goes up in four steps, and you can walk in and sleep.
import * as THREE from '../vendor/three.module.js';
import { Kit, paint, seeThrough, post, block, ball, cone } from './kit.js';
import { sin, cos, PI, hypot, atan2, floor, max, abs, random } from './util.js';
import { heightAt } from './terrain.js';
import { addSolid, decks, LAMPS } from './scenery.js';

/** Where a house can go. `q` is which way the door looks: 0 south, 1 east, 2 north, 3 west. */
export const PLOTS = [
  { id: 'p1', x: -13, z: -23, q: 0 }, { id: 'p2', x: 5, z: -31, q: 0 }, { id: 'p3', x: 30, z: -27, q: 3 }, { id: 'p4', x: -28, z: 27, q: 1 }, { id: 'p5', x: 10, z: 45, q: 2 },
];
export const WALLS = ['#b9ab92', '#8fa6b5', '#9bb08a', '#c99a86'], ROOFS = ['#46566c', '#8a4a3c', '#5f7350', '#a88642'];
const FT = 0.3048, HIGH = 2.6, DOOR = 1.7, wood = '#4a3a30';

for (const p of PLOTS) { p.turn = p.q * PI / 2; p.s = Math.round(sin(p.turn)); p.c = Math.round(cos(p.turn)); let y = -99; for (let a = -3.6; a <= 3.6; a += 1.2) for (let b = -3.6; b <= 3.6; b += 1.2) y = max(y, heightAt(p.x + a, p.z + b)); p.y = y + 0.1;
  p.out = (lx, lz) => [p.x + lx * p.c + lz * p.s, p.z - lx * p.s + lz * p.c]; const [fx, fz] = p.out(0, 6); p.front = { x: fx, z: fz }; }

export function makeHouses(scene) {
  const skin = seeThrough(paint), glowSkin = seeThrough(new THREE.MeshBasicMaterial({ vertexColors: true })), state = {};
  for (const p of PLOTS) state[p.id] = { p, group: new THREE.Group(), stage: -1, solid: [0, 0, 0, 0, 0] }, scene.add(state[p.id].group);

  function wall(k, put, len, holes, color) { // a wall with holes in it: [middle, width, bottom, top]
    let u = -len / 2; for (const [c, w, a, b] of [...holes].sort((m, n) => m[0] - n[0])) { const l = c - w / 2, r = c + w / 2; if (l > u) put(k, (u + l) / 2, HIGH / 2, l - u, HIGH, color); if (a > 0) put(k, c, a / 2, w, a, color); if (b < HIGH) put(k, c, (b + HIGH) / 2, w, HIGH - b, color); put(k, l, (a + b) / 2, 0.1, b - a + 0.1, wood, 0.06); put(k, r, (a + b) / 2, 0.1, b - a + 0.1, wood, 0.06); put(k, c, b, w + 0.1, 0.1, wood, 0.06); if (a > 0) put(k, c, a, w + 0.1, 0.1, wood, 0.06); u = r; }
    if (u < len / 2) put(k, (u + len / 2) / 2, HIGH / 2, len / 2 - u, HIGH, color);
  }
  function build(h, rec) {
    const { p, group: g } = h; for (const m of [...g.children]) { g.remove(m); m.geometry.dispose(); } if (h.lamp) { LAMPS.splice(LAMPS.indexOf(h.lamp), 1); h.lamp = null; } h.roof = null; h.rec = rec; h.stage = rec ? rec.stage : 0;
    const kit = () => new Kit().at(p.x, p.y, p.z, p.turn), cube = block.cube;
    if (!rec) { // an empty plot: stakes, rope and a sign
      const k = kit(); for (const [a, b] of [[-3, -3.4], [3, -3.4], [3, 3.4], [-3, 3.4]]) k.add(post(0.05, 0.07, 0.9, 6), '#8a5a3a', [a, 0.3, b]); for (const s of [-1, 1]) k.add(post(0.02, 0.02, 6.8, 4), '#d8c9a8', [s * 3, 0.6, 0], 1, [PI / 2, 0, 0]).add(post(0.02, 0.02, 6, 4), '#d8c9a8', [0, 0.6, s * 3.4], 1, [0, 0, PI / 2]);
      k.add(post(0.06, 0.08, 1.4, 7), '#8a5a3a', [1.6, 0.5, 4.2]).add(block(1.1, 0.7, 0.09), '#26343a', [1.6, 1.25, 4.24]).add(cone(0.36, 0.26, 4), '#e2b659', [1.6, 1.4, 4.3], [1, 1, 0.1], [0, PI / 4, 0]).add(block(0.34, 0.24, 0.03, 0.01), '#e2b659', [1.6, 1.15, 4.3]); k.mesh(g); return; }
    const W = rec.w * FT, D = rec.d * FT, R = random(p.x * 31 + p.z + 999), tone = (c, a = 0.88, b = 1.1) => '#' + new THREE.Color(c).multiplyScalar(R.range(a, b)).getHexString(), wallC = WALLS[rec.wall] || WALLS[0], roofC = ROOFS[rec.roof] || ROOFS[0]; h.W = W; h.D = D;
    const k = kit(); k.add(cube, '#5f656d', [0, -0.6, 0], [W + 0.5, 1.12, D + 0.5]).add(cube, '#6d727a', [0, -0.18, D / 2 + 0.6], [2, 0.18, 0.7]);   // footing and step
    if (rec.stage < 1) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.add(post(0.05, 0.07, 1.1, 6), '#8a5a3a', [a * W / 2, 0.4, b * D / 2]); k.mesh(g); solids(h); return; }
    const n = floor(W / 0.36); for (let i = 0; i < n; i++) k.add(cube, tone('#a47a52'), [-W / 2 + (i + 0.5) * W / n, -0.01, 0], [W / n - 0.025, 0.08, D]); k.mesh(g);
    if (rec.stage >= 2) { const m = kit(), T = 0.18, win = [0, 1.15, 0.95, 1.95];
      const x = (z) => (q, u, y, su, sy, c, more = 0) => q.add(cube, c, [u, y, z], [su, sy, T + more]), z = (xx) => (q, u, y, su, sy, c, more = 0) => q.add(cube, c, [xx, y, u], [T + more, sy, su]);
      wall(m, x(D / 2), W, [[0, DOOR, 0, 2.15], [-W / 2 + 0.95, 0.8, 1, 1.9], [W / 2 - 0.95, 0.8, 1, 1.9]], wallC); wall(m, x(-D / 2), W, [win], wallC); for (const s of [-1, 1]) wall(m, z(s * W / 2), D, [[-D * 0.2, 1.15, 0.95, 1.95], [D * 0.24, 1.15, 0.95, 1.95]], wallC);
      for (const a of [-1, 1]) for (const b of [-1, 1]) m.add(cube, wood, [a * W / 2, HIGH / 2, b * D / 2], [0.28, HIGH, 0.28]); const w = m.mesh(g, true, skin); w.receiveShadow = true; }
    if (rec.stage >= 3) { const r = kit(), rise = W * 0.42, hw = W / 2 + 0.45, slope = atan2(rise, hw), len = hypot(rise, hw), rows = 7, cols = 6;
      for (const s of [1, -1]) { const t = new THREE.Shape(); t.moveTo(-W / 2, HIGH); t.lineTo(W / 2, HIGH); t.lineTo(0, HIGH + rise * (W / 2) / hw); for (const f of [0, PI]) r.add(new THREE.ShapeGeometry(t), wallC, [0, 0, s * D / 2 + (f ? -0.02 : 0.02)], 1, [0, f, 0]);
        for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const q = (i + 0.55) / rows; r.add(cube, tone(roofC, 0.82, 1.14), [s * q * hw, HIGH + rise * (1 - q) + 0.07, (j - (cols - 1) / 2) * (D + 1) / cols], [len / rows * 1.22, 0.11, (D + 1) / cols - 0.03], [0, 0, -s * slope]); }
        for (const e of [1, -1]) r.add(cube, wood, [s * hw / 2, HIGH + rise / 2 + 0.02, e * (D / 2 + 0.5)], [len, 0.2, 0.1], [0, 0, -s * slope]); }
      r.add(cube, '#2f3947', [0, HIGH + rise + 0.08, 0], [0.32, 0.18, D + 1.1]).add(cube, '#6d727a', [W * 0.3, HIGH + rise * 0.7, -D * 0.3], [0.7, rise * 1.2, 0.7]); h.roof = r.mesh(g, true, skin); }
    if (rec.stage >= 4) { const f = kit(), l = kit(), bx = -W / 2 + 0.85, bz = -D / 2 + 1.25;
      f.add(cube, '#7a5438', [bx, 0.25, bz], [1.16, 0.28, 2.1]).add(cube, '#7a5438', [bx, 0.55, bz - 1.02], [1.16, 0.95, 0.12]).add(block(1.04, 0.2, 1.9, 0.07), '#efe6d2', [bx, 0.47, bz + 0.02]).add(block(1.08, 0.2, 1.1, 0.07), rec.by === 'red' ? '#a8443b' : '#35618c', [bx, 0.53, bz + 0.42]).add(block(0.72, 0.18, 0.36, 0.08), '#ffffff', [bx, 0.62, bz - 0.68]);
      const hx = W / 2 - 0.55; f.add(cube, '#6d727a', [hx, 0.7, -D * 0.3], [0.9, 1.4, 1.5]).add(cube, '#7b8087', [hx, 1.9, -D * 0.3], [0.7, 1.5, 0.9]).add(cube, '#1c1a19', [hx - 0.38, 0.45, -D * 0.3], [0.2, 0.7, 0.8]); l.add(cone(0.2, 0.5, 7), '#ffb02e', [hx - 0.5, 0.35, -D * 0.3]).add(cone(0.13, 0.32, 7), '#ffe08a', [hx - 0.6, 0.27, -D * 0.3 + 0.14]);
      f.add(post(1.05, 1.05, 0.03, 20), rec.by === 'red' ? '#7a3f3a' : '#3b5a78', [0, 0.05, 0.3]).add(post(0.72, 0.72, 0.032, 20), '#d8c9a8', [0, 0.053, 0.3]); const tx = W / 2 - 1, tz = D * 0.27; f.add(post(0.55, 0.55, 0.08, 14), '#a47a52', [tx, 0.72, tz]).add(post(0.08, 0.14, 0.7, 8), '#7a5438', [tx, 0.36, tz]).add(post(0.24, 0.24, 0.42, 10), '#7a5438', [tx - 0.75, 0.24, tz + 0.2]).add(ball, '#d9574f', [tx + 0.1, 0.83, tz], 0.09).add(ball, '#7ca05a', [tx - 0.08, 0.83, tz + 0.1], 0.09);
      f.add(cube, '#7a5438', [-W / 2 + 0.4, 0.32, D * 0.3], [0.55, 0.55, 0.95]).add(cube, '#d3a94c', [-W / 2 + 0.68, 0.36, D * 0.3], [0.03, 0.14, 0.14]).add(cube, wood, [W * 0.12, 1.75, -D / 2 + 0.2], [1.1, 0.07, 0.24]); f.mesh(g, true, skin);
      for (const s of [-1, 1]) for (const c of [-D * 0.2, D * 0.24]) l.add(cube, '#ffc36b', [s * W / 2, 1.45, c], [0.05, 0.96, 1.1]); for (const s of [-1, 1]) l.add(cube, '#ffc36b', [s * (W / 2 - 0.95), 1.45, D / 2], [0.76, 0.86, 0.05]); l.add(cube, '#ffc36b', [0, 1.45, -D / 2], [1.1, 0.96, 0.05]); l.mesh(g, false, glowSkin);
      const [lx, lz] = p.out(W * 0.1, -D * 0.15); h.lamp = [lx, p.y + 1.5, lz, 1.6]; LAMPS.push(h.lamp); const [x, z] = p.out(bx, bz), [fx, fz] = p.out(bx, bz + 0.86), [sx, sz] = p.out(bx + 1.25, bz + 0.4); h.bed = { x, z, feet: { x: fx, y: p.y + 0.62, z: fz }, stand: { x: sx, z: sz }, yaw: p.turn }; } else h.bed = null;
    solids(h);
  }
  /** Walls are rows of thin posts. The camera looks through them, so they do not push it. */
  function solids(h) {
    const { p, W, D, stage } = h, add = (lx, lz, r, tall) => { const [x, z] = p.out(lx, lz); addSolid({ x, z, r, h: tall, y: p.y, thin: true }); };
    if (stage >= 1 && !h.solid[1]) { h.solid[1] = 1; const a = (p.q % 2 ? D : W) / 2 + 0.2, b = (p.q % 2 ? W : D) / 2 + 0.2; decks.push({ x0: p.x - a, x1: p.x + a, z0: p.z - b, z1: p.z + b, y: p.y + 0.03 }); const [sx, sz] = p.out(0, D / 2 + 0.6), u = p.q % 2 ? 0.35 : 1, v = p.q % 2 ? 1 : 0.35; decks.push({ x0: sx - u, x1: sx + u, z0: sz - v, z1: sz + v, y: p.y - 0.09 }); }
    if (stage >= 2 && !h.solid[2]) { h.solid[2] = 1; const row = (n, at) => { for (let i = 0; i <= n; i++) at(i / n); }; for (const s of [-1, 1]) { row(floor(D / 0.34), (t) => add(s * W / 2, -D / 2 + t * D, 0.13, HIGH)); row(floor(W / 0.34), (t) => { const x = -W / 2 + t * W; if (s < 0 || abs(x) > DOOR / 2 + 0.12) add(x, s * D / 2, 0.13, HIGH); }); } }
    if (stage >= 4 && !h.solid[4]) { h.solid[4] = 1; const bx = -W / 2 + 0.85, bz = -D / 2 + 1.25; for (const d of [-0.7, 0, 0.7]) add(bx, bz + d, 0.5, 0.7); add(W / 2 - 0.55, -D * 0.3, 0.7, 2); add(W / 2 - 1, D * 0.27, 0.5, 0.8); add(-W / 2 + 0.4, D * 0.3, 0.42, 0.7); }
  }
  return { state, glow: glowSkin,
    set(id, rec) { build(state[id], rec); },
    /** The house around a spot, if there is one with walls. */
    inside(x, z) { for (const id in state) { const h = state[id], p = h.p; if (h.stage < 2) continue; const dx = x - p.x, dz = z - p.z, lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c; if (abs(lx) < h.W / 2 && abs(lz) < h.D / 2) return h; } return null; },
    update(here) { for (const id in state) { const h = state[id]; if (h.roof) h.roof.visible = h !== here; } } };
}
