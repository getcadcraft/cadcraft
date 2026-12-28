#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-color-books.mjs — color books (FX.860): the files a book is read from, the name an object keeps with its
 * color, and that name in DXF (group 430) and DWG.
 *   node bin/test-cadcraft-color-books.mjs [--build dev] [--verbose]
 * Node only; every file is made here. Ends with one line "N passed, M failed".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const VERBOSE = args.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const B = await load('book-color.js');
const Books = await load('color-books.js');
const { Doc } = await load('doc.js');
const { readDxf, writeDxf } = await load('dxf.js');
const { readDxfModel } = await load('dxf-model.js');
const { writeDxf2000 } = await load('dxf2000.js');
const { saveDwg } = await load('dwg-save.js');
const { importDwg } = await load('dwg-import.js');
const { readDwg } = await load('dwg/read.js');

let passed = 0, failed = 0;
function ok(cond, what, got) {
  if (cond) { passed++; if (VERBOSE) console.log('  ok  ' + what); return; }
  failed++;
  console.log('FAIL  ' + what + (got === undefined ? '' : ' — got ' + JSON.stringify(got)));
}
const same = (got, want, what) => ok(JSON.stringify(got) === JSON.stringify(want), what, got);
const test = (name, fn) => { try { fn(); } catch (err) { failed++; console.log('FAIL  ' + name + ' — ' + (err?.stack || err)); } };

// ---------------------------------------------------------------------------------------------- the name with a color
const RAL = { book: 'RAL CLASSIC', name: 'RAL 1003', color: '#f7ba0b' };   // the pair Autodesk's AutoLISP reference shows: 16235019

test('the name a color keeps', () => {
  same(B.makeBookColor('RAL CLASSIC', 'RAL 1003', '#F7BA0B'), RAL, 'makeBookColor: book, name and a lower-case color');
  same(B.makeBookColor('A$B', 'x', '#000000').book, 'A B', 'no $ in a book name');
  same([B.makeBookColor('A', '', '#000000'), B.makeBookColor('A', 'x', 3)], [null, null], 'no name, or an index color: no book color');
  same(B.bookOf({ color: '#F7BA0B', bookColor: RAL }), RAL, 'the name holds while the color does');
  same([B.bookOf({ color: '#000000', bookColor: RAL }), B.bookOf({ color: 3, bookColor: RAL }), B.bookOf(null)], [null, null, null], 'another color: no name');
  same(B.colorFields({ color: '#f7ba0b', bookColor: RAL, layer: 'x' }), { color: '#f7ba0b', bookColor: RAL }, 'a new object takes color and name');
  same([B.colorFields({ color: 5, bookColor: RAL }), B.colorFields(undefined)], [{ color: 5 }, { color: null }], 'and no stale name');
  same(B.bookText(RAL), 'RAL CLASSIC$RAL 1003', 'one string: book$name');
  same(B.fromBookText('RAL CLASSIC$RAL 1003', '#f7ba0b'), RAL, 'and back');
  same(B.fromBookText('Plum', '#800080'), { book: '', name: 'Plum', color: '#800080' }, 'a name without a book');
  same(B.fromBookText('Book$a$b', '#000000'), { book: 'Book', name: 'a$b', color: '#000000' }, 'the first $ ends the book name');
});

test('a drawing keeps the name only with its color', () => {
  const d = new Doc();
  d.change('add', () => d.add({ type: 'line', layer: '0', color: RAL.color, bookColor: { ...RAL }, x1: 0, y1: 0, x2: 10, y2: 0 }));
  const [e] = [...d.everyEntity()];
  same(e.bookColor, RAL, 'an added object keeps it');
  d.change('recolor', () => d.update(e.id, { ...e, color: 3 }));
  same([...d.everyEntity()][0].bookColor, undefined, 'another color drops it');
});

// ---------------------------------------------------------------------------------------------- the files a book is read from
const bytesOf = (s) => new TextEncoder().encode(s);
const u16 = (v) => [(v >> 8) & 255, v & 255];
const u32 = (v) => [...u16(v >>> 16), ...u16(v & 0xffff)];
const f32 = (v) => { const b = new DataView(new ArrayBuffer(4)); b.setFloat32(0, v); return [0, 1, 2, 3].map((i) => b.getUint8(i)); };
const chars = (s) => [...s].map((c) => c.charCodeAt(0));
const utf16z = (s) => [...[...s].flatMap((c) => u16(c.charCodeAt(0))), 0, 0];
const block = (type, body) => [...u16(type), ...u32(body.length), ...body];
const aseColor = (name, model, values) => block(1, [...u16(name.length + 1), ...utf16z(name), ...chars(model), ...values.flatMap(f32), ...u16(2)]);
const ase = (...blocks) => new Uint8Array([...chars('ASEF'), ...u16(1), ...u16(0), ...u32(blocks.length), ...blocks.flat()]);
const throwsBookError = (fn, what) => { try { fn(); ok(false, what, 'no error'); } catch (err) { ok(err instanceof Books.ColorBookError, what, String(err)); } };

