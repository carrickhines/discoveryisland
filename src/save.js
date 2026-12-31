// What the island remembers on this iPad. Rules, the same as Learning Games:
// never rename KEY, only ever add fields, and never throw at a child.
const KEY = 'di_save_v1', VERSION = 5;
const kid = (path) => ({ path, chosen: false, skills: {} });
const fresh = () => ({ v: VERSION, mayor: null, spots: {}, found: {}, kids: { blue: kid('build'), red: kid('gather') }, stock: { wood: 0, stone: 0 }, built: {}, awake: {}, bridge: {}, pets: {}, pet: {}, tools: {}, gems: {}, opened: {}, mined: {}, dug: {}, houses: {}, slept: {}, day: 1, clock: 0.5, sound: true, seen: 0 });
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** Fills in anything an older save does not have yet, and keeps everything it does. */
export function upgrade(raw) {
  const f = fresh(), s = obj(raw), kids = obj(s.kids), num = (v, d) => (Number.isFinite(v) ? v : d);
  return { ...f, ...s, v: VERSION, spots: obj(s.spots), found: obj(s.found), built: obj(s.built), awake: obj(s.awake), bridge: obj(s.bridge), pets: obj(s.pets), pet: obj(s.pet), tools: obj(s.tools), gems: obj(s.gems), opened: obj(s.opened), mined: obj(s.mined), dug: obj(s.dug), houses: obj(s.houses), slept: obj(s.slept), day: num(s.day, 1), stock: { ...obj(s.stock), wood: num(obj(s.stock).wood, 0), stone: num(obj(s.stock).stone, 0) }, clock: num(s.clock, f.clock), seen: num(s.seen, 0),
    kids: { ...kids, blue: { ...f.kids.blue, ...obj(kids.blue), skills: obj(obj(kids.blue).skills) }, red: { ...f.kids.red, ...obj(kids.red), skills: obj(obj(kids.red).skills) } } };
}
export function load() { try { return upgrade(JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); } }
export function store(save) { try { localStorage.setItem(KEY, JSON.stringify(save)); return true; } catch { return false; } }
