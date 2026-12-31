import * as THREE from '../vendor/three.module.js';
import { MAYORS, CAMERA, QUALITY, PLAYER } from './config.js';
import { sin, cos, hypot, atan2, exp, min, max, PI, abs, lerp, clamp, angleTo } from './util.js';
import { PLACES, heightAt, buildGround, buildSea } from './terrain.js';
import { plantTrees, plantGrass, buildVillage, buildLandmarks, buildSpan, buildRing, buildProjects, solidsNear, floorAt } from './scenery.js';
import { hide, open as peep } from './kit.js';
import { makeHouses, PLOTS } from './houses.js';
import { makePiles } from './piles.js';
import { nextGoal } from './goals.js';
import { STAGES } from './lessons/house.js';
import { makeCave, toolMesh, caveAt, MOUTH, BENCH, SPOTS, NODES } from './cave.js';
import { makePets, GATE, MEADOW, SADDLE, SWIFT } from './pets.js';
import { PETS } from './lessons/pets.js';
import { GEMS, doorRunes } from './lessons/cave.js';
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
const stones = makeStones(scene, cast), houses = makeHouses(scene), piles = makePiles(scene), cave = makeCave(scene, save), pets = makePets(scene, cast), trees = plantTrees(scene, [...homes, ...[[0, 0], [4, 4], [4, -4], [-4, 4], [-4, -4], [-7, 0]].map(([a, b]) => ({ x: MEADOW.x + a, z: MEADOW.z + b })), ...PLOTS.flatMap((p) => [[-3, -3], [3, -3], [3, 3], [-3, 3], [0, 6]].map(([a, b]) => p.out(a, b)).map(([x, z]) => ({ x, z })))]), grass = plantGrass(scene), built = { ...projects, bridge: span };
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 46, 14, 1, true).translate(0, 23, 0), new THREE.MeshBasicMaterial({ color: '#8ff2ff', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); scene.add(beam);
// Arrows on the ground that lead to the next thing, and a pointer that bobs above it.
const arrow = new THREE.Shape(); arrow.moveTo(0, 0.42); arrow.lineTo(0.36, -0.06); arrow.lineTo(0.36, -0.34); arrow.lineTo(0, 0.12); arrow.lineTo(-0.36, -0.34); arrow.lineTo(-0.36, -0.06); arrow.closePath();
const TRAIL = 16, guide = new THREE.InstancedMesh(new THREE.ShapeGeometry(arrow).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: '#9af4ff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false }), TRAIL); guide.frustumCulled = false; guide.count = 0; scene.add(guide);
const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.72, 4).rotateX(PI), new THREE.MeshBasicMaterial({ color: '#9af4ff', fog: false })); pointer.visible = false; scene.add(pointer);
for (const p of PLOTS) houses.set(p.id, save.houses[p.id] || null);

/* ---------- who is playing ---------- */
const mayors = Object.fromEntries(Object.entries(MAYORS).map(([k, look]) => { const m = makeMayor(cast, k, look.scale); scene.add(m.root); return [k, m]; })), START = { blue: [-0.95, 14.5], red: [0.95, 14.5] };
let inCave = false, trip = null, heldFor = 0; const tools = () => save.tools[me] || {}, held = Object.fromEntries(['axe', 'pick', 'axe2', 'pick2'].map((k) => [k, toolMesh(k)])); cave.see(() => !!tools().lantern);
let riding = false, helpIn = 20; const petNow = () => { const id = save.pet[me], p = save.pets[me]?.[id]; return p ? { id, ...p } : null; };
function ride(v) { const p = petNow(); riding = !!v && p?.id === 'moose' && !!p.tricks.ride && !inCave && !houses.inside(player.x, player.z); for (const k in mayors) mayors[k].sit(riding && k === me); player.swift = riding ? SWIFT : 1; if (riding) { player.x = pets.bodies.moose.x; player.z = pets.bodies.moose.z; toast(`You are riding ${p.name}!`); } }
let me = null, player = makePlayer(0, 14.5, 0), cam = makeCamera(player), time = 0, clock = save.clock, savedAt = 0;
const controls = makeControls(view, $('stick'), $('knob'), $('jump')), voice = makeVoice(save.sound), kid = () => save.kids[me] || save.kids.blue;
const remember = () => { if (me && inCave) save.spots[me] = [+MOUTH.x.toFixed(1), +MOUTH.z.toFixed(1), +MOUTH.turn.toFixed(2)]; else if (me) save.spots[me] = [+player.x.toFixed(1), +player.z.toFixed(1), +player.yaw.toFixed(2)]; save.clock = +(clock % 1).toFixed(4); save.seen = Date.now(); store(save); };
let site = null; const at = (x, z, up = 1.2) => new THREE.Vector3(x, heightAt(x, z) + up, z);
const teacher = makeTeacher({ el: $('panel'), save, kid, who: () => me, stones, voice, nextName: () => findGoal().name, onGift: (kind, n, st) => piles.send(kind, n, at(st.x, st.z)), onPay(plot, cost) { const p = PLOTS.find((q) => q.id === plot), to = p ? at(p.x, p.z) : plot === 'bench' ? at(BENCH.x, BENCH.z) : at(-7, 11); for (const k of ['wood', 'stone']) if (cost[k]) piles.send(k, cost[k], null, to); }, onHouse(plot, stage) { houses.set(plot, save.houses[plot]); grass.again(); const p = PLOTS.find((q) => q.id === plot); if (stage) { player.x = p.front.x; player.z = p.front.z; player.y = heightAt(player.x, player.z); player.yaw = p.turn + PI; } }, ride: { on: () => riding, set: ride }, onPet(id, trick) { if (!id) { ride(false); return; } if (id !== 'moose') ride(false); const b = pets.bodies[id], far = hypot(b.x - player.x, b.z - player.z); if (far > 4) pets.show(id, player); pets.perform(id, trick); voice.pet(id); }, onTool(id) { if (held[id]) { mayors[me].hold(held[id]); heldFor = 6; } }, onChange: () => { remember(); hud(); }, onLearned(st, first) { if (first) { lit[st.i] = 0.001; } }, onBuilt(id) { built[id].open(); }, onClose() { cam.x = player.x; cam.z = player.z; site = null; $('play').classList.remove('busy'); hud(); } });
const lit = {}; // runes that have just been lit, and how long ago
for (const s of stones.list) if (save.awake[s.id]) { s.state = 'awake'; s.wake = 1; ring.light(s.i, true); stones.slate(s, teacher.slateFor(s), true); } for (const id in built) if (save.built[id]) built[id].open();

