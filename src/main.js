import * as THREE from '../vendor/three.module.js';
import { MAYORS, CAMERA, QUALITY, PLAYER } from './config.js';
import { sin, cos, hypot, atan2, exp, min, max, PI, abs, lerp, clamp, angleTo } from './util.js';
import { PLACES, heightAt, buildGround, buildSea } from './terrain.js';
import { plantTrees, plantGrass, buildVillage, buildLandmarks, buildSpan, buildRing, buildProjects, solidsNear } from './scenery.js';
import { hide } from './kit.js';
import { buildSky, DAY_LENGTH } from './sky.js';
import { loadCast, makeMayor } from './people.js';
import { makeStones, homes } from './stones.js';
import { makeControls } from './controls.js';
import { makePlayer, movePlayer, makeCamera } from './player.js';
import { makeTeacher } from './teach.js';
import { makeVoice } from './voice.js';
import { SKILLS, PATHS, rusty } from './lessons/index.js';
import { load, store } from './save.js';

const $ = (id) => document.getElementById(id), save = load(), cast = await loadCast('models/cast.bin');

/* ---------- picture ---------- */
const view = $('view'), gl = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' });
gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.3, 3200), S = QUALITY.shadowSize;

/* ---------- world ---------- */
const sky = buildSky(scene), sun = sky.sun; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 10, far: 200 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05;
buildGround(scene); const sea = buildSea(scene, sky.haze, sky.sea), village = buildVillage(scene), moving = buildLandmarks(scene), span = buildSpan(scene), ring = buildRing(scene, SKILLS.length), projects = buildProjects(scene);
const stones = makeStones(scene, cast), trees = plantTrees(scene, homes), grass = plantGrass(scene), built = { ...projects, bridge: span };
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 46, 14, 1, true).translate(0, 23, 0), new THREE.MeshBasicMaterial({ color: '#8ff2ff', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); scene.add(beam);

/* ---------- who is playing ---------- */
const mayors = Object.fromEntries(Object.entries(MAYORS).map(([k, look]) => { const m = makeMayor(cast, k, look.scale); scene.add(m.root); return [k, m]; })), START = { blue: [-0.95, 14.5], red: [0.95, 14.5] };
let me = null, player = makePlayer(0, 14.5, 0), cam = makeCamera(player), time = 0, clock = save.clock, savedAt = 0;
const controls = makeControls(view, $('stick'), $('knob'), $('jump')), voice = makeVoice(save.sound), kid = () => save.kids[me] || save.kids.blue;
const remember = () => { if (me) save.spots[me] = [+player.x.toFixed(1), +player.z.toFixed(1), +player.yaw.toFixed(2)]; save.clock = +(clock % 1).toFixed(4); save.seen = Date.now(); store(save); };
const teacher = makeTeacher({ el: $('panel'), save, kid, stones, voice, onChange: () => { remember(); hud(); }, onLearned(st, first) { if (first) { lit[st.i] = 0.001; } }, onBuilt(id) { built[id].open(); }, onClose() { cam.x = player.x; cam.z = player.z; $('play').classList.remove('busy'); hud(); } });
const lit = {}; // runes that have just been lit, and how long ago
for (const s of stones.list) if (save.awake[s.id]) { s.state = 'awake'; s.wake = 1; ring.light(s.i, true); stones.slate(s, teacher.slateFor(s), true); } for (const id in built) if (save.built[id]) built[id].open();

function choose(k) {
  voice.wake(); me = k; const spot = save.spots[k]; let ok = Array.isArray(spot) && spot.every(Number.isFinite); if (ok && solidsNear(spot[0], spot[1]).some((o) => !o.off && hypot(spot[0] - o.x, spot[1] - o.z) < o.r)) ok = false;
  player = makePlayer(ok ? spot[0] : START[k][0], ok ? spot[1] : START[k][1], ok ? spot[2] : PI); cam = makeCamera(player); save.mayor = k; $('start').hidden = true; if (!kid().chosen) pickPath(); else begin();
}
function pickPath() { $('path').hidden = false; $('play').hidden = true; }
function begin() {
  $('path').hidden = true; $('start').hidden = true; $('play').hidden = false; const now = Date.now(); if (kid().path === 'build') for (const r of Object.values(kid().skills)) if (r.learned && !r.placed) r.due = Math.min(r.due, now - 1);   // woken on an easy question: ask for a harder one
  for (const s of stones.list) if (s.state !== 'asleep') s.state = rusty(kid().skills[s.id], now) ? 'rusty' : 'awake';
  const awake = Object.keys(save.awake).length, hours = save.seen ? (now - save.seen) / 36e5 : 0, gain = Math.floor(min(8, hours) * awake * 1.5); if (gain >= 4 && hours > 0.5) { save.stock.wood += Math.ceil(gain / 2); save.stock.stone += Math.floor(gain / 2); toast(`While you were away, the stones gathered ${gain} things`); } else if (!awake) toast('Follow the light to a sleeping stone');
  remember(); hud(); if (PATHS[kid().path].aloud) voice.say(awake ? 'Welcome back, mayor!' : 'Follow the light to a sleeping stone.');
}
for (const k in MAYORS) $(`pick-${k}`).addEventListener('click', () => choose(k)); for (const p in PATHS) $(`path-${p}`).addEventListener('click', () => { kid().path = p; kid().chosen = true; begin(); });
const menu = (open) => { $('menu').hidden = !open; $('sound').textContent = `Sound: ${save.sound ? 'on' : 'off'}`; $('change').textContent = `Path: ${PATHS[kid().path].label}`; $('places').textContent = `Places found: ${Object.keys(PLACES).filter((p) => save.found[p]).length} of ${Object.keys(PLACES).length}`; };
$('more').addEventListener('click', () => menu($('menu').hidden)); $('home').addEventListener('click', () => { remember(); menu(false); me = null; $('start').hidden = false; $('play').hidden = true; }); $('change').addEventListener('click', () => { menu(false); pickPath(); }); $('sound').addEventListener('click', () => { save.sound = voice.on = !save.sound; if (!voice.on) voice.stop(); else voice.wake(); remember(); menu(true); }); $('parents').addEventListener('click', () => { menu(false); $('play').classList.add('busy'); teacher.report(); });
addEventListener('pagehide', remember); document.addEventListener('visibilitychange', () => document.hidden && (voice.stop(), remember()));

/* ---------- what to do next ---------- */
let toastUntil = 0; const toast = (t) => { $('toast').textContent = t; $('toast').classList.add('show'); toastUntil = time + 4.5; };
function nextGoal() { const list = PATHS[kid().path].skills, now = Date.now(), a = list.find((s) => !kid().skills[s.id]?.learned), b = list.find((s) => rusty(kid().skills[s.id], now)); const s = b && !a ? b : a; if (s) { const st = stones.get(s.id); return { x: st.x, z: st.z, name: st.name }; } if (!save.built.bridge) return { x: PLACES.bridge.x + 4, z: PLACES.bridge.z, name: 'the bridge' }; return null; }
let goal = null; const hud = () => { $('wood').textContent = save.stock.wood; $('stone').textContent = save.stock.stone; $('runes').textContent = `${Object.keys(save.awake).length}/${SKILLS.length}`; goal = me ? nextGoal() : null; };
let chops = 0, chopAt = null, chopWait = 0, act = null;
function lookAround(dt) {
  chopWait = max(0, chopWait - dt); act = null; if (!teacher.busy) {
    const st = stones.list.filter((s) => s.d < 2.9 * s.scale + 0.3).sort((a, b) => a.d - b.d)[0]; if (st) act = { label: `${st.state === 'asleep' ? 'Wake' : 'Teach'} ${st.name}`, run: () => startLesson(st) };
    else if (hypot(player.x + 9, player.z - 9) < 3.6) act = { label: 'Village plans', run: () => { $('play').classList.add('busy'); teacher.plans(); } };
    else if (!save.built.bridge && hypot(player.x - 333, player.z - 6) < 8) act = { label: 'Fix the bridge', run: () => { $('play').classList.add('busy'); teacher.bridge(); } };
    else { const o = solidsNear(player.x, player.z).filter((p) => p.kind === 'tree' || p.kind === 'rock').map((p) => [hypot(p.x - player.x, p.z - player.z) - p.r, p]).sort((a, b) => a[0] - b[0])[0]; if (o && o[0] < 1.15) { if (chopAt !== o[1]) { chopAt = o[1]; chops = 0; } act = { label: `${o[1].kind === 'tree' ? 'Chop' : 'Dig'} ${chops}/8`, run: () => chop(o[1]) }; } }
  }
  const b = $('act'); b.hidden = !act; if (act && b.textContent !== act.label) b.textContent = act.label;
}
function chop(o) { if (chopWait > 0) return; chopWait = 0.42; player.yaw = atan2(o.x - player.x, o.z - player.z); mayors[me].hit(); voice.play('chop'); if (++chops >= 8) { chops = 0; const w = o.kind === 'tree' ? 'wood' : 'stone'; save.stock[w]++; voice.play('got'); toast(`1 ${w}. Phew! A stone could do this for you`); hud(); } }
$('act').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); act?.run(); }); addEventListener('keydown', (e) => { if (e.code === 'KeyE' && act && !e.repeat) act.run(); });
function startLesson(st) { const a = atan2(player.x - st.x, player.z - st.z), d = 1.75 * st.scale; const nx = st.x + sin(a) * d, nz = st.z + cos(a) * d; player.x = nx; player.z = nz; player.y = heightAt(nx, nz); player.vx = player.vz = 0; player.yaw = a + PI; player.pace = 0; st.goal = null; st.carry = 0; $('play').classList.add('busy'); voice.wake(); teacher.open(st); }
function lookForPlaces() { for (const [k, p] of Object.entries(PLACES)) if (!save.found[k] && hypot(player.x - p.x, player.z - p.z) < p.r) { save.found[k] = 1; remember(); toast(k === 'islet' ? 'You reached the First New Shore! More islands are coming' : `You found ${p.name}`); voice.play('got'); } }

