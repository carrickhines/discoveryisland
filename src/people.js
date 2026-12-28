// The two mayors and the acorn-capped villagers. Everyone faces +z at rest.
import * as THREE from '../vendor/three.module.js';
import { Kit, paint, ball, dome, ring, post, block } from './kit.js';
import { sin, cos, PI, abs, sqrt, exp, lerp } from './util.js';

const eyes = (() => { const k = new Kit(); for (const s of [-1, 1]) k.add(ball, '#fff', [s * 0.18, 0, 0], [0.145, 0.165, 0.08]).add(ball, '#1b2433', [s * 0.17, -0.005, 0.05], [0.085, 0.105, 0.05]).add(ball, '#fff', [s * 0.17 + 0.035, 0.045, 0.095], 0.026); return k.geometry(); })();
const part = (parent, kit, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); kit.mesh(g); parent.add(g); return g; };

export function makeMayor(look) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  part(body, new Kit().add(post(0.2, 0.3, 0.55, 14), look.coat, [0, 0.52, 0]).add(ring(0.2, 0.085), look.hat, [0, 0.8, 0], 1, [PI / 2, 0, 0])
    .add(block(0.14, 0.36, 0.07, 0.03), look.hat, [-0.12, 0.61, 0.25], 1, [-0.15, 0, 0.1]).add(ball, '#ffc93c', [0.12, 0.58, 0.27], [0.08, 0.08, 0.04]));
  const head = new Kit().add(ball, look.skin, [0, 0.3, 0], [0.42, 0.4, 0.4]).add(ball, look.hair, [0, 0.4, -0.07], [0.45, 0.38, 0.41])
    .add(post(0.62, 0.62, 0.07, 22), look.hat, [0, 0.58, -0.03]).add(post(0.3, 0.4, 0.36, 18), look.hat, [0, 0.76, -0.03]).add(post(0.395, 0.405, 0.1, 18), '#fff6df', [0, 0.64, -0.03])
    .add(ring(0.075, 0.02, PI, 12), '#5a2a33', [0, 0.18, 0.385], 1, [-0.1, 0, PI]);
  for (const s of [-1, 1]) head.add(ball, '#f79a8b', [s * 0.27, 0.2, 0.3], [0.06, 0.04, 0.03]);
  const h = part(body, head, 0, 0.86, 0), e = new THREE.Mesh(eyes, paint); e.position.set(0, 0.32, 0.36); h.add(e);
  const limb = (s) => new Kit().add(ball, look.coat, [s * 0.03, -0.14, 0], [0.1, 0.19, 0.1]).add(ball, look.skin, [s * 0.04, -0.32, 0.01], 0.085);
  const leg = () => new Kit().add(post(0.1, 0.1, 0.24, 9), '#3b4a66', [0, -0.12, 0]).add(ball, '#5a3b28', [0, -0.25, 0.05], [0.13, 0.09, 0.18]);
  const armL = part(body, limb(-1), -0.29, 0.75, 0), armR = part(body, limb(1), 0.29, 0.75, 0), legL = part(root, leg(), -0.13, 0.33, 0), legR = part(root, leg(), 0.13, 0.33, 0);
  root.scale.setScalar(look.scale);
  let step = 0, swing = 0;
  return { root,
    /** `pace` runs from 0, standing, to 1, full speed. `air` is true mid-jump. */
    update(dt, time, pace, air) {
      if (pace > 0.02) step += dt * (4 + pace * 9);
      swing = lerp(swing, pace, 1 - exp(-dt * 10));
      const a = sin(step) * 0.85 * swing;
      legL.rotation.x = air ? 0.5 : a; legR.rotation.x = air ? -0.35 : -a; armL.rotation.x = air ? -2.5 : -a * 0.9; armR.rotation.x = air ? -2.5 : a * 0.9;
      armL.rotation.z = -0.16; armR.rotation.z = 0.16;
      body.position.y = abs(cos(step)) * 0.07 * swing + sin(time * 2.2) * 0.008; body.rotation.x = 0.1 * swing; h.rotation.z = sin(step) * 0.05 * swing;
      e.scale.y = (time * 0.31) % 1 < 0.035 ? 0.12 : 1;
    } };
}

export function makeVillager(skin, cap) {
  const root = new THREE.Group(), k = new Kit();
  k.add(ball, skin, [0, 0.5, 0], [0.46, 0.5, 0.43]).add(ball, skin, [0, 0.3, 0], [0.5, 0.31, 0.47]).add(dome, cap, [0, 0.72, 0], [0.53, 0.42, 0.51])
    .add(ring(0.49, 0.065), cap, [0, 0.73, 0], [1, 0.96, 1], [PI / 2, 0, 0]).add(post(0.035, 0.06, 0.22, 7), '#6d4630', [0.02, 1.2, 0], 1, [0, 0, -0.25]);
  for (let i = 0; i < 12; i++) { const a = i * 2.4, q = 0.2 + 0.24 * ((i * 7 % 10) / 10); k.add(ball, '#fff6df', [cos(a) * q, 0.72 + 0.42 * sqrt(1 - (q / 0.53) ** 2), sin(a) * q], [0.045, 0.03, 0.045]); }
  for (const s of [-1, 1]) k.add(ball, '#f58a7e', [s * 0.31, 0.4, 0.33], [0.07, 0.045, 0.04]).add(ball, skin, [s * 0.17, 0.05, 0.08], [0.14, 0.08, 0.19]);
  k.add(ball, skin, [-0.48, 0.42, 0.06], [0.1, 0.15, 0.1], [0, 0, -0.4]).add(ball, '#5a2a33', [0, 0.36, 0.44], [0.045, 0.055, 0.03]);
  k.mesh(root); const e = new THREE.Mesh(eyes, paint); e.position.set(0, 0.56, 0.395); root.add(e);
  const arm = part(root, new Kit().add(ball, skin, [0.02, 0.1, 0.02], [0.1, 0.17, 0.1]), 0.48, 0.42, 0.05);
  const phase = skin.charCodeAt(2) + cap.charCodeAt(3);
  return { root, update(time, near) {
    const p = time + phase; e.scale.y = (p * 0.29) % 1 < 0.035 ? 0.12 : 1;
    root.scale.y = 1 + 0.025 * sin(p * 2.6); arm.rotation.z = near ? 0.35 * sin(p * 9) - 0.5 : -2.2;
  } };
}