function choose(k) {
  voice.wake(); me = k; const spot = save.spots[k]; let ok = Array.isArray(spot) && spot.every(Number.isFinite); if (ok && solidsNear(spot[0], spot[1]).some((o) => !o.off && hypot(spot[0] - o.x, spot[1] - o.z) < o.r)) ok = false;
  player = makePlayer(ok ? spot[0] : START[k][0], ok ? spot[1] : START[k][1], ok ? spot[2] : PI); cam = makeCamera(player); save.mayor = k; ride(false); if (petNow()) pets.call(petNow().id, player); $('start').hidden = true; if (!kid().chosen) pickPath(); else begin();
}
function pickPath() { $('path').hidden = false; $('play').hidden = true; }
let told = '', firstWalk = false;
function begin() {
  $('path').hidden = true; stones.only(kid().path); $('start').hidden = true; $('play').hidden = false; const now = Date.now(); if (kid().path === 'build') for (const r of Object.values(kid().skills)) if (r.learned && !r.placed) r.due = Math.min(r.due, now - 1);   // woken on an easy question: ask for a harder one
  for (const s of stones.list) if (s.state !== 'asleep') s.state = s.path === kid().path && rusty(kid().skills[s.id], now) ? 'rusty' : 'awake';
  const awake = Object.keys(save.awake).length, hours = save.seen ? (now - save.seen) / 36e5 : 0, gain = Math.floor(min(8, hours) * awake * 1.5); if (gain >= 4 && hours > 0.5) { save.stock.wood += Math.ceil(gain / 2); save.stock.stone += Math.floor(gain / 2); toast(`While you were away, the stones gathered ${gain} things`); }
  remember(); hud(); told = ''; firstWalk = !awake; if (PATHS[kid().path].aloud) voice.say(awake ? 'Welcome back, mayor!' : 'Hello, mayor!');
}
for (const k in MAYORS) $(`pick-${k}`).addEventListener('click', () => choose(k)); for (const p in PATHS) $(`path-${p}`).addEventListener('click', () => { kid().path = p; kid().chosen = true; begin(); });
const menu = (open) => { $('menu').hidden = !open; $('sound').textContent = `Sound: ${save.sound ? 'on' : 'off'}`; $('change').textContent = `Path: ${PATHS[kid().path].label}`; $('places').textContent = `Places found: ${Object.keys(PLACES).filter((p) => save.found[p]).length} of ${Object.keys(PLACES).length}`; };
$('more').addEventListener('click', () => menu($('menu').hidden)); $('home').addEventListener('click', () => { remember(); menu(false); me = null; $('start').hidden = false; $('play').hidden = true; }); $('change').addEventListener('click', () => { menu(false); pickPath(); }); $('sound').addEventListener('click', () => { save.sound = voice.on = !save.sound; if (!voice.on) voice.stop(); else voice.wake(); remember(); menu(true); }); $('parents').addEventListener('click', () => { menu(false); $('play').classList.add('busy'); teacher.report(); });
addEventListener('pagehide', remember); document.addEventListener('visibilitychange', () => document.hidden && (voice.stop(), remember()));

