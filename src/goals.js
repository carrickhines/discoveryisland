// The one thing to do next. There is always exactly one, for either mayor. No page or 3D in here.
import { PATHS, TOP, rusty } from './lessons/index.js';
import { STAGES } from './lessons/house.js';
import { PLOTS } from './houses.js';
import { TOOLS, GEMS, DOOR, doorRunes } from './lessons/cave.js';
import { PET_AT, TRICKS, tricksOf } from './lessons/pets.js';
import { GATE } from './pets.js';
import { NODES, MOUTH, BENCH, SPOTS } from './cave.js';

export const PROJECTS = { lamps: { name: 'Lamps along the shore road', about: 'Light the way to the Broken Bridge.', wood: 14, stone: 10 }, hall: { name: 'The Long Hall', about: 'A big house where every stone can shelter.', wood: 36, stone: 36 } };
export const canPay = (stock, p) => stock.wood >= p.wood && stock.stone >= p.stone;
export const homeOf = (save, who) => { const mine = Object.entries(save.houses).filter(([, h]) => h.by === who); return mine.find(([, h]) => h.stage < 4) || mine[0] || null; };

export function nextGoal({ save, who, now, night, stones, bridge, petAt = { x: 0, z: 0 } }) {
  const kid = save.kids[who], path = kid.path, list = PATHS[path].skills, rec = (s) => kid.skills[s.id], learned = list.filter((s) => rec(s)?.learned).length, asleep = list.find((s) => !rec(s)?.learned), stock = save.stock, home = homeOf(save, who);
  const spot = (id) => PLOTS.find((p) => p.id === id), stone = (s, label, say, kind = 'teach') => { const st = stones.get(s.id); return { key: `${kind}-${s.id}-${rec(s)?.tries || 0}`, kind, icon: kind === 'wake' ? '✦' : '★', id: s.id, x: st.x, z: st.z, name: label, say }; };
  const tools = save.tools[who] || {}, day = save.day || 1, bench = (t) => ({ key: `tool-${t.id}`, kind: 'tool', icon: '⚒', id: t.id, x: BENCH.x, z: BENCH.z + 1.5, name: `Make ${t.a}`, say: `You can make ${t.a}! Follow the lights to the workbench.` });
  const pets = save.pets[who] || {}, have = Object.keys(pets).length, along = pets[save.pet[who]]; if (have < 4 && (learned >= PET_AT[have] || !asleep)) return { key: `pet-${have}`, kind: 'pet', icon: '♥', id: 'meadow', x: GATE.x, z: GATE.z, name: have ? 'Meet another pet' : 'Choose a pet', say: have ? 'Another pet wants to be your friend! Follow the lights to the meadow.' : 'You can have a pet! Follow the lights to the Pet Meadow.' };
  const make = TOOLS.find((t) => !t.gems && !tools[t.id]); if (make && (learned >= make.after || !asleep) && canPay(stock, make)) return bench(make);
  const todo = along && along.day !== day && tricksOf(save.pet[who]).find((t) => !along.tricks[t]); if (todo) return { key: `trick-${save.pet[who]}-${todo}`, kind: 'trick', icon: '♥', id: todo, pet: save.pet[who], x: petAt.x, z: petAt.z, name: `Teach ${along.name} to ${TRICKS[todo].to}`, say: `${along.name} wants to learn something! Tap the glowing button.` };
  if (tools.pick && !save.opened.cave) return { key: 'cave-in', kind: 'cave', icon: '⛏', id: 'cave', x: MOUTH.x, z: MOUTH.z, name: 'Break into the cave', say: 'There is a cave behind the cracked rock. Go and break it with your pickaxe!' };
  if (tools.pick && save.opened.cave && !night) {
    const strong = TOOLS.find((t) => t.gems && tools[t.needs] && !tools[t.id] && (save.gems[t.gems[0]] || 0) >= t.gems[1]); if (strong) return bench(strong);
    if (tools.lantern && !save.opened.rune && doorRunes(kid, list) >= DOOR[path].need) return { key: 'rune-door', kind: 'door', icon: '✦', id: 'door', cave: 1, x: SPOTS.door[0], z: SPOTS.door[1], name: 'Open the rune door', say: 'All your runes are lit! Go to the rune door, deep in the cave.' };
    if ((save.dug[who]?.day || 0) !== day || save.dug[who].n < 3) { const free = NODES.filter((n) => (save.mined[n.id] || 0) < day && (!n.deep || tools.lantern) && (!n.heart || save.opened.rune)), n = free.find((m) => m.heart) || (tools.lantern && !save.dug[who]?.deep && free.find((m) => m.deep)) || free[0]; if (n) return { key: `mine-${n.id}-${day}`, kind: 'mine', icon: '⛏', id: n.id, cave: 1, x: n.x, z: n.z, name: n.kind === 'geode' ? 'Crack a geode' : `Mine ${GEMS[n.kind].name}`, say: n.kind === 'geode' ? 'There is a geode in the cave. Crack it open!' : `Go into the cave and mine some ${GEMS[n.kind].name}.` }; }
  }
  if (home) { const [id, h] = home, p = spot(id);
    if (h.stage < 4) { const s = STAGES[h.stage]; if (canPay(stock, s) && (learned >= 2 + h.stage || !asleep)) return { key: `house-${id}-${h.stage}`, kind: 'house', icon: '⌂', id, x: p.front.x, z: p.front.z, name: `Build ${s.name}`, say: `Follow the lights to your house. It is time to build ${s.name}.` }; }
    else if (!save.slept[who] || night) return { key: `bed-${save.slept[who] || 0}`, kind: 'bed', icon: '☾', id, x: p.x, z: p.z, name: 'Go to bed', say: night ? 'It is dark. Go to your house and go to bed.' : 'Your house is ready. Walk in and try the bed.' };
  } else if (learned >= 2 && canPay(stock, STAGES[0])) { const free = PLOTS.filter((p) => !save.houses[p.id]), p = free.find((q) => q.id === (who === 'red' ? 'p1' : 'p2')) || free[0]; if (p) return { key: `plot-${p.id}`, kind: 'house', icon: '⌂', id: p.id, x: p.front.x, z: p.front.z, name: 'Start your house', say: 'You can build your own house! Follow the lights.' }; }
  if (asleep) return stone(asleep, `Wake ${asleep.name}`, `Follow the lights to ${asleep.name}. ${asleep.name} is asleep. Wake it up!`, 'wake');
  for (const [id, p] of Object.entries(PROJECTS)) if (!save.built[id] && canPay(stock, p)) return { key: `plan-${id}`, kind: 'plans', icon: '⌂', id, x: -6.6, z: 11.2, name: id === 'lamps' ? 'Build the lamps' : 'Build the Long Hall', say: 'We have enough wood and stone. Go to the village board and build something new.' };
  const old = list.filter((s) => rusty(rec(s), now)); const ranked = (old.length ? old : list).slice().sort((a, b) => (rec(a).level / (a.top || TOP) - rec(b).level / (b.top || TOP)) || ((rec(a).at || 0) - (rec(b).at || 0))), pick = ranked[0];
  if (!save.built.bridge && !old.length && learned >= list.length && (kid.practiced || 0) % 4 === 0) return { key: 'bridge', kind: 'bridge', icon: '⌂', id: 'bridge', x: bridge.x + 4, z: bridge.z, name: 'Fix the bridge', say: 'It is time to fix the broken bridge. Follow the lights. It is a long walk!' };
  return stone(pick, old.length ? `Remind ${pick.name}` : `Teach ${pick.name} more`, `Follow the lights to ${pick.name}. ${old.length ? `${pick.name} forgot something. Teach it again.` : `${pick.name} wants to learn more.`}`);
}
