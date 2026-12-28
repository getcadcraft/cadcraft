#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * MW.1255 in the lab: SAVEAS's DXF choices (and -SAVEAS from a script), PURGE's list, and the drawing tabs' middle click, menu and place.
 *   tools/gpu-remote/run.sh --session mw1255 --lab --timeout 600 -- tools/cadcraft-test/browser-save-purge-tabs.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch, labCookie, BASE } from '../gpu-remote/browser.mjs';

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' : ' + extra : '')); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-mw1255-'));
fs.mkdirSync('tmp', { recursive: true });

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
await ctx.addCookies(labCookie());
await ctx.addInitScript(() => { delete window.showSaveFilePicker; try { localStorage.setItem('cc-fit', 'never'); } catch {} });   // saves download, so the test can read them; no short-window advice over the page
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
const problems = [];
// the shared test admin is rate limited (429) on the library session calls after many runs: not this row's
page.on('console', (m) => { if (m.type() === 'error' && !(/status of 429/.test(m.text()) && /\/api\/(library\/connect-auto|account\/library-session)/.test(m.location()?.url || ''))) problems.push('console: ' + m.text() + ' ' + (m.location()?.url || '')); });
page.on('response', (r) => { if (r.status() >= 400) console.log('  http ' + r.status() + ' ' + r.url()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
const wait = (ms = 250) => page.waitForTimeout(ms);
const history = () => page.evaluate(() => document.querySelector('[data-history]')?.textContent || '');
const typeCmd = async (s) => { await page.click('[data-cmd-input]'); await page.keyboard.type(s); await page.keyboard.press('Enter'); await wait(); };
const download = async (action) => {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), action()]);
  const file = path.join(tmp, dl.suggestedFilename());
  await dl.saveAs(file);
  return { name: dl.suggestedFilename(), text: fs.readFileSync(file, 'utf8'), file };
};
const pairs = (t) => { const l = t.split(/\r?\n/), o = []; for (let i = 0; i + 1 < l.length; i += 2) o.push([Number(l[i]), l[i + 1]]); return o; };
/** The objects of the ENTITIES section as { type, codes }, and the names of the layer table. */
function read(t) {
  const out = { ents: [], layers: [], styles: [] };
  let section = '', cur = null, table = '';
  for (const [c, v] of pairs(t)) {
    if (c === 2 && cur?.type === 'SECTION') { section = v; continue; }
    if (c === 0) { cur = { type: v, g: [] }; if (v === 'ENDSEC') section = ''; if (section === 'ENTITIES') out.ents.push(cur); if (section === 'TABLES' && v === 'LAYER') table = 'L'; else if (section === 'TABLES' && v === 'STYLE') table = 'S'; else table = ''; continue; }
    cur?.g.push([c, v]);
    if (c === 2 && table === 'L') out.layers.push(v);
    if (c === 2 && table === 'S') out.styles.push(v);
  }
  return out;
}

