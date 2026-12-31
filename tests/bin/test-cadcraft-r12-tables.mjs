#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-r12-tables.mjs — the table descriptors of an R10 / R12 DWG (dwg/read-r12.js readTableDescriptors). The file
 * header describes five tables and a list at the end of the file describes all of them. An entry of that list which cannot be
 * used (address 0, outside the file, no record size) must not replace the header's good descriptor: the drawing then opened
 * with every object on one layer, its dimensions gone. A table that really cannot be read is said. The drawing is written
 * here, byte by byte, from the layout the reader reads.
 *
 *   npm test -- --only test-cadcraft-r12-tables.mjs
 */
const DEV = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const load = (f) => import(new URL(f, DEV).href);
const { readDwg } = await load('dwg/read.js');
const { importDwg } = await load('dwg-import.js');

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' want ' + JSON.stringify(b));

// ---------------------------------------------------------------------------------------------- an R12 drawing, byte by byte
const bytes = () => {
  const a = [];
  const w = {
    a,
    u8: (...v) => { for (const x of v) a.push(x & 255); return w; },
    u16: (...v) => { for (const x of v) w.u8(x, x >> 8); return w; },
    u32: (...v) => { for (const x of v) w.u8(x, x >>> 8, x >>> 16, x >>> 24); return w; },
    f64: (...v) => { const d = new DataView(new ArrayBuffer(8)); for (const x of v) { d.setFloat64(0, x, true); w.u8(...new Uint8Array(d.buffer)); } return w; },
    name: (s, n) => { for (let i = 0; i < n; i++) w.u8(i < s.length ? s.charCodeAt(i) : 0); return w; },
    pad: (n) => { while (a.length < n) a.push(0); return w; },
  };
  return w;
};

const IDS = { BLOCK: 1, LAYER: 2, STYLE: 3, LTYPE: 5, VIEW: 6, UCS: 7, VPORT: 8, APPID: 9, DIMSTYLE: 10, VX: 11 };
const HEADER_TABLES = ['BLOCK', 'LAYER', 'STYLE', 'LTYPE', 'VIEW'];
const SIZE = { BLOCK: 45, LAYER: 41, STYLE: 198, LTYPE: 191, VIEW: 40, UCS: 109, VPORT: 40, APPID: 37, DIMSTYLE: 40, VX: 37 };
/** A table record: a flag byte, the name in 32 bytes, two bytes R12 adds, then the table's own fields. */
const record = (table, name, body = () => {}) => { const w = bytes().u8(0).name(name, 32).u16(0); body(w); return w.pad(SIZE[table]).a; };
const layer = (name, color) => record('LAYER', name, (w) => w.u16(color, 0));
const RECORDS = {
  BLOCK: [record('BLOCK', 'DOOR'), record('BLOCK', '*D')],
  LAYER: [layer('0', 7), layer('WALLS', 1), layer('DIMS', 3)],
  STYLE: [record('STYLE', 'STANDARD', (w) => w.f64(0, 1, 0).u8(0).f64(2.5).name('txt', 64))],
  LTYPE: [record('LTYPE', 'CONTINUOUS', (w) => w.name('Solid line', 48).u8(65, 0).f64(0))],
  VIEW: [record('VIEW', 'FRONT')],
  UCS: [record('UCS', 'SIDE', (w) => w.f64(0, 0, 0, 1, 0, 0, 0, 1, 0))],
  VPORT: [record('VPORT', '*ACTIVE')],
  APPID: [record('APPID', 'ACAD')],
  DIMSTYLE: [record('DIMSTYLE', 'ARCH')],
  VX: [],
};