/* ---------- what to do next ---------- */
let toastUntil = 0; const toast = (t) => { $('toast').textContent = t; $('toast').classList.add('show'); toastUntil = time + 4.5; };
const findGoal = () => nextGoal({ save, who: me, now: Date.now(), night: sky.now.stars > 0.8, stones, bridge: PLACES.bridge, petAt: petNow() ? pets.bodies[petNow().id] : undefined });
let goal = null; const hud = () => { const mine = PATHS[kid().path].skills; $('runes').textContent = `${mine.filter((s) => save.awake[s.id]).length}/${mine.length}`; goal = me ? findGoal() : null; if (goal) { $('goal-name').textContent = goal.name; $('goal-icon').textContent = goal.icon; } { const p = me && petNow(); $('pet').hidden = !p; if (p) $('pet').textContent = PETS.find((x) => x.id === p.id).icon; } cave.refresh(me ? doorRunes(kid(), mine) : 0); const g = Object.entries(GEMS).filter(([k]) => save.gems[k]); $('gems').hidden = !g.length; $('gems').innerHTML = g.map(([k, v]) => `<b class="gem" style="--c:${v.color}">${save.gems[k]}</b>`).join(''); };
/** The pile on the screen: a tied bundle for every ten, and the loose ones beside it. */
function heap(kind, n, landed) { $(kind).textContent = n; const tens = min(12, Math.floor(n / 10)), ones = n % 10; $(`${kind}-heap`).innerHTML = `<span>${'<i class="ten"></i>'.repeat(tens)}</span><span>${'<i class="one"></i>'.repeat(ones)}</span>`; if (landed) { const e = $(kind); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); [...$(`${kind}-heap`).querySelectorAll('i')].pop()?.classList.add('drop'); } }
let chops = 0, chopAt = null, chopWait = 0, act = null;
function lookAround(dt) {
  chopWait = max(0, chopWait - dt); act = null; if (inCave && !teacher.busy && !trip) act = caveAct(); else if (!teacher.busy && !nap && !trip) {
    const here = houses.inside(player.x, player.z), lot = PLOTS.find((p) => hypot(player.x - p.front.x, player.z - p.front.z) < 2.9 || hypot(player.x - p.x, player.z - p.z) < 4.2), home = lot && save.houses[lot.id];
    const st = stones.list.filter((s) => s.d < 2.9 * s.scale + 0.3).sort((a, b) => a.d - b.d)[0]; if (here?.bed && hypot(player.x - here.bed.x, player.z - here.bed.z) < 2) act = { label: 'Go to sleep', goal: goal?.kind === 'bed', run: () => goToBed(here) };
    else if (lot && !(home?.stage > 3)) act = { label: home ? `Build ${STAGES[home.stage].name}` : 'Build a house here', goal: goal?.id === lot.id, run: () => { site = lot; $('play').classList.add('busy'); teacher.house(lot.id); } };
    else if (hypot(player.x - BENCH.x, player.z - BENCH.z) < 2.4) act = { label: 'Workbench', goal: goal?.kind === 'tool', run: () => { $('play').classList.add('busy'); teacher.bench(); } };
    else if (hypot(player.x - MOUTH.x, player.z - MOUTH.z) < 2.8) act = save.opened.cave ? { label: 'Go into the cave', goal: !!goal?.cave, run: () => travel(SPOTS.start[0], SPOTS.start[1] - 1, PI) } : tools().pick ? { label: `Break the rock ${cracks}/4`, goal: goal?.kind === 'cave', run: breakIn } : { label: 'Look at the rock', run: () => { toast('It is cracked! A pickaxe would break it'); voice.say('It is cracked. A pickaxe would break it.'); } };
    else if (hypot(player.x - GATE.x, player.z - GATE.z) < 2.8 || hypot(player.x - MEADOW.x, player.z - MEADOW.z) < 5.2) act = { label: 'Pet Meadow', goal: goal?.kind === 'pet', run: () => { ride(false); $('play').classList.add('busy'); teacher.meadow(); } };
    else if (st) act = { goal: goal?.id === st.id, label: `${st.state === 'asleep' ? 'Wake' : 'Teach'} ${st.name}`, run: () => startLesson(st) };
    else if (hypot(player.x + 9, player.z - 9) < 3.6) act = { goal: goal?.kind === 'plans', label: 'Village plans', run: () => { $('play').classList.add('busy'); teacher.plans(); } };
    else if (!save.built.bridge && hypot(player.x - 333, player.z - 6) < 8) act = { goal: goal?.kind === 'bridge', label: 'Fix the bridge', run: () => { $('play').classList.add('busy'); teacher.bridge(); } };
    else if (goal?.kind === 'trick' && !riding) act = { label: `Teach ${petNow().name}`, goal: true, run: () => { $('play').classList.add('busy'); voice.wake(); pets.show(petNow().id, player); teacher.trick(goal.id); } };
    else { const o = riding ? null : solidsNear(player.x, player.z).filter((p) => p.kind === 'tree' || p.kind === 'rock').map((p) => [hypot(p.x - player.x, p.z - player.z) - p.r, p]).sort((a, b) => a[0] - b[0])[0]; if (o && o[0] < 1.15) { if (chopAt !== o[1]) { chopAt = o[1]; chops = 0; } act = { label: `${o[1].kind === 'tree' ? 'Chop' : 'Dig'} ${chops}/${power(o[1].kind)[0]}`, run: () => chop(o[1]) }; } if (!act && petNow()?.tricks.ride && petNow().id === 'moose' && (riding ? player.pace < 0.1 : hypot(player.x - pets.bodies.moose.x, player.z - pets.bodies.moose.z) < 3.4)) act = { label: riding ? 'Get off' : `Ride ${petNow().name}`, run: () => ride(!riding) }; }
  }
  const b = $('act'); b.hidden = !act; if (act && b.textContent !== act.label) b.textContent = act.label; b.classList.toggle('now', !!act?.goal);
}
function chop(o) { if (chopWait > 0) return; chopWait = 0.42; player.yaw = atan2(o.x - player.x, o.z - player.z); mayors[me].hit(); voice.play('chop'); grab(o.kind); const [n, got] = power(o.kind); if (++chops >= n) { chops = 0; const w = o.kind === 'tree' ? 'wood' : 'stone'; save.stock[w] += got; piles.send(w, got, at(o.x, o.z)); toast(`${got} ${w}! ${got > 1 ? 'They are' : 'It is'} flying to the pile`); hud(); } }
/** How many swings, and how much for them. Better tools do both. */
const power = (kind) => { const t = tools(), k = kind === 'tree' ? 'axe' : 'pick'; return t[`${k}2`] ? [2, 4] : t[k] ? [3, 2] : [8, 1]; };
function grab(kind) { const k = kind === 'tree' ? 'axe' : 'pick', t = tools(); if (!t[k]) return; mayors[me].hold(held[t[`${k}2`] ? `${k}2` : k]); heldFor = 3; }

