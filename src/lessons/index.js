// Turns a skill into a question, and keeps track of how each mayor is doing. No page or 3D in here.
import { GATHERER } from './gatherer.js';
import { BUILDER } from './builder.js';
import { MORE_GATHER, MORE_BUILD } from './more.js';

export const PATHS = {
  gather: { label: 'Gatherer', about: 'Counting, adding, shapes, letters and words', skills: [...GATHERER, ...MORE_GATHER], aloud: true },
  build: { label: 'Builder', about: 'Measuring, angles, fractions and big numbers', skills: [...BUILDER, ...MORE_BUILD], aloud: false },
};
export const SKILLS = Object.entries(PATHS).flatMap(([path, p]) => p.skills.map((s) => ({ ...s, path })));
export const skill = (id) => SKILLS.find((s) => s.id === id);

export const chance = (next = Math.random) => ({
  int: (a, b) => a + Math.floor(next() * (b - a + 1)), pick: (l) => l[Math.floor(next() * l.length)], chance: (p) => next() < p,
  shuffle: (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
});
export const TOP = 3;
export const same = (a, b) => typeof a === 'number' ? Math.abs(a - Number(b)) < 1e-6 : a === b;

/** One question, ready to show. `avoid` holds recent keys so the same one does not come straight back. */
export function ask(s, level, R, avoid = []) {
  let p; for (let i = 0; i < 40; i++) { p = s.make(R, level); if (!avoid.includes(p.key)) break; }
  const named = (t) => t.replaceAll('{name}', s.name), seen = [], wrong = [];
  for (const [v, tag, why] of p.wrong) if (!same(p.answer, v) && !seen.includes(v)) { seen.push(v); wrong.push({ v, tag, why: named(why) }); }
  const q = { ...p, skill: s.id, level, q: named(p.q), wrong, steps: p.steps.map(named) };
  q.did = (v) => { const [t, pic] = p.did(v); return { text: named(t), pic }; };
  if (p.pick) q.options = R.shuffle([p.answer, ...wrong.slice(0, p.long || s.path === 'build' ? 3 : 2).map((w) => w.v)]);
  /** Why an answer is wrong. A number nobody planned for still gets a real nudge. */
  q.why = (v) => wrong.find((w) => same(w.v, v)) || { tag: 'something else', why: `${v}${p.unit || ''} is ${Number(v) > p.answer ? 'too big' : 'too small'}. Let's work it out step by step.` };
  return q;
}

/* ---------- how a mayor is doing with one skill ---------- */
export const DAY = 864e5, REST = [1, 3, 7, 14, 30];
export const blank = () => ({ level: 1, run: 0, slips: 0, tries: 0, right: 0, learned: false, rests: 0, due: 0, misses: {} });
/** A Builder does not start at the bottom: straight in at level 3, or 4 once two other skills have got that far. Never lowers a level. */
export function place(r, path, s, skills) {
  if (path !== 'build' || s.path !== 'build' || r.placed) return r; const strong = SKILLS.filter((o) => o.id !== s.id && skills[o.id]?.level >= 4).length >= 2;
  r.level = Math.max(r.level, Math.min(s.top || TOP, strong ? 4 : 3)); r.run = 0; r.slips = 0; r.placed = 1; return r;
}
/** Record a first try. Gatherers move up after three clean in a row, Builders after two, and a Builder with no slips yet after every one. Two slips in a row moves down. */
export function record(r, ok, tag, top = TOP) {
  const need = !r.placed ? 3 : r.slipped ? 2 : 1; if (!ok) r.slipped = 1; r.tries++; if (ok) { r.right++; r.run++; r.slips = 0; if (r.run >= need && r.level < top) { r.level++; r.run = 0; } } else { r.run = 0; r.slips++; r.misses[tag] = (r.misses[tag] || 0) + 1; if (r.slips >= 2 && r.level > 1) { r.level--; r.slips = 0; } }
  return r;
}
/** Finishing a lesson: the skill rests, and comes back rusty after 1, 3, 7, 14 then 30 days. */
export function finish(r, now, clean) { r.learned = true; r.rests = clean ? Math.min(REST.length, r.rests + 1) : Math.max(1, r.rests); r.due = now + REST[r.rests - 1] * DAY; return r; }
export const rusty = (r, now) => !!(r && r.learned && now > r.due);

/* ---------- the bridge: one design, tested the way a real one would fail ---------- */
export function bridgeJob(R) {
  for (;;) { const plank = R.pick([4, 5, 6, 8]), sections = R.int(3, 4), hold = R.pick([90, 100, 120, 150]), folk = R.pick([2, 3]), each = R.pick([50, 60, 70, 80]), cart = R.pick([120, 150, 180, 200, 220]), load = folk * each + cart, wide = Math.ceil(load / hold); if (wide >= 3 && wide <= 5 && load % hold !== 0) return { plank, sections, gap: plank * sections, hold, folk, each, cart, load, wide, posts: sections - 1 }; }
}
/** What happens when a cart rolls onto the design. */
export function testBridge(j, d) {
  if (d.sections < j.sections) return { ok: false, part: 'gap', happened: `The deck reached ${d.sections * j.plank} feet and stopped. The gap is ${j.gap} feet.`, why: `${d.sections} section${d.sections === 1 ? '' : 's'} of ${j.plank} feet ${d.sections === 1 ? 'does' : 'do'} not reach the other side.`, steps: [`The gap is ${j.gap} feet and each plank is ${j.plank} feet.`, `${j.gap} ÷ ${j.plank} = ${j.sections}.`, `The deck needs ${j.sections} sections.`] };
  if (d.sections > j.sections) return { ok: false, part: 'gap', happened: `The deck ran ${(d.sections - j.sections) * j.plank} feet past the far bank.`, why: `${d.sections} sections of ${j.plank} feet are longer than the gap.`, steps: [`The gap is ${j.gap} feet and each plank is ${j.plank} feet.`, `${j.gap} ÷ ${j.plank} = ${j.sections}.`, `The deck needs ${j.sections} sections.`] };
  if (d.posts < j.posts) return { ok: false, part: 'posts', happened: `A joint had nothing under it, and the deck folded there.`, why: `Every place where two sections meet needs a pair of posts.`, steps: [`${j.sections} sections meet at ${j.sections - 1} joints. The banks hold the two ends.`, `Each joint needs one pair of posts.`, `The bridge needs ${j.posts} pairs of posts.`] };
  if (d.wide < j.wide) return { ok: false, part: 'load', happened: `The cart rolled on and the planks bent until they cracked.`, why: `${d.wide} plank${d.wide === 1 ? '' : 's'} ${d.wide === 1 ? 'holds' : 'side by side hold'} ${d.wide * j.hold} pounds. The load is ${j.load}.`, steps: [`Load: ${j.folk} × ${j.each} + ${j.cart} = ${j.load} pounds.`, `${j.load} ÷ ${j.hold} is more than ${j.wide - 1}, so ${j.wide - 1} planks are not enough.`, `It takes ${j.wide} planks side by side.`] };
  const extra = [d.wide > j.wide && `${d.wide - j.wide} more plank${d.wide - j.wide === 1 ? '' : 's'} across`, d.posts > j.posts && `${d.posts - j.posts} more pair${d.posts - j.posts === 1 ? '' : 's'} of posts`].filter(Boolean);
  return { ok: true, extra: extra.length ? `It holds! It also has ${extra.join(' and ')} than it needs, which is safe but costs more.` : 'It holds, and nothing is wasted.', planks: d.wide * d.sections, posts: d.posts * 2 };
}
