#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-cmp-select.mjs — 0.12 comparison build, lane select: the click-through in the real lab page (/lab/cadcraft) for ORS3.5, ORS2.8, ORS2.6,
 * ORS2.2, ORS.4 and ORS2.5. Harness copied from browser-ors.mjs (admin test session, host mapping, localStorage flags).
 * Run ONLY as: flock /var/lock/cmp-browser.lock nice -n 10 node <this file> [--row ORS3.5[,ORS2.8…]] [--shots dir]
 * Results go to docs/results/0.12/cmp-select.json.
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
const L = (x1, y1, x2, y2, o = {}) => ({ type: 'line', layer: '0', x1, y1, x2, y2, ...o });

const ROWS = {

  async 'ORS3.5'() {
    await fixture(() => { const d = window.cadcraft.doc; d.change('fixture', () => {
      d.add({ type: 'line', layer: '0', x1: 40, y1: 20, x2: 60, y2: 20 });        // inside the triangle
      d.add({ type: 'line', layer: '0', x1: -20, y1: 10, x2: 50, y2: 10 });       // crosses its left side
      d.add({ type: 'line', layer: '0', x1: 200, y1: 0, x2: 260, y2: 40 });       // far away
      d.add({ type: 'line', layer: '0', x1: 300, y1: 0, x2: 360, y2: 60 });       // two crossing lines for the list
      d.add({ type: 'line', layer: '0', x1: 300, y1: 60, x2: 360, y2: 0 });
    }); });
    await zoom({ x: -60, y: -40 }, { x: 400, y: 120 });
    await redraw();
    const ids = (await ents()).map((e) => e.id);
    // WP: window polygon at the Erase prompt
    await type('ERASE');
    await type('WP');
    await clickAt(0, 0); await clickAt(100, 0); await clickAt(50, 90);
    await enter();
    let sel = await selection();
    ok(sel.length === 1 && sel[0] === ids[0], 'WP at Select objects: only the line wholly inside the polygon is selected', JSON.stringify(sel));
    await type('R');
    await type('WP');
    await clickAt(0, 0); await clickAt(100, 0); await clickAt(50, 90);
    await enter();
    ok((await selection()).length === 0, 'R then WP takes it out again');
    await type('A');
    await type('CP');
    await clickAt(0, 0); await clickAt(100, 0); await clickAt(50, 90);
    await enter();
    sel = await selection();
    ok(sel.length === 2 && sel.includes(ids[0]) && sel.includes(ids[1]) && !sel.includes(ids[2]), 'CP: the line it crosses is selected too', JSON.stringify(sel));
    await shot('ors35-cp');
    await esc();
    // STRETCH with a crossing polygon
    await type('STRETCH');
    await type('CP');
    await clickAt(45, 5); await clickAt(120, 5); await clickAt(120, 40); await clickAt(45, 40);
    await enter(); await enter();
    await type('0,0'); await type('10,0');
    const e2 = await ents();
    const a = e2.find((e) => e.id === ids[0]), b = e2.find((e) => e.id === ids[1]);
    ok(Math.abs(Math.min(a.x1, a.x2) - 40) < 1e-6 && Math.abs(Math.max(a.x1, a.x2) - 70) < 1e-6, 'STRETCH CP: the line crossing the polygon is lengthened by its end inside', JSON.stringify(a));
    ok(Math.abs(Math.max(b.x1, b.x2) - 60) < 1e-6 && Math.abs(Math.min(b.x1, b.x2) + 20) < 1e-6, 'STRETCH CP: the line whose end is inside is stretched, its other end stays', JSON.stringify(b));
    await type('U');
    // selection cycling: off by default, no list
    await esc();
    await clickAt(330, 30);
    ok(!(await page.$('.cc-cyclelist')), 'default (Tab only): a click on two crossing lines opens no list');
    await esc();
    await cc(() => { const s = JSON.parse(localStorage.getItem('cadcraft.settings') || '{}'); s.cycleList = 'list'; localStorage.setItem('cadcraft.settings', JSON.stringify(s)); });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.host);
    await wait(400); await esc();
    await fixture(() => { const d = window.cadcraft.doc; d.change('fixture', () => { d.add({ type: 'line', layer: '0', x1: 300, y1: 0, x2: 360, y2: 60 }); d.add({ type: 'line', layer: '0', x1: 300, y1: 60, x2: 360, y2: 0 }); }); });
    await zoom({ x: -60, y: -40 }, { x: 400, y: 120 });
    await redraw();
    const two = (await ents()).slice(-2).map((e) => e.id);
    await clickAt(330, 30);
    const list = await page.$('.cc-cyclelist');
    ok(!!list, 'with List on: a click where two lines cross opens a list at the pointer');
    if (list) {
      const rows = await page.$$eval('.cc-cyclelist button', (bs) => bs.map((b) => b.textContent));
      ok(rows.length === 2 && rows.every((r) => /line/i.test(r)), 'the list names both objects', JSON.stringify(rows));
      await shot('ors35-list');
      await page.keyboard.press('Tab');
      await wait(100);
      await page.keyboard.press('Enter');
      await wait(200);
      const picked = await selection();
      ok(picked.length === 1 && two.includes(picked[0]), 'Tab moves down the list, Enter picks that object', JSON.stringify(picked));
      ok(!(await page.$('.cc-cyclelist')), 'the list closes after the pick');
      const first = picked[0];
      await esc();
      await clickAt(330, 30);
      await page.keyboard.press('Escape');
      await wait(150);
      ok(!(await page.$('.cc-cyclelist')) && (await selection()).length === 0, 'Escape closes the list without picking');
    }
    ok(['WP', 'CP'].every((k) => fs.readFileSync(path.join(APP, 'help/commands.md'), 'utf8').includes(k)), 'help mentions WP and CP');
    const nb = fs.readFileSync(path.join(APP, 'help/not-built-yet.md'), 'utf8');
    ok(!/Window polygon and crossing polygon selection/.test(nb) && !/STRETCH\}\} with a crossing polygon/.test(nb) && /Saved selection filters/.test(nb), 'not-built-yet no longer lists polygon selection or STRETCH with a crossing polygon');
  },

  async 'ORS2.6'() {
    await fixture(() => { const d = window.cadcraft.doc; d.change('fixture', () => {
      d.add({ type: 'hatch', layer: '0', color: 1, solid: true, loops: [[0, 0, 100, 0, 100, 100, 0, 100]] });
      d.add({ type: 'poly', layer: '0', color: 5, closed: false, w: 12, pts: [{ x: 150, y: 50, b: 0 }, { x: 250, y: 50, b: 0 }] });
    }); });
    await zoom({ x: -40, y: -40 }, { x: 300, y: 140 });
    await redraw();
    const inkOn = await ink(50, 50, 3), wideOn = await ink(200, 50, 2);
    ok(inkOn.n > 30 && wideOn.n > 10, 'fills on: the solid hatch and the wide polyline are painted', JSON.stringify({ inkOn: inkOn.n, wideOn: wideOn.n }));
    await shot('ors26-on');
    await type('FILL');
    await type('OFF');
    await redraw();
    const inkOff = await ink(50, 50, 3), edge = await ink(0, 50, 2), wideMid = await ink(200, 50, 2), wideEdge = await ink(200, 56, 2);
    ok(inkOff.n < inkOn.n / 2 && inkOff.n < 20, 'FILL off: the inside of the solid hatch is empty (only the faint grid is left)', JSON.stringify({ off: inkOff, on: inkOn.n }));
    ok(edge.n > 0, 'FILL off: its outline is drawn', JSON.stringify(edge));
    ok(wideMid.n < wideOn.n / 2 && wideEdge.n > 0, 'FILL off: the wide polyline shows its edges, not the fill', JSON.stringify({ wideOn: wideOn.n, wideMid: wideMid.n, wideEdge: wideEdge.n }));
    await shot('ors26-off');
    await clickAt(50, 50);
    ok((await selection()).length === 0, 'FILL off: a click inside the empty outline picks nothing');
    await clickAt(0, 50);
    ok((await selection()).length === 1, 'FILL off: a click on the outline picks the hatch');
    await esc();
    ok(/Fills are off/.test(await history()), 'the command line says fills are off');
    ok(await cc(() => window.cadcraft.doc.meta.fillmode === 0), 'the setting is on the drawing');
    await type('U');
    await redraw();
    ok((await ink(50, 50, 3)).n > 30, 'one undo: filled again (redraws on change)');
    await type('FILLMODE'); await type('0');
    await redraw();
    ok((await ink(50, 50, 3)).n < inkOn.n / 2, 'FILLMODE 0 does the same');
    ok(['FILL', 'FILLMODE'].every((c) => fs.readFileSync(path.join(APP, 'help/commands.md'), 'utf8').includes('### FILL, FILLMODE')), 'help: FILL and FILLMODE in the command reference');
  },

  async 'ORS2.8'() {
    await fixture(() => { const d = window.cadcraft.doc; d.change('fixture', () => {
      d.addLayer({ name: 'WALLS', color: 3 });
      d.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 50, y2: 0 });
      d.add({ type: 'line', layer: 'WALLS', x1: 0, y1: 10, x2: 50, y2: 10 });
      d.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 50, y2: 0 });        // a copy of the first
      d.add({ type: 'circle', layer: '0', cx: 80, cy: 20, r: 10 });
      d.add({ type: 'text', layer: 'WALLS', x: 0, y: 30, h: 5, rot: 0, s: 'Room', ha: 'left', va: 'baseline' });
      d.add({ type: 'dim', kind: 'aligned', layer: '0', p1: { x: 0, y: -10 }, p2: { x: 50, y: -10 }, loc: { x: 25, y: -20 } });
    }); });
    await zoom({ x: -30, y: -50 }, { x: 120, y: 60 });
    const ids = (await ents()).map((e) => ({ id: e.id, type: e.type }));
    await type('SELLINE');
    let sel = await selection();
    ok(sel.length === 3 && sel.every((id) => ids.find((i) => i.id === id)?.type === 'line'), 'SELLINE typed: the three lines are selected', JSON.stringify(sel));
    ok(/3 added, 3 selected/.test(await lastLines(3)), 'it says how many it added', await lastLines(3));
    await shot('ors28-lines');
    await type('SELTEXT');
    ok((await selection()).length === 4 && /1 added, 4 selected/.test(await lastLines(3)), 'SELTEXT adds the text to the selection and says 1 added', await lastLines(3));
    await type('SELNONE');
    ok((await selection()).length === 0, 'SELNONE clears');
    await type('SELDIM');
    ok((await selection()).length === 1, 'SELDIM');
    await type('SELNONE');
    await type('SELLAYER'); await type('walls');
    ok((await selection()).length === 2, 'SELLAYER, then a typed layer name', JSON.stringify(await selection()));
    await type('SELNONE');
    await type('SELCOLOR'); await clickAt(25, 10);
    ok((await selection()).length >= 2, 'SELCOLOR then a click on an object: all of that color', JSON.stringify(await selection()));
    await type('SELNONE');
    await type('SELDUP');
    sel = await selection();
    ok(sel.length === 1 && sel[0] === ids[2].id, 'SELDUP selects the extra copy, not the first line', JSON.stringify(sel));
    await type('ERASE');
    ok((await ents()).length === 5, 'the next command (ERASE) works on the selection');
    await type('U');
    await type('SELCRV');
    ok((await selection()).length === 1, 'SELCRV: the circle');
    ok(await page.$('[data-edit-menu] [data-cmd="SELLINE"]') !== null, 'SELLINE is a button in the Edit menu');
    ok(['SELLINE', 'SELCRV', 'SELDIM', 'SELTEXT', 'SELCOLOR', 'SELLAYER', 'SELDUP'].every((c) => fs.readFileSync(path.join(APP, 'help/command-map.md'), 'utf8').includes('`' + c + '`')), 'help: the command map lists them');
  },
  async 'ORS2.2'() {
    await fixture(() => { const d = window.cadcraft.doc; d.change('fixture', () => {
      for (const [n, c] of [['A-WALL', 1], ['A-DOOR', 1], ['S-BEAM', 3], ['Notes', 7]]) d.setLayer(n, { color: c });
    }); });
    await wait(300);
    const rows = () => cc(() => [...document.querySelectorAll('[data-layer-list] [data-layer-row]')].map((r) => r.dataset.layerRow));
    ok((await rows()).length >= 5, 'the Layers panel lists every layer to begin with', JSON.stringify(await rows()));
    ok(!!(await page.$('[data-layer-filter-bar] [data-lf-pick]')), 'the panel has a filter drop-down');
    await page.click('[data-layer-filter-bar] [data-lf-edit]');
    await page.fill('[data-layer-filter-bar] [data-lf-name]', 'Architecture');
    await page.fill('[data-layer-filter-bar] [data-lf-pattern]', 'A-*');
    await page.click('[data-layer-filter-bar] [data-lf-save]');
    await wait(300);
    let r = await rows();
    ok(r.length === 2 && r.every((n) => /^A-/.test(n)), 'save a filter on A-*: the panel lists only those', JSON.stringify(r));
    ok(/Architecture/.test(await page.$eval('[data-layer-filter-bar] [data-lf-pick]', (s) => s.value)), 'the filter is the one in use');
    ok(/2 of \d+ layers match/.test(await page.$eval('[data-layer-filter-bar] [data-lf-count]', (e) => e.textContent)), 'it says how many match');
    await cc(() => { const d = window.cadcraft.doc; d.change('new', () => { d.setLayer('A-STAIR', { color: 2 }); d.setLayer('B-OTHER', { color: 2 }); }); });
    await wait(300);
    r = await rows();
    ok(r.length === 3 && r.includes('A-STAIR') && !r.includes('B-OTHER'), 'a new layer that matches joins by itself, one that does not stays out', JSON.stringify(r));
    // the Layer manager shows the same filter
    await type('LAYER');
    await page.waitForSelector('[data-layer-manager]');
    await wait(200);
    const mrows = () => cc(() => [...document.querySelectorAll('[data-layer-manager] [data-lm-row]')].map((x) => x.dataset.lmRow));
    const m = await mrows();
    ok(m.length === 3 && m.every((n) => /^A-/.test(n)), 'the Layer manager lists the same three', JSON.stringify(m));
    await page.selectOption('[data-layer-manager] [data-lf-pick]', '');
    await wait(200);
    ok((await mrows()).length >= 7, 'All layers in the manager lists everything again (and the panel follows)');
    ok((await rows()).length >= 7, 'the panel follows the same choice');
    await page.click('[data-layer-manager] [data-lm-close]');
    await wait(200);
    // a color and state rule
    await page.selectOption('[data-layer-filter-bar] [data-lf-pick]', 'Architecture');
    await page.click('[data-layer-filter-bar] [data-lf-edit]').catch(() => {});
    if (await cc(() => document.querySelector('[data-layer-filter-bar] [data-lf-form]').hidden)) await page.click('[data-layer-filter-bar] [data-lf-edit]');
    await page.fill('[data-layer-filter-bar] [data-lf-name]', 'Red');
    await page.fill('[data-layer-filter-bar] [data-lf-pattern]', '');
    await page.fill('[data-layer-filter-bar] [data-lf-color]', '1');
    await page.click('[data-layer-filter-bar] [data-lf-save]');
    await wait(300);
    r = await rows();
    ok(r.length === 2 && r.includes('A-WALL') && r.includes('A-DOOR'), 'a color rule (1) lists the two red layers', JSON.stringify(r));
    await shot('ors22-red');
    await page.selectOption('[data-layer-filter-bar] [data-lf-state="on"]', 'no');
    await page.click('[data-layer-filter-bar] [data-lf-save]');
    await wait(300);
    ok((await rows()).length === 0, 'red and off: none match yet');
    await cc(() => { const d = window.cadcraft.doc; d.change('off', () => d.setLayer('A-DOOR', { on: false })); });
    await wait(300);
    ok(JSON.stringify(await rows()) === '["A-DOOR"]', 'turn A-DOOR off and it joins the filter by itself', JSON.stringify(await rows()));
    ok(await cc(() => (window.cadcraft.doc.meta.layerFilters || []).length === 2), 'two filters are on the drawing');
    ok(/Layer filters/.test(fs.readFileSync(path.join(APP, 'help/layers.md'), 'utf8')), 'help/layers.md has a section on layer filters');
  },

  async 'ORS.4'() {
    // 1. an undone erase goes back where it was in the order: a fill UNDER a red line, erased and brought back, stays under it
    await fixture(() => { const d = window.cadcraft.doc; d.change('fixture', () => {
      d.add({ type: 'hatch', layer: '0', color: 5, solid: true, loops: [[-100, -50, 100, -50, 100, 50, -100, 50]] });
      d.add({ type: 'line', layer: '0', color: 1, x1: -150, y1: 0, x2: 150, y2: 0, lw: 1 });
      d.add({ type: 'circle', layer: '0', cx: 0, cy: 100, r: 10 });
    }); });
    await zoom({ x: -200, y: -120 }, { x: 200, y: 140 });
    await redraw();
    ok((await redness(0, 0)) > 60, 'the red line is over the blue fill');
    const keys = () => cc(() => [...window.cadcraft.doc.model.keys()]);
    const before = await keys();
    await clickAt(-80, 40); await enter();   // select the fill (its outline is not needed: a click inside picks a solid hatch)
    await type('ERASE');
    ok((await keys()).length === before.length - 1, 'ERASE took the fill', JSON.stringify(await keys()));
    await type('U');
    await redraw();
    ok(JSON.stringify(await keys()) === JSON.stringify(before), 'U brought the fill back in its place in the order', JSON.stringify({ before, after: await keys() }));
    ok((await redness(0, 0)) > 60, 'and the red line is still drawn over it', String(await redness(0, 0)));
    // 2. a file with another program's saved draw order
    const dxf = (table) => ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1015', '0', 'ENDSEC',
      '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'BLOCK_RECORD', '70', '2', '0', 'BLOCK_RECORD', '5', '1F', '100', 'AcDbSymbolTableRecord', '100', 'AcDbBlockTableRecord', '2', '*Model_Space', '0', 'ENDTAB', '0', 'ENDSEC',
      '0', 'SECTION', '2', 'ENTITIES',
      '0', 'SOLID', '5', 'A1', '8', '0', '62', '1', '10', '0', '20', '0', '30', '0', '11', '100', '21', '0', '31', '0', '12', '0', '22', '100', '32', '0', '13', '100', '23', '100', '33', '0',
      '0', 'SOLID', '5', 'A2', '8', '0', '62', '5', '10', '0', '20', '0', '30', '0', '11', '100', '21', '0', '31', '0', '12', '0', '22', '100', '32', '0', '13', '100', '23', '100', '33', '0',
      '0', 'ENDSEC',
      ...(table ? ['0', 'SECTION', '2', 'OBJECTS', '0', 'SORTENTSTABLE', '5', 'C0', '330', 'C1', '100', 'AcDbSortentsTable', '330', '1F', '331', 'A1', '5', 'A9', '331', 'A2', '5', 'A1', '0', 'ENDSEC'] : []),
      '0', 'EOF'].join('\n');
    const dir = path.join(REPO, 'tmp/cmp-select');
    fs.writeFileSync(path.join(dir, 'order-plain.dxf'), dxf(false));
    fs.writeFileSync(path.join(dir, 'order-table.dxf'), dxf(true));
    const openIt = async (f) => { await page.setInputFiles('[data-file]', path.join(dir, f)); await wait(1200); await cc(() => window.cadcraft.host.zoomExtents?.()); await wait(300); await redraw(); };
    await openIt('order-plain.dxf');
    const px = await ink(50, 50, 3);
    ok(px.rgb && px.rgb[2] > px.rgb[0], 'a file with no table: the second solid (blue) is on top', JSON.stringify(px));
    await openIt('order-table.dxf');
    const px2 = await ink(50, 50, 3);
    ok(px2.rgb && px2.rgb[0] > px2.rgb[2], 'the same file with a saved draw order: the first solid (red) is on top', JSON.stringify(px2));
    await shot('ors4-table');
    ok(/another program keeps the draw order|keeps the draw order that program saved/.test(fs.readFileSync(path.join(APP, 'help/commands.md'), 'utf8')), 'help: DRAWORDER says a file keeps another program\'s order and an undone erase goes back in place');
  },

  async 'ORS2.5'() {
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://getcadcraft.com' });
    await fixture(() => { const d = window.cadcraft.doc; d.change('fixture', () => {
      d.add({ type: 'line', layer: '0', color: 1, x1: 0, y1: 0, x2: 100, y2: 0 });
      d.add({ type: 'circle', layer: '0', color: 5, cx: 50, cy: 40, r: 20 });
      d.add({ type: 'text', layer: '0', x: 5, y: 80, h: 6, rot: 0, s: 'Plan', ha: 'left', va: 'baseline' });
    }); });
    await zoom({ x: -20, y: -20 }, { x: 130, y: 100 });
    const supports = await cc(() => ({ api: !!navigator.clipboard?.write, item: typeof ClipboardItem !== 'undefined', svg: typeof ClipboardItem !== 'undefined' && typeof ClipboardItem.supports === 'function' ? ClipboardItem.supports('image/svg+xml') : null, png: typeof ClipboardItem !== 'undefined' && typeof ClipboardItem.supports === 'function' ? ClipboardItem.supports('image/png') : null }));
    console.log('  info the browser: ' + JSON.stringify(supports));
    await type('SELALL');
    await type('COPYCLIP');
    await wait(1500);
    ok(/system clipboard as/.test(await history()), 'the command line says the picture is on the system clipboard too', await lastLines(3));
    const got = await cc(async () => {
      const out = {};
      for (const item of await navigator.clipboard.read()) {
        for (const ty of item.types) { const b = await item.getType(ty); out[ty] = { size: b.size, head: ty === 'image/svg+xml' || ty === 'text/plain' ? (await b.text()).slice(0, 160) : '' }; if (ty === 'image/png') { const u = new Uint8Array(await b.arrayBuffer()); out[ty].magic = [...u.slice(0, 4)].join(','); } }
      }
      return out;
    });
    console.log('  info clipboard: ' + JSON.stringify(got).slice(0, 400));
    ok(!!got['image/png'] && got['image/png'].size > 500 && got['image/png'].magic === '137,80,78,71', 'the system clipboard holds a PNG', JSON.stringify(Object.keys(got)));
    if (supports.svg) ok(!!got['image/svg+xml'] && /<svg /.test(got['image/svg+xml'].head), 'and an SVG picture (this browser takes it)', JSON.stringify(Object.keys(got)));
    else console.log('  note: this browser does not take image/svg+xml on the clipboard: PNG only');
    // the PNG shows the drawing: decode it in the page and look for red and blue ink and a transparent corner
    const px = await cc(async () => {
      const items = await navigator.clipboard.read(); const png = await items[0].getType('image/png');
      const bmp = await createImageBitmap(png); const c = new OffscreenCanvas(bmp.width, bmp.height); const g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
      const d = g.getImageData(0, 0, bmp.width, bmp.height).data; let red = 0, blue = 0, ink = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 128) { ink++; if (d[i] > 200 && d[i + 1] < 80 && d[i + 2] < 80) red++; if (d[i + 2] > 200 && d[i] < 80 && d[i + 1] < 80) blue++; } }
      return { w: bmp.width, h: bmp.height, red, blue, ink, corner: d[3] };
    });
    ok(px.w > 100 && px.red > 20 && px.blue > 20 && px.corner < 10, 'the PNG draws the red line, the blue circle, on a transparent ground', JSON.stringify(px));
    await shot('ors25');
    // CadCraft's own paste still works
    const n0 = (await ents()).length;
    await type('PASTECLIP'); await clickAt(120, 90); await wait(200);
    ok((await ents()).length === n0 + 3, 'CadCraft\'s own paste still gives the three objects', String((await ents()).length));
    const h = fs.readFileSync(path.join(APP, 'help/copy-paste.md'), 'utf8'), nb = fs.readFileSync(path.join(APP, 'help/not-built-yet.md'), 'utf8');
    ok(/## Into other programs/.test(h) && !/\| Copy and paste with other programs \|/.test(nb), 'help: copy-paste has Into other programs; not-built-yet no longer says there is no copy to other programs');
  },
//ROWS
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
const out = path.join(REPO, 'docs/results/0.12/cmp-select.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
let all = {};
try { all = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* first run */ }
Object.assign(all, results);
fs.writeFileSync(out, JSON.stringify(all, null, 2) + '\n');
console.log('\n' + Object.entries(results).map(([r, v]) => `${r}: ${v.pass} passed, ${v.fail} failed`).join('\n'));
process.exit(Object.values(results).some((v) => v.fail) ? 1 : 0);
