// Sculpts the cast and writes models/cast.bin. Run it only when a character changes:
//   node tools/sculpt.mjs
// Each character is a set of smooth shapes (signed distances) turned into light meshes,
// one per moving part, each stored around its own joint.
import fs from 'fs';
const { sin, cos, PI, min, max, abs, hypot, atan2, floor, pow, exp } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const hs = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, z) => { const i = floor(x), j = floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hs(i, j), hs(i + 1, j), a), lerp(hs(i, j + 1), hs(i + 1, j + 1), a), b); };
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixc = (a, b, t) => { a = typeof a === 'string' ? hex(a) : a; b = typeof b === 'string' ? hex(b) : b; return a.map((v, i) => lerp(v, b[i], t)); };
const shade = (c, f) => (typeof c === 'string' ? hex(c) : c).map((v) => v * f);

/* ---------- shapes ---------- */
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const cap = (a, b, ra, rb = ra) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz || 1e-9; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / l2); return hypot(px - bx * t, py - by * t, pz - bz * t) - lerp(ra, rb, t); }; };
const ell = (c, r) => (x, y, z) => { const a = x - c[0], b = y - c[1], d = z - c[2], k0 = hypot(a / r[0], b / r[1], d / r[2]), k1 = hypot(a / r[0] ** 2, b / r[1] ** 2, d / r[2] ** 2); return k1 < 1e-9 ? -min(...r) : k0 * (k0 - 1) / k1; };
const drum = (cx, cz, y0, y1, a0, b0, a1, b1, rd = 0.01, fold) => (x, y, z) => { const t = clamp((y - y0) / (y1 - y0)), a = lerp(a0, a1, t), b = lerp(b0, b1, t), X = x - cx, Z = z - cz; let d = (hypot(X / a, Z / b) - 1) * min(a, b); if (fold) d += fold(atan2(Z, X), t, y); const v = max(y0 + rd - y, y - y1 + rd), dd = d + rd; return min(max(dd, v), 0) + hypot(max(dd, 0), max(v, 0)) - rd; };
const box = (c, h, r = 0.01, ry = 0, rx = 0) => { const C = cos(-ry), S = sin(-ry), Cx = cos(-rx), Sx = sin(-rx); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const X = x * C + z * S, Z0 = -x * S + z * C, Y = y * Cx - Z0 * Sx, Z = y * Sx + Z0 * Cx; const a = abs(X) - h[0] + r, b = abs(Y) - h[1] + r, d = abs(Z) - h[2] + r; return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r; }; };
const tor = (c, R, r, sq = [1, 1], tilt = 0) => { const C = cos(tilt), S = sin(tilt); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const Y = y * C - z * S, Z = y * S + z * C; return hypot((hypot(x / sq[0], Z / sq[1]) - R) * min(...sq), Y) - r; }; };

