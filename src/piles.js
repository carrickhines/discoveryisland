// The village stockpile. Every log and stone the mayors own is really there, ten to a layer.
import * as THREE from '../vendor/three.module.js';
import { Kit, post, block, paint } from './kit.js';
import { sin, PI, floor, min, max, lerp } from './util.js';
import { heightAt } from './terrain.js';
import { addSolid } from './scenery.js';

export const PILES = { wood: { x: 8, z: -8, turn: 0.35 }, stone: { x: 2.4, z: -9.4, turn: 0.05 } };
const FULL = 200, FLY = 26;

export function makePiles(scene) {
  const O = new THREE.Object3D(), shapes = {
    wood: new Kit().add(post(0.13, 0.13, 1.5, 9), '#8f5f3c', [0, 0, 0], 1, [PI / 2, 0, 0]).add(post(0.105, 0.105, 1.52, 9), '#f0c98d', [0, 0, 0], 1, [PI / 2, 0, 0]).geometry(),
    stone: new Kit().add(block(0.42, 0.28, 0.42, 0.04), '#a9b4bc').geometry() }, sets = {};
  for (const kind of ['wood', 'stone']) {
    const { x, z, turn } = PILES[kind], y = heightAt(x, z), up = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)), new THREE.Vector3(1, 1, 1)), k = new Kit().at(x, y, z, turn);
    // A base with uprights, and a board that says how many.
    if (kind === 'wood') { k.add(block(3.1, 0.12, 0.2), '#5b4a3c', [0, 0.05, 0.45]).add(block(3.1, 0.12, 0.2), '#5b4a3c', [0, 0.05, -0.45]).add(block(3.1, 0.12, 0.2), '#5b4a3c', [0, 0.05, -1.2]).add(block(3.1, 0.12, 0.2), '#5b4a3c', [0, 0.05, -2.1]); for (const s of [-1, 1]) for (const d of [0.4, -2]) k.add(post(0.06, 0.07, 2.9, 7), '#5b4a3c', [s * 1.5, 1.4, d]); }
    else k.add(block(2.5, 0.14, 2.3), '#5f656d', [0, 0.04, -0.5]);
    k.add(post(0.06, 0.07, 1.3, 7), '#5b4a3c', [-2, 0.6, 0.7]).add(block(1.06, 0.62, 0.09), '#8a5a3a', [-2, 1.4, 0.7]).mesh(scene);
    const c = document.createElement('canvas'); c.width = 192; c.height = 112; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const board = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.54), new THREE.MeshBasicMaterial({ map: tex })); board.position.set(-2, 1.4, 0.752).applyMatrix4(up); board.rotation.y = turn; scene.add(board);
    const spot = (i) => { const n = i % 100, back = i >= 100 ? 1 : 0, layer = floor(n / 10), j = n % 10; return kind === 'wood' ? new THREE.Vector3(-1.21 + j * 0.268, 0.24 + layer * 0.262, -back * 1.62).applyMatrix4(up) : new THREE.Vector3(-0.88 + (j % 5) * 0.44, 0.26 + layer * 0.29, 0.22 - floor(j / 5) * 0.44 - back * 1).applyMatrix4(up); };
    const mesh = new THREE.InstancedMesh(shapes[kind], paint, FULL), fly = new THREE.InstancedMesh(shapes[kind], paint, FLY), tone = new THREE.Color(); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = fly.frustumCulled = false; fly.count = 0; scene.add(mesh, fly);
    for (let i = 0; i < FULL; i++) { O.position.copy(spot(i)); O.rotation.set(0, turn + sin(i * 7.3) * 0.03, 0); O.updateMatrix(); mesh.setMatrixAt(i, O.matrix); mesh.setColorAt(i, tone.setScalar(0.88 + 0.12 * sin(i * 3.7) * (kind === 'wood' ? 1 : 1.4))); }
    sets[kind] = { mesh, fly, spot, turn, air: [], shown: -1, c, tex, at: new THREE.Vector3(0, 0, 0).applyMatrix4(up) };
  }
  addSolid({ ...PILES.wood, r: 1.45, h: 2.6, y: 3.4 }); addSolid({ ...PILES.stone, r: 1.35, h: 2.6, y: 3.4 });
  const count = (s, n) => { if (s.shown === n) return; s.shown = n; s.mesh.count = min(FULL, max(0, n)); const g = s.c.getContext('2d'); g.fillStyle = '#1c3a44'; g.fillRect(0, 0, 192, 112); g.fillStyle = '#c9fbff'; g.font = '700 76px "Avenir Next", "Trebuchet MS", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 96, 62); s.tex.needsUpdate = true; };
  return { sets,
    /** Things fly from a spot to the pile, or from the pile to a spot. Only for show: the numbers are already saved. */
    send(kind, n, from, to) { const s = sets[kind], shown = min(n, 12); for (let i = 0; i < shown && s.air.length < FLY; i++) s.air.push({ t: -i * 0.13, from: from || null, to: to || null, more: i === shown - 1 ? n - shown + 1 : 1 }); },
    update(dt, stock, onLand) {
      for (const kind in sets) { const s = sets[kind]; let coming = 0, k = 0; for (const a of s.air) if (!a.to) coming += a.more; const base = max(0, stock[kind] - coming);
        s.air = s.air.filter((a) => { a.t += dt / 1.05; if (a.t < 1) return true; if (!a.to) onLand?.(kind, a.more); return false; });
        for (const a of s.air) { if (a.t < 0) continue; const top = s.spot(min(FULL - 1, base + k)), p = a.from || top, q = a.to || top; O.position.set(lerp(p.x, q.x, a.t), lerp(p.y, q.y, a.t) + sin(a.t * PI) * 2.6, lerp(p.z, q.z, a.t)); O.rotation.set(a.t * 6.28, s.turn + a.t * 3.14, 0); O.updateMatrix(); s.fly.setMatrixAt(k++, O.matrix); }
        s.fly.count = k; s.fly.instanceMatrix.needsUpdate = true; count(s, base); }
    } };
}
