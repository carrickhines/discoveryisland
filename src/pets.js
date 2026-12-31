// The four pets: how they look, follow, do tricks and help. Their shapes come from models/cast.bin.
import * as THREE from '../vendor/three.module.js';
import { Kit, paint, post, block, ball } from './kit.js';
import { sin, cos, PI, abs, hypot, atan2, exp, lerp, max, min, angleTo, random } from './util.js';
import { heightAt } from './terrain.js';
import { floorAt, solidsNear, addSolid, LAMPS } from './scenery.js';
import { PETS } from './lessons/pets.js';

/** The meadow where pets wait. The gate looks at the village. */
export const MEADOW = { x: 47, z: 1, r: 5.6 }, GATE = { x: MEADOW.x - 7, z: MEADOW.z };
const LOOK = { dog: { size: 1.25, near: 1.5, stride: 11, speed: 6.4, hop: 0.05 }, hamster: { size: 1.35, near: 1.25, stride: 17, speed: 5.6, hop: 0.03 }, chicken: { size: 1.15, near: 1.4, stride: 13, speed: 5.4, hop: 0.03 }, moose: { size: 0.98, near: 2.5, stride: 6.5, speed: 7.6, hop: 0.05 } };
export const SADDLE = 1.33 * LOOK.moose.size, SWIFT = 1.75;

