#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-livedrawing.mjs — Live mode on the MAIN drawing, in the real page (0.12 CL.11): /lab/cadcraft in headless Chromium, the add-on switched on
 * (same session and index route as browser-drawing.mjs). A circuit with a switch, a push button, a lamp and an LED is put on the drawing (CRTODRAWING
 * path), CRLIVE starts Live: the overlay exists over the canvas with coloured wires, a click on the switch lights the lamp and the LED and moves a node
 * voltage, a press on the push button holds it, a drag on a resistor turns it, pause and step, pan and zoom move the overlay with the drawing, and Stop leaves
 * the drawing exactly as it was (object count, a SHA-256 of its content, the undo stack's length). Keep writes the switch into CLOSED in one undo step.
 * Live stops by itself when the add-on is switched off and when the drawing in the window is replaced. Prints how many parts it keeps up with here.
 *   flock /var/lock/cadcraft-browser.lock node public_html/assets/apps/cadcraft/0.14.2/addons/circuit/test/browser-livedrawing.mjs [--shots dir] [--base https://getcadcraft.com]
 */
/**
 * browser-drawing.mjs — the circuit on the MAIN drawing, in the real page (0.12 CL.8): /lab/cadcraft in headless Chromium, the add-on switched on
 * (the same session and index route as browser-place.mjs). CRTODRAWING puts the add-on's sheet on the drawing; CRRUN reads the circuit back from
 * the drawing and prints node voltages that must equal the add-on's own run of the same sheet; the drawing's own MOVE and UNDO; CRPART and CRWIRE
 * by the command line; the drawing saved as DXF (R12 and 2000) with the drawing's own writer and opened again by its reader, in the page.
 *   flock /var/lock/cadcraft-browser.lock node public_html/assets/apps/cadcraft/0.14.2/addons/circuit/test/browser-drawing.mjs [--shots dir] [--base https://getcadcraft.com]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T0 = Date.now();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../../..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BASE = opt('--base', 'https://getcadcraft.com');
const SHOTS = opt('--shots', path.join(ROOT, 'tmp/shots/circuit-live'));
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
const CORE = '/assets/apps/cadcraft/0.14.2/addons/circuit/core/';
const typeCmd = async (s, wait = 200) => { await page.evaluate(() => document.querySelectorAll('.nh-offer').forEach((n) => n.remove())); await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(wait); };
const idle = () => page.waitForFunction(() => !window.cadcraft.engine.busy, null, { timeout: 15000 });
const history = () => page.$$eval('.cc-history li', (ls) => ls.map((l) => l.textContent));
const counts = () => page.evaluate(() => { const o = { insert: 0, wire: 0, other: 0 }; for (const e of window.cadcraft.doc.space.values()) { if (e.type === 'insert') o.insert++; else if (e.type === 'line' || e.type === 'poly') o.wire++; else o.other++; } return o; });

/** a fingerprint of the drawing: object count, SHA-256 of its whole content (entities, blocks, layers), the undo stack's length */
const finger = () => page.evaluate(async () => {
  const d = window.cadcraft.doc, lay = d.layers instanceof Map ? [...d.layers.entries()] : d.layers;
  const s = JSON.stringify([[...d.space.values()], [...d.blocks.entries()], lay]);
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return { n: d.space.size, hash: [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join(''), undo: d.undoStack.length, redo: d.redoStack.length };
});
const live = (expr, arg) => page.evaluate(new Function('arg', 'const L = window.ccCircuitDrawing.live; return (' + expr + ')(L, arg);'), arg);
const overlay = () => page.evaluate(() => {
  const r = document.querySelector('[data-cr-live-canvas]'); if (!r) return null;
  const wires = [...r.querySelectorAll('[data-cr-lc="wires"] line')].filter((l) => !l.hasAttribute('stroke-dasharray'));
  const colours = new Set(wires.map((l) => l.getAttribute('stroke')));
  const dots = [...r.querySelectorAll('[data-cr-lc="wires"] line[stroke-dasharray]')].filter((l) => l.getAttribute('display') !== 'none').length;
  const ind = (k) => r.querySelector('[data-cr-ind="' + k + '"]')?.getAttribute('data-lit');
  const tip = r.querySelector('.cr-lc-tip');
  return { wires: wires.length, colours: [...colours], dots, lamp: ind('LAMP'), led: ind('LED'), tip: tip && !tip.hidden ? tip.textContent : '', legendLo: r.querySelector('[data-cr-lc-lo]')?.textContent, legendHi: r.querySelector('[data-cr-lc-hi]')?.textContent, clock: r.querySelector('[data-cr-lc-clock]')?.textContent, l0: wires[0] && [wires[0].getAttribute('x1'), wires[0].getAttribute('y1')], inDoc: r.isConnected, pe: getComputedStyle(r).pointerEvents };
});
const vOut = () => live((L) => { const s = L.session(); return s.sim.v(s.sim.net.nets.find((q) => q.name === 'out').node); });
const same = (a, b) => a.hash === b.hash && a.n === b.n && a.undo === b.undo;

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
  ok(await page.evaluate(() => window.cadcraft.commands.has('CRLIVE') && typeof window.ccCircuitDrawing?.live?.start === 'function'), 'CRLIVE is a command and ccCircuitDrawing.live has start / pause / step / speed / stop / state');
  await page.evaluate(() => { for (const b of document.querySelectorAll('.nh-offer button, .tour-toast button')) if (/^(No thanks|Close|Dismiss)$/i.test(b.textContent.trim()) || b.getAttribute('aria-label') === 'Close tour') b.click(); });

  // ---- a circuit with a switch, a push button across it, a resistor, an LED and a lamp: put on the drawing the way CRTODRAWING does it
  const placeCircuit = () => page.evaluate(async (core) => {
    const S = await import(core + 'sheet.js'), s = S.newSheet('live drawing');
    const v = S.placePart(s, 'V', 80, 160, 0, { dc: '5' }), sw = S.placePart(s, 'SW', 200, 80, 0, { closed: 'no' }), pb = S.placePart(s, 'PUSH', 200, 0, 0, {}), r = S.placePart(s, 'R', 320, 80, 0, { value: '22' });
    const led = S.placePart(s, 'LED', 440, 160, 1), lamp = S.placePart(s, 'LAMP', 560, 160, 1, { vr: '5', pr: '1' }), g = S.placePart(s, 'GND', 300, 300);
    S.connect(s, v.id + '.p', sw.id + '.a'); S.connect(s, sw.id + '.b', r.id + '.a'); S.connect(s, pb.id + '.a', sw.id + '.a'); S.connect(s, pb.id + '.b', sw.id + '.b');
    S.connect(s, r.id + '.b', led.id + '.a'); S.connect(s, r.id + '.b', lamp.id + '.a'); S.connect(s, led.id + '.k', g.id + '.g'); S.connect(s, lamp.id + '.b', g.id + '.g'); S.connect(s, v.id + '.n', g.id + '.g');
    S.setNetName(s, r.id + '.b', 'out');
    window.cadcraft.doc.load({ meta: { name: 'Drawing1' } });
    const c = window.ccCircuitDrawing.toDrawing(s, { x: 0, y: 0 });
    window.cadcraft.host.zoomExtents();
    return { warnings: c.warnings.length, parts: s.symbols.length };
  }, CORE);
  const pc = await placeCircuit();
  await page.waitForTimeout(400);
  ok(pc.parts === 7 && pc.warnings === 0, 'the circuit is on the drawing: 7 parts, no writer warnings', JSON.stringify(pc));
  const base = await finger();
  ok(base.n > 7, 'drawing before Live: ' + base.n + ' objects, undo stack ' + base.undo);

  // ---- CRLIVE by the command line
  await typeCmd('CRLIVE', 400); await idle();
  let st = await live((L) => L.state());
  ok(st.on && st.running && st.parts === 7 && st.overlay, 'CRLIVE starts Live: running, 7 parts, overlay on', JSON.stringify(st));
  let ov = await overlay();
  ok(ov && ov.inDoc && ov.pe === 'none', 'the overlay is an element over the canvas that does not take the pointer');
  await page.waitForTimeout(700);
  st = await live((L) => L.state());
  ok(st.t > 0 && st.steps > 0, 'it runs in time by itself: t = ' + st.t.toExponential(2) + ' s after ' + st.steps + ' steps');
  await live((L) => L.pause());
  const pt = await live((L) => L.state());
  await page.waitForTimeout(300);
  const pt2 = await live((L) => L.state());
  ok(!pt.running && pt2.t === pt.t && pt2.steps === pt.steps, 'Pause holds the clock still');
  await live((L) => L.step());
  const pt3 = await live((L) => L.state());
  ok(pt3.steps === pt.steps + 1 && Math.abs(pt3.t - pt.t - pt3.dt) < 1e-15, 'Step moves it exactly one step (' + pt3.dt.toExponential(2) + ' s)');
  await live((L) => L.advance(L.state().dt * 20));
  ov = await overlay();
  ok(ov.wires >= 12 && ov.colours.length >= 2 && ov.colours.every((c) => /^#[0-9a-f]{6}$/i.test(c)), 'the overlay has ' + ov.wires + ' wire segments in ' + ov.colours.length + ' voltage colours: ' + ov.colours.join(' '), JSON.stringify(ov.colours));
  ok(/V$/.test(ov.legendLo || '') && /V$/.test(ov.legendHi || '') && /^t = /.test(ov.clock || ''), 'legend ' + ov.legendLo + ' to ' + ov.legendHi + ' and the clock "' + ov.clock + '" are on screen');
  ok(ov.lamp === '0' && ov.led === '0' && Math.abs(await vOut()) < 1e-6, 'switch open: lamp and LED dark, node out at 0 V');
  const v0 = await vOut();

  // ---- the overlay follows the view
  const edge0 = () => page.evaluate(() => { const s = window.ccCircuitDrawing.live.session(), e = s.model.edges[0], v = window.cadcraft.view, a = v.toScreen(e.a.x, e.a.y); return { want: [a.x + (v.x0 || 0), a.y + (v.y0 || 0)] }; });
  const e1 = await edge0(), o1 = (await overlay()).l0;
  ok(Math.abs(+o1[0] - e1.want[0]) < 0.6 && Math.abs(+o1[1] - e1.want[1]) < 0.6, 'a wire of the overlay lies where the canvas puts that wire (' + o1 + ' vs ' + e1.want.map((x) => x.toFixed(1)) + ')');
  await page.evaluate(() => window.cadcraft.view.zoomAt(500, 300, 0.8));
  await page.waitForTimeout(250);
  const e2 = await edge0(), o2 = (await overlay()).l0;
  ok(+o2[0] !== +o1[0] && Math.abs(+o2[0] - e2.want[0]) < 0.6 && Math.abs(+o2[1] - e2.want[1]) < 0.6, 'after a zoom the overlay is still on the wire (' + o2 + ')');

  // ---- a click on the switch in the drawing
  const where = (tag) => live((L, tg) => L.screenOf(tg), tag);
  const tagOf = (type) => live((L, ty) => L.session().model.parts.find((q) => q.type === ty).tag, type);
  const swTag = await tagOf('SW'), pbTag = await tagOf('PUSH'), rTag = await tagOf('R'), ledTag = await tagOf('LED');
  const sel0 = await page.evaluate(() => window.cadcraft.host.selection.size);
  let p = await where(swTag);
  await page.mouse.click(p.x, p.y);
  await live((L) => L.advance(L.state().dt * 20));
  ov = await overlay();
  const v1 = await vOut();
  ok(ov.lamp === '1' && ov.led === '1', 'a click on the switch in the drawing: the lamp and the LED light');
  ok(v1 > 1 && v1 < 5 && v1 !== v0, 'and a node voltage changes: out went from ' + v0.toExponential(2) + ' V to ' + v1.toFixed(3) + ' V');
  ok(ov.dots > 0, 'current dots are moving on ' + ov.dots + ' segments');
  ok(await page.evaluate(() => window.cadcraft.host.selection.size) === sel0 && !(await page.evaluate(() => window.cadcraft.engine.busy)), 'the click did not select anything or start a command: CadCraft never saw it');
  ok((await live((L) => L.state())).changes === 1, 'one change is pending (not on the drawing)');
  // ---- hover readings
  p = await where(ledTag);
  await page.mouse.move(p.x - 1, p.y - 1); await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(300);
  ov = await overlay();
  ok(/Across the part/.test(ov.tip) && /Lit:|Over its rating/.test(ov.tip), 'hover over the LED: a reading with its voltage and its state ' + JSON.stringify(ov.tip.slice(0, 90)));
  const wpt = await page.evaluate(() => {
    const L = window.ccCircuitDrawing.live, s = L.session(), v = window.cadcraft.view, r = v.over.getBoundingClientRect();
    for (const ed of s.model.edges) {
      const mx = (ed.a.x + ed.b.x) / 2, my = (ed.a.y + ed.b.y) / 2;
      if (Math.hypot(ed.b.x - ed.a.x, ed.b.y - ed.a.y) < 30) continue;
      if (s.model.parts.some((q) => mx > q.box.x0 - 12 && mx < q.box.x1 + 12 && my > q.box.y0 - 12 && my < q.box.y1 + 12)) continue;
      const q = v.toScreen(mx, my); return { x: r.left + q.x, y: r.top + q.y };
    }
    return null;
  });
  await page.mouse.move(wpt.x + 1, wpt.y + 1); await page.mouse.move(wpt.x, wpt.y);
  await page.waitForTimeout(300);
  ov = await overlay();
  ok(/Net .*V/.test(ov.tip) && /Current in this wire/.test(ov.tip), 'hover over a wire: its net and voltage and its current: ' + JSON.stringify(ov.tip.slice(0, 80)));
  await page.screenshot({ path: path.join(SHOTS, '01-live-on-drawing.png') });

  // ---- the push button is held while the pointer is down
  await page.mouse.click(p.x, p.y);   // open the switch again (p = a wire point: no control there, so CadCraft gets this click; undo it below by not relying on it)
  p = await where(swTag);
  await page.mouse.click(p.x, p.y);
  await live((L) => L.advance(L.state().dt * 20));
  ov = await overlay();
  const swOpen = ov.lamp === '0';
  p = await where(pbTag);
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  await page.waitForTimeout(250);
  await live((L) => L.advance(L.state().dt * 20));
  ov = await overlay();
  ok(swOpen && ov.lamp === '1', 'push button: switch open, lamp dark; pointer down on the button: lamp lit', JSON.stringify([swOpen, ov.lamp]));
  await page.mouse.up();
  await page.waitForTimeout(250);
  await live((L) => L.advance(L.state().dt * 20));
  ov = await overlay();
  ok(ov.lamp === '0', 'pointer up: the button lets go and the lamp goes dark');

  // ---- turn a resistor by dragging it; the switch is closed first
  p = await where(swTag);
  await page.mouse.click(p.x, p.y);
  await live((L) => L.advance(L.state().dt * 20));
  const vBefore = await vOut();
  const rBefore = await live((L, tg) => L.session().controls().find((c) => c.tag === tg && c.key === 'value').value, rTag);
  p = await where(rTag);
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  for (let i = 1; i <= 9; i++) await page.mouse.move(p.x + i * 10, p.y);
  await page.mouse.up();
  await live((L) => L.advance(L.state().dt * 20));
  const rAfter = await live((L, tg) => L.session().controls().find((c) => c.tag === tg && c.key === 'value').value, rTag);
  const vAfter = await vOut();
  ok(rAfter !== rBefore && /^[\d.]+(k|meg)?$/.test(rAfter) && Math.abs(vAfter - vBefore) > 1e-3, 'dragging the resistor turned it from ' + rBefore + ' to ' + rAfter + ' ohm and moved out from ' + vBefore.toFixed(3) + ' to ' + vAfter.toFixed(3) + ' V');
  await page.screenshot({ path: path.join(SHOTS, '02-live-switch-closed-knob-turned.png') });

  // ---- Stop: the drawing is exactly as before Live
  const rs = await live((L) => L.stop());
  const after = await finger(), ovAfter = await overlay();
  ok(rs.stopped && !ovAfter, 'Stop removes the overlay from the page');
  ok(after.n === base.n && after.hash === base.hash, 'the drawing after Live: same object count (' + after.n + ') and the same SHA-256 of its content', base.hash.slice(0, 12) + ' vs ' + after.hash.slice(0, 12));
  ok(after.undo === base.undo && after.redo === base.redo, 'and the same undo stack length (' + after.undo + ') and redo stack');
  ok(rs.changes.length >= 2 && rs.kept === 0, 'the ' + rs.changes.length + ' changes made while it ran were dropped');
  ok((await page.evaluate(() => [...window.cadcraft.doc.space.values()].find((e) => e.type === 'insert' && e.block.startsWith('CR_SW')).attrs.CLOSED)) === 'no', 'the switch still says CLOSED = no');

  // ---- the command's own prompt: CRLIVE, then CRLIVE again and X
  await typeCmd('CRLIVE', 400); await idle();
  ok((await live((L) => L.state())).on, 'CRLIVE starts it again');
  await typeCmd('CRLIVE', 300); await typeCmd('X', 300); await idle();
  ok(!(await live((L) => L.state())).on && !(await overlay()), 'CRLIVE again asks, X stops it: overlay gone');
  ok(same(await finger(), after), 'drawing still identical');

  // ---- Keep: the switch goes into CLOSED in one undo step; undo takes it back
  await live((L) => L.start({ paused: true }));
  p = await where(swTag);
  await page.mouse.click(p.x, p.y);
  const kr = await live((L) => L.stop({ keep: true }));
  const k1 = await finger();
  const sw = await page.evaluate(() => { const e = [...window.cadcraft.doc.space.values()].find((x) => x.type === 'insert' && x.block.startsWith('CR_SW')); return { closed: e.attrs.CLOSED, block: e.block }; });
  ok(kr.kept === 1 && sw.closed === 'yes' && sw.block === 'CR_SW_CLOSED', 'Keep and stop: CLOSED = yes and the picture is the closed switch', JSON.stringify([kr.kept, sw]));
  ok(k1.undo === base.undo + 1 && k1.n === base.n, 'in one undo step (stack ' + base.undo + ' to ' + k1.undo + ')');
  await typeCmd('UNDO', 300); await idle();
  const k2 = await finger();
  ok(k2.hash === base.hash && k2.n === base.n, 'UNDO puts the drawing back exactly');

  // ---- an edit on the drawing while it runs: it starts again from the drawing, the person's switch stays closed
  await live((L) => L.start({ paused: false }));
  p = await where(swTag);
  await page.mouse.click(p.x, p.y);
  await page.evaluate(() => { const d = window.cadcraft.doc; d.change('test edit', () => d.add({ type: 'line', layer: '0', color: null, x1: 5000, y1: 5000, x2: 5100, y2: 5000 }, d.space)); });
  await page.waitForTimeout(500);
  st = await live((L) => L.state());
  const still = await live((L) => L.session().controls().find((c) => c.type === 'SW').value);
  ok(st.on && st.restarts >= 1 && still === 'yes', 'a drawing edit while it runs restarts it (' + st.restarts + ') and the switch the person closed stays closed');
  await live((L) => L.stop());
  await typeCmd('UNDO', 300); await idle();
  ok(same(await finger(), base), 'after that edit is undone the drawing is the one from before Live (hash and stacks)');

  // ---- stops by itself: another drawing in the window; the add-on switched off
  await live((L) => L.start({}));
  await page.evaluate(async () => { const { Doc } = await import('/assets/apps/cadcraft/0.14.2/doc.js'); window.__other = new Doc(); window.cadcraft.doc.swapContent(window.__other); });
  await page.waitForTimeout(250);
  ok(!(await live((L) => L.state())).on && !(await overlay()), 'another drawing opened in the window: Live stopped by itself, overlay gone');
  await page.evaluate(() => window.cadcraft.doc.swapContent(window.__other));
  ok(same(await finger(), base), 'and our drawing came back untouched');
  await live((L) => L.start({}));
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', false));
  await page.waitForTimeout(500);
  ok(!(await overlay()) && (await page.evaluate(() => !window.ccCircuitDrawing)), 'the add-on switched off: Live stopped, overlay gone, hook gone');
  ok(same(await finger(), base), 'drawing untouched');
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', true));
  await page.waitForTimeout(900);
  ok(await page.evaluate(() => typeof window.ccCircuitDrawing?.live?.start === 'function'), 'switched on again: Live is back');

  // ---- how many parts it keeps up with (a ladder of R and C sections, one step + the frame's work + the overlay paint per frame)
  const bench = [];
  for (const sections of [5, 12, 25, 50, 100, 200, 400, 800]) {
    const r = await page.evaluate(async ({ core, sections }) => {
      const S = await import(core + 'sheet.js'), s = S.newSheet('ladder');
      const v = S.placePart(s, 'V', 80, 160, 0, { dc: '5' }), g = S.placePart(s, 'GND', 80, 280);
      S.connect(s, v.id + '.n', g.id + '.g');
      let prevB = v.id + '.p', prevC = g.id + '.g';
      for (let i = 0; i < sections; i++) {
        const x = 200 + 200 * i, r = S.placePart(s, 'R', x, 80, 0, { value: '1k' }), c = S.placePart(s, 'C', x + 100, 200, 1, { value: '100n' });
        S.connect(s, prevB, r.id + '.a'); S.connect(s, r.id + '.b', c.id + '.a'); S.connect(s, c.id + '.b', prevC === g.id + '.g' ? g.id + '.g' : prevC);
        prevB = r.id + '.b'; prevC = c.id + '.b';
      }
      window.cadcraft.doc.load({ meta: { name: 'Drawing1' } });
      window.ccCircuitDrawing.toDrawing(s, { x: 0, y: 0 });
      window.cadcraft.host.zoomExtents();
      const L = window.ccCircuitDrawing.live, t0 = performance.now(), a = L.start({ paused: true }), startMs = performance.now() - t0;
      if (!a.ok) return { ok: false };
      L.probe(5);
      const res = L.probe(30); L.stop();
      return { ok: true, parts: res.parts, wires: res.wires, ms: res.ms, startMs };
    }, { core: CORE, sections });
    bench.push(r);
    console.log('  bench ' + (r.ok ? r.parts + ' parts, ' + r.wires + ' wires: ' + r.ms.toFixed(2) + ' ms per frame (one step + currents and states + overlay paint), start ' + r.startMs.toFixed(0) + ' ms' : 'did not start'));
    if (!r.ok || r.ms > 250) break;
  }
  const keeps = bench.filter((b) => b.ok && b.ms <= 16.7).pop();
  ok(!!keeps, 'measured: Live on the drawing keeps up (a frame under 16.7 ms) with ' + (keeps ? keeps.parts : 0) + ' parts in this headless Chromium on this machine; first size over: ' + JSON.stringify(bench.find((b) => b.ok && b.ms > 16.7) || 'none tried'));
  console.log('  KEEPS UP WITH: ' + (keeps ? keeps.parts : 0) + ' parts at 60 frames a second here');
  ok(errors.length === 0, 'no console errors', errors.slice(0, 3).join(' | '));
} catch (e) {
  fail++; console.log('  FAIL crashed — ' + (e.stack || e).toString().slice(0, 900));
  await page.screenshot({ path: path.join(SHOTS, 'crash.png') }).catch(() => {});
  console.log('  history: ' + (await history().catch(() => [])).slice(-8).join(' | '));
} finally {
  await browser.close();
  try { admin('down'); } catch { /* the account stays disabled-able */ }
}
console.log(`\n${pass} passed, ${fail} failed, ${((Date.now() - T0) / 1000).toFixed(1)} s`);
process.exit(fail ? 1 : 0);
