// The lesson panel. A mayor teaches, the stone tries it, and the result is shown and explained.
import { PATHS, SKILLS, TOP, place, ask, chance, same, record, finish, blank, rusty, bridgeJob, testBridge } from './lessons/index.js';
import { STAGES, HOUSE_SKILLS, houseSkill, front } from './lessons/house.js';
import { TOOLS, GEMS, CAVE_SKILLS, caveSkill, DOOR, doorRunes } from './lessons/cave.js';
import { PETS, PET_AT, PET_SKILLS, TRICKS, tricksOf, petSkill } from './lessons/pets.js';
import { WALLS, ROOFS } from './houses.js';
import { PROJECTS, canPay } from './goals.js';
import * as D from './lessons/draw.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const frac = (s) => esc(s).replace(/(\d+)\/(\d+)/g, '<span class="frac"><i>$1</i><i>$2</i></span>');
const count = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function makeTeacher({ el, save, kid, who, stones, nextName, onHouse, onGift, onPay, onTool, onPet, ride, voice, onChange, onLearned, onBuilt, onClose }) {
  const R = chance(); let st = null, rec = null, q = null, hits = 0, missed = 0, recent = [], typed = '', stage = '', aloud = false, job = null;
  const say = (t, force) => { if (aloud || force) voice.say(t); };
  const draw = (html, stageName) => { stage = stageName; el.innerHTML = html; el.scrollTop = 0; el.hidden = false; };
  const on = (sel, f) => el.querySelectorAll(sel).forEach((b) => b.addEventListener('click', (e) => { voice.play('tap'); f(e.currentTarget); }));
  const head = (title, sub, pips = '') => `<header><div><h2>${esc(title)}</h2><p>${esc(sub)}</p></div>${pips}<button class="close" aria-label="Stop for now">✕</button></header>`;
  const sub = () => (st.area === 'House' ? st.title : `${st.title}, level ${lv()}`);
  const lv = () => q?.level ?? rec.level;
  const need = () => (job ? job.list.length : 3), slate = (s, t, b) => { if (s && !job && s.home) stones.slate(s, t, b); };
  const pips = () => `<div class="pips" role="img" aria-label="${hits} of ${need()}">${Array.from({ length: need() }, (_, i) => i).map((i) => `<i class="${i < hits ? 'on' : ''}"></i>`).join('')}</div>`;
  const close = () => { voice.stop(); el.hidden = true; el.innerHTML = ''; slate(st, slateFor(st || {}), st?.state === 'awake'); st = null; job = null; stage = ''; onClose(); };
  const slateFor = (s) => (s.id && save.awake[s.id] ? s.title.split(/[ ,]/)[0] : '');
  const SPEAK = '<button class="say" aria-label="Read it to me">🔊</button>';

  /* ---------- a lesson ---------- */
  function open(stone) {
    st = stone; job = null; const k = kid(); rec = place(k.skills[st.id] ||= blank(), k.path, st, k.skills); hits = 0; missed = 0; recent = []; aloud = PATHS[k.path].aloud || st.path === 'gather'; next();
  }
  function next() {
    if (job) { const s = job.list[hits], k = kid(); if (st !== s) { st = s; recent = []; } rec = place(k.skills[st.id] ||= blank(), k.path, st, k.skills); }
    q = ask(st, rec.level, R, recent); recent = [...recent, q.key].slice(-6); typed = ''; if (!job) st.state = save.awake[st.id] ? 'awake' : 'listening'; slate(st, q.slate, true);
    const input = q.pick ? `<div class="options ${q.long ? 'long' : ''} ${q.pictures ? 'pictures' : ''}">${q.options.map((v, i) => `<button data-i="${i}">${typeof v === 'number' ? v.toLocaleString('en-US') : frac(v)}</button>`).join('')}</div>`
      : `<div class="typed"><output id="typed" aria-live="polite">&nbsp;</output><span>${esc(q.unit || '')}</span></div><div class="keys">${[1, 2, 3, 4, 5, '⌫', 6, 7, 8, 9, 0, q.decimal ? '.' : ''].map((v) => (v === '' ? '<span></span>' : `<button data-k="${v}">${v}</button>`)).join('')}</div><button class="go" id="teach" disabled>Teach it</button>`;
    draw(`${head(st.name, sub(), pips())}<div class="pic">${q.pic}</div><p class="q">${frac(q.q)} ${SPEAK}</p>${input}`, 'question');
    on('.close', close); tapToCount(); on('.say', () => say(q.q, true)); on('.options button', (b) => answer(q.options[+b.dataset.i])); on('.keys button', (b) => key(b.dataset.k)); on('#teach', submit); say(q.q);
  }
  function key(k) { if (stage !== 'question' || q.pick) return; if (k === '⌫') typed = typed.slice(0, -1); else if (k === '.' ? !typed.includes('.') && q.decimal : typed.length < 6) typed += k; el.querySelector('#typed').textContent = typed || '\u00a0'; el.querySelector('#teach').disabled = !/\d/.test(typed); }
  /** Touch each thing to count it: the number appears on it and is said aloud. */
  function tapToCount() { let n = 0; el.querySelectorAll('.pic .thing').forEach((t) => t.addEventListener('click', () => { if (t.dataset.n) return; t.dataset.n = ++n; const m = document.createElementNS('http://www.w3.org/2000/svg', 'text'); for (const [k, v] of Object.entries({ x: t.dataset.x, y: +t.dataset.y + 6, 'text-anchor': 'middle', 'font-size': 19, 'font-weight': 800, fill: '#fff', stroke: '#17232a', 'stroke-width': 4, 'paint-order': 'stroke' })) m.setAttribute(k, v); m.textContent = n; t.append(m); voice.play('tap'); say(String(n)); })); }
  const submit = () => { if (/\d/.test(typed)) answer(Number(typed)); };
  function answer(v) {
    const ok = same(q.answer, v), w = ok ? null : q.why(v); record(rec, ok, w?.tag, st.top || TOP); rec.at = Date.now(); onChange(); st.joy = ok; st.mood = ok ? 1.6 : 3; voice.play(ok ? 'right' : 'wrong');
    if (job?.pet) onPet(job.pet, ok ? 'happy' : 'huh');
    if (ok) { hits++; const a = `${typeof v === 'number' ? v.toLocaleString('en-US') : v}${q.unit || ''}`; slate(st, a.length < 9 ? a : 'Yes!', true);
      draw(`${head(st.name, sub(), pips())}<div class="pic">${q.after}</div><p class="q good">${frac(praise(a))}</p><button class="go" id="next">${hits >= need() ? (job ? job.label : save.awake[st.id] ? 'Finish' : 'Wake the stone') : 'Next'}</button>`, 'right'); on('.close', close); on('#next', () => (hits < need() ? next() : job ? job.done() : learned())); say(hits >= need() ? 'Just right!' : 'Just right! Next.'); }
    else { missed++; const d = q.did(v); slate(st, '?', true); draw(`${head(st.name, 'What happened', pips())}<div class="pic">${d.pic}</div><p class="q bad">${frac(d.text)}</p><button class="go" id="why">Find out why</button>`, 'happened'); on('.close', close); on('#why', () => explain(w)); say(d.text); }
  }
  const praise = (a) => (q.long ? `Just right. ${st.name} understood.` : `Just right: ${a}. ${st.name} did it.`);
  function explain(w) {
    draw(`${head(st.name, 'Fix the lesson', pips())}<p class="why"><b>Why it went wrong</b>${frac(w.why)}</p>${q.after ? `<div class="pic small">${q.after}</div>` : ''}<ol class="steps">${q.steps.map((s, i) => `<li ${i ? 'hidden' : ''}>${frac(s)}</li>`).join('')}</ol><button class="go" id="step">Next step</button>`, 'explain'); on('.close', close); say(`${w.why} ${q.steps[0]}`);
    let i = 0; on('#step', () => { const li = el.querySelectorAll('.steps li'); if (++i < li.length) { li[i].hidden = false; li[i].scrollIntoView({ block: 'nearest' }); say(q.steps[i]); if (i === li.length - 1) el.querySelector('#step').textContent = 'Teach it again'; } else next(); });
  }
  function learned() {
    const first = !save.awake[st.id], was = rec.learned; finish(rec, Date.now(), missed === 0); save.awake[st.id] = 1; st.state = 'awake'; st.joy = true; st.mood = 3.5; kid().practiced = (kid().practiced || 0) + 1; const gift = first ? 6 : 3; save.stock[st.gives] += gift; slate(st, slateFor(st), true); onGift(st.gives, gift, st); onLearned(st, first); onChange(); voice.play('rune');
    const text = first ? `${st.name} is awake! Now ${st.name} ${st.job} for the village.` : was ? `${st.name} remembers it all.` : `${st.name} learned from you too.`;
    draw(`${head(st.name, sub(), pips())}<div class="pic">${D.big('✦', { size: 72, fill: D.INK.glow })}</div><p class="q good">${esc(text)}</p><p class="note">You got ${gift} ${st.gives}. It is flying to the pile.</p><button class="go" id="done">Next: ${esc(nextName())}</button><button class="quiet" id="harder">Teach ${esc(st.name)} something harder</button>`, 'learned'); on('.close', close); on('#done', close); on('#harder', () => { hits = 0; missed = 0; next(); }); say(`${text} Next: ${nextName()}.`);
  }

  /* ---------- the mayor's own house ---------- */
  function house(plot) {
    st = null; job = null; aloud = PATHS[kid().path].aloud; const rec = save.houses[plot], build = kid().path === 'build', have = save.stock;
    if (!rec) { const d = { w: build ? 16 : 16, d: build ? 20 : 18, wall: 0, roof: 0 }, sw = (k, list) => `<div class="swatches" role="group">${list.map((c, i) => `<button data-s="${k}" data-v="${i}" style="background:${c}" aria-label="Color ${i + 1}" class="${d[k] === i ? 'on' : ''}"></button>`).join('')}</div>`, row = (k, label) => `<div class="stepper"><span>${label}</span><button data-d="${k}" data-v="-2" aria-label="Smaller">−</button><output id="d-${k}">${d[k]}</output><button data-d="${k}" data-v="2" aria-label="Bigger">+</button></div>`;
      draw(`${head('Your house', 'Make it yours')}<div class="pic look" id="look">${front(WALLS[0], ROOFS[0])}</div>${build ? `<div class="pair">${row('w', 'Wide, ft')}${row('d', 'Long, ft')}</div>` + '<p class="note" id="room"></p>' : '<div class="options two"><button data-size="0">Small</button><button data-size="1">Big</button></div>'}<div class="pair"><div><p class="note">Walls</p>${sw('wall', WALLS)}</div><div><p class="note">Roof</p>${sw('roof', ROOFS)}</div></div><button class="go" id="start-house">Start building</button>`, 'house-plan');
      const room = () => { const r = el.querySelector('#room'); if (r) r.textContent = `That is ${d.w} × ${d.d} = ${d.w * d.d} square feet inside.`; }, size = (big) => { d.w = big ? 18 : 14; d.d = big ? 22 : 16; el.querySelectorAll('[data-size]').forEach((b) => b.classList.toggle('on', +b.dataset.size === +big)); }; room(); if (!build) size(1);
      on('.close', close); on('[data-size]', (b) => size(+b.dataset.size)); on('[data-d]', (b) => { const k = b.dataset.d, [lo, hi] = k === 'w' ? [14, 20] : [16, 24]; d[k] = Math.max(lo, Math.min(hi, d[k] + +b.dataset.v)); el.querySelector(`#d-${k}`).textContent = d[k]; room(); });
      on('[data-s]', (b) => { const k = b.dataset.s; d[k] = +b.dataset.v; el.querySelectorAll(`[data-s="${k}"]`).forEach((c) => c.classList.toggle('on', c === b)); el.querySelector('#look').innerHTML = front(WALLS[d.wall], ROOFS[d.roof]); });
      on('#start-house', () => { save.houses[plot] = { ...d, by: who(), stage: 0 }; onHouse(plot, 0); onChange(); house(plot); }); say('This is your house. Pick a size and the colors. Then tap start building.'); return; }
    if (rec.stage > 3) return close(); const s = STAGES[rec.stage], ok = canPay(have, s), miss = [have.wood < s.wood && `${s.wood - have.wood} more wood`, have.stone < s.stone && `${s.stone - have.stone} more stone`].filter(Boolean).join(' and ');
    draw(`${head('Your house', `Step ${rec.stage + 1} of 4`)}<div class="pic">${front(WALLS[rec.wall], ROOFS[rec.roof])}</div><ol class="plans">${STAGES.map((t, i) => `<li class="${i < rec.stage ? 'done' : i > rec.stage ? 'later' : ''}"><div><b>${esc(t.name[0].toUpperCase() + t.name.slice(1))}</b><span class="${i === rec.stage ? 'cost' : ''}">${i < rec.stage ? 'Built' : `${t.wood} wood, ${t.stone} stone`}</span></div></li>`).join('')}</ol>${ok ? `<button class="go" id="raise">Build ${esc(s.name)}</button>` : `<p class="q bad">You need ${miss}.</p><p class="note">Teach a stone, chop a tree or dig a rock to get more.</p><button class="go" id="done">Next: ${esc(nextName())}</button>`}`, 'house');
    on('.close', close); on('#done', close); on('#raise', () => raise(plot)); say(ok ? `Now we build ${s.name}.` : `You need ${miss}. Teach a stone to get more.`);
  }
  /** One question about the house, then a few from stones already awake, the ones not seen for longest first. */
  function raise(plot) {
    const h = save.houses[plot]; startJob(houseSkill(kid().path, h.stage, h), 3, 1, `Build ${STAGES[h.stage].name}`, () => raised(plot));
  }
  function startJob(first, hard, easy, label, done) {
    aloud = PATHS[kid().path].aloud; const k = kid(), own = PATHS[k.path].skills.filter((s) => k.skills[s.id]?.learned).map((s) => ({ ...s, path: k.path })), now = Date.now(), worn = R.shuffle(own).sort((a, b) => (rusty(k.skills[b.id], now) - rusty(k.skills[a.id], now)) || ((k.skills[a.id].at || 0) - (k.skills[b.id].at || 0)));
    job = { label, done, list: [first, ...worn.slice(0, k.path === 'build' ? hard : easy)] }; hits = 0; missed = 0; recent = []; next();
  }
  function raised(plot) {
    const h = save.houses[plot], i = h.stage, s = STAGES[i]; save.stock.wood -= s.wood; save.stock.stone -= s.stone; h.stage = i + 1; job = null; st = null; onPay(plot, s); onHouse(plot, h.stage); onChange(); voice.play('rune'); const done = h.stage > 3, tip = done ? 'Walk inside. You can sleep in the bed.' : '';
    draw(`${head('Your house', done ? 'Finished!' : `Step ${i + 1} of 4 done`)}<div class="pic">${front(WALLS[h.wall], ROOFS[h.roof])}</div><p class="q good">${esc(s.done)}</p>${tip ? `<p class="note">${tip}</p>` : ''}<button class="go" id="done">Next: ${esc(nextName())}</button>`, 'house-up'); on('.close', close); on('#done', close); say(`${s.done} ${tip} Next: ${nextName()}.`);
  }

  /* ---------- the workbench, geodes and the rune door ---------- */
  const afford = (t) => (t.gems ? (save.gems[t.gems[0]] || 0) >= t.gems[1] : canPay(save.stock, t)), price = (t) => (t.gems ? `${t.gems[1]} ${GEMS[t.gems[0]].name}` : [t.wood && `${t.wood} wood`, t.stone && `${t.stone} stone`].filter(Boolean).join(', '));
  function bench() {
    st = null; job = null; aloud = PATHS[kid().path].aloud; const mine = save.tools[who()] ||= {}, know = PATHS[kid().path].skills.filter((s) => kid().skills[s.id]?.learned).length, open = (t) => (t.needs ? mine[t.needs] : know >= t.after);
    draw(`${head('The workbench', 'Make tools')}<ul class="plans">${TOOLS.filter((t) => !t.needs || mine[t.needs]).map((t) => `<li class="${mine[t.id] ? 'done' : open(t) ? '' : 'later'}"><div><b>${t.name}</b><span>${mine[t.id] ? 'Yours' : t.about}</span>${mine[t.id] ? '' : `<span class="cost">${open(t) ? price(t) : `Wake ${t.after - know} more ${t.after - know === 1 ? 'stone' : 'stones'} first`}</span>`}</div>${mine[t.id] || !open(t) ? '' : `<button data-tool="${t.id}" ${afford(t) ? '' : 'disabled'}>Make</button>`}</li>`).join('')}</ul>`, 'bench');
    on('.close', close); on('[data-tool]', (b) => { const t = TOOLS.find((x) => x.id === b.dataset.tool); startJob(caveSkill(kid().path, t.id), 2, 1, `Make ${t.a}`, () => made(t)); }); say('This is the workbench. You can make tools here.');
  }
  function made(t) {
    if (t.gems) save.gems[t.gems[0]] -= t.gems[1]; else { save.stock.wood -= t.wood; save.stock.stone -= t.stone; onPay('bench', t); } (save.tools[who()] ||= {})[t.id] = 1; job = null; st = null; onTool(t.id); onChange(); voice.play('rune');
    draw(`${head('The workbench', 'Made it!')}<div class="pic">${D.big('✦', { size: 72, fill: D.INK.brass })}</div><p class="q good">You made ${t.a}!</p><p class="note">${t.about}</p><button class="go" id="done">Next: ${esc(nextName())}</button>`, 'made'); on('.close', close); on('#done', close); say(`You made ${t.a}! ${t.about} Next: ${nextName()}.`);
  }
  function geode(give) { startJob(caveSkill(kid().path, 'geode'), 1, 1, 'Crack it open', () => { job = null; st = null; const got = give(); onChange(); voice.play('rune'); draw(`${head('The geode', 'It cracked open!')}<div class="pic">${D.big('✦ ✦ ✦', { size: 60, fill: D.INK.glow })}</div><p class="q good">You got ${esc(got)}!</p><button class="go" id="done">Next: ${esc(nextName())}</button>`, 'cracked'); on('.close', close); on('#done', close); say(`You got ${got}!`); }); }
  function runeDoor(open) {
    st = null; job = null; aloud = PATHS[kid().path].aloud; const d = DOOR[kid().path], n = Math.min(d.need, doorRunes(kid(), PATHS[kid().path].skills)), ok = n >= d.need, tip = ok ? 'Every rune is lit. Push!' : `Each stone you teach to level ${d.level} lights a rune. ${d.need - n} to go.`;
    draw(`${head('The rune door', `${n} of ${d.need} runes lit`)}<div class="pips big">${Array.from({ length: d.need }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div><p class="q">${tip}</p><p class="note">Something blue is humming on the other side.</p><button class="go" id="done">${ok ? 'Push the door' : 'Not yet'}</button>`, 'door'); on('.close', close); on('#done', () => { close(); if (ok) open(); }); say(tip);
  }

  /* ---------- pets ---------- */
  const zoo = () => (save.pets[who()] ||= {}), learnedNow = () => PATHS[kid().path].skills.filter((s) => kid().skills[s.id]?.learned).length;
  function meadow() {
    st = null; job = null; aloud = PATHS[kid().path].aloud; const mine = zoo(), have = Object.keys(mine).length, know = learnedNow(), room = PET_AT.filter((n) => know >= n).length > have, wait = PET_AT[have] - know;
    draw(`${head('The Pet Meadow', have < 4 ? (room ? 'Pick a pet to be your friend' : `Wake ${wait} more ${wait === 1 ? 'stone' : 'stones'} for your next pet`) : 'All four are your friends')}<ul class="plans">${PETS.map((p) => { const m = mine[p.id], on_ = save.pet[who()] === p.id; return `<li><div class="face">${p.icon}</div><div><b>${esc(m ? m.name : `The ${p.kind}`)}</b><span>${m ? `${tricksOf(p.id).filter((t) => m.tricks[t]).length} of 4 tricks` : p.about}</span></div>${m ? `<button data-take="${p.id}">${on_ ? 'Stay here' : 'Come along'}</button>` : `<button data-pet="${p.id}" ${room ? '' : 'disabled'}>Choose</button>`}</li>`; }).join('')}</ul>`, 'meadow');
    on('.close', close); on('[data-take]', (b) => { const id = b.dataset.take; save.pet[who()] = save.pet[who()] === id ? null : id; onPet(save.pet[who()], 'happy'); onChange(); close(); }); on('[data-pet]', (b) => naming(b.dataset.pet)); say(have ? 'These are your pets.' : 'Pick a pet to be your friend!');
  }
  function naming(id) {
    const p = PETS.find((x) => x.id === id); draw(`${head(`Your new ${p.kind}`, 'Give your pet a name')}<div class="pic">${D.picture(p.icon)}</div><div class="options two">${p.names.map((n) => `<button data-name="${n}">${n}</button>`).join('')}</div><label class="note">Or type a name<input id="petname" maxlength="12" autocomplete="off" autocorrect="off" spellcheck="false"></label><button class="go" id="named" disabled>That's the name</button>`, 'naming');
    const input = el.querySelector('#petname'), ok = el.querySelector('#named'), pick = (n) => { zoo()[id] = { name: n, tricks: {} }; save.pet[who()] = id; onPet(id, 'happy'); onChange(); voice.play('rune'); pet(`${n} is your friend now!`); };
    input.addEventListener('input', () => { ok.disabled = !input.value.trim(); }); on('.close', close); on('[data-name]', (b) => pick(b.dataset.name)); on('#named', () => { const n = input.value.replace(/[<>&"{}]/g, '').trim().slice(0, 12); if (n) pick(n); }); say(`What is your ${p.kind}'s name?`);
  }
  function pet(note) {
    st = null; job = null; aloud = PATHS[kid().path].aloud; const id = save.pet[who()], m = zoo()[id]; if (!m) return meadow(); const list = tricksOf(id);
    draw(`${head(m.name, `Your ${id}`)}${note ? `<p class="q good">${esc(note)}</p>` : ''}<ul class="plans">${list.map((t) => `<li class="${m.tricks[t] ? 'done' : ''}"><div><b>${TRICKS[t].name}</b><span>${m.tricks[t] ? HELP[t] : `Teach ${esc(m.name)} to ${TRICKS[t].to}`}</span></div><button data-${m.tricks[t] ? 'do' : 'teach'}="${t}">${m.tricks[t] ? (t === 'ride' ? (ride.on() ? 'Get off' : 'Get on') : 'Do it') : 'Teach'}</button></li>`).join('')}</ul><button class="go" id="love">Pet ${esc(m.name)}</button>`, 'pet');
    on('.close', close); on('#love', () => { onPet(id, 'happy'); voice.play('got'); }); on('[data-do]', (b) => { if (b.dataset.do === 'ride') { close(); ride.set(!ride.on()); } else onPet(id, b.dataset.do); }); on('[data-teach]', (b) => trick(b.dataset.teach)); say(note || `${m.name} wants to play.`);
  }
  const HELP = { fetch: 'Brings 2 logs now and then', dig: 'Digs up a gem now and then', egg: 'Leaves a surprise each morning', ride: 'Faster than walking', spin: 'Round and round', jump: 'Up and over', speak: 'Hello!' };
  function trick(t) { const id = save.pet[who()], m = zoo()[id]; if (!m) return; st = null; startJob(petSkill(kid().path, id, t, m.name), 1, 1, `Teach ${TRICKS[t].name}`, () => { m.tricks[t] = 1; m.day = save.day; job = null; st = null; onPet(id, t); onChange(); voice.play('rune'); pet(`${m.name} learned to ${t === 'egg' ? 'lay an egg' : TRICKS[t].to}!`); }); job.pet = id; }

  /* ---------- building plans ---------- */
  function plans() {
    st = null; aloud = PATHS[kid().path].aloud; const have = save.stock, line = (id, p) => { const w = Math.max(0, p.wood - have.wood), s = Math.max(0, p.stone - have.stone), done = save.built[id]; return `<li class="${done ? 'done' : ''}"><div><b>${p.name}</b><span>${done ? 'Built' : p.about}</span>${done ? '' : `<span class="cost">${p.wood} wood, ${p.stone} stone${w || s ? `. Still need ${[w && `${w} wood`, s && `${s} stone`].filter(Boolean).join(' and ')}` : ''}</span>`}</div>${done ? '' : `<button data-build="${id}" ${w || s ? 'disabled' : ''}>Build</button>`}</li>`; };
    draw(`${head('Village plans', `You have ${have.wood} wood and ${have.stone} stone`)}<ul class="plans">${Object.entries(PROJECTS).map(([id, p]) => line(id, p)).join('')}<li class="${save.built.bridge ? 'done' : ''}"><div><b>The Broken Bridge</b><span>${save.built.bridge ? 'Built. A new shore is open.' : kid().path === 'build' ? 'Design it, work out the logs, and build it.' : 'Count the logs and build it.'}</span></div>${save.built.bridge ? '' : '<button id="bridge">Open</button>'}</li></ul><p class="note">Awake stones bring wood and stone all day. You can chop trees and dig rocks too, but it is slow.</p>`, 'plans');
    on('.close', close); on('[data-build]', (b) => { const id = b.dataset.build, p = PROJECTS[id]; have.wood -= p.wood; have.stone -= p.stone; onPay(null, p); save.built[id] = 1; onBuilt(id); onChange(); voice.play('rune'); plans(); }); on('#bridge', bridge); say('Here are the village plans.');
  }
  /** The Builder makes his own design. The Gatherer gets a finished plan and counts for it. */
  const plan = () => { const { design: d, job: j } = save.bridge; return kid().path === 'build' ? d : { wide: j.wide, sections: j.sections, planks: j.wide * j.sections, posts: j.posts * 2 }; };
  const bridgeLogs = (d) => Math.ceil(d.planks / 2) + d.posts;
  function bridge() {
    st = null; aloud = PATHS[kid().path].aloud; const b = save.bridge, build = kid().path === 'build', tally = build ? 'counted' : 'counted2'; b.job ||= bridgeJob(R); onChange(); const j = b.job, ready = plan(), counted = b[tally], logs = ready ? bridgeLogs(ready) : 0, paid = counted && save.stock.wood >= logs;
    draw(`${head('The Broken Bridge', build ? 'Design it, then build it' : 'Count the logs, then build it')}<div class="pic">${D.bridge(ready || { wide: 1, sections: 1, posts: 0 }, { ...j, show: ready ? 'The design holds' : `The gap is ${j.gap} feet` })}</div><ul class="plans">
      <li class="${ready ? 'done' : ''}"><div><b>1. ${build ? 'Design it' : 'The plan'}</b><span>${ready ? `${ready.planks} planks and ${ready.posts} posts` : 'Work out the size, the posts and the load.'}</span></div>${build ? `<button id="design">${ready ? 'Change' : 'Design'}</button>` : ''}</li>
      <li class="${counted ? 'done' : ''}"><div><b>2. Count the logs</b><span>${counted ? `${logs} logs in all` : ready ? 'Find out how many logs it takes.' : 'This needs the design first.'}</span></div>${counted ? '' : `<button id="supply" ${ready ? '' : 'disabled'}>Count</button>`}</li>
      <li><div><b>3. Build it</b><span>${counted ? (paid ? 'Everything is here.' : `We have ${save.stock.wood} wood. We need ${logs}.`) : 'This needs steps 1 and 2.'}</span></div><button id="build" ${paid ? '' : 'disabled'}>Build</button></li></ul>`, 'bridge');
    on('.close', close); on('#design', design); on('#supply', supply); on('#build', () => { save.stock.wood -= logs; onPay(null, { wood: logs, stone: 0 }); save.built.bridge = 1; onBuilt('bridge'); onChange(); voice.play('rune'); draw(`${head('The Broken Bridge', 'Built!')}<div class="pic">${D.bridge(ready, { ...j, show: 'It holds!' })}</div><p class="q good">The bridge is open. Walk across and see what is on the other side.</p><button class="go" id="done">Go and see</button>`, 'built'); on('.close', close); on('#done', close); say('The bridge is open! Walk across.'); });
    say(ready ? (counted ? 'Now build the bridge.' : 'The design is ready. Count the logs.') : 'First, somebody has to design the bridge.');
  }
  function design() {
    const j = save.bridge.job, d = { wide: 1, sections: 1, posts: 0 }, row = (k, label) => `<div class="stepper"><span>${label}</span><button data-d="${k}" data-v="-1" aria-label="Fewer">−</button><output id="d-${k}">${d[k]}</output><button data-d="${k}" data-v="1" aria-label="More">+</button></div>`;
    draw(`${head('Design the bridge', 'Then roll a cart across it')}<ul class="facts"><li>The gap is <b>${j.gap} feet</b>.</li><li>Each plank is <b>${j.plank} feet</b> long and holds <b>${j.hold} pounds</b>.</li><li>Planks side by side share the weight.</li><li><b>${j.folk} stones</b> of ${j.each} pounds each push a <b>${j.cart} pound</b> cart.</li><li>A pair of posts goes under every joint.</li></ul>${row('sections', 'Sections across the gap')}${row('wide', 'Planks side by side')}${row('posts', 'Pairs of posts')}<button class="go" id="test">Test it</button>`, 'design');
    on('.close', close); on('[data-d]', (b) => { const k = b.dataset.d; d[k] = Math.max(k === 'posts' ? 0 : 1, Math.min(9, d[k] + +b.dataset.v)); el.querySelector(`#d-${k}`).textContent = d[k]; });
    const test = () => { const r = testBridge(j, d); if (r.ok) { save.bridge.design = { ...d, planks: r.planks, posts: r.posts }; save.bridge.counted = 0; onChange(); voice.play('right'); draw(`${head('Design the bridge', 'It holds')}<div class="pic">${D.bridge(d, { ...j, show: `${j.load} pounds rolled across` })}</div><p class="q good">${esc(r.extra)}</p><p class="note">Parts list: ${count(r.planks, 'plank')} and ${count(r.posts, 'post')}. Now work out how many logs that takes.</p><button class="go" id="back">Done</button>`, 'design-ok'); on('.close', close); on('#back', bridge); return; }
      voice.play('wrong'); draw(`${head('Design the bridge', 'What happened')}<div class="pic">${D.bridge(d, { ...j, show: r.part === 'load' ? 'It cracked' : r.part === 'posts' ? 'It folded' : 'It does not fit' }, r.part)}</div><p class="q bad">${esc(r.happened)}</p><p class="why"><b>Why it went wrong</b>${esc(r.why)}</p><ol class="steps" hidden>${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><button class="quiet" id="how">Show me how to work it out</button><button class="go" id="again">Change the design</button>`, 'design-bad'); on('.close', close); on('#how', (b) => { el.querySelector('.steps').hidden = false; b.remove(); }); on('#again', () => { const keep = { ...d }; design(); Object.assign(el._d, keep); for (const k in keep) el.querySelector(`#d-${k}`).textContent = keep[k]; }); };
    el._d = d; on('#test', test); say(`The gap is ${j.gap} feet. Design a bridge that holds the cart.`);
  }
  function supply() {
    const d = plan(), a = Math.ceil(d.planks / 2), t = a + d.posts, len = save.bridge.job.plank, build = kid().path === 'build', feet = d.planks * len, parts = build ? [
      { q: `You need ${d.planks} planks, each ${len} feet long. One log makes ${len * 2} feet of plank. How many logs?`, pic: D.big(`${d.planks} × ${len} ft`), answer: a, no: (v) => (v === d.planks ? `That is one log for each plank. A log makes ${len * 2} feet, and a plank uses only ${len}.` : v === feet ? `That is the feet of plank. One log makes ${len * 2} of them.` : `${count(v, 'log')} would make ${v * len * 2} feet. You need ${feet}.`), steps: [`All the planks: ${d.planks} × ${len} = ${feet} feet.`, `Each log makes ${len * 2} feet: ${feet} ÷ ${len * 2}${feet % (len * 2) ? ` is more than ${a - 1}, so round up` : ''}.`, `That is ${count(a, 'log')}.`], choices: [a, d.planks, feet, a + 1] },
      { q: `Each post takes 1 whole log, and there are ${d.posts} posts. A log weighs 45 pounds. How many pounds are all the logs together?`, pic: D.big(`${a} + ${d.posts} logs`), answer: t * 45, no: (v) => (v === t ? `That is how many logs. Each one weighs 45 pounds.` : v === a * 45 ? `That leaves out the ${d.posts} posts.` : `Add the logs first: ${a} + ${d.posts}. Then multiply by 45.`), steps: [`Logs in all: ${a} + ${d.posts} = ${t}.`, `${t} × 45 = ${t} × 40 + ${t} × 5 = ${t * 40} + ${t * 5}.`, `That is ${t * 45} pounds.`], choices: [t * 45, a * 45, t, (t + 1) * 45] }] : [
      { q: `The plan needs ${d.planks} planks. Each log makes 2 planks. How many logs?`, pic: D.hops(0, 2, Math.min(a, 12), { hide: true }), answer: a, no: (v) => (v === d.planks ? `${d.planks} is the number of planks. One log makes 2, so we need fewer logs.` : v < a ? `${count(v, 'log')} only make${v === 1 ? 's' : ''} ${v * 2} planks.` : `${v} logs make ${v * 2} planks. That is more than we need.`), steps: [`Count by 2s until you reach ${d.planks}.`, `${Array.from({ length: a }, (_, i) => (i + 1) * 2).join(', ')}.`, `That is ${count(a, 'log')}.`], choices: [a, d.planks, a + 1, a - 1] },
      { q: `We need ${a} logs for planks and ${d.posts} logs for posts. How many logs in all?`, pic: t <= 20 ? D.items('log', t, { extra: d.posts }) : D.big(`${a} + ${d.posts}`), answer: t, no: (v) => (v === a ? `That is only the logs for planks. Add ${d.posts} more for the posts.` : v < t ? `That is not enough. Start at ${a} and count up ${d.posts} more.` : `That is too many. Count each log once.`), steps: [`Start with ${a}.`, `Count up ${d.posts} more: ${Array.from({ length: d.posts }, (_, i) => a + i + 1).join(', ')}.`, `We need ${t} logs.`], choices: [t, a, t - 1, t + 2] }]; let i = 0;
    const show = () => { const p = parts[i], opts = R.shuffle([...new Set(p.choices.filter((v) => v > 0))].slice(0, build ? 4 : 3)); draw(`${head('Count the logs', `Part ${i + 1} of 2`)}<div class="pic">${p.pic}</div><p class="q">${p.q} ${SPEAK}</p><div class="options">${opts.map((v) => `<button data-v="${v}">${v}</button>`).join('')}</div>`, 'supply'); on('.close', close); on('.say', () => say(p.q, true)); say(p.q);
      on('.options button', (b) => { const v = +b.dataset.v; if (v === p.answer) { voice.play('right'); if (++i < parts.length) show(); else { save.bridge[build ? 'counted' : 'counted2'] = 1; onChange(); bridge(); } return; } voice.play('wrong'); const why = p.no(v); draw(`${head('Count the logs', 'Try it another way')}<p class="why"><b>Why it went wrong</b>${why}</p><ol class="steps">${p.steps.map((s) => `<li>${s}</li>`).join('')}</ol><button class="go" id="again">Count again</button>`, 'supply-bad'); on('.close', close); on('#again', show); say(`${why} ${p.steps.join(' ')}`); }); }; show();
  }

  /* ---------- for parents ---------- */
  function report() {
    st = null; aloud = false; const names = { blue: 'Blue mayor', red: 'Red mayor' }, now = Date.now(), body = Object.entries(save.kids).filter(([k]) => names[k]).map(([k, v]) => { const rows = [...SKILLS, ...HOUSE_SKILLS, ...CAVE_SKILLS, ...PET_SKILLS].filter((s) => v.skills[s.id]?.tries).map((s) => { const r = v.skills[s.id], miss = Object.entries(r.misses).sort((a, b) => b[1] - a[1])[0]; return `<tr><td>${s.title}</td><td>${s.area === 'House' ? 'Building' : `${r.level} of ${s.top || TOP}`}</td><td>${r.right} of ${r.tries}</td></tr>${miss ? `<tr class="miss"><td colspan="3">Most common slip: ${esc(miss[0])} (${miss[1]})${rusty(r, now) ? '. Due for review' : ''}</td></tr>` : ''}`; }).join(''); return `<h3>${names[k]}, ${PATHS[v.path].label}</h3>${rows ? `<table><thead><tr><th>Skill</th><th>Level</th><th>Right</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="note">No lessons yet.</p>'}`; }).join('');
    draw(`${head('For parents', 'What each mayor has practiced on this iPad')}${body}<p class="note">Every question counts once, on the first try. Each mayor only gets questions from his own path. Gatherer moves up a level after three right in a row. Builder starts at level 3 and moves up faster. Two misses in a row moves either one down.</p>`, 'report'); on('.close', close);
  }
  addEventListener('keydown', (e) => { if (!stage) return; if (e.key === 'Escape') return close(); if (stage === 'question' && q && !q.pick) { if (/^[0-9.]$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('⌫'); else if (e.key === 'Enter') submit(); } });
  return { open, plans, bridge, house, bench, meadow, pet, trick, geode, runeDoor, report, close, slateFor, get busy() { return !!stage; }, get stone() { return job ? null : st; }, get job() { return job; }, get question() { return q; }, get stage() { return stage; } };
}
