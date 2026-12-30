// Everything standing on the island: trees, houses, landmarks, clouds and far islands.
import * as THREE from '../vendor/three.module.js';
import { ISLAND, QUALITY } from './config.js';
import { sin, cos, PI, hypot, floor, atan2, smooth, noise, random } from './util.js';
import { Kit, paint, leaves, seeThrough, ball, gem, gemSmall, boulder, ring, post, cone, block } from './kit.js';
import { SIZE, HALF, PLACES, VILLAGE, ISLET, heightAt, slopeAt, pathDistance, pathMask } from './terrain.js';

/* ---------- things you can bump into or stand on ---------- */
const CELL = 8, cells = new Map(), key = (i, j) => i * 4096 + j;
/** r and h are the solid part. cy and cr are leaves, which only the camera avoids. */
export function addSolid(s) {
  const reach = Math.max(s.r, s.cr || 0);
  for (let i = floor((s.x - reach) / CELL); i <= floor((s.x + reach) / CELL); i++) for (let j = floor((s.z - reach) / CELL); j <= floor((s.z + reach) / CELL); j++) {
    const k = key(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(s);
  }
}
const none = [];
export const solidsNear = (x, z) => cells.get(key(floor(x / CELL), floor(z / CELL))) || none;
export const decks = [];

/** The surface under a pair of feet at height y: the ground, or a bridge or dock above it. */
export function floorAt(x, z, y, stepUp) {
  let f = heightAt(x, z);
  for (const d of decks) if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1 && y >= d.y - stepUp && d.y > f) f = d.y;
  return f;
}

/* ---------- trees ---------- */
// Pines are rings of drooping boughs, dark at the trunk and lighter at the tips.
function pine(rings, boughs, dark, light) {
  const k = new Kit().add(post(0.07, 0.24, 6.6, 5), '#4b3a2e', [0, 3.2, 0]), R = random(17), a = new THREE.Color(dark), b = new THREE.Color(light);
  const tri = (p, q, r, n, c0, c1, c2) => { for (const [v, c] of [[p, c0], [q, c1], [r, c2]]) { k.p.push(...v); k.n.push(...n); k.c.push(c.r, c.g, c.b); } };
  for (let i = 0; i < rings; i++) {
    const t = i / rings, y = 0.95 + 6 * t, len = 1.95 * Math.pow(1 - t, 0.85) + 0.16, n = Math.max(5, Math.round(boughs * (1 - t * 0.45))), turn = R.range(0, 6);
    for (let j = 0; j < n; j++) { const g = turn + j / n * PI * 2, l = len * R.range(0.82, 1.14), w = l * 2.1 / n * 1.9, x = cos(g), z = sin(g), nn = [x * 0.6, 0.75, z * 0.6], tone = b.clone().multiplyScalar(R.range(0.8, 1.15)), mid = a.clone().lerp(tone, 0.6);
      const top = [0, y + 0.12, 0], tip = [x * l, y - l * 0.55, z * l], m1 = [x * l * 0.52 - z * w, y - l * 0.2, z * l * 0.52 + x * w], m2 = [x * l * 0.52 + z * w, y - l * 0.2, z * l * 0.52 - x * w];
      tri(top, m1, m2, nn, a, mid, mid); tri(m1, tip, m2, nn, mid, tone, mid); }
  }
  return k;
}
const treeShapes = () => {
  const near = {
    broad: new Kit().add(post(0.16, 0.34, 2.8, 7), '#5b4a3c', [0, 1.3, 0]).add(gem, '#4d7352', [0, 3.7, 0], [1.9, 1.35, 1.9], [0, 0.4, 0], true).add(gem, '#5c845a', [1, 3.1, 0.6], [1.15, 0.85, 1.15], [1, 0, 0], true).add(gem, '#43694c', [-0.9, 4.6, -0.3], [1.15, 0.85, 1.15], [0, 1, 0], true).add(gem, '#66905f', [0.1, 5, 0.5], [0.85, 0.6, 0.85], [0, 2, 0], true),
    pine: pine(11, 9, '#142f2d', '#3f7468'),
    palm: (() => { const k = new Kit(); for (let i = 0; i < 4; i++) k.add(post(0.15 - i * 0.012, 0.19 - i * 0.012, 1.15, 7), i % 2 ? '#7d6650' : '#8c745c', [0.09 * i * i, 0.5 + i * 1.02, 0], 1, [0, 0, -0.13 - i * 0.09]);
      for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; k.add(gemSmall, i % 2 ? '#5f8f5c' : '#4b7a52', [0.95 + cos(a) * 1.05, 4.15, sin(a) * 1.05], [1.25, 0.09, 0.34], [0, -a, -0.38], true); } return k; })(),
  };
  const far = {
    broad: new Kit().add(post(0.25, 0.36, 2.4, 4), '#5b4a3c', [0, 1.1, 0]).add(gemSmall, '#517757', [0, 3.9, 0], [2.2, 1.7, 2.2], [0, 0.4, 0], true),
    pine: pine(4, 6, '#1d3f3b', '#386a5f'),
    palm: new Kit().add(post(0.14, 0.18, 4, 4), '#7d6650', [0.4, 2, 0], 1, [0, 0, -0.2]).add(gemSmall, '#55845a', [0.9, 4.1, 0], [1.9, 0.35, 1.9], [0, 0, 0], true),
  };
  for (const o of [near, far]) for (const k in o) o[k] = o[k].geometry();
  return { near, far };
};
const LEAVES = { broad: [3.5, 1.7], pine: [3, 1.1], palm: [4.2, 0.9] };

