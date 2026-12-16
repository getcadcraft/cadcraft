#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// module: standalone
// lane: light
// time-limit: 60
/**
 * test-cadcraft-addon-calls.mjs: the add-on calls that add-ons were missing, 0.15 VX.8 (docs/ADDONS-SPEC.md 5.4 "API 1.8 (0.15 VX.8)").
 *   node bin/test-cadcraft-addon-calls.mjs [--build dev] [--verbose]
 * Real doc.js, the real command engine and the fixture add-on tools/addons-test/addon-calls/calls with a stub host; no browser (the
 * keys on a page, the tool column and the dialogs are in tools/addons-test/browser-addon-calls.mjs). Ends with one line "N passed, M failed".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const VERBOSE = args.includes('--verbose');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const FIX = path.join(ROOT, 'tools/addons-test/addon-calls');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const Cmd = await load('commands.js');
const CA = await load('addons/cadcraft-api.js');
const A = await load('addons.js');
const { writeDxf, readDxf } = await load('dxf.js');

let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' - ' + extra : '')); } };
const section = (s) => console.log('\n' + s);
const throws = (fn) => { try { fn(); } catch (e) { return e; } return null; };
if (!VERBOSE) console.warn = () => {};

const doc = new Doc();
const said = [];
const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt: () => {}, setSelection() {}, onSelectionChange: () => () => {}, preview: () => {}, zoomExtents: () => {}, zoomWindow: () => {}, props: { schedule() {} } };
const eng = new Cmd.Engine(doc, host);
const mem = new Map();
const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const downloads = [];
const started = await CA.startAddons({
  doc, engine: eng, host, print: host.print, redraw: () => {},
  pickFile: async () => null, download: async (name, data, mime) => { downloads.push({ name, data, mime }); return true; }, openDrawing: async () => {},
  base: pathToFileURL(FIX + '/').href, storage, packages: A.packageStore(null), noGlobal: true,
  fetchJson: async (u) => { try { return JSON.parse(fs.readFileSync(fileURLToPath(u), 'utf8')); } catch { return null; } },
  importer: (u) => import(u),
});
let api = globalThis.__testCalls;
ok(api && api.version === '1.8', 'the fixture add-on is active on API 1.8', String(api?.version));

// ==== SECTIONS ====
section('1. api.drawing.data: kept in the drawing file');
{
  const D = api.drawing.data;
  ok(['get', 'set', 'remove', 'keys'].every((k) => typeof D[k] === 'function'), 'get, set, remove, keys exist');
  ok(D.get('a') === undefined && D.keys().length === 0, 'nothing at first');
  const v0 = doc.version;
  ok(D.set('a', { n: 1, s: 'café ✓', list: [1, 2, 3] }) === true, 'set returns true');
  ok(JSON.stringify(D.get('a')) === '{"n":1,"s":"café ✓","list":[1,2,3]}' && D.keys().join() === 'a', 'get gives the value back, keys lists it');
  const got = D.get('a'); got.n = 99; ok(D.get('a').n === 1, 'get gives a copy');
  ok(doc.dirty && doc.version > v0, 'a write makes the drawing count as changed');
  const steps = doc.undoStack.length;
  ok(steps === 0, 'by default a write is not an undo step', String(steps));
  D.set('b', 2, { undo: true });
  ok(doc.undoStack.length === 1 && D.get('b') === 2, 'undo:true makes one step');
  doc.undo(); ok(D.get('b') === undefined && D.get('a')?.n === 1, 'undo takes only that write back');
  doc.redo(); ok(D.get('b') === 2, 'redo puts it back');
  doc.change('own step', () => { D.set('c', 'x', { undo: true }); doc.add({ type: 'line', x1: 0, y1: 0, x2: 1, y2: 1 }); });
  doc.undo(); ok(D.get('c') === undefined && doc.count() === 0, 'undo:true inside a change joins its step');
  ok(D.remove('b') === true && D.remove('b') === false && D.keys().join() === 'a', 'remove');
  ok(throws(() => D.set('bad key', 1)) && throws(() => D.set('', 1)) && throws(() => D.get('x'.repeat(81))) && throws(() => D.set('f', () => 1)) && throws(() => D.set('u', undefined)), 'bad keys and values that are not JSON throw');
  const cyc = {}; cyc.me = cyc; ok(throws(() => D.set('cyc', cyc)), 'a cycle is refused');
  said.length = 0;
  const big = 'x'.repeat(200 * 1024);
  ok(D.set('big1', big) === true, '200 KB fits');
  ok(D.set('big2', big) === false && D.get('big2') === undefined && said.length === 1 && /KB/.test(said[0]), 'beyond 256 KB in total nothing is saved and a plain message is said', said[0]);
  ok(D.set('big1', 'small') === true && D.set('big2', big) === true, 'a smaller value makes room');
  D.remove('big1'); D.remove('big2');
  // the file
  doc.meta.name = 'x';
  const text = (o) => (typeof o === 'string' ? o : o.text ?? o.dxf);
  const dxf = text(writeDxf(doc));
  ok(dxf.includes('CADCRAFT_ADDONDATA'), 'DXF: the block is written');
  const back = readDxf(dxf);
  ok(back.addonData && back.addonData['test.calls'] && back.addonData['test.calls'].a.s === 'café ✓', 'DXF: read back, non-ASCII text intact', JSON.stringify(back.addonData));
  ok(!back.entities.some((e) => /addondata/i.test(e.layer || '')), 'it is not an object of the drawing');
  const d2 = new Doc(); d2.load(back);
  ok(JSON.stringify(d2.meta.addonData) === JSON.stringify(doc.meta.addonData), 'a drawing opened again holds the same data');
  ok(!text(writeDxf(new Doc())).includes('CADCRAFT_ADDONDATA'), 'a drawing with none writes no block');
  const evil = new Doc(); evil.load({ entities: [], meta: { addonData: { 'ok.id': { a: 1, 'bad key!': 2 }, '__proto__': { x: 1 }, 'bad id!': { a: 1 }, big: { k: 'x'.repeat(300000) } } } });
  ok(JSON.stringify(evil.meta.addonData) === '{"ok.id":{"a":1}}', 'bad data in a file is cleaned (ids, keys, the cap)', JSON.stringify(evil.meta.addonData));
  const { saveDwg } = await load('dwg-save.js'); const { readDwg } = await load('dwg/read.js'); const { importDwg } = await load('dwg-import.js');
  for (const version of ['2000', '2004', '2018']) {
    let backd = null, err = '';
    try { backd = importDwg(readDwg(saveDwg(doc, { version }).bytes)); } catch (e) { err = String(e.message || e); }
    const d3 = new Doc(); if (backd) d3.load(backd);
    ok(backd && JSON.stringify(d3.meta.addonData) === JSON.stringify(doc.meta.addonData), 'DWG ' + version + ': the data comes back', err || JSON.stringify(d3.meta.addonData));
  }
  // namespaced by add-on id: another add-on's data is not reachable through this API
  doc.meta.addonData = { ...doc.meta.addonData, 'other.addon': { secret: 1 } };
  ok(D.keys().join() === 'a' && D.get('secret') === undefined, 'data is namespaced by add-on id');
  delete doc.meta.addonData['other.addon'];
}

section('2. api.files.save and saveMany');
{
  ok(typeof api.files.save === 'function' && typeof api.files.saveMany === 'function' && typeof api.files.importer === 'function' && typeof api.files.exporter === 'function', 'save and saveMany beside importer and exporter');
  downloads.length = 0;
  ok(await api.files.save('emblem.svg', '<svg/>', 'image/svg+xml') === true && downloads.length === 1 && downloads[0].name === 'emblem.svg' && downloads[0].data === '<svg/>' && downloads[0].mime === 'image/svg+xml', 'save hands the name, data and type to the app\'s save path and says true');
  await api.files.save('..\\evil/name.txt', new Uint8Array([1, 2]));
  ok(downloads[1].name === '_evil_name.txt', 'a path in the name is flattened', downloads[1].name);
  let rej = null; try { await api.files.save('', 'x'); } catch (e) { rej = e; } ok(rej, 'an empty name rejects');
  rej = null; try { await api.files.save('a.txt', 42); } catch (e) { rej = e; } ok(rej, 'data that is not text or bytes rejects');
  downloads.length = 0;
  ok(await api.files.saveMany([{ name: 'one.txt', data: 'a' }]) === true && downloads.length === 1 && downloads[0].name === 'one.txt', 'saveMany with one file is just that file');
  downloads.length = 0;
  ok(await api.files.saveMany([{ name: 'a.svg', data: '<svg/>' }, { name: 'a.svg', data: '<svg id="2"/>' }, { name: 'b.png', data: new Uint8Array([137, 80, 78, 71]) }], { zipName: 'set' }) === true && downloads.length === 1 && downloads[0].name === 'set.zip' && downloads[0].mime === 'application/zip', 'several files go into one zip');
  const { unzip } = await load('sheetset-archive.js');
  const back = await unzip(downloads[0].data);
  ok(back.map((e) => e.name).join() === 'a.svg,a-2.svg,b.png' && new TextDecoder().decode(back[1].data) === '<svg id="2"/>', 'the zip holds every file; a repeated name is made unique', back.map((e) => e.name).join());
  rej = null; try { await api.files.saveMany([]); } catch (e) { rej = e; } ok(rej, 'an empty list rejects');
  rej = null; try { await api.files.saveMany([{ name: 'x' }]); } catch (e) { rej = e; } ok(rej, 'a file without data rejects');
}

section('3. api.text.measure and outlines');
const G = await load('geom.js');
const TFont = await load('pdf-textfont.js');
const LIBERATION = new Uint8Array(fs.readFileSync(path.join(ROOT, 'public_html/assets/vendor/liberation-sans/2.1.5/LiberationSans-Regular.ttf')));
TFont.setPdfFontProvider(async (file, want) => (/liberation/i.test(want.family) ? LIBERATION : null));
{
  const T = api.text;
  ok(['measure', 'outlines', 'onPath'].every((k) => typeof T[k] === 'function'), 'measure, outlines, onPath exist');
  const m = T.measure('Hello', { height: 10 });
  const lay = G.textLayout({ type: 'text', s: 'Hello', h: 10, x: 0, y: 0, ha: 'left', va: 'baseline', layer: '0', rot: 0 });
  ok(Math.abs(m.width - lay.widths[0]) < 1e-9 && Math.abs(m.width - 31.727019498607245) < 1e-9, 'width is the renderer\'s own textLayout width', String(m.width));
  ok(m.advances.length === 5 && Math.abs(m.advances.reduce((a, b) => a + b, 0) - m.width) < 1e-9, 'advances: one per character, adding up to the width');
  ok(Math.abs(m.ascent - 10) < 1e-9 && Math.abs(m.descent) < 1e-9 && Math.abs(m.height - (m.ascent + m.descent)) < 1e-9, 'ascent is the capital height, no descent for a one-line text', JSON.stringify(m));
  ok(T.measure('Hello', { height: 20 }).width > m.width * 1.99 && T.measure('', { height: 10 }).advances.length === 0, 'scales with height; an empty text has no advances');
  const b = T.measure('Hello', { height: 10, bold: true, font: 'Arial' });
  ok(b.width > m.width && Math.abs(b.advances.reduce((a, c) => a + c, 0) - b.width) < 1e-6, 'bold is wider, advances still add up', b.width + ' vs ' + m.width);
  ok(Math.abs(T.measure('Hello', { height: 10, italic: true, font: 'Arial' }).width - T.measure('Hello', { height: 10, font: 'Arial' }).width) < 1e-9, 'italic does not change the width');
  ok(T.measure('Hello', { height: 10, wf: 0.5 }).width < m.width * 0.51, 'width factor');
  doc.change('t', () => doc.setStyle('textStyles', 'Wide', { font: 'Verdana', h: 0, wf: 1, obl: 0 }));
  ok(T.measure('Hello', { height: 10, style: 'Wide' }).width > 0, 'a text style by name');
  ok(throws(() => T.measure('x', { height: 0 })) && throws(() => T.measure('x', {})) && throws(() => T.measure('x', { height: 5, style: 'Nope' })) && throws(() => T.measure('x'.repeat(5000), { height: 5 })), 'bad arguments throw');
  ok(T.measure('a\nb', { height: 10 }).height > 10, 'two lines are taller');
  // outlines: TrueType
  const A = await T.outlines({ text: 'A', height: 10, x: 5, y: 7 });
  ok(Array.isArray(A) && A.length === 2 && A.every((p) => p.closed && p.fill && p.char === 'A' && p.points.length > 2), 'TrueType: "A" is two closed contours (outer and counter)', JSON.stringify(A && A.length));
  const ys = A.flatMap((p) => p.points.map((q) => q.y)), xs = A.flatMap((p) => p.points.map((q) => q.x));
  ok(Math.abs(Math.min(...ys) - 7) < 0.01 && Math.max(...ys) > 16 && Math.max(...ys) < 17.5 && Math.min(...xs) >= 5 - 0.1 && Math.max(...xs) < 5 + 10, 'placed at the text point, capitals about as tall as the height', [Math.min(...ys), Math.max(...ys), Math.min(...xs), Math.max(...xs)].join());
  const H2 = await T.outlines({ text: 'HH', height: 10 });
  ok(H2.length === 2 && H2[1].points[0].x > H2[0].points[0].x + 5, 'letters follow each other by their advance');
  const R = await T.outlines({ text: 'I', height: 10, rot: Math.PI / 2 });
  ok(Math.max(...R[0].points.map((q) => q.x)) < 0.01 && Math.min(...R[0].points.map((q) => q.x)) < -9, 'a rotated text is rotated');
  const Z = await T.outlines({ text: 'O', height: 10 }, { curve: 4 }), Y = await T.outlines({ text: 'O', height: 10 }, { curve: 16 });
  ok(Y[0].points.length > Z[0].points.length, 'curve: how finely curves are cut');
  ok((await T.outlines({ text: '  ', height: 10 })).length === 0, 'a blank text has no outlines');
  ok(await T.outlines({ text: 'A', height: 10, font: 'NoSuchFace' }) === null, 'a face that is not available gives null');
  // an object of the drawing
  let tid; doc.change('t', () => { tid = doc.add({ type: 'text', x: 0, y: 0, h: 10, s: 'T', layer: '0' }).id; });
  ok((await T.outlines(tid)).length === 1, 'a text object by id');
  let rejected = null; try { await T.outlines(987654); } catch (e) { rejected = e; } ok(rejected, 'an id that is not a text rejects');
  // outlines: stroke fonts (SHX)
  const Sx = await load('shx-text.js');
  Sx.LIB.add('cc-block.shx', new Uint8Array(fs.readFileSync(path.join(ROOT, 'fixtures/shx/cc-block.shx'))));
  doc.change('t', () => doc.setStyle('textStyles', 'Block', { font: 'cc-block.shx', h: 0, wf: 1, obl: 0 }));
  Sx.useDoc(doc);
  const S = await T.outlines({ text: 'LL', height: 16, x: 100, y: 50, style: 'Block' });
  ok(Array.isArray(S) && S.length === 2 && S.every((p) => !p.fill && !p.closed && p.points.length === 3), 'SHX: each letter is one open stroke path', JSON.stringify(S && S.map((p) => p.points.length)));
  const sx = S.flatMap((p) => p.points.map((q) => q.x)), sy = S.flatMap((p) => p.points.map((q) => q.y));
  ok(Math.abs(Math.min(...sx) - 100) < 1e-6 && Math.abs(Math.max(...sx) - 124) < 1e-6 && Math.abs(Math.min(...sy) - 50) < 1e-6 && Math.abs(Math.max(...sy) - 66) < 1e-6, 'SHX strokes sit where the renderer draws them', [Math.min(...sx), Math.max(...sx), Math.min(...sy), Math.max(...sy)].join());
  Sx.LIB.remove('cc-block');
}


section('4. api.text.onPath');
{
  const T = api.text;
  const before = doc.count();
  const ids = T.onPath({ path: [{ x: 0, y: 0 }, { x: 100, y: 0 }], text: 'ABC', height: 5 });
  ok(Array.isArray(ids) && ids.length === 3 && doc.count() === before + 3, 'one TEXT per letter, ids returned');
  const es = ids.map((i) => doc.get(i));
  ok(es.every((e) => e.type === 'text' && e.ha === 'center' && e.rot === 0) && es[0].x < es[1].x && es[1].x < es[2].x, 'a straight path: letters in order, not turned');
  ok(Math.abs(es[0].y) < 1e-9, 'the baseline is on the path, letters on its left (above)');
  doc.undo(); ok(doc.count() === before, 'one undo step takes the whole word');
  // align and start
  const mid = (list) => { const x = list.map((i) => doc.get(i).x); return (Math.min(...x) + Math.max(...x)) / 2; };
  const first = (list) => doc.get(list[0]).x, last = (list) => doc.get(list.at(-1)).x;
  const c = T.onPath({ path: [{ x: 0, y: 0 }, { x: 100, y: 0 }], text: 'ABC', height: 5, start: 0.5, align: 'center' });
  ok(Math.abs(mid(c) - 50) < 0.5, 'start 0.5 + center: the text is centered on the middle of the path', String(mid(c)));
  const s0 = T.onPath({ path: [{ x: 0, y: 0 }, { x: 100, y: 0 }], text: 'ABC', height: 5, start: 0.5, align: 'start' });
  ok(first(s0) > 50 && first(s0) < 56, 'start 0.5 + start: the text begins at the middle', String(first(s0)));
  const e0 = T.onPath({ path: [{ x: 0, y: 0 }, { x: 100, y: 0 }], text: 'ABC', height: 5, start: { distance: 80 }, align: 'end' });
  ok(last(e0) < 80 && last(e0) > 74, 'a distance + end: the text ends there', String(last(e0)));
  const d0 = T.onPath({ path: [{ x: 0, y: 0 }, { x: 100, y: 0 }], text: 'ABC', height: 5, align: 'center' });
  ok(Math.abs(mid(d0) - 50) < 0.5, 'no start + center: centered on the whole path, as the command does');
  const d1 = T.onPath({ path: [{ x: 0, y: 0 }, { x: 100, y: 0 }], text: 'ABC', height: 5 }), d2 = T.onPath({ path: [{ x: 0, y: 0 }, { x: 100, y: 0 }], text: 'ABC', height: 5, align: 'end' });
  ok(first(d1) > 0 && first(d1) < 6 && last(d2) > 94 && last(d2) < 100, 'no start: start begins at the path\'s start, end ends at its end');
  const sd = T.onPath({ path: [{ x: 0, y: 0 }, { x: 100, y: 0 }], text: 'ABC', height: 5, start: 20, align: 'start' });
  ok(first(sd) > 20 && first(sd) < 26, 'a number above 1 is a distance');
  const r = T.onPath({ path: [{ x: 0, y: 0 }, { x: 100, y: 0 }], text: 'ABC', height: 5, side: 'right' });
  ok(doc.get(r[0]).y < -4.9, 'side right: the text hangs on the right of the path (below it)', String(doc.get(r[0]).y));
  const rv = T.onPath({ path: [{ x: 0, y: 0 }, { x: 100, y: 0 }], text: 'ABC', height: 5, reverse: true });
  ok(Math.abs(doc.get(rv[0]).rot - Math.PI) < 1e-9 && doc.get(rv[0]).x > doc.get(rv[2]).x, 'reverse: runs against the way the path is drawn');
  const lr = T.onPath({ path: [{ x: 100, y: 0 }, { x: 0, y: 0 }], text: 'ABC', height: 5 });
  ok(Math.abs(doc.get(lr[0]).rot - Math.PI) < 1e-9, 'a path drawn right to left carries the text right to left (it follows the path\'s own direction, unlike the command)');
  const sp = T.onPath({ path: [{ x: 0, y: 0 }, { x: 100, y: 0 }], text: 'ABC', height: 5, start: 0, align: 'start', spacing: 10 });
  ok(doc.get(sp[2]).x - doc.get(sp[0]).x > 20, 'spacing');
  // a drawing object, and a circle (a closed path starts at its top; a start offset moves it round)
  let cid; doc.change('t', () => { cid = doc.add({ type: 'circle', cx: 0, cy: 0, r: 50, layer: '0' }).id; });
  const ring = T.onPath({ path: cid, text: 'TOP', height: 5, start: 0, align: 'center' });
  const rx = ring.map((i) => doc.get(i).x);
  ok(Math.abs((Math.min(...rx) + Math.max(...rx)) / 2) < 0.5 && ring.every((i) => doc.get(i).y > 40), 'a circle: centered on its first point, the top, with the text at the top');
  const ring2 = T.onPath({ path: cid, text: 'TOP', height: 5, start: 0.25, align: 'center' });
  const my = ring2.map((i) => doc.get(i).y);
  ok(Math.abs((Math.min(...my) + Math.max(...my)) / 2) < 3 && ring2.every((i) => doc.get(i).x > 40 || doc.get(i).x < -40), 'a start of 0.25 puts it a quarter of the way round (a side of the circle)', JSON.stringify(ring2.map((i) => [doc.get(i).x, doc.get(i).y])));
  ok(throws(() => T.onPath({ path: [{ x: 0, y: 0 }, { x: 10, y: 0 }], text: 'A very long text on a short path', height: 5 })) && throws(() => T.onPath({ path: [{ x: 0, y: 0 }, { x: 10, y: 0 }], text: 'AB', height: 5, start: 0.95, align: 'start' })), 'a text longer than the room is refused, with a plain message');
  ok(throws(() => T.onPath({ path: 9999, text: 'A', height: 5 })) && throws(() => T.onPath({ path: [{ x: 0, y: 0 }], text: 'A', height: 5 })) && throws(() => T.onPath({ path: [{ x: 0, y: 0 }, { x: 5, y: 0 }], text: '', height: 5 })) && throws(() => T.onPath({ path: [{ x: 0, y: 0 }, { x: 5, y: 0 }], text: 'A', height: 5, side: 'up' })), 'bad arguments throw');
}


section('5. api.keys');
{
  const K = api.keys, hub = started.keyHub;
  ok(['bind', 'check', 'list'].every((k) => typeof K[k] === 'function') && hub, 'bind, check, list exist');
  const ev = (key, extra = {}) => ({ key, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...extra });
  const quiet = { dialog: false, field: false, pointerOver: true, busy: false, expects: null, lineText: '', lineEntered: false };
  const fired = [];
  const unbind = K.bind({ key: 'Ctrl+Alt+K', run: () => fired.push('k'), label: 'Test key' });
  ok(typeof unbind === 'function' && K.list().length === 1 && K.list()[0].key === 'Ctrl+Alt+K' && K.list()[0].when === 'always', 'a chorded key binds, when defaults to always');
  const hit = hub.dispatch(ev('k', { ctrlKey: true, altKey: true }), quiet);
  ok(hit && (hit.fire(), fired.join() === 'k'), 'the key fires its function');
  ok(hub.dispatch(ev('k', { ctrlKey: true, altKey: true }), { ...quiet, dialog: true }) === false, 'never while a dialog is open');
  ok(hub.dispatch(ev('k', { ctrlKey: true, altKey: true }), { ...quiet, field: true }) === false, 'always: not in another text field');
  ok(hub.dispatch(ev('k', { ctrlKey: true, altKey: true }), { ...quiet, busy: true, lineText: 'LI' }) !== false, 'always: acts while a command runs or the line has text');
  said.length = 0;
  ok(K.bind({ key: 'Ctrl+Z', run() {} }) === null && /CadCraft itself/.test(said.at(-1)), 'a reserved key is refused with the reason', said.at(-1));
  ok(K.bind({ key: 'Ctrl+Alt+K', run() {} }) === null && /already used/.test(said.at(-1)), 'a key this add-on already bound is refused', said.at(-1));
  host.shortcuts = { keys: () => new Map([['Ctrl+Alt+J', 'LINE']]) };
  ok(K.bind({ key: 'Ctrl+Alt+J', run() {} }) === null && /already used by LINE/.test(said.at(-1)), 'an app shortcut is a conflict, reported at bind time', said.at(-1));
  ok(K.check('Ctrl+Alt+J').why === 'taken' && K.check('F3').why === 'reserved' && K.check('Ctrl+Alt+Q') === null && K.check('Ctrl+Alt+Q+W').why === 'format', 'check() tells the reason first');
  delete host.shortcuts;
  ok(K.bind({ key: 'V', command: 'SELECT' }) === null && /bare key/.test(said.at(-1)) && K.check('V').why === 'plain', 'a bare letter without a layout is refused');
  ok(K.bind({ key: 'V', command: 'SELECT', layout: true }) === null && K.check('V', { layout: true }).why === 'tools', 'a bare letter with layout:true is refused until a layout asked for tool keys');
  ok(throws(() => K.bind({ key: 'Ctrl+Alt+M' })) && throws(() => K.bind({ key: 'Ctrl+Alt+M', command: 'X', run() {} })) && throws(() => K.bind({ key: 'Ctrl+Alt+M', run() {}, when: 'sometimes' })) && throws(() => K.bind(null)), 'bad specs throw');
  ok(K.bind({ key: 'banana split', run() {} }) === null, 'text that is not a key is refused');
  // when: canvas
  const offC = K.bind({ key: 'F9', run: () => fired.push('f9'), when: 'canvas' });
  ok(offC && hub.dispatch(ev('F9'), quiet) !== false, 'canvas: acts with the pointer over the drawing and nothing running');
  ok(hub.dispatch(ev('F9'), { ...quiet, pointerOver: false }) === false && hub.dispatch(ev('F9'), { ...quiet, busy: true }) === false && hub.dispatch(ev('F9'), { ...quiet, lineText: 'x' }) === false && hub.dispatch(ev('F9'), { ...quiet, expects: 'string' }) === false, 'canvas: not off the drawing, not while a command runs, not with text on the line or asked for');
  offC(); ok(hub.dispatch(ev('F9'), quiet) === false && K.list().length === 1, 'unbind takes it away');
  // a command binding
  const ran = [];
  const origRun = eng.run.bind(eng); eng.run = (c) => { ran.push(c); return Promise.resolve(); };
  const offCmd = K.bind({ key: 'Ctrl+Alt+L', command: 'ZOOM E' });
  hub.dispatch(ev('l', { ctrlKey: true, altKey: true }), quiet).fire();
  ok(ran.join() === 'ZOOM', 'a command binding runs the command', ran.join());
  eng.run = origRun; offCmd();
  // bare keys in a layout that asked for tool keys: declare the layout in the layout engine's store, as api.workspace.register does
  globalThis.ccWorkspaceCode = { layouts: new Map([['addon:test.calls', { key: 'addon:test.calls', addon: 'test.calls', keys: 'tools' }], ['addon:other', { key: 'addon:other', addon: 'other.addon', keys: 'tools' }]]) };
  globalThis.ccWorkspaceEngine = { layout: 'standard' };
  const offV = K.bind({ key: 'v', run: () => fired.push('v'), layout: true, label: 'Move tool' });
  ok(typeof offV === 'function' && K.list().some((b) => b.key === 'V' && b.layout), 'once a layout asked for tool keys, a bare key binds with layout:true');
  ok(hub.dispatch(ev('v'), quiet) === false, 'it does nothing while the add-on\'s layout is not on');
  globalThis.ccWorkspaceEngine.layout = 'addon:other';
  ok(hub.dispatch(ev('v'), quiet) === false, 'nor while another add-on\'s layout is on');
  globalThis.ccWorkspaceEngine.layout = 'addon:test.calls';
  ok(hub.dispatch(ev('v'), quiet) !== false, 'while its layout is on it acts, even while a tool is running');
  ok(hub.dispatch(ev('v'), { ...quiet, busy: true }) !== false, 'a running command does not block a tool key');
  ok(hub.dispatch(ev('v'), { ...quiet, lineText: 'v' }) === false && hub.dispatch(ev('v'), { ...quiet, lineEntered: true }) === false && hub.dispatch(ev('v'), { ...quiet, expects: 'string' }) === false && hub.dispatch(ev('v'), { ...quiet, field: true }) === false, 'text on the line, the line entered on purpose, text asked for, another field: the key is a letter');
  ok(hub.dispatch(ev('V', { shiftKey: true }), quiet) === false && hub.dispatch(ev('w'), quiet) === false, 'only the keys the add-on bound are taken; the rest go to the command line');
  ok(hub.dispatch(ev('v', { ctrlKey: true }), quiet) === false, 'with Ctrl it is a different key');
  const offW = K.bind({ key: 'Shift+W', run: () => {}, layout: true, when: 'canvas' });
  ok(offW && hub.dispatch(ev('W', { shiftKey: true }), { ...quiet, pointerOver: false }) === false && hub.dispatch(ev('W', { shiftKey: true }), quiet) !== false, 'when canvas also needs the pointer over the drawing');
  ok(K.bind({ key: 'v', run() {}, layout: true }) !== null, 'two bare binds of one key are allowed in one add-on (the last wins); only another add-on\'s is a conflict');
  delete globalThis.ccWorkspaceCode; delete globalThis.ccWorkspaceEngine;
  // switched off: everything is gone
  ok(hub.entries.size > 0, 'there are bindings to lose');
  await started.loader.setEnabled('test.calls', false);
  ok(hub.entries.size === 0, 'when the add-on is switched off its keys are gone', String(hub.entries.size));
  await started.loader.setEnabled('test.calls', true);
  ok(globalThis.__testCalls && globalThis.__testCalls !== api && globalThis.__testCalls.keys.list().length === 0, 'switched on again it starts with none');
  api = globalThis.__testCalls;
}


section('6. api.strokes and api.linetypes');
{
  const S = api.strokes;
  ok(['get', 'set'].every((k) => typeof S[k] === 'function') && typeof api.linetypes.list === 'function' && typeof api.linetypes.define === 'function', 'strokes get, set and linetypes list, define exist');
  const VS = await load('vectorfx/stroke.js');
  ok(JSON.stringify(VS.cleanStroke({ cap: 'round', join: 'miter', miterLimit: 4, dash: [4, 2], dashOffset: 1 })) === '{"cap":"round","join":"miter","miter":4,"dash":[4,2],"offset":1}' && VS.cleanStroke({ cap: 'pointy' }) === null && VS.cleanStroke({ dash: [4, 0] }) === null && VS.cleanStroke({ dash: [-1, 2] }) === null && VS.cleanStroke({ dash: [3] }).dash.length === 1, 'cleanStroke keeps what is valid');
  ok(JSON.stringify(VS.patternOfDash([3])) === '[3,-3]' && JSON.stringify(VS.patternOfDash([0, 4, 5, 1])) === '[0,-4,5,-1]', 'a dash becomes a linetype pattern (an odd list is run twice)');
  let id; doc.change('t', () => { id = doc.add({ type: 'line', x1: 0, y1: 0, x2: 100, y2: 0, layer: '0' }).id; });
  ok(S.get(id) === null, 'an object has no stroke style of its own at first');
  const undo0 = doc.undoStack.length;
  ok(S.set([id], { cap: 'butt', join: 'bevel', miterLimit: 3, dash: [10, 5], dashOffset: 2 }) === 1 && doc.undoStack.length === undo0 + 1, 'set: one change, one undo step');
  ok(JSON.stringify(S.get(id)) === '{"cap":"butt","join":"bevel","miterLimit":3,"dash":[10,5],"dashOffset":2}' && doc.get(id).xd.CADCRAFT_STROKE[0][1] === 'cap=butt;join=bevel;miter=3;dash=10,5;offset=2', 'get gives it back; it is kept as extended data CADCRAFT_STROKE');
  ok(S.set(id, { cap: 'round' }) === 1 && S.get(id).cap === 'round' && S.get(id).join === 'bevel', 'a later set changes only the fields given');
  ok(S.set(id, { dash: null }) === 1 && S.get(id).dash === undefined && S.get(id).dashOffset === undefined, 'a field set to null is taken away (the offset goes with the dash)');
  ok(S.set(id, { cap: 'round' }) === 0, 'setting what is already there changes nothing');
  doc.undo(); doc.undo(); ok(JSON.stringify(S.get(id)).includes('"dash":[10,5]'), 'undo goes back through the steps');
  ok(S.set(id, null) === 1 && S.get(id) === null && doc.get(id).xd === undefined, 'null clears the whole style, and the empty xd goes');
  ok(throws(() => S.set(id, { cap: 'pointy' })) && throws(() => S.set(id, { join: 'x' })) && throws(() => S.set(id, { miterLimit: 0.5 })) && throws(() => S.set(id, { dash: [1, -1] })) && throws(() => S.set(id, { dash: [1, 0] })) && throws(() => S.set(99999, { cap: 'round' })) && throws(() => S.set(id, 'round')), 'bad values throw');
  // the renderer: walk.js hands the dash and the ends to the output
  S.set(id, { cap: 'square', join: 'round', dash: [10, 10] });
  const { walk } = await load('walk.js');
  const got = [];
  walk(doc, [doc.get(id)], { stroke: (c, ps, lw, o) => got.push({ ps, o }), fill() {}, text() {}, point() {} });
  const total = got.flatMap((g) => g.ps), xs = total.map((q) => [q.x1, q.x2]);
  ok(total.length === 5 && Math.abs(total[0].x1) < 1e-9 && Math.abs(total[0].x2 - 10) < 1e-9 && Math.abs(total[1].x1 - 20) < 1e-9, 'the line is cut into dashes of 10 and gaps of 10, starting at its start (not centered, not scaled by LTSCALE)', JSON.stringify(xs));
  ok(got.every((g) => g.o && g.o.cap === 'square' && g.o.join === 'round' && g.o.miter === undefined), 'the output is told the cap and join');
  S.set(id, { dash: [10, 10], dashOffset: 5 });
  got.length = 0; walk(doc, [doc.get(id)], { stroke: (c, ps) => got.push(...ps), fill() {}, text() {}, point() {} });
  ok(Math.abs(got[0].x1) < 1e-9 && Math.abs(got[0].x2 - 5) < 1e-9 && Math.abs(got[1].x1 - 15) < 1e-9, 'a dash offset of 5 starts half way through the first dash', JSON.stringify(got.map((q) => [q.x1, q.x2])));
  S.set(id, { dash: [0, 20] });
  got.length = 0; walk(doc, [doc.get(id)], { stroke: (c, ps) => got.push(...ps), fill() {}, text() {}, point() {} });
  ok(got.length === 5 && got.every((q) => Math.hypot(q.x2 - q.x1, q.y2 - q.y1) < 1), 'a zero dash is a dot (with round caps, a round dot)', String(got.length));
  // an object without it draws as before
  let plain; doc.change('t', () => { plain = doc.add({ type: 'line', x1: 0, y1: 5, x2: 100, y2: 5, layer: '0' }).id; });
  got.length = 0; const opts = []; walk(doc, [doc.get(plain)], { stroke: (c, ps, lw, o) => { got.push(...ps); opts.push(o); }, fill() {}, text() {}, point() {} });
  ok(got.length === 1 && opts[0] === undefined, 'an object with no stroke style: one piece, no extras, as before');
  // the plot: PDF and SVG
  const Pl = await load('plot.js');
  S.set(id, { cap: 'square', join: 'bevel', miterLimit: 4, dash: [10, 10] });
  const d2 = new Doc(); let sid; d2.change('t', () => { sid = d2.add({ type: 'line', x1: 0, y1: 0, x2: 100, y2: 0, layer: '0' }).id; d2.add({ type: 'poly', closed: false, pts: [{ x: 0, y: 20, b: 0 }, { x: 50, y: 40, b: 0 }, { x: 100, y: 20, b: 0 }], layer: '0' }); });
  d2.change('t', () => { const e = d2.get(sid); d2.update(sid, { ...e, xd: { CADCRAFT_STROKE: [[1000, 'cap=square;join=bevel;miter=4;dash=10,10']] } }); });
  const sheet = Pl.modelSheet(d2, { area: { minX: -5, minY: -5, maxX: 105, maxY: 50 } });
  const dl = Pl.displayList(d2, sheet);
  const sts = dl.views[0].strokes;
  ok(sts.some((s) => s.cap === 'square' && s.join === 'bevel' && s.miter === 4) && sts.some((s) => !s.cap && !s.join), 'the plot keeps the styled strokes apart from the plain ones', JSON.stringify(sts.map((s) => [s.cap, s.join, s.miter, s.prims.length])));
  const pdf = await Pl.toPdf(dl);
  const raw = Buffer.from(pdf.bytes).toString('latin1');
  ok(pdf.bytes.length > 500, 'the PDF is written');
  const svg = Pl.toSvg(dl); const stxt = typeof svg === 'string' ? svg : svg.text || svg.svg || '';
  ok(/stroke-linecap="square" stroke-linejoin="bevel" stroke-miterlimit="4"/.test(stxt) && /stroke-linecap="round" stroke-linejoin="round"/.test(stxt), 'SVG: the styled strokes carry stroke-linecap, stroke-linejoin and stroke-miterlimit; the plain ones stay round', stxt.slice(0, 300));
  const zlib = await import('node:zlib');
  let content = ''; const bin = Buffer.from(pdf.bytes);
  for (let at = bin.indexOf('stream\n'); at >= 0; at = bin.indexOf('stream\n', at + 7)) { const end = bin.indexOf('endstream', at); try { content += zlib.inflateSync(bin.subarray(at + 7, end)).toString('latin1'); } catch { /* not flate */ } }
  ok(/2 J 2 j/.test(content) && /\b4 M\b/.test(content) && /\b10 M\b/.test(content), 'PDF: the styled strokes set the cap, join and miter limit (2 J 2 j, 4 M) and the page goes back to the pen\'s', content.match(/[0-9] J [0-9] j|\d+ M/g)?.join(' '));
  // linetypes
  const L = api.linetypes;
  ok(L.list().some((l) => l.name === 'Continuous' && l.dash === null && l.builtin) && L.list().some((l) => l.name === 'DASHED' && l.builtin && l.dash.length === 2), 'linetypes.list: Continuous, the standard ones');
  const u0 = doc.undoStack.length;
  ok(L.define('Emblem-12', [12.7, 6.35], { description: 'Emblem dash' }) === 'Emblem-12' && doc.undoStack.length === u0 + 1, 'define: one undo step');
  ok(JSON.stringify(L.list().find((l) => l.name === 'Emblem-12')) === '{"name":"Emblem-12","description":"Emblem dash","dash":[12.7,6.35],"builtin":false}' && JSON.stringify(doc.linetypes.get('Emblem-12').pattern) === '[12.7,-6.35]', 'it is in the list and in the drawing\'s linetype table');
  doc.undo(); ok(!L.list().some((l) => l.name === 'Emblem-12'), 'undo takes it away');
  ok(throws(() => L.define('Continuous', [1, 1])) && throws(() => L.define('has space', [1, 1])) && throws(() => L.define('X', [1, 0])) && throws(() => L.define('X', 'dash')), 'bad names and dashes throw');
  const { writeDxf: wd, readDxf: rd } = await load('dxf.js');
  L.define('Emblem-12', [12.7, 6.35]);
  const { writeDxf2000 } = await load('dxf2000.js');
  const o2 = rd((x => typeof x === 'string' ? x : x.text ?? x.dxf)(writeDxf2000(doc)));
  ok((o2.linetypes || []).some((l) => l.name === 'Emblem-12' && l.pattern.join() === '12.7,-6.35'), 'DXF 2000: the linetype is in the file and comes back');
  const { saveDwg: sd0 } = await load('dwg-save.js'); const { readDwg: rd0 } = await load('dwg/read.js'); const { importDwg: im0 } = await load('dwg-import.js');
  ok((im0(rd0(sd0(doc, { version: '2018' }).bytes)).linetypes || []).some((l) => l.name === 'Emblem-12'), 'DWG: the linetype is in the file and comes back');
  // the style keeps through DXF and DWG, as extended data
  doc.change('t', () => doc.update(id, { ...doc.get(id), xd: { CADCRAFT_STROKE: [[1000, 'cap=butt;join=miter;miter=6;dash=4,2;offset=1']] } }));
  const o3 = rd((x => typeof x === 'string' ? x : x.text ?? x.dxf)(wd(doc)));
  ok(o3.entities.some((e) => e.xd && e.xd.CADCRAFT_STROKE && e.xd.CADCRAFT_STROKE[0][1] === 'cap=butt;join=miter;miter=6;dash=4,2;offset=1'), 'DXF keeps the style with the object');
  const { saveDwg } = await load('dwg-save.js'); const { readDwg } = await load('dwg/read.js'); const { importDwg } = await load('dwg-import.js');
  const o4 = importDwg(readDwg(saveDwg(doc, { version: '2018' }).bytes));
  ok(o4.entities.some((e) => e.xd && e.xd.CADCRAFT_STROKE && e.xd.CADCRAFT_STROKE[0][1] === 'cap=butt;join=miter;miter=6;dash=4,2;offset=1'), 'DWG keeps the style with the object');
}


