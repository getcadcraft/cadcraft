#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-library-folder.mjs — a folder of downloaded files as a source of the Library panel (libfolder.js): which files of a folder it
 * lists, how they are found, and what one downloaded drawing gives. Then the block of an item from a file (libplace.js): two files whose items
 * have the same name keep a block each. Last the panel itself (libpanel.js) on a small stand-in page: cards, search, Place, units, and answers that
 * come late, after another folder, file or tab was chosen or the panel was closed.
 *
 *   node bin/test-cadcraft-library-folder.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const F = await load('libfolder.js'), Li = await load('libitem.js'), Pl = await load('libplace.js'), { Doc } = await load('doc.js'), { readDxfModel } = await load('dxf-model.js');

let pass = 0, fail = 0;
const ok = (c, m, more = '') => { if (c) pass++; else { fail++; console.error('  FAIL ' + m + (more !== '' ? ' (' + more + ')' : '')); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' instead of ' + JSON.stringify(b));

// ---- the files of a folder ----
{
  const { files, other } = F.folderFiles(['Ovens/OV-10.dwg', 'Ovens/OV-9.dwg', 'Ovens/OV-9.pdf', 'Ice/KM 500_P.DXF', 'Ice/KM 500.rfa', 'readme.txt', 'table.csv', 'Ice/.hidden.dwg', 'Ice/~$x.dwg', 'item.json', 'deep/er/sink.glb']);
  eq(files.map((f) => f.path), ['item.json', 'table.csv', 'deep/er/sink.glb', 'Ice/KM 500_P.DXF', 'Ovens/OV-9.dwg', 'Ovens/OV-10.dwg'], 'the files items can be made from, by folder and name (9 before 10)');
  eq(other, 3, 'the others are counted, but not hidden files');
  eq([files[3].name, files[3].sub, files[3].ext, files[0].sub], ['KM 500_P', 'Ice', 'dxf', ''], 'name, folder and kind');
  eq(F.folderFind(files, 'ice km').map((f) => f.name), ['KM 500_P'], 'found by folder and name, every word');
  Object.assign(files[4], { maker: 'Example Ranges', model: 'R-36' });
  eq(F.folderFind(files, 'example r-36').map((f) => f.name), ['OV-9'], 'found by maker and model once it was read');
  eq([F.folderFind(files, '  ').length, F.folderFind(files, 'nothing').length], [6, 0], 'no words: all; a word nothing has: none');
  eq(F.folderFiles([]), { files: [], other: 0, over: 0 }, 'an empty folder');
}

// ---- one downloaded drawing ----
const g = (...a) => a.map(String).join('\n') + '\n';
const sec = (n, body) => g(0, 'SECTION', 2, n) + body + g(0, 'ENDSEC');
const line = (x1, y1, x2, y2) => g(0, 'LINE', 8, '0', 10, x1, 20, y1, 11, x2, 21, y2);
const rect = (w, d) => line(0, 0, w, 0) + line(w, 0, w, d) + line(w, d, 0, d) + line(0, d, 0, 0);
const attdef = (tag, v) => g(0, 'ATTDEF', 8, '0', 10, 0, 20, 0, 40, 1, 1, v, 2, tag, 3, tag, 70, 1);
const attrib = (tag, v) => g(0, 'ATTRIB', 8, '0', 10, 0, 20, 0, 40, 1, 1, v, 2, tag, 70, 1);
const insert = (b, x, y, at = '') => g(0, 'INSERT', 8, '0', ...(at ? [66, 1] : []), 2, b, 10, x, 20, y) + at + (at ? g(0, 'SEQEND', 8, '0') : '');
const block = (n, body) => g(0, 'BLOCK', 8, '0', 2, n, 70, 0, 10, 0, 20, 0) + body + g(0, 'ENDBLK', 8, '0');
const text = ({ units = 1, base = null, blocks = '', ents = '' }) => sec('HEADER', g(9, '$ACADVER', 1, 'AC1015', ...(units ? [9, '$INSUNITS', 70, units] : [])) + (base ? g(9, '$INSBASE', 10, base[0], 20, base[1], 30, 0) : '')) + sec('BLOCKS', blocks) + sec('ENTITIES', ents) + g(0, 'EOF');
const dxf = (o) => readDxfModel(text(o));
const box = (it) => { const b = Li.planBounds(it.plan); return [b.minX, b.minY, b.maxX, b.maxY].map((v) => Math.round(v * 10) / 10); };

{
  const r = F.itemsFromDownload(dxf({ ents: rect(30, 24) + attdef('KCL-MFR', 'Example Ice') + attdef('KCL-MODEL', 'KM-500') + attdef('KCL-ITEM', '7') }), { fileName: 'KM-500_P.dxf' });
  eq(r.items.length, 1, 'a drawing that is the block itself: one item');
  const it = r.items[0];
  eq([it.name, it.maker, it.model], ['KM-500_P', 'Example Ice', 'KM-500'], 'named after the file, maker and model from its attributes');
  eq(box(it), [0, 0, 762, 609.6], 'in millimeters, from inches');
  ok(!('KCL-ITEM' in (it.source_attrs || {})), 'an item number belongs to one placement, not to the item');
  ok(r.unitsKnown, 'it gives its units');
  ok(Li.validateItem(it, { partial: true }).ok, 'a valid item', Li.validateItem(it, { partial: true }).errors.join('; '));
  eq(Li.itemsFromDwg(dxf({ ents: rect(30, 24) }), {}).items.length, 0, 'read as a drawing full of blocks it gave nothing');
}
eq(box(F.itemsFromDownload(dxf({ base: [10, 4], ents: rect(30, 24) }), { fileName: 'a.dxf' }).items[0]), [-254, -101.6, 508, 508], 'the insertion base point of the drawing is the item\'s');
{
  const parts = block('KNOB', line(0, 0, 1, 1)) + block('RANGE', rect(36, 30) + insert('KNOB', 5, 1) + attdef('KCL-MODEL', 'none'));
  const one = F.itemsFromDownload(dxf({ blocks: parts, ents: insert('RANGE', 100, 50, attrib('KCL-MODEL', 'R-36')) }), { fileName: 'range.dxf' });
  eq(one.items.map((i) => [i.name, i.model, box(i)]), [['RANGE', 'R-36', [0, 0, 914.4, 762]]], 'one reference: its block, from the block\'s base point, with the values of the reference; not the parts of it');
  const two = F.itemsFromDownload(dxf({ blocks: parts, ents: insert('RANGE', 0, 0) + line(0, 40, 10, 40) }), { fileName: 'range and rail.dxf' });
  eq(two.items.map((i) => [i.name, box(i)]), [['range and rail', [0, 0, 914.4, 1016]]], 'a reference and more: the whole drawing');
  const lib = F.itemsFromDownload(dxf({ blocks: parts }), { fileName: 'symbols.dxf' });
  eq(lib.items.map((i) => i.name).sort(), ['KNOB', 'RANGE'], 'nothing drawn: an item for each block');
}
{
  const tag = block('TAG', line(0, 0, 1, 0) + attdef('KCL-ITEM', '') + attdef('KCL-MFR', '') + attdef('KCL-FILENAME', '')) + block('OV9', rect(20, 20));
  const r = F.itemsFromDownload(dxf({ blocks: tag, ents: insert('OV9', 0, 0) + insert('TAG', 5, 5, attrib('KCL-ITEM', '12') + attrib('KCL-MFR', 'Example Ovens') + attrib('KCL-FILENAME', 'OV9')) }), { fileName: 'OV9.dxf' });
  eq(r.items.map((i) => [i.name, i.maker]), [['OV9', 'Example Ovens']], 'an item tag beside the block gives its data and is not placed');
}
{
  const db = dxf({ units: 0, ents: rect(30, 24) });
  const quiet = F.itemsFromDownload(db, { fileName: 'x.dxf' });
  ok(!quiet.unitsKnown && quiet.notes.length > 0, 'a drawing without units says so');
  eq(box(F.itemsFromDownload(db, { fileName: 'x.dxf', units: 'mm' }).items[0]), [0, 0, 30, 24], 'and takes the units given');
  eq(F.itemsFromDownload(dxf({}), { fileName: 'empty.dxf' }).items.length, 0, 'an empty drawing: nothing');
}

{   // as the reference draws it, and only what the drawing shows
  const R = block('RANGE', line(0, 0, 36, 0) + line(0, 0, 0, 30) + line(36, 0, 36, 5)), ref = (sx, sy, rot = 0) => g(0, 'INSERT', 8, '0', 2, 'RANGE', 10, 100, 20, 50, 41, sx, 42, sy, 50, rot);
  const one = (o) => F.itemsFromDownload(dxf({ units: 4, blocks: R, ...o }), { fileName: 'f.dxf' });
  eq(box(one({ ents: ref(25.4, 25.4) }).items[0]), [0, 0, 914.4, 762], 'a block drawn in inches and placed 25.4 times as large in millimeters keeps that size');
  eq(box(one({ ents: ref(-1, 1) }).items[0]), [-36, 0, 0, 30], 'a mirrored reference stays mirrored');
  const gone = one({ ents: insert('GONE', 0, 0) });
  eq(gone.items.length, 0, 'a drawing of which nothing can be drawn gives no empty item');
  ok(gone.notes.some((n) => /missing block/.test(n)), 'and says why', gone.notes.join(' / '));
  const many = one({ ents: Array.from({ length: 50001 }, (_, i) => line(i, 0, i, 1)).join('') });
  eq([many.items.length, many.tooMany], [0, true], 'more objects than an item can hold: refused, not cut off');
  const layers = sec('TABLES', g(0, 'TABLE', 2, 'LAYER') + [['0', 7, 0], ['ICE', 7, 1], ['OFF', -7, 0]].map(([n, c, f]) => g(0, 'LAYER', 2, n, 70, f, 62, c)).join('') + g(0, 'ENDTAB'));
  const on = (l, x) => g(0, 'LINE', 8, l, 10, 0, 20, 0, 11, x, 21, 1);
  const lay = (ents, blocks = '') => F.itemsFromDownload(readDxfModel(sec('HEADER', g(9, '$INSUNITS', 70, 4)) + layers + sec('BLOCKS', blocks) + sec('ENTITIES', ents) + g(0, 'EOF')), { fileName: 'f.dxf' });
  const seen = lay(on('0', 10) + on('Ice', 500) + on('OFF', 900) + insert('IN', 0, 0), block('IN', on('0', 20) + on('OFF', 700)));
  eq([box(seen.items[0]), seen.hidden], [[0, 0, 20, 1], true], 'layers that are off or frozen are left out, in its blocks too, and that is told');
  ok(!lay(on('0', 10)).hidden, 'nothing left out: nothing told');
}
{   // whose data
  const tag = block('TAG', line(0, 0, 1, 0) + attdef('KCL-ITEM', '') + attdef('KCL-MFR', '')), put = insert('TAG', 5, 5, attrib('KCL-ITEM', '12') + attrib('KCL-MFR', 'Example Ovens'));
  eq(F.itemsFromDownload(dxf({ blocks: tag, ents: rect(20, 20) + put }), { fileName: 'OV9.dxf' }).items.map((i) => [i.name, i.maker]), [['OV9', 'Example Ovens']], 'an item tag beside plain lines gives its data too');
  const own = block('KNOB', line(0, 0, 1, 1)) + block('OV9', rect(20, 20) + insert('KNOB', 2, 2) + attdef('KCL-ITEM', '') + attdef('KCL-MFR', ''));
  eq(F.itemsFromDownload(dxf({ blocks: own, ents: insert('OV9', 5, 5, attrib('KCL-ITEM', '12') + attrib('KCL-MFR', 'Example Ovens')) }), { fileName: 'a.dxf' }).items.map((i) => [i.name, i.maker, i.plan.entities.length]), [['OV9', 'Example Ovens', 5]], 'a block with an item number of its own is the item, not a tag');
}

// ---- two files, one name ----
{
  const doc = new Doc();
  doc.meta.units = 'millimeters';
  const item = async (w, sha = true) => { const it = F.itemsFromDownload(dxf({ units: 4, ents: rect(w, 100) + attdef('KCL-CATEGORY', 'Ice maker') }), { fileName: 'a.dxf' }).items[0]; return { ...it, provenance: { library: 'file', ...(sha ? { sha256: await Li.itemHash(it) } : {}) } }; };
  const put = (it) => { let r; doc.change('INSERT', () => { r = Pl.ensureLibraryBlock(doc, it); }); return r; };
  const a = put(await item(300)), b = put(await item(500)), again = put(await item(300));
  ok(a.name !== b.name && !b.reused, 'another item of the same name gets a block of its own', a.name + ' ' + b.name);
  ok(again.reused && again.name === a.name, 'the same item again uses the block it has');
  const old = new Doc(); old.meta.units = 'millimeters';
  const plain = await item(300, false), later = await item(300);
  let first, second;
  old.change('INSERT', () => { first = Pl.ensureLibraryBlock(old, plain); second = Pl.ensureLibraryBlock(old, later); });
  ok(second.reused && second.name === first.name, 'a block from before this was kept is still found by its name');
}
// ---- the panel, on a small stand-in page (only the DOM it asks for) ----
const I18n = await load('i18n.js');
globalThis.ccI18n = I18n;
const camel = (k) => k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());
class N extends EventTarget {
  constructor(tag) { super(); Object.assign(this, { tagName: tag.toUpperCase(), attrs: {}, dataset: {}, kids: [], parentNode: null, className: '', hidden: false, disabled: false, value: '', open: false }); }
  setAttribute(k, v) { if (k.startsWith('data-')) this.dataset[camel(k)] = String(v); else this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  append(...a) { for (const c of a) { if (c instanceof N) { c.remove(); c.parentNode = this; } this.kids.push(c instanceof N ? c : String(c)); } }
  remove() { if (this.parentNode) this.parentNode.kids.splice(this.parentNode.kids.indexOf(this), 1); this.parentNode = null; }
  replaceChildren(...a) { for (const c of this.kids) if (c instanceof N) c.parentNode = null; this.kids = []; this.append(...a); }
  get children() { return this.kids.filter((c) => c instanceof N); }
  get firstChild() { return this.kids[0] ?? null; }
  get textContent() { return this.kids.map((c) => (c instanceof N ? c.textContent : c)).join(''); }
  set textContent(s) { this.replaceChildren(...(s ? [s] : [])); }
  get isConnected() { return this === page || !!this.parentNode?.isConnected; }
  is(sel) { return (sel.match(/\.[\w-]+|\[[^\]]+\]|^[a-z]+/g) || []).every((p) => (p[0] === '.' ? this.className.split(' ').includes(p.slice(1)) : p[0] === '[' ? camel(p.slice(1, -1)) in this.dataset : this.tagName === p.toUpperCase())); }
  all() { return this.children.flatMap((c) => [c, ...c.all()]); }
  querySelectorAll(sel) { return this.all().filter((n) => n.is(sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
  focus() { focused = this; }
  showModal() { this.open = true; }
  close() { if (this.open) { this.open = false; setTimeout(() => this.dispatchEvent(new Event('close')), 0); } }
  getContext() { return null; }
}
let focused = null;
const page = new N('main'), stay = new Map();
Object.assign(globalThis, { document: { createElement: (tag) => new N(tag), body: page }, window: globalThis, location: { origin: 'https://example.test', href: 'https://example.test/' }, getComputedStyle: () => ({ getPropertyValue: () => '#000' }) });
for (const k of ['sessionStorage', 'localStorage']) Object.defineProperty(globalThis, k, { configurable: true, value: { getItem: (x) => stay.get(k + x) ?? null, setItem: (x, v) => stay.set(k + x, v), removeItem: (x) => stay.delete(k + x) } });
globalThis.addEventListener ||= () => {};
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { createLibraryPanel } = await load('libpanel.js');
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 10000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (f()) return true; await tick(2); } return false; };

/** A panel over folders { path: DXF text or bytes }; slow(name) → a promise a file's reading waits for. placed: what INSERT got. */
function panel({ folders = [], slow = () => null, units = () => 'mm', kept = null } = {}) {
  page.replaceChildren();
  const S = { placed: [], printed: [], asked: [], reads: [], folders };
  const engine = { busy: false, running: null, expects: null, done: null, runs: 0,
    run(name) { this.runs++; this.running = name; this.expects = 'string'; }, escape() { this.running = null; },
    text() { lib.pick().then((p) => S.placed.push(p)); } };
  globalThis.ccImportUnits = { resolve: async (o) => { S.asked.push(o); const unit = await units(o); return unit ? { unit, how: 'asked', text: o.file.name + ' read in ' + unit } : null; } };
  const fileHost = kept ? null : { kind: 'desktop', pickFolder: async () => S.folders.shift() || null };
  const doc = new Doc(); doc.meta.units = 'millimeters';
  const lib = createLibraryPanel({ root: page, doc, engine, print: (s) => S.printed.push(s), status() {}, ask: async () => 'go', fileHost, ...(kept ? { kept } : {}),
    dwgModel: async (bytes, isDxf, quiet) => { const text = new TextDecoder().decode(bytes); await slow(text, quiet); if (text.startsWith('BAD')) throw new Error('not a drawing'); return readDxfModel(text); } });
  const dlg = page.querySelector('dialog'), q = (s) => dlg.querySelector(s);
  Object.assign(S, { lib, engine, dlg, q, doc, search: dlg.querySelectorAll('input').find((n) => n.attrs.type === 'search'), msg: () => dlg.querySelectorAll('.cc-note').find((n) => n.getAttribute('role') === 'status').textContent, tab: (k) => dlg.querySelectorAll('.cc-tab').find((b) => b.dataset.src === k).click(),
    cards: () => dlg.querySelectorAll('.cc-lib-card'), names: () => dlg.querySelectorAll('.cc-lib-card').map((c) => c.querySelector('.cc-lib-name')?.textContent), card: (name) => S.cards().find((c) => c.querySelector('.cc-lib-name')?.textContent === name), place: (name) => S.card(name).querySelector('button').click(),
    file: (name, text) => { const i = dlg.querySelectorAll('input').find((x) => x.type === 'file' || x.attrs.type === 'file'); const f = new File([text], name); i.files = [f]; i.dispatchEvent(new Event('change')); },
    folder: async () => { q('[data-lib-folder]').click(); await tick(10); }, read: () => until(() => S.cards().length && S.cards().every((c) => !c.querySelector('.bi-file-earmark'))) });
  return S;
}
const folderOf = (name, files, log = []) => ({ name, list: async () => Object.keys(files), read: async (p) => { log.push(p); if (files[p] === undefined) throw new Error('gone'); return new TextEncoder().encode(files[p]); } });
const gate = () => { let go; const p = new Promise((r) => { go = r; }); return { p, go }; };
const RANGE = text({ units: 4, ents: rect(900, 700) + attdef('KCL-MFR', 'Example Ranges') + attdef('KCL-MODEL', 'R-36') }), SINK = text({ units: 4, ents: rect(500, 400) }), NOUNITS = text({ units: 0, ents: rect(30, 24) }),
  SEVERAL = text({ units: 4, blocks: block('KNOB', line(0, 0, 1, 1)) + block('DOOR', rect(36, 30)) });

{
  const S = panel({ folders: [folderOf('Downloads', { 'Ranges/r36.dxf': RANGE, 'sink.dxf': SINK, 'odd.dxf': 'BAD', 'set.dxf': SEVERAL, 'a.pdf': '' }), folderOf('Other', { 'x.dxf': SINK })] });
  S.lib.open(); S.tab('files'); await S.folder(); await S.read();
  eq(S.names(), ['odd', 'set', 'sink', 'r36'], 'a card for each file');
  ok(/4 files in Downloads/.test(S.msg()) && /1 other file/.test(S.msg()), 'how many there are is said', S.msg());
  ok(/Example Ranges R-36/.test(S.card('r36').textContent), 'maker and model once it was read');
  ok(/not a drawing/.test(S.card('odd').textContent), 'a file that cannot be read says so on its card');
  eq([S.q('[data-lib-class]').hidden, S.search.disabled], [true, false], 'the search is for the folder; class and category are not');
  S.search.value = 'example ranges'; S.search.dispatchEvent(new Event('input')); await tick(260);
  eq(S.names(), ['r36'], 'found by maker');
  ok(/1 of 4/.test(S.msg()), 'and how many were found is said', S.msg());
  S.search.value = ''; S.search.dispatchEvent(new Event('input')); await tick(260);
  S.place('r36'); S.card('r36')?.querySelector('button').click();
  await until(() => S.placed.length); await tick(30);
  eq([S.placed.length, S.engine.runs, S.placed[0]?.item.model, S.placed[0]?.slug, S.placed[0]?.item.provenance.source_file], [1, 1, 'R-36', 'r36', 'r36.dxf'], 'two quick clicks on Place: placed once, named after the item, the file name kept and not its folder');
  S.lib.open(); S.place('set'); await until(() => S.q('[data-lib-folder-back]'));
  eq(S.names(), ['KNOB', 'DOOR'], 'a drawing that only holds blocks shows them');
  ok(S.cards()[0].all().includes(focused), 'and the keyboard is on the first of them');
  S.q('[data-lib-folder-back]').click(); await S.read();
  eq(S.names().length, 4, 'and leads back to the folder');
  S.tab('standard'); ok(!S.q('[data-lib-class]').hidden && S.q('[data-lib-folder]').hidden, 'another tab has its own controls');
  S.tab('files'); await S.read(); eq(S.names().length, 4, 'and Files… has the folder again');
  S.file('one.dxf', SEVERAL); await until(() => S.names().includes('KNOB'));
  eq([S.names(), !!S.q('[data-lib-folder-back]'), S.search.disabled], [['KNOB', 'DOOR'], false, true], 'a single file takes the place of the folder, as before');
}
{   // late answers
  const g = gate(), S = panel({ folders: [folderOf('A', { 'a1.dxf': RANGE, 'a2.dxf': SINK }), folderOf('B', { 'b1.dxf': SINK })], slow: (s) => (s === RANGE ? g.p : null) });
  S.lib.open(); S.tab('files'); await S.folder();
  await S.folder();
  eq(S.names(), ['b1'], 'a second folder chosen while the first is read');
  g.go(); await tick(20);
  eq([S.names(), /B/.test(S.msg())], [['b1'], true], 'stays when the late file of the first comes in');
}
for (const [what, act, want] of [
  ['the panel closed', (S) => S.dlg.close(), 0],
  ['another tab', (S) => S.tab('standard'), 0],
  ['another folder', (S) => S.folder(), 0],
  ['another file placed', (S) => S.place('a2'), 1],
]) {
  let gates = [];
  const S = panel({ folders: [folderOf('A', { 'a1.dxf': SEVERAL, 'a2.dxf': SINK }), folderOf('B', { 'b1.dxf': SINK })], slow: (s, quiet) => { if (s !== SEVERAL) return null; const g = gate(); gates.push(g); return g.p; } });
  S.lib.open(); S.tab('files'); await S.folder();
  S.place('a1'); await tick(10); await act(S); await until(() => S.placed.length === want); await tick(20);
  const before = [S.names().join(), S.placed.length];
  for (const g of gates) g.go(); await tick(40);
  eq([S.placed.length, S.names().join(), !!S.q('[data-lib-folder-back]')], [want, before[0], false], what + ' while a file is read for Place: the file no longer comes in');
}
{
  const g = gate(), S = panel({ folders: [folderOf('A', { 'a1.dxf': SINK })], slow: (s) => (s === SEVERAL ? g.p : null) });
  S.lib.open(); S.tab('files'); S.file('late.dxf', SEVERAL); await tick(10); await S.folder(); await S.read(); g.go(); await tick(30);
  eq([S.names(), /A/.test(S.msg()), /late/.test(S.msg())], [['a1'], true, false], 'a folder chosen while a single file is read');
  S.file('bad.dxf', 'BAD'); await until(() => /not a drawing/.test(S.msg())); await tick(20);
  eq(S.names(), ['a1'], 'a single file that cannot be read leaves the folder open');
}
{   // INSERT, Library waiting for a card
  const S = panel({ folders: [folderOf('A', { 'a1.dxf': RANGE })] });
  const waiting = S.lib.pick(); S.tab('files'); await S.folder(); await S.read(); S.place('a1');
  eq([(await waiting)?.item.model, S.engine.runs], ['R-36', 0], 'INSERT waiting for the Library gets the item');
  const again = S.lib.pick(); await S.read(); S.dlg.close(); eq(await again, null, 'and nothing when the panel is closed');
}
{   // units
  const answers = ['', 'in', 'ft'], S = panel({ folders: [folderOf('A', { 'mm/oven.dxf': NOUNITS, 'in/oven.dxf': text({ units: 0, ents: rect(31, 24) }) })], units: () => answers.shift() });
  S.lib.open(); S.tab('files'); await S.folder(); await S.read();
  eq(S.asked.length, 0, 'pictures ask nothing');
  S.cards()[0].querySelector('button').click(); await until(() => S.asked.length); await tick(20);
  ok(S.dlg.open && !S.placed.length && /units/.test(S.msg()), 'units not given: nothing is placed, and that is said', S.msg());
  S.cards()[0].querySelector('button').click(); await until(() => S.placed.length === 1);
  eq([S.placed[0]?.item.params.width, S.printed.some((s) => /read in in/.test(s))], [787.4, true], 'units asked before it is placed, and shown on the command line');
  S.lib.open(); S.cards()[1].querySelector('button').click(); await until(() => S.placed.length === 2);
  eq([S.placed[1]?.item.params.width, S.asked[2].suggest], [9144, 'in'], 'the next file of the folder is asked about too, with the last answer first');
  ok(S.asked[1].file.size === S.asked[2].file.size && S.asked[1].file.lastModified !== S.asked[2].file.lastModified, 'two files of one name and size are two files to the memory of units');
  S.lib.open(); S.cards()[1].querySelector('button').click(); await until(() => S.placed.length === 3);
  eq([S.asked.length, S.placed[2]?.item.params.width], [3, 9144], 'the same file again: not asked again');
}
{   // units asked while the picture is still being read
  const g = gate(); let n = 0;
  const S = panel({ folders: [folderOf('A', { 'x.dxf': NOUNITS })], units: () => 'm', slow: (s, quiet) => (quiet && !n++ ? g.p : null) });
  S.lib.open(); S.tab('files'); await S.folder(); S.place('x'); await until(() => S.placed.length); g.go(); await tick(30);
  S.lib.open(); S.place('x'); await until(() => S.placed.length === 2);
  eq([S.placed[1].item.params.width, S.asked.length], [30000, 1], 'the late picture does not take back the units given');
}
{   // what an item leaves out
  const S = panel({ folders: [folderOf('A', { 'plan.dxf': text({ units: 4, ents: rect(10, 10) + g(0, 'INSERT', 8, '0', 2, 'GONE', 10, 0, 20, 0) }), 'solid.dxf': text({ units: 4, ents: g(0, 'INSERT', 8, '0', 2, 'GONE', 10, 0, 20, 0) }), 'huge.dxf': text({ units: 4, ents: Array.from({ length: 50001 }, (_, i) => line(i, 0, i, 1)).join('') }) })] });
  S.lib.open(); S.tab('files'); await S.folder(); await S.read();
  ok(/50,000/.test(S.card('huge').textContent), 'too many objects: said on the card', S.card('huge').textContent);
  ok(/No items in solid\.dxf/.test(S.card('solid').textContent) && /missing block/.test(S.card('solid').textContent), 'nothing to draw: said, with the reason', S.card('solid').textContent);
  S.place('plan'); await until(() => S.placed.length);
  ok(S.printed.some((s) => /plan\.dxf/.test(s) && /missing block/.test(s)), 'what a placed drawing leaves out is said on the command line', S.printed.join(' / '));
}
{   // item files, big files, big drawings
  const it = { ...F.itemsFromDownload(dxf({ units: 4, ents: rect(10, 10) }), { fileName: 'x.dxf' }).items[0], name: 'Work table 72' }, log = [];
  const from = { ...folderOf('A', { 'one/item.json': JSON.stringify(it), 'huge.dxf': RANGE, 'plan.dxf': text({ units: 4, ents: Array.from({ length: 6000 }, (_, i) => line(i, 0, i, 1)).join('') }) }, log), size: async (p) => (p === 'huge.dxf' ? 9e6 : 100) };
  const S = panel({ folders: [from] });
  S.lib.open(); S.tab('files'); await S.folder(); await until(() => log.length === 2); await tick(20);
  eq(log, ['plan.dxf', 'one/item.json'], 'a file over 8 MB is not read for its picture');
  S.search.value = 'table 72'; S.search.dispatchEvent(new Event('input')); await tick(260); eq(S.names(), ['item'], 'found by the item\'s name');
  S.place('item'); await until(() => S.placed.length); eq(S.placed[0]?.slug, 'Work table 72', 'the block of an item.json is named after its item');
  S.search.value = ''; S.lib.open(); await tick(20); ok(S.card('plan').querySelector('canvas'), 'a drawing of many objects has its picture');
  S.place('plan'); await until(() => S.placed.length === 2);
  eq([S.placed[1]?.item.plan.entities.length, log.filter((p) => p === 'plan.dxf').length], [6000, 2], 'and is read again to place it, not kept');
  S.lib.open(); S.place('huge'); await until(() => S.placed.length === 3); eq(S.placed[2]?.item.model, 'R-36', 'a file over 8 MB is read when it is placed');
}
{   // the folder of last time
  let state = 'prompt'; const store = new Map();
  const handle = { name: 'Downloads', kind: 'directory', async *entries() { yield ['a.dxf', { kind: 'file' }]; }, getFileHandle: async () => ({ getFile: async () => new File([SINK], 'a.dxf') }), queryPermission: async () => state, requestPermission: async () => state };
  globalThis.showDirectoryPicker = async () => handle;
  const kept = { get: async (k) => store.get(k), set: async (k, v) => { store.set(k, v); } };
  const S = panel({ kept }); S.lib.open(); S.tab('files'); await S.folder(); await S.read();
  eq([S.names(), [...store.keys()]], [['a'], ['library:folder']], 'the folder is kept');
  const T = panel({ kept }); T.lib.open(); T.tab('files'); await until(() => T.q('[data-lib-folder-again]'));
  ok(/Downloads/.test(T.q('[data-lib-folder-again]')?.textContent), 'and offered with a button next time');
  T.dlg.close(); await tick(); T.lib.open(); await until(() => T.q('[data-lib-folder-again]'), 300);
  eq(T.dlg.querySelectorAll('[data-lib-folder-again]').length, 1, 'still offered when the panel is opened again');
  T.q('[data-lib-folder-again]')?.click(); await tick(10); ok(/did not allow/.test(T.msg()), 'the browser says no: said');
  state = 'granted'; T.q('[data-lib-folder-again]')?.click(); await T.read(); eq(T.names(), ['a'], 'yes: the folder opens');
  const U = panel({ kept }); U.lib.open(); U.tab('files'); await U.read(); eq(U.names(), ['a'], 'allowed already: it opens by itself');
  delete globalThis.showDirectoryPicker;
}
{   // a long folder
  const many = Object.fromEntries(Array.from({ length: 130 }, (_, i) => ['f' + (i + 1) + '.dxf', SINK])), S = panel({ folders: [folderOf('A', many)] });
  S.lib.open(); S.tab('files'); await S.folder(); eq(S.cards().length, 60, '60 cards at a time');
  S.q('[data-lib-folder-more]').click(); await tick();
  eq([S.cards().length, S.cards()[60].all().includes(focused)], [120, true], 'Show more adds 60, and the keyboard goes on from there');
  S.dlg.close();
}
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