export function plantTrees(scene, keepClear = []) {
  const R = random(ISLAND.seed), shapes = treeShapes(), tile = SIZE / ISLAND.tiles / 2, groups = new Map(), gap = 6.2, step = SIZE / gap;
  let count = 0;
  for (let i = 0; i < step; i++) for (let j = 0; j < step; j++) {
    const x = (i + R.next()) * gap - HALF, z = (j + R.next()) * gap - HALF, luck = R.next(), size = R.range(0.8, 1.35), turn = R.range(0, 6.3), shade = R.range(0.86, 1.1);
    const y = heightAt(x, z); if (y < 0.75) continue;
    const beach = y < 1.75, wood = noise(x / 58 + 31, z / 58 + 7);
    if (luck > (beach ? 0.05 : smooth(0.4, 0.68, wood) * 0.62 + 0.035)) continue;
    if (hypot(x - VILLAGE.x, z - VILLAGE.z) < 36 || hypot(x - ISLET.x, z - ISLET.z) < 7 || slopeAt(x, z) > 0.62 || pathDistance(x, z) < 3.4) continue;
    if (Object.values(PLACES).some((p) => hypot(x - p.x, z - p.z) < (p === PLACES.pond ? 27 : 19))) continue;
    if (keepClear.some((p) => hypot(x - p.x, z - p.z) < 6)) continue;
    const kind = beach ? 'palm' : y > 13 || noise(x / 90 + 80, z / 90) > 0.4 ? 'pine' : 'broad', id = `${floor((x + HALF) / tile)},${floor((z + HALF) / tile)},${kind}`;
    if (!groups.has(id)) groups.set(id, { kind, list: [] });
    groups.get(id).list.push({ x, y: y - 0.12, z, size, turn, shade }); count++;
    const [cy, cr] = LEAVES[kind]; addSolid({ x, z, r: 0.34 * size, h: 2 * size, y, cy: y + cy * size, cr: cr * size, kind: 'tree' });
  }
  const O = new THREE.Object3D(), tone = new THREE.Color(), tiles = [];
  for (const { kind, list } of groups.values()) {
    const skin = kind === 'pine' ? leaves : paint, near = new THREE.InstancedMesh(shapes.near[kind], seeThrough(skin), list.length), far = new THREE.InstancedMesh(shapes.far[kind], skin, list.length);
    let cx = 0, cz = 0;
    list.forEach((t, i) => { O.position.set(t.x, t.y, t.z); O.rotation.y = t.turn; O.scale.setScalar(t.size); O.updateMatrix(); near.setMatrixAt(i, O.matrix); far.setMatrixAt(i, O.matrix); tone.setRGB(t.shade, t.shade * 1.02, t.shade * 0.96); near.setColorAt(i, tone); far.setColorAt(i, tone); cx += t.x / list.length; cz += t.z / list.length; });
    near.castShadow = near.receiveShadow = true; scene.add(near, far); tiles.push({ near, far, cx, cz });
  }
  return { count, update(x, z) { for (const t of tiles) { const close = hypot(t.cx - x, t.cz - z) < QUALITY.nearTrees; t.near.visible = close; t.far.visible = !close; } } };
}

