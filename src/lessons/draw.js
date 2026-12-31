// Chalk pictures for the lessons. Every function returns SVG text. No page needed, so tests can run them.
const { cos, sin, PI, min, max, round, floor } = Math;
export const INK = { chalk: '#eef2ea', dim: '#8fa3ab', wood: '#dba468', dark: '#a86f3f', stone: '#a9b8c1', brass: '#e2b659', good: '#7ce0ae', bad: '#ff9d7d', glow: '#8ff2ff', land: '#5f7f55', sea: '#2f6277' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const svg = (inner, h = 170, label = '', w = 400) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${inner}</svg>`;
export const text = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 20}" fill="${o.fill || INK.chalk}" text-anchor="${o.at || 'middle'}" font-weight="${o.weight || 600}">${esc(s)}</text>`;
export const rect = (x, y, w, h, fill, o = {}) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${max(0, w).toFixed(1)}" height="${max(0, h).toFixed(1)}" rx="${o.r ?? 3}" fill="${fill}" ${o.stroke ? `stroke="${o.stroke}" stroke-width="${o.sw || 2}"` : ''} ${o.dash ? `stroke-dasharray="${o.dash}"` : ''} opacity="${o.op ?? 1}"/>`;
export const line = (x1, y1, x2, y2, c = INK.chalk, w = 2, dash = '') => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${dash && `stroke-dasharray="${dash}"`}/>`;

const thing = { // each fits a 30 by 30 square
  log: (x, y) => rect(x + 1, y + 8, 28, 15, INK.dark, { r: 7 }) + `<circle cx="${x + 23}" cy="${y + 15.5}" r="6.5" fill="${INK.wood}"/><circle cx="${x + 23}" cy="${y + 15.5}" r="2.6" fill="none" stroke="${INK.dark}" stroke-width="1.5"/>`,
  stone: (x, y) => `<path d="M${x + 3} ${y + 23}l3-13 9-6 10 5 3 13-5 4H${x + 7}z" fill="${INK.stone}"/><path d="M${x + 9} ${y + 12}l7-4" stroke="#fff" stroke-width="2" opacity=".5"/>`,
  berry: (x, y) => `<circle cx="${x + 15}" cy="${y + 17}" r="10" fill="#d9574f"/><path d="M${x + 15} ${y + 8}q5-7 9-4" stroke="#7fbf5a" stroke-width="3" fill="none"/>`,
};
/** `n` things in tidy rows. The last `extra` are ringed as new, or the last `gone` are crossed out. */
export function items(kind, n, o = {}) {
  const per = o.per || (n <= 5 ? 5 : 10), s = per <= 5 ? 44 : 37, rows = max(1, Math.ceil(n / per)), H = o.h || max(80, rows * 42 + 22); let out = '';
  const W = min(400, max(230, min(n, per) * s + 40)); for (let i = 0; i < n; i++) { const x = W / 2 - min(n, per) * s / 2 + (i % per) * s + (s - 30) / 2 + (per === 10 && i % 10 > 4 ? 5 : 0), y = H / 2 - rows * 21 + floor(i / per) * 42 + 6; out += `<g class="thing" data-x="${x + 15}" data-y="${y + 15}"><rect x="${x - 4}" y="${y - 5}" width="38" height="40" fill="transparent"/>${thing[kind](x, y)}</g>`; if (o.extra && i >= n - o.extra) out += rect(x - 3, y - 2, 36, 35, 'none', { stroke: INK.good, r: 9 }); if (o.gone && i >= n - o.gone) out += line(x + 2, y + 2, x + 28, y + 28, INK.bad, 4) + line(x + 28, y + 2, x + 2, y + 28, INK.bad, 4); }
  return svg(out + (n === 0 ? text(W / 2, H / 2 + 6, 'none', { fill: INK.dim }) : ''), H, `${n} ${kind}s`, W);
}
/** A cart with ten spaces. */
export function cart(have, add = 0, kind = 'stone') {
  let out = rect(88, 14, 224, 98, '#ffffff14', { stroke: INK.brass, r: 10, sw: 3 }) + `<circle cx="135" cy="128" r="15" fill="none" stroke="${INK.brass}" stroke-width="5"/><circle cx="265" cy="128" r="15" fill="none" stroke="${INK.brass}" stroke-width="5"/>`;
  for (let i = 0; i < 10; i++) { const x = 96 + (i % 5) * 42.5, y = 20 + floor(i / 5) * 44; out += rect(x, y, 38, 40, '#0002', { r: 6 }); if (i < have) out += thing[kind](x + 4, y + 5); else if (i < have + add) out += thing[kind](x + 4, y + 5) + rect(x + 1, y + 1, 36, 38, 'none', { stroke: INK.good, r: 7 }); }
  for (let i = 10; i < have + add; i++) out += thing[kind](322 + ((i - 10) % 2) * 34, 90 - floor((i - 10) / 2) * 32);
  return svg(out, 150, `a cart holding ${min(10, have + add)} of 10`);
}
/** Hops along a number line. */
export function hops(from, step, times, o = {}) {
  const end = from + step * times, lo = min(from, end), hi = max(from, end), pad = max(1, Math.ceil((hi - lo) * 0.06)), a = max(0, lo - pad), b = hi + pad, X = (v) => 30 + (v - a) / (b - a) * 340; let out = line(20, 90, 380, 90, INK.chalk, 3);
  const every = max(1, Math.ceil((b - a) / 12)); for (let v = a; v <= b; v++) if ((v - lo) % Math.abs(step || 1) === 0 || (b - a <= 12)) out += line(X(v), 84, X(v), 96) + ((b - a) <= 12 || (v - lo) % (Math.abs(step) * max(1, Math.ceil(times / 11))) === 0 ? text(X(v), 118, v, { size: 16, fill: v === end && !o.hide ? INK.good : INK.chalk }) : ''); void every;
  for (let i = 0; i < times; i++) { const p = X(from + step * i), q = X(from + step * (i + 1)); out += `<path d="M${p.toFixed(1)} 82Q${((p + q) / 2).toFixed(1)} ${82 - min(50, Math.abs(q - p) * 0.8 + 12)} ${q.toFixed(1)} 82" fill="none" stroke="${INK.glow}" stroke-width="3"/>`; if (times <= 5) out += text((p + q) / 2, 82 - min(50, Math.abs(q - p) * 0.8 + 12) * 0.6 - 8, `${step > 0 ? '+' : '−'}${Math.abs(step)}`, { size: 15, fill: INK.glow }); }
  return svg(out, 130, `hops from ${from} to ${end}`);
}
/** Bundles of ten and loose ones. */
export function tens(t, o) { let out = ''; for (let i = 0; i < t; i++) { const x = 24 + i * 46; for (let k = 0; k < 10; k++) out += rect(x + (k % 5) * 7, 20 + (k > 4 ? 6 : 0), 6, 74, k % 2 ? INK.wood : INK.dark, { r: 3 }); out += rect(x - 2, 52, 39, 9, '#d9574f', { r: 4 }); } const x0 = 24 + t * 46 + 14; for (let i = 0; i < o; i++) out += rect(x0 + i * 13, 20, 8, 80, INK.wood, { r: 4 }); return svg(out + text(24 + t * 23 - 6, 122, `${t} ten${t === 1 ? '' : 's'}`, { size: 16, fill: INK.dim }) + (o ? text(x0 + o * 6.5, 122, `${o} one${o === 1 ? '' : 's'}`, { size: 16, fill: INK.dim }) : ''), 134, `${t} tens and ${o} ones`); }
/** A plank against a row of stone blocks, for measuring. */
export function measure(n, o = {}) { const s = min(34, 340 / max(n, 10)), x0 = 200 - n * s / 2; let out = rect(x0, 30, n * s, 26, INK.wood, { r: 4 }) + rect(x0, 30, 6, 26, '#d9574f') + rect(x0 + n * s - 6, 30, 6, 26, '#d9574f'); const m = o.count ?? n; for (let i = 0; i < m; i++) out += rect(x0 + i * s + 1, 66, s - 2, s - 2, i < n ? INK.stone : INK.bad, { r: 4 }) + (o.numbers ? text(x0 + i * s + s / 2, 66 + s / 2 + 5, i + 1, { size: 14, fill: '#22313a' }) : ''); return svg(out, 116, `a plank ${n} blocks long`); }
/** A gap to bridge, with the plank that was cut for it. */
export function gap(need, plank = null, o = {}) {
  const L = 100, R = 300, w = (v) => v / need * 200, fits = plank !== null && Math.abs(plank - need) < 0.001, short = plank !== null && plank < need && !fits;
  let out = rect(0, 78, L, 92, INK.land, { r: 0 }) + rect(R, 78, 100, 92, INK.land, { r: 0 }) + rect(L, 138, 200, 32, INK.sea, { r: 0 }) + rect(0, 74, L, 8, '#86a652', { r: 0 }) + rect(R, 74, 100, 8, '#86a652', { r: 0 });
  if (plank === null) out += line(L, 52, R, 52, INK.glow, 2) + line(L, 44, L, 60, INK.glow) + line(R, 44, R, 60, INK.glow) + text(200, 42, o.label || '?', { fill: INK.glow });
  else if (fits) out += rect(L - 3, 62, 206, 13, INK.wood) + text(200, 46, `${plank}${o.unit || ''} fits`, { fill: INK.good });
  else if (short) { const k = max(20, w(plank)); out += plank > need * 0.93 ? rect(L, 62, k, 13, INK.wood) + line(L + k, 50, R, 50, INK.bad, 3) + text(200, 38, `${plank}${o.unit || ''}: too short`, { fill: INK.bad }) : `<g transform="rotate(${min(62, 30 + k / 8)} ${L} 76)">${rect(L, 70, min(k, 120), 13, INK.wood)}</g>` + text(210, 46, `${plank}${o.unit || ''}: too short`, { fill: INK.bad }); }
  else out += rect(L - 46, 56, min(292, w(plank)), 13, INK.wood) + text(200, 40, `${plank}${o.unit || ''}: too long`, { fill: INK.bad });
  return svg(out, 170, plank === null ? 'a gap to measure' : fits ? 'the plank fits' : 'the plank does not fit');
}
/** A floor of tiles, a fence around it, or both sides labelled. `cut` takes a corner away. */
export function floorplan(w, h, o = {}) {
  const s = min(300 / w, 116 / h), W = w * s, H = h * s, x = 200 - W / 2, y = 30; let out = '';
  const cut = o.cut; const inCut = (i, j) => cut && i >= w - cut[0] && j < cut[1];
  if (o.tiles) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) if (!inCut(i, j)) out += rect(x + i * s + 0.8, y + j * s + 0.8, s - 1.6, s - 1.6, j < (o.rows ?? h) ? (o.tone || INK.stone) : '#ffffff18', { r: 2 });
  const path = cut ? `M${x} ${y}H${x + W - cut[0] * s}V${y + cut[1] * s}H${x + W}V${y + H}H${x}Z` : `M${x} ${y}H${x + W}V${y + H}H${x}Z`; out += `<path d="${path}" fill="${o.tiles ? 'none' : '#ffffff12'}" stroke="${o.fence ? INK.brass : INK.chalk}" stroke-width="${o.fence ? 6 : 2.5}" ${o.fence ? 'stroke-dasharray="4 5"' : ''}/>`;
  const u = o.unit ?? ' ft'; out += text(200, y + H + 24, `${o.w ?? w}${o.w === '?' ? '' : u}`, { size: 18 }) + text(x - 10, y + H / 2 + 6, `${o.h ?? h}${o.h === '?' ? '' : u}`, { size: 18, at: 'end' }); if (cut) out += text(x + W - cut[0] * s / 2, y - 8, `${cut[0]}${u}`, { size: 15, fill: INK.dim }) + text(x + W + 8, y + cut[1] * s / 2 + 5, `${cut[1]}${u}`, { size: 15, at: 'start', fill: INK.dim });
  if (o.sides) out += text(200, y - 9, `${w}${u}`, { size: 18 }) + text(x + W + 10, y + H / 2 + 6, `${h}${u}`, { size: 18, at: 'start' });
  return svg(out, y + H + 36, `${w} by ${h}`);
}
/** Multiplying by parts: each box is one part of the answer. */
export function parts(as, bs, o = {}) { let out = '', y = 32; const W = 290, ta = as.map((v) => max(0.26, v / as.reduce((p, q) => p + q))), sa = ta.reduce((p, q) => p + q); bs.forEach((b) => { let x = 78; const h = bs.length > 1 ? 52 : 74; out += text(66, y + h / 2 + 7, b, { at: 'end' }); as.forEach((a, i) => { const w = W * ta[i] / sa; out += rect(x, y, w - 4, h - 4, b === bs[0] ? '#3f6f7e' : '#7a5b3a', { r: 5 }) + text(x + w / 2 - 2, y + h / 2 + 5, o.hide ? '?' : (a * b).toLocaleString('en-US'), { size: 19 }); if (b === bs[0]) out += text(x + w / 2 - 2, 24, a); x += w; }); y += h; }); return svg(out, y + 8, 'multiplying in parts'); }
/** Things shared into groups, with any left over. */
export function groups(total, per) { const q = floor(total / per), r = total % per, show = min(q, 9), s = min(42, 330 / (show + (r ? 1.4 : 0.2))); let out = ''; for (let i = 0; i < show; i++) out += rect(24 + i * s, 34, s - 6, 58, '#3f6f7e', { r: 6, stroke: INK.brass }) + text(24 + i * s + s / 2 - 3, 70, per, { size: min(20, s * 0.45) }); if (r) out += rect(34 + show * s, 34, s - 6, 58, 'none', { r: 6, stroke: INK.bad, dash: '5 5' }) + text(34 + show * s + s / 2 - 3, 70, r, { size: min(20, s * 0.45), fill: INK.bad }); return svg(out + text(200, 122, `${q} full group${q === 1 ? '' : 's'} of ${per}${r ? `, ${r} left over` : ''}`, { size: 18 }), 136, `${q} groups and ${r} left`); }
/** Fraction bars, one per row: [top, bottom, color?]. */
export function bars(rows) { let out = ''; rows.forEach(([n, d, c], k) => { const y = 14 + k * 42, W = 270; for (let i = 0; i < d * Math.ceil(max(1, n / d)); i++) { const w = W / d / Math.ceil(max(1, n / d)); out += rect(96 + i * w, y, w - 2, 30, i < n ? c || INK.brass : '#ffffff18', { r: 3 }); } out += text(82, y + 22, `${n}/${d}`, { at: 'end' }); }); return svg(out, rows.length * 42 + 20, 'fraction bars'); }
/** An angle, drawn true. `known` splits a corner (90) or a straight line (180). */
export function angle(deg, o = {}) {
  const cx = 200, cy = 146, r = o.protractor ? 104 : 112, P = (a, q = r) => [cx + q * cos(a * PI / 180), cy - q * sin(a * PI / 180)], arc = (a, b, q, c, w = 4) => { const [x1, y1] = P(a, q), [x2, y2] = P(b, q); return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}A${q} ${q} 0 0 0 ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${c}" stroke-width="${w}"/>`; }; let out = '';
  if (o.protractor) { out += `<path d="M${cx - r} ${cy}A${r} ${r} 0 0 1 ${cx + r} ${cy}Z" fill="#ffffff14" stroke="${INK.dim}" stroke-width="2"/>`; for (let a = 0; a <= 180; a += 10) { const [x1, y1] = P(a), [x2, y2] = P(a, a % 30 ? r - 8 : r - 14); out += line(x1, y1, x2, y2, INK.dim, 1.5); if (a % 30 === 0) { const [x, y] = P(a, r + 17); out += text(x, y + 5, a, { size: 14, fill: INK.chalk }); } } }
  const full = o.whole || deg; out += arc(0, deg, 40, INK.glow); if (o.whole) out += arc(deg, full, 52, INK.brass);
  for (const a of o.whole ? [0, deg, full] : [0, deg]) { const [x, y] = P(a, r - 4); out += line(cx, cy, x, y, INK.wood, o.protractor ? 5 : 8); }
  const [lx, ly] = P(deg / 2, 64), [mx, my] = P((deg + full) / 2, 76); out += o.protractor && !o.label ? '' : text(lx, ly + 6, o.label ?? `${deg}°`, { size: 17, fill: INK.glow }); if (o.whole) out += text(mx, my + 6, o.rest ?? '?', { size: 17, fill: INK.brass });
  return svg(out, 164, `an angle${o.protractor ? ' on a protractor' : ''}`);
}
/** A roof: two bottom corners known, the top one asked. */
export function roof(a, b, top = '?', la = `${a}°`, lb = `${b}°`) { const A = [70, 140], B = [330, 140], ta = Math.tan(a * PI / 180), tb = Math.tan(b * PI / 180), w = 260; let x = w * tb / (ta + tb), y = x * ta; const k = min(1, 112 / y); const X = 70 + x, Y = 140 - y * k; return svg(`<path d="M${A}L${X.toFixed(1)} ${Y.toFixed(1)}L${B}Z" fill="#ffffff12" stroke="${INK.wood}" stroke-width="8" stroke-linejoin="round"/>` + text(112, 131, la, { size: 17, fill: INK.glow }) + text(288, 131, lb, { size: 17, fill: INK.glow }) + text(X, Y + 36, top, { size: 18, fill: INK.brass }), 160, `a roof with corners marked ${la} and ${lb}`); }
/** Numbers lined up in columns by place. */
export function columns(nums, sign, result, o = {}) { const dec = max(...[...nums, ...(result === undefined ? [] : [result])].map((v) => (String(v).split('.')[1] || '').length)), show = (v) => o.right ? String(v) : dec && !String(v).includes('.') ? `${v}.${'0'.repeat(dec)}` : String(v) + '0'.repeat(max(0, dec - (String(v).split('.')[1] || '').length)); let out = ''; const row = (v, y, c) => { const s = show(v); [...s].reverse().forEach((ch, i) => { out += text(262 - i * 24, y, ch, { size: 28, fill: c }); }); }; nums.forEach((v, i) => row(v, 36 + i * 38, INK.chalk)); out += text(122, 36 + (nums.length - 1) * 38, sign, { size: 28 }) + line(110, 50 + (nums.length - 1) * 38, 276, 50 + (nums.length - 1) * 38, INK.chalk, 3); if (result !== undefined) row(result, 82 + (nums.length - 1) * 38, INK.good); return svg(out, 96 + (nums.length - 1) * 38, 'numbers lined up by place'); }
/** A stack of blocks seen from a corner. `layers` shows only the lowest ones. */
export function blocks(l, w, h, o = {}) { const H = o.layers || h, s = min(26, 330 / ((l + w) * 0.87), 122 / ((l + w) * 0.5 + h)), cx = 200 - (l - w) * 0.433 * s, base = 18 + h * s + (l + w) * 0.5 * s, P = (x, y, z) => [cx + (x - y) * 0.866 * s, base - (l + w - x - y) * 0 - (l + w) * 0.5 * s + (x + y) * 0.5 * s - z * s]; const q = (pts, c) => `<path d="M${pts.map((p) => p.map((v) => v.toFixed(1))).join('L')}Z" fill="${c}" stroke="#22313a" stroke-width="1"/>`; let out = ''; const top = (k) => ((k % 2) ? '#c4d0d6' : '#b5c3ca');
  for (let x = 0; x < l; x++) for (let y = 0; y < w; y++) out += q([P(x, y, H), P(x + 1, y, H), P(x + 1, y + 1, H), P(x, y + 1, H)], top(0)); for (let z = 0; z < H; z++) { for (let x = 0; x < l; x++) out += q([P(x, w, z), P(x + 1, w, z), P(x + 1, w, z + 1), P(x, w, z + 1)], '#7f919b'); for (let y = 0; y < w; y++) out += q([P(l, y, z), P(l, y + 1, z), P(l, y + 1, z + 1), P(l, y, z + 1)], '#94a6b0'); }
  const a = P(l / 2, w, 0), b = P(l, w / 2, 0); out += text(a[0] - 14, a[1] + 20, o.l ?? l, { size: 17 }) + text(b[0] + 14, b[1] + 20, o.w ?? w, { size: 17 }) + text(P(0, w, H / 2)[0] - 14, P(0, w, H / 2)[1] + 6, o.h ?? h, { size: 17, at: 'end' }); return svg(out, base + 30, `blocks ${l} long, ${w} wide and ${h} high`); }
