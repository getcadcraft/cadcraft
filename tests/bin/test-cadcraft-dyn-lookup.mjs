#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-dyn-lookup.mjs: MW.451, choosing a row of a dynamic block's lookup table (dyn-eval.js lookupRows, dyn-values.js).
 *   node bin/test-cadcraft-dyn-lookup.mjs [--build dev] [--verbose]
 * The block is made here, in the bit layouts dyn-eval.js reads (a width with a stretch, a point, a lookup table; a polar one), not saved by
 * another program. So this checks CadCraft against its own reading of the format, not against AutoCAD.
 * Real import, doc.js, DWG save and re-read; no browser. Ends with one line "N passed, M failed".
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
const { Doc } = await load('doc.js');
const { importDwg } = await load('dwg-import.js');
const { saveDwg } = await load('dwg-save.js');
const { readDwg } = await load('dwg/read.js');
const { readDynamic } = await load('dwg/dynblock-read.js');
const { BitWriter } = await load('dwg/bits-write.js');
const { b64 } = await load('dwg/bits-util.js');
const V = await load('dyn-values.js');
const E = await load('dyn-eval.js');
const { dynGrips, dynGripActs } = await load('dyngrips.js');
const { dynSave } = await load('dyn-blocks.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' - ' + extra : '')); } };
const section = (s) => console.log('\n' + s);
const near = (a, b) => Math.abs(a - b) < 1e-9;

/** A raw object's bits as AutoCAD 2018 lays them out: the data, then the string stream, its size and the "there are strings" bit. */
function raw(data, strings = [], h = []) {
  const w = new BitWriter('AC1032'), s = new BitWriter('AC1032');
  data(w);
  for (const x of strings) s.TU(x);
  if (strings.length) { const n = s.bit; w.append(s); w.RS(n); w.B(1); } else w.B(0);
  return { ver: 32, n: w.bit, data: b64(w.bytes()), h: h.map((x) => [5, x]) };
}
const BL = (w, ...v) => v.forEach((x) => w.BL(x));
const BD3 = (w, x, y) => { w.BD(x); w.BD(y); w.BD(0); };
const head = (w) => BL(w, 0, 0, 0, 0);
const bits = (w, n) => { w.B(0); w.B(0); for (let i = 0; i < n; i++) w.BS(0); };

// nodes of the graph: 1 the width, 2 the point, 3 the lookup parameter; 4 the stretch, 5 the lookup action
const linear = raw((w) => { head(w); bits(w, 4); BD3(w, 0, 0); BD3(w, 4, 0); w.BD(2); w.BD(8); w.BD(0); w.BL(0); }, ['Width']);
const point = raw((w) => { head(w); bits(w, 4); BD3(w, 0, 0); }, ['Hinge']);
const lookup = raw((w) => { head(w); bits(w, 4); BD3(w, 2, 1); w.BL(0); w.BS(0); w.BS(0); w.BL(5); }, ['Size', 'Size']);
const stretch = raw((w) => {
  head(w); bits(w, 3); BD3(w, 0, 0);
  BL(w, 2, 0, 0, 0, 2);
  for (const v of [3.5, -0.5, 4.5, 1.5]) w.RD(v);
  BL(w, 0, 0); w.BD(1); w.BD(0);
}, ['Stretch', 'End'], ['B1', 'B2', 'B1', 'B2']);
const ROWS = [   // name, width, hinge x, hinge y
  ['Narrow', '3', '0', '0'], ['Wide', '6', '0', '0'], ['Moves the hinge', '6', '1', '0'], ['Either', '3,4', '0', '0'], ['Too wide', '20', '0', '0'],
];
const table = (props = ['UpdatedDistance', 'UpdatedX', 'UpdatedY'], rows = ROWS) => raw((w) => {
  head(w); bits(w, 3); BD3(w, 0, 0);
  BL(w, 0, 0, rows.length, 4);
  for (const [node, type] of [[1, 40], [2, 40], [2, 40], [3, 1]]) { BL(w, node, type, 0); w.B(0); w.B(0); }
  w.B(0);
}, ['Lookup', ...rows.flatMap(([name, d, x, y]) => [d, x, y, name]),
  'Width', props[0], 'Hinge', props[1], 'Hinge', props[2], 'Custom', 'lookupString']);
const NODES = [['A1', 1], ['A2', 2], ['A3', 3], ['A4', 4], ['A5', 5]];
const EDGES = [[0, 3], [0, 4], [1, 4]];
const graph = (nodes = NODES, edges = EDGES) => raw((w) => {
  BL(w, 0, 0, nodes.length);
  nodes.forEach(([, id], i) => BL(w, i, 0, id, 0, 0, 0, 0));
  w.BL(edges.length);
  for (const [from, to] of edges) BL(w, 0, 0, 0, from, to, 0, 0, 0, 0, 0);
}, [], nodes.map(([h]) => h));
// a flip about the line x = 1 that turns the lines and the lookup parameter
const flip = raw((w) => { head(w); bits(w, 4); BD3(w, 1, 0); BD3(w, 1, 1); }, ['Hand']);
const mirror = raw((w) => { head(w); bits(w, 3); BD3(w, 0, 0); }, ['Flip'], ['B1', 'B2', 'A3']);

const dict = (handle, owner, entries) => ({ type: 'DICTIONARY', handle, owner, reactors: [owner], hardOwner: 1, cloning: 1, entries });
const custom = (type, handle, r) => ({ type, handle, owner: 'D2', reactors: ['D2'], undecoded: true, raw: r });
const xrec = (handle, data) => ({ type: 'XRECORD', handle, owner: 'E4', reactors: ['E4'], cloning: 1, data });
const at = (x, y) => [10, { x, y, z: 0 }];
const vline = (handle, a, b) => ({ type: 'LINE', handle, layer: '0', start: { ...a, z: 0 }, end: { ...b, z: 0 } });

function source({ flipped = false, props, rows } = {}) {
  const db = {
    version: 'AC1032', header: { INSUNITS: 6 }, classes: [],
    tables: { layers: [{ name: '0', color: { index: 7 } }], blockRecords: [{ handle: 'C0', name: 'Door', extDict: 'D1' }] },
    blocks: [
      { name: '*Model_Space', entities: [{ type: 'INSERT', handle: 'F1', layer: '0', block: 'Door', insert: { x: 10, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, rotation: 0, extDict: 'E1' }] },
      { name: '*Paper_Space', entities: [] },
      { name: 'Door', record: 'C0', base: { x: 0, y: 0 }, entities: [vline('B1', { x: 0, y: 0 }, { x: 4, y: 0 }), vline('B2', { x: 4, y: 0 }, { x: 4, y: 1 })] },
    ],
    objects: [
      dict('D1', 'C0', { ACAD_ENHANCEDBLOCK: 'D2' }),
      { ...custom('ACAD_EVALUATION_GRAPH', 'D2', flipped ? graph([...NODES, ['A6', 6], ['A7', 7]], [...EDGES, [5, 6]]) : graph()), owner: 'D1', reactors: ['D1'] },
      ...(flipped ? [custom('BLOCKFLIPPARAMETER', 'A6', flip), custom('BLOCKFLIPACTION', 'A7', mirror)] : []),
      custom('BLOCKLINEARPARAMETER', 'A1', linear), custom('BLOCKPOINTPARAMETER', 'A2', point), custom('BLOCKLOOKUPPARAMETER', 'A3', lookup),
      custom('BLOCKSTRETCHACTION', 'A4', stretch), custom('BLOCKLOOKUPACTION', 'A5', table(props, rows)),
      dict('E1', 'F1', { AcDbBlockRepresentation: 'E2' }),
      dict('E2', 'E1', { AcDbRepData: 'E8', AppDataCache: 'E3' }),
      // the reference names its definition here (the bits dyn-blocks.js writes)
      { type: 'ACDB_BLOCKREPRESENTATION_DATA', handle: 'E8', owner: 'E2', reactors: ['E2'], undecoded: true, raw: { ver: 32, n: 11, data: 'QEA=', h: [[5, 'C0']] } },
      dict('E3', 'E2', { ACAD_ENHANCEDBLOCKDATA: 'E4' }),
      dict('E4', 'E3', { 1: 'E5', 2: 'E6', 3: 'E7' }),
      xrec('E5', [at(0, 0), at(4, 0)]), xrec('E6', [at(0, 0)]), xrec('E7', [at(2, 1), [1, 'Custom']]),
    ],
    report: {},
  };
  // the custom types are classes of the file, as in any drawing that holds them
  for (const o of db.objects) if (o.raw) {
    let c = db.classes.find((k) => k.dxfName === o.type);
    if (!c) db.classes.push((c = { num: 500 + db.classes.length, proxyFlags: 1025, appName: 'ObjectDBX Classes', cppName: 'AcDb' + o.type, dxfName: o.type, wasZombie: false }));
    o.typeNum = c.num; o.className = c.cppName;
  }
  readDynamic(db);
  return db;
}
function open(db = source()) {
  const doc = new Doc();
  doc.load(importDwg(db, { versionTag: 'AC1032' }));
  return doc;
}
const ref = (doc) => [...doc.entities.values()].find((e) => e.type === 'insert');
const size = (doc) => V.dynRefParams(doc, ref(doc)).find((p) => p.var === 'L3');
const width = (doc) => V.dynRefParams(doc, ref(doc)).find((p) => p.var === 'D1').value;
const xs = (doc) => doc.blocks.get(ref(doc).block).entities.map((e) => [e.x1, e.x2]);
const stored = (doc) => ref(doc).dyn.values.find((v) => v.kind === 'lookup')?.string;

section('The list and why a row is refused');
{
  const doc = open(), l = size(doc);
  ok(l?.role === 'LK' && l.label === 'Size' && l.text === 'Custom', 'the lookup is a list showing its own label while no row matches', JSON.stringify(l?.text));
  ok(l.rows.map((r) => r.name).join('|') === ROWS.map((r) => r[0]).join('|'), 'the rows by their names');
  ok(l.rows.map((r) => r.why || '-').join(' ') === '- - point value limits', 'point, list of values and out of limits are refused', l.rows.map((r) => r.why).join(' '));
}

section('Choosing a row');
{
  const doc = open(), steps = doc.undoStack.length;
  const r = V.setDynLookup(doc, ref(doc).id, 3, 'Wide');
  ok(r.ok && near(width(doc), 6), 'the width takes the row\'s value', JSON.stringify(r));
  ok(JSON.stringify(xs(doc)) === '[[0,6],[6,6]]', 'and the stretch moves the objects', JSON.stringify(xs(doc)));
  ok(size(doc).text === 'Wide' && stored(doc) === 'Wide', 'the lookup shows the row and holds its name');
  ok(doc.undoStack.length === steps + 1, 'one undo step');
  doc.undo();
  ok(near(width(doc), 4) && size(doc).text === 'Custom' && stored(doc) === 'Custom' && JSON.stringify(xs(doc)) === '[[0,4],[4,4]]', 'undo puts it all back');
  doc.redo();
  const n = doc.undoStack.length;
  ok(V.setDynLookup(doc, ref(doc).id, 3, 'Wide').same === true && doc.undoStack.length === n, 'choosing the row it already shows does nothing');
}

section('A refused row changes nothing');
for (const [name, error] of [['Moves the hinge', 'lookup-point'], ['Either', 'lookup-value'], ['Too wide', 'lookup-limits'], ['No such row', 'no-value']]) {
  const doc = open(), before = JSON.stringify(ref(doc)), steps = doc.undoStack.length;
  const r = V.setDynLookup(doc, ref(doc).id, 3, name);
  ok(r.error === error && JSON.stringify(ref(doc)) === before && doc.undoStack.length === steps, name + ': ' + error, JSON.stringify(r));
  if (error !== 'no-value') ok(I18n.t('props.dyn.err.' + error) !== 'props.dyn.err.' + error, error + ' is said in words');
}

section('The lookup follows a later change of size');
{
  const doc = open(), id = ref(doc).id;
  V.setDynValues(doc, id, { D1: 3 });
  ok(size(doc).text === 'Narrow' && stored(doc) === 'Narrow', 'a typed width that is a row shows its name');
  doc.change('grip', () => doc.update(id, V.dynGripTo(doc, ref(doc), 'dyn:1:p2', { x: 15, y: 0 })));
  ok(near(width(doc), 5) && size(doc).text === 'Custom' && stored(doc) === 'Custom', 'dragged to no row: its own label');
}

section('The grip');
{
  const doc = open(), g = dynGrips(doc, ref(doc)).find((x) => x.key === 'dyn:3:lookup');
  ok(g && g.shape === 'vis' && near(g.x, 12) && near(g.y, 1) && !g.drag && dynGripActs(g.key), 'a click grip at the lookup parameter', JSON.stringify(g));
}

section('A reference with no record of its lookup gets one');
{
  const db = source();
  delete db.objects.find((o) => o.handle === 'E4').entries[3];
  const e = db.blocks[0].entities[0];
  e.dyn.values = e.dyn.values.filter((v) => v.node !== 3);
  const doc = open(db);
  ok(size(doc)?.text === 'Custom' && dynGrips(doc, ref(doc)).some((g) => g.key === 'dyn:3:lookup'), 'the list and the grip are there without the record');
  V.setDynLookup(doc, ref(doc).id, 3, 'Wide');
  ok(stored(doc) === 'Wide', 'choosing writes the record');
  ok(JSON.stringify(E.newValueGroups(ref(doc).dyn.values.find((v) => v.kind === 'lookup'))) === JSON.stringify([at(2, 1), [1, 'Wide']]), 'in the layout the file\'s own records have');
}

// a polar parameter (a distance and an angle) with the polar stretch that follows its base, and a table of its distances
const polar = raw((w) => {
  head(w); bits(w, 4); BD3(w, 0, 0); BD3(w, 4, 0); BL(w, 0, 0, 0, 0); BL(w, 0, 0, 0, 0, 0); w.BD(0); w.BL(0);
  w.BD(2); w.BD(8); w.BD(0); w.BL(0); w.BL(0); w.BD(0); w.BD(0); w.BD(0); w.BL(0);
}, ['Arm']);
const polarStretch = raw((w) => {
  head(w); bits(w, 3); BD3(w, 0, 0);
  BL(w, 2, 0, 0, 0, 0, 0, 0, 0, 2);
  for (const v of [-0.5, -0.5, 0.5, 1.5]) w.RD(v);
  BL(w, 0, 0, 0, 0, 0); w.BD(1); w.BD(0); w.BD(0);
}, ['Stretch', 'Base'], ['B1', 'B2', 'B1', 'B2']);
const polarTable = raw((w) => {
  head(w); bits(w, 3); BD3(w, 0, 0);
  BL(w, 0, 0, 2, 2);
  for (const [node, type] of [[1, 40], [3, 1]]) { BL(w, node, type, 0); w.B(0); w.B(0); }
  w.B(0);
}, ['Lookup', '3', 'Short', '6', 'Long', 'Arm', 'UpdatedDistance', 'Custom', 'lookupString']);
function polarSource({ record = true } = {}) {
  const db = source();
  const put = (handle, r) => { db.objects.find((o) => o.handle === handle).raw = r; };
  put('D2', graph([['A1', 1], ['A3', 3], ['A4', 4], ['A5', 5]], [[0, 2]]));
  put('A5', polarTable);
  // the width becomes a polar parameter and its stretch a polar stretch, each a class of the file
  for (const [handle, type, r, num] of [['A1', 'BLOCKPOLARPARAMETER', polar, 600], ['A4', 'BLOCKPOLARSTRETCHACTION', polarStretch, 601]]) {
    Object.assign(db.objects.find((o) => o.handle === handle), { raw: r, type, className: 'AcDb' + type, typeNum: num });
    db.classes.push({ num, proxyFlags: 1025, appName: 'ObjectDBX Classes', cppName: 'AcDb' + type, dxfName: type, wasZombie: false });
  }
  db.objects = db.objects.filter((o) => !['A2', 'E6'].includes(o.handle));
  const records = db.objects.find((o) => o.handle === 'E4').entries;
  delete records[2];
  if (record) db.objects.find((o) => o.handle === 'E5').data = [at(0, 0), at(4, 0), at(0, 0), at(1, 0)];
  else delete records[1];
  const e = db.blocks[0].entities[0];
  delete e.dyn;
  readDynamic(db);
  return db;
}
const arm = (doc) => V.dynRefParams(doc, ref(doc)).find((p) => p.var === 'PD1')?.value;

section('A row that sets a polar distance');
{
  const doc = open(polarSource()), id = ref(doc).id;
  ok(near(arm(doc), 4) && size(doc)?.rows.map((r) => r.why || '-').join(' ') === '- -', 'both rows can be chosen', JSON.stringify(size(doc)?.rows));
  const r = V.setDynLookup(doc, id, 3, 'Long');
  ok(r.ok && near(arm(doc), 6) && size(doc).text === 'Long', 'the polar distance takes the row\'s value', JSON.stringify(r));
  ok(JSON.stringify(xs(doc)) === '[[-2,4],[4,4]]', 'the base moves and the end stays, as with a typed distance', JSON.stringify(xs(doc)));
  const re = open(readDwg(saveDwg(doc, { version: 'AC1032' }).bytes));
  ok(ref(re) && near(arm(re), 6) && size(re)?.text === 'Long', 'and it is the same after a save as DWG', JSON.stringify([arm(re), size(re)?.text]));
}
{
  const doc = open(polarSource({ record: false })), before = JSON.stringify(ref(doc));
  ok(V.setDynLookup(doc, ref(doc).id, 3, 'Long').error === 'lookup-unsupported' && JSON.stringify(ref(doc)) === before, 'with no record of the polar parameter the row is refused: it could not be written');
}

section('A table with a column CadCraft does not read keeps the name the file holds');
/** A reference saved as "Wide" whose table has the columns `props`. */
const savedWide = (props) => {
  const db = source({ props });
  db.blocks[0].entities[0].dyn.values.find((v) => v.node === 3).string = 'Wide';
  return open(db);
};
{
  const doc = savedWide(['UpdatedAngle', 'UpdatedX', 'UpdatedY']), l = size(doc);
  ok(l.text === 'Wide' && !l.rows.some((r) => r.current), 'the name is shown as saved and no row is ticked: it can\'t tell', JSON.stringify(l.text));
  ok(['Wide', 'Narrow'].every((n) => V.setDynLookup(doc, ref(doc).id, 3, n).error === 'lookup-unsupported'), 'every row is refused');
}
{   // here the width is read and another column is not: the saved name shows only while the width still fits its row
  const doc = savedWide(['UpdatedDistance', 'UpdatedAngle', 'UpdatedY']);
  ok(size(doc).text === 'Custom', 'a block 4 wide is not shown as the row that is 6 wide', size(doc).text);
  V.setDynValues(doc, ref(doc).id, { D1: 6 });
  ok(size(doc).text === 'Wide' && !size(doc).rows.some((r) => r.current), 'at 6 wide the saved name fits again', size(doc).text);
  V.setDynValues(doc, ref(doc).id, { D1: 5 });
  ok(size(doc).text === 'Custom', 'and goes when the width changes again', size(doc).text);
}

section('Two rows too close to tell apart give no list');
{
  const doc = open(source({ rows: [['One', '6', '0', '0'], ['Other', '6.000001', '0', '0']] }));
  ok(!V.dynLookups(doc, ref(doc)).length, 'their sizes would not say which row it is');
}

section('A flipped reference');
for (const record of [true, false]) {
  const db = source({ flipped: true });
  if (!record) { delete db.objects.find((o) => o.handle === 'E4').entries[3]; const e = db.blocks[0].entities[0]; e.dyn.values = e.dyn.values.filter((v) => v.node !== 3); }
  const doc = open(db), id = ref(doc).id, of = record ? ' (with its record)' : ' (without a record)';
  const gripX = () => dynGrips(doc, ref(doc)).find((g) => g.key === 'dyn:3:lookup').x;
  const pointX = () => ref(doc).dyn.values.find((v) => v.kind === 'lookup')?.point.x;
  ok(near(gripX(), 12), 'unflipped: the grip is at the parameter' + of);
  V.setDynValues(doc, id, { F6: 1 });
  ok(near(gripX(), 10), 'flipped: the grip is mirrored with the block' + of, String(gripX()));
  V.setDynLookup(doc, id, 3, 'Wide');
  ok(near(pointX(), 0) && near(gripX(), 10), 'a row chosen while flipped holds the mirrored point' + of, String(pointX()));
  V.setDynValues(doc, id, { F6: 0 });
  ok(near(pointX(), 2) && near(gripX(), 12), 'flipped back: the point comes back' + of, String(pointX()));
}

section('Saved as DWG');
{
  const doc = open();
  V.setDynLookup(doc, ref(doc).id, 3, 'Wide');
  const save = dynSave(doc);
  save.ref(ref(doc));
  const rec = save.objects.find((o) => o.handle === 'E7');
  ok(rec && JSON.stringify(rec.data) === JSON.stringify([at(2, 1), [1, 'Wide']]), 'the reference\'s lookup record holds the row\'s name', JSON.stringify(rec?.data));
  const back = readDwg(saveDwg(doc, { version: 'AC1032' }).bytes);
  const re = open(back);
  ok(ref(re) && size(re)?.text === 'Wide' && near(width(re), 6) && stored(re) === 'Wide', 'written and read again: the same row, its name and the width', JSON.stringify([size(re)?.text, ref(re)?.dyn?.values?.length]));
}
{
  const db = source(), e = db.blocks[0].entities[0];
  delete e.extDict; delete e.dyn;   // placed from the definition: no records of its own yet
  readDynamic(db);
  const doc = open(db);
  V.setDynLookup(doc, ref(doc).id, 3, 'Wide');
  const re = open(readDwg(saveDwg(doc, { version: 'AC1032' }).bytes));
  ok(size(re)?.text === 'Wide' && stored(re) === 'Wide' && near(width(re), 6), 'a reference placed from the definition keeps its row through a save', JSON.stringify([size(re)?.text, stored(re)]));
}

section('Tables CadCraft does not set from (model only)');
{
  const par = (node, kind, extra) => [node, { node, kind, name: 'P' + node, ...extra }];
  const params = new Map([par(1, 'linear', { min: 0, max: 0, inc: 0, list: [] }), par(2, 'rotation', {}), par(3, 'lookup', {})]);
  const col = (node, prop, text = false) => ({ node, prop, text, label: text ? 'Custom' : 'c' });
  const model = (cols, cells, acts = []) => ({ params, acts: [...acts, { node: 9, kind: 'lookup', params: [], table: { rows: cells.length / cols.length, cols, cells } }] });
  const vals = new Map([['D1', 4], ['A2', 0]]), spec = { acts: [] };
  const dist = col(1, 'UpdatedDistance'), name = col(3, 'lookupString', true);
  const angle = E.lookupRows(model([dist, col(2, 'UpdatedAngle'), name], ['6', '90', 'Turned']), spec, vals);
  ok(angle[0]?.rows[0].why === 'unsupported' && !Object.keys(angle[0].rows[0].changes).length, 'a row that sets an angle is refused, its distance too');
  const state = model([dist, col(4, 'State', true), name], ['6', 'Open', 'Six']);   // a text column of a node that is no lookup parameter
  const stated = E.lookupRows(state, spec, vals);
  ok(stated[0]?.rows[0].why === 'unsupported' && !Object.keys(stated[0].rows[0].changes).length && stated[0].current === null && !E.lookupValues(state, vals).size,
    'a row that also sets a state is refused, not half applied, and no row is said to be the current one');
  ok(!E.lookupRows(model([dist, name], ['6', 'Same', '7', 'Same']), spec, vals).length, 'two rows of one name: no list');
  ok(!E.lookupRows(model([dist, name], ['6', 'One', '6.0', 'Other']), spec, vals).length, 'two rows of the same size: no list');
  ok(!E.lookupRows(model([dist, name], ['6', '', '7', 'Seven']), spec, vals).length, 'a row with no name: no list');
  const unread = E.lookupRows(model([dist, name], ['6', 'Six'], [{ node: 4, kind: 'other', params: [1] }]), spec, vals);
  ok(unread[0]?.rows[0].why === 'unread', 'a distance that drives an action CadCraft does not run: refused');
  ok(['', '1..2', '[1,5]', '0x10', '0', '-3'].every((c) => E.lookupRows(model([dist, name], [c, 'R']), spec, vals)[0].rows[0].why), 'an empty cell, a range and no size are refused');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
