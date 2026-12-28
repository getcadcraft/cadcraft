// SPDX-License-Identifier: Apache-2.0
// gpu-with: fixtures/pdf
/**
 * browser-mw1762.mjs — CadCraft's lab build in a real browser: the Origin object snap, VPMODEL ("Open in Model here") and the
 * PDF underlay sliders in the Properties panel.
 *
 *   tools/gpu-remote/run.sh --session mw1762 --lab -- tools/cadcraft-test/browser-mw1762.mjs
 */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else fail++; console.log((c ? '  ok   ' : '  FAIL ') + m + (extra !== '' ? ' — ' + extra : '')); };
fs.mkdirSync('tmp/mw1762', { recursive: true });
const PDF = fs.readFileSync('fixtures/pdf/colour-lines.pdf').toString('base64');
const only = process.argv[2] || 'ABC';

const browser = await launch({ webgl: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
await ctx.addCookies(labCookie());
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); if (!localStorage.getItem('cadcraft.settings')) localStorage.setItem('cadcraft.settings', JSON.stringify({ rightClick: 'menu', objMenu: 'on' })); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(15000);
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
const wait = (n = 250) => page.waitForTimeout(n);
const cc = (fn, arg) => page.evaluate(fn, arg);
const cmd = async (s) => { await page.click('[data-cmd-input]'); if (s) await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(); };
const esc = async () => { await page.click('[data-cmd-input]'); await page.keyboard.press('Escape'); await wait(); };
const screen = (x, y) => cc(([x, y]) => { const r = document.querySelector('[data-over]').getBoundingClientRect(); const s = window.cadcraft.view.toScreen(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, [x, y]);
const near = async (x, y, dx = 4, dy = -3) => { const p = await screen(x, y); await page.mouse.move(p.x + dx, p.y + dy); await wait(); };
const clickNear = async (x, y, dx = 4, dy = -3) => { await near(x, y, dx, dy); const p = await screen(x, y); await page.mouse.click(p.x + dx, p.y + dy); await wait(); };
const snapNow = () => cc(() => { const s = window.cadcraft.view.state.snap; return s && { kind: s.kind, x: s.x, y: s.y }; });
const lines = () => cc(() => window.cadcraft.doc.all().filter((e) => e.type === 'line').map((e) => [e.x1, e.y1, e.x2, e.y2]));
const wipe = () => cc(() => { const d = window.cadcraft.doc; if (d.all().length) d.change('clear', () => { for (const e of [...d.all()]) d.remove(e.id); }); window.cadcraft.view.invalidate(true); });
const originBox = () => cc(() => { window.cadcraft.host.openSnapKinds(); const l = [...document.querySelectorAll('label')].find((x) => x.textContent.trim() === 'Origin' && x.querySelector('input[type=checkbox]')); return l ? l.querySelector('input').checked : null; });
const tickOrigin = async (on) => { if ((await originBox()) !== on) await page.locator('label', { hasText: /^Origin$/ }).locator('input').click(); await wait(); await cc(() => { for (const d of document.querySelectorAll('details[open]')) d.open = false; }); };
const ready = () => page.waitForFunction(() => !!window.cadcraft?.doc && !!window.cadcraft?.host?.openModelAt, null, { timeout: 90000 });

try {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load' });
  await ready(); await wait(1200);

  if (only.includes('A')) {
  console.log('== A Origin snap');
  await wipe();
  await cc(() => window.cadcraft.host.zoomWindow({ x: -200, y: -150 }, { x: 300, y: 200 }));
  await tickOrigin(true);
  ok(await originBox() === true, 'Origin is in the Object snaps list and can be ticked');
  await cc(() => { for (const d of document.querySelectorAll('details[open]')) d.open = false; });
  await cmd('LINE'); await near(0, 0);
  let s = await snapNow();
  ok(s?.kind === 'origin' && s.x === 0 && s.y === 0, 'pointer near 0,0 in an empty drawing: the Origin marker', JSON.stringify(s));
  await page.screenshot({ path: 'tmp/mw1762/1-origin.png' });
  await clickNear(0, 0); await clickNear(100, 60, 0, 0); await cmd('');
  let l = await lines();
  ok(l.length === 1 && l[0][0] === 0 && l[0][1] === 0, 'the line starts exactly at 0,0', JSON.stringify(l));
  await wipe(); await cmd('UCS'); await cmd('100,50'); await cmd('');
  const u = await cc(() => window.cadcraft.doc.ucs);
  await cmd('LINE'); await near(100, 50);
  s = await snapNow();
  ok(u && s?.kind === 'origin' && s.x === 100 && s.y === 50, 'with a moved UCS it snaps to the UCS origin', JSON.stringify([u, s]));
  await clickNear(100, 50); await clickNear(200, 120, 0, 0); await cmd('');
  l = await lines();
  ok(l.length === 1 && l[0][0] === 100 && l[0][1] === 50, 'and the line starts there', JSON.stringify(l));
  await cmd('UCS'); await cmd('W');
  await wipe(); await tickOrigin(false);
  await cmd('LINE'); await near(0, 0);
  ok((await snapNow())?.kind !== 'origin', 'unticked: no Origin marker');
  await cmd('ORI');
  const said = await cc(() => document.body.innerText.includes('Origin (pick a point near 0,0)'));
  await near(0, 0); s = await snapNow();
  ok(said && s?.kind === 'origin', 'typing ORI at a point prompt snaps once, with its own words', JSON.stringify([said, s]));
  await clickNear(0, 0); await near(0, 0, 6, -5);
  ok((await snapNow())?.kind !== 'origin', 'the typed snap is used up after one pick');
  await clickNear(80, 40, 0, 0); await cmd('');
  l = await lines();
  ok(l.length === 1 && l[0][0] === 0 && l[0][1] === 0, 'ORI put the start at 0,0', JSON.stringify(l));
  await tickOrigin(true);
  await cmd('OSMODE'); await cmd('1');
  ok(await originBox() === true, 'setting OSMODE by typing keeps the Origin tick');
  await page.reload({ waitUntil: 'load' }); await ready(); await wait(1200);
  ok(await originBox() === true, 'a reload keeps the tick');
  await cc(() => { for (const d of document.querySelectorAll('details[open]')) d.open = false; });
  await cmd('(osnap (list 0.001 0.001) "ori")'); await wait(900);
  const lisp = await cc(() => document.body.innerText.slice(-600));
  ok(/\(0(\.0)? 0(\.0)? 0(\.0)?\)/.test(lisp), 'LISP osnap knows "ori"', lisp.split('\n').filter((x) => x.includes('(')).slice(-2).join(' / '));
  await wipe(); await cmd('LAYOUT'); await wait(500);
  if (!(await cc(() => !!window.cadcraft.doc.layout))) await cmd('');
  await cc(() => { window.cadcraft.view.fit(); }); await wait();
  await cmd('LINE'); await near(0, 0);
  const onSheet = await snapNow();
  ok(await cc(() => !!window.cadcraft.doc.layout) && onSheet?.kind === 'origin' && onSheet.x === 0 && onSheet.y === 0, "on a sheet it snaps to the sheet's 0,0", JSON.stringify(onSheet));
  await esc();
  await cc(() => { const d = window.cadcraft.doc; window.cadcraft.host.showSpace(null); d.change('sheets', () => d.setLayouts([])); });
  await cc(() => { for (const d of document.querySelectorAll('details[open]')) d.open = false; });

  }
  if (only.includes('B')) {
  console.log('== B Open in Model here');
  await wipe();
  await cc(() => { window.cadcraft.doc.meta.units = 'millimeters'; });
  await cmd('REC'); await cmd('0,0'); await cmd('10000,5000');
  await cmd('LAYOUT'); await wait(400);
  if (!(await cc(() => !!window.cadcraft.doc.layout))) await cmd('');
  const vp = await cc(() => {
    const d = window.cadcraft.doc, v = [...d.entities.values()].find((e) => e.type === 'viewport');
    d.change('vp', () => d.update(v.id, { ...v, cx: 4000, cy: 2000, s: 0.02, tw: Math.PI / 6 }));
    window.cadcraft.view.fit();
    return { ...d.entities.get(v.id) };
  });
  const sheetName = await cc(() => window.cadcraft.doc.layout.name);
  // where the model points under the viewport's centre and two corners lie, from the model view that opens
  const check = () => cc(async (vp) => {
    const G = await import('/assets/apps/cadcraft/dev/geom.js');
    const v = window.cadcraft.view, M = G.viewportMatrix(vp), k = Math.min(v.w / vp.w, v.h / vp.h);
    const det = M[0] * M[3] - M[1] * M[2];
    let worst = 0;
    for (const [px, py] of [[vp.x, vp.y], [vp.x - vp.w / 2, vp.y - vp.h / 2], [vp.x + vp.w / 2, vp.y + vp.h / 2], [vp.x + vp.w / 2, vp.y - vp.h / 2]]) {
      const a = px - M[4], b = py - M[5], m = { x: (M[3] * a - M[2] * b) / det, y: (-M[1] * a + M[0] * b) / det };
      const at = v.toScreen(m.x, m.y);
      worst = Math.max(worst, Math.hypot(at.x - (v.w / 2 + k * (px - vp.x)), at.y - (v.h / 2 - k * (py - vp.y))));
    }
    return { inModel: window.cadcraft.doc.inModel && !window.cadcraft.doc.layout, worst, cx: v.cx, cy: v.cy, zoom: v.zoom, tw: v.tw };
  }, vp);
  const modelView = () => cc(() => { const v = window.cadcraft.view; return { cx: v.cx, cy: v.cy, zoom: v.zoom, tw: v.tw || 0 }; });
  const toSheet = async () => { await cc((n) => window.cadcraft.host.showSpace(window.cadcraft.doc.layouts.find((x) => x.name === n)), sheetName); await wait(); };
  await cc(() => window.cadcraft.host.showSpace(null)); await wait();
  await cc(() => window.cadcraft.host.zoomWindow({ x: -500, y: -500 }, { x: 3000, y: 2000 }));
  const earlier = await modelView();
  await toSheet();
  await cmd('VPMODEL'); await wait(500);
  let r = await check();
  ok(r.inModel && r.worst < 0.5 && Math.abs(Math.abs(r.tw) - Math.PI / 6) < 1e-9, 'VPMODEL: the Model tab with the same centre, extent and 30 degree turn', JSON.stringify(r));
  await page.screenshot({ path: 'tmp/mw1762/2-vpmodel.png' });
  await cmd('ZOOM'); await cmd('P');
  const back = await modelView();
  ok(Math.abs(back.cx - earlier.cx) < 1e-6 && Math.abs(back.cy - earlier.cy) < 1e-6 && Math.abs(back.zoom - earlier.zoom) < 1e-9 && Math.abs(back.tw - earlier.tw) < 1e-9, 'Zoom Previous returns to the earlier model view', JSON.stringify([earlier, back]));
  const mid = async () => screen(vp.x + vp.w / 5, vp.y + vp.h / 5);
  await toSheet();
  let p = await mid();
  await page.keyboard.down('Control'); await page.mouse.dblclick(p.x, p.y); await page.keyboard.up('Control'); await wait(600);
  r = await check();
  ok(r.inModel && r.worst < 0.5, 'Ctrl+double-click on the viewport does the same', JSON.stringify(r));
  await toSheet();
  p = await mid();
  await page.mouse.dblclick(p.x, p.y); await wait(500);
  ok(await cc(() => !!window.cadcraft.host.viewportEntered()), 'a plain double-click still activates the viewport');
  await page.mouse.move(p.x, p.y); await page.mouse.wheel(0, -300); await wait(400);
  await cmd('VPMODEL'); await wait(600);
  const after = await cc((n) => { const d = window.cadcraft.doc; return { ...[...d.layouts.find((x) => x.name === n).entities.values()].find((e) => e.type === 'viewport') }; }, sheetName);
  Object.assign(vp, after);
  r = await check();
  ok(r.inModel && after.s > 0.02 && r.worst < 0.5, 'inside an active viewport: the pending zoom is kept and the model opens at it', JSON.stringify({ s: after.s, worst: r.worst }));
  await toSheet();
  p = await mid();
  await page.mouse.click(p.x, p.y, { button: 'right' }); await wait(500);
  const entry = page.locator('.cc-rightmenu button', { hasText: 'Open in Model here' });
  ok(await entry.count() === 1, 'the right-click menu over a viewport has Open in Model here');
  await page.screenshot({ path: 'tmp/mw1762/3-rightmenu.png' });
  if (await entry.count()) { await entry.click(); await wait(500); ok((await check()).inModel, 'and it opens the model'); }
  await toSheet();
  await cc(() => { const d = window.cadcraft.doc, v = [...d.entities.values()].find((e) => e.type === 'viewport'); window.cadcraft.host.setSelection(new Set([v.id])); });
  await cmd('PROPERTIES'); await wait(600);
  const link = page.locator('#cc-p-vpmodel');
  ok(await link.count() === 1, 'the Properties panel has the Open in Model here link');
  if (await link.count()) { await link.click(); await wait(600); ok((await check()).inModel, 'and it opens the model'); }
  await toSheet();
  await cc(() => { const d = window.cadcraft.doc, v = [...d.entities.values()].find((e) => e.type === 'viewport'); window.cadcraft.host.setSelection(new Set([v.id])); });
  await cmd('OBJMENU'); await wait(700);
  const om = page.locator('[data-cmd="VPMODEL"], .oc-menu button:has-text("Open in Model here"), [role="menu"] button:has-text("Open in Model here")');
  const said = await cc(() => document.body.innerText.slice(-1500));
  if (await om.count()) { await om.first().click(); await wait(600); ok((await check()).inModel, "the viewport's object menu has Open in Model here and it opens the model"); }
  else ok(false, "the viewport's object menu has Open in Model here", said.split('\n').filter((x) => /menu|OBJ/i.test(x)).join(' / '));
  await toSheet();
  await cc(() => { const d = window.cadcraft.doc, v = [...d.entities.values()].find((e) => e.type === 'viewport'); d.change('3d', () => d.update(v.id, { ...v, view: 'iso-sw' })); window.cadcraft.host.setSelection(new Set([v.id])); });
  await cmd('VPMODEL'); await wait(500);
  const ref = await cc(() => ({ sheet: !!window.cadcraft.doc.layout, said: document.body.innerText.includes('only a plan viewport can be opened'), view: [...window.cadcraft.doc.entities.values()].find((e) => e.type === 'viewport').view }));
  ok(ref.sheet && ref.said, 'a 3D viewport is refused with a sentence', JSON.stringify(ref));

  }
  console.log('== C PDF underlay sliders');
  await cc(() => { const d = window.cadcraft.doc; window.cadcraft.host.showSpace(null); d.change('sheets', () => d.setLayouts([])); });
  await cc(() => { for (const d of document.querySelectorAll('details[open]')) d.open = false; });
  await wipe();
  await cc((b64) => { const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); window.cadcraft.host.pickPdfs = async () => [{ name: 'colour-lines.pdf', bytes }]; }, PDF);
  await cc(() => { window.cadcraft.engine.text('PDFATT'); }); await wait(800);
  for (const x of ['0,0', '', '']) { await cc((v) => { window.cadcraft.engine.text(v); }, x); await wait(500); }
  await page.waitForFunction(() => [...window.cadcraft.doc.model.values()].some((e) => e.type === 'insert'));
  const ids = await cc(() => { const d = window.cadcraft.doc, a = [...d.model.values()].find((e) => e.type === 'insert'); d.change('second', () => { const { id, handle, ...rest } = a; d.add({ ...rest, x: a.x + 320 }); }); window.cadcraft.view.fit(); return [...d.model.values()].filter((e) => e.type === 'insert').map((e) => e.id); });
  await wait(2500);
  ok(ids.length === 2, 'two underlays of one block', ids.join(','));
  await cc((ids) => window.cadcraft.host.setSelection(new Set(ids)), ids);
  await cmd('PROPERTIES'); await wait(700);
  ok(await page.locator('#cc-p-pdf-fade').count() === 1 && await page.locator('#cc-p-pdf-contrast').count() === 1 && await page.locator('#cc-p-pdf-mono').count() === 1, 'Properties: Fade, Contrast and Monochrome for two underlays');
  const settings = () => cc((ids) => ids.map((id) => { const d = window.cadcraft.doc, f = d.blocks.get(d.get(id).block).entities.find((e) => e.pdf).pdf; return [f.fade || 0, f.contrast ?? 50, !!f.mono]; }), ids);
  // the pixels of both pages: how much colour is on the canvas, left and right
  const colour = () => cc((ids) => ids.map((id) => {
    const v = window.cadcraft.view, d = window.cadcraft.doc, e = d.get(id), b = d.blocks.get(e.block).entities.find((q) => q.pdf).pdf;
    const a = v.toScreen(e.x, e.y), z = v.toScreen(e.x + b.w * e.sx, e.y + b.h * e.sy), c = v.base, k = v.dpr;
    const x = Math.round(k * (Math.min(a.x, z.x) + v.x0)), y = Math.round(k * (Math.min(a.y, z.y) + v.y0)), w = Math.round(k * Math.abs(z.x - a.x)), h = Math.round(k * Math.abs(z.y - a.y));
    let n = 0; const px = c.getContext('2d').getImageData(x, y, w, h).data;
    for (let i = 0; i < px.length; i += 4) n += Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]) > 60 ? 1 : 0;
    return n;
  }), ids);
  const before = await colour();
  const undo0 = await cc(() => window.cadcraft.doc.undoStack.length);
  const drag = async (sel, from, to) => { const el = page.locator(sel); await el.scrollIntoViewIfNeeded(); const b = await el.boundingBox(); await page.mouse.move(b.x + b.width * from, b.y + b.height / 2); await page.mouse.down(); for (let i = 1; i <= 6; i++) { await page.mouse.move(b.x + b.width * (from + (to - from) * i / 6), b.y + b.height / 2); await wait(60); } await page.mouse.up(); await wait(700); };
  await drag('#cc-p-pdf-fade', 0.05, 0.98);
  let st = await settings();
  const faded = await colour();
  const undo1 = await cc(() => window.cadcraft.doc.undoStack.length);
  ok(st.every((q) => q[0] >= 70) && st[0][0] === st[1][0], 'dragging Fade changes both', JSON.stringify(st));
  ok(before.every((n) => n > 50) && faded.every((n, i) => n < before[i] * 0.5), 'both fade on screen', JSON.stringify([before, faded]));
  ok(undo1 === undo0 + 1, 'one drag is one undo step', undo0 + ' → ' + undo1);
  await page.screenshot({ path: 'tmp/mw1762/4-faded.png' });
  await cmd('U'); await wait(900);
  st = await settings();
  ok(st.every((q) => q[0] === 0), 'undo restores', JSON.stringify(st));
  await cc((ids) => window.cadcraft.host.setSelection(new Set(ids)), ids); await wait(700);
  await page.locator('#cc-p-pdf-mono').click(); await wait(1000);
  const mono = await colour();
  ok((await settings()).every((q) => q[2]) && mono.every((n) => n < 10), 'Monochrome takes the colour out of both', JSON.stringify(mono));
  await page.locator('#cc-p-pdf-mono').click(); await wait(700);
  const plot = () => cc(async () => {
    const P = await import('/assets/apps/cadcraft/dev/plot.js'), d = window.cadcraft.doc;
    await P.readPdfUnderlays(d);
    const list = P.displayList(d, P.modelSheet(d, { area: { minX: -10, minY: -10, maxX: 640, maxY: 240 }, paper: 'iso-a3' }), { mono: false });
    const cols = [...new Set(list.views.flatMap((v) => v.strokes.map((q) => q.color)))].map(String).sort();
    const r = await P.toPdf(list, {});
    let h = 0; for (const b of r.bytes) h = (h * 31 + b) >>> 0;
    return { cols, len: r.bytes.length, h };
  });
  const typed = async (k, v) => { await page.fill('#cc-p-pdf-' + k + '-n', String(v)); await page.press('#cc-p-pdf-' + k + '-n', 'Enter'); await wait(700); };
  await typed('contrast', 80); const hi = await plot();
  await typed('contrast', 30); const lo = await plot();
  ok(JSON.stringify(hi.cols) !== JSON.stringify(lo.cols), 'the plot at contrast 80 and at 30 has different colours', JSON.stringify({ hi: hi.cols, lo: lo.cols }));
  await drag('#cc-p-pdf-contrast', 0.3, 0.7);
  ok((await settings()).every((q) => q[1] > 55), 'dragging Contrast changes both', JSON.stringify(await settings()));
  await typed('contrast', 80); await typed('fade', 35);
  await page.locator('#cc-p-pdf-mono').click(); await wait(500);
  const trip = await cc(async () => {
    const at = (f) => import('/assets/apps/cadcraft/dev/' + f);
    const [{ saveDwg }, { readDwg }, { importDwg }, X, { writeDxf2000 }] = await Promise.all(['dwg-save.js', 'dwg/read.js', 'dwg-import.js', 'dxf.js', 'dxf2000.js'].map(at));
    const d = window.cadcraft.doc, vals = () => [...d.model.values()].filter((e) => e.type === 'insert').map((e) => { const f = d.blocks.get(e.block).entities.find((q) => q.pdf).pdf; return [f.fade, f.contrast, !!f.mono]; });
    const dwg = saveDwg(d, { version: '2018' }).bytes, dxf = writeDxf2000(d, { version: '2018' }).text;
    d.load(importDwg(readDwg(dwg), { versionTag: 'x' })); const a = vals();
    d.load(X.readDxf(dxf)); const b = vals();
    return { dwg: a, dxf: b };
  });
  const want = JSON.stringify([[35, 80, true], [35, 80, true]]);
  ok(JSON.stringify(trip.dwg) === want, 'saved as DWG and reopened: the values are kept', JSON.stringify(trip.dwg));
  ok(JSON.stringify(trip.dxf) === want, 'saved as DXF and reopened: the values are kept', JSON.stringify(trip.dxf));
  console.log(await machine(page));
} catch (e) {
  fail++; console.log('  FAIL threw: ' + (e.stack || e.message).split('\n').slice(0, 4).join(' | '));
  await page.screenshot({ path: 'tmp/mw1762/fail.png' }).catch(() => {});
}
for (const x of problems.slice(0, 8)) console.log('  page ' + x);
console.log(`${pass} passed, ${fail} failed, ${problems.length} page errors`);
await browser.close();
process.exit(fail ? 1 : 0);
