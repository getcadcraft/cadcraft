#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1217 in the lab with the real mouse and keys: Space or Enter on a hot grip steps Stretch, Move, Rotate, Scale, Mirror.
 *  flock -w 1500 /var/lock/cmp-browser.lock tools/gpu-remote/run.sh --session mw1217 --lab --timeout 600 -- tools/cadcraft-test/browser-grip-actions.mjs */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';
let pass = 0, fail = 0; const problems = [];
const ok = (c, m, x = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' - ' + x : '')); } };
const near = (a, b, t = 1e-6) => Math.abs(a - b) <= t;
fs.mkdirSync('tmp/shots/mw1217', { recursive: true });
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
await ctx.addCookies([...labCookie(), { name: 'cc_lang', value: 'en', domain: 'getcadcraft.com', path: '/', secure: true }]);
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.removeItem('cadcraft.settings'); } catch {} });
const page = await ctx.newPage();
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/429|Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });

const wait = (ms = 200) => page.waitForTimeout(ms);
const screen = (x, y) => page.evaluate(([x, y]) => { const r = document.querySelector('[data-over]').getBoundingClientRect(); const v = window.cadcraft.view; const s = v.toScreen(x, y); return { x: r.left + (v.x0 || 0) + s.x, y: r.top + (v.y0 || 0) + s.y }; }, [x, y]);
const moveTo = async (x, y) => { const p = await screen(x, y); await page.mouse.move(p.x, p.y, { steps: 4 }); await wait(150); };
const clickAt = async (x, y) => { await moveTo(x, y); await page.mouse.down(); await page.mouse.up(); await wait(250); };
const ent = (id) => page.evaluate((id) => window.cadcraft.doc.get(id), id);
const undoN = () => page.evaluate(() => window.cadcraft.doc.undoStack.length);
const undo = async () => { await page.evaluate(() => window.cadcraft.doc.undo()); await wait(200); };
const status = () => page.evaluate(() => document.querySelector('[data-status]')?.textContent || '');
const history = () => page.evaluate(() => document.querySelector('[data-history]')?.textContent || '');
const preview = () => page.evaluate(() => window.cadcraft.view.state.preview.map((e) => ({ ...e })));
const hot = () => page.evaluate(() => !!window.cadcraft.view.state.hotGrip);
const selected = () => page.evaluate(() => [...window.cadcraft.host.selection]);
const press = async (k, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(k); await wait(120); } };
const type = async (s) => { await page.keyboard.type(s); await wait(100); };
const shot = (n) => page.screenshot({ path: 'tmp/shots/mw1217/' + n + '.png' });

