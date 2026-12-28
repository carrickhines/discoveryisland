// Everything standing on the island: trees, houses, landmarks, clouds and far islands.
import * as THREE from '../vendor/three.module.js';
import { ISLAND, QUALITY } from './config.js';
import { sin, cos, PI, hypot, floor, atan2, smooth, noise, random } from './util.js';
import { Kit, paint, ball, gem, gemSmall, boulder, ring, post, cone, block } from './kit.js';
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
const treeShapes = () => {
  const near = {
    broad: new Kit().add(post(0.2, 0.36, 2.6, 7), '#8a5a3a', [0, 1.2, 0]).add(gem, '#4fae48', [0, 3.5, 0], [1.9, 1.65, 1.9], [0, 0.4, 0], true).add(gem, '#5bbb4c', [0.95, 2.9, 0.6], 1.15, [1, 0, 0], true).add(gem, '#46a344', [-0.85, 4.3, -0.3], 1.15, [0, 1, 0], true),
    pine: new Kit().add(post(0.18, 0.3, 1.8, 7), '#7a4f34', [0, 0.8, 0]).add(cone(1.75, 2.1, 8), '#2f8a5d', [0, 2.2, 0], 1, [0, 0, 0], true).add(cone(1.35, 1.9, 8), '#36966a', [0, 3.5, 0], 1, [0, 0.5, 0], true).add(cone(0.92, 1.7, 8), '#40a274', [0, 4.7, 0], 1, [0, 1, 0], true),
    palm: (() => { const k = new Kit(); for (let i = 0; i < 4; i++) k.add(post(0.15 - i * 0.012, 0.19 - i * 0.012, 1.15, 7), i % 2 ? '#a87a4e' : '#b88a5a', [0.09 * i * i, 0.5 + i * 1.02, 0], 1, [0, 0, -0.13 - i * 0.09]);
      for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; k.add(gemSmall, i % 2 ? '#5db84a' : '#48a544', [0.95 + cos(a) * 1.05, 4.15, sin(a) * 1.05], [1.25, 0.09, 0.34], [0, -a, -0.38], true); }
      return k.add(ball, '#7a4a2c', [0.8, 3.95, 0.15], 0.17).add(ball, '#7a4a2c', [1.05, 3.95, -0.12], 0.17); })(),
  };
  const far = {
    broad: new Kit().add(post(0.25, 0.36, 2.4, 4), '#8a5a3a', [0, 1.1, 0]).add(gemSmall, '#50ae48', [0, 3.6, 0], [2.25, 2, 2.25], [0, 0.4, 0], true),
    pine: new Kit().add(post(0.22, 0.3, 1.6, 4), '#7a4f34', [0, 0.7, 0]).add(cone(1.6, 4.4, 6), '#369467', [0, 3.3, 0], 1, [0, 0, 0], true),
    palm: new Kit().add(post(0.14, 0.18, 4, 4), '#b08256', [0.4, 2, 0], 1, [0, 0, -0.2]).add(gemSmall, '#52b048', [0.9, 4.1, 0], [1.9, 0.35, 1.9], [0, 0, 0], true),
  };
  for (const o of [near, far]) for (const k in o) o[k] = o[k].geometry();
  return { near, far };
};
const LEAVES = { broad: [3.5, 1.7], pine: [3, 1.2], palm: [4.2, 0.9] };

