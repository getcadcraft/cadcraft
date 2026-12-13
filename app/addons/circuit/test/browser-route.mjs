#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-route.mjs — MW.134 in the real page: /lab/cadcraft in headless Chromium with a signed-in test session. Places parts with CRPART, clicks pins
 * with CRROUTE (round an op-amp, across another net, three pins with a junction, one Undo), moves a part alone and draws its wires again with the
 * Route again button (same net list, same operating point), and walls a pin in.
 *   flock /var/lock/cadcraft-browser.lock node public_html/assets/apps/cadcraft/0.14.2/addons/circuit/test/browser-route.mjs [--shots dir]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../../..');
const BASE = 'https://getcadcraft.com';
const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
let pass = 0, fail = 0; const T0 = Date.now();
const ok = (c, msg, extra) => { if (c) { pass++; console.log('  ok   ' + msg); } else { fail++; console.log('  FAIL ' + msg + (extra !== undefined ? ' — ' + JSON.stringify(extra).slice(0, 900) : '')); } };
const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const admin = (cmd) => JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/frame/admin.php'), cmd], { encoding: 'utf8' }));
const SESSION = admin('session');
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const problems = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
  const ck = SESSION.cookie.split('=');
  await ctx.addCookies([{ name: ck[0], value: ck.slice(1).join('='), domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
  await ctx.addInitScript(() => { try { localStorage.setItem('cc-autofocus', 'off'); } catch { /* */ } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text() + ' ' + (m.location().url || '')); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.evaluate(() => { try { localStorage.removeItem('cc-addons:cadcraft'); Object.keys(localStorage).filter((k) => k.startsWith('cc-addon:cadcraft:circuit')).forEach((k) => localStorage.removeItem(k)); } catch { /* */ } });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft?.host && !!window.ccAddons && window.ccAddons.list().some((x) => x.id === 'circuit'), null, { timeout: 60000 });
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', true));
  await page.waitForFunction(() => !!window.ccCircuitDrawing?.route && !!window.ccCircuit, null, { timeout: 30000 });
  await page.addStyleTag({ content: '.tour-toast{display:none!important}' });   // the welcome offer would cover the command line
  ok(await page.evaluate(() => window.ccCircuit.version === '0.12.4' && !!document.querySelector('[data-cr-pal-tool="route"]') && !!document.querySelector('[data-cr-pal-tool="reroute"]')), 'the add-on 0.12.4 is on, with the Route and Route again buttons');

  const typeCmd = async (...lines) => { for (const s of lines) { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(150); } };
  const place = async (type, x, y, turns = 0) => { await typeCmd('CRPART', type, ...Array(turns).fill('R'), x + ',' + y); };
  const zoom = async (x0, y0, x1, y1) => { await page.evaluate(([a, b, c, d]) => window.cadcraft.host.zoomWindow({ x: a, y: b }, { x: c, y: d }), [x0, y0, x1, y1]); await page.waitForTimeout(200); };
  const clickWorld = async (x, y) => { const p = await page.evaluate(([wx, wy]) => { const v = window.cadcraft.view, r = v.over.getBoundingClientRect(), q = v.toScreen(wx, wy); return { x: r.left + q.x, y: r.top + q.y }; }, [x, y]); await page.mouse.move(p.x, p.y); await page.waitForTimeout(100); await page.mouse.click(p.x, p.y); await page.waitForTimeout(150); };
  const enter = async () => { await page.click('[data-cmd-input]'); await page.keyboard.press('Enter'); await page.waitForTimeout(400); };
  const button = async (tool) => { await page.evaluate((s) => document.querySelector(`[data-cr-pal-tool="${s}"]`).click(), tool); await page.waitForTimeout(200); };
  const route = async (...pins) => { await button('route'); for (const [x, y] of pins) await clickWorld(x, y); await enter(); };
  const state = () => page.evaluate(async () => {
    const base = '/assets/apps/cadcraft/0.14.2/addons/circuit/core/';
    const R = await import(base + 'route.js'), F = await import(base + 'fromdrawing.js');
    const doc = window.cadcraft.doc, src = { map: doc.space, blocks: doc.blocks }, sc = F.scanDrawing(src);
    const name = new Map();
    for (const p of sc.parts) for (const pin of p.pins) if (p.type !== 'JUNCTION') name.set(p.id + '.' + pin.id, (p.attrs.TAG || p.type) + '.' + pin.id);
    const by = new Map();
    for (const [ref, k] of R.netsOf(R.workCopy(src))) { if (!name.has(ref)) continue; if (!by.has(k)) by.set(k, []); by.get(k).push(name.get(ref)); }
    return {
      nets: [...by.values()].filter((l) => l.length > 1).map((l) => l.sort().join('+')).sort().join(' '),
      wires: sc.wires.map((w) => w.pts.map((p) => [p.x, p.y])),
      junctions: sc.parts.filter((p) => p.type === 'JUNCTION').length,
      parts: Object.fromEntries(sc.parts.filter((p) => p.attrs.TAG).map((p) => [p.attrs.TAG, { id: p.id, x: p.e.x, y: p.e.y }])),
    };
  });
  const log = () => page.evaluate(() => document.querySelector('[data-history]').textContent);
  const square = (w) => w.every((p, i) => !i || p[0] === w[i - 1][0] || p[1] === w[i - 1][1]);
  const hits = (w, [x0, y0, x1, y1]) => w.some((p, i) => i && Math.min(p[0], w[i - 1][0]) < x1 && Math.max(p[0], w[i - 1][0]) > x0 && Math.min(p[1], w[i - 1][1]) < y1 && Math.max(p[1], w[i - 1][1]) > y0);
  const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, n + '.png') }); } };

  console.log('\n1. round the op-amp');
  await place('R', 0, 0); await place('OPAMP', 200, 0); await place('C', 400, 0);
  await zoom(-140, -300, 520, 300);
  await route([40, 0], [360, 0]);
  let s = await state();
  ok(s.wires.length === 1 && square(s.wires[0]) && !hits(s.wires[0], [160, -40, 260, 40]) && s.nets === 'C1.a+R1.b', 'two clicked pins get a square-cornered wire that goes round the op-amp', s);
  ok(/1 connection routed\./.test(await log()), 'the command line says one connection was routed');

  console.log('\n2. a wire of another net across the way');
  await place('R', 100, 180, 1); await place('R', 100, -180, 1);
  await route([100, 140], [100, -140]);
  s = await state();
  const second = s.wires[1] || [];
  ok(s.wires.length === 2 && square(second) && s.nets === 'C1.a+R1.b R2.b+R3.a', 'the new wire crosses or goes round the first and the two nets stay separate', s);
  const checks = await page.evaluate(() => window.ccCircuit.panels.recheck().map((r) => r.rule));
  ok(!checks.includes('short'), 'the Checks list reports no short', checks);
  await shot('route-1-2');

  console.log('\n3 and 6. three pins, one junction, one Undo');
  await typeCmd('ERASE', 'ALL', '');
  await place('R', 0, 0); await place('R', 300, 0); await place('C', 160, -160, 1);
  await zoom(-100, -260, 400, 100);
  await route([40, 0], [260, 0], [160, -120]);
  s = await state();
  ok(s.nets === 'C1.a+R1.b+R2.a' && s.junctions === 1 && s.wires.length === 2, 'three pins become one net with a junction', s);
  await shot('route-3');
  await typeCmd('U');
  s = await state();
  ok(s.wires.length === 0 && s.junctions === 0 && s.nets === '', 'one Undo removes the whole run', s);

  console.log('\n4. a part moved alone, then Route again');
  await typeCmd('ERASE', 'ALL', '');
  await place('V', 0, 0); await place('R', 120, 80); await place('R', 280, 0, 1); await place('GND', 0, -160);
  await zoom(-120, -240, 420, 260);
  await route([0, 40], [80, 80]);
  await route([160, 80], [280, 40]);
  await route([0, -40], [280, -40], [0, -160]);
  s = await state();
  const before = s.nets, r1 = s.parts.R1.id;
  const op = () => page.evaluate(() => { const r = window.ccCircuit.panels.run('op'); return { ok: r.ok, v: r.ok ? r.nets.map((n) => n.v).sort((a, b) => a - b) : r.problems }; });
  const v0 = await op();
  ok(before.split(' ').length === 3 && v0.ok, 'a source, two resistors and ground are wired by Route and simulate', { before, v0 });
  await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), r1);
  await typeCmd('MOVE', '0,0', '60,100');
  s = await state();
  ok(s.parts.R1.x === 180 && s.parts.R1.y === 180 && s.nets !== before, 'R1 moved alone: its wires stay behind', s);
  await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), r1);
  await button('reroute');
  await page.waitForTimeout(400);
  s = await state();
  const v1 = await op();
  ok(s.nets === before && s.wires.every(square), 'Route again reaches its pins: the net list is as before the move', s);
  ok(JSON.stringify(v1) === JSON.stringify(v0), 'the simulation gives the same results as before', [v0, v1]);
  const inserts = await page.evaluate(() => [...window.cadcraft.doc.space.values()].filter((e) => e.type === 'insert' && e.block !== 'CR_JUNCTION').length);
  ok(inserts === 4, 'no part was added or taken away', inserts);
  await page.mouse.move(5, 5); await page.waitForTimeout(500);
  await shot('route-4');
  await typeCmd('U');
  s = await state();
  ok(s.nets !== before && s.parts.R1.x === 180, 'one Undo takes the whole second run back and keeps the move', s);

  console.log('\n5. a walled-in pin');
  await typeCmd('ERASE', 'ALL', '');
  await place('R', 0, 0); await place('R', 400, 0); await place('R', 0, 300); await place('R', 400, 300);
  await place('R', 120, 0); await place('R', 40, 40); await place('R', 40, -40); await place('R', 40, 0, 1);
  await zoom(-120, -140, 520, 400);
  const n0 = (await state()).wires.length;
  await button('route');
  for (const p of [[40, 0], [360, 0], [40, 300], [360, 300]]) await clickWorld(...p);
  await enter();
  s = await state();
  const plan = await page.evaluate(() => window.ccCircuitDrawing.route.last());
  ok(n0 === 0 && plan.failed.length === 1 && /R1\.b/.test(plan.failed[0].from + ' ' + plan.failed[0].to) && s.wires.length === plan.add.length && s.wires.length >= 1, 'the walled pin is named and the rest is routed', { failed: plan.failed, wires: s.wires.length });
  ok(/found no way \(R1\.b to /.test(await log()), 'the command line says found no way and names the pin', (await log()).slice(-400));

  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', false));
  ok(problems.length === 0, 'no console error on the page', problems.slice(0, 4));
} catch (err) {
  fail++; console.log('  FAIL the run stopped: ' + (err && err.stack || err)); if (problems.length) console.log(problems.slice(0, 5));
} finally {
  await browser.close();
  try { admin('down'); } catch { /* ignore */ }
}
console.log(`\n${pass} passed, ${fail} failed (${((Date.now() - T0) / 1000).toFixed(1)} s)`);
process.exit(fail ? 1 : 0);