/* ---------- the cave ---------- */
let cracks = 0;
function travel(x, z, yaw) { ride(false); trip = { t: 0, x, z, yaw, there: false }; $('play').classList.add('busy'); player.vx = player.vz = player.pace = 0; voice.wake(); }
function moveOn(dt) { trip.t += dt; $('night').style.opacity = clamp(trip.t < 0.6 ? trip.t / 0.45 : (1.25 - trip.t) / 0.5); if (trip.t > 0.55 && !trip.there) { trip.there = true; player = makePlayer(trip.x, trip.z, trip.yaw); if (petNow()) pets.call(petNow().id, player); inCave = caveAt(trip.x, trip.z); cam = makeCamera(player); close = 0; remember(); } if (trip.t > 1.25) { trip = null; $('night').style.opacity = 0; if (!teacher.busy) $('play').classList.remove('busy'); hud(); if (inCave && !tools().lantern && !save.found.dim) { save.found.dim = 1; toast('Look for glowing crystals'); } } }
function breakIn() { if (chopWait > 0) return; chopWait = 0.42; player.yaw = MOUTH.turn + PI; mayors[me].hit(); grab('rock'); voice.play('chop'); if (++cracks >= 4) { save.opened.cave = 1; voice.play('rune'); piles.send('stone', 4, at(MOUTH.x, MOUTH.z)); save.stock.stone += 4; const t = 'The rock broke! There is a cave inside.'; toast(t); told = ''; remember(); hud(); } }
function tally(n, node) { const d = save.dug[me]?.day === save.day ? save.dug[me] : { day: save.day, n: 0, deep: save.dug[me]?.deep }; d.n += n; if (node.deep) d.deep = 1; save.dug[me] = d; save.mined[node.id] = save.day; }
function caveAct() {
  const near = (p, r) => hypot(player.x - p[0], player.z - p[1]) < r, node = NODES.filter((n) => !cave.taken(n)).map((n) => [hypot(n.x - player.x, n.z - player.z), n]).sort((a, b) => a[0] - b[0])[0], t = tools();
  if (node && node[0] < (node[1].kind === 'geode' ? 2.3 : 1.9)) { const n = node[1], goalHere = goal?.id === n.id; if (n.kind === 'geode') return { label: 'Crack the geode', goal: goalHere, run: () => { player.yaw = atan2(n.x - player.x, n.z - player.z); $('play').classList.add('busy'); teacher.geode(() => { tally(3, n); save.gems.rubus = (save.gems.rubus || 0) + 3; save.gems.sun = (save.gems.sun || 0) + 3; cave.pop(n, 'rubus', 4); cave.pop(n, 'sun', 4); return '3 Rubus and 3 Sunstone'; }); } };
    if (chopAt !== n) { chopAt = n; chops = 0; } const [need, got] = power('rock'); return { label: `Mine ${chops}/${need}`, goal: goalHere, run() { if (chopWait > 0) return; chopWait = 0.42; player.yaw = atan2(n.x - player.x, n.z - player.z); mayors[me].hit(); grab('rock'); voice.play('chop'); if (++chops < need) return; chops = 0; const first = !save.gems[n.kind]; save.gems[n.kind] = (save.gems[n.kind] || 0) + got; tally(1, n); cave.pop(n, n.kind, got); voice.play('got'); toast(n.kind === 'volt' && first ? 'Voltanite! Save it. Something big will need it' : `${got} ${GEMS[n.kind].name}!`); remember(); hud(); } }; }
  if (near(SPOTS.exit, 1.7)) return { label: 'Leave the cave', goal: !!goal && !goal.cave, run: () => travel(MOUTH.x, MOUTH.z, MOUTH.turn) };
  if (!t.lantern && near(SPOTS.dark, 2)) return { label: 'Look into the dark', run: () => { toast('Too dark! You need a cave lantern'); voice.say('It is too dark. You need a cave lantern.'); } };
  if (!save.opened.rune && near(SPOTS.door, 2.6)) return { label: 'Look at the door', goal: goal?.kind === 'door', run: () => { $('play').classList.add('busy'); teacher.runeDoor(() => { save.opened.rune = 1; voice.play('rune'); toast('The rune door is open!'); told = ''; remember(); hud(); }); } }; return null;
}
$('act').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); act?.run(); }); addEventListener('keydown', (e) => { if (e.code === 'KeyE' && act && !e.repeat) act.run(); });
function startLesson(st) { const a = atan2(player.x - st.x, player.z - st.z), d = 1.75 * st.scale; const nx = st.x + sin(a) * d, nz = st.z + cos(a) * d; player.x = nx; player.z = nz; player.y = heightAt(nx, nz); player.vx = player.vz = 0; player.yaw = a + PI; player.pace = 0; st.goal = null; st.carry = 0; $('play').classList.add('busy'); voice.wake(); teacher.open(st); }
function lookForPlaces() { for (const [k, p] of Object.entries(PLACES)) if (!save.found[k] && hypot(player.x - p.x, player.z - p.z) < p.r) { save.found[k] = 1; remember(); toast(k === 'islet' ? 'You reached the First New Shore! More islands are coming' : `You found ${p.name}`); voice.play('got'); } }

