#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-cmp-curves.mjs — 0.12 comparison build, lane curves: ORS2.4 (a spline as a polyline of arcs), DC.122 (CONIC) and DC.131 (TWEEN)
 * in the real /lab/cadcraft page. Commands are typed into the command line, points are clicked where they are drawn, grips are dragged,
 * Save and Open go through the page's own save and file input; the result is read back from the drawing and from the screen's pixels.
 * Harness as test/browser-ors.mjs. Run as root (the test admin session of tools/cadcraft-test/admin.php):
 *   flock /var/lock/cmp-browser.lock nice -n 10 node public_html/assets/apps/cadcraft/0.14.2/test/browser-cmp-curves.mjs [--row ORS2.4[,DC.122,DC.131]] [--shots dir]
 * Results go to docs/results/0.12/cmp-curves-cadcraft.json.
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

const NODE = (f) => import(path.join(APP, f));
const SPL = await NODE('spline.js'), ARC = await NODE('splarcs.js'), CON = await NODE('conic.js');
const near = (a, b, t = 1e-6) => Math.abs(a - b) <= t;
const TMP = path.join(REPO, 'tmp/cmp-curves');
fs.mkdirSync(TMP, { recursive: true });
/** Save in a format through the page's own save, then open that file in a new drawing: the entities that come back. */
const roundTrip = async (format) => {
  const [dl] = await Promise.all([page.waitForEvent('download'), cc((f) => window.cadcraft.host.saveFile(f), format)]);
  const file = path.join(TMP, 'rt-' + Date.now() + '.' + (format.startsWith('dxf') ? 'dxf' : format));
  await dl.saveAs(file);
  const bytes = fs.readFileSync(file);
  await type('NEW'); await wait(900);
  await page.setInputFiles('[data-file]', file);
  await page.waitForFunction(() => window.cadcraft.doc.all().length > 0, null, { timeout: 20000 });
  await wait(600);
  return { bytes, ents: await ents() };
};

/** Put drawing objects (as read back from the page) into a new drawing. */
const put = (list) => cc((list) => { const d = window.cadcraft.doc; d.change('put', () => { for (const e of list) { const { id, ...rest } = e; d.add(rest); } }); }, list);