try {
  await page.goto(BASE + '/lab/cadcraft?space=model', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft);
  await page.evaluate(() => { for (const k of ['cadcraft.saveFormat', 'cadcraft.dxfVersion', 'cadcraft.drawingTabs', 'cadcraft.savePreview']) localStorage.removeItem(k); });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft);
  await page.keyboard.press('Escape');

  console.log('\n== Lane 1: DXF choices');
  await typeCmd('LINE'); await typeCmd('1.23456789,2.34567891'); await typeCmd('41.98765432,2.34567891'); await typeCmd('');
  await typeCmd('LINE'); await typeCmd('1.23456789,12.34567891'); await typeCmd('41.98765432,22.11111111'); await typeCmd('');
  await typeCmd('LINE'); await typeCmd('0,30'); await typeCmd('40,30'); await typeCmd('');
  await typeCmd('CIRCLE'); await typeCmd('20,50'); await typeCmd('5.55555555');
  const ids = await page.evaluate(() => {
    const { doc, host, view } = window.cadcraft;
    const all = [...doc.model.values()];
    doc.change('t', () => { doc.addLayer({ name: 'PICKED', color: 1 }); doc.addLayer({ name: 'NOTPICKED', color: 3 }); });
    doc.change('t', () => { for (const [i, e] of all.entries()) doc.update(e.id, { ...e, layer: i < 2 ? 'PICKED' : 'NOTPICKED' }); });
    view.zoomExtents?.();
    host.setSelection(new Set(all.slice(0, 2).map((e) => e.id)));
    return all.map((e) => e.type);
  });
  ok(ids.join() === 'line,line,line,circle', 'three lines and a circle drawn', ids.join());
  await typeCmd('SAVEAS');
  await page.waitForSelector('dialog[open] input[name="cc-format"]');
  ok(await page.isHidden('dialog[open] [data-dxfopt]'), 'DWG chosen: no DXF choices shown');
  await page.check('dialog[open] input[value="dxf2000"]');
  await page.selectOption('dialog[open] input[value="dxf2000"] ~ * select[data-dxf-version]', '2018');
  const shown = await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return { box: !d.querySelector('[data-dxfopt]').hidden, dec: d.querySelector('#cc-dxfopt-dec').value, scope: [...d.querySelector('#cc-dxfopt-scope').options].map((o) => o.textContent + (o.selected ? '*' : '')), pic: d.querySelector('#cc-dxfopt-pic').checked }; });
  ok(shown.box && shown.dec === '16' && shown.scope.join() === 'Whole drawing*,Selected objects (2)' && shown.pic === true, 'DXF 2018: Decimals 16, Whole drawing, Selected objects (2), Preview as Settings says (on)', JSON.stringify(shown));
  await page.fill('#cc-dxfopt-dec', '3');
  await page.selectOption('#cc-dxfopt-scope', 'selection');
  await page.uncheck('#cc-dxfopt-pic');
  await page.screenshot({ path: 'tmp/mw1255-saveas.png' });
  const a = await download(() => page.click('dialog[open] button[data-key="ok"]'));
  const ra = read(a.text);
  ok(/selection\.dxf$/.test(a.name) && /AC1032/.test(a.text), 'a DXF 2018 copy named "... selection.dxf"', a.name);
  ok(ra.ents.length === 2 && ra.ents.every((e) => e.type === 'LINE'), 'the file holds the two lines only', ra.ents.map((e) => e.type).join());
  const coords = ra.ents.flatMap((e) => e.g.filter(([c]) => [10, 20, 11, 21].includes(c)).map(([, v]) => v));
  ok(coords.length === 8 && coords.every((v) => /^-?\d+(\.\d{1,3})?$/.test(v)) && coords.includes('1.235'), 'coordinates have three decimals', coords.join(' '));
  ok(ra.layers.sort().join() === '0,PICKED', 'the layers those two lines use and no others', ra.layers.join());
  ok(!/THUMBNAILIMAGE/.test(a.text), 'Preview unticked: no picture in the file');
  const after = await page.evaluate(() => ({ dirty: window.cadcraft.doc.dirty, n: window.cadcraft.doc.model.size, fmt: window.cadcraft.doc.meta.saveFormat || null }));
  ok(after.dirty && after.n === 4 && after.fmt === null, 'the drawing keeps its own file and stays unsaved', JSON.stringify(after));
  await page.evaluate(() => { const { doc, host } = window.cadcraft; host.setSelection(new Set([...doc.model.keys()].slice(0, 2))); });
  await typeCmd('SAVEAS');
  await page.waitForSelector('dialog[open] input[name="cc-format"]');
  await page.check('dialog[open] input[value="dxf2000"]');
  const kept = await page.evaluate(() => ({ dec: document.querySelector('#cc-dxfopt-dec').value, scope: document.querySelector('#cc-dxfopt-scope').value, pic: document.querySelector('#cc-dxfopt-pic').checked }));
  ok(kept.dec === '3' && kept.scope === 'selection' && kept.pic === false, 'the choices are remembered for the session', JSON.stringify(kept));
  await page.selectOption('#cc-dxfopt-scope', 'all');
  await page.check('#cc-dxfopt-pic');
  const b = await download(() => page.click('dialog[open] button[data-key="ok"]'));
  ok(read(b.text).ents.length === 4 && /THUMBNAILIMAGE/.test(b.text), 'whole drawing with Preview: four objects and the thumbnail section', String(read(b.text).ents.length));
  await page.setInputFiles('[data-file]', b.file);
  await page.waitForFunction((n) => window.cadcraft.doc.meta.source === n && window.cadcraft.doc.model.size > 0, path.basename(b.file), { timeout: 60000 });
  ok(await page.evaluate(() => window.cadcraft.doc.model.size) === 4, 'that file opens again in CadCraft');
  // the script form
  const s = await download(() => page.evaluate(() => { window.cadcraft.host.runScriptText('t.scr', '-SAVEAS\nX\n2018\n1\nW\nN\n'); }));
  const sc = read(s.text).ents.flatMap((e) => e.g.filter(([c]) => [10, 20].includes(c)).map(([, v]) => v));
  ok(!/THUMBNAILIMAGE/.test(s.text) && sc.length > 0 && sc.every((v) => /^-?\d+(\.\d)?$/.test(v)), '-SAVEAS in a script takes the choices (one decimal, no picture)', sc.join(' '));

  console.log('\n== Lane 2: PURGE');
  await page.evaluate(() => window.cadcraft.doc.markSaved());
  await typeCmd('NEW');
  await page.evaluate(() => {
    const { doc } = window.cadcraft;
    doc.change('t', () => {
      doc.defineBlock({ name: 'LONELY', base: { x: 0, y: 0 }, entities: [{ type: 'insert', layer: '0', block: 'CHILD', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }] });
      doc.defineBlock({ name: 'CHILD', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: '0', x1: 0, y1: 0, x2: 1, y2: 1 }] });
      doc.addLayer({ name: 'SPARE-A', color: 1 }); doc.addLayer({ name: 'SPARE-B', color: 2 }); doc.addLayer({ name: 'USED', color: 3 });
      doc.setStyle('linetypes', 'SPARE-LT', { name: 'SPARE-LT', description: '', pattern: [1, -1] });
      doc.setStyle('textStyles', 'SpareText', { font: 'txt', h: 0, wf: 1, obl: 0 });
      doc.setStyle('dimStyles', 'SpareDim', {});
      doc.add({ type: 'line', layer: 'USED', x1: 0, y1: 0, x2: 9, y2: 9 });
    });
  });
  const snap = () => page.evaluate(() => { const d = window.cadcraft.doc; return [[...d.blocks.keys()].sort(), [...d.layers.keys()].sort(), [...d.linetypes.keys()], [...d.textStyles.keys()], [...d.dimStyles.keys()]].map((x) => x.join()).join('|'); });
  const before = await snap();
  await typeCmd('PURGE');
  await page.waitForSelector('dialog[data-purge][open]');
  const listed = await page.$$eval('[data-purge-item]', (x) => x.map((i) => i.dataset.purgeItem));
  ok(listed.join() === 'LONELY,SPARE-A,SPARE-B,SPARE-LT,SpareText,SpareDim', 'the unused things, grouped; USED, 0 and Standard not offered', listed.join());
  ok((await page.$$('[data-purge-group]')).length === 5 && /about [\d.]+ KB/.test(await page.textContent('[data-purge-total]')), 'five groups with a tick each and a total size', await page.textContent('[data-purge-total]'));
  await page.screenshot({ path: 'tmp/mw1255-purge.png' });
  await page.click('[data-purge-group="layer"]');
  ok(await page.$$eval('[data-purge-item^="SPARE-A"], [data-purge-item^="SPARE-B"]', (x) => x.every((i) => !i.checked)), 'a group tick unticks its items');
  await page.click('[data-purge-group="layer"]');
  await page.focus('[data-purge-item="SPARE-B"]');
  await page.keyboard.press('Space');
  ok(!(await page.isChecked('[data-purge-item="SPARE-B"]')), 'Space ticks and unticks');
  await page.keyboard.press('Enter');
  await wait(500);
  ok(!(await page.$('dialog[data-purge][open]')), 'Enter purges and closes');
  const gone = await snap();
  ok(gone === 'CHILD|0,SPARE-B,USED|||', 'ticked items gone, the unticked layer and the freed block stay', gone);
  const h = await history();
  ok(/Purged 5 unused items/.test(h) && /LONELY/.test(h) && /Purge again to remove what this freed/.test(h), 'the command line says what was removed and to purge again', h.slice(-500));
  await typeCmd('UNDO');
  ok((await snap()) === before, 'one Undo brings all back', await snap());
  await typeCmd('PURGE');
  await page.waitForSelector('dialog[data-purge][open]');
  await page.check('[data-purge-nested]');
  await page.click('[data-purge-go]');
  await wait(500);
  ok((await snap()) === '|0,USED|||', 'Nested too also removes what was freed', await snap());
  await typeCmd('UNDO');
  await typeCmd('-PURGE');
  ok(!(await page.$('dialog[data-purge][open]')) && (await snap()).startsWith('|0,SPARE-A,SPARE-B,USED|'), '-PURGE removes unused blocks only, no questions', await snap());
  await typeCmd('UNDO');
  await page.evaluate(() => window.cadcraft.host.runScriptText('p.scr', 'PURGE\n'));
  await wait(500);
  ok(!(await page.$('dialog[data-purge][open]')) && (await snap()).startsWith('|0,SPARE-A,'), 'PURGE in a script asks nothing', await snap());

  console.log('\n== Lane 3: drawing tabs');
  await page.evaluate(() => window.cadcraft.doc.markSaved());
  await typeCmd('NEW'); await typeCmd('NEW');
  const tabNames = () => page.$$eval('.cc-doctab-name', (x) => x.map((i) => i.textContent));
  const t0 = await tabNames();
  ok(t0.length >= 3, 'several drawings open', t0.join());
  await page.evaluate(() => window.cadcraft.doc.markSaved());
  await page.click('.cc-doctab >> nth=0', { button: 'middle' });
  await wait(500);
  const t1 = await tabNames();
  ok(t1.length === t0.length - 1, 'a middle click closes that drawing', t1.join());
  await page.evaluate(() => { const { doc } = window.cadcraft; doc.change('x', () => doc.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 1, y2: 1 })); });
  await page.click('.cc-doctab[aria-selected="true"]', { button: 'middle' });
  await page.waitForSelector('dialog[open]');
  ok(/Save/.test(await page.textContent('dialog[open]')), 'a changed drawing is asked about first');
  await page.keyboard.press('Escape'); await wait();
  ok((await tabNames()).length === t1.length, 'and Cancel keeps it');
  await page.click('.cc-doctab >> nth=0', { button: 'right' });
  await page.waitForSelector('[data-ctx-menu="doctab"]');
  const menu = await page.$$eval('[data-ctx-menu="doctab"] button', (x) => x.map((b) => b.textContent.trim() + (b.disabled ? ' (off)' : '')));
  ok(menu.join('|') === 'Save|Save as…|Close|Close the others|Close all|Copy the file path|Tile the open drawings side by side' || menu.join('|') === 'Save|Save as…|Close|Close the others|Close all|Copy the file path (off)|Tile the open drawings side by side', 'the tab menu', menu.join('|'));
  await page.screenshot({ path: 'tmp/mw1255-tabmenu.png' });
  await page.keyboard.press('Escape'); await wait();
  ok(!(await page.$('[data-ctx-menu="doctab"]')), 'Esc closes the menu');
  await typeCmd('NEW');
  const fresh = (await tabNames()).length - 1;
  await page.click('.cc-doctab >> nth=' + fresh, { button: 'right' });
  ok(await page.isDisabled('[data-ctx-menu="doctab"] [data-tab-act="path"]'), 'Copy the file path is off for a drawing never saved');
  await page.keyboard.press('Escape');
  await page.click('.cc-doctab >> nth=' + fresh, { button: 'right' });
  const saved = await download(() => page.click('[data-ctx-menu="doctab"] [data-tab-act="save"]'));
  await wait(800);
  await page.click('.cc-doctab >> nth=' + fresh, { button: 'right' });
  await page.click('[data-ctx-menu="doctab"] [data-tab-act="path"]');
  await wait(500);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch((e) => 'ERR ' + e.message));
  ok(clip === saved.name, 'after Save it copies the file name (a browser gives no folder)', clip + ' / ' + saved.name);
  await page.click('.cc-doctab >> nth=' + fresh, { button: 'right' });
  await page.click('[data-ctx-menu="doctab"] [data-tab-act="saveas"]');
  await page.waitForSelector('dialog[open] input[name="cc-format"]');
  ok(true, 'Save as… opens the dialog');
  await page.keyboard.press('Escape'); await wait();
  await page.click('.cc-doctab >> nth=0', { button: 'right' });
  await page.click('[data-ctx-menu="doctab"] [data-tab-act="tile"]');
  await wait(500);
  ok(await page.evaluate(() => !!window.cadcraft.view.panes), 'Tile side by side');

  const place = () => page.evaluate(() => { const s = document.querySelector('[data-doctabs]'), m = document.querySelector('main.cc'), tool = m.querySelector('.cc-tools'); const r = s.getBoundingClientRect(); return { above: r.bottom <= tool.getBoundingClientRect().top + 1, inStage: !!s.closest('[data-stage]'), h: Math.round(r.height), shown: !s.hidden && r.height > 0 }; });
  const setTabs = (v) => page.evaluate((val) => { const d = document.querySelector('[data-app-settings]'); const r = d.querySelector('input[name="ccDocTabs"][value="' + val + '"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }, v);
  let p = await place();
  ok(!p.above && p.inStage && p.shown, 'the start value: below the ribbon, where they were', JSON.stringify(p));
  ok(await page.$$eval('[data-app-settings] input[name="ccDocTabs"]', (x) => x.map((i) => i.value + (i.checked ? '*' : '')).join()) === 'above,below*', 'Settings has Drawing tabs, Below chosen');
  await setTabs('above'); await wait(600);
  p = await place();
  ok(p.above && !p.inStage && p.shown, 'Above the ribbon', JSON.stringify(p));
  await page.screenshot({ path: 'tmp/mw1255-above.png' });
  await page.click('.cc-doctab >> nth=1'); await wait();
  ok(await page.evaluate(() => document.querySelector('.cc-doctab[aria-selected="true"] .cc-doctab-name').textContent) === (await tabNames())[1], 'tabs still switch there');
  await page.click('.cc-doctab >> nth=1', { button: 'right' });
  ok(!!(await page.$('[data-ctx-menu="doctab"]')), 'the menu opens there too');
  await page.keyboard.press('Escape');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForFunction(() => !!window.cadcraft); await page.keyboard.press('Escape');
  await page.evaluate(() => { const { doc } = window.cadcraft; doc.change('x', () => doc.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 1, y2: 1 })); doc.markSaved(); });
  await typeCmd('NEW');
  p = await place();
  ok(p.above && p.shown, 'the choice is kept after a reload', JSON.stringify(p));
  await setTabs('below'); await wait(600);
  p = await place();
  ok(!p.above && p.inStage && p.shown, 'back below', JSON.stringify(p));
  const n = (await tabNames()).length;
  await page.click('.cc-doctab >> nth=0', { button: 'right' });
  await page.click('[data-ctx-menu="doctab"] [data-tab-act="others"]');
  await wait(800);
  if (await page.$('dialog[open]')) { await page.click('dialog[open] button:has-text("Discard")').catch(() => {}); await wait(800); }
  ok((await tabNames()).length === 0, 'Close the others leaves one drawing (the strip hides)', n + ' -> ' + (await tabNames()).join());
  await typeCmd('NEW');
  await page.evaluate(() => window.cadcraft.doc.markSaved());
  await page.click('.cc-doctab >> nth=0', { button: 'right' });
  await page.click('[data-ctx-menu="doctab"] [data-tab-act="all"]');
  await wait(800);
  ok(await page.evaluate(() => window.cadcraft.host.tabs.list.length) === 1, 'Close all');
} catch (e) {
  fail++; console.log('  FAIL (stopped) ' + e.message);
  await page.screenshot({ path: 'tmp/mw1255-stopped.png' }).catch(() => {});
}
ok(!problems.length, 'no console errors', problems.slice(0, 6).join(' | '));
await browser.close();
console.log(`browser-save-purge-tabs: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