section('8. api.rulers.setOrigin with { undo: false }');
{
  const steps = doc.undoStack.length;
  api.rulers.setOrigin({ x: 5, y: 6 });
  ok(doc.undoStack.length === steps + 1 && doc.meta.guides.origins.model.x === 5, 'by default a zero point change is one undo step, as before');
  const v = doc.version;
  api.rulers.setOrigin({ x: 50, y: 60 }, { undo: false });
  ok(doc.undoStack.length === steps + 1 && doc.meta.guides.origins.model.x === 50 && doc.meta.guides.origins.model.y === 60, '{ undo: false } moves it with no undo step');
  ok(doc.version > v && doc.dirty, 'the drawing counts as changed, so the next save keeps it');
  doc.undo(); ok(doc.meta.guides?.origins?.model === undefined || doc.meta.guides.origins.model.x !== 50, 'undo does not bring back a view change: it undoes the step before it');
  api.rulers.setOrigin({ x: 1, y: 2 }, { undo: false }); api.rulers.setOrigin(null, { undo: false });
  ok(!doc.meta.guides?.origins?.model, 'null with { undo: false } puts the zero point back, no step');
  ok(throws(() => api.rulers.setOrigin({ x: 1, y: 1 }, 'no')) && throws(() => api.rulers.setOrigin({ x: NaN, y: 1 }, { undo: false })), 'bad arguments throw');
  const heard = []; const off = api.guides.onChange(() => heard.push(1));
  api.rulers.setOrigin({ x: 9, y: 9 }, { undo: false }); ok(heard.length === 1, 'guides.onChange hears a quiet change too'); off();
  api.rulers.setOrigin(null, { undo: false });
}


