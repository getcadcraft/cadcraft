#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-rulers.mjs — api.rulers and api.guides (add-on API 1.8, 0.15 VX.1) and how guides are kept in the drawing.
 *
 *   node bin/test-cadcraft-rulers.mjs [--build dev|x.y] [--verbose]
 *
 * Runs CadCraft's real modules in Node with the stub host of bin/test-cadcraft-addons.mjs and its fixture add-on (tools/addons-test/cadcraft/pipes):
 *   - the API through startAddons(): every call, bad arguments refused, a locked set refuses edits, onChange hears changes and stops;
 *   - undo and redo of a guide, guides per space (model and a sheet);
 *   - with a page's own implementation present (host.rulers) the calls go to it, and `show` / `units` are held for the add-on and
 *     released when it is switched off (the person's setting comes back);
 *   - guides saved in DXF and read back (the CADCRAFT_GUIDES block), never written as objects, and a drawing without guides has no block.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BUILD = opt('--build', 'dev');
const VERBOSE = args.includes('--verbose');
const APP = opt('--app', null) || path.join(ROOT, 'public_html/assets/apps/cadcraft', BUILD);
const FIX = path.join(ROOT, 'tools/addons-test/cadcraft');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const Cmd = await load('commands.js');
const CA = await load('addons/cadcraft-api.js');
const A = await load('addons.js');
const { writeDxf, readDxf } = await load('dxf.js');

let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const throws = (fn) => { try { fn(); } catch (e) { return e; } return null; };

const doc = new Doc();
const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: () => {}, prompt: () => {}, setSelection() {}, onSelectionChange: () => () => {}, preview: () => {}, zoomExtents: () => {}, zoomWindow: () => {}, props: { schedule: () => {} } };
const eng = new Cmd.Engine(doc, host);
const mem = new Map();
const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const started = await CA.startAddons({
  doc, engine: eng, host, print: host.print, redraw: () => {},
  pickFile: async () => null, download: async () => {}, openDrawing: async () => {},
  base: pathToFileURL(FIX + '/').href, storage, packages: A.packageStore(null), noGlobal: true,
  fetchJson: async (u) => { try { return JSON.parse(fs.readFileSync(fileURLToPath(u), 'utf8')); } catch { return null; } },
  importer: (u) => import(u),
});
const api = globalThis.__testPipes;

console.log('\napi.rulers / api.guides without a page');
ok(api && api.version === '1.8' && typeof api.rulers?.show === 'function' && typeof api.rulers.shown === 'function' && typeof api.rulers.setOrigin === 'function' && typeof api.rulers.units === 'function', 'api.rulers has show, shown, setOrigin, units');
ok(['list', 'add', 'move', 'remove', 'clear', 'lock', 'onChange'].every((k) => typeof api.guides?.[k] === 'function'), 'api.guides has list, add, move, remove, clear, lock, onChange');
ok(api.rulers.shown() === false, 'rulers start off');
api.rulers.show(true); ok(api.rulers.shown() === true, 'show(true)');
ok(api.guides.list().length === 0, 'no guides at first');
const heard = []; const off = api.guides.onChange(() => heard.push(JSON.stringify(api.guides.list())));
const h = api.guides.add({ axis: 'h', at: 12.5 }), v = api.guides.add({ axis: 'v', at: -4 });
ok(typeof h === 'string' && typeof v === 'string' && h !== v, 'add returns ids');
ok(JSON.stringify(api.guides.list()) === JSON.stringify([{ id: h, axis: 'h', at: 12.5 }, { id: v, axis: 'v', at: -4 }]), 'list returns copies of the guides');
ok(heard.length === 2, 'onChange heard each change', String(heard.length));
doc.undo(); ok(api.guides.list().length === 1 && heard.length === 3, 'undo takes the last guide away and onChange hears it');
doc.redo(); ok(api.guides.list().length === 2, 'redo brings it back');
ok(api.guides.move(h, 20) === true && api.guides.list()[0].at === 20, 'move');
ok(api.guides.move('nope', 1) === false, 'move of an unknown id says false');
ok(api.guides.remove(v) === true && api.guides.list().length === 1 && api.guides.remove(v) === false, 'remove');
doc.undo(); ok(api.guides.list().length === 2, 'undo brings a removed guide back');
doc.redo(); ok(api.guides.list().length === 1, 'redo removes it again');
ok(throws(() => api.guides.add({ axis: 'x', at: 1 })) && throws(() => api.guides.add({ axis: 'h', at: NaN })) && throws(() => api.guides.add(null)) && throws(() => api.guides.move(5, 1)) && throws(() => api.guides.onChange(1)) && throws(() => api.rulers.units('furlong')) && throws(() => api.rulers.setOrigin({ x: 1 })), 'wrong arguments throw (a developer mistake)');
api.guides.lock(true);
ok(api.guides.add({ axis: 'h', at: 1 }) === null && api.guides.move(h, 3) === false && api.guides.remove(h) === false && api.guides.clear() === false && api.guides.list().length === 1, 'a locked set refuses every edit');
api.guides.lock(false);
// guides per space
doc.change('SHEET', () => doc.setLayouts([{ name: 'A1', paper: { w: 594, h: 420, unit: 'mm', x0: 0, y0: 0 }, entities: new Map() }]));
const sheet = api.guides.add({ axis: 'v', at: 100, space: 'A1' });
ok(api.guides.list('A1').length === 1 && api.guides.list('model').length === 1 && api.guides.list().length === 1, 'guides belong to one space: the model has one, sheet A1 has one');
doc.setSpace('A1');
ok(api.guides.list().length === 1 && api.guides.list()[0].id === sheet, 'the open space is the sheet now');
const onSheet = api.guides.add({ axis: 'h', at: 5 });
ok(api.guides.list('A1').length === 2 && api.guides.list('model').length === 1 && onSheet, 'a guide added on a sheet is the sheet\'s');
ok(api.guides.clear() === true && api.guides.list('A1').length === 0 && api.guides.list('model').length === 1, 'clear() clears the open space only');
doc.setSpace(null);
api.rulers.setOrigin({ x: 10, y: 20 });
ok(doc.meta.guides.origins.model.x === 10 && doc.meta.guides.origins.model.y === 20, 'setOrigin keeps the zero point with the drawing');
api.rulers.setOrigin(null); ok(!doc.meta.guides.origins || !doc.meta.guides.origins.model, 'setOrigin(null) puts it back');
off(); const n = heard.length; api.guides.add({ axis: 'h', at: 99 }); ok(heard.length === n, 'the function onChange returned stops it');
api.rulers.units('in'); ok(api.rulers.units() === 'in', 'units(unit)'); api.rulers.units(null); ok(api.rulers.units() === 'follow', 'units(null) goes back to following the drawing');