test('.ase', () => {
  const file = ase(block(0xc001, [...u16(3), ...utf16z('My')]), aseColor('Red', 'RGB ', [1, 0, 0]), aseColor('', 'Gray', [0.5]),
    aseColor('Ink', 'CMYK', [0, 1, 1, 0]), aseColor('Lab one', 'LAB ', [0.5, 0, 0]), block(0xc002, []));
  const got = Books.readColorBook(file, 'swatches.ase');
  same(got.colors, [{ name: 'Red', color: '#ff0000' }, { name: '2', color: '#808080' }, { name: 'Ink', color: '#ff0000' }], 'RGB, Gray and CMYK entries; a nameless one by its number');
  same([got.name, got.skipped, got.approx], ['swatches', 1, 1], 'the Lab entry is left out and counted');
  throwsBookError(() => Books.readColorBook(file.subarray(0, file.length - 20), 'cut.ase'), 'a cut file says so');
  throwsBookError(() => Books.readColorBook(ase(block(1, u16(500))), 'bad.ase'), 'a name longer than its block says so');
});

test('.aco', () => {
  const rec = (name) => [...u16(0), ...u16(65535), ...u16(0), ...u16(0), ...u16(0), ...(name === null ? [] : [...u32(name.length + 1), ...utf16z(name)])];
  const got = Books.readColorBook(new Uint8Array([...u16(1), ...u16(1), ...rec(null), ...u16(2), ...u16(1), ...rec('Signal')]), 'a.aco');
  same(got.colors, [{ name: 'Signal', color: '#ff0000' }], 'version 2 gives the names');
});

test('.gpl, .pal and .acb', () => {
  same(Books.readColorBook(bytesOf('GIMP Palette\nName: Mine\n#c\n255 0 0\tRed\n'), 'x.gpl'),
    { name: 'Mine', colors: [{ name: 'Red', color: '#ff0000' }], skipped: 0, approx: 0 }, '.gpl');
  const jasc = Books.readColorBook(bytesOf('JASC-PAL\r\n0100\r\n3\r\n255 0 0\r\n0 0 999\r\n'), 'j.pal');
  same([jasc.colors, jasc.skipped], [[{ name: '1', color: '#ff0000' }], 2], 'JASC-PAL: a bad line and a missing one are counted');
  throwsBookError(() => Books.readColorBook(bytesOf('JASC-PAL\r\n0100\r\nmany\r\n'), 'j.pal'), 'JASC-PAL without a count');
  const data = [0, 3, 1, 0, 255, 0, 0, 0];
  const riff = new Uint8Array([...chars('RIFF'), 20, 0, 0, 0, ...chars('PAL data'), data.length, 0, 0, 0, ...data]);
  same(Books.readColorBook(riff, 'r.pal').colors, [{ name: '1', color: '#ff0000' }], 'RIFF PAL');
  const acb = '<?xml version="1.0"?><colorBook><bookName>T$one</bookName><colorPage><colorEntry><colorName>A</colorName><RGB8><red>1</red><green>2</green><blue>3</blue></RGB8></colorEntry></colorPage></colorBook>';
  const got = Books.readColorBook(bytesOf(acb), 't.acb');
  same([got.name, got.colors], ['T one', [{ name: 'A', color: '#010203' }]], '.acb, with no $ left in the book name');
  throwsBookError(() => Books.readColorBook(bytesOf('not a book'), 'n.txt'), 'another file says so');
});

test('the books kept in this browser', () => {
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, String(v)); } } });
  const stored = () => JSON.parse([...store.values()][0] || '[]').map((b) => b.name);
  const big = (name) => ({ name, colors: Array.from({ length: 3500 }, (_, i) => ({ name: 'x'.repeat(250) + i, color: '#000000' })) });
  Books.resetBooksForTest();
  same(Books.addBook(big('First')).kept, true, 'a book that fits is kept');
  same(Books.addBook(big('Second')).kept, false, 'one that does not fit beside it is said not to be');
  same(stored(), ['First'], 'and the kept one stays');
  same(Books.addBook({ name: 'Small', colors: [{ name: 'a', color: '#010203' }] }).kept, true, 'a small one still fits');
  same(stored(), ['Small', 'First'], 'stored newest first, the first one still there');
  same(Books.loadBooks().map((b) => b.name).sort(), ['First', 'Second', 'Small'], 'the page has all three');
});

