#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-drawing.mjs — the circuit on the MAIN drawing, in the real page (0.12 CL.8): /lab/cadcraft in headless Chromium, the add-on switched on
 * (the same session and index route as browser-place.mjs). CRTODRAWING puts the add-on's sheet on the drawing; CRRUN reads the circuit back from
 * the drawing and prints node voltages that must equal the add-on's own run of the same sheet; the drawing's own MOVE and UNDO; CRPART and CRWIRE
 * by the command line; the drawing saved as DXF (R12 and 2000) with the drawing's own writer and opened again by its reader, in the page.
 *   flock /var/lock/cadcraft-browser.lock node public_html/assets/apps/cadcraft/0.15.1/addons/circuit/test/browser-drawing.mjs [--shots dir] [--base https://getcadcraft.com]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T0 = Date.now();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../../..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BASE = opt('--base', 'https://getcadcraft.com');
const SHOTS = opt('--shots', path.join(ROOT, 'tmp/shots/circuit-drawing'));
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const admin = (cmd) => JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', 'tools/addons-test/admin.php', cmd], { cwd: ROOT }).toString());

const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block', acceptDownloads: true });
const SESSION = admin('session'), [cname, cvalue] = SESSION.cookie.split('=');
await ctx.addCookies([{ name: cname, value: cvalue, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
await ctx.addInitScript(() => { try { localStorage.setItem('cc-autofocus', 'off'); } catch { /* no storage */ } });
const errors = [];
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error' && !(/ 429 /.test(m.text()) && /\/api\//.test(m.location().url || ''))) errors.push('console: ' + m.text() + ' ' + (m.location().url || '')); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.route(/\/dev\/addons\/index\.json(\?.*)?$/, async (route) => {
  const r = await route.fetch(); const j = await r.json();
  if (!j.addons.includes('circuit')) j.addons.push('circuit');
  await route.fulfill({ response: r, json: j });
});
const CORE = '/assets/apps/cadcraft/0.15.1/addons/circuit/core/';
const typeCmd = async (s, wait = 200) => { await page.evaluate(() => document.querySelectorAll('.nh-offer').forEach((n) => n.remove())); await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(wait); };
const idle = () => page.waitForFunction(() => !window.cadcraft.engine.busy, null, { timeout: 15000 });
const history = () => page.$$eval('.cc-history li', (ls) => ls.map((l) => l.textContent));
const counts = () => page.evaluate(() => { const o = { insert: 0, wire: 0, other: 0 }; for (const e of window.cadcraft.doc.space.values()) { if (e.type === 'insert') o.insert++; else if (e.type === 'line' || e.type === 'poly') o.wire++; else o.other++; } return o; });
/** the circuit read from the drawing, solved: { nets: {name: v}, tags: {tag.pin: v}, parts, wires } */
const readBack = () => page.evaluate(async (core) => {
  const FD = await import(core + 'fromdrawing.js'), SIM = await import(core + 'sim.js'), N = await import(core + 'netlist.js');
  const d = window.cadcraft.doc, r = FD.readSheet({ map: d.space, blocks: d.blocks });
  const op = SIM.runOp(r.sheet), net = N.buildCircuit(r.sheet), pins = {};
  if (op.ok) for (const s of r.sheet.symbols) for (const p of s.pins) { const node = net.nodeOf.get(s.id + '.' + p.id); pins[(s.tag || s.type) + '.' + p.id] = node === '0' ? 0 : op.v[node]; }
  return { ok: op.ok, problems: op.ok ? [] : op.problems.map((q) => q.key), read: r.problems.map((q) => q.key), nets: Object.fromEntries((op.nets || []).map((n) => [n.name, n.v])), pins, parts: r.sheet.symbols.length, symbols: r.sheet.symbols.map((s) => s.tag + ':' + s.type + ':' + s.attrs.rot) };
}, CORE);

try {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('cc-addon:cadcraft:circuit:')) localStorage.removeItem(k); });
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft?.host && !!window.ccAddons);
  await page.waitForFunction(() => window.ccAddons.list().some((a) => a.id === 'circuit' && a.state !== 'loading'), null, { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', true));
  await page.waitForTimeout(900);
  const me = await page.evaluate(() => window.ccAddons.list().find((a) => a.id === 'circuit'));
  ok(me?.state === 'active', 'the add-on is switched on', JSON.stringify(me && [me.state, me.reason, me.detail]));
  ok(await page.evaluate(() => ['CRPART', 'CRWIRE', 'CRTODRAWING', 'CRRUN'].every((n) => window.cadcraft.commands.has(n))), 'CRPART, CRWIRE, CRTODRAWING and CRRUN are commands');
  await page.evaluate(() => { for (const b of document.querySelectorAll('.nh-offer button, .tour-toast button')) if (/^(No thanks|Close|Dismiss)$/i.test(b.textContent.trim()) || b.getAttribute('aria-label') === 'Close tour') b.click(); });

  // ---- the add-on's own sheet: the example, with the pulse source's first level typed 2 V so the operating point is not all zero
  await page.evaluate(() => { const s = window.ccCircuit.example(); s.symbols.find((q) => q.type === 'VPULSE').attrs.v1 = '2'; window.ccCircuit.fresh(s); });
  const own = await page.evaluate(() => { const r = window.ccCircuit.run('op'); return { ok: r.ok, nets: Object.fromEntries(r.nets.map((n) => [n.name, n.v])), parts: window.ccCircuit.sheet().symbols.length, wires: window.ccCircuit.sheet().wires.length }; });
  ok(own.ok && Math.abs(own.nets.out - 2) < 1e-6 && own.parts === 6 && own.wires === 6, 'the add-on\'s own run of the sheet: out = 2 V (a source at 2 V, the capacitor open)', JSON.stringify(own));

  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });   // the add-on's larger window must not sit over the command line

  // ---- CRTODRAWING
  const c0 = await counts();
  await typeCmd('CRTODRAWING'); await typeCmd('0,0'); await idle();
  const c1 = await counts();
  ok(c1.insert - c0.insert === 7 && c1.wire - c0.wire === 6 && c1.other === c0.other, 'CRTODRAWING: the drawing gains 7 blocks (6 parts and a net name) and 6 wires', JSON.stringify([c0, c1]));
  ok((await history()).some((l) => /Put 6 parts, 6 wires and 1 net names on the drawing/.test(l)), 'and it says so');
  const layers = await page.evaluate(() => [...new Set([...window.cadcraft.doc.space.values()].map((e) => e.layer))].sort());
  ok(layers.length === 3 && layers.every((l) => /^CR-/.test(l)), 'everything is on CR- layers', layers.join(' '));
  await page.evaluate(() => window.cadcraft.host.zoomExtents());
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, '01-example-on-drawing.png') });

  // ---- CRRUN equals the add-on's own run
  await typeCmd('CRRUN'); await idle();
  const h1 = await history();
  const printed = {};
  for (const l of h1) { const m = /^(\S+) = (\S+) V$/.exec(l.trim()); if (m) printed[m[1]] = parseFloat(m[2]); }
  const names = Object.keys(own.nets).sort();
  ok(names.every((n) => n in printed) && Object.keys(printed).length === names.length, 'CRRUN prints one voltage for every net the add-on\'s run has', JSON.stringify([printed, own.nets]));
  let worst = 0;
  const pv = Object.values(printed).sort((a, b) => a - b), ov = Object.values(own.nets).sort((a, b) => a - b);
  for (let i = 0; i < pv.length; i++) worst = Math.max(worst, Math.abs(pv[i] - ov[i]));
  ok(worst < 1e-9 && Math.abs(printed.out - own.nets.out) < 1e-9, 'the printed voltages equal the add-on\'s own run (largest difference ' + worst.toExponential(2) + ' V; out = ' + printed.out + ')');
  console.log('  printed: ' + JSON.stringify(printed) + '  own run: ' + JSON.stringify(own.nets));

  // ---- the drawing's own MOVE and UNDO
  const r1 = await page.evaluate(() => { const e = [...window.cadcraft.doc.space.values()].find((q) => q.type === 'insert' && q.attrs?.TAG === 'R1'); return { id: e.id, x: e.x, y: e.y }; });
  const base = await readBack();
  await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), r1.id);
  await typeCmd('MOVE'); await typeCmd('0,0'); await typeCmd('0,100'); await idle();
  const moved = await page.evaluate((id) => { const e = window.cadcraft.doc.get(id); return { x: e.x, y: e.y }; }, r1.id);
  ok(moved.x === r1.x && Math.abs(moved.y - (r1.y + 100)) < 1e-9, 'the drawing\'s MOVE moved the resistor 100 up', JSON.stringify([r1, moved]));
  const afterMove = await readBack();
  ok(afterMove.ok && JSON.stringify(afterMove.nets) !== JSON.stringify(base.nets), 'read back after the move: the resistor is off its wires, the circuit is read as drawn', JSON.stringify(afterMove.nets));
  await typeCmd('UNDO'); await idle();
  const undone = await readBack();
  ok(JSON.stringify(undone.nets) === JSON.stringify(base.nets) && JSON.stringify(undone.pins) === JSON.stringify(base.pins), 'UNDO: the circuit reads exactly as before the move', JSON.stringify(undone.nets));
  ok(Math.abs(undone.nets.out - 2) < 1e-6, 'and out is 2 V again');

  // ---- CRPART and CRWIRE
  const before = await counts();
  await typeCmd('CRPART'); await typeCmd('R'); await typeCmd('600,-400'); await idle();
  const after = await counts();
  const placed = await page.evaluate(() => [...window.cadcraft.doc.space.values()].filter((e) => e.type === 'insert' && e.block === 'CR_R').map((e) => ({ tag: e.attrs.TAG, x: e.x, y: e.y, value: e.attrs.VALUE })));
  ok(after.insert - before.insert === 1 && placed.some((p) => p.tag === 'R2' && p.x === 600 && p.y === -400 && p.value === '1k'), 'CRPART R places exactly ONE resistor, tagged R2, value 1k, on the grid', JSON.stringify([before, after, placed]));
  ok(!(await page.evaluate(() => window.cadcraft.engine.waiting)), 'and the command has ended (it does not ask for more)');
  const g = await page.evaluate(() => { const e = [...window.cadcraft.doc.space.values()].find((q) => q.type === 'insert' && q.block === 'CR_GND'); return { x: e.x, y: e.y }; });
  const rb = await page.evaluate(() => { const e = [...window.cadcraft.doc.space.values()].find((q) => q.type === 'insert' && q.attrs?.TAG === 'R1'); return { x: e.x + 40, y: e.y }; });   // R1.b: the out net
  await typeCmd("CRWIRE"); await typeCmd("560,-400"); await typeCmd(`#${g.x},${g.y}`); await idle();      // R2.a to the ground symbol (the wire ends on its pin)
  await typeCmd('CRWIRE'); await typeCmd('640,-400'); await typeCmd(`#640,${rb.y}`); await typeCmd(`#${rb.x},${rb.y}`); await idle();     // R2.b up to the out net's height, then along to R1.b (three points: the wire ends on the pin)
  const c2 = await counts();
  ok(c2.wire - after.wire === 2, 'CRWIRE drew two wires', JSON.stringify([after, c2]));
  const wired = await readBack();
  ok(wired.ok && wired.read.length === 0 && wired.parts === 7 && Math.abs(wired.nets.out - 1) < 1e-6, 'the new resistor, wired from out to ground, makes a divider: out = 1 V (2 V x 1k / 2k)', JSON.stringify(wired));
  ok(wired.pins['R2.a'] === 0 && Math.abs(wired.pins['R2.b'] - 1) < 1e-6, 'its pins read 0 V and 1 V');
  await page.evaluate(() => window.cadcraft.host.zoomExtents());
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, '02-after-crpart-crwire.png') });
  await typeCmd('CRRUN'); await idle();
  const h2 = await history();
  ok(h2.some((l) => /^out = 1(\.0+)? V$/.test(l.trim()) || /^out = 0\.9999\d* V$/.test(l.trim())), 'CRRUN now prints out = 1 V', h2.slice(-6).join(' | '));

  // ---- the keeper in the real page: a wire ending on another wire's middle gets its junction dot in the same undo step
  const k0 = await counts();
  await typeCmd('CRWIRE'); await typeCmd('1000,0'); await typeCmd('#1160,0'); await typeCmd(''); await idle();
  await typeCmd('CRWIRE'); await typeCmd('1080,0'); await typeCmd('#1080,-80'); await typeCmd(''); await idle();
  const k1 = await counts();
  const dots = await page.evaluate(() => [...window.cadcraft.doc.space.values()].filter((e) => e.type === 'insert' && e.block === 'CR_JUNCTION' && e.attrs.AUTO === '1').map((e) => [e.x, e.y]));
  ok(k1.wire - k0.wire === 2 && JSON.stringify(dots) === '[[1080,0]]', 'two wires making a T: one junction dot at the T, put there by the add-on', JSON.stringify([k0, k1, dots]));
  await typeCmd('UNDO'); await idle();
  const k2 = await counts();
  ok(k2.wire - k0.wire === 1 && k2.insert === k0.insert, 'one UNDO takes the second wire and its dot away together', JSON.stringify([k0, k2]));
  await typeCmd('UNDO'); await idle();
  ok(JSON.stringify(await counts()) === JSON.stringify(k0), 'and the first wire');

  // ---- the drawing in a file: DXF R12 and 2000 with the drawing's own writer and reader, opened again in the page
  const files = await page.evaluate(async (core) => {
    const { Doc } = await import('/assets/apps/cadcraft/0.15.1/doc.js'), { writeDxf, readDxf } = await import('/assets/apps/cadcraft/0.15.1/dxf.js'), { writeDxf2000 } = await import('/assets/apps/cadcraft/0.15.1/dxf2000.js');
    const FD = await import(core + 'fromdrawing.js'), SIM = await import(core + 'sim.js');
    const src = window.cadcraft.doc, out = [];
    for (const [name, w] of [['DXF R12', writeDxf], ['DXF 2000', writeDxf2000]]) {
      const text = w(src), back = new Doc();
      back.load(readDxf(text.text ?? text));
      const r = FD.readSheet({ map: back.space, blocks: back.blocks }), op = SIM.runOp(r.sheet);
      let ins = 0, wire = 0; for (const e of back.space.values()) { if (e.type === 'insert') ins++; else if (e.type === 'line' || e.type === 'poly') wire++; }
      out.push({ name, ok: op.ok, ins, wire, parts: r.sheet.symbols.length, out: op.nets.find((n) => n.name === 'out')?.v, bytes: (text.text ?? text).length });
    }
    return out;
  }, CORE);
  const now = await counts();
  for (const f of files) ok(f.ok && f.ins === now.insert && f.wire === now.wire && f.parts === 7 && Math.abs(f.out - 1) < 1e-6, f.name + ': saved and opened again, the circuit still reads: ' + f.ins + ' blocks, ' + f.wire + ' wires, out = ' + f.out, JSON.stringify(f));

  // ---- switching the add-on off leaves the circuit on the drawing as plain content
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', false));
  await page.waitForTimeout(500);
  const off = await counts();
  ok(off.insert === now.insert && off.wire === now.wire && !(await page.evaluate(() => window.cadcraft.commands.has('CRPART'))), 'with the add-on off the blocks and wires stay on the drawing and the commands are gone', JSON.stringify(off));
  ok(errors.length === 0, 'no console errors', errors.slice(0, 3).join(' | '));
} catch (e) {
  fail++; console.log('  FAIL crashed — ' + (e.stack || e).toString().slice(0, 800));
  await page.screenshot({ path: path.join(SHOTS, 'crash.png') }).catch(() => {});
  console.log('  history: ' + (await history().catch(() => [])).slice(-8).join(' | '));
} finally {
  await browser.close();
  try { admin('down'); } catch { /* the account stays disabled-able */ }
}
console.log(`\n${pass} passed, ${fail} failed, ${((Date.now() - T0) / 1000).toFixed(1)} s`);
process.exit(fail ? 1 : 0);
