import * as THREE from '../vendor/three.module.js';
import { MAYORS, CAMERA, QUALITY, PLAYER } from './config.js';
import { sin, cos, hypot, atan2, exp, min, max, floor, random, angleTo } from './util.js';
import { PLACES, heightAt, buildGround, buildSea } from './terrain.js';
import { plantTrees, plantGrass, buildVillage, buildLandmarks, buildSky, solidsNear } from './scenery.js';
import { makeMayor, makeVillager } from './people.js';
import { makeControls } from './controls.js';
import { makePlayer, movePlayer, makeCamera } from './player.js';
import { load, store } from './save.js';

const $ = (id) => document.getElementById(id);
const save = load();

/* ---------- picture ---------- */
const view = $('view'), gl = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' });
gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.3, 3200);
const haze = new THREE.Color('#bfe9fb'), high = new THREE.Color('#1f86dd');
scene.fog = new THREE.Fog(haze, 130, 1250);
scene.add(new THREE.HemisphereLight('#d6eeff', '#8f9a5c', 1.75));
const sun = new THREE.DirectionalLight('#fff0cf', 3.1), S = QUALITY.shadowSize, SUN = new THREE.Vector3(0.52, 0.72, 0.42).multiplyScalar(90);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 10, far: 200 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);

/* ---------- world ---------- */
buildGround(scene);
const sea = buildSea(scene, haze), sky = buildSky(scene, haze, high), flame = buildVillage(scene), moving = buildLandmarks(scene), trees = plantTrees(scene), grass = plantGrass(scene);

// The villagers know nothing yet, so all they can say is this.
const NOISES = ['Buh?', 'Wuh?', 'Gah!', 'Moo?', 'Hmmm?', 'Pip!'], SKIN = ['#f4c58f', '#eeb079', '#f7d3a4', '#e59f6d'], CAPS = ['#d9534a', '#5aa83c', '#f2a33a', '#8c6bd1', '#3aa6b0', '#e86a9a', '#3f7fd0'];
const R = random(3), villagers = [[-4, 6, 1], [5, -3, 1], [-9, -4, 1], [11, 2, 0], [-15, 14, 0], [2, 9, 1], [22, -7, 1], [329, 6.6, 0], [-20.8, 281, 0], [-86, -52, 0], [77, 61, 0], [-191, 60, 0]].map(([x, z, roams], i) => {
  const v = makeVillager(SKIN[i % 4], CAPS[i % 7]); scene.add(v.root);
  return { ...v, x, z, hx: x, hz: z, tx: x, tz: z, wait: R.range(1, 5), roams, turn: R.range(0, 6), say: NOISES[i % 6], high: x > 300 ? 2.75 : z > 250 ? 1.2 : null };
});
function stepVillager(v, dt, time, p) {
  const d = hypot(p.x - v.x, p.z - v.z), near = d < 6.5; let walk = false;
  if (near) v.turn += angleTo(v.turn, atan2(p.x - v.x, p.z - v.z)) * (1 - exp(-dt * 6));
  else if (v.roams) {
    const dx = v.tx - v.x, dz = v.tz - v.z, left = hypot(dx, dz);
    if (left < 0.3 || v.wait > 0) { v.wait -= dt; if (v.wait <= 0 && left < 0.3) { v.tx = v.hx + R.range(-7, 7); v.tz = v.hz + R.range(-7, 7); } if (left < 0.3 && v.wait <= 0) v.wait = 0; }
    if (left >= 0.3 && v.wait <= 0) {
      const nx = v.x + dx / left * dt * 1.1, nz = v.z + dz / left * dt * 1.1;
      if (solidsNear(nx, nz).some((o) => hypot(nx - o.x, nz - o.z) < o.r + 0.45)) { v.tx = v.x; v.tz = v.z; v.wait = R.range(1, 4); }
      else { v.x = nx; v.z = nz; walk = true; v.turn += angleTo(v.turn, atan2(dx, dz)) * (1 - exp(-dt * 5)); if (left < 0.4) { v.wait = R.range(1.5, 5); v.tx = v.x; v.tz = v.z; } }
    }
  }
  v.root.position.set(v.x, (v.high ?? heightAt(v.x, v.z)) + (walk ? Math.abs(sin(time * 8)) * 0.09 : near ? Math.abs(sin(time * 5)) * 0.05 : 0), v.z); v.root.rotation.set(0, v.turn, walk ? sin(time * 8) * 0.07 : 0); v.update(time, near); v.near = near; v.d = d;
}

/* ---------- the two mayors ---------- */
const mayors = Object.fromEntries(Object.entries(MAYORS).map(([k, look]) => { const m = makeMayor(look); scene.add(m.root); return [k, m]; }));
const START = { blue: [-1.1, 13], red: [1.1, 13] };
let me = null, other = null, player = makePlayer(0, 13, 0), cam = makeCamera(player);
const controls = makeControls(view, $('stick'), $('knob'), $('jump'));

function choose(k) {
  me = k; other = k === 'blue' ? 'red' : 'blue'; const spot = save.spots[k], ok = Array.isArray(spot) && spot.every(Number.isFinite);
  player = makePlayer(ok ? spot[0] : START[k][0], ok ? spot[1] : START[k][1], ok ? spot[2] : Math.PI); cam = makeCamera(player);
  save.mayor = k; store(save); $('start').hidden = true; $('play').hidden = false; $('tip').classList.add('show'); setTimeout(() => $('tip').classList.remove('show'), 9000); showFound();
}
for (const k in MAYORS) $(`pick-${k}`).addEventListener('click', () => choose(k));
$('home').addEventListener('click', () => { remember(); me = null; $('start').hidden = false; $('play').hidden = true; });
const remember = () => { if (me) { save.spots[me] = [+player.x.toFixed(1), +player.z.toFixed(1), +player.yaw.toFixed(2)]; store(save); } };
addEventListener('pagehide', remember); document.addEventListener('visibilitychange', () => document.hidden && remember());