// ---------------------------------------------------------------------------------------------- DXF and DWG
const PLUM = { book: '', name: 'Plum', color: '#800080' };
const ACCENT = { book: 'Büro', name: 'Grün 7', color: '#10a040' };
const line = (y, b) => ({ type: 'line', layer: 'Walls', color: b ? b.color : 3, ...(b ? { bookColor: { ...b } } : {}), x1: 0, y1: y, x2: 10, y2: y });
function drawing() {
  const d = new Doc();
  d.change('setup', () => {
    d.setLayer('Walls', { color: RAL.color, bookColor: { ...RAL } });
    d.add(line(0, RAL)); d.add(line(1, PLUM)); d.add(line(2, ACCENT)); d.add(line(3, RAL)); d.add(line(4, null));
  });
  return d;
}
const loaded = (r) => { const d = new Doc(); d.load(r); return d; };
const byY = (d) => [...d.everyEntity()].filter((e) => e.type === 'line').sort((a, b) => a.y1 - b.y1).map((e) => e.bookColor || null);
const WANT = [RAL, PLUM, ACCENT, RAL, null];
const count430 = (text) => (text.match(/\r\n430\r\n/g) || []).length;

test('DXF group 430', () => {
  const d = drawing();
  for (const version of ['2000', '2018']) {
    const { text } = writeDxf2000(d, { version });
    ok(/\r\n420\r\n16235019\r\n430\r\nRAL CLASSIC\$RAL 1003\r\n/.test(text), version + ': 420 then 430 "book$name"');
    same(count430(text), 4, version + ': one 430 for each named object and none on the layer');
    same(byY(loaded(readDxf(text))), WANT, version + ': read back');
  }
  const model = readDxfModel(writeDxf2000(d).text);
  const c = model.blocks.flatMap((b) => b.entities).filter((e) => e.type === 'LINE').map((e) => [e.color.book, e.color.name]);
  same(c[0], ['RAL CLASSIC', 'RAL 1003'], 'the DXF model reader keeps the names too');
  ok(c.some(([book, name]) => book === undefined && name === 'Plum'), 'a name without a book', c);
  ok(!/\r\n430\r\n/.test(writeDxf(d).text), 'R12 has no true color and no 430');
});

test('DWG 2004 and later: a layer keeps the names', () => {
  for (const version of ['2004', '2007', '2018']) {
    const model = readDwg(saveDwg(drawing(), { version }).bytes);
    const layer = model.tables.layers.find((l) => l.name === 'Walls');
    same([layer.color.book, layer.color.name, layer.color.rgb], ['RAL CLASSIC', 'RAL 1003', 0xf7ba0b], version + ': the layer color in the file');
    same(loaded(importDwg(model)).layers.get('Walls').bookColor, RAL, version + ': the layer opened');
  }
});

test('DWG 2004 and later: an object keeps the names', () => {
  for (const version of ['2004', '2007', '2010', '2013', '2018']) {
    const first = saveDwg(drawing(), { version }).bytes;
    const d = loaded(importDwg(readDwg(first)));
    same(byY(d), WANT, version + ': saved and opened');
    same(byY(loaded(importDwg(readDwg(saveDwg(d, { version }).bytes)))), WANT, version + ': saved and opened again');
  }
});

test('DWG: a leader with a feature control frame keeps the name on both', () => {
  const d = new Doc();
  d.change('setup', () => d.add({ type: 'mleader', layer: '0', color: RAL.color, bookColor: { ...RAL }, pts: [{ x: 0, y: 0 }, { x: 10, y: 10 }], dir: 1, s: '', h: 2.5, st: { asz: 2.5, dogleg: 2.5, gap: 0.6 }, tol: { s: '{Fn}0.05', st: {} } }));
  const { bytes } = saveDwg(d, { version: '2004' });
  const model = readDwg(bytes);
  const frame = model.blocks.flatMap((b) => b.entities).find((e) => e.type === 'TOLERANCE');
  same([frame?.color?.book, frame?.color?.name], ['RAL CLASSIC', 'RAL 1003'], 'the frame object in the file');
  same([...loaded(importDwg(model)).everyEntity()].map((e) => e.bookColor || null), [RAL], 'one leader again, with the name');
});

test('DWG 2000 holds no names, and says so', () => {
  const { bytes, report } = saveDwg(drawing(), { version: '2000' });
  ok(report.notes.includes(I18n.t('dwg.save.book2000')), 'the save report', report.notes);
  same(byY(loaded(importDwg(readDwg(bytes)))), [null, null, null, null, null], 'no names in the file');
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
