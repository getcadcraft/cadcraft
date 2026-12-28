#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-save-state.mjs — what a save may call saved (save-ui.js saveFile). A save waits in places (the backup copy is read, a
 * dialog is open, a DWG is written by a worker), and the person can go on meanwhile:
 *   an edit made during a wait is not in the file, so the drawing stays unsaved
 *   a document tab clicked during a wait: the other drawing is neither written, renamed nor marked saved, and its file is left alone
 *   a tab clicked and the first one again while a DWG is built: the file has one drawing, not parts of both
 *   the file written, its lock and the answer to "Save before closing?" belong to the drawing the save began with
 *   DXFOUT writes a one-off R12 copy: the drawing itself is still unsaved
 * Usage: node bin/test-cadcraft-save-state.mjs [--build dev|x.y] [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const VERBOSE = args.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const section = (s) => console.log('\n' + s);

const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
globalThis.window = {};
const { Doc } = await load('doc.js');
const { readDxf } = await load('dxf.js');
const { mountSave } = await load('save-ui.js');
const { createDocTabs } = await load('doctabs.js');
const { installDrawingLock } = await load('drawing-lock-ui.js');
const { createHost } = await load('host.js');
const { readDrawingBytes } = await load('agents.js');

const line = (y) => ({ type: 'line', layer: '0', x1: 0, y1: y, x2: 10, y2: y });
const drawing = (name, lines, meta = {}) => {
  const d = new Doc();
  d.load({ meta: { name, ...meta } });
  d.change('draw', () => { for (let i = 0; i < lines; i++) d.add(line(i)); });
  return d;
};
const draw = (d) => d.change('draw', () => d.add(line(50)));
const lines = (data) => readDxf(typeof data === 'string' ? data : new TextDecoder().decode(data)).entities.filter((e) => e.type === 'line').length;

/** The save code on `doc`; `during.backup` and `during.write` run while the save waits there. */
function setup(doc, during = {}, target = null, more = {}) {
  const files = [], printed = [], kept = [], locked = [], targets = new Map([['a', { name: 'a.dxf', writable: true }], ['b', { name: 'b.dxf', writable: true }]]);
  const write = async (o) => { await during.write?.(); files.push({ to: o.target?.name || null, name: o.name, data: o.data }); return { ok: true, how: 'written', name: o.target?.name || o.name, path: null, target }; };
  const save = mountSave({
    doc, view: { paneState: () => null, panes: null, entered: null, views: new Map(), tw: 0 },
    print: (s) => printed.push(s), renderInfo() {}, focusCommandLine() {}, stampAddons() {}, root: { querySelector: () => null },
    engine: { busy: false }, saveTargets: targets, localHist: null, keepTarget: (hf, meta = doc.meta) => kept.push(meta.name),
    host: { drawingLock: { saveBlocked: async () => null, saved: (hf, meta = doc.meta) => { locked.push(meta.name); } }, backupOnSave: { async prepare() { await during.backup?.(); return { commit() {} }; } }, ...more },
    fileHost: { control: null, recentPicture() {}, download: (data, name) => files.push({ to: null, name, data }), save: write, saveAs: write },
  });
  return { ...save, files, printed, kept, locked };
}

section('Nothing happens during the save');
{
  const d = drawing('a', 2, { hostFile: 'a' }), s = setup(d);
  ok(d.dirty, 'the drawing starts unsaved');
  await s.saveFile('dxf');
  ok(s.files.length === 1 && s.files[0].to === 'a.dxf' && lines(s.files[0].data) === 2, 'the file is written in place');
  ok(!d.dirty, 'the drawing is saved');
}

section('An edit made while the save waits');
for (const at of ['backup', 'write']) {
  const d = drawing('a', 2, { hostFile: 'a' }), s = setup(d, { [at]: () => draw(d) });
  await s.saveFile('dxf');
  ok(s.files.length === 1 && lines(s.files[0].data) === 2 && d.count() === 3, at + ': the file has the drawing as it was, without the edit');
  ok(d.dirty, at + ': the drawing stays unsaved');
  await s.saveFile('dxf');
  ok(lines(s.files[1].data) === 3, at + ': the next save writes the edit');
}

section('Another document tab clicked while the save waits');
for (const at of ['backup', 'write']) {
  // the same number of changes in both, so their version numbers are equal
  const d = drawing('a', 2, { hostFile: 'a' }), other = drawing('b', 5, { hostFile: 'b' });
  ok(d.version === other.version, at + ': both drawings have the same version number');
  let once = true;
  const s = setup(d, { [at]: () => { if (once) { once = false; d.swapContent(other); } } });   // `d` now holds the other drawing, as doctabs.js switchTo does it
  await s.saveFile('dxf');
  ok(s.files.length === 1 && s.files[0].to === 'a.dxf' && lines(s.files[0].data) === 2, at + ': the first drawing goes into its own file', JSON.stringify(s.files.map((f) => [f.to, lines(f.data)])));
  ok(d.meta.name === 'b' && d.count() === 5 && d.dirty, at + ': the drawing now open keeps its name and stays unsaved', d.meta.name + ' ' + d.dirty);
  ok(d.meta.saveFormat === undefined, at + ': and its format');
}
{
  const d = drawing('a', 2, { hostFile: 'a' }), other = drawing('b', 5, { hostFile: 'b' }), s = setup(d);
  await setup(drawing('c', 1)).saveFile('dwg');   // a first DWG save may have code to load; after it, the wait below is the build itself
  const job = s.saveFile('dwg');   // a DWG is built by a worker, or in slices
  d.swapContent(other);
  await job;
  ok(!s.files.length, 'while the DWG is built: nothing is written', JSON.stringify(s.files.map((f) => [f.to, f.name])));
  ok(s.printed.includes(I18n.t('app.not_saved')), 'and the person is told', s.printed.join(' | '));
  ok(d.dirty && other.dirty, 'both drawings stay unsaved');
}

{
  const sheet = (name) => ({ name, paper: { w: 297, h: 210, x0: 0, y0: 0, x1: 297, y1: 210 }, entities: new Map() });
  const d = drawing('a', 2), other = drawing('b', 5), s = setup(d);
  d.layouts.push(sheet('a1')); other.layouts.push(sheet('b1'));
  await setup(drawing('c', 1)).saveFile('dwg');
  // a big DWG is read in slices, with clicks in between: here the other tab comes up after the layers were read, and the first again after the sheets
  let away = false, back = false;
  const values = d.layers.values.bind(d.layers), each = other.layouts.forEach.bind(other.layouts);
  d.layers.values = () => { const all = [...values()]; if (!away) { away = true; d.swapContent(other); } return all[Symbol.iterator](); };
  other.layouts.forEach = (fn) => { each(fn); if (away && !back) { back = true; d.swapContent(other); } };
  await s.saveFile('dwg');
  ok(away && back && d.meta.name === 'a', 'away and back while the DWG is built: the first drawing is open again');
  const got = s.files.length ? (await readDrawingBytes(s.files[0].data, 'a.dwg')).drawing : null, sheets = (got?.layouts || []).map((l) => l.name).join();
  ok(got?.entities.filter((e) => e.type === 'line').length === 2 && sheets === 'a1', 'its file has its own lines and sheets', got?.entities.length + ' ' + sheets);
  ok(!d.dirty && other.dirty, 'it is saved, the other is not');
}
{
  const d = drawing('a', 2), other = drawing('b', 5, { hostFile: 'b' });
  const s = setup(d, { write: () => { if (d.meta.name === 'a') d.swapContent(other); } }, { name: 'a.dxf', writable: true });
  await s.saveFile('dxf');
  ok(s.kept.join() === 'a', 'the file just written is kept for the drawing it holds', s.kept.join());
  ok(s.locked.join() === 'a', 'and so is its lock', s.locked.join());
}

section('Lock files');
{
  const disk = new Map([['/w/a.dxf', new Uint8Array([1])], ['/w/b.dxf', new Uint8Array([1])]]);
  const win = { setInterval: () => 0, clearInterval() {}, addEventListener() {}, localStorage: { getItem: () => null, setItem() {} } };
  const desktop = { version: 1, readFile: async (p) => { if (!disk.has(p)) throw new Error('not_found'); return disk.get(p); }, stat: async (p) => (disk.has(p) ? { size: 1 } : null), writeFile: async (p, b) => { disk.set(p, b); }, removeFile: async (p) => { disk.delete(p); } };
  const fileHost = createHost({ app: 'cadcraft', desktop, window: null, document: null, indexedDB: null });
  const d = drawing('a', 2), other = drawing('b', 5), host = { tabs: { list: [{ store: null }, { store: other }] } };
  const lock = installDrawingLock({ host, fileHost, doc: d, t: I18n.t, print() {}, ask: async () => null, win });
  const a = fileHost.pathFile('/w/a.dxf'), b = fileHost.pathFile('/w/b.dxf'), locks = () => [...disk.keys()].filter((k) => k.endsWith('.cclock')).join();
  await lock.opened(a);
  d.swapContent(other); await lock.opened(b);   // `d` holds b now, `other` a
  ok(locks() === '/w/a.dxf.cclock,/w/b.dxf.cclock', 'both open drawings have one', locks());
  await lock.saved(a, other.meta);
  ok(locks() === '/w/a.dxf.cclock,/w/b.dxf.cclock' && d.meta.lockPath === '/w/b.dxf', 'a save of the first that ends with the second open leaves both', locks() + ' ' + d.meta.lockPath);
}

section('Close, answered with Save');
{
  const node = () => ({ hidden: false, isConnected: true, style: {}, dataset: {}, children: [], classList: { add() {}, remove() {}, toggle() {} }, append() {}, replaceChildren() {}, addEventListener() {}, closest: () => null, querySelector: () => null });
  const view = { paneState: () => null, panes: null, beforeSwap() {}, afterSwap() {}, invalidate() {}, restorePanes() {}, fit() {} };
  const d = drawing('a', 2);
  let during = async () => {};
  const tabs = createDocTabs({ doc: d, view, engine: { busy: false }, host: { setSelection() {} }, strip: node(), el: node, t: I18n.t, ask: async () => 'save', saveCopy: () => during(), refresh() {} });
  const a = tabs.active, b = await tabs.add({ name: 'b' });
  await tabs.switchTo(a);
  during = () => tabs.switchTo(b);   // another tab clicked during the save, which then writes nothing
  ok(!(await tabs.close(a)) && tabs.list.length === 2 && tabs.docOf(a).dirty && tabs.docOf(a).count() === 2, 'a drawing that was not saved stays open', String(tabs.list.length));
  during = async () => { d.markSaved(); };
  ok((await tabs.close(a)) && tabs.list.length === 1 && d.meta.name === 'b', 'a drawing that was saved closes');
}

section('The lab\'s own waits: the vault is asked, a drive of your own is written');
{
  const d = drawing('a', 2, { hostFile: 'a' }), other = drawing('b', 5, { hostFile: 'b' }), s = setup(d, {}, null, { vaultUi: { saveBlocked: async () => { d.swapContent(other); return null; } } });
  await s.saveFile('dxf');
  ok(!s.files.length && s.printed.includes(I18n.t('app.not_saved')), 'a tab clicked while the vault is asked: nothing is written', JSON.stringify(s.files.map((f) => f.to)));
  ok(d.dirty && other.dirty, 'both drawings stay unsaved');
}
{
  const home = { source: 's', path: '/a.dxf', version: 1 };
  const d = drawing('a', 2, { outside: home }), other = drawing('b', 5), wrote = [];
  const s = setup(d, {}, null, { outside: { enabled: () => true, name: () => 'Drive', saved() {}, async write(to, data) { d.swapContent(other); wrote.push({ path: to.path, data }); return { ok: true, path: to.path, version: 2 }; } } });
  await s.saveFile('dxf');
  ok(wrote.length === 1 && wrote[0].path === '/a.dxf' && lines(wrote[0].data) === 2, 'the first drawing goes to its own file on the drive');
  ok(!d.meta.outside && d.meta.name === 'b' && d.meta.savedFile === undefined && d.dirty, 'the drawing now open is not given that home', JSON.stringify(d.meta.outside || null));
  ok(other.meta.outside?.version === 2 && other.meta.savedFile === '/a.dxf' && other.dirty, 'the first keeps it, with the new version');
}

section('DXFOUT');
{
  const d = drawing('a', 2, { hostFile: 'a' }), s = setup(d);
  await s.saveFile('dxf', false);
  ok(s.files.length === 1 && s.files[0].to === null && s.files[0].name === 'a.dxf', 'a copy is written');
  ok(d.dirty, 'the drawing stays unsaved');
  ok(d.meta.saveFormat === undefined, 'and keeps its own format');
  d.markSaved();
  await s.saveFile('dxf', false);
  ok(!d.dirty, 'a saved drawing stays saved');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
