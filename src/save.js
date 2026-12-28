// What the island remembers on this iPad. Rules, the same as Learning Games:
// never rename KEY, only ever add fields, and never throw at a child.
const KEY = 'di_save_v1', VERSION = 1;
const fresh = () => ({ v: VERSION, mayor: null, spots: {}, found: {} });

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === 'object') return { ...fresh(), ...s, spots: { ...s.spots }, found: { ...s.found } };
  } catch { /* storage is off or the save is unreadable: play on without it */ }
  return fresh();
}
export function store(save) { try { localStorage.setItem(KEY, JSON.stringify(save)); return true; } catch { return false; } }
