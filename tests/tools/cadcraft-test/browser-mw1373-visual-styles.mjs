#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-mw1373-visual-styles.mjs — MW.1373 in the real page (/lab/cadcraft): visual styles of your own and per-viewport changes of solids.
 *
 *   tools/gpu-remote/run.sh --session mw1373 --lab -- tools/cadcraft-test/browser-mw1373-visual-styles.mjs
 */
import fs from 'node:fs';
import { launch, labCookie, BASE, machine, remote } from '../gpu-remote/browser.mjs';

const args = process.argv.slice(2);
const SHOTS = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : (remote ? 'tmp' : null);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const T = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await launch({});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
await ctx.addCookies(labCookie());
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); } catch {} });
const problems = [];
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
page.on('response', (r) => { if (r.status() === 429) console.log('429 from ' + r.url().slice(0, 140)); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.doc, null, { timeout: 60000 });
console.log('machine:', await machine(page).catch(() => 'unknown'));
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/mw1373-${name}.png` }); };
await page.evaluate(() => {
  const base = performance.getEntriesByType('resource').map((r) => r.name).find((u) => /\/doc\.js(\?|$)/.test(u));
  const dir = base.replace(/doc\.js.*$/, ''), q = (base.match(/\?.*$/) || [''])[0];
  window.__imp = (f) => import(dir + f + q);
});
let redBase = 0;
const step = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name, e.message.split('\n')[0]); await shot('err-' + name.replace(/\W+/g, '-')); } };
const run = async (cmd) => { await page.evaluate((c) => { window.cadcraft.engine.run(c); }, cmd); await T(700); };
const text = async (s) => { await page.evaluate((c) => { window.cadcraft.engine.text(c); }, s); await T(400); };
/** Pixels of the 3D view: red ones, and a kept copy to compare. */
const gl = (keep) => page.evaluate((keep) => {
  const c = document.querySelector('.cc-3d-gl'), x = document.createElement('canvas'); x.width = c.width; x.height = c.height;
  const g = x.getContext('2d'); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, x.width, x.height).data;
  let red = 0, max = 0, n = 0;
  const prev = window.__keep;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] > 150 && d[i + 1] < 90 && d[i + 2] < 90) red++;
    if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 30) n++;
    if (prev && prev.length === d.length) { const v = Math.max(Math.abs(d[i] - prev[i]), Math.abs(d[i + 1] - prev[i + 1]), Math.abs(d[i + 2] - prev[i + 2])); if (v > max) max = v; }
  }
  if (keep) window.__keep = d;
  return { red, drawn: n, max, same: prev ? prev.length === d.length : false };
}, keep);

await step('solids', async () => {
  const r = await page.evaluate(async () => {
    const M = await window.__imp('model3d.js'), doc = window.cadcraft.doc;
    doc.change('layer', () => doc.setLayer('WALLS', { color: 3 }));
    doc.current.layer = 'WALLS';
    doc.model3d.change('back', (m) => M.makeBox(m, [0.5, 1.2], [1.5, 2.0], 0, 0.7));
    doc.current.layer = '0';
    doc.model3d.change('front', (m) => M.makeBox(m, [0, 0], [1.0, 0.6], 0, 1));
    return [...doc.model3d.root.insts.values()].map((i) => i.tag || '');
  });
  ok(r.join() === 'WALLS,', 'the solid made with WALLS current is on WALLS', JSON.stringify(r));
});

await step('ready style in the 3D tab', async () => {
  await run('VSCURRENT'); await text('E'); await T(2500);
  await page.evaluate(() => window.cadcraft.host.ws3d.view('front')); await T(1500);
  const a = await gl(true);
  redBase = a.red;
  ok(a.drawn > 1000, 'the 3D view shows the solids (shaded with edges)', JSON.stringify(a));
});

await step('manager: new style from Hidden line', async () => {
  await run('VISUALSTYLES');
  await page.waitForSelector('dialog[data-visual-styles]', { timeout: 10000 });
  await page.click('[data-vs-key="hidden"]');
  ok(await page.isDisabled('[data-vs-field="faces"]') && await page.isDisabled('[data-vs-delete]'), 'a ready style is locked');
  await page.fill('[data-vs-name]', 'Red dashed');
  await page.click('[data-vs-new]'); await T(400);
  await page.check('[data-vs-field="hidden"]'); await T(300);
  await page.selectOption('[data-vs-field="hiddenColorKind"]', '#'); await T(300);
  await page.evaluate(() => { const i = document.querySelector('input[data-vs-field="hiddenColor"]'); i.value = '#ff0000'; i.dispatchEvent(new Event('change')); }); await T(300);
  await page.click('[data-vs-current]'); await T(500);
  await shot('1-manager');
  const s = await page.evaluate(() => window.cadcraft.doc.meta.visualStyles);
  ok(s?.current === 'u:Red dashed' && s.list[0].hiddenColor === '#ff0000' && s.list[0].hidden === 'show' && s.list[0].faces === 'flat', 'the style is in the drawing and current', JSON.stringify(s));
  await page.click('[data-vs-close]'); await T(1200);
});

const setStyle = async (patch) => { await page.evaluate(async (p) => { const S = await window.__imp('vstyles.js'), doc = window.cadcraft.doc; S.putStyle(doc, { ...S.findStyle(doc, 'Red dashed'), ...p }); }, patch); await T(1200); };
await step('3D tab: hidden edges, opacity, none', async () => {
  const a = await gl(false);
  await shot('2-3d-red-dashed');
  ok(a.red > redBase + 100, 'covered edges are drawn red', JSON.stringify([redBase, a]));
  const label = await page.textContent('.cc-3d-style');
  ok(label === 'Red dashed', 'the 3D tab names the style', label);
  ok(await page.evaluate(() => !!document.querySelector('[data-own-style][data-style-key="u:Red dashed"]')), "the style list offers the drawing's own style");
  await setStyle({ faces: 'shaded', faceColor: 'one', oneColor: '#3070c0', opacity: 0.4, hidden: 'off' });
  await shot('3-3d-see-through');
  const b = await gl(false);
  ok(b.drawn > 1000 && b.red < redBase + 40, 'opacity 0.4 draws (see-through)', JSON.stringify(b));
  await setStyle({ faces: 'none', edgeColor: 'one', edgeOneColor: '#ff0000', edgeWidth: 3, opacity: 1 });
  await shot('4-3d-wire');
  const c = await gl(false);
  ok(c.red > redBase + 500 && c.drawn < b.drawn, "faces None: a wire picture in the style's edge color", JSON.stringify(c));
  await run('VSCURRENT'); await text('E'); await T(1500);
  const d = await gl(false);
  ok(d.same && d.max <= 2, 'the ready style draws as before (largest difference ' + d.max + ' of 255)', JSON.stringify(d));
});

await step('rename, delete, undo', async () => {
  await run('VISUALSTYLES');
  await page.waitForSelector('dialog[data-visual-styles]');
  await page.click('[data-vs-key="u:Red dashed"]');
  await page.click('[data-vs-current]'); await T(300);
  await page.fill('[data-vs-name]', 'Dashed two'); await page.click('[data-vs-rename]'); await T(400);
  const n1 = await page.evaluate(() => window.cadcraft.doc.meta.visualStyles.current);
  await page.evaluate(() => window.cadcraft.doc.undo()); await T(400);
  const n2 = await page.evaluate(() => window.cadcraft.doc.meta.visualStyles.current);
  ok(n1 === 'u:Dashed two' && n2 === 'u:Red dashed', 'rename, and one Undo takes it back', n1 + ' / ' + n2);
  await page.click('[data-vs-key="u:Red dashed"]');
  await page.click('[data-vs-delete]'); await T(300);
  ok(await page.isVisible('[data-vs-next]'), 'deleting the current style asks for another');
  await page.click('[data-vs-delete]'); await T(400);
  const d1 = await page.evaluate(() => window.cadcraft.doc.meta.visualStyles);
  await page.evaluate(() => window.cadcraft.doc.undo()); await T(400);
  await page.evaluate(() => window.cadcraft.doc.undo()); await T(400);
  const d2 = await page.evaluate(() => window.cadcraft.doc.meta.visualStyles);
  ok(!d1?.list?.length && d2?.list?.length === 1, 'delete, and Undo brings it back', JSON.stringify([d1, d2?.current]));
  await page.click('[data-vs-close]'); await T(400);
});
await setStyle({ faces: 'flat', faceColor: 'one', oneColor: 'background', opacity: 1, hidden: 'show', hiddenColor: '#ff0000', edgeColor: 'one', edgeOneColor: 'ink', edgeWidth: 1 });

let ids;
await step('sheet: two viewports with the style', async () => {
  ids = await page.evaluate(async () => {
    const MV = await window.__imp('makeviewport.js'), doc = window.cadcraft.doc;
    const r = MV.makeViewport(doc, { win: { minX: 0, minY: 0, maxX: 3000, maxY: 2000 }, sheet: null, n: 20 });
    doc.setSpace(r.layout);
    const src = [...doc.layout.entities.values()].find((e) => e.type === 'viewport' && e.s > 0 && Math.abs(e.s - 0.05) < 1e-9);
    doc.change('aim', () => doc.update(src.id, { ...src, w: 100, h: 90, x: 80, y: 120, cx: 750, cy: 500, cz: 500, view: 'front' }));
    let two; doc.change('two', () => { two = doc.add({ ...doc.get(src.id), id: undefined, x: 200 }); });
    const all = [...doc.layout.entities.values()].filter((e) => e.type === 'viewport' && e.view === 'front');
    return all.map((e) => e.id);
  });
  ok(ids.length === 2, 'two front viewports on a sheet', JSON.stringify(ids));
  await page.evaluate(() => window.cadcraft.view.fit?.()); await T(600);
  for (const id of ids) {
    await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), id); await T(700);
    let row = page.locator('.pg-row[data-pg-id*="style3d"] select').first();
    if (!(await row.count())) { await page.evaluate(() => { for (const h of document.querySelectorAll('[aria-expanded="false"].pg-sec-head, .pg-sec-head[aria-expanded="false"]')) h.click(); }); await T(500); }
    await row.selectOption({ label: 'Red dashed' }); await T(600);
  }
  const v = await page.evaluate((ids) => ids.map((id) => window.cadcraft.doc.get(id).vstyle), ids);
  ok(v.join() === 'Red dashed,Red dashed', 'Properties, Visual style offers your own style and sets it', JSON.stringify(v));
});

const plotted = () => page.evaluate(async (ids) => {
  const PL = await window.__imp('plot.js'), doc = window.cadcraft.doc;
  const list = PL.displayList(doc, PL.layoutSheet(doc, doc.layout), { mono: false }), res = await PL.toPdf(list);
  const out = ids.map((id) => doc.get(id)).map((v) => {
    const colors = {};
    for (const view of list.views) for (const s of view.strokes) for (const q of s.prims || []) {
      if (q.k !== 'L') continue;
      const mx = (q.x1 + q.x2) / 2, my = (q.y1 + q.y2) / 2;
      if (Math.abs(mx - v.x) <= v.w / 2 && Math.abs(my - v.y) <= v.h / 2) colors[s.color] = (colors[s.color] || 0) + 1;
    }
    return colors;
  });
  return { out, size: res.bytes.length };
}, ids);

await step('one viewport: WALLS blue and dashed hidden edges, in the PDF', async () => {
  const before = await plotted();
  await page.evaluate((id) => window.cadcraft.host.setSelection(new Set([id])), ids[1]); await T(900);
  const tab = page.locator('select[data-vpo="hlt"]');
  if (!(await tab.first().isVisible().catch(() => false))) { await run('LAYER'); await T(600); }
  const rowSel = page.locator('[data-vpo-cell="hlt"][data-vpo-layer="WALLS"] select').filter({ visible: true }).first();
  await rowSel.selectOption('DASHED'); await T(700);
  await shot('5-layer-cells');
  await page.keyboard.press('Escape'); await T(300);
  await page.evaluate((id) => { const d = window.cadcraft.doc, e = d.get(id); d.change('blue', () => d.update(id, { ...e, lov: { ...e.lov, WALLS: { ...e.lov.WALLS, color: 5 } } })); }, ids[1]); await T(900);
  await page.evaluate(() => { window.cadcraft.host.setSelection(new Set()); window.cadcraft.view.fit?.(); }); await T(1000);
  await shot('6-sheet');
  const after = await plotted();
  const blue = (o) => Object.entries(o).filter(([c]) => /^#0000ff$/i.test(c) || c === '5').reduce((s, [, n]) => s + n, 0);
  const red = (o) => Object.entries(o).filter(([c]) => /^#ff0000$/i.test(c)).reduce((s, [, n]) => s + n, 0);
  ok(red(before.out[0]) >= 4 && red(before.out[1]) >= 4, 'hidden edges plot as their own red dashed segments', JSON.stringify(before.out));
  ok(blue(after.out[1]) >= 3 && blue(after.out[0]) === 0 && blue(before.out[1]) === 0, 'blue lines only in the changed viewport', JSON.stringify(after.out));
  ok(after.size > 1500, 'a PDF is made', String(after.size));
  const tabSame = await page.evaluate(() => window.cadcraft.doc.layers.get('WALLS').color);
  ok(tabSame === 3, 'the layer itself is unchanged');
  const dwg = await page.evaluate(async () => {
    const [{ saveDwg }, { readDwg }, { importDwg }] = await Promise.all([window.__imp('dwg-save.js'), window.__imp('dwg/read.js'), window.__imp('dwg-import.js')]);
    const r = saveDwg(window.cadcraft.doc, {}), back = importDwg(readDwg(r.bytes || r));
    const st = back.classes?.visualStyles || back.meta?.classes?.visualStyles || back.meta?.visualStyles;
    return { styles: st?.list?.map((s) => s.name), current: st?.current };
  });
  ok(dwg.styles?.join() === 'Red dashed', 'DWG saved and read: the style is kept', JSON.stringify(dwg));
  await page.evaluate((id) => { const d = window.cadcraft.doc, e = { ...d.get(id) }; delete e.lov; d.change('clear', () => d.update(id, e)); }, ids[1]); await T(600);
  const restored = await plotted();
  ok(blue(restored.out[1]) === 0 && red(restored.out[1]) === red(before.out[1]), 'removing the change restores it', JSON.stringify(restored.out));
});

await step('command line, VSSAVE, shaded style on a sheet, bring in', async () => {
  await page.keyboard.press('Escape');
  const names = () => page.evaluate(() => (window.cadcraft.doc.meta.visualStyles?.list || []).map((s) => s.name));
  const cur = () => page.evaluate(() => window.cadcraft.doc.meta.visualStyles?.current);
  await run('-VISUALSTYLES'); await text('N'); await text('Blue faces'); await text('Shaded with edges');
  ok((await names()).includes('Blue faces'), '-VISUALSTYLES New', JSON.stringify(await names()));
  await run('-VISUALSTYLES'); await text('S'); await text('Blue faces');
  ok((await cur()) === 'u:Blue faces', '-VISUALSTYLES Set', await cur());
  await run('3DORBIT'); await page.keyboard.press('Escape'); await T(500);
  await run('VSCURRENT'); await text('Red dashed'); await T(800);
  ok((await cur()) === 'u:Red dashed', 'VSCURRENT takes your own style by name', await cur());
  await run('VSSAVE'); await text('Saved one'); await T(500);
  ok((await names()).includes('Saved one'), 'VSSAVE', JSON.stringify(await names()));
  await run('-VISUALSTYLES'); await text('D'); await text('Saved one'); await T(500);
  ok(!(await names()).includes('Saved one'), '-VISUALSTYLES Delete', JSON.stringify(await names()));
  const sheet = await page.evaluate(async (ids) => {
    const S = await window.__imp('vstyles.js'), PL = await window.__imp('plot.js'), doc = window.cadcraft.doc;
    S.putStyle(doc, { ...S.findStyle(doc, 'Blue faces'), faceColor: 'one', oneColor: '#3070c0' });
    doc.setSpace(doc.layouts[doc.layouts.length - 1]);
    const e = doc.get(ids[0]); doc.change('v', () => doc.update(e.id, { ...e, vstyle: 'Blue faces', style: 'shaded-edges', view: 'iso-se' }));
    window.cadcraft.view.fit?.();
    const list = PL.displayList(doc, PL.layoutSheet(doc, doc.layout)), res = await PL.toPdf(list);
    return { pictures: res.report.pictures, dropped: res.report.picturesDropped || 0 };
  }, ids);
  await T(1500); await shot('7-shaded-viewport');
  ok(sheet.pictures === 1 && !sheet.dropped, 'a shaded style of your own plots as a picture', JSON.stringify(sheet));
  await run('VISUALSTYLES'); await page.waitForSelector('dialog[data-visual-styles]');
  const chooser = page.waitForEvent('filechooser');
  await page.click('[data-vs-bringin]');
  await (await chooser).setFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'cadcraft-visual-styles', version: 1, styles: [{ name: 'Brought', from: 'wire' }] })) });
  await T(700);
  ok((await names()).includes('Brought'), 'Bring in from a file of styles', JSON.stringify(await names()));
  const bytes = await page.evaluate(async () => { const { saveDwg } = await window.__imp('dwg-save.js'); const r = saveDwg(window.cadcraft.doc, {}); return Array.from(r.bytes || r); });
  await page.evaluate(() => window.cadcraft.doc.undo()); await T(500);
  const chooser2 = page.waitForEvent('filechooser');
  await page.click('[data-vs-bringin]');
  await (await chooser2).setFiles({ name: 'other.dwg', mimeType: 'application/octet-stream', buffer: Buffer.from(bytes) });
  await T(2500);
  ok((await names()).includes('Brought'), 'Bring in from another drawing (DWG)', JSON.stringify(await names()));
  const download = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await page.click('[data-vs-savefile]');
  const dl = await download;
  ok(!!dl || /saved to/i.test(await page.textContent('[data-vs-note]')), 'Save to a file');
  await shot('8-manager-again');
  await page.click('[data-vs-close]');
});

console.log('problems:', problems.length ? problems.slice(0, 5) : 'none');
ok(!problems.some((p) => !/favicon|manifest|Failed to load resource: the server responded with a status of (40[34]|429)/.test(p)), 'no console errors');
console.log(`\nbrowser-mw1373-visual-styles: ${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