console.log('\nthe drawing file');
{
  api.guides.add({ axis: 'v', at: 100, space: 'A1' });
  const out = writeDxf(doc); const txt = typeof out === 'string' ? out : out.text ?? out.dxf;
  ok(txt.includes('CADCRAFT_GUIDES'), 'a drawing with guides writes the CADCRAFT_GUIDES block');
  const back = readDxf(txt);
  ok(back.guides && back.guides.model.length === 2 && back.guides.sheets.A1, 'and reads it back', JSON.stringify(back.guides));
  ok(!back.entities.some((e) => /guide/i.test(e.layer || '') || e.type === 'xline'), 'guides are not objects of the drawing');
  const d2 = new Doc(); d2.load(back);
  ok(JSON.stringify(d2.meta.guides) === JSON.stringify(doc.meta.guides), 'a drawing opened again has the same guides, ids and zero points');
  const plain = new Doc(); const t2 = writeDxf(plain); ok(!String(typeof t2 === 'string' ? t2 : t2.text ?? t2.dxf).includes('CADCRAFT_GUIDES'), 'a drawing with none writes no block');
  const evil = new Doc(); evil.load({ entities: [], meta: { guides: { model: [{ axis: 'h', at: 'x' }, { axis: 'v', at: 3 }], sheets: 5 } } });
  ok(evil.meta.guides.model.length === 1, 'bad guide data in a file is cleaned');
}


console.log('\nDWG round trip, and a sheet renamed');
{
  const { saveDwg } = await load('dwg-save.js');
  const { readDwg } = await load('dwg/read.js');
  const { importDwg } = await load('dwg-import.js');
  doc.setSpace(null);
  for (const version of ['2000', '2004', '2018']) {
    let back = null, err = '';
    try { back = importDwg(readDwg(saveDwg(doc, { version }).bytes)); } catch (e) { err = String(e.message || e); }
    const d2 = new Doc(); if (back) d2.load(back);
    ok(back && JSON.stringify(d2.meta.guides) === JSON.stringify(doc.meta.guides), 'DWG ' + version + ': the guides, ids, lock and zero points come back', err || JSON.stringify(d2.meta.guides));
  }
  // a sheet renamed (same entities, new name): its guides and zero point follow, in the same undo step
  api.guides.add({ axis: 'h', at: 33, space: 'A1' }); api.rulers.setOrigin(null);
  doc.setSpace('A1'); api.rulers.setOrigin({ x: 5, y: 6 }); doc.setSpace(null);
  const before = doc.layouts, steps = doc.undoStack.length;
  doc.change('RENAME SHEET', () => doc.setLayouts(before.map((l) => ({ ...l, name: l.name === 'A1' ? 'Plan 1' : l.name }))));
  ok(api.guides.list('Plan 1').length >= 2 && api.guides.list('A1').length === 0 && doc.meta.guides.origins['Plan 1'] && !doc.meta.guides.origins.A1, 'renaming a sheet moves its guides and zero point to the new name');
  ok(doc.undoStack.length === steps + 1, 'in the same undo step');
  doc.undo();
  ok(api.guides.list('A1').length >= 2 && api.guides.list('Plan 1').length === 0 && doc.layouts[0].name === 'A1', 'undo puts the name and the guides back together');
}
console.log('\na page implementation (host.rulers)');
{
  const calls = [];
  host.rulers = { force: (o, x) => calls.push(['force', o, x]), release: (o) => calls.push(['release', o]), shown: () => true, unit: () => 'cm', setOrigin: (p) => calls.push(['origin', p]), list: (s) => [{ id: 'z', axis: 'h', at: 1, s }], add: (a, at, s) => (calls.push(['add', a, at, s]), 'g9'), move: () => true, remove: () => true, clear: () => true, lock: (b) => calls.push(['lock', b]) };
  api.rulers.show(true); api.rulers.units('mm'); ok(calls.some((c) => c[0] === 'force' && c[2].shown === true) && calls.some((c) => c[0] === 'force' && c[2].unit === 'mm'), 'show and units are held for the add-on (force)');
  ok(api.rulers.shown() === true && api.rulers.units() === 'cm', 'shown() and units() answer from the page');
  ok(api.guides.add({ axis: 'v', at: 7 }) === 'g9' && api.guides.list('Q')[0].s === 'Q', 'guides go to the page\'s implementation');
  await started.loader.setEnabled('test.pipes', false);
  ok(calls.some((c) => c[0] === 'release' && c[1] === 'test.pipes'), 'switching the add-on off releases what it held (the person\'s own setting is back)');
  host.rulers = null;
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