export function makePets(scene, cast) {
  const R = random(303), k = new Kit(), { x: mx, z: mz, r } = MEADOW;
  for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2 + PI / 22, px = mx + cos(a) * r, pz = mz + sin(a) * r, y = heightAt(px, pz); if (abs(angleTo(a, PI)) < 0.24) continue; k.at(px, y, pz, -a).add(post(0.07, 0.09, 1.15, 7), '#7a5438', [0, 0.45, 0]); addSolid({ x: px, z: pz, r: 0.35, h: 1.2, y, thin: true }); const b = a + PI * 2 / 22; if (abs(angleTo(b, PI)) < 0.24) continue; const qx = mx + cos(b) * r, qz = mz + sin(b) * r, l = hypot(qx - px, qz - pz); k.at((px + qx) / 2, (y + heightAt(qx, qz)) / 2, (pz + qz) / 2, atan2(px - qx, pz - qz)); for (const h of [0.45, 0.85]) k.add(block.cube, '#8f6644', [0, h, 0], [0.07, 0.1, l]); addSolid({ x: (px + qx) / 2, z: (pz + qz) / 2, r: 0.45, h: 1.2, y, thin: true }); }
  { const y = heightAt(mx + 3.2, mz), c = block.cube; k.at(mx + 3.3, y, mz, -PI / 2); k.add(c, '#8b5a3c', [0, 1, -0.6], [3, 2, 1.6]).add(c, '#2b2320', [0, 0.85, 0.22], [1.6, 1.6, 0.06]).add(c, '#4a3a30', [0, 1.7, 0.26], [1.9, 0.14, 0.1]); for (const s of [1, -1]) { k.add(c, '#46566c', [s * 0.86, 2.42, -0.55], [2.1, 0.12, 2.3], [0, 0, -s * 0.5]).add(c, '#4a3a30', [s * 0.86, 0.85, 0.26], [0.12, 1.7, 0.1]); } k.add(c, '#e2b659', [0, 2.1, 0.24], [0.5, 0.4, 0.06]); addSolid({ x: mx + 3.9, z: mz, r: 1.7, h: 3, y, cy: y + 1.5, cr: 1.7 });
    k.at(mx - 0.5, heightAt(mx, mz + 3.6), mz + 3.7, 0.3).add(c, '#7a5438', [0, 0.22, 0], [1.5, 0.36, 0.55]).add(c, '#6fb1c4', [0, 0.38, 0], [1.34, 0.06, 0.4]); k.at(mx + 1, heightAt(mx + 1, mz - 3.6), mz - 3.8, 0.5).add(post(0.5, 0.5, 0.8, 12), '#d9b45c', [0, 0.45, 0], 1, [PI / 2, 0, 0.2]).add(ball, '#e6c878', [0.7, 0.15, 0.3], [0.4, 0.18, 0.35]); for (const s of [1, -1]) { const gx = GATE.x + 1.4, gz = mz + s * 1.35; k.at(gx, heightAt(gx, gz), gz).add(post(0.09, 0.11, 2.4, 8), '#6b4a34', [0, 1.1, 0]); addSolid({ x: gx, z: gz, r: 0.16, h: 2.4, y }); } k.at(GATE.x + 1.4, heightAt(GATE.x + 1.4, mz), mz).add(block(0.12, 0.6, 3.1), '#8a5a3a', [0, 2.35, 0]); for (const [dx, dy, s] of [[0, -0.05, 0.13], [-0.16, 0.12, 0.06], [-0.05, 0.19, 0.06], [0.07, 0.18, 0.06], [0.17, 0.1, 0.06]]) k.add(ball, '#e2b659', [-0.07, 2.35 + dy, dx], [0.03, s, s]); LAMPS.push([GATE.x + 1.4, y + 2.6, mz, 1]); }
  k.mesh(scene);

  const bodies = {}; for (const p of PETS) {
    const root = new THREE.Group(), g = {}, names = ['body', 'head', 'tail', 'legFR', 'legFL', 'legBR', 'legBL', 'armR', 'armL'].filter((n) => cast[`${p.id}.${n}`]), base = cast[`${p.id}.body`].joint; for (const n of names) { const part = cast[`${p.id}.${n}`], m = new THREE.Mesh(part.geometry, paint), o = g[n] = new THREE.Group(), j = part.joint, leg = n.startsWith('leg') || n === 'body'; m.castShadow = true; o.add(m); o.position.set(...(leg ? j : j.map((v, i) => v - base[i]))); o.home = o.position.y; (leg ? root : g.body).add(o); }
    root.scale.setScalar(LOOK[p.id].size); scene.add(root); const i = PETS.indexOf(p), pen = [mx - 1.8 + (i % 2) * 2.4, mz - 1.7 + (i > 1 ? 3 : 0)];
    bodies[p.id] = { id: p.id, root, g, look: LOOK[p.id], x: pen[0], z: pen[1], y: heightAt(...pen), yaw: -PI / 2, pace: 0, step: i, pen, wander: null, wait: i, act: null, t: 0, errand: null, swing: 0 };
  }
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 8).rotateZ(PI / 2), new THREE.MeshLambertMaterial({ color: '#a8764a' })); log.position.set(0, 0.03, 0.24); log.visible = false; bodies.dog.g.head.add(log);
  // Hearts and notes float up when a pet is happy.
  const heart = new THREE.Shape(); heart.moveTo(0, -0.5); heart.bezierCurveTo(-0.9, 0.1, -0.45, 0.75, 0, 0.3); heart.bezierCurveTo(0.45, 0.75, 0.9, 0.1, 0, -0.5); const hearts = new THREE.InstancedMesh(new THREE.ShapeGeometry(heart), new THREE.MeshBasicMaterial({ color: '#ff7a8a', side: THREE.DoubleSide, fog: false }), 8), O = new THREE.Object3D(), up = []; hearts.count = 0; hearts.frustumCulled = false; scene.add(hearts);

  function walkTo(b, tx, tz, stop, dt, fast) {
    const dx = tx - b.x, dz = tz - b.z, d = hypot(dx, dz); if (d < stop) { b.pace = lerp(b.pace, 0, 1 - exp(-dt * 8)); return true; } const v = min(b.look.speed * (fast ? 1.15 : 1), max(1.2, (d - stop) * 3.2)); let nx = b.x + dx / d * v * dt, nz = b.z + dz / d * v * dt;
    for (const o of solidsNear(nx, nz)) { if (o.off || b.y > o.y + o.h) continue; const ox = nx - o.x, oz = nz - o.z, q = hypot(ox, oz), rr = o.r + 0.3; if (q < rr && q > 0.001) { const side = ox * dz - oz * dx > 0 ? 1 : -1; nx = o.x + ox / q * rr + side * oz / q * v * dt * 0.8; nz = o.z + oz / q * rr - side * ox / q * v * dt * 0.8; } }
    if (floorAt(nx, nz, b.y, 1.2) < -0.4) { b.pace = 0; return false; } b.yaw += angleTo(b.yaw, atan2(nx - b.x, nz - b.z)) * (1 - exp(-dt * 9)); b.x = nx; b.z = nz; b.pace = lerp(b.pace, min(1, v / 4.4), 1 - exp(-dt * 8)); return false;
  }
  function pose(b, dt, time, ground) {
    const { g, look: L, root } = b; b.y = Number.isFinite(ground) ? ground : lerp(b.y, floorAt(b.x, b.z, b.y + 0.4, 1.2), 1 - exp(-dt * 14)); b.step += dt * L.stride * (0.35 + b.pace) * (b.pace > 0.03 ? 1 : 0); b.swing = lerp(b.swing, b.pace, 1 - exp(-dt * 10)); const s = sin(b.step) * b.swing, bird = b.id === 'chicken'; let lift = abs(cos(b.step)) * L.hop * b.swing, turn = 0, tip = 0, roll = 0, nod = sin(time * 1.7 + b.wait) * 0.05, wag = sin(time * 6 + b.wait) * 0.18, flap = 0;
    g.legFR.rotation.x = s * 0.75; g.legFL.rotation.x = -s * 0.75; if (g.legBR) { g.legBR.rotation.x = -s * 0.75; g.legBL.rotation.x = s * 0.75; } if (bird) nod += sin(b.step * 2) * 0.12 * b.swing;
    if (b.act) { b.t += dt; const t = b.t, a = b.act; if (a === 'spin') { const u = min(1, t / 1.3); turn = u * PI * 4; lift += sin(u * PI) * 0.12; } else if (a === 'jump') { const u = (t / 0.62) % 1; lift += sin(u * PI) * (b.id === 'moose' ? 0.55 : 0.5); tip = -cos(u * PI) * 0.32; flap = sin(t * 40) * 0.9; } else if (a === 'speak') { nod = -0.35 + abs(sin(t * 9)) * -0.25; lift += abs(sin(t * 9)) * 0.03; flap = 0.4; } else if (a === 'dig') { tip = 0.3; g.legFR.rotation.x = sin(t * 26) * 0.9; g.legFL.rotation.x = -sin(t * 26) * 0.9; nod = 0.3; } else if (a === 'egg') { lift += -0.07 + abs(sin(t * 10)) * 0.04; flap = 0.5 + sin(t * 20) * 0.2; } else if (a === 'happy') { lift += abs(sin(t * 9)) * 0.12; wag *= 2.4; flap = sin(t * 30) * 0.6; } else if (a === 'huh') { roll = 0.12; g.head.rotation.z = sin(min(1, t * 3) * PI / 2) * 0.5; } if (t > { spin: 1.3, jump: 1.86, speak: 1.5, dig: 1.7, egg: 1.6, happy: 1.6, huh: 2 }[a]) { b.act = null; b.t = 0; } }
    if (b.act !== 'huh') g.head.rotation.z = lerp(g.head.rotation.z, 0, 0.15); if (b.sleeping) { lift = -0.09 * (b.id === 'chicken' ? 1.2 : 1); g.legFR.rotation.x = g.legFL.rotation.x = -1.3; if (g.legBR) g.legBR.rotation.x = g.legBL.rotation.x = 1.3; nod = 0.45; wag = 0; }
    g.head.rotation.x = nod; g.tail.rotation.y = b.id === 'dog' ? wag * 2.2 : wag * 0.4; if (g.armR) { g.armR.rotation.z = max(0, flap); g.armL.rotation.z = -max(0, flap); } root.position.set(b.x, b.y + lift * L.size, b.z); root.rotation.set(tip, b.yaw + turn, roll, 'YXZ');
  }
  const self = { bodies,
    /** Put a pet beside its mayor at once. */
    call(id, p) { const b = bodies[id]; if (!b) return; b.x = p.x - sin(p.yaw) * b.look.near; b.z = p.z - cos(p.yaw) * b.look.near; if (floorAt(b.x, b.z, p.y + 0.5, 1) < -0.4) { b.x = p.x; b.z = p.z; } b.y = p.y; b.yaw = p.yaw; b.errand = null; log.visible = false; },
    /** Stand in the open next to the mayor, where the camera can see. */
    show(id, p) { const b = bodies[id], big = id === 'moose' ? 2.6 : 1.5; let best = null; for (const a of [0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.6]) { const x = p.x + sin(p.yaw + a) * big, z = p.z + cos(p.yaw + a) * big; if (floorAt(x, z, p.y + 0.5, 1) > 0 && !solidsNear(x, z).some((o) => !o.off && p.y < o.y + o.h && hypot(o.x - x, o.z - z) < o.r + (id === 'moose' ? 1 : 0.4))) { best = [x, z]; break; } } if (best) { b.x = best[0]; b.z = best[1]; b.y = floorAt(b.x, b.z, p.y + 0.5, 1); b.yaw = atan2(p.x - b.x, p.z - b.z); } b.errand = null; b.pace = 0; log.visible = false; },
    perform(id, trick) { const b = bodies[id]; b.act = { fetch: 'happy', ride: 'happy' }[trick] || trick; b.t = 0; if (b.act === 'happy') self.love(id); },
    love(id) { const b = bodies[id]; for (let i = 0; i < 4; i++) up.push({ x: b.x, y: b.y + (id === 'moose' ? 2.1 : 0.9), z: b.z, t: -i * 0.18, a: i * 1.9 }); },
    /** `me` is { id, tricks, riding, away, still }: who is along, and whether he has to wait outside. */
    update(dt, time, p, me, eye, helps) {
      for (const id in bodies) { const b = bodies[id], mine = me && me.id === id; b.sleeping = false;
        if (mine && me.away) { b.root.visible = false; continue; }
        if (mine && me.riding) { b.root.visible = true; b.x = p.x; b.z = p.z; b.yaw = p.yaw; b.pace = p.pace * 1.15; b.act = null; pose(b, dt, time, p.y); continue; }
        if (mine) { b.root.visible = true; const d = hypot(p.x - b.x, p.z - b.z); if (d > 22 || abs(p.y - b.y) > 9) self.call(id, p);
          if (me.bed) { b.x = me.bed[0]; b.z = me.bed[1]; b.yaw = me.bed[2]; b.sleeping = true; b.pace = 0; }
          else if (me.still) { b.pace = 0; b.yaw += angleTo(b.yaw, atan2(p.x - b.x, p.z - b.z)) * (1 - exp(-dt * 6)); }
          else if (b.errand) { const e = b.errand; e.age += dt; if (e.go && (walkTo(b, e.x, e.z, e.near, dt, true) || e.age > 6)) { e.go = false; if (e.kind === 'dig') self.perform(id, 'dig'); else { log.visible = true; } } else if (!e.go && !b.act) { if (e.kind === 'dig') { helps(e.kind, b); b.errand = null; } else if (walkTo(b, p.x, p.z, 1.6, dt, true) || e.age > 14) { log.visible = false; helps(e.kind, b); b.errand = null; self.perform(id, 'fetch'); } } }
          else if (!b.act) walkTo(b, p.x - sin(p.yaw + 0.5) * b.look.near * 0.8, p.z - cos(p.yaw + 0.5) * b.look.near * 0.8, b.look.near * 0.55, dt); if (!b.errand && b.pace < 0.05 && !b.act && !me.bed) b.yaw += angleTo(b.yaw, atan2(p.x - b.x, p.z - b.z)) * (1 - exp(-dt * 3)); }
        else { const far = hypot(p.x - mx, p.z - mz) > 70; if (hypot(b.x - mx, b.z - mz) > r) { [b.x, b.z] = b.pen; b.y = heightAt(b.x, b.z); b.errand = null; if (id === 'dog') log.visible = false; } b.root.visible = !far; if (far) continue;
          if (b.wait > 0) { b.wait -= dt; b.pace = lerp(b.pace, 0, 0.1); if (hypot(p.x - b.x, p.z - b.z) < 6) b.yaw += angleTo(b.yaw, atan2(p.x - b.x, p.z - b.z)) * (1 - exp(-dt * 3)); } else { if (!b.wander) { const a = R.range(0, 6.28), q = R.range(0.3, 1.5); b.wander = [b.pen[0] + cos(a) * q, b.pen[1] + sin(a) * q]; b.since = 0; } b.since += dt; const sp = b.look.speed; b.look = { ...b.look, speed: 1.1 }; if (walkTo(b, ...b.wander, 0.2, dt) || b.since > 4) { b.wander = null; b.wait = R.range(2, 6); if (R.next() < 0.25) { b.act = R.pick(['happy', 'spin', 'speak']); b.t = 0; } } b.look = { ...b.look, speed: sp }; } }
        pose(b, dt, time); }
      let n = 0; for (const h of up) h.t += dt; while (up.length && up[0].t > 1.5) up.shift(); for (const h of up) { if (h.t < 0 || n > 7) continue; O.position.set(h.x + sin(h.t * 5 + h.a) * 0.18, h.y + h.t * 0.75, h.z + cos(h.a) * 0.16); O.rotation.set(0, atan2(eye.x - h.x, eye.z - h.z), 0); O.scale.setScalar(0.13 * min(1, h.t * 5) * (1 - max(0, h.t - 1) * 2)); O.updateMatrix(); hearts.setMatrixAt(n++, O.matrix); } hearts.count = n; hearts.instanceMatrix.needsUpdate = true;
    } };
  return self;
}
