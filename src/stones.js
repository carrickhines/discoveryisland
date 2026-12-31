// The stonefolk. All of them are drawn together, one draw per body part, however many there are.
import * as THREE from '../vendor/three.module.js';
import { SKILLS } from './lessons/index.js';
import { paint } from './kit.js';
import { sin, cos, PI, abs, exp, hypot, atan2, lerp, max, random, angleTo } from './util.js';
import { heightAt } from './terrain.js';
import { solidsNear, addSolid } from './scenery.js';

/** Where each one sleeps. The order in the lessons is the order the light leads you to them. */
export const HOMES = { 'g-count': [-5.6, 6.4], 'g-more': [-13, 2.6], 'g-ten': [-11, -10.5], 'g-add': [6.4, -13.4], 'g-sub': [-9, 15], 'g-skip': [13.4, -5.4], 'g-tens': [26, 10], 'g-measure': [9.5, 25], 'g-sound': [6, 31], 'g-read': [-30, 3.4], 'g-miss': [-20, 9], 'g-big': [15.5, 6.5], 'g-shape': [-7, 21.5], 'g-clock': [-20, -11], 'g-rhyme': [9.5, -23], 'g-coin': [15, 12.5],
  'b-feet': [10.2, 2.6], 'b-area': [-26.5, 16], 'b-mult': [31, -14], 'b-div': [33, 15], 'b-frac': [-7, -31], 'b-angle': [-36, -9], 'b-dec': [23, 30], 'b-volume': [13, -45], 'b-coord': [-9, 47], 'b-word': [-43, 11], 'b-order': [-16, -36], 'b-ops': [-38, 1], 'b-neg': [40, 22], 'b-pct': [-20, 38], 'b-mean': [20, 40], 'b-lcm': [43, -26], 'b-ratio': [-5, -44] };
export const homes = Object.entries(HOMES).map(([id, [x, z]]) => ({ id, x, z }));
const HANG = { head: 'body', armR: 'body', armL: 'body' }, PARTS = ['body', 'head', 'armR', 'armL', 'legR', 'legL'], CW = 192, CH = 156, COLS = 4;