const ROWS = {
  async 'ORS2.4'() {
    await zoom({ x: -60, y: -40 }, { x: 110, y: 40 });
    await type('SPLINE');
    for (const p of ['0,0', '10,8', '20,-3', '35,5', '50,0']) await type(p);
    await enter(); await enter(); await enter();
    let e = await ents();
    ok(e.length === 1 && e[0].type === 'spline', 'SPLINE through five points: one spline', JSON.stringify(e.map((x) => x.type)));
    const spl = e[0];
    await zoom({ x: -60, y: -40 }, { x: 110, y: 40 });
    await clickAt(10, 8);
    ok((await selection()).length === 1, 'the spline is picked by clicking it');
    // PLINECONVERTMODE is 0 (lines) until changed: today's behaviour
    await type('SPLINEDIT'); await type('P'); await type('6');
    e = await ents();
    ok(e.length === 1 && e[0].type === 'poly' && e[0].pts.every((p) => !p.b) && e[0].pts.length === 4 * 6 + 1, 'mode 0 (the default): 6 short lines per span as before, no arcs', JSON.stringify(e.map((x) => [x.type, x.pts?.length])));
    await type('U');
    ok((await ents())[0]?.type === 'spline', 'undo brings the spline back');
    await type('PLINECONVERTMODE'); await type('1');
    ok(/arcs/i.test(await lastLines(2)), 'PLINECONVERTMODE 1 says it', await lastLines(2));
    await clickAt(10, 8);
    await type('SPLINEDIT'); await type('P');
    ok(/Tolerance/i.test(await cc(() => document.querySelector('[data-prompt]')?.textContent || document.body.innerText)), 'the prompt now asks for a tolerance');
    await type('0.01');
    e = await ents();
    const pl = e[0];
    ok(e.length === 1 && pl.type === 'poly' && pl.pts.some((p) => Math.abs(p.b) > 1e-6), 'Convert in arcs mode: one polyline with arc segments (bulges)', JSON.stringify(e.map((x) => [x.type, x.pts?.length])));
    const lines = SPL.polyline(spl, 99).length;
    ok(pl.pts.length * 2 < lines && pl.pts.length < 60, 'far fewer vertices than the lines mode needs (' + pl.pts.length + ' against ' + lines + ' at 99 per span)');
    // the polyline against the spline, measured here with the same engine the page runs
    const segs = [];
    for (let i = 0; i + 1 < pl.pts.length; i++) segs.push({ a: pl.pts[i], b: pl.pts[i + 1], bulge: pl.pts[i].b || 0 });
    const dev = ARC.deviation(spl, segs);
    ok(dev.max <= 0.01, 'the drawn polyline is within the tolerance 0.01 of the spline (largest distance ' + dev.max.toExponential(2) + ')');
    let tangents = 0;
    for (let i = 0; i + 1 < segs.length; i++) { const a = ARC.segTangents(segs[i]).end, b = ARC.segTangents(segs[i + 1]).start; tangents = Math.max(tangents, Math.abs(Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y))); }
    ok(tangents < 1e-5, 'tangent continuity at every join (worst angle ' + tangents.toExponential(1) + ' rad)');
    await redraw();
    ok((await ink(10, 8)).n > 0 && (await ink(35, 5)).n > 0, 'it is drawn on the screen along the curve (ink at two of its points)');
    await shot('ors24-arcs');
    await type('U');
    // PEDIT on a spline, the A option from the lines mode, a closed spline
    await type('PLINECONVERTMODE'); await type('0');
    await clickAt(10, 8);
    await type('PEDIT'); await type('Y'); await type('A');
    ok(/Tolerance/i.test(await cc(() => document.body.innerText)), 'PEDIT: typing A at the precision prompt switches to arcs and asks for a tolerance');
    await type('0.02'); await type('X');
    e = await ents();
    ok(e.length === 1 && e[0].type === 'poly' && e[0].pts.some((p) => Math.abs(p.b) > 1e-6), 'PEDIT on a spline in arcs mode: a polyline with bulges', JSON.stringify(e.map((x) => [x.type, x.pts?.length])));
    await type('U');
    await type('PLINECONVERTTOL'); await type('0.25');
    ok(/0\.25/.test(await lastLines(2)), 'PLINECONVERTTOL sets the tolerance', await lastLines(2));
    await type('PLINECONVERTTOL'); await type('0');
    ok(['PLINECONVERTMODE', 'PLINECONVERTTOL'].every(helpHas), 'help: PLINECONVERTMODE and PLINECONVERTTOL in the command reference');
    await esc();
  },
  async 'DC.122'() {
    await zoom({ x: -50, y: -40 }, { x: 350, y: 160 });
    await type('CONIC');
    await clickAt(0, 0); await clickAt(100, 0); await clickAt(50, 100);
    await type('R'); await type('0.3'); await enter();
    let e = await ents();
    let c = CON.conicOf(e[0]);
    ok(e.length === 1 && e[0].type === 'spline' && c && near(c.rho, 0.3) && c.kind === 'ellipse', 'CONIC: start, end, apex, rho 0.3: one spline that is an ellipse piece', JSON.stringify(e.map((x) => [x.type, x.degree, x.ctrl?.length, x.weights])));
    ok(c && e[0].degree === 2 && e[0].ctrl.length === 3 && near(e[0].weights[1], 0.3 / 0.7, 1e-9), 'degree 2, three control points, weights 1, 0.4286, 1 (w = rho / (1 − rho))');
    ok(/ellipse, rho 0\.3/.test(await lastLines(2)), 'the line says the kind and rho', await lastLines(2));
    await redraw();
    ok((await ink(50, 30)).n > 0, 'it is drawn: ink at the shoulder of the curve');
    await shot('dc122-conic');
    // the second one: through a point
    await type('CONIC');
    await clickAt(150, 0); await clickAt(250, 0); await clickAt(200, 100);
    await clickAt(200, 52);
    e = await ents();
    const e2 = e[1], c2 = e2 && CON.conicOf(e2);
    let near2 = Infinity; if (e2) for (let i = 0; i <= 4000; i++) { const p = SPL.pointAt(e2, i / 4000 * SPL.domain(e2)[1]); near2 = Math.min(near2, Math.hypot(p.x - 200, p.y - 52)); }
    ok(c2 && near2 < 1.5, 'CONIC through a clicked point: the curve passes through it (' + near2.toFixed(2) + ' units off, a pixel is about 0.4)', String(near2));
    // Properties and grips
    await esc();
    await clickAt(50, 30);
    await wait(400);
    const txt = await cc(() => document.body.innerText);
    ok(/Conic arc/.test(txt) && /ellipse/.test(txt), 'Properties shows a Conic arc section with its kind (ellipse)');
    const rhoRow = await cc(() => { const r = [...document.querySelectorAll('[data-prop], .props-row, tr, li, div')].find((x) => /^Rho\b/.test((x.textContent || '').trim()) && x.querySelector('input')); return r ? r.querySelector('input').value : null; });
    ok(rhoRow !== null && near(parseFloat(rhoRow), 0.3, 0.01), 'and rho (0.3)', String(rhoRow));
    const first = (await ents())[0];
    await drag({ x: 50, y: 30 }, { x: 50, y: 62 });
    await redraw();
    const moved = CON.conicOf((await ents())[0]);
    ok(moved && moved.rho > 0.5 && moved.kind === 'hyperbola' && near(moved.p0.x, 0, 1e-3) && near(moved.apex.y, 100, 1e-3), 'dragging the rho grip (on the curve) up changes rho to ' + (moved ? moved.rho.toFixed(3) : '?') + ': a hyperbola piece, same three points', JSON.stringify(moved));
    await type('U');
    ok(near(CON.conicOf((await ents())[0])?.rho, 0.3, 1e-9), 'undo puts rho back');
    void first;
    await clickAt(50, 30);
    await drag({ x: 50, y: 100 }, { x: 50, y: 130 });
    const ap = CON.conicOf((await ents())[0]);
    ok(ap && near(ap.apex.y, 130, 1.5) && near(ap.rho, 0.3, 1e-9), 'dragging the apex grip moves the apex and keeps rho', JSON.stringify(ap && [ap.apex, ap.rho]));
    // files
    const wantEnts = await ents();
    const want = wantEnts.map((x) => CON.conicOf(x));
    await esc();
    const dx = await roundTrip('dxf2000');
    const text = dx.bytes.toString('utf8');
    ok(/AcDbSpline/.test(text) && (text.match(/AcDbSpline/g) || []).length === 2, 'DXF: saved as two SPLINE entities');
    const back = dx.ents.map((x) => CON.conicOf(x));
    ok(back.length === 2 && back.every((b, i) => b && near(b.rho, want[i].rho, 1e-6) && near(b.apex.y, want[i].apex.y, 1e-6)), 'opened again: both are conic arcs with the same rho and points', JSON.stringify(back.map((b) => b && b.rho)));
    await esc();
    await type('NEW'); await wait(900);
    await put(await Promise.resolve(wantEnts));
    const dw = await roundTrip('dwg');
    ok(dw.bytes.subarray(0, 4).toString() === 'AC10', 'DWG saved', dw.bytes.subarray(0, 6).toString());
    const back2 = dw.ents.map((x) => CON.conicOf(x));
    ok(back2.length === 2 && back2.every((b, i) => b && near(b.rho, want[i].rho, 1e-6)), 'DWG opened again: both are conic arcs', JSON.stringify(back2.map((b) => b && b.rho)));
    ok(['CONIC'].every(helpHas), 'help: CONIC in the command reference');
    await esc();
  },
  async 'DC.131'() {
    await zoom({ x: -150, y: -150 }, { x: 150, y: 150 });
    await fixture(() => { const d = window.cadcraft.doc; d.change('fixture', () => { d.add({ type: 'circle', layer: '0', cx: 0, cy: 0, r: 50 }); d.add({ type: 'circle', layer: '0', cx: 0, cy: 0, r: 100 }); }); });
    await type('TWEEN');
    await clickAt(50, 0); await clickAt(100, 0);
    ok(/Number of curves in between/.test(await cc(() => document.body.innerText)), 'TWEEN asks for the number of curves in between after the two picks');
    await type('2');
    let e = await ents();
    const sp = e.filter((x) => x.type === 'spline');
    ok(sp.length === 2 && e.length === 4, 'two circles picked, two splines made, the circles stay', JSON.stringify(e.map((x) => x.type)));
    const rad = sp.map((s) => { const [a, b] = SPL.domain(s); let lo = 1e9, hi = 0; for (let i = 0; i <= 100; i++) { const p = SPL.pointAt(s, a + (b - a) * i / 100); const r = Math.hypot(p.x, p.y); lo = Math.min(lo, r); hi = Math.max(hi, r); } return [lo, hi]; }).sort((p, q) => p[0] - q[0]);
    ok(near(rad[0][0], 66.6667, 1e-3) && near(rad[0][1], 66.6667, 1e-3) && near(rad[1][0], 83.3333, 1e-3) && near(rad[1][1], 83.3333, 1e-3), 'circles of radius 66.67 and 83.33, exact: ' + rad.map((r) => r.map((v) => v.toFixed(4)).join('-')).join(' and '));
    await redraw();
    ok((await ink(66.667, 0)).n > 0 && (await ink(0, 83.333)).n > 0, 'they are drawn between the circles');
    await shot('dc131-circles');
    ok(/made 2 curves in between, matched by parameter/.test(await lastLines(2)), 'the line says how many and how', await lastLines(2));
    await type('U');
    ok((await ents()).length === 2, 'one U takes both away');
    // by length, a spline and a line, a layer
    await fixture(() => { const d = window.cadcraft.doc; d.change('f2', () => { d.addLayer({ name: 'SHAPE', color: 3 }); d.add({ type: 'line', layer: 'SHAPE', color: 5, x1: -100, y1: 120, x2: 100, y2: 120 }); }); });
    await type('TWEEN');
    await clickAt(0, 120); await clickAt(100, 0);
    await type('M'); await type('L'); await type('3');
    e = await ents();
    const made = e.filter((x) => x.type === 'spline');
    ok(made.length === 3 && made.every((x) => x.layer === 'SHAPE' && x.color === 5), 'Match › Length: three splines, on the first curve\'s layer and color', JSON.stringify(made.map((x) => [x.layer, x.color])));
    ok(/arc length/.test(await lastLines(3)), 'the line says arc length', await lastLines(3));
    await type('U');
    await type('TWEEN'); await clickAt(50, 0); await clickAt(50, 0);
    ok(/different curve/i.test(await lastLines(3)), 'the same curve twice is asked again');
    await esc();
    await esc();
    // files: tween two circles, save, open
    await type('TWEEN'); await clickAt(50, 0); await clickAt(100, 0); await type('2');
    const want = (await ents()).filter((x) => x.type === 'spline');
    ok(want.length === 2, 'two splines to save');
    const same = (a, b) => { const [a0, a1] = SPL.domain(a), [b0, b1] = SPL.domain(b); for (let i = 0; i <= 50; i++) { const p = SPL.pointAt(a, a0 + (a1 - a0) * i / 50), q = SPL.pointAt(b, b0 + (b1 - b0) * i / 50); if (Math.hypot(p.x - q.x, p.y - q.y) > 1e-4) return false; } return true; };
    for (const f of ['dxf2000', 'dwg']) {
      await esc();
      await type('NEW'); await wait(900);
      await put(want);
      const rt = await roundTrip(f);
      const got = rt.ents.filter((x) => x.type === 'spline');
      ok(got.length === 2 && got.every((g) => want.some((w) => same(g, w))), f.replace('2000', ' 2000').toUpperCase() + ': the two curves in between come back as the same splines', JSON.stringify(rt.ents.map((x) => x.type)));
      await esc();
    }
    ok(helpHas('TWEEN'), 'help: TWEEN in the command reference');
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
const out = path.join(REPO, 'docs/results/0.12/cmp-curves-cadcraft.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
let all = {};
try { all = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* first run */ }
Object.assign(all, results);
fs.writeFileSync(out, JSON.stringify(all, null, 2) + '\n');
console.log('\n' + Object.entries(results).map(([r, v]) => `${r}: ${v.pass} passed, ${v.fail} failed`).join('\n'));
process.exit(Object.values(results).some((v) => v.fail) ? 1 : 0);