/** Grass and flowers that follow the player around, so the whole island looks planted. */
export function plantGrass(scene) {
  const area = 46, sets = [], R = random(7);
  const tuft = new Kit(); for (const [a, h] of [[-0.35, 0.34], [0, 0.46], [0.35, 0.36]]) tuft.add(cone(0.05, h, 4), '#5d8a5e', [a * 0.24, h / 2, a * 0.1], 1, [a * 0.3, 0, -a]);
  const bloom = new Kit().add(post(0.02, 0.02, 0.3, 4), '#4c7450', [0, 0.15, 0]).add(ball, '#ffffff', [0, 0.32, 0], [0.1, 0.06, 0.1]);
  for (const [shape, n, colors] of [[tuft, QUALITY.grass, ['#ffffff', '#e6ffd0', '#d4f0b8']], [bloom, 110, ['#bfe4ee', '#ffffff', '#cfd8f0', '#e8d9a8']]]) {
    const m = new THREE.InstancedMesh(shape.geometry(), paint, n), list = []; m.frustumCulled = false; m.receiveShadow = true;
    for (let i = 0; i < n; i++) { list.push([R.range(0, area), R.range(0, area), R.range(0, 6), R.range(0.75, 1.35)]); m.setColorAt(i, new THREE.Color(R.pick(colors))); }
    scene.add(m); sets.push({ m, list });
  }
  const O = new THREE.Object3D(); let lx = 1e9, lz = 1e9;
  return { update(x, z) {
    if (hypot(x - lx, z - lz) < 1.5) return; lx = x; lz = z;
    for (const { m, list } of sets) {
      list.forEach(([u, v, turn, size], i) => {
        const gx = u + Math.round((x - u) / area) * area, gz = v + Math.round((z - v) / area) * area, y = heightAt(gx, gz);
        const ok = y > 1.8 && pathMask(gx, gz) < 0.2 && slopeAt(gx, gz) < 0.6;
        O.position.set(gx, y - 0.02, gz); O.rotation.y = turn; O.scale.setScalar(ok ? size * smooth(23, 15, hypot(gx - x, gz - z)) : 0); O.updateMatrix(); m.setMatrixAt(i, O.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
  } };
}

/* ---------- village and landmarks ---------- */
const place = (k, x, z, turn = 0, size = 1, dy = -0.08) => k.at(x, heightAt(x, z) + dy, z, turn, size);
const face = (x, z, tx = 0, tz = 0) => atan2(tx - x, tz - z);

/** A timber or stone cottage with a steep slate roof and lit windows. */
function house(k, glow, x, z, turn, o = {}) {
  const w = o.w || 4.6, d = o.d || 5.4, h = 2.7, rise = o.rise || 3.1, R = random(floor(x * 7 + z * 13 + 900)), y = heightAt(x, z) - 0.15, beam = '#4a3a30', wall = o.stone ? '#7b8087' : '#b9ab92'; k.at(x, y, z, turn); glow.at(x, y, z, turn);
  const cube = block.cube, tone = (c, a = 0.86, b = 1.1) => '#' + new THREE.Color(c).multiplyScalar(R.range(a, b)).getHexString();
  k.add(cube, '#5f656d', [0, 0.1, 0], [w + 0.4, 0.5, d + 0.4]).add(cube, wall, [0, h / 2, 0], [w, h, d]);
  if (o.stone) for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, front = i % 4 < 2; k.add(cube, tone(wall, 0.8, 1.15), front ? [R.range(-w / 2 + 0.4, w / 2 - 0.4), R.range(0.5, h - 0.2), s * d / 2] : [s * w / 2, R.range(0.5, h - 0.2), R.range(-d / 2 + 0.4, d / 2 - 0.4)], front ? [R.range(0.5, 0.9), 0.3, 0.14] : [0.14, 0.3, R.range(0.5, 0.9)]); }
  else for (const s of [1, -1]) { for (const a of [-1, -0.34, 0.34, 1]) k.add(cube, beam, [a * w / 2 * 0.98, h / 2, s * d / 2], [0.17, h, 0.13]); for (const yy of [0.12, h - 0.08]) k.add(cube, beam, [0, yy, s * d / 2], [w + 0.12, 0.18, 0.14]).add(cube, beam, [s * w / 2, yy, 0], [0.14, 0.18, d]); for (const c of [-1, 0, 1]) k.add(cube, beam, [s * w / 2, h / 2, c * d / 2 * 0.98], [0.13, h, 0.17]); }
  const hw = w / 2 + 0.5, slope = atan2(rise, hw), len = hypot(rise, hw), rows = 7;
  for (const s of [1, -1]) { const g = new THREE.Shape(); g.moveTo(-w / 2, h); g.lineTo(w / 2, h); g.lineTo(0, h + rise * (w / 2) / hw); k.add(new THREE.ShapeGeometry(g), wall, [0, 0, s * d / 2], 1, [0, s > 0 ? 0 : PI, 0]).add(cube, beam, [0, h + rise * 0.36, s * (d / 2 + 0.02)], [0.15, rise * 0.72, 0.1]);
    for (let i = 0; i < rows; i++) for (let j = 0; j < 5; j++) { const t = (i + 0.55) / rows, moss = R.next() > 0.82; k.add(cube, tone(moss ? '#66794f' : '#46566c'), [s * t * hw, h + rise * (1 - t) + 0.07, (j - 2) * (d + 1) / 5], [len / rows * 1.22, 0.11, (d + 1) / 5 - 0.03], [0, 0, -s * slope]); }
    for (const e of [1, -1]) k.add(cube, beam, [s * hw / 2, h + rise / 2 + 0.02, e * (d / 2 + 0.52)], [len, 0.2, 0.1], [0, 0, -s * slope]); }
  k.add(cube, '#2f3947', [0, h + rise + 0.08, 0], [0.32, 0.18, d + 1.15]).add(cube, '#6d727a', [w * 0.27, h + rise * 0.8, -d * 0.2], [0.65, rise * 1.05, 0.65]).add(cube, '#565b64', [w * 0.27, h + rise * 1.33, -d * 0.2], [0.8, 0.16, 0.8]);
  k.add(cube, beam, [w * 0.2, 1.05, d / 2 + 0.05], [1.2, 2.15, 0.16]).add(cube, '#7a5438', [w * 0.2, 1.02, d / 2 + 0.12], [0.96, 1.92, 0.1]).add(ball, '#d3a94c', [w * 0.2 + 0.34, 1.02, d / 2 + 0.2], 0.06);
  const pane = (p, r, ww = 0.74, hh = 0.86) => { const c = cos(r), q = sin(r), out = (u, v) => [p[0] + u * c + v * q, p[1], p[2] - u * q + v * c]; k.add(cube, beam, out(0, 0), [ww + 0.24, hh + 0.24, 0.13], [0, r, 0]); glow.add(cube, '#ffc36b', out(0, 0.05), [ww, hh, 0.08], [0, r, 0]); k.add(cube, beam, out(0, 0.09), [0.06, hh, 0.05], [0, r, 0]).add(cube, beam, out(0, 0.09), [ww, 0.06, 0.05], [0, r, 0]); };
  pane([-w * 0.24, 1.45, d / 2 + 0.03], 0); pane([w / 2 + 0.03, 1.45, 0.2], PI / 2); pane([-w / 2 - 0.03, 1.45, 0.2], -PI / 2); pane([0, h + rise * 0.32, d / 2 + 0.05], 0, 0.5, 0.6);
  const r = Math.max(w, d) / 2 + 0.25; for (const a of o.flat ? [] : [-0.24, 0.24]) addSolid({ x: x + sin(turn) * d * a, z: z + cos(turn) * d * a, r: r * 0.92, h: h + rise, y, cy: y + 3, cr: r * 0.9 });
  LAMPS.push([x + sin(turn) * (d / 2 + 0.5), y + 1.6, z + cos(turn) * (d / 2 + 0.5), 1.5]);
}
/** Warm lights around the village: [x, y, z, strength]. The nearest few become real lights. */
export const LAMPS = [];
export function lampPost(k, glow, x, z) { const y = heightAt(x, z); k.at(x, y, z, x); k.add(post(0.06, 0.09, 2.5, 7), '#3a322c', [0, 1.2, 0]).add(block.cube, '#3a322c', [0, 2.74, 0], [0.44, 0.09, 0.44]).add(block.cube, '#3a322c', [0, 2.36, 0], [0.36, 0.06, 0.36]); glow.at(x, y, z, x).add(block.cube, '#ffcf85', [0, 2.54, 0], [0.27, 0.32, 0.27]); LAMPS.push([x, y + 2.55, z, 1]); addSolid({ x, z, r: 0.16, h: 2.6, y }); }
function sign(k, x, z, turn, color = '#e8c08a') { place(k, x, z, turn); k.add(post(0.07, 0.09, 1.5, 7), '#8a5a3a', [0, 0.7, 0]).add(block(1.1, 0.42, 0.1, 0.05), color, [0.12, 1.25, 0.05], 1, [0, 0, 0.05]).add(cone(0.2, 0.3, 4), color, [0.76, 1.29, 0.05], [1, 1, 0.3], [0, 0, -PI / 2]); addSolid({ x, z, r: 0.2, h: 1.6, y: heightAt(x, z) }); }

export function buildVillage(scene) {
  const glow = new Kit(), k = new Kit();
  house(k, glow, -21, -3, face(-21, -3)); house(k, glow, -1, -21, face(-1, -21), { stone: 1 }); house(k, glow, 20, -15, face(20, -15), { rise: 3.5 }); house(k, glow, 19, 19, face(19, 19), { stone: 1, w: 4.2 });
  for (const [x, z] of [[-6, 11.5], [6.5, 12], [-12, -6.5], [12.5, -1.5], [3, 25], [-29, 10]]) lampPost(k, glow, x, z);
  // campfire with sitting logs
  place(k, 0, 1); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; k.add(boulder, '#a39a8d', [cos(a) * 0.85, 0.12, sin(a) * 0.85], 0.25, [i, 0, 0], true); }
  for (let i = 0; i < 3; i++) k.add(post(0.1, 0.1, 1.3, 7), '#7a4f34', [0, 0.2, 0], 1, [PI / 2, 0, i * 1.05]);
  addSolid({ x: 0, z: 1, r: 1.05, h: 0.7, y: 3.4 });
  for (const a of [0.5, 2.2, 4]) { const x = cos(a) * 4, z = 1 + sin(a) * 4; place(k, x, z, -a); k.add(post(0.32, 0.32, 1.9, 10), '#9a6540', [0, 0.32, 0], 1, [PI / 2, 0, 0]).add(post(0.26, 0.26, 1.93, 10), '#f0c98d', [0, 0.32, 0], 1, [PI / 2, 0, 0]); addSolid({ x, z, r: 0.62, h: 0.6, y: 3.4 }); }
  const flame = new THREE.Mesh(cone(0.36, 1.1, 8), new THREE.MeshBasicMaterial({ color: '#ffb02e' })); flame.position.set(0, heightAt(0, 1) + 0.7, 1); scene.add(flame);
  // carrot field
  place(k, -17, 20, 0.12); k.add(block.cube, '#5b4a3e', [0, 0.06, 0], [11, 0.3, 7]);
  for (let r = 0; r < 5; r++) { k.add(block.cube, '#6e5a4a', [0, 0.24, -2.6 + r * 1.3], [10.3, 0.2, 0.7]); for (let i = 0; i < 9; i++) { const x = -4.6 + i * 1.15, z = -2.6 + r * 1.3; k.add(cone(0.17, 0.34, 6), '#d98144', [x, 0.36, z], 1, [PI, 0, 0]); for (const a of [-0.5, 0.5]) k.add(cone(0.09, 0.62, 3), '#4f8a5c', [x + a * 0.2, 0.75, z], 1, [0, 0, -a]); } }
  // well
  place(k, 9, 8); k.add(post(1.05, 1.15, 1, 14), '#7b8087', [0, 0.45, 0]).add(post(0.8, 0.8, 0.05, 14), '#2a7f9a', [0, 0.93, 0]).add(post(0.08, 0.08, 1.9, 7), '#8a5a3a', [-0.95, 1.5, 0]).add(post(0.08, 0.08, 1.9, 7), '#8a5a3a', [0.95, 1.5, 0]).add(cone(1.5, 0.9, 4), '#46566c', [0, 2.8, 0], 1, [0, PI / 4, 0], true).add(post(0.07, 0.07, 1.9, 7), '#6d4630', [0, 2.1, 0], 1, [0, 0, PI / 2]); addSolid({ x: 9, z: 8, r: 1.2, h: 3, y: 3.4 });
  // log pile and blackboard
  place(k, 8, -8, 0.5); for (let r = 0, c = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++, c++) { const x = (i - (3 - r) / 2) * 0.66, y = 0.36 + r * 0.57; k.add(post(0.32, 0.32, 2.6, 10), '#9a6540', [x, y, 0], 1, [PI / 2, 0, 0]).add(post(0.25, 0.25, 2.63, 10), '#f0c98d', [x, y, 0], 1, [PI / 2, 0, 0]); } addSolid({ x: 8, z: -8, r: 1.45, h: 1.9, y: 3.4 });
  place(k, -9, 9, 2.3); k.add(block(2.9, 1.8, 0.14), '#b0743f', [0, 1.6, 0]).add(block(2.6, 1.5, 0.05, 0.02), '#26343a', [0, 1.6, 0.08]).add(block(0.16, 2.2, 0.16, 0.04), '#8a5a3a', [-1.1, 1, -0.1]).add(block(0.16, 2.2, 0.16, 0.04), '#8a5a3a', [1.1, 1, -0.1]); addSolid({ x: -9, z: 9, r: 1.1, h: 2.5, y: 3.4 });
  sign(k, 24, 3.5, 0, '#c9b48a'); sign(k, -7, 28, PI / 2 + PI, '#c9b48a'); sign(k, -27, -14, PI * 0.72, '#c9b48a');
  k.mesh(scene); LAMPS.push([0, 4.6, 1, 2.2]); return { flame, glow: glow.mesh(scene, false, new THREE.MeshBasicMaterial({ vertexColors: true })).material };
}

export function buildLandmarks(scene) {
  const P = PLACES, moving = {};
  { // windmill
    const { x, z } = P.windmill, y = heightAt(x, z) - 0.2, turn = 0.75, k = new Kit().at(x, y, z, turn, 2.7);
    k.add(post(0.62, 1.05, 2.8, 14), '#8b9098', [0, 1.4, 0]).add(cone(0.9, 0.95, 14), '#46566c', [0, 3.2, 0]).add(block(0.5, 0.85, 0.2), '#7a4a2c', [0, 0.45, 0.95]).add(post(0.1, 0.1, 0.6, 8), '#6d4630', [0, 2.6, 0.8], 1, [PI / 2, 0, 0]).mesh(scene);
    const s = new Kit(); for (let i = 0; i < 4; i++) { const a = i * PI / 2; s.add(block(0.1, 2, 0.08, 0.03), '#6d4630', [-sin(a), cos(a), 0], 1, [0, 0, a]).add(block(0.5, 1.45, 0.05, 0.02), '#d8d2c2', [-sin(a) * 1.2 + cos(a) * 0.27, cos(a) * 1.2 + sin(a) * 0.27, 0], 1, [0, 0, a]); } s.add(ball, '#ffc93c', [0, 0, 0.05], 0.16);
    const hub = new THREE.Group(), sails = new THREE.Group(); s.mesh(sails); hub.position.set(x, y, z); hub.rotation.y = turn; hub.scale.setScalar(2.7); sails.position.set(0, 2.6, 1.15); hub.add(sails); scene.add(hub); moving.sails = sails;
    addSolid({ x, z, r: 2.9, h: 9, y, cy: y + 5, cr: 2.4 });
  }
  { // broken bridge, with one section missing
    const z = P.bridge.z, y = 2.75, a0 = 320.5, g0 = 337.3, g1 = 342.8, b1 = 362, k = new Kit();
    const deck = (a, b) => { const n = Math.round((b - a) / 0.62), w = (b - a) / n; for (let i = 0; i < n; i++) k.add(block(w - 0.07, 0.18, 3.1, 0.05), i % 2 ? '#a38a6c' : '#94795b', [a + w * (i + 0.5), y - 0.09, z]); for (const s of [-1.3, 1.3]) k.add(block(b - a, 0.24, 0.2, 0.05), '#8a5a3a', [(a + b) / 2, y - 0.28, z + s]); decks.push({ x0: a - 0.1, x1: b, z0: z - 1.45, z1: z + 1.45, y });
      for (const s of [-1.6, 1.6]) k.add(post(0.05, 0.05, b - a, 6), '#b8a98a', [(a + b) / 2, y + 0.85, z + s], 1, [0, 0, PI / 2]); };
    deck(a0, g0); deck(g1, b1);
    for (const x of [a0 + 0.3, 326, 331.6, g0 - 0.15, g1 + 0.15, 348.5, 354, b1 - 0.6]) for (const s of [-1.6, 1.6]) { k.add(post(0.17, 0.2, 7.5, 9), '#8a5a3a', [x, y - 2.5, z + s]).add(ball, '#ffc93c', [x, y + 1.35, z + s], 0.23); }
    k.add(block(2.6, 0.16, 0.6, 0.05), '#a38a6c', [339, 0.05, z + 2.6], 1, [0, 0.7, 0.05]); k.mesh(scene);
  }
  { // dock and boat
    const x = P.dock.x, y = 1.2, k = new Kit(), z0 = 254, z1 = 287;
    for (let z = z0; z < z1; z += 0.62) k.add(block(3.2, 0.18, 0.55, 0.05), floor(z / 0.62) % 2 ? '#a38a6c' : '#94795b', [x, y - 0.09, z + 0.3]);
    for (let z = z0 + 6; z < z1; z += 5) for (const s of [-1.5, 1.5]) k.add(post(0.17, 0.19, 6, 8), '#8a5a3a', [x + s, y - 2.3, z]).add(ball, '#ffc93c', [x + s, y + 0.75, z], 0.2);
    decks.push({ x0: x - 1.6, x1: x + 1.6, z0, z1, y }); k.mesh(scene);
    const b = new Kit().add(new THREE.SphereGeometry(1, 18, 8, 0, PI * 2, PI / 2, PI / 2), '#7c3b36', [0, 0.42, 0], [0.72, 0.6, 1.5]).add(ring(1, 0.08, PI * 2, 28), '#ffe9c4', [0, 0.42, 0], [0.72, 1.5, 0.9], [PI / 2, 0, 0]).add(post(0.98, 0.98, 0.04, 24), '#b0743f', [0, 0.3, 0], [0.7, 1, 1.46]).add(post(0.06, 0.07, 2.4, 8), '#8a5a3a', [0, 1.5, 0.15]);
    const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(1.15, 0.5, 0, 1.9); b.add(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), '#fff6df', [0.02, 0.7, 0.08], 1, [0, PI * 1.5, 0]);
    const boat = new THREE.Group(); b.mesh(boat); boat.position.set(x + 5, 0, 279); boat.scale.setScalar(2.3); boat.rotation.y = 0.5; scene.add(boat); moving.boat = boat;
  }
  { // lookout flag and telescope
    const { x, z } = P.lookout, k = new Kit(); place(k, x, z); k.add(post(0.1, 0.13, 6, 8), '#8a5a3a', [0, 3, 0]).add(ball, '#ffc93c', [0, 6.05, 0], 0.2).add(block(1.9, 1.05, 0.06, 0.03), '#a8443b', [1, 5.3, 0]).add(ball, '#ffc93c', [1, 5.3, 0.02], [0.28, 0.28, 0.06]);
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; k.add(boulder, '#767c84', [cos(a) * 1, 0.1, sin(a) * 1], 0.42, [i, i, 0], true); } addSolid({ x, z, r: 1.2, h: 6, y: heightAt(x, z) });
    place(k, x + 4, z + 3, 2.3); for (const a of [0, 2.1, 4.2]) k.add(post(0.05, 0.05, 1.5, 6), '#6d4630', [cos(a) * 0.3, 0.7, sin(a) * 0.3], 1, [sin(a) * 0.4, 0, -cos(a) * -0.4]); k.add(post(0.16, 0.24, 1.7, 12), '#3aa6b0', [0, 1.55, 0.2], 1, [1.35, 0, 0]).add(post(0.26, 0.26, 0.16, 12), '#ffc93c', [0, 1.73, 1.03], 1, [1.35, 0, 0]); addSolid({ x: x + 4, z: z + 3, r: 0.5, h: 1.8, y: heightAt(x + 4, z + 3) }); k.mesh(scene);
  }
  { // the unfinished glider: only a skeleton, waiting for the math that finishes it
    const { x, z } = P.glider, k = new Kit().at(x, heightAt(x, z), z, -1.9, 1.15), w = '#b8946a', d = '#8a5a3a';
    k.add(post(0.13, 0.13, 6.4, 8), w, [0, 1.7, 0], 1, [PI / 2 - 0.05, 0, 0]);
    for (const s of [-1, 1]) { k.add(post(0.09, 0.09, 5.6, 7), w, [s * 2.7, 2.25, 0.9], 1, [0, 0, s * (PI / 2 - 0.09)]); if (s > 0) k.add(post(0.08, 0.08, 5.2, 7), w, [s * 2.6, 2.1, -0.5], 1, [0, 0, s * (PI / 2 - 0.09)]); for (let i = 0; i < (s > 0 ? 5 : 2); i++) k.add(block(0.09, 0.1, 1.6, 0.03), '#cbb08a', [s * (0.9 + i * 1.02), 2.1 + i * 0.09, 0.2]); }
    k.add(block(1.7, 1.35, 0.05, 0.02), '#fff6df', [1.95, 2.25, 0.2], 1, [PI / 2, 0.09, 0]).add(post(0.07, 0.07, 1.7, 6), w, [0, 1.95, -3], 1, [0, 0, PI / 2]).add(post(0.07, 0.07, 1.1, 6), w, [0, 2.3, -3]);
    for (const [a, b] of [[-0.8, 1.6], [0.8, 1.6], [0, -2.2]]) k.add(post(0.09, 0.11, 1.7, 7), d, [a, 0.8, b]).add(block(0.9, 0.12, 0.12, 0.04), d, [a, 1.45, b]);
    k.add(block(1.3, 0.8, 0.7), '#b0743f', [3.2, 0.4, -2.6], 1, [0, 0.5, 0]).add(post(0.1, 0.1, 2.4, 7), w, [-2.6, 0.12, -2.5], 1, [PI / 2, 0, 0.6]).add(post(0.1, 0.1, 2.4, 7), w, [-2.9, 0.12, -2.2], 1, [PI / 2, 0, 0.9]); k.mesh(scene);
    addSolid({ x, z, r: 1.3, h: 2.4, y: heightAt(x, z) });
  }
  { // rocks along the shore and hills
    const R = random(41), k = new Kit();
    for (let i = 0; i < 230; i++) { const a = R.range(0, PI * 2), d = Math.sqrt(R.next()) * 325, x = cos(a) * d, z = sin(a) * d, s = R.range(0.35, 1.5), y = heightAt(x, z); if (y < -1.2 || hypot(x, z) < 40 || pathDistance(x, z) < 4 + s || Object.values(P).some((p) => hypot(x - p.x, z - p.z) < 9)) continue;
      k.at(x, y, z, R.range(0, 6)); k.add(boulder, y < 1.6 ? '#8d8a82' : '#767c84', [0, s * 0.3, 0], [s, s * 0.72, s * 0.9], [R.range(0, 2), 0, 1], true); addSolid({ x, z, r: s * 0.86, h: s * 0.9, y, kind: 'rock' }); }
    k.mesh(scene);
  }
  return moving;
}