/* ---------- finding places ---------- */
const spots = Object.entries(PLACES); let toastUntil = 0;
const showFound = () => { $('found').textContent = `Places found: ${spots.filter(([k]) => save.found[k]).length} of ${spots.length}`; };
function lookForPlaces(time) {
  for (const [k, p] of spots) if (!save.found[k] && hypot(player.x - p.x, player.z - p.z) < p.r) { save.found[k] = 1; remember(); showFound(); $('toast').textContent = `You found ${p.name}`; $('toast').classList.add('show'); toastUntil = time + 4; }
  if (toastUntil && time > toastUntil) { $('toast').classList.remove('show'); toastUntil = 0; }
}
const bubbles = Array.from({ length: 3 }, () => { const e = document.createElement('div'); e.className = 'bubble'; $('bubbles').append(e); return e; }), spot3 = new THREE.Vector3();
function drawBubbles() {
  const near = me ? villagers.filter((v) => v.near).sort((a, b) => a.d - b.d) : [];
  bubbles.forEach((e, i) => { const v = near[i]; if (!v) { e.style.opacity = 0; return; } spot3.set(v.x, v.root.position.y + 1.6, v.z).project(camera); if (e.textContent !== v.say) e.textContent = v.say; e.style.opacity = spot3.z < 1 ? 1 : 0; e.style.transform = `translate(-50%,-100%) translate(${((spot3.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((-spot3.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px)`; });
}

/* ---------- smoothness: measure it, show it, and drop sharpness before dropping frames ---------- */
let ratio = min(devicePixelRatio || 1, QUALITY.maxPixelRatio);
function resize() { gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 66 : CAMERA.fov; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const meter = { frames: 0, since: 0, slow: 0, low: 999, age: 0 };
function measure(now) {
  meter.frames++; const span = now - meter.since; if (span < 1000) return;
  const fps = Math.round(meter.frames * 1000 / span); meter.frames = 0; meter.since = now;
  if (span > 2500) return;                                             // the page was asleep
  if (++meter.age > 4) meter.low = min(meter.low, fps);
  $('speed').textContent = `${fps} fps${meter.low < 999 ? `, lowest ${meter.low}` : ''}`;
  meter.slow = fps < 45 ? meter.slow + 1 : 0;
  if (meter.slow >= 3 && ratio > QUALITY.minPixelRatio) { ratio = max(QUALITY.minPixelRatio, ratio - 0.25); meter.slow = 0; resize(); }
}

/* ---------- every frame ---------- */
let time = 0, last = 0, saved = 0;
function step(dt) {
  time += dt; const input = controls.read();
  if (me) { movePlayer(player, input, cam.yaw, dt); cam.update(input, dt); camera.position.set(cam.px, cam.py, cam.pz); camera.lookAt(cam.x, cam.y + 0.25, cam.z); lookForPlaces(time); if (time - saved > 5) { saved = time; remember(); } }
  else { const a = sin(time * 0.12) * 0.22, wide = innerWidth / innerHeight, d = wide < 1 ? 8.4 : 5.8, g = heightAt(0, 13); camera.position.set(sin(a) * d, g + 1.9, 13 + cos(a) * d); camera.lookAt(0, g + (wide < 1 ? 0.35 : 0.72), 13); }
  for (const k in mayors) {
    const m = mayors[k];
    if (k === me) { m.root.position.set(player.x, player.y, player.z); m.root.rotation.y = player.yaw; m.update(dt, time, player.pace, player.air); }
    else { const [x, z] = me ? [other === 'red' ? 3.2 : -3.2, 5.6] : START[k]; m.root.position.set(x, heightAt(x, z), z); m.root.rotation.y = me ? atan2(-x, 1 - z) : 0; m.update(dt, time + 1.4, 0, false); }
  }
  const fx = me ? player.x : 0, fz = me ? player.z : 8, fy = me ? player.y : 3;
  for (const v of villagers) stepVillager(v, dt, time, me ? player : { x: 0, z: 999 });
  trees.update(fx, fz); grass.update(fx, fz); sky.update(time, camera.position.x, camera.position.z); sea.t.value = time;
  const grid = S * 2 / 2048 * 8; sun.target.position.set(Math.round(fx / grid) * grid, Math.round(fy), Math.round(fz / grid) * grid); sun.position.copy(sun.target.position).add(SUN);
  moving.sails.rotation.z = -time * 0.7; moving.boat.position.y = 0.14 * sin(time * 1.3); moving.boat.rotation.z = 0.05 * sin(time * 1.1); flame.scale.set(1, 1 + 0.14 * sin(time * 13) + 0.08 * sin(time * 21), 1);
  gl.render(scene, camera); drawBubbles();
}
function loop(now) { const dt = min(0.05, max(0.001, (now - last) / 1000)); last = now; step(dt); measure(now); requestAnimationFrame(loop); }

$('loading').remove(); $('start').hidden = false;
if (save.mayor && MAYORS[save.mayor]) $(`pick-${save.mayor}`).classList.add('last');
/** For the test suite: drive the game without a clock. */
window.island = { step, choose, controls, save, trees: trees.count, info: gl.info, floor, PLAYER, villagers, get player() { return player; }, get cam() { return cam; }, moveTo(x, z, yaw) { player = makePlayer(x, z, yaw ?? player.yaw); cam = makeCamera(player); } };
if (!window.holdIsland) requestAnimationFrame(loop);