export function plantTrees(scene) {
  const R = random(ISLAND.seed), shapes = treeShapes(), tile = SIZE / ISLAND.tiles / 2, groups = new Map(), gap = 6.2, step = SIZE / gap;
  let count = 0;
  for (let i = 0; i < step; i++) for (let j = 0; j < step; j++) {
    const x = (i + R.next()) * gap - HALF, z = (j + R.next()) * gap - HALF, luck = R.next(), size = R.range(0.8, 1.35), turn = R.range(0, 6.3), shade = R.range(0.86, 1.1);
    const y = heightAt(x, z); if (y < 0.75) continue;
    const beach = y < 1.75, wood = noise(x / 58 + 31, z / 58 + 7);
    if (luck > (beach ? 0.05 : smooth(0.4, 0.68, wood) * 0.62 + 0.035)) continue;
    if (hypot(x - VILLAGE.x, z - VILLAGE.z) < 36 || hypot(x - ISLET.x, z - ISLET.z) < 7 || slopeAt(x, z) > 0.62 || pathDistance(x, z) < 3.4) continue;
    if (Object.values(PLACES).some((p) => hypot(x - p.x, z - p.z) < (p === PLACES.pond ? 27 : 19))) continue;
    const kind = beach ? 'palm' : y > 15 || noise(x / 90 + 80, z / 90) > 0.62 ? 'pine' : 'broad', id = `${floor((x + HALF) / tile)},${floor((z + HALF) / tile)},${kind}`;
    if (!groups.has(id)) groups.set(id, { kind, list: [] });
    groups.get(id).list.push({ x, y: y - 0.12, z, size, turn, shade }); count++;
    const [cy, cr] = LEAVES[kind]; addSolid({ x, z, r: 0.34 * size, h: 2 * size, y, cy: y + cy * size, cr: cr * size });
  }
  const O = new THREE.Object3D(), tone = new THREE.Color(), tiles = [];
  for (const { kind, list } of groups.values()) {
    const near = new THREE.InstancedMesh(shapes.near[kind], paint, list.length), far = new THREE.InstancedMesh(shapes.far[kind], paint, list.length);
    let cx = 0, cz = 0;
    list.forEach((t, i) => { O.position.set(t.x, t.y, t.z); O.rotation.y = t.turn; O.scale.setScalar(t.size); O.updateMatrix(); near.setMatrixAt(i, O.matrix); far.setMatrixAt(i, O.matrix); tone.setRGB(t.shade, t.shade * 1.02, t.shade * 0.96); near.setColorAt(i, tone); far.setColorAt(i, tone); cx += t.x / list.length; cz += t.z / list.length; });
    near.castShadow = near.receiveShadow = true; scene.add(near, far); tiles.push({ near, far, cx, cz });
  }
  return { count, update(x, z) { for (const t of tiles) { const close = hypot(t.cx - x, t.cz - z) < QUALITY.nearTrees; t.near.visible = close; t.far.visible = !close; } } };
}