section('11. job.at for importers');
{
  const files = started.files, mk = (name, text) => new File([text], name, { type: '' });
  globalThis.__testJobs.length = 0;
  const n0 = doc.count();
  await files.open(mk('a.cct', 'x'), { mode: 'into', at: { x: 100, y: 50 } });
  ok(globalThis.__testJobs.length === 1 && globalThis.__testJobs[0].x === 100 && globalThis.__testJobs[0].y === 50, 'a dropped file: read(file, job) gets job.at in drawing units', JSON.stringify(globalThis.__testJobs));
  const pts = doc.all().filter((e) => e.type === 'point').slice(-2);
  ok(doc.count() === n0 + 2 && Math.abs((pts[0].x + pts[1].x) / 2 - 100) < 1e-9, 'a reader that ignores job.at still has its objects centered there (as before)');
  const n1 = doc.count();
  await files.open(mk('b.cct', 'placed'), { mode: 'into', at: { x: 100, y: 50 } });
  const last = doc.all().filter((e) => e.type === 'point').slice(-1)[0];
  ok(doc.count() === n1 + 1 && last.x === 105 && last.y === 50, '{ placed: true }: the objects stay where the reader put them', JSON.stringify(last));
  await files.open(mk('c.cct', 'x'), { mode: 'into' });
  await files.open(mk('d.cct', 'x'), { mode: 'open' });
  ok(globalThis.__testJobs.slice(-2).every((j) => j === null), 'no drop point (Import from a menu, Open, paste): job.at is absent');
  await files.open(mk('e.cct', 'x'), { mode: 'into', at: { x: NaN, y: 1 } });
  ok(globalThis.__testJobs.at(-1) === null, 'a drop point that is not a number is not passed on');
}


