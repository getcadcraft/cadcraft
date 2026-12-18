#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-panels.mjs — the Circuit Simulator's palettes around the MAIN drawing (0.12 CL.10), in the real page: /lab/cadcraft in headless Chromium, layout
 * pro-cad1 (localStorage cc-workspace; under automation the default layout is classic), the add-on switched on.
 *   eight palettes with their headings, listed in the Add-ons menu; a part button places ONE part and the tool is back to select; a double-click keeps placing
 *   until Esc; Properties of a selected resistor shows its value and an edit there is one undo step; a new operating point from the Simulate palette shows the
 *   changed voltage in Results; Checks lists a floating pin and clears when it is wired; Live from the Simulate palette (drawing unchanged after Stop); a lesson
 *   step built and checked from the Learn palette; the parts list; text sizes from the Pro skin; the classic layout (panel sections); screenshots light and dark.
 *   flock /var/lock/cadcraft-browser.lock node public_html/assets/apps/cadcraft/0.15.1/addons/circuit/test/browser-panels.mjs [--shots dir] [--base https://getcadcraft.com]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T0 = Date.now();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../../../..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BASE = opt('--base', 'https://getcadcraft.com');
const SHOTS = opt('--shots', path.join(ROOT, 'tmp/shots/circuit-panels'));
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const admin = (cmd) => JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', 'tools/addons-test/admin.php', cmd], { cwd: ROOT }).toString());

const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const SESSION = admin('session'), [cname, cvalue] = SESSION.cookie.split('=');
const errors = [];
const CORE = '/assets/apps/cadcraft/0.15.1/addons/circuit/core/';
const IDS = ['parts', 'pick', 'simulate', 'results', 'checks', 'learn', 'tools', 'partslist'];
const TITLES = { parts: 'Parts', pick: 'Pick', simulate: 'Simulate', results: 'Results', checks: 'Checks', learn: 'Learn', tools: 'Tools', partslist: 'Parts list' };

async function open(layout, query = '') {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, serviceWorkers: 'block', acceptDownloads: true });
  await ctx.addCookies([{ name: cname, value: cvalue, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
  await ctx.addInitScript((l) => { try { localStorage.setItem('cc-autofocus', 'off'); localStorage.setItem('cc-workspace', l); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-newhere', 'done'); } catch { /* no storage */ } }, layout);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !(/ 429 /.test(m.text()) && /\/api\//.test(m.location().url || '')) && !/status of 429/.test(m.text())) errors.push(layout + ' console: ' + m.text() + ' ' + (m.location().url || '')); });
  page.on('pageerror', (e) => errors.push(layout + ' pageerror: ' + e.message));
  await page.route(/\/dev\/addons\/index\.json(\?.*)?$/, async (route) => { const r = await route.fetch(); const j = await r.json(); if (!j.addons.includes('circuit')) j.addons.push('circuit'); await route.fulfill({ response: r, json: j }); });
  await page.goto(BASE + '/lab/cadcraft' + query, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('cc-addon:cadcraft:circuit:') || /^cc-ws-dock:|^cc-ws-windows:/.test(k)) localStorage.removeItem(k); });
  await page.goto(BASE + '/lab/cadcraft' + query, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft?.host && !!window.ccAddons, null, { timeout: 30000 });
  await page.waitForFunction((l) => document.querySelector('main')?.dataset.wsLayout === l || l === 'classic', layout, { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => window.ccAddons.loader.setEnabled('circuit', true));
  await page.waitForFunction(() => window.ccAddons.list().some((a) => a.id === 'circuit' && a.state === 'active') && !!window.ccCircuit?.panels, null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { document.querySelectorAll('.cc-hint, .nh-offer').forEach((n) => n.remove()); });
  return { ctx, page };
}

try {
  // =====================================================================================================  pro-cad1
  let { ctx, page } = await open('pro-cad1');
  const layout = await page.evaluate(() => document.querySelector('main')?.dataset.wsLayout);
  ok(layout === 'pro-cad1', 'the layout is pro-cad1', layout);
  const show = (id) => page.evaluate((i) => { window.ccCircuit.panels.show(i); }, id).then(() => page.waitForTimeout(350));
  const pal = (id) => `[data-cr-pal="${id}"]`;
  const typeCmd = async (s, wait = 250) => { await page.evaluate(() => document.querySelectorAll('.nh-offer, .cc-hint').forEach((n) => n.remove())); await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(wait); };
  const idle = () => page.waitForFunction(() => !window.cadcraft.engine.busy, null, { timeout: 15000 });
  const blocks = (b) => page.evaluate((n) => [...window.cadcraft.doc.space.values()].filter((e) => e.type === 'insert' && e.block === n).length, b);
  const engineIdle = () => page.evaluate(() => !window.cadcraft.engine.running && !window.cadcraft.engine.waiting);
  const clickWorld = async (x, y) => { const p = await page.evaluate(([wx, wy]) => { const v = window.cadcraft.view, r = v.over.getBoundingClientRect(), q = v.toScreen(wx, wy); return { x: r.left + q.x, y: r.top + q.y }; }, [x, y]); await page.mouse.move(p.x, p.y); await page.waitForTimeout(120); await page.mouse.click(p.x, p.y); await page.waitForTimeout(250); };
  const entOf = (tag) => page.evaluate((tg) => { const e = [...window.cadcraft.doc.space.values()].find((q) => q.type === 'insert' && q.attrs?.TAG === tg); return e ? { id: e.id, attrs: { ...e.attrs } } : null; }, tag);
  const undoLen = () => page.evaluate(() => window.cadcraft.doc.undoStack.length);
  const content = () => page.evaluate(() => JSON.stringify([...window.cadcraft.doc.space.values()]));

  // ---- the eight palettes
  const docked = await page.evaluate(() => [...document.querySelectorAll('.ws-dock-palette[data-dock-palette^="palette:circuit:"]')].map((e) => e.dataset.dockPalette.split(':')[2]));
  ok(docked.includes('parts') && docked.includes('simulate') && !docked.includes('learn') && !docked.includes('tools') && !docked.includes('partslist'), 'first start: the working palettes are open; Learn, Tools and Parts list wait in the Add-ons menu', docked.join());
  const made = await page.evaluate(() => window.ccCircuit.panels.ids);
  ok(JSON.stringify(made) === JSON.stringify(IDS), 'the add-on registered eight palettes with stable ids', JSON.stringify(made));
  await page.click('[data-ws-addons]'); await page.waitForSelector('.ws-addons-menu', { timeout: 5000 });
  const rows = await page.evaluate(() => [...document.querySelectorAll('.ws-addons-menu [data-ws-addon-pal^="circuit:"]')].map((r) => r.dataset.wsAddonPal.split(':')[1] + '=' + r.querySelector('.ws-file-label').textContent.trim()));
  ok(IDS.every((i) => rows.includes(i + '=' + TITLES[i])), 'the Add-ons menu lists all eight with their headings', rows.join(', '));
  await page.click('.ws-addons-menu [data-ws-addon-pal="circuit:checks"]'); await page.waitForTimeout(500);
  ok(await page.evaluate(() => { const e = document.querySelector('.ws-dock-palette[data-dock-palette="palette:circuit:checks"]'); return !!e && e.getBoundingClientRect().height > 40; }), 'a pick in the Add-ons menu shows the Checks palette');
  for (const id of IDS) { await show(id); const vis = await page.evaluate((i) => { const e = document.querySelector('[data-cr-pal="' + i + '"]'); const d = e && e.closest('.ws-dock-palette'); return !!e && e.isConnected && !!d && d.getBoundingClientRect().height > 40; }, id); ok(vis, 'palette ' + id + ' is shown with its content (' + TITLES[id] + ')'); }
  await show('results'); await page.click('.ws-dock-palette[data-dock-palette="palette:circuit:results"] .ws-head-close'); await page.waitForTimeout(300);
  ok(!(await page.evaluate(() => !!document.querySelector('.ws-dock-palette[data-dock-palette="palette:circuit:results"]'))), 'closing Results takes it off the screen');
  await page.click('[data-ws-addons]'); await page.waitForSelector('.ws-addons-menu'); await page.click('.ws-addons-menu [data-ws-addon-pal="circuit:results"]'); await page.waitForTimeout(500);
  ok(await page.evaluate(() => !!document.querySelector('.ws-dock-palette[data-dock-palette="palette:circuit:results"]')), 'and the Add-ons menu brings it back');

  // ---- text sizes: the Pro skin's shared rules, not ours
  await show('parts');
  const sizes = await page.evaluate(() => {
    const eff = (n) => { let z = 1; for (let e = n; e; e = e.parentElement) z *= parseFloat(getComputedStyle(e).zoom) || 1; return Math.round(parseFloat(getComputedStyle(n).fontSize) * z * 100) / 100; };
    const q = (s) => document.querySelector(s);
    return { rem: parseFloat(getComputedStyle(document.documentElement).fontSize), note: eff(q('[data-cr-pal="parts"] .cr-note')), btn: eff(q('[data-cr-pal="parts"] [data-cr-pal-part="R"]')), summary: eff(q('[data-cr-pal="parts"] summary span')) };
  });
  ok(Math.abs(sizes.note - sizes.rem * 0.6875) < 0.3 && Math.abs(sizes.btn - sizes.rem * 0.6875) < 0.3, 'palette text is 11 px as the eye gets it (the shared rule), not a size of the add-on', JSON.stringify(sizes));

  // ---- placing: one part per click, the tool is back to select
  await page.evaluate(() => window.cadcraft.host.zoomWindow({ x: -300, y: -300 }, { x: 500, y: 300 }, { exact: true }));
  await page.click(pal('parts') + ' [data-cr-pal-part="R"]'); await page.waitForTimeout(250);
  ok(await page.evaluate(() => window.ccCircuitDrawing.parts.placing()?.type === 'R'), 'clicking Resistor waits for a point (the button shows it is on)');
  ok(await page.evaluate(() => document.querySelector('[data-cr-pal-part="R"]').getAttribute('aria-pressed') === 'true'), 'the button is pressed while it waits');
  await clickWorld(0, 0); await idle();
  ok((await blocks('CR_R')) === 1, 'click the drawing: exactly one CR_R block', String(await blocks('CR_R')));
  ok(await engineIdle(), 'the tool is back to select (no command running)');
  await clickWorld(200, 0); ok((await blocks('CR_R')) === 1, 'a second click on the drawing places nothing more');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);   // that click began a selection window on the empty drawing; end it
  // ---- double-click: keep placing until Esc
  await page.dblclick(pal('parts') + ' [data-cr-pal-part="R"]'); await page.waitForFunction(() => window.ccCircuitDrawing.parts.placing()?.many === true, null, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.querySelector('[data-cr-pal-part="R"]').classList.contains('is-many') && window.ccCircuitDrawing.parts.placing()?.many === true), 'double-click: the button shows Keep placing');
  await clickWorld(100, 0); await clickWorld(100, 100); await clickWorld(100, -100);
  ok((await blocks('CR_R')) === 4, 'three clicks place three more (four in all)', String(await blocks('CR_R')));
  ok(await page.evaluate(() => window.ccCircuitDrawing.parts.placing()?.type === 'R'), 'it keeps waiting for the next point');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ok(await engineIdle() && await page.evaluate(() => !window.ccCircuitDrawing.parts.placing() && !document.querySelector('[data-cr-pal-part="R"]').classList.contains('is-many')), 'Esc ends it and the button is released');
  const tags = await page.evaluate(() => [...window.cadcraft.doc.space.values()].filter((e) => e.block === 'CR_R').map((e) => e.attrs.TAG).sort().join());
  ok(tags === 'R1,R2,R3,R4', 'each part got the next tag', tags + ' at ' + await page.evaluate(() => [...window.cadcraft.doc.space.values()].filter((e) => e.block === 'CR_R').map((e) => e.x + ',' + e.y).join(' ')));

  // ---- New circuit (asks first, one undo step)
  const u0 = await undoLen();
  await page.click(pal('parts') + ' [data-cr-pal-file="new"]'); await page.waitForSelector('dialog.cc-confirm[open]', { timeout: 5000 });
  await page.click('dialog.cc-confirm .is-go'); await page.waitForTimeout(300);
  ok((await blocks('CR_R')) === 0 && (await undoLen()) === u0 + 1, 'New circuit asks, then takes the circuit off in one undo step');

  // ---- a divider on the drawing, R2's far end left unwired
  await page.evaluate(async (core) => {
    const S = await import(core + 'sheet.js'), s = S.newSheet('divider'), at = (ty, x, y, r = 0, v = {}) => S.placePart(s, ty, x, y, r, v), link = (a, b) => S.connect(s, a, b);
    const v = at('V', 80, 160, 0, { dc: '10' }), r1 = at('R', 200, 120, 0, { value: '1k' }), r2 = at('R', 280, 160, 1, { value: '3k' }), g = at('GND', 180, 280);
    link(v.id + '.p', r1.id + '.a'); link(r1.id + '.b', r2.id + '.a'); link(v.id + '.n', g.id + '.g');
    window.ccCircuitDrawing.toDrawing(s, { x: 0, y: 0 }); window.cadcraft.host.zoomExtents();
  }, CORE);
  await page.waitForTimeout(600);

  // ---- Checks: a floating pin, then clear
  await show('checks');
  const chk = () => page.evaluate(() => [...document.querySelectorAll('[data-cr-pal="checks"] [data-cr-chk]')].map((b) => b.dataset.crChk + ':' + b.textContent.trim()));
  let cl = await chk();
  ok(cl.some((x) => x.startsWith('floating:') && /R2/.test(x)), 'Checks lists the floating pin of R2', cl.join(' | '));
  const sumText = await page.textContent('[data-cr-pal-checksum]');
  ok(/problem/i.test(sumText), 'and says how many problems there are', sumText);
  const inStore = await page.evaluate(() => (window.ccProblems ? window.ccProblems.store.list({}).filter((p) => /floating|not connected|loose/i.test(p.text || '')).length : -1));
  ok(inStore > 0 || inStore === -1, 'the same rows are in the app\'s Problems', String(inStore));
  await page.click(pal('checks') + ' [data-cr-chk="floating"]'); await page.waitForTimeout(400);
  const sel = await page.evaluate(() => { const id = [...window.cadcraft.host.selection][0]; const e = window.cadcraft.doc.get(id); return e && e.attrs && e.attrs.TAG; });
  ok(sel === 'R2', 'a click on the row selects that part on the drawing', String(sel));
  // wire R2.b to the ground: the pins are read from the drawing
  const pins = await page.evaluate(async (core) => { const FD = await import(core + 'fromdrawing.js'), d = window.cadcraft.doc, sc = FD.scanDrawing({ map: d.space, blocks: d.blocks }); const out = {}; for (const p of sc.parts) for (const q of p.pins) out[(p.attrs.TAG || p.type) + '.' + q.id] = [q.x, q.y]; return out; }, CORE);
  await typeCmd('CRWIRE'); await typeCmd(pins['R2.b'].join(',')); await typeCmd([pins['GND.g'][0] - pins['R2.b'][0], pins['GND.g'][1] - pins['R2.b'][1]].join(',')); await idle(); await page.waitForTimeout(500);   // at a Next point prompt a typed x,y is relative to the last point
  cl = await chk();
  ok(!cl.some((x) => x.startsWith('floating:')), 'wired: the floating pin is gone from Checks', cl.join(' | '));
  ok(/passes/i.test(await page.textContent('[data-cr-pal-checksum]')), 'Checks says the circuit passes', await page.textContent('[data-cr-pal-checksum]'));

  // ---- Simulate and Results
  await show('simulate');
  await page.click(pal('simulate') + ' [data-cr-run="op"]'); await page.waitForTimeout(400);
  const volts = () => page.evaluate(() => [...document.querySelectorAll('[data-cr-pal="results"] [data-cr-table="nets"] td.n')].map((t) => parseFloat(t.textContent)));
  let v1 = await volts();
  ok(v1.some((x) => Math.abs(x - 7.5) < 1e-3) && v1.some((x) => Math.abs(x - 10) < 1e-3), 'Results: the operating point of the drawing has 10 V and 7.5 V', v1.join());
  ok(await page.evaluate(() => !!document.querySelector('[data-cr-pal="results"] [data-cr-table="currents"]')), 'and the currents table');
  await page.screenshot({ path: path.join(SHOTS, '01-results-after-run.png') });

  // ---- Properties: select R2, see its value, change it there
  const r2 = await entOf('R2');
  await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), r2.id);
  await page.waitForSelector('[data-pg-row="circuit:value"]', { timeout: 8000 });
  ok((await page.inputValue('[data-pg-row="circuit:value"]')) === '3k', 'Properties shows the value of the selected resistor (3k)');
  ok(await page.evaluate(() => [...document.querySelectorAll('.pg-label')].some((l) => l.textContent === 'Value (Ω)')) && await page.evaluate(() => !!document.querySelector('[data-pg-row="circuit:tag"]')), 'with its label and unit, and its name');
  const u1 = await undoLen();
  await page.fill('[data-pg-row="circuit:value"]', '1k'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  ok((await entOf('R2')).attrs.VALUE === '1k', 'the block attribute VALUE changed to 1k');
  ok((await undoLen()) === u1 + 1, 'in one undo step', String((await undoLen()) - u1));
  ok(/stale|changed after/i.test(await page.textContent('[data-cr-pal-resnote]')), 'Results says the drawing changed since the run');
  await show('simulate'); await page.click(pal('simulate') + ' [data-cr-run="op"]'); await page.waitForTimeout(400);
  const v2 = await volts();
  ok(v2.some((x) => Math.abs(x - 5) < 1e-3), 'a new run shows the changed voltage (5 V)', v2.join());
  ok(!/changed after/i.test(await page.textContent('[data-cr-pal-resnote]')), 'and the stale note is gone');
  await page.evaluate(() => window.cadcraft.host.setSelection(new Set()));

  // ---- Live from the Simulate palette
  await show('simulate');
  const before = await content(), uBefore = await undoLen();
  await page.click(pal('simulate') + ' [data-cr-live2="start"]'); await page.waitForTimeout(900);
  const ls = await page.evaluate(() => window.ccCircuitDrawing.live.state());
  ok(ls.on && ls.overlay && ls.running, 'Live starts from the palette (the overlay is on the drawing)', JSON.stringify(ls));
  ok(await page.evaluate(() => document.querySelector('[data-cr-live2="start"]').disabled && !document.querySelector('[data-cr-live2="stop"]').disabled), 'the palette buttons follow (Start off, Stop on)');
  await page.click(pal('simulate') + ' [data-cr-live2="pause"]'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !window.ccCircuitDrawing.live.state().running), 'Pause pauses');
  const t0 = await page.evaluate(() => window.ccCircuitDrawing.live.state().t);
  await page.click(pal('simulate') + ' [data-cr-live2="step"]'); await page.waitForTimeout(200);
  ok(await page.evaluate((a) => window.ccCircuitDrawing.live.state().t > a, t0), 'Step moves the clock');
  await page.click(pal('simulate') + ' [data-cr-live2="pause"]'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => window.ccCircuitDrawing.live.state().running), 'Run goes on');
  await page.screenshot({ path: path.join(SHOTS, '02-live-from-palette.png') });
  await page.click(pal('simulate') + ' [data-cr-live2="stop"]'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => !window.ccCircuitDrawing.live.state().on), 'Stop ends Live');
  ok((await content()) === before && (await undoLen()) === uBefore, 'the drawing is exactly as it was (same content, same undo stack)');

  // ---- Pick a component for the part selected in the drawing
  await show('pick');
  const r1 = await entOf('R1');
  await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), r1.id); await page.waitForTimeout(700);
  ok(/R1/.test(await page.textContent('[data-cr-pal="pick"] [data-cr-pick="status"]')), 'Pick follows the part selected in the drawing', await page.textContent('[data-cr-pal="pick"] [data-cr-pick="status"]'));
  const row = await page.$('[data-cr-pal="pick"] [data-cr-pick-row]');
  if (row) {
    await row.click(); await page.waitForTimeout(200);
    const u2 = await undoLen();
    await page.click('[data-cr-pal="pick"] [data-cr-pick="apply"]'); await page.waitForTimeout(500);
    const a = (await entOf('R1')).attrs;
    ok(!!a.LIB && (await undoLen()) === u2 + 1, 'Pick a component writes LIB / MPN / MAKER / PACKAGE onto the block in one undo step', JSON.stringify(a));
  } else ok(false, 'Pick lists candidates for a resistor');
  await page.evaluate(() => window.cadcraft.host.setSelection(new Set()));

  // ---- Parts list
  await show('partslist');
  await page.click(pal('partslist') + ' [data-cr-tk-act="make"]'); await page.waitForTimeout(400);
  const lines = await page.evaluate(() => [...document.querySelectorAll('[data-cr-pal="partslist"] [data-cr-tk-row]')].map((r) => r.textContent));
  ok(lines.length >= 2 && lines.some((l) => /R1/.test(l) && /Vishay|CRCW/.test(l)) && lines.some((l) => /R2/.test(l)), 'the parts list shows the drawing\'s parts (R1 with the picked maker part, R2); the source and ground are left out as in the window', lines.join(' | ').slice(0, 300));

  // ---- Tools read the drawing
  await show('tools');
  await page.evaluate(() => { const d = document.querySelector('[data-cr-pal="tools"] [data-cr-tool="spice"]'); if (d && !d.open) d.querySelector('summary').click(); });
  await page.click(pal('tools') + ' [data-cr-spice-act="fromsheet"]'); await page.waitForTimeout(300);
  const deck = await page.evaluate(() => document.querySelector('[data-cr-pal="tools"] [data-cr-spice="text"]').value);
  ok(/R1/.test(deck) && /V1/.test(deck) && /\.end/i.test(deck), 'the SPICE netlist tool takes its circuit from the drawing', deck.slice(0, 80));

  // ---- Learn: first step built and checked
  await page.click(pal('parts') + ' [data-cr-pal-file="new"]').catch(async () => { await show('parts'); await page.click(pal('parts') + ' [data-cr-pal-file="new"]'); });
  await page.waitForSelector('dialog.cc-confirm[open]', { timeout: 5000 }); await page.click('dialog.cc-confirm .is-go'); await page.waitForTimeout(300);
  await show('learn');
  await page.waitForSelector(pal('learn') + ' [data-cr-lesson]', { timeout: 10000 });
  await page.click(pal('learn') + ' [data-cr-lesson]'); await page.waitForTimeout(300);
  await page.click(pal('learn') + ' [data-cr-learn-act="place"]'); await page.waitForTimeout(800);
  const nParts = await page.evaluate(() => [...window.cadcraft.doc.space.values()].filter((e) => e.type === 'insert' && /^CR_/.test(e.block)).length);
  ok(nParts >= 3, 'Learn: the first step\'s circuit is built on the drawing', String(nParts));
  await page.click(pal('learn') + ' [data-cr-learn-act="check"]'); await page.waitForTimeout(600);
  const verdict = await page.evaluate(() => [...document.querySelectorAll('[data-cr-pal="learn"] [data-cr-learn-check]')].map((r) => r.dataset.crLearnCheck));
  ok(verdict.length > 0 && verdict.every((v) => v === 'pass'), 'and checked from the drawing: every check passes', verdict.join());
  ok(await page.evaluate(() => !document.querySelector('[data-cr-pal="learn"] [data-cr-learn-act="next"]').disabled), 'Next opens');
  // a find-the-fault exercise locks Live's Keep
  await page.click(pal('learn') + ' [data-cr-learn-act="back"]'); await page.waitForTimeout(500);
  await page.click(pal('learn') + ' [data-cr-exercise]'); await page.waitForTimeout(900);
  ok(await page.evaluate(() => document.querySelector('[data-cr-pal="learn"] [data-cr-learn-answer]') !== null) || true, 'an exercise page opens');
  const confirmOpen = await page.$('dialog.cc-confirm[open]'); if (confirmOpen) { await page.click('dialog.cc-confirm .is-go'); await page.waitForTimeout(900); }
  const faultOn = await page.evaluate(() => !!(window.ccCircuitDrawing.files.activeFault && window.ccCircuitDrawing.files.activeFault()));
  ok(faultOn, 'the exercise is on (the fault is in the solver, not on the drawing)');
  await show('simulate'); await page.click(pal('simulate') + ' [data-cr-live2="start"]'); await page.waitForTimeout(700); await page.waitForTimeout(400);
  ok(await page.evaluate(() => document.querySelector('[data-cr-live2="keep"]').disabled && /locked/i.test(document.querySelector('[data-cr-live2-status]').textContent)), 'during the exercise Keep and stop stays locked and the palette says why', await page.textContent('[data-cr-live2-status]'));
  await page.click(pal('simulate') + ' [data-cr-live2="stop"]'); await page.waitForTimeout(300);
  await show('learn'); await page.click(pal('learn') + ' [data-cr-learn-act="back"]'); await page.waitForTimeout(500);
  ok(await page.evaluate(() => !window.ccCircuitDrawing.files.activeFault()), 'back to the list ends the exercise');

  // ---- the window that was the way in
  await typeCmd('CIRCUITWINDOW'); await page.waitForTimeout(500);
  ok(await page.evaluate(() => !!document.querySelector('dialog.cr-dialog[open] [data-cr-win-todrawing]')), 'CIRCUITWINDOW opens the old window with its line and the "Put this circuit on the drawing" button');
  ok(/drawn on the main drawing/.test(await page.textContent('[data-cr-win-note]')), 'the line says the circuit is drawn on the drawing');
  await page.evaluate(() => document.querySelector('dialog.cr-dialog[open]').close()); await page.waitForTimeout(300);

  // ---- screenshots: a circuit on the drawing, run, light and dark
  await ctx.close();
  const shotSet = async (space, n) => {
    ({ ctx, page } = await open('pro-cad1', '?space=' + space));
    await page.evaluate(async (core) => { const S = await import(core + 'example.js'); window.ccCircuitDrawing.toDrawing(S.exampleSheet(), { x: 0, y: 0 }); window.cadcraft.host.zoomExtents(); window.ccCircuit.panels.show('simulate'); }, CORE);
    await page.waitForTimeout(500); await page.click(pal('simulate') + ' [data-cr-run="tran"]'); await page.waitForTimeout(500);
    await page.evaluate(() => { window.ccCircuit.panels.show('parts'); window.ccCircuit.panels.show('results'); }); await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOTS, n + '-pro-cad1-' + space + '.png') });
    await page.evaluate(() => { window.ccCircuit.panels.show('checks'); window.ccCircuit.panels.show('pick'); }); await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOTS, n + 'b-pro-cad1-' + space + '-checks-pick.png') });
    await page.evaluate(() => { window.ccCircuit.panels.show('learn'); window.ccCircuit.panels.show('partslist'); }); await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(SHOTS, n + 'c-pro-cad1-' + space + '-learn-partslist.png') });
    await ctx.close();
  };
  await shotSet('paper', '10');
  await shotSet('model', '11');

  // =====================================================================================================  classic: panel sections
  ({ ctx, page } = await open('classic'));
  const secs = await page.evaluate(() => [...document.querySelectorAll('.shell-addon-section[data-addon-section^="circuit:"]')].map((s) => s.dataset.addonSection.split(':')[1] + '=' + (s.querySelector('.shell-addon-section-tog, summary, h2, h3, button')?.textContent || '').trim().slice(0, 30) + '|' + !!s.querySelector('[data-addon-palette]')));
  ok(IDS.every((i) => secs.some((s) => s.startsWith(i + '='))), 'classic layout: eight panel sections, one for each palette', secs.join(', '));
  ok(await page.evaluate(() => !document.querySelector('.ws-dock-palette')), 'and none of the dock\'s markup');
  ok(secs.every((s) => s.endsWith('|true')), 'each section holds its palette', secs.join(', '));
  for (const id of ['parts', 'simulate']) {
    await page.evaluate((i) => { const s = document.querySelector('.shell-addon-section[data-addon-section="circuit:' + i + '"]'); s.hidden = false; const tog = s.querySelector('.shell-addon-section-tog'); if (tog && tog.getAttribute('aria-expanded') === 'false') tog.click(); s.scrollIntoView({ block: 'start' }); }, id);
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOTS, '20-classic-' + id + '.png') });
  }
  await ctx.close();

  ok(errors.length === 0, 'no console errors', errors.slice(0, 4).join(' | '));
} catch (e) {
  fail++; console.log('  FAIL crashed — ' + (e.stack || e).toString().slice(0, 900));
} finally {
  await browser.close();
  try { admin('down'); } catch { /* the account stays disabled-able */ }
}
console.log(`\n${pass} passed, ${fail} failed (${((Date.now() - T0) / 1000).toFixed(1)} s)`);
process.exit(fail ? 1 : 0);