/** Grass and flowers that follow the player around, so the whole island looks planted. */
export function plantGrass(scene) {
  const area = 46, sets = [], R = random(7);
  const tuft = new Kit(); for (const [a, h] of [[-0.35, 0.34], [0, 0.46], [0.35, 0.36]]) tuft.add(cone(0.05, h, 4), '#5fb53c', [a * 0.24, h / 2, a * 0.1], 1, [a * 0.3, 0, -a]);
  const bloom = new Kit().add(post(0.02, 0.02, 0.3, 4), '#4aa03c', [0, 0.15, 0]).add(ball, '#ffffff', [0, 0.32, 0], [0.1, 0.06, 0.1]);
  for (const [shape, n, colors] of [[tuft, QUALITY.grass, ['#ffffff', '#e6ffd0', '#d4f0b8']], [bloom, 110, ['#ff8fab', '#ffffff', '#ffd54a', '#b79cf0']]]) {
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

function hut(scene, glow, x, z, wall, roof, size = 1) {
  const k = new Kit(), turn = face(x, z), s = 2.15 * size; place(k, x, z, turn, s);
  k.add(post(1.32, 1.42, 0.24, 20), '#c9bba4', [0, 0.1, 0]).add(post(1.15, 1.25, 1.4, 20), wall, [0, 0.85, 0])
    .add(new THREE.LatheGeometry([[1.72, 1.32], [1.76, 1.44], [1.3, 1.95], [0.75, 2.5], [0.25, 2.86], [0, 2.92]].map((p) => new THREE.Vector2(...p)), 20), roof).add(post(1.72, 1.1, 0.1, 20), '#6d4630', [0, 1.36, 0])
    .add(block(0.62, 0.98, 0.16, 0.07), '#7a4a2c', [0, 0.7, 1.2]).add(ball, '#ffc93c', [0.18, 0.7, 1.3], 0.05).add(block(0.86, 0.12, 0.3, 0.05), '#c9bba4', [0, 0.2, 1.42]).add(post(0.17, 0.2, 0.8, 8), '#9c8f80', [0.75, 2.35, -0.45]);
  place(glow, x, z, turn, s);
  for (const a of [1.25, -1.25]) { k.add(post(0.33, 0.33, 0.12, 16), '#7a4a2c', [sin(a) * 1.17, 0.98, cos(a) * 1.17], 1, [PI / 2, 0, -a]); glow.add(ball, '#ffe9a8', [sin(a) * 1.2, 0.98, cos(a) * 1.2], 0.24); }
  k.mesh(scene); addSolid({ x, z, r: 1.45 * s, h: 2.6 * s, y: heightAt(x, z), cy: heightAt(x, z) + 1.9 * s, cr: 1.6 * s });
}
function sign(k, x, z, turn, color = '#e8c08a') { place(k, x, z, turn); k.add(post(0.07, 0.09, 1.5, 7), '#8a5a3a', [0, 0.7, 0]).add(block(1.1, 0.42, 0.1, 0.05), color, [0.12, 1.25, 0.05], 1, [0, 0, 0.05]).add(cone(0.2, 0.3, 4), color, [0.76, 1.29, 0.05], [1, 1, 0.3], [0, 0, -PI / 2]); addSolid({ x, z, r: 0.2, h: 1.6, y: heightAt(x, z) }); }

export function buildVillage(scene) {
  const glow = new Kit(), k = new Kit(), R = random(99);
  hut(scene, glow, -20, -2, '#fff0d2', '#e8664a'); hut(scene, glow, 0, -19, '#ffe7c4', '#3aa6b0'); hut(scene, glow, 18, -13, '#fff0d2', '#f2a33a', 0.92); hut(scene, glow, 17, 17, '#ffe7c4', '#8c6bd1', 0.95);
  glow.mesh(scene, false, new THREE.MeshBasicMaterial({ vertexColors: true }));
  // campfire with sitting logs
  place(k, 0, 1); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; k.add(boulder, '#a39a8d', [cos(a) * 0.85, 0.12, sin(a) * 0.85], 0.25, [i, 0, 0], true); }
  for (let i = 0; i < 3; i++) k.add(post(0.1, 0.1, 1.3, 7), '#7a4f34', [0, 0.2, 0], 1, [PI / 2, 0, i * 1.05]);
  addSolid({ x: 0, z: 1, r: 1.05, h: 0.7, y: 3.4 });
  for (const a of [0.5, 2.2, 4]) { const x = cos(a) * 4, z = 1 + sin(a) * 4; place(k, x, z, -a); k.add(post(0.32, 0.32, 1.9, 10), '#9a6540', [0, 0.32, 0], 1, [PI / 2, 0, 0]).add(post(0.26, 0.26, 1.93, 10), '#f0c98d', [0, 0.32, 0], 1, [PI / 2, 0, 0]); addSolid({ x, z, r: 0.62, h: 0.6, y: 3.4 }); }
  const flame = new THREE.Mesh(cone(0.36, 1.1, 8), new THREE.MeshBasicMaterial({ color: '#ffb02e' })); flame.position.set(0, heightAt(0, 1) + 0.7, 1); scene.add(flame);
  // carrot field
  place(k, -17, 20, 0.12); k.add(block(11, 0.3, 7, 0.12), '#8d5c3c', [0, 0.06, 0]);
  for (let r = 0; r < 5; r++) { k.add(block(10.3, 0.2, 0.7, 0.09), '#a16c47', [0, 0.24, -2.6 + r * 1.3]); for (let i = 0; i < 11; i++) { const x = -4.7 + i * 0.94, z = -2.6 + r * 1.3, s = R.range(0.85, 1.2); k.add(cone(0.17 * s, 0.34, 7), '#ff8a34', [x, 0.36, z], 1, [PI, 0, 0]); for (const a of [-0.5, 0, 0.5]) k.add(cone(0.08, 0.6 * s, 4), '#4fae4b', [x + a * 0.26, 0.75 * s, z], 1, [0, 0, -a]); } }
  // well
  place(k, 9, 8); k.add(post(1.05, 1.15, 1, 14), '#b5ada0', [0, 0.45, 0]).add(post(0.8, 0.8, 0.05, 14), '#2a7f9a', [0, 0.93, 0]).add(post(0.08, 0.08, 1.9, 7), '#8a5a3a', [-0.95, 1.5, 0]).add(post(0.08, 0.08, 1.9, 7), '#8a5a3a', [0.95, 1.5, 0]).add(cone(1.5, 0.9, 4), '#d9534a', [0, 2.8, 0], 1, [0, PI / 4, 0], true).add(post(0.07, 0.07, 1.9, 7), '#6d4630', [0, 2.1, 0], 1, [0, 0, PI / 2]); addSolid({ x: 9, z: 8, r: 1.2, h: 3, y: 3.4 });
  // log pile and blackboard
  place(k, 8, -8, 0.5); for (let r = 0, c = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++, c++) { const x = (i - (3 - r) / 2) * 0.66, y = 0.36 + r * 0.57; k.add(post(0.32, 0.32, 2.6, 10), '#9a6540', [x, y, 0], 1, [PI / 2, 0, 0]).add(post(0.25, 0.25, 2.63, 10), '#f0c98d', [x, y, 0], 1, [PI / 2, 0, 0]); } addSolid({ x: 8, z: -8, r: 1.45, h: 1.9, y: 3.4 });
  place(k, -9, 9, 2.3); k.add(block(2.9, 1.8, 0.14), '#b0743f', [0, 1.6, 0]).add(block(2.6, 1.5, 0.05, 0.02), '#24594e', [0, 1.6, 0.08]).add(block(0.16, 2.2, 0.16, 0.04), '#8a5a3a', [-1.1, 1, -0.1]).add(block(0.16, 2.2, 0.16, 0.04), '#8a5a3a', [1.1, 1, -0.1]); addSolid({ x: -9, z: 9, r: 1.1, h: 2.5, y: 3.4 });
  sign(k, 23, 3.5, 0); sign(k, -7, 26, PI / 2 + PI); sign(k, -27, -14, PI * 0.72, '#ffd48f');
  k.mesh(scene); return flame;
}

export function buildLandmarks(scene) {
  const P = PLACES, moving = {};
  { // windmill
    const { x, z } = P.windmill, y = heightAt(x, z) - 0.2, turn = 0.75, k = new Kit().at(x, y, z, turn, 2.7);
    k.add(post(0.62, 1.05, 2.8, 14), '#fdf3df', [0, 1.4, 0]).add(cone(0.9, 0.95, 14), '#d9534a', [0, 3.2, 0]).add(block(0.5, 0.85, 0.2), '#7a4a2c', [0, 0.45, 0.95]).add(post(0.1, 0.1, 0.6, 8), '#6d4630', [0, 2.6, 0.8], 1, [PI / 2, 0, 0]).mesh(scene);
    const s = new Kit(); for (let i = 0; i < 4; i++) { const a = i * PI / 2; s.add(block(0.1, 2, 0.08, 0.03), '#6d4630', [-sin(a), cos(a), 0], 1, [0, 0, a]).add(block(0.5, 1.45, 0.05, 0.02), '#ffffff', [-sin(a) * 1.2 + cos(a) * 0.27, cos(a) * 1.2 + sin(a) * 0.27, 0], 1, [0, 0, a]); } s.add(ball, '#ffc93c', [0, 0, 0.05], 0.16);
    const hub = new THREE.Group(), sails = new THREE.Group(); s.mesh(sails); hub.position.set(x, y, z); hub.rotation.y = turn; hub.scale.setScalar(2.7); sails.position.set(0, 2.6, 1.15); hub.add(sails); scene.add(hub); moving.sails = sails;
    addSolid({ x, z, r: 2.9, h: 9, y, cy: y + 5, cr: 2.4 });
  }
  { // broken bridge, with one section missing
    const z = P.bridge.z, y = 2.75, a0 = 320.5, g0 = 337.3, g1 = 342.8, b1 = 362, k = new Kit();
    const deck = (a, b) => { const n = Math.round((b - a) / 0.62), w = (b - a) / n; for (let i = 0; i < n; i++) k.add(block(w - 0.07, 0.18, 3.1, 0.05), i % 2 ? '#d9a067' : '#c98f57', [a + w * (i + 0.5), y - 0.09, z]); for (const s of [-1.3, 1.3]) k.add(block(b - a, 0.24, 0.2, 0.05), '#8a5a3a', [(a + b) / 2, y - 0.28, z + s]); decks.push({ x0: a - 0.1, x1: b, z0: z - 1.45, z1: z + 1.45, y });
      for (const s of [-1.6, 1.6]) k.add(post(0.05, 0.05, b - a, 6), '#fff0d2', [(a + b) / 2, y + 0.85, z + s], 1, [0, 0, PI / 2]); };
    deck(a0, g0); deck(g1, b1);
    for (const x of [a0 + 0.3, 326, 331.6, g0 - 0.15, g1 + 0.15, 348.5, 354, b1 - 0.6]) for (const s of [-1.6, 1.6]) { k.add(post(0.17, 0.2, 7.5, 9), '#8a5a3a', [x, y - 2.5, z + s]).add(ball, '#ffc93c', [x, y + 1.35, z + s], 0.23); }
    k.add(block(2.6, 0.16, 0.6, 0.05), '#d9a067', [339, 0.05, z + 2.6], 1, [0, 0.7, 0.05]); k.mesh(scene);
  }
  { // dock and boat
    const x = P.dock.x, y = 1.2, k = new Kit(), z0 = 254, z1 = 287;
    for (let z = z0; z < z1; z += 0.62) k.add(block(3.2, 0.18, 0.55, 0.05), floor(z / 0.62) % 2 ? '#d29a62' : '#c48a54', [x, y - 0.09, z + 0.3]);
    for (let z = z0 + 6; z < z1; z += 5) for (const s of [-1.5, 1.5]) k.add(post(0.17, 0.19, 6, 8), '#8a5a3a', [x + s, y - 2.3, z]).add(ball, '#ffc93c', [x + s, y + 0.75, z], 0.2);
    decks.push({ x0: x - 1.6, x1: x + 1.6, z0, z1, y }); k.mesh(scene);
    const b = new Kit().add(new THREE.SphereGeometry(1, 18, 8, 0, PI * 2, PI / 2, PI / 2), '#d9534a', [0, 0.42, 0], [0.72, 0.6, 1.5]).add(ring(1, 0.08, PI * 2, 28), '#ffe9c4', [0, 0.42, 0], [0.72, 1.5, 0.9], [PI / 2, 0, 0]).add(post(0.98, 0.98, 0.04, 24), '#b0743f', [0, 0.3, 0], [0.7, 1, 1.46]).add(post(0.06, 0.07, 2.4, 8), '#8a5a3a', [0, 1.5, 0.15]);
    const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(1.15, 0.5, 0, 1.9); b.add(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), '#fff6df', [0.02, 0.7, 0.08], 1, [0, PI * 1.5, 0]);
    const boat = new THREE.Group(); b.mesh(boat); boat.position.set(x + 5, 0, 279); boat.scale.setScalar(2.3); boat.rotation.y = 0.5; scene.add(boat); moving.boat = boat;
  }
  { // lookout flag and telescope
    const { x, z } = P.lookout, k = new Kit(); place(k, x, z); k.add(post(0.1, 0.13, 6, 8), '#8a5a3a', [0, 3, 0]).add(ball, '#ffc93c', [0, 6.05, 0], 0.2).add(block(1.9, 1.05, 0.06, 0.03), '#e8664a', [1, 5.3, 0]).add(ball, '#ffc93c', [1, 5.3, 0.02], [0.28, 0.28, 0.06]);
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; k.add(boulder, '#b5ada0', [cos(a) * 1, 0.1, sin(a) * 1], 0.42, [i, i, 0], true); } addSolid({ x, z, r: 1.2, h: 6, y: heightAt(x, z) });
    place(k, x + 4, z + 3, 2.3); for (const a of [0, 2.1, 4.2]) k.add(post(0.05, 0.05, 1.5, 6), '#6d4630', [cos(a) * 0.3, 0.7, sin(a) * 0.3], 1, [sin(a) * 0.4, 0, -cos(a) * -0.4]); k.add(post(0.16, 0.24, 1.7, 12), '#3aa6b0', [0, 1.55, 0.2], 1, [1.35, 0, 0]).add(post(0.26, 0.26, 0.16, 12), '#ffc93c', [0, 1.73, 1.03], 1, [1.35, 0, 0]); addSolid({ x: x + 4, z: z + 3, r: 0.5, h: 1.8, y: heightAt(x + 4, z + 3) }); k.mesh(scene);
  }
  { // the unfinished glider: only a skeleton, waiting for the math that finishes it
    const { x, z } = P.glider, k = new Kit().at(x, heightAt(x, z), z, -1.9, 1.15), w = '#e0ac72', d = '#8a5a3a';
    k.add(post(0.13, 0.13, 6.4, 8), w, [0, 1.7, 0], 1, [PI / 2 - 0.05, 0, 0]);
    for (const s of [-1, 1]) { k.add(post(0.09, 0.09, 5.6, 7), w, [s * 2.7, 2.25, 0.9], 1, [0, 0, s * (PI / 2 - 0.09)]); if (s > 0) k.add(post(0.08, 0.08, 5.2, 7), w, [s * 2.6, 2.1, -0.5], 1, [0, 0, s * (PI / 2 - 0.09)]); for (let i = 0; i < (s > 0 ? 5 : 2); i++) k.add(block(0.09, 0.1, 1.6, 0.03), '#f0c98d', [s * (0.9 + i * 1.02), 2.1 + i * 0.09, 0.2]); }
    k.add(block(1.7, 1.35, 0.05, 0.02), '#fff6df', [1.95, 2.25, 0.2], 1, [PI / 2, 0.09, 0]).add(post(0.07, 0.07, 1.7, 6), w, [0, 1.95, -3], 1, [0, 0, PI / 2]).add(post(0.07, 0.07, 1.1, 6), w, [0, 2.3, -3]);
    for (const [a, b] of [[-0.8, 1.6], [0.8, 1.6], [0, -2.2]]) k.add(post(0.09, 0.11, 1.7, 7), d, [a, 0.8, b]).add(block(0.9, 0.12, 0.12, 0.04), d, [a, 1.45, b]);
    k.add(block(1.3, 0.8, 0.7), '#b0743f', [3.2, 0.4, -2.6], 1, [0, 0.5, 0]).add(post(0.1, 0.1, 2.4, 7), w, [-2.6, 0.12, -2.5], 1, [PI / 2, 0, 0.6]).add(post(0.1, 0.1, 2.4, 7), w, [-2.9, 0.12, -2.2], 1, [PI / 2, 0, 0.9]); k.mesh(scene);
    addSolid({ x, z, r: 1.3, h: 2.4, y: heightAt(x, z) });
  }
  { // rocks along the shore and hills
    const R = random(41), k = new Kit();
    for (let i = 0; i < 230; i++) { const a = R.range(0, PI * 2), d = Math.sqrt(R.next()) * 325, x = cos(a) * d, z = sin(a) * d, s = R.range(0.35, 1.5), y = heightAt(x, z); if (y < -1.2 || hypot(x, z) < 40 || pathDistance(x, z) < 4 + s || Object.values(P).some((p) => hypot(x - p.x, z - p.z) < 9)) continue;
      k.at(x, y, z, R.range(0, 6)); k.add(boulder, y < 1.6 ? '#b9a98e' : '#a8a093', [0, s * 0.3, 0], [s, s * 0.72, s * 0.9], [R.range(0, 2), 0, 1], true); addSolid({ x, z, r: s * 0.86, h: s * 0.9, y }); }
    k.mesh(scene);
  }
  return moving;
}