/* ---------- bedtime ---------- */
let nap = null;
function goToBed(h) { ride(false); nap = { h, t: 0, up: false }; $('play').classList.add('busy'); player.vx = player.vz = player.pace = 0; voice.wake(); voice.say('Good night!'); }
function sleep(dt) {
  nap.t += dt; $('night').style.opacity = clamp(nap.t < 3 ? (nap.t - 1.3) / 1 : (4.4 - nap.t) / 0.9);
  if (nap.t > 2.6 && !nap.up) { nap.up = true; const now = clock % 1, skip = 1.08 - now, awake = Object.keys(save.awake).length, rested = Date.now() - (save.napAt || 0) > 24e4; nap.gain = rested ? Math.round(awake * skip * 2) : 0; clock = Math.floor(clock) + 1.08; save.day++; nap.egg = layEgg(); save.slept[me] = (save.slept[me] || 0) + 1; if (rested) save.napAt = Date.now(); save.stock.wood += Math.ceil(nap.gain / 2); save.stock.stone += Math.floor(nap.gain / 2); remember(); }
  if (nap.t > 4.4) { const { h, gain, egg } = nap; nap = null; player = makePlayer(h.bed.stand.x, h.bed.stand.z, h.bed.yaw); cam = makeCamera(player); cam.indoors = true; $('night').style.opacity = 0; $('play').classList.remove('busy'); hud(); const t = `Good morning! It is day ${save.day}.${gain ? ` The stones brought ${gain} things in the night.` : ''}${save.opened.cave ? ' New gems grew in the cave.' : ''}${egg ? ` ${egg}` : ''}`; toast(t); told = goal?.key; voice.say(`${t} ${PATHS[kid().path].aloud && goal ? `Next: ${goal.name}.` : ''}`); }
}

/* ---------- what pets do to help ---------- */
/** One egg each morning from a chicken who has learned how, with a different surprise each day. */
function layEgg() { const c = save.pets[me]?.chicken; if (!c?.tricks.egg) return ''; const i = save.day % 3; if (i === 0) { save.stock.wood += 5; save.stock.stone += 5; return `${c.name} laid an egg with 5 wood and 5 stone inside!`; } const k = i === 1 ? 'sun' : 'rubus'; save.gems[k] = (save.gems[k] || 0) + 3; return `${c.name} laid an egg with 3 ${GEMS[k].name} inside!`; }
function petHelps(kind, b) { if (kind === 'fetch') { save.stock.wood += 2; piles.send('wood', 2, new THREE.Vector3(b.x, b.y + 0.6, b.z)); toast(`${petNow()?.name || 'Your dog'} fetched 2 logs!`); } else { const k = save.dugUp % 2 ? 'rubus' : 'sun'; save.dugUp = (save.dugUp || 0) + 1; save.gems[k] = (save.gems[k] || 0) + 1; cave.pop({ x: b.x, y: b.y - 0.4, z: b.z }, k, 1); toast(`${petNow()?.name || 'Your hamster'} dug up 1 ${GEMS[k].name}!`); } voice.play('got'); remember(); hud(); }
function petTurn(dt) {
  const p = petNow(); if (!p || riding || !(p.tricks.fetch || p.tricks.dig) || (helpIn -= dt * (player.pace > 0.2 ? 1 : 0.4)) > 0) return; const b = pets.bodies[p.id]; if (b.errand || b.act || teacher.busy || nap || trip || houses.inside(player.x, player.z)) return; helpIn = 40;
  if (p.id === 'hamster') { b.errand = { kind: 'dig', x: player.x + sin(time) * 2.6, z: player.z + cos(time) * 2.6, near: 0.6, go: true, age: 0 }; return; } if (inCave) return;
  for (let a = 0; a < 6.3; a += 0.45) for (const d of [5, 9, 13]) { const t = solidsNear(player.x + sin(a) * d, player.z + cos(a) * d).find((o) => o.kind === 'tree'); if (t && hypot(t.x - player.x, t.z - player.z) < 15) { b.errand = { kind: 'fetch', x: t.x, z: t.z, near: t.r + 0.6, go: true, age: 0 }; return; } } helpIn = 6;
}
$('pet').addEventListener('click', () => { if (!petNow() || teacher.busy || nap || trip) return; voice.wake(); $('play').classList.add('busy'); pets.show(petNow().id, player); teacher.pet(); });

