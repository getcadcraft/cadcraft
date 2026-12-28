#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-lbrn.mjs — MW.1341 in the real page (/lab/cadcraft): drop a .lbrn2 (new drawing, the list of what was left out, Open the
 * Laser panel, its three layers), open the .lbrn of the same job through Open, a save and reopen, INSERT from a file, a cut-off file
 * and an XML file of another kind.
 *   tools/gpu-remote/run.sh --session mw1341 --lab --timeout 600 -- tools/cadcraft-test/browser-lbrn.mjs
 */
import fs from 'node:fs';
import { launch, labCookie, BASE, machine } from '../gpu-remote/browser.mjs';
import { sample } from './lbrn-sample.mjs';

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const browser = await launch({});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
await ctx.addCookies(labCookie());
await ctx.addInitScript(() => { try { localStorage.setItem('cadcraft.tour', 'skipped'); localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-tours', 'off'); localStorage.setItem('cc-autofocus', 'off'); localStorage.setItem('cc-fit', 'never'); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
const problems = [];
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/429|favicon|ERR_|Failed to load resource/.test(m.text())) problems.push(m.text()); });
const T = (ms) => page.waitForTimeout(ms);
fs.mkdirSync('tmp/mw1341', { recursive: true });
const shot = (n) => page.screenshot({ path: 'tmp/mw1341/' + n + '.png' });
const history = () => page.evaluate(() => document.querySelector('.cc-history')?.textContent || '');
const state = () => page.evaluate(() => {
  const d = window.cadcraft.doc;
  return { name: d.meta.name, source: d.meta.source, units: d.meta.units, types: [...d.model.values()].map((e) => e.type).sort().join(','), layers: [...d.layers.keys()].join(','), laser: d.meta.laser || null, pictures: d.pictures ? d.pictures.size : 0 };
});
const file = (name, text) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(text) });
const open = async (name, text) => page.setInputFiles('[data-file]', file(name, text));
const EXPECT = 'ellipse,insert,poly,poly,poly,spline,text';
const panelRows = () => page.evaluate(() => Object.fromEntries(['C00', 'C01', 'C02'].map((n) => {
  const row = document.querySelector('[data-laser-panel] [data-lp-layer="' + n + '"]');
  const v = (k) => row?.querySelector('[data-lp="' + k + '"]')?.value ?? null;
  return [n, row ? { mode: v('mode'), power: v('power'), speed: v('speed'), passes: v('passes') } : null];
})));