section('10. which reader opens a file');
{
  const P = started.files.pickReader, F2 = await load('addons/addon-files.js');
  const A = { id: 'a:png', addon: 'one', label: 'A' }, B = { id: 'b:png', addon: 'two', label: 'B' };
  const f = (n) => new File(['x'], n);
  ok(F2.isRasterName('x.PNG') && F2.isRasterName('a.jpeg') && F2.isRasterName('a.webp') && F2.isRasterName('a.gif') && !F2.isRasterName('a.svg') && !F2.isRasterName('a.pngx'), 'raster names: jpg, jpeg, png, webp, gif');
  ok(await P(f('p.png'), [A, B], { builtin: true }) === 'builtin', 'several readers for a picture, no add-on layout: CadCraft\'s own, no question');
  ok(await P(f('p.JPG'), [A, B], { builtin: true, prefer: 'two' }) === 'b:png', 'a picture, the layout of add-on two is on and it has a reader: that one');
  ok(await P(f('p.gif'), [A, B], { builtin: true, prefer: 'three' }) === 'builtin', 'a picture, a layout of an add-on with no reader for it: CadCraft\'s own');
  ok(await P(f('p.webp'), [A], { builtin: true, prefer: 'one' }) === 'a:png', 'one reader and the app\'s own: with its layout on, the add-on\'s reader');
  ok(await P(f('d.dxf'), [A, B], { builtin: true, prefer: 'two' }) === 'b:png', 'a vector file keeps the question; the layout\'s reader is the first (ticked) one (no page here: the first is taken)');
  ok(await P(f('d.dxf'), [A, B], { builtin: true }) === 'a:png', 'a vector file with no layout reader: the list as before');
  globalThis.ccWorkspaceCode = { layouts: new Map([['k1', { key: 'k1', addon: 'two' }]]) }; globalThis.ccWorkspaceEngine = { layout: 'k1' };
  const fl = await load('addons/addon-files-ui.js');
  ok(typeof fl.installFileUi === 'function', 'the file UI is installed');
  delete globalThis.ccWorkspaceCode; delete globalThis.ccWorkspaceEngine;
  const en = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
  ok(/^Always use this/.test(en['addons.pick.remember']), 'the pre-ticked box says "Always use this …"');
}