/** An entity: type, flags, size, layer index, mode, the type's data and (but for a nameless BLOCK) a check word. */
const entity = (type, flags, layerIndex, mode, body = () => {}, crc = 2) => {
  const data = bytes(); body(data);
  const w = bytes().u8(type, flags).u16(8 + data.a.length + crc, layerIndex, mode).u8(...data.a);
  if (crc) w.u16(0);
  return w.a;
};
const line = (l, x1, y1, x2, y2) => entity(1, 0x04, l, 0, (w) => w.f64(x1, y1, x2, y2));
const MAIN = [
  line(1, 0, 0, 100, 0),
  line(1, 100, 0, 100, 50),
  entity(14, 0, 1, 0, (w) => w.u16(0).f64(10, 0)),   // INSERT of the first block
  entity(23, 0, 2, 0x1A, (w) => w.u16(1).f64(100, 20, 0).f64(50, 20).f64(0, 0).u8(1).f64(0, 0, 0).f64(100, 0, 0)),   // an aligned DIMENSION, its picture the second
  // a two-line angular DIMENSION: the app shows it from its picture block, so it is gone when that block has no name
  entity(23, 0, 2, 0x7A, (w) => w.u16(1).f64(0, 40, 0).f64(20, 30).f64(0, 0).u8(2).f64(0, 0, 0).f64(40, 0, 0).f64(0, 0, 0).f64(20, 20)),
].flat();
const BEGIN = entity(12, 0, 0, 0, (w) => w.f64(0, 0), 0), END = entity(13, 0, 0, 0);
const BLOCKS = [BEGIN, line(0, 0, 0, 9, 0), END, BEGIN, line(2, 0, 20, 100, 20), END].flat();

/**
 * The file. `header` and `list` change single descriptors ({ LAYER: { addr: 0 } }) of the file header and of the list at the
 * end; `listCount` overstates how many entries that list has.
 */
function r12File({ header = {}, list = {}, listCount } = {}) {
  const entStart = 0x700, entEnd = entStart + MAIN.length;
  const at = {};
  let p = entEnd;
  for (const [t, recs] of Object.entries(RECORDS)) { at[t] = { size: SIZE[t], count: recs.length, addr: p }; p += SIZE[t] * recs.length; }
  const blkStart = p, blkEnd = blkStart + BLOCKS.length + 0x20;
  const w = bytes().name('AC1009', 6).pad(0x14).u32(entStart, entEnd, blkStart, BLOCKS.length, blkEnd).pad(0x2C);
  for (const t of HEADER_TABLES) { const q = { ...at[t], ...header[t] }; w.u16(q.size, q.count, 0).u32(q.addr); }
  w.pad(entStart).u8(...MAIN);
  for (const recs of Object.values(RECORDS)) w.u8(...recs.flat());
  w.u8(...BLOCKS).pad(blkEnd);
  w.u32(entStart, entEnd, blkStart, blkEnd).pad(w.a.length + 10).u16(listCount ?? Object.keys(IDS).length);
  for (const [t, id] of Object.entries(IDS)) { const q = { ...at[t], ...list[t] }; w.u16(id, q.size, q.count).u32(q.addr); }
  return Uint8Array.from(w.a);
}

// ---------------------------------------------------------------------------------------------- what the drawing must be
const open = (opts) => { const model = readDwg(r12File(opts)); return { model, drawing: importDwg(model, { versionTag: 'AC1009' }) }; };
const names = (list) => list.map((x) => x.name);
const said = (drawing) => drawing.report.notes.join(' | ');

function whole(what, opts) {
  const { model, drawing } = open(opts);
  ok(!model.report.error, what + ': opens', model.report.error);
  same(names(model.tables.layers), ['0', 'WALLS', 'DIMS'], what + ': the layers');
  same(names(model.tables.styles), ['STANDARD'], what + ': the text style');
  same(names(model.tables.linetypes), ['CONTINUOUS'], what + ': the linetype');
  same(drawing.entities.map((e) => e.type + ' ' + e.layer), ['line WALLS', 'line WALLS', 'insert WALLS', 'dim DIMS', 'insert DIMS'], what + ': every object on its layer, both dimensions there');
  same(drawing.entities.find((e) => e.type === 'insert')?.block, 'DOOR', what + ': the reference names its block');
  ok(drawing.blocks.some((b) => b.name === 'DOOR' && b.entities.length === 1), what + ': the block and its line', JSON.stringify(names(drawing.blocks)));
  // the tables only the list at the end describes
  same(names(model.tables.ucs), ['SIDE'], what + ': the named UCS');
  same(names(model.tables.vports), ['*ACTIVE'], what + ': the viewport');
  same(names(model.tables.appids), ['ACAD'], what + ': the application');
  same(names(model.tables.dimstyles), ['ARCH'], what + ': the dimension style');
  same(model.report.r12?.anomalies, {}, what + ': nothing left out');
  same(drawing.report.notes.filter((n) => n.includes('R10 / R12')), [], what + ': nothing to say');
}
const forAll = (patch) => Object.fromEntries(HEADER_TABLES.map((t) => [t, patch]));

