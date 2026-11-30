#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-cmp-layerstate.mjs — 0.12 comparison build, lane layerstate: the click-through in the real lab page (/lab/cadcraft) for ORS3.8 (layer states). Harness copied from browser-ors.mjs (admin test session, host mapping, localStorage flags).
 * Run ONLY as: flock /var/lock/cmp-browser.lock nice -n 10 node <this file> [--row ORS3.8] [--shots dir]
 * Results go to docs/results/0.12/cmp-layerstate.json.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const APP = path.join(REPO, 'public_html/assets/apps/cadcraft/dev');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SHOTS = flag('--shots', null), WHERE = flag('--build', 'lab');
const ONLY = flag('--row', '').split(',').filter(Boolean);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const HELP = fs.readFileSync(path.join(APP, 'help/commands.md'), 'utf8');
const helpHas = (cmd) => HELP.includes('\n### ' + cmd + '\n');

const { chromium } = await import('playwright-core');
const cacheDir = path.join(process.env.HOME || '/root', '.cache/ms-playwright');
const build = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1]))[0];
const exe = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cacheDir, build, s)).find((p) => fs.existsSync(p));
const admin = JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/cadcraft-test/admin.php'), 'session'], { encoding: 'utf8' }));
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
await ctx.addInitScript(() => { try { delete window.showSaveFilePicker; } catch { /* none */ } });   // FX.609: Save as opens the browser's file picker; these tests read the download
await ctx.addCookies([{ name: admin.name, value: admin.value, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true }]);
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-autofocus', 'off'); } catch { /* private window */ } });
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
let problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/429|Too Many/.test(m.text())) problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('response', (r) => { if (r.status() === 404 && !/429/.test(String(r.status()))) problems.push('404: ' + r.url()); });