/* ---------- shapes to mesh ---------- */
const STEP = 5;
const field = (g) => (x, y, z) => { let d = 1e9; for (const p of g.p) d = smin(d, p(x, y, z), g.k || 0.001); if (g.cut) for (const c of g.cut) d = max(d, -c(x, y, z)); if (g.disp) d += g.disp(x, y, z); return d; };
function mesh(groups, bounds, res, pivot) {
  const [X0, Y0, Z0, X1, Y1, Z1] = bounds, out = { p: [], n: [], c: [], i: [] }, fields = groups.map(field);
  groups.forEach((g, gi) => {
    const f = fields[gi], r = g.res || res, near = [], n = [X1 - X0, Y1 - Y0, Z1 - Z0].map((v) => Math.ceil(v / r)); let lo = [1e9, 1e9, 1e9], hi = [-1, -1, -1];
    for (let l = 0; l < n[2]; l += STEP) for (let j = 0; j < n[1]; j += STEP) for (let i = 0; i < n[0]; i += STEP) if (abs(f(X0 + (i + STEP / 2) * r, Y0 + (j + STEP / 2) * r, Z0 + (l + STEP / 2) * r)) < STEP * r * 2.4) { near.push([i, j, l]);[i, j, l].forEach((v, k) => { lo[k] = min(lo[k], v); hi[k] = max(hi[k], v); }); }
    if (!near.length) return; lo = lo.map((v) => v - 1); const [nx, ny, nz] = hi.map((v, k) => v - lo[k] + STEP + 1), [x0, y0, z0] = [X0 + lo[0] * r, Y0 + lo[1] * r, Z0 + lo[2] * r], G = new Float32Array((nx + 1) * (ny + 1) * (nz + 1)).fill(NaN), at = (i, j, l) => (l * (ny + 1) + j) * (nx + 1) + i;
    for (const [i, j, l] of near) for (let c = l - lo[2]; c <= l - lo[2] + STEP; c++) for (let b = j - lo[1]; b <= j - lo[1] + STEP; b++) for (let a = i - lo[0]; a <= i - lo[0] + STEP; a++) { const q = at(a, b, c); if (G[q] !== G[q]) G[q] = f(x0 + a * r, y0 + b * r, z0 + c * r); }
    const id = new Int32Array(G.length).fill(-1), V = [], N = [], C = [], hidden = [], col = typeof g.c === 'function' ? g.c : ((c) => () => c)(hex(g.c));
    for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const q = []; let s = 0; for (let c = 0; c < 8; c++) { const w = G[at(i + (c & 1), j + (c >> 1 & 1), l + (c >> 2))]; if (w !== w) { s = -9; break; } q.push(w); if (w < 0) s++; } if (s <= 0 || s === 8) continue;
      let k = 0, X = 0, Y = 0, Z = 0; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) { if (a & b) continue; const e = a | b; if (q[a] < 0 === q[e] < 0) continue; const t = q[a] / (q[a] - q[e]); X += (a & 1) + (b === 1 ? t : 0); Y += (a >> 1 & 1) + (b === 2 ? t : 0); Z += (a >> 2) + (b === 4 ? t : 0); k++; }
      const x = x0 + (i + X / k) * r, y = y0 + (j + Y / k) * r, z = z0 + (l + Z / k) * r, e = r * 0.4, gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), L = hypot(gx, gy, gz) || 1;
      id[at(i, j, l)] = V.length; V.push([x - pivot[0], y - pivot[1], z - pivot[2]]); N.push([gx / L, gy / L, gz / L]); C.push(col(x, y, z)); hidden.push(fields.some((o, k) => k !== gi && o(x, y, z) < -r * 0.45));
    }
    const base = out.p.length, tri = (a, b, c) => { if (!(hidden[a] && hidden[b] && hidden[c])) out.i.push(base + a, base + b, base + c); };
    const quad = (a, b, c, d, fl) => { if (min(a, b, c, d) < 0) return; if (fl) { tri(a, b, c); tri(a, c, d); } else { tri(a, c, b); tri(a, d, c); } };
    for (let l = 1; l < nz; l++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { const g0 = G[at(i, j, l)]; if (g0 !== g0) continue; const a = g0 < 0, v = (I, J, K) => id[at(I, J, K)];
      if (a !== G[at(i + 1, j, l)] < 0) quad(v(i, j - 1, l - 1), v(i, j, l - 1), v(i, j, l), v(i, j - 1, l), a); if (a !== G[at(i, j + 1, l)] < 0) quad(v(i - 1, j, l - 1), v(i - 1, j, l), v(i, j, l), v(i, j, l - 1), a); if (a !== G[at(i, j, l + 1)] < 0) quad(v(i - 1, j - 1, l), v(i, j - 1, l), v(i, j, l), v(i - 1, j, l), a); }
    out.p.push(...V); out.n.push(...N); out.c.push(...C);
  });
  const used = new Map(), r = { p: [], n: [], c: [], i: [] }; for (const i of out.i) { if (!used.has(i)) { used.set(i, r.p.length); r.p.push(out.p[i]); r.n.push(out.n[i]); r.c.push(out.c[i]); } r.i.push(used.get(i)); } return r;
}

const parts = [];
/** `draw(add, part)` collects shapes; `part(name)` says which moving part the next ones belong to. */
function character(name, joints, res, bounds, draw) {
  const bag = {}; let now = 'body'; draw((c, k, p, x = {}) => (bag[now] ||= []).push({ c, k, p, ...x }), (n) => { now = n; });
  for (const n in bag) { const m = mesh(bag[n], bounds, res[n] || res.all, joints[n]); parts.push({ name: `${name}.${n}`, joint: joints[n], ...m }); console.log(`${name}.${n}`.padEnd(20), m.i.length / 3, 'triangles'); }
}