/* ---------- sky, clouds and the islands still to come ---------- */
export function buildSky(scene, haze, high) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { haze: { value: haze }, high: { value: high } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 haze,high; void main(){ vec3 n=normalize(d); vec3 c=mix(haze,high,smoothstep(-.02,.36,n.y)); float s=max(0.,dot(n,normalize(vec3(.52,.62,.42)))); c+=vec3(1.,.9,.6)*(pow(s,900.)*3.+pow(s,24.)*.16); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); dome.renderOrder = -1; scene.add(dome);
  const R = random(5), clouds = new THREE.Group(), puff = new Kit(); for (const [a, b, r] of [[0, 0, 1.2], [1.3, -0.15, 0.9], [-1.3, -0.2, 0.95], [0.5, 0.5, 0.85], [2.2, -0.35, 0.55], [-2.2, -0.4, 0.5]]) puff.add(ball, '#ffffff', [a, b, 0], [r, r * 0.7, r * 0.85]);
  const cm = new THREE.InstancedMesh(puff.geometry(), new THREE.MeshLambertMaterial({ emissive: '#9fb6c8', emissiveIntensity: 0.55, fog: false }), 22), O = new THREE.Object3D(); cm.frustumCulled = false;
  for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2 + R.range(-0.1, 0.1), d = R.range(260, 900); O.position.set(cos(a) * d, R.range(95, 190), sin(a) * d); O.rotation.y = R.range(-0.5, 0.5); O.scale.setScalar(R.range(9, 24)); O.updateMatrix(); cm.setMatrixAt(i, O.matrix); }
  clouds.add(cm); scene.add(clouds);
  // far islands: a promise on the horizon
  const far = new Kit(), land = (x, z, r, h, c, top) => { far.at(x, -4, z); far.add(post(r * 0.86, r, 14, 12), '#d8d2ab', [0, 0, 0], 1, [0, 0, 0], true).add(post(r * 0.6, r * 0.84, h * 0.32, 11), c, [0, 6 + h * 0.16, 0], 1, [0, 0.3, 0], true).add(top ? post(r * 0.1, r * 0.46, h, 9) : cone(r * 0.44, h, 9), top || c, [r * 0.08, 6 + h * 0.5, 0], 1, [0, 0, 0], true); };
  land(1120, -330, 150, 190, '#8d86a6', '#7d7392'); land(980, 420, 130, 70, '#8fc6a4'); land(-760, -930, 160, 150, '#cfe3ee', '#e8f3f8'); land(-1150, 260, 140, 85, '#9dc79f'); land(160, 1180, 150, 60, '#d6b9d8');
  far.add(ball, '#e9e4ee', [0, 0, 0], 0.01); far.mesh(scene, false, new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: haze, emissiveIntensity: 0.42 }));
  return { update(time, x, z) { dome.position.set(x, 0, z); clouds.rotation.y = time * 0.0016; } };
}