export function makeStones(scene, cast) {
  const n = SKILLS.length, rows = Math.ceil(n / COLS), R = random(8), meshes = {}, rigs = [], O = new THREE.Object3D(), tone = new THREE.Color();
  for (const p of PARTS) { const m = meshes[p] = new THREE.InstancedMesh(cast[`stone.${p}`].geometry, paint, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  // One picture holds every slate, a cell for each stone.
  const board = document.createElement('canvas'); board.width = COLS * CW; board.height = rows * CH; const g = board.getContext('2d'), tex = new THREE.CanvasTexture(board); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const face = new THREE.PlaneGeometry(0.285, 0.23), cell = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2), slateSkin = new THREE.MeshBasicMaterial({ map: tex }); face.setAttribute('cell', cell); slateSkin.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (uv + cell) / vec2(${COLS}., ${rows}.);`); };
  const slates = new THREE.InstancedMesh(face, slateSkin, n), eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial(), n * 2), load = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.13, 1, 8).rotateZ(PI / 2), new THREE.MeshLambertMaterial(), n); for (const m of [slates, eyes, load]) { m.frustumCulled = false; scene.add(m); } load.castShadow = true;
  const EYE = { asleep: new THREE.Color('#1b262b'), awake: new THREE.Color('#8ff2ff'), rusty: new THREE.Color('#e0a548'), confused: new THREE.Color('#ffb05a'), happy: new THREE.Color('#d8fcff') };

  // Each mayor only meets the sleeping stones of his own path.
  let mine = null; const hidden = (st) => st.state === 'asleep' && mine && st.path !== mine;
  const list = SKILLS.map((s, i) => {
    const [x, z] = HOMES[s.id], big = s.path === 'build', scale = big ? 1.12 : 0.9, rig = { root: new THREE.Group() }; for (const p of PARTS) { const o = rig[p] = new THREE.Group(), j = cast[`stone.${p}`].joint, u = HANG[p] ? cast[`stone.${HANG[p]}`].joint : [0, 0, 0]; o.position.set(j[0] - u[0], j[1] - u[1], j[2] - u[2]); (HANG[p] ? rig[HANG[p]] : rig.root).add(o); }
    rig.slate = new THREE.Group(); rig.slate.position.set(0, 0.763 - 0.4, 0.303); rig.slate.rotation.x = -0.1; rig.body.add(rig.slate); rig.eyes = [1, -1].map((k) => { const e = new THREE.Group(); e.position.set(0.08 * k, 1.114 - 1, 0.207); rig.head.add(e); return e; });
    rigs.push(rig); cell.setXY(i, i % COLS, rows - 1 - Math.floor(i / COLS)); tone.set(R.pick(['#ffffff', '#e8ecef', '#f3ead9', '#dfe6e2'])); for (const p of PARTS) meshes[p].setColorAt(i, tone); load.setColorAt(i, tone.set(s.gives === 'wood' ? '#a8764a' : '#8f979f'));
    addSolid({ x, z, r: 0.62 * scale, h: 1.5, y: heightAt(x, z), kind: 'stone', skill: s.id, get off() { return hidden(st) || hypot(st.x - x, st.z - z) > 0.6; } });
    const st = { ...s, i, x, z, home: [x, z], scale, turn: atan2(-x, 8 - z), state: 'asleep', wake: 0, phase: R.range(0, 9), wait: R.range(1, 6), goal: null, carry: 0, moving: false, mood: 0, stuck: 0 }; return st;
  });

  function slate(st, text, bright) { const x = st.i % COLS * CW, y = Math.floor(st.i / COLS) * CH; g.fillStyle = bright ? '#1c3a44' : '#26343a'; g.fillRect(x, y, CW, CH); if (text) { g.fillStyle = bright ? '#c9fbff' : '#8fa3ab'; g.textAlign = 'center'; g.textBaseline = 'middle'; let size = 92; do { size -= 4; g.font = `700 ${size}px "Avenir Next", "Trebuchet MS", system-ui, sans-serif`; } while (g.measureText(text).width > CW - 26 && size > 20); g.fillText(text, x + CW / 2, y + CH / 2 + 4); } tex.needsUpdate = true; }
  list.forEach((s) => slate(s, '', false));

  /** Awake stones walk to a spot near home, pick something up and carry it back. */
  function work(st, dt, deliver) {
    st.moving = false; if (st.wait > 0) { st.wait -= dt; return 0; }
    if (!st.goal) { const a = R.range(0, 6.28), d = R.range(5, 9); st.goal = st.carry ? [...st.home] : [st.home[0] + cos(a) * d, st.home[1] + sin(a) * d]; st.stuck = 0; const y = heightAt(...st.goal); if (y < 1.5 || solidsNear(...st.goal).some((o) => o.skill !== st.id && hypot(o.x - st.goal[0], o.z - st.goal[1]) < o.r + 0.7)) { st.goal = null; st.wait = 0.2; return 0; } }
    const dx = st.goal[0] - st.x, dz = st.goal[1] - st.z, left = hypot(dx, dz); st.moving = true;
    if (left < 0.35 || st.stuck > 5) { st.goal = null; st.wait = R.range(1.2, 2.6); if (st.carry) { st.carry = 0; if (st.stuck <= 5) deliver(st); } else st.carry = 1; return 0; }
    let nx = st.x + dx / left * dt * 1.15, nz = st.z + dz / left * dt * 1.15; for (const o of solidsNear(nx, nz)) { if (o.skill === st.id) continue; const ox = nx - o.x, oz = nz - o.z, d = hypot(ox, oz), r = o.r + 0.5; if (d < r && d > 0.001) { nx = o.x + ox / d * r - oz / d * dt * 0.9; nz = o.z + oz / d * r + ox / d * dt * 0.9; st.stuck += dt; } }
    st.stuck += dt * 0.12; st.turn += angleTo(st.turn, atan2(nx - st.x, nz - st.z)) * (1 - exp(-dt * 5)); st.x = nx; st.z = nz; return 1;
  }

  return { list, slate, get: (id) => list.find((s) => s.id === id), only(path) { mine = path; }, hidden,
    /** `p` is the player. `busy` is the stone in a lesson, if any. */
    update(dt, time, p, busy, deliver) {
      let k = 0; for (const st of list) {
        const far = hypot(p.x - st.x, p.z - st.z), rig = rigs[st.i], awake = st.state !== 'asleep' && st.state !== 'rusty', t = time + st.phase; let walk = 0; st.d = far; st.mood = max(0, st.mood - dt);
        st.wake = lerp(st.wake, awake || busy === st ? 1 : 0, 1 - exp(-dt * 2.4));
        if (busy === st || (far < 3.6 && st.wake > 0.5)) { st.moving = false; st.turn += angleTo(st.turn, atan2(p.x - st.x, p.z - st.z)) * (1 - exp(-dt * 6)); } else if (awake) walk = work(st, dt, deliver);
        if (mine && st.path !== mine) st.d = 999; if (far > 75 || hidden(st)) continue;
        const sl = 1 - st.wake, happy = st.state === 'happy' || (st.mood > 0 && st.joy), sad = st.mood > 0 && !st.joy, hop = happy ? abs(sin(t * 7)) * 0.16 : 0, s = sin(t * 6.4) * walk;
        rig.root.position.set(st.x, heightAt(st.x, st.z) - 0.17 * sl * st.scale + hop + abs(s) * 0.04, st.z); rig.root.rotation.set(0, st.turn, s * 0.06); rig.root.scale.setScalar(st.scale);
        rig.body.rotation.set(0.12 * sl, 0, sad ? sin(t * 16) * 0.05 : 0); rig.head.rotation.set(0.42 * sl + (walk ? 0 : sin(t * 1.3) * 0.04 * st.wake), sad ? sin(t * 9) * 0.35 : sin(t * 0.6) * 0.16 * st.wake, sad ? 0.24 : 0);
        rig.legR.rotation.x = -s * 0.55; rig.legL.rotation.x = s * 0.55; const lift = st.carry ? -2.5 : happy ? -2.5 : 0; rig.armR.rotation.x = lift || (-0.25 * sl + s * 0.5 - (sad ? 0.9 : 0)); rig.armL.rotation.x = lift || (-0.25 * sl - s * 0.5); rig.armR.rotation.z = st.carry ? -0.35 : 0; rig.armL.rotation.z = st.carry ? 0.35 : 0;
        rig.root.updateMatrixWorld(true); for (const q of PARTS) { meshes[q].setMatrixAt(k, rig[q].matrixWorld); tone.fromArray(tints, st.i * 3); meshes[q].setColorAt(k, tone); } slates.setMatrixAt(k, rig.slate.matrixWorld); cell.setXY(k, st.i % COLS, rows - 1 - Math.floor(st.i / COLS));
        const blink = (t * 0.27) % 1 < 0.03 && st.wake > 0.5 ? 0.15 : 1, e = sad ? EYE.confused : happy ? EYE.happy : st.wake > 0.5 ? EYE.awake : st.state === 'rusty' ? EYE.rusty : EYE.asleep; rig.eyes.forEach((q, j) => { O.matrix.copy(q.matrixWorld); O.matrix.decompose(O.position, O.quaternion, O.scale); O.scale.set(0.036 * st.scale, 0.031 * st.scale * blink, 0.02 * st.scale); O.updateMatrix(); eyes.setMatrixAt(k * 2 + j, O.matrix); eyes.setColorAt(k * 2 + j, e); });
        O.position.set(st.x, rig.root.position.y + 1.62 * st.scale, st.z); O.rotation.set(0, st.turn, 0); O.scale.setScalar(st.carry ? 1 : 0); if (st.gives === 'stone' && st.carry) O.scale.set(0.5, 1.6, 1.6); O.updateMatrix(); load.setMatrixAt(k, O.matrix); load.setColorAt(k, tone.set(st.gives === 'wood' ? '#a8764a' : '#8f979f')); st.y = rig.root.position.y; k++;
      }
      for (const m of [...PARTS.map((q) => meshes[q]), slates, load]) { m.count = k; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } eyes.count = k * 2; eyes.instanceMatrix.needsUpdate = eyes.instanceColor.needsUpdate = true; cell.needsUpdate = true;
    } };
}
const tints = (() => { const R = random(21), c = new THREE.Color(), a = []; for (let i = 0; i < 40; i++) { c.set(R.pick(['#ffffff', '#e6ebef', '#f2e9da', '#dde5e1', '#cfd6dc'])); a.push(c.r, c.g, c.b); } return a; })();
