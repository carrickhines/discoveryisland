// The two mayors. Their bodies come from models/cast.bin, made by tools/sculpt.mjs. They face +z at rest.
import * as THREE from '../vendor/three.module.js';
import { paint } from './kit.js';
import { sin, cos, PI, abs, exp, lerp, max } from './util.js';

/** Reads the cast file: { 'blue.head': { geometry, joint }, ... } */
export async function loadCast(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('the characters did not load'); const buf = await r.arrayBuffer(), size = new DataView(buf).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))), base = 4 + size, cast = {}, c = new THREE.Color();
  for (const m of list) {
    const g = new THREE.BufferGeometry(), p = new Int16Array(buf, base + m.p, m.vertices * 3), n = new Int8Array(buf, base + m.n, m.vertices * 3), rgb = new Uint8Array(buf, base + m.c, m.vertices * 3), col = new Float32Array(m.vertices * 3);
    for (let i = 0; i < m.vertices; i++) { c.setRGB(rgb[i * 3] / 255, rgb[i * 3 + 1] / 255, rgb[i * 3 + 2] / 255, THREE.SRGBColorSpace); c.toArray(col, i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, (v) => v / 16000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(n, (v) => v / 127), 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, base + m.i, m.indices), 1)); cast[m.name] = { geometry: g, joint: m.joint };
  }
  return cast;
}

const HANG = { head: 'body', armR: 'body', armL: 'body', foreR: 'armR', foreL: 'armL', shinR: 'legR', shinL: 'legL' };
export function makeMayor(cast, who, scale) {
  const root = new THREE.Group(), g = {}; root.scale.setScalar(scale);
  const joint = (n) => cast[`${who}.${n}`].joint;
  for (const n of ['body', 'legR', 'legL', 'head', 'armR', 'armL', 'foreR', 'foreL', 'shinR', 'shinL']) { const o = g[n] = new THREE.Group(), m = new THREE.Mesh(cast[`${who}.${n}`].geometry, paint), up = HANG[n], j = joint(n), k = up ? joint(up) : [0, 0, 0]; m.castShadow = m.receiveShadow = true; o.add(m); o.position.set(j[0] - k[0], j[1] - k[1], j[2] - k[2]); (up ? g[up] : root).add(o); }
  let lamp = null; if (cast[`${who}.lantern`]) { lamp = new THREE.Group(); const m = new THREE.Mesh(cast[`${who}.lantern`].geometry, paint), f = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffd592' })); m.geometry.computeBoundingBox(); m.position.y = 0.03 - m.geometry.boundingBox.max.y; m.castShadow = true; f.position.y = -0.165; f.scale.y = 1.7; lamp.add(m, f); root.add(lamp); }
  const hand = new THREE.Vector3(); let step = 0, swing = 0, chop = 0, tall = 0;
  let held = null; const grip = new THREE.Group(); grip.position.set(0, -0.27, 0.02); g.foreL.add(grip);
  let riding = false;
  return { root, lamp, sit(v) { riding = v; }, hit() { chop = 1; },
    /** Put a tool in his free hand, or take it away. */
    hold(mesh) { if (mesh === held) return; if (held) grip.remove(held); held = mesh; if (mesh) grip.add(mesh); },
    /** `pace` runs from 0, standing, to 1, full speed. `air` is true mid-jump. `teach` is true in a lesson. */
    update(dt, time, pace, air, teach) {
      if (pace > 0.02) step += dt * (3.4 + pace * 6.4); swing = lerp(swing, pace, 1 - exp(-dt * 10)); chop = max(0, chop - dt * 3.2); tall = lerp(tall, teach ? 1 : 0, 1 - exp(-dt * 5));
      const a = sin(step), leg = 0.62 * swing, bob = abs(cos(step)) * 0.05 * swing; for (const [s, k] of [['R', 1], ['L', -1]]) { const p = a * k; g[`leg${s}`].rotation.x = air ? (k > 0 ? -0.7 : 0.25) : -p * leg; g[`shin${s}`].rotation.x = air ? 0.8 : max(0, cos(step) * k) * 1.05 * swing + 0.05; }
      const hold = lamp ? 0.95 : 0; g.armL.rotation.x = air ? -0.9 : a * -0.55 * swing * -1; g.foreL.rotation.x = -0.18 - 0.55 * swing; g.armR.rotation.x = air && !lamp ? -0.9 : lamp ? -0.35 + a * 0.12 * swing : a * -0.55 * swing; g.foreR.rotation.x = -0.18 - 0.55 * swing * (lamp ? 0.3 : 1) - hold * 0.9;
      if (tall > 0.01) { g.armL.rotation.x = lerp(g.armL.rotation.x, -1.25 + sin(time * 2.3) * 0.14, tall); g.foreL.rotation.x = lerp(g.foreL.rotation.x, -0.5, tall); }
      if (chop > 0) { const c = sin(chop * PI); g.armL.rotation.x = -2.3 * c; g.foreL.rotation.x = -0.4 - 0.7 * c; g.body.rotation.x = 0.22 * c; } else g.body.rotation.x = 0.07 * swing;
      g.armR.rotation.z = 0.1; g.armL.rotation.z = -0.1; g.body.position.y = joint('body')[1] + bob + sin(time * 1.9) * 0.005; g.body.rotation.y = a * 0.07 * swing; g.head.rotation.y = -a * 0.05 * swing + sin(time * 0.5) * 0.12 * (1 - swing); g.head.rotation.x = -0.05 * swing;
      if (riding) for (const [s, k] of [['R', 1], ['L', -1]]) { g[`leg${s}`].rotation.set(-1.1, 0, 0.5 * k); g[`shin${s}`].rotation.x = 1; } else { g.legR.rotation.z = g.legL.rotation.z = 0; }
      if (lamp) { root.updateMatrixWorld(true); hand.set(0, -0.27, 0.02); g.foreR.localToWorld(hand); root.worldToLocal(hand); lamp.position.copy(hand); lamp.rotation.set(sin(step * 1) * 0.16 * swing, 0, cos(step) * 0.1 * swing); }
    } };
}
