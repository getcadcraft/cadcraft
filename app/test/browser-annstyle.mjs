#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * (MW.568 browser check, derived harness) browser-ors.mjs — session cad-11 (0.11): the click-through in the real page (rule 49) for the twelve Owner Research Suggested rows
 * that were written and tested in Node only (ORS.3, 5, 6, 8, 9, 10, 12, 13, 15, 26, 28, 30) and the on-screen draw order (ORS.4).
 * Each row is its own run on a freshly loaded /lab/cadcraft: the commands are typed into the command line, objects are picked by
 * clicking where they are drawn, windows are dragged, and the result is read back from the drawing (and, where the row is about
 * the screen, from the pixels of the drawing canvas). The help topic for each command is checked too. One Chromium, run it with
 * nice -n 10. Run as root (the test admin session of tools/cadcraft-test/admin.php). Results go to docs/results/0.11/cad-11-ors.json.
 *   node public_html/assets/apps/cadcraft/0.14.2/test/browser-ors.mjs [--row ORS.3[,ORS.5…]] [--shots dir] [--build lab|use]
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
await ctx.addCookies([{ name: admin.name, value: admin.value, domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true }]);
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-autofocus', 'off'); } catch { /* private window */ } });
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
let problems = [];
page.on('console', (m) => { if (m.type() === 'error' && !/429|Too Many/.test(m.text())) problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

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
const L = (x1, y1, x2, y2, o = {}) => ({ type: 'line', layer: '0', x1, y1, x2, y2, ...o });


await fresh();
await cc(() => { window.cadcraft.doc.meta.units = 'millimeters'; });
await type('ANNOSCALE'); await type('1:50'); await wait(300);
console.log('annoscale', await cc(() => window.cadcraft.doc.meta.annoScale));
// ---- 1: text style Notes, height 2.5, Annotative
await type('STYLE'); await page.waitForSelector('[data-text-style]');
await page.click('[data-ts-act="new"]'); await page.fill('[data-ts-input]', 'Notes'); await page.click('[data-ts-ok]'); await wait(200);
await page.fill('[data-ts-height]', '2.5'); await page.dispatchEvent('[data-ts-height]', 'change'); await wait(150);
await page.check('[data-ts-ann]'); await wait(200);
ok(await cc(() => window.cadcraft.doc.textStyles.get('Notes')?.ann === true), 'text style Notes is annotative', await cc(() => JSON.stringify([...window.cadcraft.doc.textStyles])));
ok(await page.locator('[data-ts-name="Notes"] [data-ts-ann-mark]').count() === 1, '4: the list marks Notes');
await shot('mw568-textstyle');
await page.click('[data-ts-close]'); await wait(300);
await type('TEXT'); await clickAt(0, 0); await wait(200); console.log('after point:', await lastLines(3));
await type(''); console.log(await lastLines(3)); await type('Hello'); await type(''); await wait(300);
let es = await ents(); let tx = es.find((e) => e.type === 'text');
console.log(JSON.stringify(tx));
ok(!!tx && tx.ann === true && tx.as === 50 && Math.abs(tx.h - 125) < 1e-6 && tx.style === 'Notes', '1: TEXT in Notes is annotative at 1:50, height 125', JSON.stringify(tx));
await esc(); await clickAt(10, 60); await wait(500);
console.log('sel', JSON.stringify(await selection()));
const ptxt = await cc(() => document.body.innerText);
ok(/2\.5 mm at 1:50/.test(ptxt), '1: Properties shows "2.5 mm at 1:50"');
await shot('mw568-props');
await type('ANNOSCALE'); await type('1:100'); await wait(300);
tx = (await ents()).find((e) => e.type === 'text');
ok(tx && Math.abs(tx.h - 250) < 1e-6, '1: ANNOSCALE 1:100 doubles the height', tx && tx.h);
// ---- 2: dimension style
await type('DIMSTYLE'); await page.waitForSelector('[data-dimstyle]');
await page.click('[data-ds-act="new"]'); await page.fill('[data-ds-input]', 'Ann'); await page.click('[data-ds-ok]'); await wait(200);
await page.check('[data-ds-ann]'); await wait(200);
ok(await page.locator('[data-ds-name="Ann"] [data-ds-ann-mark]').count() === 1, '4: dim list marks Ann');
await page.click('[data-ds-act="current"]'); await wait(200);
await shot('mw568-dimstyle');
await page.click('[data-ds-close]'); await wait(300);
await esc(); await type('DIMLINEAR'); await type('0,300'); await type('500,300'); await type('250,400'); await wait(300);
console.log(await lastLines(3)); await esc();
let dm = (await ents()).find((e) => e.type === 'dim');
ok(!!dm && dm.ann === true && dm.dimstyle === 'Ann', '2: a new linear dimension is annotative', JSON.stringify(dm && { ann: dm.ann, as: dm.as, ds: dm.dimstyle, k: dm.kind }));
// ---- 3: style in use by three texts
await cc(() => { const d = window.cadcraft.doc; d.change('fx', () => { d.setStyle('textStyles', 'Three', { font: '', h: 0, wf: 1, obl: 0 }); for (let i = 0; i < 3; i++) d.add({ type: 'text', layer: '0', x: i * 400, y: 700, h: 100, s: 't' + i, wf: 1, style: 'Three' }); }); });
await esc(); await type('STYLE'); await page.waitForSelector('[data-text-style]');
await page.click('[data-ts-name="Three"]'); await wait(150);
await page.check('[data-ts-ann]'); await wait(200);
ok((await page.locator('[data-ts-ann-ask]').textContent()).includes('3 objects'), '3: the question names 3 objects', await page.locator('[data-ts-ann-ask]').textContent());
await shot('mw568-ask');
await page.click('[data-ts-ann-yes]'); await wait(300);
const nAnn = () => cc(() => window.cadcraft.doc.all().filter((e) => e.style === 'Three' && e.ann).length);
ok(await nAnn() === 3, '3: Yes makes the three annotative');
await page.click('[data-ts-close]'); await wait(300);
const before = await cc(() => window.cadcraft.doc.undoStack.length);
await type('U'); await wait(300);
ok(await nAnn() === 0, '3: one Undo puts them back', await nAnn() + ' undo depth ' + before + '→' + await cc(() => window.cadcraft.doc.undoStack.length));
// ---- 5: save, reload
const dump = await cc(() => { const d = window.cadcraft.doc; return { t: [...d.textStyles].map(([n, v]) => [n, !!v.ann]), d: [...d.dimStyles].map(([n, v]) => [n, !!v.ann]) }; });
console.log(JSON.stringify(dump));
console.log('PROBLEMS', JSON.stringify(problems.slice(0, 5)));
console.log(rowFail ? 'FAILED ' + fails.join(' ;; ') : 'ALL OK ' + rowPass);
await browser.close();
process.exit(rowFail ? 1 : 0);
