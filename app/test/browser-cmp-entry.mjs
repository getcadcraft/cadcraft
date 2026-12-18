#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-cmp-entry.mjs — 0.12 comparison build, lane "entry": ORS2.15 (fixed length extension lines), ORS2.7 (a decimal comma for typed
 * values) and ORS2.11 (extended data: XDLIST, XDATA, REGAPP and LISP) in the real page. Same harness as browser-ors.mjs: one fresh load of
 * /lab/cadcraft per row, commands typed into the command line, objects picked by clicking where they are drawn, results read back from the
 * drawing and, for ORS2.15, from the pixels of the canvas. Run as root, one Chromium at a time:
 *   flock /var/lock/cmp-browser.lock nice -n 10 node public_html/assets/apps/cadcraft/0.15.1/test/browser-cmp-entry.mjs [--row ORS2.15[,ORS2.7,ORS2.11]] [--shots dir]
 * Results go to docs/results/0.12/cmp-entry.json.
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
const HELP_DIM = fs.readFileSync(path.join(APP, 'help/dimension-settings.md'), 'utf8');
const HELP_COORD = fs.readFileSync(path.join(APP, 'help/coordinate-entry.md'), 'utf8');
const HELP_LISP = fs.readFileSync(path.join(APP, 'help/run-lisp.md'), 'utf8');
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
/** Dark pixels (a drawn line, not the faint grid) in a box of r screen pixels around a world point. */
const dark = (x, y, r = 2) => cc(([x, y, r]) => {
  const c = document.querySelector('[data-base]'); const g = c.getContext('2d'); const dpr = c.width / c.getBoundingClientRect().width;
  const s = window.cadcraft.view.toScreen(x, y);
  const d = g.getImageData(Math.round((s.x - r) * dpr), Math.round((s.y - r) * dpr), Math.round(2 * r * dpr), Math.round(2 * r * dpr)).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 500) n++;
  return n;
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

// ---- the rows --------------------------------------------------------------------------------------------------------------------
const setRadio = (name, value) => cc(([n, v]) => { const r = document.querySelector('input[name="' + n + '"][value="' + v + '"]'); if (!r) return false; r.click(); return true; }, [name, value]);
const ROWS = {
  async 'ORS2.15'() {
    // the same dimension twice: the offset rule (extension lines start near the object), then fixed length 3
    await fixture(() => { const d = window.cadcraft.doc; d.change('fixture', () => { d.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 100, y2: 0 }); }); });
    await zoom({ x: -30, y: -20 }, { x: 130, y: 60 });
    await type('DIMLINEAR');
    await type('0,0'); await type('100,0'); await clickAt(50, 25);
    let dims = (await ents()).filter((e) => e.type === 'dim');
    ok(dims.length === 1 && !dims[0].st.fxlon, 'a new dimension has no fixed length by default', JSON.stringify(dims[0]?.st));
    await redraw();
    const inkOff = await dark(0, 8, 2);
    ok(inkOff > 0, 'offset rule: the extension line is drawn near the object (y 8)', JSON.stringify(inkOff));
    await type('DIMFXLON'); await type('1');
    await type('DIMFXL'); await type('4');
    ok(/DIMFXL/.test(await history()), 'DIMFXLON and DIMFXL answer at the command line');
    await type('DIMLINEAR');
    await type('0,0'); await type('100,0'); await clickAt(50, 40);
    dims = (await ents()).filter((e) => e.type === 'dim');
    const fx = dims.find((d) => d.st.fxlon);
    ok(!!fx && fx.st.fxl === 4, 'a new dimension takes the setting: fixed length 4', JSON.stringify(fx?.st));
    await redraw();
    const d30 = await dark(0, 30, 2), d37 = await dark(0, 37, 2);
    ok(d30 === 0 && d37 > 0, 'fixed length: nothing drawn at y 30 (10 under the dimension line), the extension line shows from y 36 up', JSON.stringify([d30, d37]));
    await shot('ors215-fixed');
    // Properties: select the fixed dimension and look for the two fields
    await cc((id) => { window.cadcraft.host.setSelection(new Set([id])); window.dispatchEvent(new Event('resize')); }, fx.id);
    await wait(500);
    const txt = await cc(() => document.body.innerText);
    ok(/Fixed length extension lines/.test(txt) && /Extension line length/.test(txt), 'Properties shows Fixed length extension lines and Extension line length');
    ok(/Fixed length extension lines/.test(HELP_DIM) && helpHas('DIMFXL, DIMFXLON'), 'help: dimension settings and the command reference');
  },
  async 'ORS2.7'() {
    // off by default: 2,5 is x,y
    ok(await cc(() => (JSON.parse(localStorage.getItem('cadcraft.settings') || '{}').decimalComma || 'off') === 'off'), 'the setting is off by default');
    await type('LINE'); await type('2,5'); await type('#9,9'); await enter();
    let l = (await ents()).filter((e) => e.type === 'line');
    ok(l.length === 1 && l[0].x1 === 2 && l[0].y1 === 5 && l[0].x2 === 9, 'off: 2,5 is the point x 2, y 5', JSON.stringify(l[0]));
    ok(await setRadio('ccDecimalComma', 'on'), 'Settings has the Typed decimal comma choice');
    await wait(200);
    ok(await cc(() => JSON.parse(localStorage.getItem('cadcraft.settings') || '{}').decimalComma === 'on'), 'the choice is saved');
    await type('CIRCLE'); await type('0;0'); await type('2,5');
    const c = (await ents()).filter((e) => e.type === 'circle');
    ok(c.length === 1 && c[0].cx === 0 && c[0].cy === 0 && c[0].r === 2.5, 'on: CIRCLE center 0;0, radius 2,5 = 2.5', JSON.stringify(c[0]));
    await type('LINE'); await type('1,5;2,5'); await type('@3,5<90'); await enter();
    l = (await ents()).filter((e) => e.type === 'line');
    const k = l.find((e) => e.x1 === 1.5);
    ok(!!k && k.y1 === 2.5 && Math.abs(k.x2 - 1.5) < 1e-9 && Math.abs(k.y2 - 6) < 1e-9, 'on: LINE from 1,5;2,5 to @3,5<90 (3.5 straight up)', JSON.stringify(k));
    // dynamic input: type the X value, Tab, type Y, Enter
    await cc(() => { window.cadcraft.host.setSelection(new Set()); });
    await page.click('[data-cmd-input]'); await page.keyboard.press('F12'); await wait(200);   // cursor boxes on
    await type('POINT');
    await hover(20, 20);   // the cursor boxes follow the pointer: it has to be over the drawing
    await page.click('[data-cmd-input]');
    await page.keyboard.type('7,5');
    await page.keyboard.press('Tab');
    await page.keyboard.type('8,25');
    await page.keyboard.press('Enter'); await wait(200);
    const p = (await ents()).find((e) => e.type === 'point');
    ok(!!p && p.x === 7.5 && Math.abs(p.y - 8.25) < 1e-9, 'on: the cursor boxes: 7,5 then Tab then 8,25 is the point (7.5, 8.25)', JSON.stringify(p));
    ok(await setRadio('ccDecimalComma', 'off'), 'switched off again');
    await page.click('[data-cmd-input]'); await page.keyboard.press('F12'); await wait(150);   // cursor boxes off again (the page keeps it for the next load)
    ok(/## A decimal comma/.test(HELP_COORD), 'help: Coordinate and distance entry explains the rule');
  },
  async 'ORS2.11'() {
    await type('LINE'); await type('0,0'); await type('50,0'); await enter();
    await type('REGAPP'); await type('MYAPP');
    ok(/Registered application MYAPP/.test(await history()), 'REGAPP registers a name');
    await type('XDATA');
    await clickAt(25, 0); await enter();
    await type('MYAPP'); await type('A');
    await type('S'); await type('hello world');
    await type('R'); await type('2.5');
    await type('I'); await type('7');
    await type('B'); await type('S'); await type('inside'); await type('E');
    await type('D');
    let e = (await ents()).find((o) => o.type === 'line');
    ok(!!e?.xd?.MYAPP && e.xd.MYAPP.length === 6 && e.xd.MYAPP[0][1] === 'hello world' && e.xd.MYAPP[1][1] === 2.5, 'XDATA Add: text, real, integer and a braced group', JSON.stringify(e?.xd));
    await cc(() => { window.cadcraft.host.setSelection(new Set()); });
    await type('XDLIST');
    await clickAt(25, 0); await enter();
    const h = await history();
    ok(/Application MYAPP: 6 items/.test(h) && /1000 text: hello world/.test(h) && /1040 real: 2\.5/.test(h), 'XDLIST shows them', await lastLines(8));
    await type('(+ 1 2)');
    for (let i = 0; i < 40 && !/(^|\s)3(\s|$)/.test((await lastLines(2)).replace(/\|/g, ' ')); i++) await wait(250);   // the LISP engine loads on first use
    await type('(setq en (entlast))');
    await type('(entget en \'("MYAPP"))');
    const h2 = await history();
    ok(/\(-3 \("MYAPP" \(1000 \. "hello world"\)/.test(h2), 'LISP: entget with the application name returns the -3 group', await lastLines(3));
    await type('(entmod (append (entget en) (list (list -3 (list "MYAPP" (cons 1000 "from lisp"))))))');
    e = (await ents()).find((o) => o.type === 'line');
    ok(e?.xd?.MYAPP?.length === 1 && e.xd.MYAPP[0][1] === 'from lisp', 'LISP: entmod writes the -3 group', JSON.stringify(e?.xd));
    await type('(list (xdroom en) (xdsize (list "MYAPP" (cons 1000 "x"))))');
    ok(/\(\d{4,5} \d+\)/.test(await lastLines(2)), 'LISP: xdroom and xdsize', await lastLines(2));
    await type('U');
    ok(['XDLIST', 'XDATA', 'REGAPP'].every(helpHas) && /## Extended data/.test(HELP_LISP), 'help: the three commands and the LISP section');
    await shot('ors211');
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
const out = path.join(REPO, 'docs/results/0.12/cmp-entry.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
let all = {};
try { all = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* first run */ }
Object.assign(all, results);
fs.writeFileSync(out, JSON.stringify(all, null, 2) + '\n');
console.log('\n' + Object.entries(results).map(([r, v]) => `${r}: ${v.pass} passed, ${v.fail} failed`).join('\n'));
process.exit(Object.values(results).some((v) => v.fail) ? 1 : 0);