/* ---------- the mayors: young adventurers, 1.6 m tall ---------- */
const MAYOR = { body: [0, 0.9, 0], head: [0, 1.42, 0], armR: [0.172, 1.27, 0], armL: [-0.172, 1.27, 0], foreR: [0.205, 1.04, 0], foreL: [-0.205, 1.04, 0], legR: [0.078, 0.84, 0], legL: [-0.078, 0.84, 0], shinR: [0.085, 0.46, 0], shinL: [-0.085, 0.46, 0], lantern: [0, 0.32, 0] };
function mayor(name, o) {
  character(name, MAYOR, { all: 0.024, head: 0.013, body: 0.0225, foreR: 0.02, foreL: 0.02, lantern: 0.015 }, [-0.45, -0.02, -0.42, 0.45, 1.95, 0.42], (add, part) => {
    const H = 1.555;
    for (const s of [1, -1]) {
      const S = s > 0 ? 'R' : 'L', hip = [0.076 * s, 0.84, 0], knee = [0.085 * s, 0.46, 0.006], foot = [0.088 * s, 0.09, -0.006];
      part(`leg${S}`); add(o.trousers, 0.03, [cap(hip, knee, 0.083, 0.061)]);
      part(`shin${S}`); add(o.trousers, 0.03, [cap(knee, [0.087 * s, 0.24, 0], 0.061, 0.052)]);
      add(o.boots, 0.035, [cap([0.087 * s, 0.33, 0], foot, 0.068, 0.054), cap([0.088 * s, 0.052, -0.01], [0.105 * s, 0.045, 0.13], 0.05, 0.045)], { cut: [box([0.09 * s, -0.1, 0], [0.4, 0.1, 0.4], 0)] }); add(o.dark, 0.01, [drum(0.087 * s, 0, 0.3, 0.355, 0.078, 0.078, 0.083, 0.083, 0.012)]);
      const a = [0.172 * s, 1.27, 0], b = [0.205 * s, 1.04, 0], c = [0.21 * s, 0.86, 0.012];
      part(`arm${S}`); add(o.coat, 0.03, [cap(a, b, 0.064, 0.052)]); if (o.pad && s > 0) add(o.pad, 0.02, [ell([0.172, 1.3, 0], [0.084, 0.06, 0.084])]);
      part(`fore${S}`); add(o.coat, 0.03, [cap(b, c, 0.052, 0.045)]); add(o.trim, 0.01, [cap([0.2095 * s, 0.905, 0.009], [0.21 * s, 0.862, 0.012], 0.053, 0.056)]); add(o.glove || o.skin, 0.018, [cap([0.21 * s, 0.845, 0.014], [0.21 * s, 0.8, 0.018], 0.034, 0.036), cap([0.21 * s, 0.8, 0.018], [0.208 * s, 0.77, 0.026], 0.034, 0.026), cap([0.205 * s, 0.825, 0.025], [0.185 * s, 0.795, 0.05], 0.016, 0.013)]);
    }
    part('body'); const fold = (a, t) => 0.012 * (1 - t) * sin(a * 9 + 1.3), split = [(x, y, z) => max(abs(x) - 0.018 - (0.95 - y) * 0.13, y - 0.9, -z)];
    add(o.coat, 0.05, [ell([0, 1.2, -0.005], [0.165, 0.17, 0.115]), ell([0, 1.02, 0], [0.135, 0.16, 0.1]), cap([0.1, 1.3, -0.005], [-0.1, 1.3, -0.005], 0.062)]);
    add(o.coat, 0.02, [drum(0, 0, o.hem, 0.98, o.flare + 0.02, o.flare, 0.128, 0.098, 0.014, fold)], { cut: split }); add(o.trim, 0.004, [drum(0, 0, o.hem - 0.006, o.hem + 0.034, o.flare + 0.028, o.flare + 0.008, o.flare + 0.025, o.flare + 0.005, 0.01, (a) => 0.012 * sin(a * 9 + 1.3))], { cut: split });
    add(o.shirt, 0.02, [ell([0, 1.2, 0.048], [0.05, 0.19, 0.08])]); add('#5c3e2a', 0.004, [drum(0, 0, 0.94, 1, 0.15, 0.117, 0.15, 0.117, 0.014)]); add('#d3a94c', 0.004, [box([0, 0.97, 0.12], [0.032, 0.034, 0.014], 0.008)]);
    add(o.scarf, 0.03, [tor([0, 1.385, -0.004], 0.068, 0.031, [1.05, 1], 0.16), tor([0, 1.35, 0.004], 0.09, 0.034, [1.12, 1], 0.2)], { disp: (x, y, z) => 0.004 * sin(atan2(x, z) * 11 + y * 70) }); add(o.scarf, 0.02, [cap([-0.05, 1.35, 0.105], [-0.085, 1.23, 0.13], 0.034, 0.036), cap([-0.085, 1.23, 0.13], [-0.1, 1.23 - 0.16 * o.tail, 0.125], 0.036, 0.042)]);
    const P = [[0.13, 1.31, 0.075], [0.06, 1.22, 0.13], [-0.03, 1.1, 0.137], [-0.12, 0.98, 0.105]]; add('#6b4a32', 0.01, P.slice(1).map((p, i) => cap(P[i], p, 0.019)));
    if (o.satchel) add('#7a5236', 0.01, [box([-0.2, 0.84, -0.03], [0.045, 0.1, 0.11], 0.024, -0.12)]);
    if (o.pouches) for (const s of [1, -1]) { add('#7a5236', 0.004, [box([0.1 * s, 0.9, 0.14], [0.055, 0.062, 0.032], 0.016, 0.5 * s)]); add('#d3a94c', 0.002, [box([0.113 * s, 0.905, 0.168], [0.011, 0.012, 0.009], 0.004, 0.5 * s)]); }
    if (o.bow) { const q = []; for (let i = 0; i <= 8; i++) { const t = i / 4 - 1; q.push([0.27 - 0.5 * (i / 8), 1.52 - 0.85 * (i / 8), -0.16 - 0.1 * (1 - t * t)]); } add('#8a5a3c', 0.01, q.slice(1).map((p, i) => cap(q[i], p, 0.017))); add('#6b4a32', 0.01, [cap([-0.13, 1.02, -0.16], [-0.17, 1.42, -0.19], 0.05, 0.055)]); for (let i = 0; i < 3; i++) add('#e6dcc6', 0.004, [cap([-0.185 + i * 0.026, 1.4, -0.19], [-0.195 + i * 0.03, 1.55, -0.2], 0.011)]); }
    part('head');
    add(o.skin, 0.035, [ell([0, H + 0.04, -0.004], [0.101, 0.112, 0.11]), ell([0, H - 0.028, 0.018], [0.078, 0.084, 0.082]), cap([-0.012, H - 0.092, 0.058], [0.012, H - 0.092, 0.058], 0.024), cap([0, 1.38, -0.005], [0, 1.49, -0.002], 0.045, 0.042)]);
    add(o.skin, 0.012, [cap([0, H + 0.012, 0.1], [0, H - 0.02, 0.115], 0.01, 0.016), ell([0.098, H - 0.002, -0.005], [0.016, 0.028, 0.02]), ell([-0.098, H - 0.002, -0.005], [0.016, 0.028, 0.02])]);
    for (const s of [1, -1]) { add('#efe6d8', 0.003, [ell([s * 0.041, H + 0.009, 0.0885], [0.021, 0.0165, 0.0135])], { res: 0.006 }); add('#1d1714', 0.002, [ell([s * 0.039, H + 0.009, 0.099], [0.0115, 0.014, 0.007])], { res: 0.0045 }); add(o.hair, 0.004, [cap([s * 0.02, H + 0.05, 0.104], [s * 0.045, H + 0.0555, 0.102], 0.0065), cap([s * 0.045, H + 0.0555, 0.102], [s * 0.068, H + 0.044, 0.088], 0.0065, 0.004)], { res: 0.006 }); }
    add('#8c4a3c', 0.004, [cap([-0.03, H - 0.047, 0.0915], [-0.012, H - 0.056, 0.098], 0.004, 0.005), cap([-0.012, H - 0.056, 0.098], [0.012, H - 0.056, 0.098], 0.005), cap([0.012, H - 0.056, 0.098], [0.031, H - 0.045, 0.0905], 0.005, 0.004)], { res: 0.005 });
    add(o.hair, 0.022, [ell([0, H + 0.06, -0.022], [0.108, 0.105, 0.108]), ...o.locks.map(([a, b, ra, rb]) => cap([a[0], H + a[1], a[2]], [b[0], H + b[1], b[2]], ra, rb))], { cut: [ell([0, H - 0.02, 0.085], [0.078, 0.078, 0.062])] });
    if (o.goggles) { add('#6b4a32', 0.004, [drum(0, -0.005, H + 0.072, H + 0.116, 0.116, 0.122, 0.112, 0.118, 0.01)]); for (const s of [1, -1]) { add('#d3a94c', 0.004, [tor([s * 0.043, H + 0.1, 0.114], 0.03, 0.0105, [1, 1], PI / 2 - 0.2)], { res: 0.0075 }); add('#4f93a3', 0.002, [ell([s * 0.043, H + 0.1, 0.112], [0.028, 0.028, 0.012])]); } }
    if (o.lantern) { part('lantern'); add('#3a322c', 0.004, [drum(0, 0, -0.005, 0.02, 0.056, 0.056, 0.056, 0.056, 0.006), drum(0, 0, 0.18, 0.21, 0.056, 0.056, 0.034, 0.034, 0.006), tor([0, 0.255, 0], 0.035, 0.007, [1, 1], PI / 2), ...[0, 1, 2, 3].map((i) => cap([0.046 * cos(i * PI / 2 + 0.7), 0.01, 0.046 * sin(i * PI / 2 + 0.7)], [0.046 * cos(i * PI / 2 + 0.7), 0.19, 0.046 * sin(i * PI / 2 + 0.7)], 0.007))]); }
  });
}
const locksA = [[[-0.09, 0.08, 0.02], [-0.108, -0.03, 0.012], 0.034, 0.014], [[0.09, 0.08, 0.02], [0.108, -0.02, 0.012], 0.034, 0.014], [[-0.06, 0.1, 0.07], [-0.075, 0.045, 0.1], 0.03, 0.012], [[0, 0.115, 0.075], [-0.035, 0.062, 0.108], 0.03, 0.012], [[0.05, 0.11, 0.07], [0.03, 0.065, 0.11], 0.03, 0.011], [[0.075, 0.1, 0.05], [0.085, 0.035, 0.09], 0.03, 0.011], [[0, 0.03, -0.09], [0, -0.09, -0.08], 0.06, 0.03], [[-0.05, 0.03, -0.08], [-0.07, -0.08, -0.06], 0.05, 0.022], [[0.05, 0.03, -0.08], [0.07, -0.08, -0.06], 0.05, 0.022]];
const locksB = [[[-0.05, 0.13, 0.02], [-0.115, 0.115, 0.07], 0.04, 0.013], [[0, 0.14, 0.03], [-0.04, 0.135, 0.13], 0.045, 0.014], [[0.05, 0.13, 0.03], [0.05, 0.115, 0.125], 0.042, 0.013], [[0.08, 0.11, 0.02], [0.12, 0.08, 0.075], 0.036, 0.012], [[-0.09, 0.07, 0], [-0.112, 0, 0.015], 0.03, 0.012], [[0.09, 0.07, 0], [0.112, 0, 0.015], 0.03, 0.012], [[0, 0.13, -0.05], [0.03, 0.18, -0.1], 0.05, 0.014], [[-0.05, 0.12, -0.05], [-0.07, 0.15, -0.12], 0.045, 0.014], [[0, 0.03, -0.09], [0, -0.075, -0.075], 0.055, 0.028]];
mayor('blue', { trousers: '#46505c', boots: '#5a4431', dark: '#3a2a1e', coat: '#35618c', trim: '#c9a45a', shirt: '#d8cfba', skin: '#dba784', hair: '#5a3e2a', scarf: '#d98a3e', tail: 1, hem: 0.56, flare: 0.17, glove: '#6b4c36', satchel: 1, goggles: 1, lantern: 1, locks: locksA });
mayor('red', { trousers: '#4d4448', boots: '#5a4431', dark: '#3a2a1e', coat: '#a8443b', trim: '#c9a45a', shirt: '#cfc8b6', skin: '#d39a74', hair: '#33261f', scarf: '#4fa3a5', tail: 0.7, hem: 0.66, flare: 0.17, pad: '#7a5236', pouches: 1, bow: 1, locks: locksB });