try {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.commands);
  await wait(800);
  console.log(await machine(page));
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  const ids = await page.evaluate(() => {
    const { doc } = window.cadcraft, o = {};
    doc.change('seed', () => {
      doc.addLayer?.({ name: 'LK', color: 1 });
      o.line = doc.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 100, y2: 0 }).id;
      o.circle = doc.add({ type: 'circle', layer: '0', cx: 40, cy: 30, r: 10 }).id;
      o.poly = doc.add({ type: 'poly', layer: '0', closed: false, pts: [{ x: 200, y: 0, b: 0 }, { x: 260, y: 0, b: 0 }, { x: 260, y: 40, b: 0 }] }).id;
      o.hatch = doc.add({ type: 'hatch', layer: '0', solid: true, pattern: 'SOLID', loops: [[0, 100, 20, 100, 20, 120, 0, 120]] }).id;
    });
    return o;
  });
  await page.evaluate(() => { const c = window.cadcraft; c.host.zoomWindow({ x: -150, y: -150 }, { x: 350, y: 180 }); });
  await wait(500);
  const select = async (...list) => { await page.evaluate((l) => window.cadcraft.host.setSelection(new Set(l)), list); await wait(300); };
  const orig = async () => [await ent(ids.line), await ent(ids.circle)];
  const [L0, C0] = await orig();
  const unchanged = async () => JSON.stringify(await orig()) === JSON.stringify([L0, C0]);
  const grab = async () => { await select(ids.line, ids.circle); await clickAt(100, 0); };
  // object snaps and tracking off, so the clicked points are exactly the typed places
  await page.evaluate(() => { for (const k of ['F3', 'F10']) document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); });
  const toggles = await page.evaluate(() => JSON.parse(localStorage.getItem('cadcraft.settings') || '{}'));
  console.log('settings', JSON.stringify({ osnap: toggles.osnap, polar: toggles.polar, otrack: toggles.otrack, gsnap: toggles.gsnap }));

  console.log('== 1: Move');
  await select(ids.line, ids.circle);
  const at = await screen(100, 0);
  await grab();
  ok(await hot(), 'a click on the end grip makes it hot');
  const s0 = await status();
  ok(/grip goes/.test(s0) && !/^Move/.test(s0), 'the status reads as before for a stretch', s0);
  await press('Space');
  ok((await status()) === 'Move: click where the grip goes, or type a distance', 'Space: Move', await status());
  await moveTo(100, 50);
  let pv = await preview();
  ok(pv.length === 2 && pv.some((e) => e.type === 'circle' && near(e.cy, 80, 1.5)), 'the preview shows both objects moving', JSON.stringify(pv));
  await shot('01-move-preview');
  let n = await undoN();
  await clickAt(100, 50);
  let L = await ent(ids.line), C = await ent(ids.circle);
  ok(near(L.x1, 0, 1.5) && near(L.y1, 50, 1.5) && near(L.x2, 100, 1.5) && near(C.cy, 80, 1.5) && near(C.cx, 40, 1.5), 'both moved by 0,50', JSON.stringify([L, C]));
  ok((await undoN()) === n + 1 && !(await hot()) && (await selected()).length === 2, 'one undo step, grip cold, selection kept');
  await undo();
  ok(await unchanged(), 'one Undo puts them back');

  await grab(); await press('Space'); await moveTo(100, 60); await type('20'); await press('Enter');
  L = await ent(ids.line);
  ok(near(L.y1, 20, 1) && near(L.x2, 100, 1), 'typed distance 20 along the pointer', JSON.stringify(L));
  await undo();

  console.log('== 2: Rotate');
  await grab(); await press('Space', 2);
  ok(/^Rotate:/.test(await status()), 'Space twice: Rotate', await status());
  await moveTo(100, 60);
  pv = await preview();
  ok(pv.length === 2 && pv.some((e) => e.type === 'line' && near(e.y1, -100, 3) && near(e.x1, 100, 3)), 'the preview turns the selection about the grip', JSON.stringify(pv));
  await shot('02-rotate-preview');
  n = await undoN();
  await type('90'); await press('Enter');
  L = await ent(ids.line); C = await ent(ids.circle);
  ok(near(L.x1, 100) && near(L.y1, -100) && near(L.x2, 100) && near(L.y2, 0) && near(C.cx, 70) && near(C.cy, -60), 'typed 90: turned about 100,0', JSON.stringify([L, C]));
  ok((await undoN()) === n + 1, 'one undo step'); await undo(); ok(await unchanged(), 'Undo');
  await grab(); await press('Space', 2); await clickAt(100, 60);
  L = await ent(ids.line);
  ok(near(L.x1, 100, 2) && near(L.y1, -100, 2), 'a click gives the angle from the grip', JSON.stringify(L));
  await undo();

  console.log('== 3: Scale');
  await grab(); await press('Space', 3);
  ok(/^Scale:/.test(await status()), 'Space three times: Scale', await status());
  await type('0'); await press('Enter');
  ok((await hot()) && /above 0/.test(await status()) && (await unchanged()), 'factor 0 refused, the grip stays hot', await status());
  await type('2'); await press('Space');
  L = await ent(ids.line); C = await ent(ids.circle);
  ok(near(L.x1, -100) && near(L.x2, 100) && near(C.r, 20) && near(C.cx, -20) && near(C.cy, 60), 'typed 2: twice the size about the grip', JSON.stringify([L, C]));
  await undo(); ok(await unchanged(), 'Undo');
  await grab(); await press('Space', 3); await clickAt(103, 0);
  C = await ent(ids.circle);
  ok(near(C.r, 30, 8), 'a click: the factor is the distance from the grip (about 3)', JSON.stringify(C));
  await undo();

  console.log('== 4: Mirror');
  await grab(); await press('Space', 4);
  ok(/^Mirror:/.test(await status()), 'Space four times: Mirror', await status());
  await moveTo(100, 50);
  ok((await preview()).length === 2, 'mirror preview');
  const count = await page.evaluate(() => window.cadcraft.doc.all().length);
  await clickAt(100, 50);
  L = await ent(ids.line); C = await ent(ids.circle);
  ok(near(L.x1, 200, 1.5) && near(L.x2, 100, 1.5) && near(C.cx, 160, 1.5) && near(C.cy, 30, 1.5), 'mirrored across the vertical line through the grip', JSON.stringify([L, C]));
  ok((await page.evaluate(() => window.cadcraft.doc.all().length)) === count, 'no copy is made');
  await undo(); ok(await unchanged(), 'Undo');

  console.log('== 5: round, Enter, Esc, Space repeats again');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await page.fill('[data-cmd-input]', ''); await page.click('[data-cmd-input]'); await type('LINE'); await press('Enter'); await wait(300); await press('Escape'); await wait(200);
  await grab(); await press('Space', 5);
  ok(/^Stretch:/.test(await status()), 'a fifth Space is Stretch again', await status());
  const names = [];
  for (let i = 0; i < 4; i++) { await press('Enter'); names.push((await status()).split(':')[0]); }
  ok(names.join() === 'Move,Rotate,Scale,Mirror', 'Enter steps like Space', names.join());
  await moveTo(130, 40); n = await undoN();
  await press('Escape');
  ok(!(await hot()) && (await unchanged()) && (await undoN()) === n && (await selected()).length === 2, 'Esc: nothing changed, grip cold, selection kept');
  await page.click('[data-cmd-input]'); await press('Space'); await wait(300);
  const prompt = await page.evaluate(() => window.cadcraft.engine?.promptText?.() || document.querySelector('[data-prompt]')?.textContent || '');
  ok(/first point|Specify/i.test(prompt), 'Space after Esc repeats the last command (LINE)', prompt);
  await press('Escape'); await press('Escape');
  // back on stretch the click moves only the one grip
  await grab(); await press('Space', 5); await clickAt(120, 20);
  L = await ent(ids.line); C = await ent(ids.circle);
  ok(near(L.x1, 0) && near(L.x2, 120, 1.5) && near(C.cx, 40), 'back on Stretch: only the grip moves', JSON.stringify([L, C]));
  await undo();

  console.log('== 6: polyline');
  await select(ids.poly);
  await clickAt(260, 40);
  await press('Control');
  const ctrl1 = await status();
  ok((await hot()) && ctrl1 && !/^Move/.test(ctrl1), 'Ctrl still steps the polyline grip', ctrl1);
  await press('Space');
  ok(/^Move:/.test(await status()), 'Space: Move on a polyline grip', await status());
  await press('Control');
  ok(/^Move:/.test(await status()), 'Ctrl does nothing away from Stretch', await status());
  await press('Space', 4);
  ok((await status()) === ctrl1, 'round again: the Ctrl action is still the chosen one', await status());
  await press('Escape');

  console.log('== 7: typed letter, locked layer, hatch grip, feet and inches');
  await grab(); await press('Space'); const h0 = (await history()).length;
  await type('ZZQ'); await press('Enter'); await wait(300);
  ok((await history()).slice(h0).includes('ZZQ') && (await unchanged()), 'letters go to the command line as before', (await history()).slice(h0));
  await press('Escape'); await press('Escape');
  await select(ids.hatch);
  await clickAt(0, 100);
  const hs = await status();
  await press('Space');
  ok(!/^Move:/.test(await status()), 'a hatch grip gets no step', hs + ' / ' + (await status()));
  await press('Escape'); await press('Escape');
  await page.evaluate((id) => { const { doc } = window.cadcraft; const l = doc.layers.get('LK'); if (l) { doc.change('lk', () => doc.update(id, { ...doc.get(id), layer: 'LK' })); } }, ids.circle);
  const hasLayer = await page.evaluate(() => !!window.cadcraft.doc.layers.get('LK'));
  if (hasLayer) {
    await select(ids.line, ids.circle);
    await page.evaluate(() => { window.cadcraft.doc.layers.get('LK').locked = true; });
    await clickAt(100, 0); await press('Space');
    ok(/Left out \(locked\): 1/.test(await status()), 'the locked object is counted', await status());
    await clickAt(100, 50);
    L = await ent(ids.line); C = await ent(ids.circle);
    ok(near(L.y1, 50, 1.5) && near(C.cy, 30), 'the locked object stays', JSON.stringify([L, C]));
    await undo();
    await page.evaluate((id) => { const { doc } = window.cadcraft; doc.layers.get('LK').locked = false; doc.change('lk', () => doc.update(id, { ...doc.get(id), layer: '0' })); }, ids.circle);
  } else console.log('  (no locked-layer check: the layer could not be made)');

  await page.evaluate(() => { const { doc } = window.cadcraft; doc.meta.lunits = 4; doc.meta.units = 'in'; });
  await grab(); await press('Space'); await moveTo(100, 60); await type('4'); await press('Space');
  ok((await hot()) && /^Move|1\/2|space/i.test(await status()) && (await unchanged()), 'FX.531: the space inside 4 1/2 is not a step', await status());
  await type('1/2"'); await press('Enter');
  L = await ent(ids.line);
  ok(near(L.y1, 4.5, 0.2) && !(await hot()), 'Move takes 4 1/2"', JSON.stringify(L));
  await shot('07-ftin');
} catch (e) { fail++; console.log('  FAIL (threw) ' + e.stack); }
ok(!problems.length, 'no page errors', problems.join(' | '));
await browser.close();
console.log(`browser-grip-actions: ${pass} passed, ${fail} failed`);
if (problems.length) console.log(problems.join('\n'));
process.exit(fail ? 1 : 0);