try {
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.cadcraft && !!window.cadcraft.commands, null, { timeout: 60000 });
  await T(1000);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  console.log('machine: ' + await machine(page));

  console.log('\n== drop a .lbrn2');
  await page.evaluate((text) => {
    const dt = new DataTransfer(); dt.items.add(new File([text], 'job.lbrn2'));
    const c = document.querySelector('canvas'), r = c.getBoundingClientRect();
    for (const type of ['dragenter', 'dragover', 'drop']) c.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }));
  }, sample(true));
  await page.waitForSelector('[data-lbrn-report]');
  const report = await page.evaluate(() => document.querySelector('dialog[open]').textContent);
  console.log('  dialog: ' + report);
  ok(/7 shapes on 3 layers/.test(report) && /runBlower/.test(report), 'the dialog gives the summary and what was left out');
  await shot('1-dialog');
  let s = await state();
  ok(s.types === EXPECT && s.units === 'millimeters' && s.pictures >= 1, 'the drawing: ' + s.types);
  ok(s.layers === '0,C00,C01,C02', 'layers ' + s.layers);
  await page.getByRole('button', { name: 'Open the Laser panel' }).click();
  await page.waitForSelector('[data-laser-panel]:not([hidden]) [data-lp-layer="C00"]');
  await T(600);
  const rows = await panelRows();
  console.log('  panel: ' + JSON.stringify(rows));
  ok(rows.C00?.mode === 'cut' && rows.C00.speed === '600' && rows.C00.power === '80' && rows.C00.passes === '1', 'C00 cut 600 mm/min 80 %');
  ok(rows.C01?.mode === 'fill' && rows.C01.speed === '9000' && rows.C01.power === '30' && rows.C01.passes === '2', 'C01 fill 9000 mm/min 30 % 2 passes');
  ok(rows.C02?.mode === 'off', 'C02 not sent');
  await shot('2-panel');
  await page.selectOption('[data-laser-panel] [data-lp-layer="C02"] select[data-lp="mode"]', 'cut'); await T(600);
  const on = (await panelRows()).C02;
  ok(on?.mode === 'cut' && on.speed === '1200' && on.power === '50', 'turning C02 on brings back 1200 mm/min 50 %', JSON.stringify(on));
  await page.selectOption('[data-laser-panel] [data-lp-layer="C02"] select[data-lp="mode"]', 'off'); await T(400);
  await page.evaluate(() => window.cadcraft.doc.undo()); await page.evaluate(() => window.cadcraft.doc.undo()); await T(400);
  const pic = await page.evaluate(async () => { const d = window.cadcraft.doc, rec = [...d.pictures.values()][0]; try { const bm = await createImageBitmap(new Blob([rec.bytes], { type: rec.mime })); return bm.width + 'x' + bm.height; } catch (e) { return String(e); } });
  ok(pic === '4x2', 'the picture is a picture the browser draws', pic);
  ok(!/still loading/.test(await page.locator('[data-laser-panel]').textContent()), 'the panel has read the picture');
  const dropped = JSON.stringify([s.types, s.laser.layers]);
  await page.locator('[data-laser-panel] .cc-align-close').click();

  console.log('\n== a cut-off file and an XML file of another kind');
  const tabs = () => page.locator('[data-doctabs] [role="tab"]').count();
  const n0 = await tabs(), before = JSON.stringify(await state());
  await open('cut.lbrn2', sample(true).slice(0, 900));
  await T(2000);
  ok(/cut off or damaged/.test(await history()), 'cut-off file refused in words');
  await open('other.lbrn', '<?xml version="1.0"?><svg><rect/></svg>');
  await T(2000);
  ok(/XML file of another kind/.test(await history()), 'other XML refused in words');
  ok(JSON.stringify(await state()) === before && (await tabs()) === n0, 'nothing changed');

  console.log('\n== Open the .lbrn of the same job');
  await open('job.lbrn', sample(false));
  await page.waitForSelector('[data-lbrn-report]');
  await page.getByRole('button', { name: 'Close', exact: true }).last().click();
  s = await state();
  ok(s.source === 'job.lbrn' && JSON.stringify([s.types, s.laser.layers]) === dropped, 'the same drawing and settings', s.source + ' ' + s.types);
  await page.evaluate(() => window.cadcraft.view.fit()); await T(800);
  await shot('3-drawing');

  console.log('\n== save and reopen');
  for (const fmt of ['dwg', 'dxf2000']) {
    const dl = page.waitForEvent('download');
    await page.evaluate((f) => { window.cadcraft.host.saveFile(f, false); }, fmt);
    const d = await dl, chunks = []; for await (const c of await d.createReadStream()) chunks.push(c);
    const name = 'back-' + fmt + (fmt === 'dwg' ? '.dwg' : '.dxf');
    await page.setInputFiles('[data-file]', { name, mimeType: 'application/octet-stream', buffer: Buffer.concat(chunks) });
    await page.waitForFunction((n) => window.cadcraft.doc.meta.source === n, name);
    await T(1500);
    const r = await state();
    ok(r.types === EXPECT && r.laser?.layers?.find((l) => l.name === 'C01')?.speed === 9000, fmt + ' keeps the objects and the laser settings', r.types);
  }

  console.log('\n== INSERT from a file');
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  const got = await (async () => {
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.evaluate(() => { window.showOpenFilePicker = undefined; window.__got = window.cadcraft.host.pickDrawing(); })]);
    await fc.setFiles(file('again.lbrn2', sample(true)));
    return page.evaluate(() => window.__got.then((g) => g && { n: g.drawing.entities.length, file: g.fileName }));
  })();
  ok(got?.n === 7 && got.file === 'again.lbrn2', 'a laser project file can be picked to insert', JSON.stringify(got));
  const typeCmd = async (v) => { await page.click('[data-cmd-input]'); if (v) await page.keyboard.type(v); await page.keyboard.press('Enter'); await T(400); };
  await page.locator('[data-doctabs] [role="tab"]').first().click(); await T(500);
  await typeCmd('NEW'); await T(1000);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await typeCmd('INSERT');
  const [fc2] = await Promise.all([page.waitForEvent('filechooser'), typeCmd('F')]);
  await fc2.setFiles(file('placed.lbrn2', sample(true)));
  await T(2000);
  const dlgText = await page.evaluate(() => document.querySelector('dialog[open]')?.textContent || '');
  if (dlgText) { console.log('  insert dialog: ' + dlgText); await page.locator('dialog[open] button').last().click(); await T(600); }
  await typeCmd('10,10'); await typeCmd(''); await T(800);
  const ins = await page.evaluate(() => { const d = window.cadcraft.doc; const i = [...d.model.values()].find((e) => e.type === 'insert'); return i && { block: i.block, n: d.blocks.get(i.block)?.entities.length, pic: [...d.blocks.keys()].some((n) => n.startsWith('*ILBRN')), pictures: d.pictures?.size || 0 }; });
  ok(ins?.n === 7 && ins.pic && ins.pictures >= 1, 'INSERT, F places the file as a block with its picture', JSON.stringify(ins) + ' ' + (await history()).slice(-300));
  await shot('4-inserted');
  ok(problems.length === 0, 'no page errors', problems.slice(0, 5).join(' | '));
} catch (e) {
  fail++; console.log('  FAIL ' + (e.stack || e));
  try { await shot('fail'); } catch {}
}
console.log(`\n${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