/* ---------- the stonefolk ---------- */
const STONE = { body: [0, 0.4, 0], head: [0, 1.0, 0], armR: [0.36, 0.88, 0], armL: [-0.36, 0.88, 0], legR: [0.14, 0.4, 0], legL: [-0.14, 0.4, 0] };
character('stone', STONE, { all: 0.056, head: 0.037, body: 0.054 }, [-0.75, -0.02, -0.45, 0.75, 1.5, 0.5], (add, part) => {
  const col = (x, y, z) => { const n = noise(x * 9 + 2, y * 9 + z * 7), m = noise(x * 30, y * 30 + z * 21); let c = mixc('#7a8189', '#aab0b4', n * 0.9 + m * 0.25); const up = noise(x * 8 + 6, z * 8 + y * 3); if (y > 0.62 && up > 0.52) c = mixc(c, mixc('#55753d', '#86a652', m), clamp((up - 0.52) * 7) * clamp((y - 0.62) * 3)); if (abs(noise(x * 6 + 2, y * 6 - z * 5) - 0.5) < 0.02) c = shade(c, 0.62); return c; };
  const rough = (x, y, z) => 0.022 * (noise(x * 10 + 2, y * 10 + z * 5) - 0.5), brass = '#c79a4e';
  part('body'); add(col, 0.07, [ell([0, 0.72, 0], [0.33, 0.37, 0.27]), ell([0, 0.5, 0.01], [0.27, 0.2, 0.24])], { disp: rough }); add(brass, 0.004, [drum(0, 0, 0.46, 0.535, 0.32, 0.276, 0.338, 0.29, 0.016)]); add(brass, 0.004, [tor([0, 1, 0.02], 0.14, 0.036, [1.15, 1])]); add(brass, 0.004, [box([0, 0.76, 0.27], [0.17, 0.137, 0.03], 0.02, 0, -0.1)]);
  part('head'); add(col, 0.05, [ell([0, 1.13, 0.05], [0.235, 0.145, 0.19]), ell([0.03, 1.21, 0], [0.17, 0.1, 0.15]), ell([-0.1, 1.11, -0.02], [0.13, 0.13, 0.15])], { disp: rough, cut: [ell([0.082, 1.12, 0.235], [0.055, 0.04, 0.075]), ell([-0.082, 1.12, 0.235], [0.055, 0.04, 0.075])] }); add(col, 0.02, [cap([-0.16, 1.162, 0.165], [-0.035, 1.185, 0.215], 0.028, 0.026), cap([0.16, 1.162, 0.165], [0.035, 1.185, 0.215], 0.028, 0.026)]);
  for (const s of [1, -1]) {
    part(s > 0 ? 'legR' : 'legL'); add(col, 0.03, [cap([0.14 * s, 0.4, 0], [0.15 * s, 0.12, 0.01], 0.1, 0.105), ell([0.15 * s, 0.075, 0.04], [0.125, 0.08, 0.155])], { disp: rough, cut: [box([0, -0.2, 0], [1, 0.2, 1], 0)] });
    part(s > 0 ? 'armR' : 'armL'); const a = [0.36 * s, 0.88, 0], b = [0.46 * s, 0.62, 0.02], c = [0.45 * s, 0.37, 0.07]; add(col, 0.03, [ell(a, [0.12, 0.12, 0.12]), cap(a, b, 0.07, 0.078), cap(b, c, 0.078, 0.1), ell(c, [0.112, 0.105, 0.112])], { disp: rough }); add(brass, 0.006, [ell(b.map((v, i) => lerp(v, c[i], 0.18)), [0.095, 0.04, 0.095])]);
  }
});