/* ---------- smoothness: measure it, show it, and drop sharpness before dropping frames ---------- */
let ratio = min(devicePixelRatio || 1, QUALITY.maxPixelRatio), shift = [0, 0];
function resize() { gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 66 : CAMERA.fov; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const meter = { frames: 0, since: 0, slow: 0, low: 999, age: 0 };
function measure(now) {
  meter.frames++; const span_ = now - meter.since; if (span_ < 1000) return; const fps = Math.round(meter.frames * 1000 / span_); meter.frames = 0; meter.since = now; if (span_ > 2500) return;
  if (++meter.age > 4) meter.low = min(meter.low, fps); $('speed').textContent = `${fps} fps${meter.low < 999 ? `, lowest ${meter.low}` : ''}`; meter.slow = fps < 45 ? meter.slow + 1 : 0; if (meter.slow >= 3 && ratio > QUALITY.minPixelRatio) { ratio = max(QUALITY.minPixelRatio, ratio - 0.25); meter.slow = 0; resize(); }
}

/* ---------- every frame ---------- */
const eye = new THREE.Vector3(), aim = new THREE.Vector3(), wantEye = new THREE.Vector3(), wantAim = new THREE.Vector3(), tip = new THREE.Vector3(); let close = 0;
function step(dt) {
  time += dt; clock += dt / DAY_LENGTH; const input = controls.read(), busy = teacher.busy; if (toastUntil && (busy || time > toastUntil)) { $('toast').classList.remove('show'); toastUntil = 0; }
  const st = teacher.stone, wide = innerWidth / innerHeight;
  if (me && !busy) { movePlayer(player, input, cam.yaw, dt); cam.update(input, dt); lookForPlaces(); if (time - savedAt > 6) { savedAt = time; remember(); } }
  if (me) { if (!cam.px) cam.update({ x: 0, y: 0, lookX: 0, lookY: 0 }, dt); wantEye.set(cam.px, cam.py, cam.pz); wantAim.set(cam.x, cam.y + 0.25, cam.z);
    if (busy && st) { const a = atan2(player.x - st.x, player.z - st.z) + 0.62, d = wide < 1 ? 5.4 : 4.3; wantEye.set(st.x + sin(a) * d, max(heightAt(st.x, st.z), heightAt(st.x + sin(a) * d, st.z + cos(a) * d)) + 1.75, st.z + cos(a) * d); wantAim.set(lerp(st.x, player.x, 0.3), heightAt(st.x, st.z) + 0.85, lerp(st.z, player.z, 0.3)); }
    if (busy && !st && player.x > 318) { wantEye.set(326, 9, 21); wantAim.set(346, 1.5, 6); }   // look along the gap
    close = lerp(close, busy ? 1 : 0, 1 - exp(-dt * 5)); const k = busy || close > 0.02 ? 1 - exp(-dt * (busy ? 4.5 : 9)) : 1; eye.lerp(wantEye, k); aim.lerp(wantAim, k); if (!busy && close <= 0.02) { eye.copy(wantEye); aim.copy(wantAim); }
    shift = wide < 1 ? [0, 0.29 * close] : [0.22 * close, 0]; }
  else { const a = sin(time * 0.12) * 0.2, d = wide < 1 ? 7.6 : 5, g = heightAt(0, 14.5); eye.set(sin(a) * d, g + 1.75, 14.5 + cos(a) * d); aim.set(0, g + (wide < 1 ? 0.6 : 0.98), 14.5); shift = [0, 0]; close = 0; }
  camera.position.copy(eye); camera.lookAt(aim); hide.value = me && !busy ? eye.distanceTo(aim) : 0; if (shift[0] || shift[1]) camera.setViewOffset(innerWidth, innerHeight, innerWidth * shift[0], innerHeight * shift[1], innerWidth, innerHeight); else if (camera.view?.enabled) camera.clearViewOffset();
  for (const k in mayors) { const m = mayors[k]; if (k === me) { m.root.position.set(player.x, player.y, player.z); m.root.rotation.y = player.yaw; m.update(dt, time, busy ? 0 : player.pace, player.air, busy && !!st); } else { const [x, z] = me ? [k === 'red' ? 3.4 : -3.4, 8.4] : START[k]; m.root.position.set(x, heightAt(x, z), z); m.root.rotation.y = me ? atan2(-x, 1 - z) : 0; m.update(dt, time + 1.4, 0, false, false); } }
  const fx = me ? player.x : 0, fz = me ? player.z : 8, fy = me ? player.y : 3; stones.update(dt, time, me ? player : { x: 0, z: 40 }, busy ? st : null, (s) => { save.stock[s.gives] += 2; hud(); }); trees.update(fx, fz); grass.update(fx, fz);
  const extra = [], glow = 0.35 + 0.65 * sky.now.glow; for (const s of stones.list) if (save.awake[s.id]) { const p = ring.runes[s.i]; let v = 1; if (lit[s.i]) { lit[s.i] += dt; const f = max(0, 1 - lit[s.i] / 5); v += f * 5 * abs(sin(lit[s.i] * 5)); ring.flash(s.i, f); if (!f) delete lit[s.i]; } if (hypot(p.x - fx, p.z - fz) < 260) extra.push([p.x, p.y, p.z, 0.28 * v * glow, 1]); }
  if (me === 'blue' || !me) { const m = mayors.blue; m.lamp.getWorldPosition(tip); extra.push([tip.x, tip.y - 0.2, tip.z, 0.3 * glow, 0]); }
  sky.update(clock, time, camera.position, fx, fz, extra); sea.t.value = time; const n = sky.now, grid = S * 2 / 2048 * 8; sun.target.position.set(Math.round(fx / grid) * grid, Math.round(fy), Math.round(fz / grid) * grid); sun.position.copy(n.dir).normalize().multiplyScalar(92).add(sun.target.position);
  village.glow.color.setScalar(0.55 + 0.75 * n.glow); moving.sails.rotation.z = -time * 0.7; moving.boat.position.y = 0.14 * sin(time * 1.3); moving.boat.rotation.z = 0.05 * sin(time * 1.1); village.flame.scale.set(1, 1 + 0.14 * sin(time * 13) + 0.08 * sin(time * 21), 1);
  beam.visible = !!goal && !busy; if (beam.visible) { beam.position.set(goal.x, heightAt(goal.x, goal.z) - 1, goal.z); beam.material.opacity = (0.13 + 0.05 * sin(time * 2)) * clamp((hypot(goal.x - fx, goal.z - fz) - 2.5) / 5) * (1.5 - 0.5 * n.glow); const d = hypot(goal.x - fx, goal.z - fz), a = atan2(goal.x - fx, goal.z - fz) - cam.yaw - PI; $('goal').hidden = d < 4; $('goal-name').textContent = `${goal.name}, ${Math.round(d * 3.28 / 5) * 5} ft`; $('arrow').style.transform = `rotate(${(-a * 180 / PI).toFixed(0)}deg)`; } else $('goal').hidden = true;
  if (me) lookAround(dt); if (!window.skipDraw) { gl.info.reset(); gl.render(scene, camera); }
}
function loop(now) { const dt = min(0.05, max(0.001, (now - last) / 1000)); last = now; step(dt); measure(now); requestAnimationFrame(loop); } let last = 0;
$('loading').remove(); $('start').hidden = false; if (MAYORS[save.mayor]) $(`pick-${save.mayor}`).classList.add('last'); hud(); void angleTo; void cos;
/** For the test suite: drive the game without a clock. */
window.island = { step, choose, controls, save, stones, teacher, trees: trees.count, info: gl.info, PLAYER, setClock(v) { clock = v; }, get act() { return act; }, get goal() { return goal; }, get player() { return player; }, get cam() { return cam; }, moveTo(x, z, yaw) { player = makePlayer(x, z, yaw ?? player.yaw); cam = makeCamera(player); close = 0; } };
if (!window.holdIsland) requestAnimationFrame(loop);