whole('a sound file', {});
whole('the list gives address 0', { list: forAll({ addr: 0 }) });
whole('the list gives address 0 and no records', { list: forAll({ addr: 0, count: 0 }) });
whole('the list points past the end of the file', { list: forAll({ addr: 0x7ffffff0 }) });
whole('the list counts more records than the file holds', { list: forAll({ count: 60000 }) });
whole('the list gives no record size', { list: forAll({ size: 0 }) });
whole('the list empties the tables that are never empty', { list: { LAYER: { count: 0 }, STYLE: { count: 0 }, LTYPE: { count: 0 } } });
whole('the header gives address 0, the list is sound', { header: forAll({ addr: 0 }) });
whole('the header is out of date, the list is sound', { header: { LAYER: { count: 1 }, BLOCK: { count: 0 } } });

{   // a table that may be empty is as the list has it
  const { model } = open({ list: { VIEW: { count: 0 } } });
  same(names(model.tables.views), [], 'a view table the list empties stays empty');
  same(names(open({}).model.tables.views), ['FRONT'], 'a view table the list keeps');
}

// ---------------------------------------------------------------------------------------------- what cannot be read is said
for (const t of ['UCS', 'APPID', 'DIMSTYLE', 'VPORT']) {   // only the list describes these: there is nothing to fall back on
  const { drawing } = open({ list: { [t]: { addr: 0 } } });
  ok(said(drawing).includes('table ' + t + ' outside the file'), t + ' at address 0 is said', said(drawing));
  same(drawing.entities.map((e) => e.layer), ['WALLS', 'WALLS', 'WALLS', 'DIMS', 'DIMS'], t + ' at address 0: the rest is read');
}
for (const [what, entry] of [['address 0', { addr: 0 }], ['address 0 and no records', { addr: 0, count: 0 }], ['no record size', { size: 0 }]]) {
  const { model, drawing } = open({ header: { LAYER: { addr: 0 } }, list: { LAYER: entry } });
  ok(!model.report.error && drawing.entities.length === 5, 'both descriptors of LAYER bad (' + what + '): still opens', model.report.error);
  ok(said(drawing).includes('table LAYER outside the file'), 'both descriptors of LAYER bad (' + what + '): said', said(drawing));
}
// STYLE and UCS are read field by field: a record too short for the fields refused the whole file
for (const [t, opts] of [['STYLE', { header: { STYLE: { size: 40 } }, list: { STYLE: { addr: 0 } } }], ['UCS', { list: { UCS: { size: 40 } } }]]) {
  const { model, drawing } = open(opts);
  ok(!model.report.error && drawing.entities.length === 5, 'a ' + t + ' record too short for its fields: still opens', model.report.error);
  ok(said(drawing).includes('table ' + t + ' outside the file'), 'a ' + t + ' record too short for its fields: said', said(drawing));
}
// a table only the list describes has no other descriptor: read by its address, as before, when the record size says too little
same(names(open({ list: { APPID: { size: 0 } } }).model.tables.appids), ['ACAD'], 'an application table with no record size is read');
{
  const { drawing } = open({ listCount: 40 });
  ok(said(drawing).includes('table list cut short'), 'a table list that ends before its count is said', said(drawing));
}
{   // VX is not read, so nothing is lost with it and nothing is said
  const { drawing } = open({ list: { VX: { count: 1, addr: 0 } } });
  same(drawing.report.notes.filter((n) => n.includes('R10 / R12')), [], 'an unread table at address 0 is not news');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