/* ---------- the pets. They face +z, feet at 0 ---------- */
const eye = (add, x, y, z, r, tilt = 0) => { for (const s of [1, -1]) { add('#17120f', 0.002, [ell([x * s, y, z], [r * 0.85, r, r * 0.75])], { res: r * 0.42 }); add('#ffffff', 0.001, [ell([x * s + r * 0.3, y + r * 0.42, z + r * 0.62], [r * 0.3, r * 0.3, r * 0.25])], { res: r * 0.2 }); } void tilt; };
const fur = (a, b, f = 14, belly = -9, pale = '#f3e7d2') => (x, y, z) => { const n = noise(x * f + 5, y * f + z * f * 0.8); let c = mixc(a, b, n); if (belly > -5) c = mixc(c, pale, clamp((belly - y) * 14 + n * 0.5)); return c; };
const paw = [box([0, -0.5, 0], [2, 0.5, 2], 0)];

character('dog', { body: [0, 0.34, 0], head: [0, 0.5, 0.2], tail: [0, 0.42, -0.24], legFR: [0.085, 0.3, 0.15], legFL: [-0.085, 0.3, 0.15], legBR: [0.085, 0.3, -0.17], legBL: [-0.085, 0.3, -0.17] }, { all: 0.021, head: 0.0165 }, [-0.4, -0.02, -0.7, 0.4, 0.95, 0.7], (add, part) => {
  const coat = fur('#c98a4b', '#e0aa68', 16, 0.3), dark = '#9a6233';
  part('body'); add(coat, 0.08, [ell([0, 0.36, 0.13], [0.135, 0.145, 0.15]), ell([0, 0.36, -0.12], [0.125, 0.13, 0.16]), cap([0, 0.42, 0.17], [0, 0.52, 0.22], 0.09, 0.075)]); add('#f3e7d2', 0.03, [ell([0, 0.36, 0.215], [0.08, 0.1, 0.08])]); add('#3f8f97', 0.004, [tor([0, 0.475, 0.2], 0.088, 0.018, [1, 1], 0.55)]); add('#e2b659', 0.002, [ell([0, 0.41, 0.285], [0.02, 0.022, 0.012])], { res: 0.009 });
  part('head'); add(coat, 0.05, [ell([0, 0.62, 0.24], [0.125, 0.115, 0.12]), ell([0, 0.57, 0.33], [0.072, 0.06, 0.09])]); add('#f6ecda', 0.02, [ell([0, 0.558, 0.365], [0.066, 0.05, 0.075]), cap([0, 0.6, 0.345], [0, 0.7, 0.32], 0.028, 0.018)]);
  add('#1d1715', 0.006, [ell([0, 0.598, 0.437], [0.027, 0.02, 0.018])], { res: 0.009 }); add('#d9727a', 0.004, [ell([0, 0.512, 0.405], [0.022, 0.011, 0.034])], { res: 0.009 }); eye(add, 0.052, 0.638, 0.335, 0.02); add(dark, 0.02, [1, -1].flatMap((s) => [cap([0.095 * s, 0.7, 0.2], [0.15 * s, 0.64, 0.215], 0.04, 0.05), cap([0.15 * s, 0.64, 0.215], [0.155 * s, 0.55, 0.235], 0.05, 0.034)]));
  part('tail'); add(coat, 0.03, [cap([0, 0.41, -0.24], [0, 0.52, -0.36], 0.036, 0.042), cap([0, 0.52, -0.36], [0, 0.64, -0.36], 0.042, 0.022)]); add('#f6ecda', 0.01, [ell([0, 0.65, -0.355], [0.027, 0.035, 0.027])]);
  for (const [n, s, z] of [['legFR', 1, 0.15], ['legFL', -1, 0.15], ['legBR', 1, -0.17], ['legBL', -1, -0.17]]) { part(n); add(coat, 0.03, [cap([0.085 * s, 0.32, z], [0.09 * s, 0.06, z], z < 0 ? 0.066 : 0.055, 0.04)]); add('#f6ecda', 0.02, [ell([0.09 * s, 0.032, z + 0.022], [0.046, 0.034, 0.06])], { cut: paw }); }
});

