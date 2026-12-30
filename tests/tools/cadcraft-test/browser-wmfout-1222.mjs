#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1326: WMFOUT in the lab (EMF and WMF): the dialog, the download read back with cvt2d's readers and painted, nothing selected, a layout, the menu.
 *  flock -w 1500 /var/lock/cmp-browser.lock tools/gpu-remote/run.sh --session mw1326 --lab --timeout 600 -- tools/cadcraft-test/browser-wmfout-1222.mjs */
import fs from 'node:fs';
import { launch, labCookie, machine, BASE } from '../gpu-remote/browser.mjs';
let pass = 0, fail = 0; const problems = [];
const ok = (c, m, x = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' - ' + JSON.stringify(x) : '')); } };
const OUT = 'tmp/shots/mw1326';
fs.mkdirSync(OUT, { recursive: true });
const t0 = Date.now();
const browser = await launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true, reducedMotion: 'reduce' });
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(() => { performance.setResourceTimingBufferSize(20000); try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-autofocus', 'off'); localStorage.setItem('cc-fit', 'never'); localStorage.removeItem('cadcraft.wmfoutType'); } catch {} });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.commands);
  await page.waitForTimeout(1000);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  console.log(await machine(page));
  const cc = (f, a) => page.evaluate(f, a);
  const wait = (ms = 300) => page.waitForTimeout(ms);
  const typeCmd = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(400); };
  const history = () => cc(() => (document.querySelector('.cc-history')?.textContent || [...document.querySelectorAll('[data-history] > *')].map((e) => e.textContent).join(' | ')).slice(-500));
  /** Read a metafile with the lab's own cvt2d reader, in the page. */
  const read = (bytes, kind) => cc(async ([b, k]) => {
    const src = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /\/metafile-out\.js/.test(n));
    const M = await import(src.replace('metafile-out.js', 'cvt2d/' + k + '.js'));
    const r = M[k === 'emf' ? 'readEmf' : 'readWmf'](new Uint8Array(b));
    return { empty: r.empty, stats: r.stats, texts: r.texts || [] };
  }, [[...bytes], kind]);
  let downloads = 0;
  page.on('download', () => downloads++);

  await cc(() => {
    const d = window.cadcraft.doc;
    d.change('probe', () => {
      const add = (e) => d.add({ layer: '0', ...e });
      add({ type: 'line', x1: 0, y1: 0, x2: 100, y2: 0 });
      add({ type: 'circle', cx: 20, cy: 70, r: 10 });
      add({ type: 'arc', cx: 60, cy: 60, r: 15, a0: 0, a1: Math.PI });
      add({ type: 'poly', closed: true, pts: [{ x: 0, y: 10, b: 0 }, { x: 40, y: 10, b: 0 }, { x: 40, y: 40, b: 0 }, { x: 0, y: 40, b: 0 }] });
      add({ type: 'hatch', solid: true, color: '#d03030', loops: [[0, 10, 40, 10, 40, 40, 0, 40], [10, 20, 30, 20, 30, 30, 10, 30]] });
      add({ type: 'spline', degree: 3, ctrl: [{ x: 50, y: 10 }, { x: 60, y: 30 }, { x: 80, y: -5 }, { x: 100, y: 25 }], knots: [0, 0, 0, 0, 1, 1, 1, 1] });
      add({ type: 'text', x: 5, y: 85, h: 5, rot: 0, s: 'Plan A', ha: 'left', va: 'baseline' });
      add({ type: 'text', x: 80, y: 60, h: 5, rot: Math.PI / 6, s: 'Turned', ha: 'left', va: 'baseline' });
    });
  });
  const state = () => cc(() => JSON.stringify([...window.cadcraft.doc.model.values()]) + '|' + window.cadcraft.doc.version);
  const before = await state();
  const dialog = 'dialog[data-wmfout][open]';

  /** Export from the open dialog as `kind`; the downloaded bytes. */
  const save = async (kind, name) => {
    await page.selectOption('#cc-wmfout-type', kind);
    if (name) await page.fill('#cc-wmfout-name', name);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click(dialog + ' button[data-key="ok"]')]);
    const file = OUT + '/' + dl.suggestedFilename();
    await dl.saveAs(file);
    await wait();
    return { file, name: dl.suggestedFilename(), bytes: new Uint8Array(fs.readFileSync(file)) };
  };
  /** Paint a metafile in the page with CadCraft's own metafile painter and screenshot it. */
  const paint = async (bytes, shot) => {
    const info = await cc(async (b) => {
      const src = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /\/metafile-out\.js/.test(n));
      const M = await import(src.replace('metafile-out.js', 'metafile.js'));
      const mf = M.readMetafile(new Uint8Array(b));
      const r = mf.rect, w = 900, px = w / (r.x1 - r.x0), h = Math.ceil((r.y1 - r.y0) * px);
      const c = document.createElement('canvas'); c.id = 'mw1326'; c.width = w; c.height = h;
      c.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;border:1px solid #888;background:#fff';
      document.body.append(c);
      const g = c.getContext('2d');
      g.setTransform(px, 0, 0, px, -r.x0 * px, -r.y0 * px);
      let err = '';
      try { M.paintMetafile(g, mf, { px }); } catch (e) { err = e.message; }
      return { src, err, skipped: mf.skippedCount, drawn: mf.drawn };
    }, [...bytes]);
    await page.locator('#mw1326').screenshot({ path: OUT + '/' + shot + '.png' });
    await cc(() => document.getElementById('mw1326').remove());
    return info;
  };

  console.log('== preselected objects, EMF is the default');
  await cc(() => window.cadcraft.host.setSelection(new Set([...window.cadcraft.doc.model.values()].map((e) => e.id))));
  await typeCmd('WMFOUT');
  await page.waitForSelector(dialog, { timeout: 15000 });
  ok(await page.inputValue('#cc-wmfout-type') === 'emf', 'the type box starts on EMF');
  await page.screenshot({ path: OUT + '/1-dialog.png' });
  const emf = await save('emf', 'acceptance');
  ok(emf.name === 'acceptance.emf', 'the file takes the typed name', emf.name);
  const e = await read(emf.bytes, 'emf'), dv = new DataView(emf.bytes.buffer, emf.bytes.byteOffset);
  const fw = (dv.getInt32(32, true) - dv.getInt32(24, true)) / 100, fh = (dv.getInt32(36, true) - dv.getInt32(28, true)) / 100;
  ok(Math.abs(fw - 100) < 0.1 && fh > 89 && fh < 91.5, 'EMF frame is the selection (100 mm wide)', [fw, fh]);
  ok(!e.empty && e.stats.ellipses === 1 && e.stats.paths === 1 && e.stats.curves >= 2 && e.texts.map((t) => t.text).join() === 'Plan A,Turned' && e.texts[1].rotation === 30, 'EMF read back: circle, arc, spline, fill with a hole, both texts (one at 30 degrees)', [e.stats, e.texts]);
  ok(/Wrote acceptance\.emf: 8 objects/.test(await history()), 'the command line says what was written', await history());
  let p = await paint(emf.bytes, '2-emf-painted');
  ok(!p.err && !p.skipped, 'EMF painted by CadCraft with nothing skipped', p);
  ok(await state() === before, 'the drawing is unchanged');
  ok(await cc(() => window.cadcraft.host.selection.size) === 8, 'the selection is kept');

  console.log('== asked to select, WMF');
  await cc(() => window.cadcraft.host.setSelection(new Set()));
  await typeCmd('WMFOUT'); await typeCmd('ALL'); await page.keyboard.press('Enter');
  await page.waitForSelector(dialog, { timeout: 15000 });
  const wmf = await save('wmf');
  ok(/\.wmf$/.test(wmf.name), 'a .wmf downloads', wmf.name);
  const w = await read(wmf.bytes, 'wmf'), wv = new DataView(wmf.bytes.buffer, wmf.bytes.byteOffset), mmu = 25.4 / wv.getUint16(14, true);
  ok(Math.abs(wv.getInt16(10, true) * mmu - fw) < 0.1 && Math.abs(wv.getInt16(12, true) * mmu - fh) < 0.1, 'WMF bounds are the same as the EMF frame', [wv.getInt16(10, true) * mmu, wv.getInt16(12, true) * mmu]);
  ok(!w.empty && w.stats.text === 0 && w.stats.polys >= 2 && w.stats.lines === 0, 'WMF read back: polylines and filled outlines', w.stats);
  p = await paint(wmf.bytes, '3-wmf-painted');
  ok(!p.err && !p.skipped, 'WMF painted by CadCraft with nothing skipped', p);
  await typeCmd('WMFOUT');
  await page.waitForSelector(dialog, { timeout: 15000 });
  ok(await page.inputValue('#cc-wmfout-type') === 'wmf', 'the last type chosen is kept');
  const n0 = downloads;
  await page.click(dialog + ' button[data-key="cancel"]'); await wait();
  ok(downloads === n0 && /Not exported/.test(await history()), 'Cancel writes nothing', await history());

  console.log('== nothing selected');
  await page.keyboard.press('Escape');
  await cc(() => window.cadcraft.host.setSelection(new Set()));
  await typeCmd('WMFOUT'); await page.keyboard.press('Enter'); await wait(800);
  ok(downloads === n0 && !(await page.$(dialog)) && /Nothing is selected/.test(await history()), 'a selection of nothing says so and writes no file', await history());

  console.log('== menu, and a layout');
  ok(await cc(() => !!document.querySelector('[data-cmd="WMFOUT"]')), 'WMFOUT has its menu button', await cc(() => document.querySelectorAll('[data-cmd="SVGOUT"]').length));
  await cc(() => {
    const d = window.cadcraft.doc;
    d.layouts.push({ name: 'Sheet1', paper: { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0 }, entities: new Map([[9001, { id: 9001, type: 'line', layer: '0', color: null, x1: 20, y1: 15, x2: 220, y2: 65 }]]) });
    d.setSpace('Sheet1');
  });
  await wait(600);
  await cc(() => window.cadcraft.host.setSelection(new Set([9001])));
  await typeCmd('WMFOUT');
  await page.waitForSelector(dialog, { timeout: 15000 });
  const lay = await save('emf', 'sheet');
  const lv = new DataView(lay.bytes.buffer, lay.bytes.byteOffset);
  ok(Math.abs((lv.getInt32(32, true) - lv.getInt32(24, true)) / 100 - 200) < 0.1 && Math.abs((lv.getInt32(36, true) - lv.getInt32(28, true)) / 100 - 50) < 0.1, 'a paper-space line is written at its size on paper (200 x 50 mm)', [lv.getInt32(32, true) / 100, lv.getInt32(36, true) / 100]);
  const real = problems.filter((x) => !/status of 429/.test(x));   // 429: the server's own rate limit while many test runs load the lab
  ok(!real.length, 'no page errors (' + (problems.length - real.length) + ' rate-limit responses set aside)', real.slice(0, 5));
} finally {
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed, ' + Math.round((Date.now() - t0) / 1000) + ' s');
}
process.exit(fail ? 1 : 0);