// ---- what a person does --------------------------------------------------------------------------------------------------------
let rowPass = 0, rowFail = 0;
const fails = [];
const ok = (c, m, extra = '') => { if (c) { rowPass++; console.log('  ok   ' + m); } else { rowFail++; fails.push(m + (extra ? ' — ' + extra : '')); console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const wait = (ms) => page.waitForTimeout(ms);
const cc = (fn, arg) => page.evaluate(fn, arg);
const type = async (s) => { await page.click('[data-cmd-input]'); if (s) await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(180); };
const enter = () => type('');
const esc = async () => { await page.click('[data-cmd-input]'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await wait(100); };
const history = () => cc(() => document.querySelector('[data-history]')?.textContent || '');
const lastLines = async (n = 6) => (await cc(() => [...document.querySelectorAll('[data-history] li')].map((l) => l.textContent))).slice(-n).join(' | ');
const screen = (x, y) => cc(([x, y]) => { const r = document.querySelector('[data-over]').getBoundingClientRect(); const s = window.cadcraft.view.toScreen(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, [x, y]);
const clickAt = async (x, y) => { const p = await screen(x, y); await page.mouse.move(p.x - 3, p.y - 3); await page.mouse.move(p.x, p.y); await page.mouse.click(p.x, p.y); await wait(150); };
const hover = async (x, y) => { const p = await screen(x, y); await page.mouse.move(p.x - 4, p.y + 2); await page.mouse.move(p.x, p.y, { steps: 3 }); await wait(250); };
/** A window dragged from a to b (left to right = window, right to left = crossing). */
/** A window as a person picks one at a "Select objects" prompt: a click on empty space, then the opposite corner (a press-and-drag is a lasso). */
const win = async (a, b) => { await clickAt(a.x, a.y); await clickAt(b.x, b.y); };
const drag = async (a, b) => { const p = await screen(a.x, a.y), q = await screen(b.x, b.y); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move((p.x + q.x) / 2, (p.y + q.y) / 2, { steps: 4 }); await page.mouse.move(q.x, q.y, { steps: 4 }); await page.mouse.up(); await wait(200); };
const ents = () => cc(() => window.cadcraft.doc.all().map((e) => JSON.parse(JSON.stringify(e))));
const selection = () => cc(() => [...window.cadcraft.host.selection]);
const fixture = (fn) => cc(fn);
const zoom = (a, b) => cc(([a, b]) => window.cadcraft.host.zoomWindow(a, b), [a, b]);
/** Pixels of the drawing canvas that differ from the background inside a box of `r` screen pixels around a world point. */
const ink = (x, y, r = 4) => cc(([x, y, r]) => {
  const c = document.querySelector('[data-base]'); const g = c.getContext('2d'); const dpr = c.width / c.getBoundingClientRect().width;
  const s = window.cadcraft.view.toScreen(x, y);
  const bg = g.getImageData(2, 2, 1, 1).data;
  const d = g.getImageData(Math.round((s.x - r) * dpr), Math.round((s.y - r) * dpr), Math.round(2 * r * dpr), Math.round(2 * r * dpr)).data;
  let n = 0, sum = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 60) { n++; sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
  return { n, rgb: n ? sum.map((v) => Math.round(v / n)) : null, bg: [bg[0], bg[1], bg[2]] };
}, [x, y, r]);
/** The reddest pixel (r - b) in a box of `r` screen pixels around a world point: a red line drawn over a blue fill shows, one under it does not. */
const redness = (x, y, r = 3) => cc(([x, y, r]) => {
  const c = document.querySelector('[data-base]'); const g = c.getContext('2d'); const dpr = c.width / c.getBoundingClientRect().width;
  const s = window.cadcraft.view.toScreen(x, y);
  const d = g.getImageData(Math.round((s.x - r) * dpr), Math.round((s.y - r) * dpr), Math.round(2 * r * dpr), Math.round(2 * r * dpr)).data;
  let best = -999; for (let i = 0; i < d.length; i += 4) best = Math.max(best, d[i] - d[i + 2]);
  return best;
}, [x, y, r]);
const redraw = async () => { await cc(() => { window.cadcraft.view.invalidate(true); }); await wait(250); };
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const fresh = async () => {
  await page.goto('https://getcadcraft.com/' + WHERE + '/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.host);
  await wait(400);
  await esc();
};
const TMP = path.join(REPO, 'tmp/cmp-layerstate');
fs.mkdirSync(TMP, { recursive: true });
const layerOf = (n) => cc((n) => { const l = window.cadcraft.doc.layers.get(n); return l ? JSON.parse(JSON.stringify(l)) : null; }, n);
const states = () => cc(() => JSON.parse(JSON.stringify(window.cadcraft.doc.meta.layerStates || [])));
const undoDepth = () => cc(() => window.cadcraft.doc.undoStack.length);

const ROWS = {
  async 'ORS3.8'() {
    await fixture(() => { const d = window.cadcraft.doc; d.change('fixture', () => {
      d.setLayer('WALLS', { color: 1 }); d.setLayer('DOORS', { color: 2 }); d.setLayer('NOTES', { color: 3, plot: false }); d.setLayer('GRID', { color: 8, locked: true });
      d.add({ type: 'line', layer: 'WALLS', x1: 0, y1: 0, x2: 100, y2: 0 });
    }); });
    await wait(300);
    // 1. the drop-down in the Layers panel; Save current layers as...
    ok(!!(await page.$('[data-layer-state-bar] [data-ls-pick]')), 'the Layers panel has a States drop-down');
    const opts0 = await page.$$eval('[data-layer-state-bar] [data-ls-pick] option', (o) => o.map((x) => x.textContent));
    ok(opts0.length === 3 && /Save current layers/.test(opts0[1]) && /Manage states/.test(opts0[2]), 'it offers Save current layers as and Manage states', JSON.stringify(opts0));
    await page.selectOption('[data-layer-state-bar] [data-ls-pick]', '#save');
    await page.waitForSelector('[data-layer-states]');
    ok(await cc(() => document.activeElement?.matches('[data-ls-name]')), 'Save current layers as opens the dialog with the cursor in the name box');
    await page.fill('[data-layer-states] [data-ls-name]', 'Day');
    await page.fill('[data-layer-states] [data-ls-desc]', 'all on');
    await page.click('[data-layer-states] [data-ls-act="save"]');
    await wait(200);
    let st = await states();
    ok(st.length === 1 && st[0].name === 'Day' && st[0].description === 'all on' && st[0].layers.length >= 5, 'the state is saved with every layer and its note', JSON.stringify(st.map((s) => [s.name, s.layers.length])));
    ok(!!(await page.$('[data-layer-states] [data-ls-item="Day"]')), 'it shows in the list');
    ok(/^0 layers would change/.test(await page.$eval('[data-layer-states] [data-ls-preview]', (e) => e.textContent)), 'right after saving, the preview says no layer would change', await page.$eval('[data-layer-states] [data-ls-preview]', (e) => e.textContent));
    await shot('ors38-dialog');
    await page.click('[data-layer-states] [data-ls-close]');
    await wait(200);
    // the drop-down now lists it
    const opts1 = await page.$$eval('[data-layer-state-bar] [data-ls-pick] option', (o) => o.map((x) => x.textContent));
    ok(opts1.length === 4 && /Restore Day/.test(opts1[1]), 'the drop-down lists the state', JSON.stringify(opts1));

    // 2. change the layers by hand, then pick the state: one undo step
    await cc(() => { const d = window.cadcraft.doc; d.change('edit', () => { d.setLayer('WALLS', { on: false, color: 5 }); d.setLayer('DOORS', { frozen: true }); d.setLayer('GRID', { locked: false }); }); });
    await wait(200);
    const before = await undoDepth();
    await page.selectOption('[data-layer-state-bar] [data-ls-pick]', 'r:Day');
    await wait(300);
    let w = await layerOf('WALLS'), dr = await layerOf('DOORS'), g = await layerOf('GRID');
    ok(w.on === true && w.color === 1 && dr.frozen === false && g.locked === true, 'choosing the state brings back on, color, frozen and locked');
    ok((await undoDepth()) === before + 1, 'that was one undo step');
    ok(/Layer state Day restored/.test(await history()), 'the command line says what it did', await lastLines(2));
    // the panel's own rows follow
    const panelOn = await cc(() => { const r = document.querySelector('[data-layer-list] [data-layer-row="WALLS"]'); return r ? !r.classList.contains('is-off') : null; });
    ok(panelOn !== false, 'the Layers panel shows WALLS on again');
    await type('U');
    w = await layerOf('WALLS'); dr = await layerOf('DOORS');
    ok(w.on === false && w.color === 5 && dr.frozen === true, 'one Undo takes the whole restore back');
    await type('REDO');

    // 3. the dialog: restore only some properties, turn off layers that are not in the state
    await cc(() => { const d = window.cadcraft.doc; d.change('edit', () => { d.setLayer('WALLS', { on: false, color: 5 }); d.setLayer('LATER', { color: 4 }); }); });
    await type('LAYERSTATE');
    await page.waitForSelector('[data-layer-states]');
    await page.click('[data-layer-states] [data-ls-item="Day"]');
    ok(await page.isDisabled('[data-layer-states] [data-ls-act="restore"]') === false, 'picking a state enables Restore');
    const prev = await page.$eval('[data-layer-states] [data-ls-preview]', (e) => e.textContent);
    ok(/layers would change/.test(prev), 'it says how many layers would change', prev);
    await page.uncheck('[data-layer-states] [data-ls-prop="color"]');
    await page.check('[data-layer-states] [data-ls-off]');
    await page.click('[data-layer-states] [data-ls-act="restore"]');
    await wait(300);
    w = await layerOf('WALLS'); const later = await layerOf('LATER');
    ok(w.on === true && w.color === 5, 'color left out: WALLS is on again but keeps its new color', JSON.stringify(w));
    ok(later.on === false, 'Turn off layers that are not in the state: LATER is off');
    await page.click('[data-layer-states] [data-ls-close]');
    await wait(200);
    ok(!(await page.$('[data-layer-states]')), 'Close shuts the dialog');
    await type('U');
    ok((await layerOf('LATER')).on === true && (await layerOf('WALLS')).on === false, 'one Undo undoes that restore too');

    // 4. rename and delete (with a question first) in the dialog
    await type('LAS');
    await page.waitForSelector('[data-layer-states]');
    await page.click('[data-layer-states] [data-ls-item="Day"]');
    await page.fill('[data-layer-states] [data-ls-name]', 'Daytime');
    await page.click('[data-layer-states] [data-ls-act="rename"]');
    await wait(200);
    st = await states();
    ok(st.length === 1 && st[0].name === 'Daytime' && st[0].description === 'all on', 'Rename (LAS opens the same dialog)', JSON.stringify(st.map((x) => x.name)));
    await page.fill('[data-layer-states] [data-ls-name]', 'Night');
    await page.click('[data-layer-states] [data-ls-act="save"]');
    await wait(200);
    ok((await states()).length === 2, 'a second state saved');
    await page.fill('[data-layer-states] [data-ls-name]', 'night');
    await page.click('[data-layer-states] [data-ls-act="save"]');
    ok(!(await cc(() => document.querySelector('[data-layer-states] [data-ls-confirm]').hidden)), 'saving over an existing name asks first');
    await page.click('[data-layer-states] [data-ls-no]');
    await page.click('[data-layer-states] [data-ls-item="Night"]');
    await page.click('[data-layer-states] [data-ls-act="delete"]');
    ok(!(await cc(() => document.querySelector('[data-layer-states] [data-ls-confirm]').hidden)), 'Delete asks first');
    await page.click('[data-layer-states] [data-ls-yes]');
    await wait(200);
    ok((await states()).length === 1 && (await states())[0].name === 'Daytime', 'Delete takes Night away');
    await page.click('[data-layer-states] [data-ls-close]');
    await wait(150);
    await type('U');
    ok((await states()).length === 2, 'and Undo brings it back', JSON.stringify((await states()).map((x) => x.name)) + ' | ' + await lastLines(3));

    // 5. the command line form, as a script would use it
    await type('-LAYERSTATE'); await type('S'); await type('Typed'); await type('by hand');
    st = await states();
    ok(st.some((x) => x.name === 'Typed' && x.description === 'by hand'), '-LAYERSTATE, Save, a name and a note', await lastLines(3));
    await cc(() => { const d = window.cadcraft.doc; d.change('edit', () => d.setLayer('DOORS', { on: false, color: 6 })); });
    await type('-LAYERSTATE'); await type('R'); await type('typed'); await type('C'); await type('on'); await type('N');
    dr = await layerOf('DOORS');
    ok(dr.on === true && dr.color === 6, '-LAYERSTATE, Restore, Choose "on": only on comes back', JSON.stringify(dr));
    await type('-LAYERSTATE'); await type('?');
    ok(/Typed/.test(await history()), '? lists the states');
    await esc();

    // 6. the Layer manager has the same drop-down, and Manage states opens the dialog
    await type('LAYER');
    await page.waitForSelector('[data-layer-manager]');
    ok(!!(await page.$('[data-layer-manager] [data-layer-state-bar] [data-ls-pick]')), 'the Layer manager has the States drop-down');
    await page.selectOption('[data-layer-manager] [data-ls-pick]', '#manage');
    await page.waitForSelector('[data-layer-states]');
    ok(!!(await page.$('[data-layer-states] [data-ls-item="Typed"]')), 'Manage states opens the dialog with the list');
    await shot('ors38-manager');
    await page.click('[data-layer-states] [data-ls-close]');
    await wait(200);
    await cc(() => { const d = window.cadcraft.doc; d.change('edit', () => d.setLayer('WALLS', { on: false })); });
    console.log('  info options: ' + JSON.stringify(await page.$$eval('[data-layer-manager] [data-ls-pick] option', (o) => o.map((x) => x.value))));
    await page.selectOption('[data-layer-manager] [data-ls-pick]', 'r:Daytime');
    await wait(300);
    ok((await layerOf('WALLS')).on === true, 'restoring from the Layer manager drop-down works');
    ok(await cc(() => { const r = document.querySelector('[data-layer-manager] [data-lm-row="WALLS"]'); return !!r && !r.classList.contains('is-off'); }), 'and the manager table follows');
    await page.click('[data-layer-manager] [data-lm-close]');
    await wait(200);
    ok(['LAYERSTATE, LAS, -LAYERSTATE'].every((h) => HELP.includes('### ' + h)), 'help: the command reference has LAYERSTATE, LAS, -LAYERSTATE');
    const nb = fs.readFileSync(path.join(APP, 'help/not-built-yet.md'), 'utf8');
    ok(!/Layer states \(saving/.test(nb), 'help: not-built-yet no longer lists layer states');

    // 7. kept in the file: save as DXF and DWG, new drawing, open it, restore
    for (const [format, ext] of [['dxf2000', 'dxf'], ['dwg', 'dwg']]) {
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), cc((f) => window.cadcraft.host.saveFile(f), format)]);
      const file = path.join(TMP, 'rt-' + format + '.' + ext);
      await dl.saveAs(file);
      await type('NEW'); await wait(900);
      ok((await states()).length === 0, format + ': a new drawing has no states');
      await page.setInputFiles('[data-file]', file);
      await page.waitForFunction(() => window.cadcraft.doc.layers.has('WALLS'), null, { timeout: 30000 });
      await wait(500);
      st = await states();
      ok(st.length >= 3 && st.some((x) => x.name === 'Daytime') && st.some((x) => x.name === 'Typed'), format + ': Open brings the states back', JSON.stringify(st.map((x) => x.name)));
      await cc(() => { const d = window.cadcraft.doc; d.change('edit', () => d.setLayer('DOORS', { on: false })); });
      await page.selectOption('[data-layer-state-bar] [data-ls-pick]', 'r:Daytime');
      await wait(300);
      ok((await layerOf('DOORS')).on === true, format + ': a state read from the file restores');
      await fixture(() => { const d = window.cadcraft.doc; d.change('fixture', () => { d.setLayer('WALLS', { color: 1 }); d.setLayer('DOORS', { color: 2 }); }); });
    }
    await shot('ors38-done');
  },
};

const results = {};
try {
  for (const [row, fn] of Object.entries(ROWS)) {
    if (ONLY.length && !ONLY.includes(row)) continue;
    console.log('\n== ' + row);
    rowPass = 0; rowFail = 0; fails.length = 0; problems = [];
    try { await fresh(); await fn(); } catch (e) { ok(false, 'the run stopped', e.message.split('\n')[0]); await shot(row + '-stopped'); }
    for (const p of problems) ok(false, 'no page errors', p);
    results[row] = { pass: rowPass, fail: rowFail, fails: [...fails], at: new Date().toISOString(), build: WHERE };
  }
} finally { await browser.close(); }
const out = path.join(REPO, 'docs/results/0.12/cmp-layerstate.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
let all = {};
try { all = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* first run */ }
Object.assign(all, results);
fs.writeFileSync(out, JSON.stringify(all, null, 2) + '\n');
console.log('\n' + Object.entries(results).map(([r, v]) => `${r}: ${v.pass} passed, ${v.fail} failed`).join('\n'));
process.exit(Object.values(results).some((v) => v.fail) ? 1 : 0);