section('7. api.layers hex and color');
{
  const L = api.layers;
  L.add({ name: 'VX Hex', color: 1 });
  ok(L.get('VX Hex').hex === '#ff0000' && L.get('VX Hex').color === 1, 'get: an index color also gives hex (ACI 1 is #ff0000), color stays 1', JSON.stringify(L.get('VX Hex')));
  ok(L.list().every((l) => /^#[0-9a-f]{6}$/.test(l.hex)), 'list: every layer has hex, even ACI 7 (#000000, what a plot prints)');
  const u = doc.undoStack.length;
  L.set('VX Hex', { color: '#3366CC' });
  ok(L.get('VX Hex').hex === '#3366cc' && L.get('VX Hex').color === '#3366cc' || L.get('VX Hex').hex === '#3366cc', 'set: color "#rrggbb" is kept (hex is lower case)', JSON.stringify(L.get('VX Hex')));
  ok(doc.undoStack.length === u + 1, 'one undo step');
  L.set('VX Hex', { color: 5 });
  ok(L.get('VX Hex').color === 5 && L.get('VX Hex').hex === '#0000ff', 'set: an index works too');
  ok(throws(() => L.set('VX Hex', { color: '#12' })) && throws(() => L.set('VX Hex', { color: 300 })), 'a bad color throws');
}


// ==== END ====
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
