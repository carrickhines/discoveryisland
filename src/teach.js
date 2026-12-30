// The lesson panel. A mayor teaches, the stone tries it, and the result is shown and explained.
import { PATHS, SKILLS, TOP, place, ask, chance, same, record, finish, blank, rusty, bridgeJob, testBridge } from './lessons/index.js';
import * as D from './lessons/draw.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const frac = (s) => esc(s).replace(/(\d+)\/(\d+)/g, '<span class="frac"><i>$1</i><i>$2</i></span>');
const count = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const PROJECTS = { lamps: { name: 'Lamps along the shore road', about: 'Light the way to the Broken Bridge.', wood: 14, stone: 10 }, hall: { name: 'The Long Hall', about: 'A big house where every stone can shelter.', wood: 36, stone: 36 } };

export function makeTeacher({ el, save, kid, stones, voice, onChange, onLearned, onBuilt, onClose }) {
  const R = chance(); let st = null, rec = null, q = null, hits = 0, missed = 0, recent = [], typed = '', stage = '', aloud = false;
  const say = (t, force) => { if (aloud || force) voice.say(t); };
  const draw = (html, stageName) => { stage = stageName; el.innerHTML = html; el.scrollTop = 0; el.hidden = false; };
  const on = (sel, f) => el.querySelectorAll(sel).forEach((b) => b.addEventListener('click', (e) => { voice.play('tap'); f(e.currentTarget); }));
  const head = (title, sub, pips = '') => `<header><div><h2>${esc(title)}</h2><p>${esc(sub)}</p></div>${pips}<button class="close" aria-label="Stop for now">✕</button></header>`;
  const lv = () => q?.level ?? rec.level;
  const pips = () => `<div class="pips" role="img" aria-label="${hits} of 3">${[0, 1, 2].map((i) => `<i class="${i < hits ? 'on' : ''}"></i>`).join('')}</div>`;
  const close = () => { voice.stop(); el.hidden = true; el.innerHTML = ''; if (st) stones.slate(st, slateFor(st), st.state === 'awake'); st = null; stage = ''; onClose(); };
  const slateFor = (s) => (save.awake[s.id] ? s.title.split(/[ ,]/)[0] : '');
  const SPEAK = '<button class="say" aria-label="Read it to me">🔊</button>';

  /* ---------- a lesson ---------- */
  function open(stone) {
    st = stone; const k = kid(); rec = place(k.skills[st.id] ||= blank(), k.path, st, k.skills); hits = 0; missed = 0; recent = []; aloud = PATHS[k.path].aloud || st.path === 'gather'; next();
  }
  function next() {
    q = ask(st, rec.level, R, recent); recent = [...recent, q.key].slice(-6); typed = ''; st.state = save.awake[st.id] ? 'awake' : 'listening'; stones.slate(st, q.slate, true);
    const input = q.pick ? `<div class="options ${q.long ? 'long' : ''} ${q.pictures ? 'pictures' : ''}">${q.options.map((v, i) => `<button data-i="${i}">${typeof v === 'number' ? v.toLocaleString('en-US') : frac(v)}</button>`).join('')}</div>`
      : `<div class="typed"><output id="typed" aria-live="polite">&nbsp;</output><span>${esc(q.unit || '')}</span></div><div class="keys">${[1, 2, 3, 4, 5, '⌫', 6, 7, 8, 9, 0, q.decimal ? '.' : ''].map((v) => (v === '' ? '<span></span>' : `<button data-k="${v}">${v}</button>`)).join('')}</div><button class="go" id="teach" disabled>Teach it</button>`;
    draw(`${head(st.name, `${st.title}, level ${lv()}`, pips())}<div class="pic">${q.pic}</div><p class="q">${frac(q.q)} ${SPEAK}</p>${input}`, 'question');
    on('.close', close); tapToCount(); on('.say', () => say(q.q, true)); on('.options button', (b) => answer(q.options[+b.dataset.i])); on('.keys button', (b) => key(b.dataset.k)); on('#teach', submit); say(q.q);
  }
  function key(k) { if (stage !== 'question' || q.pick) return; if (k === '⌫') typed = typed.slice(0, -1); else if (k === '.' ? !typed.includes('.') && q.decimal : typed.length < 6) typed += k; el.querySelector('#typed').textContent = typed || '\u00a0'; el.querySelector('#teach').disabled = !/\d/.test(typed); }
  /** Touch each thing to count it: the number appears on it and is said aloud. */
  function tapToCount() { let n = 0; el.querySelectorAll('.pic .thing').forEach((t) => t.addEventListener('click', () => { if (t.dataset.n) return; t.dataset.n = ++n; const m = document.createElementNS('http://www.w3.org/2000/svg', 'text'); for (const [k, v] of Object.entries({ x: t.dataset.x, y: +t.dataset.y + 6, 'text-anchor': 'middle', 'font-size': 19, 'font-weight': 800, fill: '#fff', stroke: '#17232a', 'stroke-width': 4, 'paint-order': 'stroke' })) m.setAttribute(k, v); m.textContent = n; t.append(m); voice.play('tap'); say(String(n)); })); }
  const submit = () => { if (/\d/.test(typed)) answer(Number(typed)); };
  function answer(v) {
    const ok = same(q.answer, v), w = ok ? null : q.why(v); record(rec, ok, w?.tag, st.top || TOP); onChange(); st.joy = ok; st.mood = ok ? 1.6 : 3; voice.play(ok ? 'right' : 'wrong');
    if (ok) { hits++; const a = `${typeof v === 'number' ? v.toLocaleString('en-US') : v}${q.unit || ''}`; stones.slate(st, a.length < 9 ? a : 'Yes!', true);
      draw(`${head(st.name, `${st.title}, level ${lv()}`, pips())}<div class="pic">${q.after}</div><p class="q good">${frac(praise(a))}</p><button class="go" id="next">${hits >= 3 ? 'Wake the stone' : 'Next'}</button>`, 'right'); on('.close', close); on('#next', () => (hits >= 3 ? learned() : next())); say(hits >= 3 ? 'Just right!' : 'Just right! Next.'); }
    else { missed++; const d = q.did(v); stones.slate(st, '?', true); draw(`${head(st.name, 'What happened', pips())}<div class="pic">${d.pic}</div><p class="q bad">${frac(d.text)}</p><button class="go" id="why">Find out why</button>`, 'happened'); on('.close', close); on('#why', () => explain(w)); say(d.text); }
  }
  const praise = (a) => (q.long ? `Just right. ${st.name} understood.` : `Just right: ${a}. ${st.name} did it.`);
  function explain(w) {
    draw(`${head(st.name, 'Fix the lesson', pips())}<p class="why"><b>Why it went wrong</b>${frac(w.why)}</p>${q.after ? `<div class="pic small">${q.after}</div>` : ''}<ol class="steps">${q.steps.map((s, i) => `<li ${i ? 'hidden' : ''}>${frac(s)}</li>`).join('')}</ol><button class="go" id="step">Next step</button>`, 'explain'); on('.close', close); say(`${w.why} ${q.steps[0]}`);
    let i = 0; on('#step', () => { const li = el.querySelectorAll('.steps li'); if (++i < li.length) { li[i].hidden = false; li[i].scrollIntoView({ block: 'nearest' }); say(q.steps[i]); if (i === li.length - 1) el.querySelector('#step').textContent = 'Teach it again'; } else next(); });
  }
  function learned() {
    const first = !save.awake[st.id], was = rec.learned; finish(rec, Date.now(), missed === 0); save.awake[st.id] = 1; st.state = 'awake'; st.joy = true; st.mood = 3.5; const gift = first ? 6 : 3; save.stock[st.gives] += gift; stones.slate(st, slateFor(st), true); onLearned(st, first); onChange(); voice.play('rune');
    const text = first ? `${st.name} is awake! Now ${st.name} ${st.job} for the village.` : was ? `${st.name} remembers it all.` : `${st.name} learned from you too.`;
    draw(`${head(st.name, `${st.title}, level ${lv()}`, pips())}<div class="pic">${D.big('✦', { size: 72, fill: D.INK.glow })}</div><p class="q good">${esc(text)}</p><p class="note">You got ${gift} ${st.gives}. ${first ? 'A rune lit up on the Sleeping Ring.' : ''}</p><button class="go" id="done">Back to the island</button><button class="quiet" id="harder">Teach ${esc(st.name)} something harder</button>`, 'learned'); on('.close', close); on('#done', close); on('#harder', () => { hits = 0; missed = 0; next(); }); say(text);
  }

  /* ---------- building plans ---------- */
  function plans() {
    st = null; aloud = PATHS[kid().path].aloud; const have = save.stock, line = (id, p) => { const w = Math.max(0, p.wood - have.wood), s = Math.max(0, p.stone - have.stone), done = save.built[id]; return `<li class="${done ? 'done' : ''}"><div><b>${p.name}</b><span>${done ? 'Built' : p.about}</span>${done ? '' : `<span class="cost">${p.wood} wood, ${p.stone} stone${w || s ? `. Still need ${[w && `${w} wood`, s && `${s} stone`].filter(Boolean).join(' and ')}` : ''}</span>`}</div>${done ? '' : `<button data-build="${id}" ${w || s ? 'disabled' : ''}>Build</button>`}</li>`; };
    draw(`${head('Village plans', `You have ${have.wood} wood and ${have.stone} stone`)}<ul class="plans">${Object.entries(PROJECTS).map(([id, p]) => line(id, p)).join('')}<li class="${save.built.bridge ? 'done' : ''}"><div><b>The Broken Bridge</b><span>${save.built.bridge ? 'Built. A new shore is open.' : 'A job for two mayors: one designs it, one supplies it.'}</span></div>${save.built.bridge ? '' : '<button id="bridge">Open</button>'}</li></ul><p class="note">Awake stones bring wood and stone all day. You can chop trees and dig rocks too, but it is slow.</p>`, 'plans');
    on('.close', close); on('[data-build]', (b) => { const id = b.dataset.build, p = PROJECTS[id]; have.wood -= p.wood; have.stone -= p.stone; save.built[id] = 1; onBuilt(id); onChange(); voice.play('rune'); plans(); }); on('#bridge', bridge); say('Here are the village plans.');
  }
  function bridge() {
    st = null; aloud = PATHS[kid().path].aloud; const b = save.bridge; b.job ||= bridgeJob(R); onChange(); const j = b.job, ready = b.design, logs = ready ? Math.ceil(ready.planks / 2) + ready.posts : 0, paid = b.counted && save.stock.wood >= logs;
    draw(`${head('The Broken Bridge', 'A job for two mayors')}<div class="pic">${D.bridge(ready || { wide: 1, sections: 1, posts: 0 }, { ...j, show: ready ? 'The design holds' : `The gap is ${j.gap} feet` })}</div><ul class="plans">
      <li class="${ready ? 'done' : ''}"><div><b>1. Design it</b><span>${ready ? `${ready.planks} planks and ${ready.posts} posts` : 'Work out the size, the posts and the load.'}</span></div><button id="design">${ready ? 'Change' : 'Design'}</button></li>
      <li class="${b.counted ? 'done' : ''}"><div><b>2. Count the logs</b><span>${b.counted ? `${logs} logs in all` : ready ? 'Find out how many logs it takes.' : 'This needs the design first.'}</span></div>${b.counted ? '' : `<button id="supply" ${ready ? '' : 'disabled'}>Count</button>`}</li>
      <li><div><b>3. Build it</b><span>${b.counted ? (paid ? 'Everything is here.' : `We have ${save.stock.wood} wood. We need ${logs}.`) : 'This needs steps 1 and 2.'}</span></div><button id="build" ${paid ? '' : 'disabled'}>Build</button></li></ul>`, 'bridge');
    on('.close', close); on('#design', design); on('#supply', supply); on('#build', () => { save.stock.wood -= logs; save.built.bridge = 1; onBuilt('bridge'); onChange(); voice.play('rune'); draw(`${head('The Broken Bridge', 'Built!')}<div class="pic">${D.bridge(ready, { ...j, show: 'It holds!' })}</div><p class="q good">The bridge is open. Walk across and see what is on the other side.</p><button class="go" id="done">Go and see</button>`, 'built'); on('.close', close); on('#done', close); say('The bridge is open! Walk across.'); });
    say(ready ? (b.counted ? 'Now build the bridge.' : 'The design is ready. Count the logs.') : 'First, somebody has to design the bridge.');
  }
  function design() {
    const j = save.bridge.job, d = { wide: 1, sections: 1, posts: 0 }, row = (k, label) => `<div class="stepper"><span>${label}</span><button data-d="${k}" data-v="-1" aria-label="Fewer">−</button><output id="d-${k}">${d[k]}</output><button data-d="${k}" data-v="1" aria-label="More">+</button></div>`;
    draw(`${head('Design the bridge', 'Then roll a cart across it')}<ul class="facts"><li>The gap is <b>${j.gap} feet</b>.</li><li>Each plank is <b>${j.plank} feet</b> long and holds <b>${j.hold} pounds</b>.</li><li>Planks side by side share the weight.</li><li><b>${j.folk} stones</b> of ${j.each} pounds each push a <b>${j.cart} pound</b> cart.</li><li>A pair of posts goes under every joint.</li></ul>${row('sections', 'Sections across the gap')}${row('wide', 'Planks side by side')}${row('posts', 'Pairs of posts')}<button class="go" id="test">Test it</button>`, 'design');
    on('.close', close); on('[data-d]', (b) => { const k = b.dataset.d; d[k] = Math.max(k === 'posts' ? 0 : 1, Math.min(9, d[k] + +b.dataset.v)); el.querySelector(`#d-${k}`).textContent = d[k]; });
    const test = () => { const r = testBridge(j, d); if (r.ok) { save.bridge.design = { ...d, planks: r.planks, posts: r.posts }; save.bridge.counted = 0; onChange(); voice.play('right'); draw(`${head('Design the bridge', 'It holds')}<div class="pic">${D.bridge(d, { ...j, show: `${j.load} pounds rolled across` })}</div><p class="q good">${esc(r.extra)}</p><p class="note">Parts list: ${count(r.planks, 'plank')} and ${count(r.posts, 'post')}. Now someone has to count the logs.</p><button class="go" id="back">Done</button>`, 'design-ok'); on('.close', close); on('#back', bridge); return; }
      voice.play('wrong'); draw(`${head('Design the bridge', 'What happened')}<div class="pic">${D.bridge(d, { ...j, show: r.part === 'load' ? 'It cracked' : r.part === 'posts' ? 'It folded' : 'It does not fit' }, r.part)}</div><p class="q bad">${esc(r.happened)}</p><p class="why"><b>Why it went wrong</b>${esc(r.why)}</p><ol class="steps" hidden>${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><button class="quiet" id="how">Show me how to work it out</button><button class="go" id="again">Change the design</button>`, 'design-bad'); on('.close', close); on('#how', (b) => { el.querySelector('.steps').hidden = false; b.remove(); }); on('#again', () => { const keep = { ...d }; design(); Object.assign(el._d, keep); for (const k in keep) el.querySelector(`#d-${k}`).textContent = keep[k]; }); };
    el._d = d; on('#test', test); say(`The gap is ${j.gap} feet. Design a bridge that holds the cart.`);
  }
  function supply() {
    const d = save.bridge.design, a = Math.ceil(d.planks / 2), t = a + d.posts, parts = [
      { q: `The plan needs ${d.planks} planks. Each log makes 2 planks. How many logs?`, pic: D.hops(0, 2, Math.min(a, 12), { hide: true }), answer: a, no: (v) => (v === d.planks ? `${d.planks} is the number of planks. One log makes 2, so we need fewer logs.` : v < a ? `${count(v, 'log')} only make${v === 1 ? 's' : ''} ${v * 2} planks.` : `${v} logs make ${v * 2} planks. That is more than we need.`), steps: [`Count by 2s until you reach ${d.planks}.`, `${Array.from({ length: a }, (_, i) => (i + 1) * 2).join(', ')}.`, `That is ${count(a, 'log')}.`], choices: [a, d.planks, a + 1, a - 1] },
      { q: `We need ${a} logs for planks and ${d.posts} logs for posts. How many logs in all?`, pic: t <= 20 ? D.items('log', t, { extra: d.posts }) : D.big(`${a} + ${d.posts}`), answer: t, no: (v) => (v === a ? `That is only the logs for planks. Add ${d.posts} more for the posts.` : v < t ? `That is not enough. Start at ${a} and count up ${d.posts} more.` : `That is too many. Count each log once.`), steps: [`Start with ${a}.`, `Count up ${d.posts} more: ${Array.from({ length: d.posts }, (_, i) => a + i + 1).join(', ')}.`, `We need ${t} logs.`], choices: [t, a, t - 1, t + 2] }]; let i = 0;
    const show = () => { const p = parts[i], opts = R.shuffle([...new Set(p.choices.filter((v) => v > 0))].slice(0, 3)); draw(`${head('Count the logs', `Part ${i + 1} of 2`)}<div class="pic">${p.pic}</div><p class="q">${p.q} ${SPEAK}</p><div class="options">${opts.map((v) => `<button data-v="${v}">${v}</button>`).join('')}</div>`, 'supply'); on('.close', close); on('.say', () => say(p.q, true)); say(p.q);
      on('.options button', (b) => { const v = +b.dataset.v; if (v === p.answer) { voice.play('right'); if (++i < parts.length) show(); else { save.bridge.counted = 1; onChange(); bridge(); } return; } voice.play('wrong'); const why = p.no(v); draw(`${head('Count the logs', 'Try it another way')}<p class="why"><b>Why it went wrong</b>${why}</p><ol class="steps">${p.steps.map((s) => `<li>${s}</li>`).join('')}</ol><button class="go" id="again">Count again</button>`, 'supply-bad'); on('.close', close); on('#again', show); say(`${why} ${p.steps.join(' ')}`); }); }; show();
  }

  /* ---------- for parents ---------- */
  function report() {
    st = null; aloud = false; const names = { blue: 'Blue mayor', red: 'Red mayor' }, now = Date.now(), body = Object.entries(save.kids).filter(([k]) => names[k]).map(([k, v]) => { const rows = SKILLS.filter((s) => v.skills[s.id]?.tries).map((s) => { const r = v.skills[s.id], miss = Object.entries(r.misses).sort((a, b) => b[1] - a[1])[0]; return `<tr><td>${s.title}</td><td>${r.level} of ${s.top || TOP}</td><td>${r.right} of ${r.tries}</td></tr>${miss ? `<tr class="miss"><td colspan="3">Most common slip: ${esc(miss[0])} (${miss[1]})${rusty(r, now) ? '. Due for review' : ''}</td></tr>` : ''}`; }).join(''); return `<h3>${names[k]}, ${PATHS[v.path].label}</h3>${rows ? `<table><thead><tr><th>Skill</th><th>Level</th><th>Right</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="note">No lessons yet.</p>'}`; }).join('');
    draw(`${head('For parents', 'What each mayor has practiced on this iPad')}${body}<p class="note">Every question counts once, on the first try. Gatherer moves up a level after three right in a row. Builder starts at level 3 and moves up faster. Two misses in a row moves either one down.</p>`, 'report'); on('.close', close);
  }
  addEventListener('keydown', (e) => { if (!stage) return; if (e.key === 'Escape') return close(); if (stage === 'question' && q && !q.pick) { if (/^[0-9.]$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('⌫'); else if (e.key === 'Enter') submit(); } });
  return { open, plans, bridge, report, close, slateFor, get busy() { return !!stage; }, get stone() { return st; }, get question() { return q; }, get stage() { return stage; } };
}