character('hamster', { body: [0, 0.16, 0], head: [0, 0.22, 0.1], tail: [0, 0.12, -0.2], legFR: [0.07, 0.1, 0.1], legFL: [-0.07, 0.1, 0.1], legBR: [0.09, 0.09, -0.1], legBL: [-0.09, 0.09, -0.1] }, { all: 0.0145, head: 0.0125 }, [-0.3, -0.02, -0.35, 0.3, 0.5, 0.4], (add, part) => {
  const coat = fur('#d99a55', '#f0bd7e', 26, 0.13), cream = '#fbf1de';
  part('body'); add(coat, 0.06, [ell([0, 0.17, -0.05], [0.15, 0.145, 0.16]), ell([0, 0.17, 0.06], [0.125, 0.125, 0.12])]); add(cream, 0.02, [ell([0, 0.12, 0.09], [0.1, 0.09, 0.105])]);
  part('head'); add(coat, 0.04, [ell([0, 0.255, 0.15], [0.115, 0.105, 0.105])]); add(cream, 0.03, [ell([0.06, 0.225, 0.2], [0.06, 0.05, 0.055]), ell([-0.06, 0.225, 0.2], [0.06, 0.05, 0.055]), ell([0, 0.232, 0.235], [0.036, 0.03, 0.035])]);
  add('#e58f93', 0.003, [ell([0, 0.254, 0.272], [0.013, 0.01, 0.01])], { res: 0.006 }); add('#ffffff', 0.001, [box([0, 0.197, 0.255], [0.011, 0.014, 0.005], 0.003)], { res: 0.005 }); eye(add, 0.058, 0.282, 0.229, 0.0185); for (const s of [1, -1]) { add('#c98347', 0.01, [ell([0.078 * s, 0.35, 0.12], [0.036, 0.038, 0.016])]); add('#f0b3a5', 0.004, [ell([0.078 * s, 0.349, 0.134], [0.022, 0.024, 0.008])], { res: 0.008 }); }
  part('tail'); add('#f0b3a5', 0.01, [ell([0, 0.12, -0.205], [0.018, 0.018, 0.025])]);
  for (const [n, s, z, r] of [['legFR', 1, 0.1, 0.026], ['legFL', -1, 0.1, 0.026], ['legBR', 1, -0.1, 0.036], ['legBL', -1, -0.1, 0.036]]) { part(n); add('#f2c3a9', 0.015, [cap([0.07 * s, 0.09, z], [0.085 * s, 0.025, z + 0.03], r, r * 0.8), ell([0.088 * s, 0.016, z + 0.05], [r, 0.017, r * 1.4])], { cut: paw }); }
});