/* ---------- pointing the way ---------- */
const G = new THREE.Object3D(); let best = 1e9, bored = 0, tapped = '', recheck = 0;
/** Where to walk right now. A bed is reached through the door, not through the wall. */
function waypoint() { if (inCave) return cave.route(player.x, player.z, ...(goal.cave ? [goal.x, goal.z] : SPOTS.exit)); if (goal.cave) return [MOUTH.x, MOUTH.z]; if (goal.kind !== 'bed') return [goal.x, goal.z]; const p = PLOTS.find((q) => q.id === goal.id), h = houses.state[p.id]; if (houses.inside(player.x, player.z) === h) return [h.bed.x, h.bed.z]; return hypot(player.x - p.front.x, player.z - p.front.z) > 2.4 && hypot(player.x - p.x, player.z - p.z) > 5.4 ? [p.front.x, p.front.z] : [p.x, p.z]; }
function showWay(tx, tz) {
  let x = player.x, z = player.z, near = 1e9, gone = 0, n = 0, next = 1.5 + (time * 0.9 % 1) * 1.7; const last = goal.kind === 'wake' || goal.kind === 'teach' ? 1.5 : goal.kind === 'bed' ? 1.7 : goal.kind === 'mine' && inCave ? 1.1 : 0.8, small = PATHS[kid().path].aloud ? 1.15 : 0.9;
  for (let i = 0; i < 100 && n < TRAIL; i++) { const dx = tx - x, dz = tz - z, left = hypot(dx, dz); near = min(near, left); if (left < last || left > near + 4) break; let nx = x + dx / left * 0.34, nz = z + dz / left * 0.34;
    for (const o of solidsNear(nx, nz)) { if (o.off || (o.skill || o.node?.id) === goal.id) continue; const ox = nx - o.x, oz = nz - o.z, d = hypot(ox, oz), r = o.r + 0.5; if (d < r && d > 0.01) { const side = ox * dz - oz * dx > 0 ? 1 : -1; nx = o.x + ox / d * r + side * oz / d * 0.22; nz = o.z + oz / d * r - side * ox / d * 0.22; } }
    gone += 0.34; const a = atan2(nx - x, nz - z); x = nx; z = nz; if (gone >= next) { next += 1.7; G.position.set(x, floorAt(x, z, 99, 0) + 0.09, z); G.rotation.set(0, a, 0); G.scale.setScalar(small * min(1, (gone - 0.9) / 1.2)); G.updateMatrix(); guide.setMatrixAt(n++, G.matrix); } }
  guide.count = n; guide.instanceMatrix.needsUpdate = true;
}
function pointOut(dt, busy) {
  if ((recheck += dt) > 3) { recheck = 0; if (me && !busy) hud(); }
  const show = !!goal && !busy, trick = goal?.kind === 'trick'; if (trick && petNow()) { const b = pets.bodies[petNow().id]; goal.x = b.x; goal.z = b.z; } beam.visible = show && !trick; pointer.visible = show && !(riding && goal.kind === 'trick'); if (!show) { guide.count = 0; $('goal').hidden = true; return; }
  const [tx, tz] = waypoint(), over = !!goal.cave !== inCave, gx = over ? (inCave ? SPOTS.exit[0] : MOUTH.x) : goal.x, gz = over ? (inCave ? SPOTS.exit[1] : MOUTH.z) : goal.z, d = hypot(gx - player.x, gz - player.z), a = atan2(tx - player.x, tz - player.z) - cam.yaw - PI, y = inCave ? player.y : heightAt(gx, gz), tall = over ? 3 : goal.kind === 'trick' ? (goal.pet === 'moose' ? 2.9 : 1.5) : goal.kind === 'house' || goal.kind === 'bed' ? (goal.kind === 'bed' ? 6.2 : 2.6) : goal.kind === 'plans' ? 3.4 : 2.5;
  beam.position.set(gx, y - 1, gz); beam.material.opacity = (0.13 + 0.05 * sin(time * 2)) * clamp((d - 2.5) / 5) * (1.5 - 0.5 * sky.now.glow); pointer.position.set(gx, y + tall + 0.16 * sin(time * 4), gz); pointer.rotation.y = time * 1.6; if (trick) guide.count = 0; else showWay(tx, tz);
  $('goal').hidden = false; $('arrow').style.transform = `rotate(${(-a * 180 / PI).toFixed(0)}deg)`; $('goal-far').textContent = d < 4 ? 'Here!' : `${Math.round(d * 3.28 / 5) * 5} ft`;
  const aloud = PATHS[kid().path].aloud, call = () => { const g = $('goal'); g.classList.remove('pop'); void g.offsetWidth; g.classList.add('pop'); if (aloud) voice.say(firstWalk ? `Slide your thumb on the circle to walk. ${goal.say}` : goal.say); best = d; bored = 0; };
  if (told !== goal.key) { told = goal.key; call(); } else if (d < best - 3) { best = d; bored = 0; } else if ((bored += dt) > 35) call();
  if (firstWalk && player.pace > 0.5) firstWalk = false; $('stick').classList.toggle('try', firstWalk);
  if (act?.goal && tapped !== goal.key) { tapped = goal.key; if (aloud) voice.say('Tap the glowing button.'); }
}
$('goal').addEventListener('click', () => { if (goal) { voice.wake(); voice.say(goal.say); } });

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
  time += dt; clock += dt / DAY_LENGTH; const input = controls.read(), busy = teacher.busy || !!nap || !!trip; if (nap) sleep(dt); if (trip) moveOn(dt); const deep = !!me && caveAt(player.x, player.z); if (deep !== inCave || camera.far !== (deep ? 95 : 3200)) { inCave = deep; cave.room.visible = deep; camera.far = deep ? 95 : 3200; camera.updateProjectionMatrix(); } if (heldFor > 0 && (heldFor -= dt) <= 0 && me) mayors[me].hold(null); cave.update(dt, player); const here = me ? houses.inside(player.x, player.z) : null; cam.indoors = !!here || inCave; cam.tilt = inCave ? 0.62 : undefined; cam.lift = riding ? 0.95 : 0; if (riding && (here || teacher.busy)) ride(false); player.swift = riding ? SWIFT : 1; if (me && !busy) petTurn(dt); peep.value = here || inCave ? 2 : 1; houses.update(here || (nap && nap.h)); if (toastUntil && (busy || time > toastUntil)) { $('toast').classList.remove('show'); toastUntil = 0; }
  const st = teacher.stone, wide = innerWidth / innerHeight;
  if (me && !busy) { movePlayer(player, input, cam.yaw, dt); cam.update(input, dt); lookForPlaces(); if (time - savedAt > 6) { savedAt = time; remember(); } }
  if (me) { if (!cam.px) cam.update({ x: 0, y: 0, lookX: 0, lookY: 0 }, dt); wantEye.set(cam.px, cam.py, cam.pz); wantAim.set(cam.x, cam.y + 0.25, cam.z);
    if (busy && st) { const a = atan2(player.x - st.x, player.z - st.z) + 0.62, d = wide < 1 ? 5.4 : 4.3; wantEye.set(st.x + sin(a) * d, max(heightAt(st.x, st.z), heightAt(st.x + sin(a) * d, st.z + cos(a) * d)) + 1.75, st.z + cos(a) * d); wantAim.set(lerp(st.x, player.x, 0.3), heightAt(st.x, st.z) + 0.85, lerp(st.z, player.z, 0.3)); }
    if (busy && !st && player.x > 318) { wantEye.set(326, 9, 21); wantAim.set(346, 1.5, 6); }   // look along the gap
    if (site && !st) { const [ex, ez] = site.out(6, 11.5), [ax, az] = site.out(0, 0); wantEye.set(ex, site.y + 5, ez); wantAim.set(ax, site.y + 1.6, az); }
    if (busy && !st && !nap && !trip && (teacher.job?.pet || teacher.stage === 'pet') && petNow()) { const b = pets.bodies[petNow().id], big = b.id === 'moose', a = atan2(player.x - b.x, player.z - b.z) + 1.35, d = big ? 5.2 : 2.7, k = wide < 1 ? 1.35 : 1; wantEye.set(b.x + sin(a) * d * k, b.y + (big ? 2.1 : 1.15), b.z + cos(a) * d * k); wantAim.set(b.x, b.y + (big ? 1.15 : 0.42), b.z); }
    if (nap) { const b = nap.h.bed, [ex, ez] = nap.h.p.out(nap.h.W / 2 - 0.9, 1.4); wantEye.set(ex, nap.h.p.y + 3.1, ez); wantAim.set(b.x, b.feet.y, b.z); }
    close = lerp(close, busy && !trip ? 1 : 0, 1 - exp(-dt * 5)); const k = busy || close > 0.02 ? 1 - exp(-dt * (busy ? 4.5 : 9)) : 1; eye.lerp(wantEye, k); aim.lerp(wantAim, k); if (!busy && close <= 0.02) { eye.copy(wantEye); aim.copy(wantAim); }
    shift = nap ? [0, 0] : wide < 1 ? [0, 0.29 * close] : [0.22 * close, 0]; }
  else { const a = sin(time * 0.12) * 0.2, d = wide < 1 ? 7.6 : 5, g = heightAt(0, 14.5); eye.set(sin(a) * d, g + 1.75, 14.5 + cos(a) * d); aim.set(0, g + (wide < 1 ? 0.6 : 0.98), 14.5); shift = [0, 0]; close = 0; }
  camera.position.copy(eye); camera.lookAt(aim); hide.value = me && !busy ? eye.distanceTo(aim) : 0; if (shift[0] || shift[1]) camera.setViewOffset(innerWidth, innerHeight, innerWidth * shift[0], innerHeight * shift[1], innerWidth, innerHeight); else if (camera.view?.enabled) camera.clearViewOffset();
  for (const k in mayors) { const m = mayors[k]; if (k === me) { m.root.position.set(player.x, player.y, player.z); m.root.rotation.set(0, player.yaw, 0); m.root.rotation.order = 'YXZ'; if (riding) m.root.position.y += SADDLE - 0.84 * MAYORS[k].scale; if (nap) { const f = nap.h.bed.feet; m.root.position.set(f.x, f.y, f.z); m.root.rotation.set(-PI / 2, nap.h.bed.yaw, 0); } m.update(dt, time, busy ? 0 : player.pace, player.air, busy && !!st); } else { const [x, z] = me ? [k === 'red' ? 3.4 : -3.4, 8.4] : START[k]; m.root.position.set(x, heightAt(x, z), z); m.root.rotation.y = me ? atan2(-x, 1 - z) : 0; m.update(dt, time + 1.4, 0, false, false); } }
  const fx = me ? player.x : 0, fz = me ? player.z : 8, fy = me ? player.y : 3; stones.update(dt, time, me ? player : { x: 0, z: 40 }, teacher.busy ? st : null, (s) => { save.stock[s.gives] += 2; piles.send(s.gives, 2, at(s.x, s.z, 1.6)); });
  const had = [piles.sets.wood.shown, piles.sets.stone.shown]; piles.update(dt, save.stock, () => { if (me && !busy) voice.play('land'); }); ['wood', 'stone'].forEach((k, i) => { const n = piles.sets[k].shown; if (n !== had[i]) heap(k, n, n > had[i] && had[i] >= 0); }); trees.update(fx, fz); grass.update(fx, fz);
  { const p = me && petNow(), awayFrom = p?.id === 'moose' && (inCave || !!here || !!nap); let bed = null; if (nap && p) { const [bx, bz] = nap.h.p.out(-nap.h.W / 2 + 2.05, -nap.h.D / 2 + 1.5); bed = [bx, bz, nap.h.bed.yaw]; } pets.update(dt, time, me ? player : { x: 0, y: 3, z: 8, yaw: 0, pace: 0 }, p ? { id: p.id, riding, away: awayFrom, bed, still: teacher.busy } : null, camera.position, petHelps); }
  const extra = [], glow = 0.35 + 0.65 * sky.now.glow, lit_ = !!tools().lantern, under = inCave ? { lights: cave.lights(fx, fz, lit_), lit: lit_, y: fy } : null; if (under) for (const l of under.lights) extra.push([l[0], l[1], l[2], 0.34 * l[3], l[4].isColor ? l[4] : l[4] === 'blue']); for (const s of stones.list) if (!inCave && save.awake[s.id]) { const p = ring.runes[s.i]; let v = 1; if (lit[s.i]) { lit[s.i] += dt; const f = max(0, 1 - lit[s.i] / 5); v += f * 5 * abs(sin(lit[s.i] * 5)); ring.flash(s.i, f); if (!f) delete lit[s.i]; } if (hypot(p.x - fx, p.z - fz) < 260) extra.push([p.x, p.y, p.z, 0.28 * v * glow, 1]); }
  if (me === 'blue' || !me) { const m = mayors.blue; m.lamp.getWorldPosition(tip); extra.push([tip.x, tip.y - 0.2, tip.z, 0.3 * glow, 0]); }
  sky.update(clock, time, camera.position, fx, fz, extra, under); sea.t.value = time; const n = sky.now, grid = S * 2 / 2048 * 8; sun.target.position.set(Math.round(fx / grid) * grid, Math.round(fy), Math.round(fz / grid) * grid); sun.position.copy(n.dir).normalize().multiplyScalar(92).add(sun.target.position);
  village.glow.color.setScalar(0.55 + 0.75 * n.glow); moving.sails.rotation.z = -time * 0.7; moving.boat.position.y = 0.14 * sin(time * 1.3); moving.boat.rotation.z = 0.05 * sin(time * 1.1); village.flame.scale.set(1, 1 + 0.14 * sin(time * 13) + 0.08 * sin(time * 21), 1);
  houses.glow.color.setScalar(0.62 + 0.6 * n.glow);
  if (me) { lookAround(dt); pointOut(dt, busy); } else { beam.visible = pointer.visible = false; guide.count = 0; } if (!window.skipDraw) { gl.info.reset(); gl.render(scene, camera); }
}
function loop(now) { const dt = min(0.05, max(0.001, (now - last) / 1000)); last = now; step(dt); measure(now); requestAnimationFrame(loop); } let last = 0;
$('loading').remove(); $('start').hidden = false; if (MAYORS[save.mayor]) $(`pick-${save.mayor}`).classList.add('last'); hud(); void angleTo; void cos;
/** For the test suite: drive the game without a clock. */
window.island = { step, choose, controls, save, stones, teacher, houses, piles, cave, pets, get riding() { return riding; }, hurry(v) { helpIn = v; }, get inCave() { return inCave; }, get trip() { return trip; }, plots: PLOTS, trees: trees.count, get nap() { return nap; }, get clock() { return clock; }, info: gl.info, PLAYER, setClock(v) { clock = v; hud(); }, get act() { return act; }, get goal() { return goal; }, get player() { return player; }, get cam() { return cam; }, moveTo(x, z, yaw) { player = makePlayer(x, z, yaw ?? player.yaw); cam = makeCamera(player); close = 0; } };
if (!window.holdIsland) requestAnimationFrame(loop);
