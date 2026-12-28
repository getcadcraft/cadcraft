#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// lane: browser
// time-limit: 300
/**
 * browser-MW.1462-bconvert.mjs: BCONVERT's Primary copy, Layer0 and paragraph text in CadCraft's lab build (row MW.1462).
 *   flock -w 1500 /var/lock/cmp-browser.lock tools/gpu-remote/run.sh --session mw1462 --lab --timeout 600 -- tools/cadcraft-test/browser-MW.1462-bconvert.mjs
 * Three rectangles with a circle and a paragraph text on layers A, A and B. Prints "N passed, M failed".
 */
import path from 'node:path';
import fs from 'node:fs';
import { launch, labCookie, BASE } from '../gpu-remote/browser.mjs';
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const browser = await launch({});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
await ctx.addCookies(labCookie());
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); } catch { /* */ } });
const page = await ctx.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
const cc = (fn, arg) => page.evaluate(fn, arg);
const typeCmd = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await page.waitForTimeout(200); };
const history = () => cc(() => document.querySelector('[data-history]')?.textContent || '');
const shotDir = path.join(process.cwd(), 'tmp', 'mw1462');
fs.mkdirSync(shotDir, { recursive: true });
const TEXTS = ['Pump one\nfirst line', 'Pump two\nsecond line', 'Tank three\nthird line'];
try {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => !!window.cadcraft?.view && !!window.cadcraft?.doc, null, { timeout: 90000 });
  await cc((texts) => {
    const d = window.cadcraft.doc;
    window.ccIds = [];
    d.change('fixture', () => {
      d.addLayer({ name: 'A', color: 1 }); d.addLayer({ name: 'B', color: 3 });
      texts.forEach((s, i) => {
        const layer = i === 2 ? 'B' : 'A', ox = i * 60;
        window.ccIds.push([
          d.add({ type: 'poly', layer, closed: true, pts: [{ x: ox, y: 0 }, { x: ox + 40, y: 0 }, { x: ox + 40, y: 24 }, { x: ox, y: 24 }] }).id,
          d.add({ type: 'circle', layer, cx: ox + 9, cy: 12, r: 5 }).id,
          d.add({ type: 'text', layer, x: ox + 17, y: 18, h: 2.5, rot: 0, ha: 'left', va: 'top', wf: 1, ww: 22, s }).id,
        ]);
      });
    });
    window.cadcraft.host.zoomWindow({ x: -10, y: -20 }, { x: 170, y: 44 });
  }, TEXTS);
  await page.waitForTimeout(600);
  const clip = await cc(() => { const r = document.querySelector('[data-over]').getBoundingClientRect(); return { x: Math.floor(r.left), y: Math.floor(r.top), width: Math.floor(r.width), height: Math.floor(r.height) }; });
  const shot = async (n) => { await cc(() => window.cadcraft.host.setSelection(new Set())); await page.mouse.move(5, 5); await page.waitForTimeout(500); const b = await page.screenshot({ clip }); fs.writeFileSync(path.join(shotDir, n + '.png'), b); return b; };
  // pixels that differ, and pixels of each layer's color (red A, green B, blue after the change)
  const look = (a, b) => cc(async ([a, b]) => {
    const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
    const data = async (s) => { const i = await load('data:image/png;base64,' + s); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return { d: g.getImageData(0, 0, i.width, i.height).data, w: i.width }; };
    const A = await data(a), B = b ? await data(b) : null;
    const o = { diff: 0, red: 0, green: 0, blue: 0, redThird: 0, blueThird: 0, greenThird: 0 };
    for (let k = 0; k < A.d.length; k += 4) {
      const [r, g, bl] = [A.d[k], A.d[k + 1], A.d[k + 2]], x = (k / 4) % A.w;
      if (B && Math.abs(r - B.d[k]) + Math.abs(g - B.d[k + 1]) + Math.abs(bl - B.d[k + 2]) > 60) o.diff++;
      const c = r > 150 && g < 80 && bl < 80 ? 'red' : g > 150 && r < 80 && bl < 80 ? 'green' : bl > 150 && r < 80 && g < 80 ? 'blue' : null;
      if (c) { o[c]++; if (x > A.w * 0.66) o[c + 'Third']++; }
    }
    return o;
  }, [a.toString('base64'), b ? b.toString('base64') : null]);
  const before = await shot('before');
  const state = () => cc(() => { const d = window.cadcraft.doc, b = d.blocks.get('Pump'); const ins = d.all().filter((e) => e.type === 'insert');
    return { n: d.all().length, block: b ? { base: b.base, ents: b.entities.map((e) => [e.type, e.layer, e.color, e.lt, e.lw]), att: (b.attdefs || []).map((a) => ({ tag: a.tag, def: a.def, ml: a.ml, ww: a.ww, layer: a.layer, color: a.color })) } : null, ins: ins.map((e) => [e.x, e.y, e.layer, e.attrs?.TEXT1]).sort((p, q) => p[0] - q[0]) }; });

  await cc(() => window.cadcraft.host.setSelection(new Set(window.ccIds[0])));
  await typeCmd('BCONVERT'); await typeCmd('T'); await typeCmd('L');
  ok(/Layer0 = Yes/.test(await history()), 'the Layer0 line shows');
  await typeCmd(''); await typeCmd('Pump'); await typeCmd('');
  let h = await history();
  ok(/3 copies found; 1 text differs and becomes attribute TEXT1/.test(h), 'three copies found', h.slice(-300));
  await typeCmd('');   // the tag
  await typeCmd('P');
  const sel = await cc(() => window.cadcraft.host.selection.size);
  ok(sel === 9, 'Primary: all copies are highlighted', String(sel));
  await typeCmd('N');
  ok(await cc(() => window.cadcraft.host.selection.size === 3 && window.ccIds[1].every((id) => window.cadcraft.host.selection.has(id))), 'Next highlights the second copy alone');
  await typeCmd('V');
  ok(await cc(() => window.ccIds[0].every((id) => window.cadcraft.host.selection.has(id))), 'PreVious goes back to the first');
  await page.screenshot({ path: path.join(shotDir, 'picking.png') });
  const pt = await cc(() => { const r = document.querySelector('[data-over]').getBoundingClientRect(); const s = window.cadcraft.view.toScreen(160, 12); return { x: r.left + s.x, y: r.top + s.y }; });   // the third rectangle's right side
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(400);
  h = await history();
  ok(/made from copy 3 of 3/.test(h), 'a click on the third copy makes it the primary', h.slice(-300));
  await typeCmd('Y');
  await page.waitForTimeout(500);
  let s = await state();
  ok(s.block?.base.x === 120 && s.block?.base.y === 0, 'the base point is the third copy\'s', JSON.stringify(s.block?.base));
  ok(s.block?.att[0]?.def === TEXTS[2] && s.block.att[0].ml === true && s.block.att[0].ww === 22, 'the attribute default is the third text, multiline', JSON.stringify(s.block?.att));
  ok(s.block?.ents.length === 2 && s.block.ents.every(([, l, c, lt, lw]) => l === '0' && c === 0 && lt === 'ByBlock' && lw === -2) && s.block.att[0].layer === '0' && s.block.att[0].color === 0, 'definition objects on layer 0, ByBlock', JSON.stringify(s.block?.ents));
  ok(s.ins.length === 3 && s.ins.map((i) => i[2]).join() === 'A,A,B' && s.ins.map((i) => i[3]).join('|') === TEXTS.join('|'), 'references on A, A, B with their own texts', JSON.stringify(s.ins));
  const after = await shot('after');
  let px = await look(before, after);
  console.log('   picture before/after: ' + JSON.stringify(px));
  const inked = await look(before);
  ok(px.diff <= Math.max(60, (inked.red + inked.green) * 0.03), 'the picture before and after is the same', JSON.stringify(px));
  // layer A's color: both inserts follow (attribute text included), B's stays
  await cc(() => window.cadcraft.doc.change('LAYER', () => window.cadcraft.doc.setLayer('A', { color: 5 })));
  const blueShot = await shot('layer-a-blue');
  const bp = await look(blueShot);
  console.log('   after layer A turns blue: ' + JSON.stringify(bp));
  ok(bp.red === 0 && bp.blue > inked.red * 0.8 && bp.greenThird > 0 && bp.blueThird === 0, 'layer A color changed: both its references follow, B stays', JSON.stringify([inked, bp]));
  // a dashed layer linetype reaches the ByBlock definition
  await cc(() => window.cadcraft.doc.change('LAYER', () => window.cadcraft.doc.setLayer('A', { linetype: 'DASHED' })));
  const dashed = await look(await shot('layer-a-dashed'));
  console.log('   after layer A is dashed: ' + JSON.stringify(dashed));
  ok(dashed.blue < bp.blue * 0.92 && Math.abs(dashed.green - bp.green) <= 20, 'layer A dashed: its references draw dashed', JSON.stringify([bp.blue, dashed.blue]));
  // undo the two layer changes, then BCONVERT itself
  for (let i = 0; i < 2; i++) { await page.click('[data-cmd-input]'); await page.keyboard.press('Control+z'); await page.waitForTimeout(400); }
  await page.click('[data-cmd-input]'); await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  s = await state();
  ok(s.n === 9 && !s.block && s.ins.length === 0, 'one Undo of BCONVERT restores the drawing', JSON.stringify([s.n, !!s.block]));
  await page.click('[data-cmd-input]'); await page.keyboard.press('Control+y'); await page.waitForTimeout(400);
  ok((await state()).ins.length === 3, 'redo puts the block back');
  // the attribute editor and Properties keep the lines
  const third = await cc(() => window.cadcraft.doc.all().find((e) => e.type === 'insert' && e.x === 120).id);
  await cc((id) => window.cadcraft.host.setSelection(new Set([id])), third);
  await page.waitForTimeout(500);
  const prop = await cc(() => { const i = document.querySelector('[data-attr="TEXT1"]'); return i ? [i.tagName, i.value] : null; });
  ok(prop?.[0] === 'TEXTAREA' && prop[1] === TEXTS[2], 'Properties shows the value on its lines', JSON.stringify(prop));
  await page.screenshot({ path: path.join(shotDir, 'properties.png') });
  await typeCmd('BATTMAN');
  await page.waitForSelector('dialog [data-bm="def"]', { timeout: 5000 }).catch(() => {});
  const bm = await cc(() => { const i = document.querySelector('dialog [data-bm="def"]'); return i ? [i.tagName, i.value] : null; });
  ok(bm?.[0] === 'TEXTAREA' && bm[1] === TEXTS[2], 'the block attribute manager shows the default on its lines', JSON.stringify(bm));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  console.log('   properties field: ' + JSON.stringify(prop));
  await typeCmd('EATTEDIT');
  await page.waitForSelector('dialog.cc-attdlg [data-att-value]', { timeout: 5000 }).catch(() => {});
  const ed = await cc(() => { const i = document.querySelector('dialog.cc-attdlg [data-att-value]'); return i ? [i.tagName, i.value] : null; });
  ok(ed?.[0] === 'TEXTAREA' && ed[1] === TEXTS[2], 'the attribute editor shows both lines', JSON.stringify(ed));
  await page.screenshot({ path: path.join(shotDir, 'eattedit.png') });
  await page.fill('dialog.cc-attdlg [data-att-value]', 'Tank 3\nchecked');
  await page.click('dialog.cc-attdlg button[data-key="ok"]');
  await page.waitForTimeout(300);
  ok((await state()).ins[2][3] === 'Tank 3\nchecked', 'an edit keeps the line break');
  await page.click('[data-cmd-input]'); await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  const made = await shot('made');
  // DXF out and in, opened as the drawing
  for (const fmt of ['dxf2000', 'dxf']) {
    const got = await cc(async (fmt) => {
      const url = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /\/doc\.js(\?|$)/.test(n)) || '/assets/apps/cadcraft/dev/doc.js';
      const dir = url.replace(/doc\.js.*$/, ''), q = url.includes('?') ? url.slice(url.indexOf('?')) : '';
      const dxf = await import(dir + 'dxf.js' + q);
      const d = window.cadcraft.doc;
      window.ccKeep ??= dxf.writeDxf(d).text;
      const text = fmt === 'dxf' ? dxf.writeDxf(d).text : (await import(dir + 'dxf2000.js' + q)).writeDxf2000(d).text;
      const r = dxf.readDxf(text);
      d.load(r);
      window.cadcraft.host.zoomWindow({ x: -10, y: -20 }, { x: 170, y: 44 });
      const ins = d.all().filter((e) => e.type === 'insert').sort((a, b) => a.x - b.x);
      const att = [...d.blocks.values()].find((b) => b.name.toUpperCase() === 'PUMP')?.attdefs?.[0];   // R12 names are upper case
      return { texts: ins.map((e) => e.attrs?.TEXT1), layers: ins.map((e) => e.layer), ml: att?.ml, ww: att?.ww, def: att?.def };
    }, fmt);
    ok(JSON.stringify(got.texts) === JSON.stringify(TEXTS) && got.layers.join() === 'A,A,B' && got.ml === true && got.def === TEXTS[2], fmt + ' saved and reopened: the three texts and the references', JSON.stringify(got));
    const re = await shot('reopen-' + fmt);
    const q = await look(made, re);
    console.log('   ' + fmt + ' reopened against before: ' + JSON.stringify(q));
    ok(q.diff <= Math.max(60, (inked.red + inked.green) * 0.03), fmt + ' reopened: the same picture', JSON.stringify(q));
  }
} catch (e) { fail++; console.log('  FAIL exception: ' + e.message); }
const real = problems.filter((p) => !/status of 429/.test(p));
ok(real.length === 0, 'no console errors', real.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