character('chicken', { body: [0, 0.26, 0], head: [0, 0.4, 0.13], tail: [0, 0.34, -0.17], legFR: [0.06, 0.18, 0], legFL: [-0.06, 0.18, 0], armR: [0.13, 0.33, 0.03], armL: [-0.13, 0.33, 0.03] }, { all: 0.0165, head: 0.013 }, [-0.35, -0.02, -0.5, 0.35, 0.8, 0.4], (add, part) => {
  const white = fur('#f7f0e2', '#e6d8bf', 24), tan = fur('#d9b98a', '#c69f68', 24);
  part('body'); add(white, 0.09, [ell([0, 0.29, -0.02], [0.145, 0.135, 0.17]), cap([0, 0.36, 0.08], [0, 0.46, 0.13], 0.09, 0.062), ell([0, 0.27, 0.09], [0.11, 0.11, 0.09])], { disp: (x, y, z) => 0.0035 * sin(y * 95 + abs(x) * 40) * clamp((0.42 - y) * 8) });
  part('head'); add(white, 0.03, [ell([0, 0.52, 0.145], [0.068, 0.07, 0.07]), cap([0, 0.42, 0.125], [0, 0.5, 0.14], 0.058, 0.052)]); add('#e8a63a', 0.004, [cap([0, 0.515, 0.2], [0, 0.505, 0.26], 0.024, 0.006)], { res: 0.008 }); add('#d2453c', 0.012, [ell([0, 0.6, 0.165], [0.014, 0.028, 0.026]), ell([0, 0.61, 0.13], [0.014, 0.035, 0.026]), ell([0, 0.592, 0.097], [0.013, 0.028, 0.024]), ell([0.014, 0.468, 0.205], [0.012, 0.026, 0.014]), ell([-0.014, 0.468, 0.205], [0.012, 0.026, 0.014])], { res: 0.009 }); eye(add, 0.045, 0.54, 0.19, 0.0125);
  part('tail'); add(tan, 0.012, [-0.6, -0.25, 0.1, 0.45].map((a, i) => cap([0, 0.33, -0.15], [0.05 * (i % 2 ? 1 : -1), 0.33 + 0.2 * cos(a), -0.24 - 0.12 * (1 - a) * 0.6], 0.036, 0.03)));
  for (const s of [1, -1]) { part(s > 0 ? 'legFR' : 'legFL'); add('#e2a03c', 0.008, [cap([0.06 * s, 0.19, 0], [0.062 * s, 0.02, 0.005], 0.016, 0.013), ...[-0.045, 0, 0.045].map((x) => cap([0.062 * s, 0.012, 0.005], [0.062 * s + x, 0.01, 0.07], 0.012, 0.009)), cap([0.062 * s, 0.012, 0.005], [0.062 * s, 0.01, -0.04], 0.011, 0.008)], { res: 0.0095, cut: paw });
    part(s > 0 ? 'armR' : 'armL'); add(tan, 0.03, [ell([0.148 * s, 0.31, 0], [0.03, 0.075, 0.1]), cap([0.15 * s, 0.29, -0.05], [0.14 * s, 0.27, -0.15], 0.04, 0.018)]); }
});