/** A map grid from 0 to 8. Points are [x, y, name, color?]. */
export function grid(points, route) { const s = 18, X = (v) => 128 + v * s, Y = (v) => 164 - v * s; let out = ''; for (let i = 0; i <= 8; i++) out += line(X(i), Y(0), X(i), Y(8), '#ffffff22', 1) + line(X(0), Y(i), X(8), Y(i), '#ffffff22', 1) + text(X(i), 181, i, { size: 12, fill: INK.dim }) + text(116, Y(i) + 4, i, { size: 12, fill: INK.dim }); out += line(X(0), Y(0), X(8.4), Y(0), INK.chalk, 2) + line(X(0), Y(0), X(0), Y(8.4), INK.chalk, 2); if (route) { const [a, b, c, d] = route; out += line(X(a), Y(b), X(c), Y(b), INK.glow, 4) + line(X(c), Y(b), X(c), Y(d), INK.good, 4); } for (const [x, y, n, c] of points) out += `<circle cx="${X(x)}" cy="${Y(y)}" r="7" fill="${c || INK.brass}"/>` + text(X(x) + 13, Y(y) - 6, n, { size: 16, at: 'start' }); return svg(out, 188, 'a map grid'); }
export const big = (s, o = {}) => svg(text(200, 62, s, { size: o.size || 52, fill: o.fill || INK.chalk, weight: 700 }), 92, s);
export const picture = (e) => svg(`<text x="200" y="86" font-size="84" text-anchor="middle">${esc(e)}</text>`, 112, 'a picture');
export const split = (list) => { const w = 372 / list.length; return svg(list.map(([a, b], i) => rect(14 + i * w, 14, w - 8, 72, i ? '#7a5b3a' : '#3f6f7e', { r: 10 }) + text(14 + i * w + w / 2 - 4, 48, a, { size: 28 }) + text(14 + i * w + w / 2 - 4, 74, b, { size: 15, fill: INK.chalk })).join(''), 100, list.map((v) => v[0]).join(' ')); };
/** The bridge, side on and end on, after a test. `fail` says which part gave way. */
export function bridge(d, p, fail) {
  const x0 = 60, x1 = 340, n = max(1, d.sections), len = min(1.15, n * p.plank / p.gap), W = (x1 - x0) * len, y = 70; let out = rect(0, y + 6, x0, 110, INK.land, { r: 0 }) + rect(x1, y + 6, 60, 110, INK.land, { r: 0 }) + rect(x0, 148, x1 - x0, 32, INK.sea, { r: 0 });
  for (let i = 0; i < n; i++) { const a = x0 + W * i / n, w = W / n, sag = fail === 'load' && i === floor(n / 2) ? 26 : fail === 'posts' && i > 0 ? 10 : 0; out += sag ? `<path d="M${a} ${y}Q${a + w / 2} ${y + sag * 2} ${a + w} ${y}" fill="none" stroke="${INK.bad}" stroke-width="10"/>` : rect(a + 1, y, w - 2, 10, INK.wood); } for (let i = 1; i <= min(d.posts, 7); i++) { const a = x0 + W * i / n; if (a < x1 + 8) out += rect(a - 4, y + 8, 8, 82, INK.dark); }
  if (len < 0.99) out += line(x0 + W, y - 12, x1, y - 12, INK.bad, 3); if (p.show) out += text(200, 24, p.show, { size: 18, fill: fail ? INK.bad : INK.good }); out += text(200, 200, `${d.wide} plank${d.wide === 1 ? '' : 's'} wide`, { size: 15, fill: INK.dim }); return svg(out, 210, 'the bridge being tested');
}
