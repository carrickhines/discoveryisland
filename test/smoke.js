// Plays the island without a clock and checks what must always hold.
//   node test/smoke.js            run the checks
//   node test/smoke.js shots DIR  also save pictures of the main places
// Needs Playwright with Chromium. Set PLAYWRIGHT to its folder if it is not installed here.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]) === '/' ? 'index.html' : q.url.split('?')[0]); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); });
let failed = 0; const check = (name, ok, note = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${note !== '' ? `  (${note})` : ''}`); };

(async () => {
  await new Promise((r) => server.listen(0, r)); const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const shots = process.argv[2] === 'shots' && process.argv[3], [w, h] = (process.env.SIZE || '820x590').split('x').map(Number);
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: true }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(() => { window.holdIsland = true; });
  await page.goto(url); await page.waitForFunction(() => window.island, null, { timeout: 60000 });
  const snap = async (name) => { if (shots) await page.screenshot({ path: path.join(shots, `${name}.png`), timeout: 200000 }); };
  await page.evaluate(() => island.step(0.016)); await snap('start');

  await page.click('#pick-blue'); await page.evaluate(() => { for (let i = 0; i < 3; i++) island.step(0.03); }); await snap('village');
  const info = await page.evaluate(() => ({ calls: island.info.render.calls, tris: island.info.render.triangles, trees: island.trees }));
  check('the island is planted', info.trees > 800, `${info.trees} trees`);
  check('draw calls stay in budget', info.calls < 260, info.calls); check('triangles stay in budget', info.tris < 350000, info.tris);

  // Drawing is skipped here so thousands of steps run quickly.
  const run = await page.evaluate(async () => {
    const P = await import('/src/player.js'), S = await import('/src/scenery.js'), T = await import('/src/terrain.js'), out = {}, go = { x: 0, y: 1, jump: false };
    const walk = (p, tx, tz, limit) => { let t = 0; while (Math.hypot(tx - p.x, tz - p.z) > 1.5 && t < limit) { P.movePlayer(p, go, Math.atan2(p.x - tx, p.z - tz), 1 / 30); t += 1 / 30; } return t; };
    out.paths = T.PATHS.map((path, i) => { const p = P.makePlayer(...path[0]); let time = 0, stuck = null; for (const [x, z] of path) { if (T.heightAt(x, z) < 0.4) break; const t = walk(p, x, z, 12); time += t; if (t >= 12) { stuck = [x | 0, z | 0]; break; } } return { i, time: Math.round(time), stuck }; });
    { const p = P.makePlayer(-240, 20); let t = 0; for (const [x, z] of [[-192, 62], ...T.PATHS[5].slice().reverse(), ...T.PATHS[0]]) t += walk(p, x, z, 12); out.across = Math.round(t); }
    { const p = P.makePlayer(330, 6); for (let i = 0; i < 400; i++) P.movePlayer(p, { ...go, jump: i % 40 === 0 }, -Math.PI / 2, 1 / 30); out.gap = p.x; out.gapY = p.y; }
    { let deep = 0, inside = 0, sunk = 0, seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (let n = 0; n < 60; n++) { const p = P.makePlayer(0, 13); let yaw = rnd() * 6.28; for (let i = 0; i < 2400; i++) { if (i % 90 === 0) yaw = rnd() * 6.28; P.movePlayer(p, { ...go, jump: rnd() < 0.02 }, yaw, 1 / 30); if (S.floorAt(p.x, p.z, p.y, 0.65) < -0.8) deep++; if (p.y < T.heightAt(p.x, p.z) - 0.35) sunk++; for (const o of S.solidsNear(p.x, p.z)) if (p.y < o.y + o.h - 0.1 && Math.hypot(p.x - o.x, p.z - o.z) < o.r * 0.8) inside++; } } Object.assign(out, { deep, inside, sunk }); }
    return out;
  });
  for (const p of run.paths) check(`path ${p.i + 1} can be walked end to end`, !p.stuck, p.stuck ? `stuck near ${p.stuck}` : `${p.time} s`);
  check('crossing the island takes two to four minutes', run.across > 120 && run.across < 240, `${run.across} s`);
  check('the broken bridge cannot be crossed or fallen off', run.gap < 338 && run.gapY > 2, run.gap.toFixed(1));
  check('nobody walks into deep water', run.deep === 0, run.deep); check('nobody walks through trees, houses or rocks', run.inside < 20, run.inside); check('nobody sinks into the ground', run.sunk === 0, run.sunk);

  for (const [name, x, z, yaw] of [['bridge', 333, 6, 1.57], ['windmill', -80, -40, 3.75], ['pond', 82, 66, 0.7], ['dock', -22, 262, 0], ['lookout', -31, -186, 3], ['glider', -186, 66, -1.7], ['forest', -100, 105, 2]]) {
    await page.evaluate(([x, z, yaw]) => { island.moveTo(x, z, yaw); for (let i = 0; i < 4; i++) island.step(0.04); }, [x, z, yaw]); await snap(name);
  }
  const found = await page.evaluate(() => Object.keys(island.save.found).length); check('every place can be found', found === 6, `${found} of 6`);

  // A real touch on the left side must walk the mayor forward.
  const before = await page.evaluate(() => { island.moveTo(0, 13, Math.PI); return [island.player.x, island.player.z]; });
  const cdp = await page.context().newCDPSession(page), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', 130, h - 160); await touch('touchMove', 130, h - 230); await page.waitForTimeout(100); await page.evaluate(() => { for (let i = 0; i < 12; i++) island.step(0.04); }); await snap('touch');
  const after = await page.evaluate(() => [island.player.x, island.player.z]); await touch('touchEnd');
  check('the left thumb walks', after[1] < before[1] - 1, `${(before[1] - after[1]).toFixed(1)} m`);
  await page.waitForTimeout(100); check('letting go stops him', await page.evaluate(() => { for (let i = 0; i < 12; i++) island.step(0.04); return island.player.pace < 0.1; }));

  await page.evaluate(() => { island.moveTo(50, 20); document.getElementById('home').click(); }); await page.reload(); await page.waitForFunction(() => window.island);
  const back = await page.evaluate(() => { island.choose('blue'); return [island.player.x, Object.keys(island.save.found).length]; }); check('his place and discoveries are remembered', back[0] === 50 && back[1] === 6, back.join(', '));
  check('no errors on the page', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close(); console.log(failed ? `\n${failed} failed` : '\nall good'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