character('moose', { body: [0, 1, 0], head: [0, 1.28, 0.55], tail: [0, 1.15, -0.62], legFR: [0.15, 0.92, 0.36], legFL: [-0.15, 0.92, 0.36], legBR: [0.15, 0.92, -0.4], legBL: [-0.15, 0.92, -0.4] }, { all: 0.044, head: 0.031, body: 0.048 }, [-0.95, -0.02, -1, 0.95, 2.25, 1.4], (add, part) => {
  const coat = fur('#6b4a36', '#8a6246', 7), leg = fur('#b5a48f', '#cbbca6', 9), dark = '#4c3427', horn = '#d8c49e';
  part('body'); add(coat, 0.22, [ell([0, 1.1, 0.28], [0.29, 0.33, 0.33]), ell([0, 1.38, 0.26], [0.15, 0.2, 0.22]), ell([0, 1.07, -0.28], [0.275, 0.29, 0.37]), cap([0, 1.2, 0.42], [0, 1.4, 0.68], 0.2, 0.15)]); add(dark, 0.03, [cap([0, 1.51, 0.2], [0, 1.56, 0.5], 0.05, 0.05)]);
  const rug = (thick, c, half) => (x, y, z) => { const r = hypot(x / 0.335, (y - 1.07) / 0.365); return max((r - 1) * 0.335 - thick, 0.84 - r, abs(z - c) - half, 0.97 - y); }; add('#a8443b', 0.004, [rug(0.012, -0.12, 0.26)], { res: 0.03 }); add('#e2b659', 0.002, [rug(0.026, -0.35, 0.022), rug(0.026, 0.11, 0.022)], { res: 0.018 });
  part('head'); add(coat, 0.1, [ell([0, 1.55, 0.8], [0.145, 0.15, 0.19]), cap([0, 1.42, 0.66], [0, 1.52, 0.76], 0.15, 0.13), cap([0, 1.5, 0.9], [0, 1.36, 1.15], 0.12, 0.15)]); add('#a98a70', 0.03, [ell([0, 1.325, 1.215], [0.15, 0.125, 0.11])]); add('#2a1d17', 0.006, [ell([0.062, 1.37, 1.312], [0.026, 0.022, 0.018]), ell([-0.062, 1.37, 1.312], [0.026, 0.022, 0.018])], { res: 0.014 }); add(dark, 0.03, [cap([0, 1.3, 0.88], [0, 1.04, 0.86], 0.06, 0.034)]);
  eye(add, 0.118, 1.585, 0.9, 0.03); add(coat, 0.02, [1, -1].map((s) => cap([0.12 * s, 1.66, 0.7], [0.29 * s, 1.72, 0.66], 0.05, 0.028)));
  for (const s of [1, -1]) add(horn, 0.05, [cap([0.07 * s, 1.68, 0.76], [0.26 * s, 1.82, 0.74], 0.032, 0.036), ell([0.45 * s, 1.95, 0.7], [0.2, 0.13, 0.055]), cap([0.34 * s, 1.98, 0.7], [0.3 * s, 2.15, 0.73], 0.038, 0.017), cap([0.45 * s, 2.02, 0.7], [0.45 * s, 2.21, 0.73], 0.04, 0.017), cap([0.56 * s, 1.99, 0.7], [0.62 * s, 2.15, 0.74], 0.038, 0.017), cap([0.61 * s, 1.92, 0.7], [0.74 * s, 1.99, 0.74], 0.034, 0.016), cap([0.3 * s, 1.85, 0.76], [0.29 * s, 1.86, 0.9], 0.028, 0.014)]);
  part('tail'); add(dark, 0.03, [cap([0, 1.16, -0.62], [0, 1.02, -0.69], 0.045, 0.03)]);
  for (const [n, s, z] of [['legFR', 1, 0.36], ['legFL', -1, 0.36], ['legBR', 1, -0.4], ['legBL', -1, -0.4]]) { part(n); add(coat, 0.06, [cap([0.15 * s, 0.98, z], [0.155 * s, 0.6, z + (z < 0 ? -0.03 : 0.01)], z < 0 ? 0.135 : 0.115, 0.07)]); add(leg, 0.03, [cap([0.155 * s, 0.62, z + (z < 0 ? -0.03 : 0.01)], [0.155 * s, 0.12, z], 0.066, 0.052)]); add('#2f2621', 0.02, [ell([0.155 * s, 0.055, z + 0.025], [0.075, 0.07, 0.095])], { cut: paw }); }
});

/* ---------- one file: a JSON list of parts, then the numbers ---------- */
const chunks = [], list = []; let at = 0; const push = (b) => { const n = Buffer.from(b.buffer, b.byteOffset, b.byteLength), pad = Buffer.alloc((4 - n.length % 4) % 4); chunks.push(n, pad); const o = at; at += n.length + pad.length; return o; };
for (const m of parts) list.push({ name: m.name, joint: m.joint, vertices: m.p.length, indices: m.i.length, p: push(Int16Array.from(m.p.flat(), (v) => Math.round(v * 16000))), n: push(Int8Array.from(m.n.flat(), (v) => Math.round(v * 127))), c: push(Uint8Array.from(m.c.flat(), (v) => clamp(Math.round(v), 0, 255))), i: push(Uint16Array.from(m.i)) });
let head = Buffer.from(JSON.stringify(list)); head = Buffer.concat([head, Buffer.alloc((4 - head.length % 4) % 4, 32)]); const size = Buffer.alloc(4); size.writeUInt32LE(head.length);
fs.writeFileSync(new URL('../models/cast.bin', import.meta.url), Buffer.concat([size, head, ...chunks])); console.log('models/cast.bin', ((head.length + at) / 1024) | 0, 'KB,', parts.reduce((s, m) => s + m.i.length / 3, 0), 'triangles');