/** The middle of the broken bridge, hidden until it is built. */
export function buildSpan(scene) {
  const z = PLACES.bridge.z, y = 2.75, k = new Kit(), g = new THREE.Group(); for (let i = 0; i < 9; i++) k.add(block(0.56, 0.2, 3.1, 0.05), i % 2 ? '#c9a878' : '#b8946a', [337.3 + 5.5 * (i + 0.5) / 9, y - 0.09, z]);
  for (const s of [-1.3, 1.3]) k.add(block.cube, '#7a5c40', [340, y - 0.28, z + s], [5.6, 0.24, 0.2]); for (const s of [-1.6, 1.6]) k.add(post(0.18, 0.21, 7.5, 9), '#7a5c40', [340, y - 2.5, z + s]).add(ball, '#d3a94c', [340, y + 1.35, z + s], 0.23).add(post(0.05, 0.05, 5.6, 6), '#d8c9a8', [340, y + 0.85, z + s], 1, [0, 0, PI / 2]); k.mesh(g); g.visible = false; scene.add(g);
  return { group: g, open() { if (g.visible) return; g.visible = true; decks.push({ x0: 337, x1: 343, z0: z - 1.45, z1: z + 1.45, y }); } };
}
/** The great ring behind the village. Every skill taught lights one of its runes. */
export function buildRing(scene, count) {
  const { x, z } = PLACES.ring, r = 11.5, turn = -0.28, cy = heightAt(x, z) + 3.4, k = new Kit(), R = random(12), slots = [], n = 32, up = new THREE.Matrix4().makeRotationY(turn), at = (a, q, d) => new THREE.Vector3(cos(a) * q, sin(a) * q, d).applyMatrix4(up).add(new THREE.Vector3(x, cy, z));
  for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + 0.05, p = at(a, r, 0); if (p.y < heightAt(p.x, p.z) - 1.6) continue; if (i === 6 || i === 7) continue; k.at(p.x, p.y, p.z, turn); k.add(block(2.2, 2.05, 1.9, 0.1), '#' + new THREE.Color('#69717b').multiplyScalar(R.range(0.8, 1.15)).getHexString(), [0, 0, 0], 1, [0, 0, a + PI / 2 + R.range(-0.02, 0.02)]).add(block.cube, '#a8834a', [-cos(a) * 1, -sin(a) * 1, 0], [2.22, 0.16, 2], [0, 0, a + PI / 2]); if (p.y > heightAt(p.x, p.z) + 0.6) slots.push(a); if (p.y < heightAt(p.x, p.z) + 2) addSolid({ x: p.x, z: p.z, r: 1.35, h: 4, y: heightAt(p.x, p.z) }); }
  for (let i = 0; i < 26; i++) { const a = R.range(0, 6.28), q = R.range(3, 13), px = x + cos(a) * q, pz = z + sin(a) * q; k.at(px, heightAt(px, pz), pz, R.range(0, 6)); k.add(block(R.range(0.9, 1.7), 0.22, R.range(0.8, 1.4), 0.05), '#666d77', [0, 0.03, 0]); } k.mesh(scene);
  // Runes fill from the bottom left, over the top, to the bottom right.
  slots.sort((p, q) => ((q + PI / 2 + 6.283) % 6.283) - ((p + PI / 2 + 6.283) % 6.283)); const runes = [], total = Math.max(count, slots.length), mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.34, 2.02), new THREE.MeshBasicMaterial(), total), O = new THREE.Object3D(), off = new THREE.Color('#27323a'), on = new THREE.Color('#9af4ff');
  for (let i = 0; i < total; i++) { const j = i % slots.length, a = slots[j], q = i < slots.length ? r + 0.35 : r - 0.35; O.position.copy(at(a, q, 0)); O.rotation.set(0, turn, a + PI / 2, 'YXZ'); O.scale.set(i < count ? 1 : 0, 1, 1); O.updateMatrix(); mesh.setMatrixAt(i, O.matrix); mesh.setColorAt(i, off); runes.push(at(a, q, 1.2)); } mesh.frustumCulled = false; scene.add(mesh);
  return { runes, light(i, lit) { mesh.setColorAt(i, lit ? on : off); mesh.instanceColor.needsUpdate = true; }, flash(i, v) { mesh.setColorAt(i, on.clone().multiplyScalar(1 + v * 2)); mesh.instanceColor.needsUpdate = true; } };
}
/** Things the village can build. Each stays hidden until it is paid for. */
export function buildProjects(scene) {
  const make = (draw) => { const k = new Kit(), glow = new Kit(), mark = LAMPS.length; draw(k, glow); const lamps = LAMPS.splice(mark), g = new THREE.Group(); k.mesh(g); if (glow.p.length) glow.mesh(g, false, new THREE.MeshBasicMaterial({ vertexColors: true })); g.visible = false; scene.add(g); return { group: g, open() { if (!g.visible) { g.visible = true; LAMPS.push(...lamps); } } }; };
  return {
    lamps: make((k, glow) => { for (const [x, z] of [[40, -12.5], [66, -14.5], [92, -3], [118, 9], [146, 9.5], [174, -4], [202, -10], [230, -4], [256, 7.5], [284, 13], [308, 10.5]]) lampPost(k, glow, x, z); }),
    hall: make((k, glow) => { house(k, glow, -27, -27, 0.72, { w: 7, d: 9, rise: 4.6 }); }),
  };
}
