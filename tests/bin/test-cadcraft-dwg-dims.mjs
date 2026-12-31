#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** #94: a dimension that opens as a block of its picture is saved as the dimension it was, a dimension that was not edited keeps how its text
 *  hangs, and a leader keeps its hook line and the link to its note, whatever else in the drawing was edited (dwg-keep.js, dwg-assoc.js). */
import { Doc } from '../public_html/assets/apps/cadcraft/dev/doc.js';
import { readDwg } from '../public_html/assets/apps/cadcraft/dev/dwg/read.js';
import { writeDwg } from '../public_html/assets/apps/cadcraft/dev/dwg/write.js';
import { importDwg } from '../public_html/assets/apps/cadcraft/dev/dwg-import.js';
import { saveDwg } from '../public_html/assets/apps/cadcraft/dev/dwg-save.js';
import { mTranslate, mRotate, txEntity } from '../public_html/assets/apps/cadcraft/dev/geom.js';
import { writeDxf2000 } from '../public_html/assets/apps/cadcraft/dev/dxf2000.js';
import { planCopy, applyCopy } from '../public_html/assets/apps/cadcraft/dev/blockcopy.js';
import { renameStyle, deleteStyle } from '../public_html/assets/apps/cadcraft/dev/dimstyles.js';
import { purge } from '../public_html/assets/apps/cadcraft/dev/purge-list.js';

let pass = 0, fail = 0;
const ok = (c, m, d = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (d ? ' - ' + d : '')); } };
const p = (x, y, z = 0) => ({ x, y, z });
const line = (a, b) => ({ type: 'LINE', layer: '0', start: a, end: b });
const VERSIONS = { 2018: 'AC1032', 2013: 'AC1027', 2010: 'AC1024', 2007: 'AC1021', 2004: 'AC1018', 2000: 'AC1015' };
const DSTYLE = (...pairs) => [[1000, 'DSTYLE'], [1002, '{'], ...pairs, [1002, '}']];

// Every kind of dimension. The first four open as a block of their picture: CadCraft has no two-line angular dimension, and a stored
// measurement that does not fit the points cannot be drawn from them.
const DIMS = [
  { dimType: 2, defPoint: p(10, 10), arcPoint: p(8, 6), xline1: p(0, 0), xline2: p(10, 0), center: p(0, 0), textMid: p(9, 4), measurement: 0.785398, attach: 5, flags: 34 },
  { dimType: 1, defPoint: p(20, 4), textMid: p(10, 5), xline1: p(0, 0), xline2: p(20, 0), measurement: 19, text: 'about <>', attach: 8, flags: 33, xdata: { ACAD: DSTYLE([1070, 41], [1040, 0.5], [1070, 343], [1005, 'R1']) } },
  { dimType: 0, defPoint: p(20, 24), textMid: p(10, 25), xline1: p(0, 20), xline2: p(20, 20), measurement: 12, angle: 0, attach: 2, lineSpacing: 1.5, flags: 160, textRotation: 0.25 },
  { dimType: 4, defPoint: p(40, 0), center: p(45, 0), textMid: p(43, 1), measurement: 7, leaderLen: 2, attach: 4, flags: 36 },
  { dimType: 1, defPoint: p(20, 9), textMid: p(10, 10), xline1: p(0, 0), xline2: p(20, 0), measurement: 20, text: '{\\H0.7x;<>}', attach: 8, flags: 33 },
  { dimType: 0, defPoint: p(20, 34, 3), textMid: p(10, 35, 3), xline1: p(0, 30, 3), xline2: p(20, 30, 3), measurement: 20, angle: 0, attach: 2, flags: 32, lineSpacing: 1.2 },
  { dimType: 3, defPoint: p(50, 0), center: p(60, 0), textMid: p(55, 1), measurement: 10, attach: 6, flags: 35 },
  { dimType: 5, defPoint: p(75, 5), xline1: p(80, 0), xline2: p(70, 10), center: p(70, 0), textMid: p(76, 6), measurement: 1.5707963, attach: 8, flags: 37 },
  { dimType: 6, defPoint: p(0, 0), xline1: p(90, 5), xline2: p(95, 8), textMid: p(96, 8), measurement: 90, attach: 4, flags: 102, ordinateX: true },
];
const SHOWN = 4;   // how many of them open as a block
const text = (handle, x, y, value, more = {}) => ({ type: 'MTEXT', handle, layer: '0', insert: p(x, y), height: 1, value, attach: 1, xAxis: p(1, 0), ...more });
const leader = (handle, y, annotType, annotation) => ({ type: 'LEADER', handle, layer: 'Guides', vertices: [p(2, y), p(4, y - 4), p(8, y - 4)], annotType, annotation, pathType: 0, hookLineOnX: true,
  boxHeight: 1.25, boxWidth: 6, blockOffset: p(0.5, 0.25), endPointProj: p(0.1, 0.2), xDirection: p(1, 0), style: 'Standard' });

function source(code) {
  const dims = DIMS.map((d, i) => ({ type: 'DIMENSION', layer: 'Guides', style: 'Standard', block: '*D' + (i + 1), ...d }));
  return writeDwg({ version: code, header: { INSUNITS: 4, MEASUREMENT: 1 },
    tables: { layers: [{ name: '0', color: { index: 7 } }, { name: 'Guides', color: { index: 3 } }] },
    blocks: [
      { name: '*Model_Space', entities: [line(p(0, 0), p(20, 0)), ...dims,
        leader('L1', 0, 0, 'N1'), text('N1', 8.5, -3, 'one line'),   // no width: CadCraft writes such a text as TEXT, which is no note for a leader
        leader('L2', -10, 1, 'N2'), { type: 'TOLERANCE', handle: 'N2', layer: '0', insert: p(8, -14), xDirection: p(1, 0), text: '{\\Fgdt;j}%%v0.1%%vA', style: 'Standard' },
        leader('L3', -20, 2, 'N3'), { type: 'INSERT', handle: 'N3', layer: '0', block: 'Balloon', insert: p(8, -24), scale: { x: 1, y: 1, z: 1 }, rotation: 0, attribs: [{ type: 'ATTRIB', layer: '0', insert: p(8, -24), height: 1, tag: 'NO', value: '7' }] },
        leader('L4', -30, 3, undefined),
        { type: 'INSERT', layer: '0', block: 'Detail', insert: p(200, 0), scale: { x: 1, y: 1, z: 1 }, rotation: 0 },
      ] },
      { name: '*Paper_Space', entities: [] },
      { name: '_DOT', record: 'R1', base: p(0, 0), entities: [{ type: 'CIRCLE', layer: '0', center: p(0, 0), radius: 0.5 }] },
      { name: 'Balloon', base: p(0, 0), entities: [{ type: 'CIRCLE', layer: '0', center: p(0, 0), radius: 1 }, { type: 'ATTDEF', layer: '0', insert: p(0, 0), height: 1, tag: 'NO', prompt: 'No', value: '' }] },
      { name: 'Detail', base: p(0, 0), entities: [leader('L5', 0, 0, 'N5'), text('N5', 8.5, -3, 'in a block'), { ...dims[0], block: '*D90' }] },
      ...[...DIMS.keys()].map((i) => i + 1).concat(90).map((i) => ({ name: '*D' + i, base: p(0, 0), entities: [line(p(0, i), p(20, i)), { type: 'TEXT', layer: '0', insert: p(10, i), height: 1, value: 'picture ' + i }] })),
    ] }, { version: code, created: new Date(Date.UTC(2000, 0, 1)) }).bytes;
}

const FIELDS = ['type', 'text', 'textMid', 'defPoint', 'xline1', 'xline2', 'center', 'arcPoint', 'measurement', 'attach', 'lineSpacing', 'textRotation', 'angle', 'leaderLen', 'flags', 'layer', 'style'];
const LEADER = ['vertices', 'hookLineOnX', 'boxHeight', 'boxWidth', 'blockOffset', 'endPointProj', 'annotType', 'layer'];
const num = (k, v) => (typeof v === 'number' ? +v.toPrecision(10) + 0 : v);
const same = (a, b, keys) => keys.filter((k) => JSON.stringify(a[k], num) !== JSON.stringify(b[k], num)).join(' ');
const block = (db, name) => db.blocks.find((b) => b.name.toUpperCase() === name.toUpperCase());
const dimsOf = (db, name = '*Model_Space') => block(db, name).entities.filter((e) => /DIMENSION/.test(e.type));
const leadersOf = (db, name = '*Model_Space') => block(db, name).entities.filter((e) => e.type === 'LEADER');
const noteOf = (db, l, name = '*Model_Space') => block(db, name).entities.find((e) => l?.annotation && e.handle === l.annotation);
const words = (db, d) => d?.block && block(db, d.block)?.entities.find((e) => e.type === 'TEXT')?.value;
const open = (bytes, code) => { const doc = new Doc(); doc.load(importDwg(readDwg(bytes), { versionTag: code })); return doc; };
const addLine = (doc) => doc.change('LINE', () => doc.add({ type: 'line', layer: '0', x1: 0, y1: -50, x2: 42, y2: -50 }));
const save = (doc, version) => { const r = saveDwg(doc, { version }); return { db: readDwg(r.bytes), notes: r.report.notes, bytes: r.bytes }; };
const shown = (doc) => [...doc.model.values()].filter((e) => e.dim);
const said = (notes) => notes.find((n) => /dimblock|Dimensions saved as a block/.test(n));

for (const [v, code] of Object.entries(VERSIONS)) {
  const bytes = source(code), was = readDwg(bytes), doc = open(bytes, code);
  if (shown(doc).length !== SHOWN) { ok(false, `DWG ${v}: ${SHOWN} dimensions open as a block`, String(shown(doc).length)); continue; }
  addLine(doc);
  const { db, notes, bytes: out } = save(doc, v);
  const a = dimsOf(was), b = dimsOf(db);
  const off = a.map((d, i) => (b[i] ? same(d, b[i], FIELDS) : 'gone') + (words(was, d) === words(db, b[i]) ? '' : ' picture')).map((s, i) => s && i + 1 + ': ' + s).filter(Boolean);
  ok(b.length === DIMS.length && !off.length, `DWG ${v}: after another object is added every dimension goes back as it came, with its picture`, `${b.length} of ${a.length}; ${off.join('; ')}`);
  const la = leadersOf(was), lb = leadersOf(db);
  const loff = la.map((l, i) => (lb[i] ? same(l, lb[i], LEADER) : 'gone')).map((s, i) => s && i + 1 + ': ' + s).filter(Boolean);
  ok(lb.length === 4 && !loff.length, `DWG ${v}: so does every leader`, loff.join('; '));
  const kinds = lb.map((l) => noteOf(db, l)?.type || '');
  ok(kinds.join() === 'MTEXT,TOLERANCE,INSERT,' && lb.slice(0, 3).every((l) => noteOf(db, l)?.reactors?.includes(l.handle)), `DWG ${v}: a leader points at its note, and the note at its leader`, kinds.join());
  const inBlock = leadersOf(db, 'Detail')[0];
  ok(noteOf(db, inBlock, 'Detail')?.type === 'MTEXT' && dimsOf(db, 'Detail')[0]?.type === 'DIMENSION_ANG2LN', `DWG ${v}: the same inside a block`);
  ok(!said(notes), `DWG ${v}: nothing is said about blocks`, said(notes));
  const again = open(out, code); addLine(again);
  const c = dimsOf(save(again, v).db);
  ok(c.length === DIMS.length && c.every((d, i) => !same(a[i], d, FIELDS)), `DWG ${v}: still so after a second open and save`);
}

const bytes = source('AC1032'), was = readDwg(bytes);
{
  const doc = open(bytes, 'AC1032');
  for (const v of ['2013', '2000']) { const d = dimsOf(save(doc, v).db); ok(d.length === DIMS.length && d[0].type === 'DIMENSION_ANG2LN' && d[1]?.text === 'about <>' && d[1].measurement === 19, `DWG 2018 saved as ${v}: dimensions stay dimensions`); }
  const over = dimsOf(save(doc, '2013').db)[1]?.xdata?.ACAD || [];
  ok(over.some(([c, x]) => c === 1040 && x === 0.5) && !over.some(([c]) => c === 1005), 'its own settings go along, without the one that names an object of the old file', JSON.stringify(over));
}
{   // moved and copied
  const doc = open(bytes, 'AC1032'), m = mTranslate(100, 50);
  doc.change('MOVE', () => { const e = shown(doc)[0]; doc.update(e.id, txEntity(e, m)); doc.add(txEntity(shown(doc)[1], m)); });
  const { db, notes } = save(doc, '2018'), d = dimsOf(db);
  const [x = {}] = d.filter((e) => e.type === 'DIMENSION_ANG2LN'), y = d.filter((e) => e.text === 'about <>');
  const at = (q, a, b) => !!q && Math.abs(q.x - a) < 1e-9 && Math.abs(q.y - b) < 1e-9;
  ok(d.length === DIMS.length + 1 && at(x.defPoint, 110, 60) && at(x.arcPoint, 108, 56) && at(x.textMid, 109, 54) && at(x.xline2, 110, 50) && at(x.xline1, 100, 50) && at(x.center, 100, 50), 'a moved dimension that opened as a block: its points move with it, one at 0, 0 too');
  const pic = (x.block && block(db, x.block).entities[0]) || {};
  ok(at(pic.start, 100, 51) && at(pic.end, 120, 51), 'and its picture');
  ok(y.length === 2 && y.some((e) => at(e.xline2, 20, 0)) && y.some((e) => at(e.xline2, 120, 50) && at(e.xline1, 100, 50)) && y[0].block !== y[1].block, 'a copy is a dimension of its own, with a picture of its own');
  ok(!said(notes), 'nothing is said');
}
{   // turned: as a block, and said so
  const doc = open(bytes, 'AC1032');
  doc.change('ROTATE', () => { const e = shown(doc)[0]; doc.update(e.id, txEntity(e, mRotate(0.5))); });
  const { db, notes } = save(doc, '2018');
  ok(dimsOf(db).length === DIMS.length - 1 && !!said(notes), 'turned, it is saved as a block, and the report says so', JSON.stringify(notes));
}
{   // layer and color are CadCraft's, and Undo brings the record back
  const doc = open(bytes, 'AC1032');
  doc.change('CHPROP', () => { for (const e of [...doc.model.values()]) if (e.dim || e.type === 'dim') doc.update(e.id, { ...e, layer: '0', color: 1 }); });
  const d = dimsOf(save(doc, '2018').db), src = dimsOf(was);
  ok(d.length === DIMS.length && d.every((e, i) => e.layer === '0' && e.color.index === 1 && !same(src[i], e, FIELDS.filter((k) => k !== 'layer'))), 'another layer and color: only those change');
  doc.change('ROTATE', () => { const e = shown(doc)[0]; doc.update(e.id, txEntity(e, mRotate(0.5))); }); doc.undo();
  ok(dimsOf(save(doc, '2018').db).length === DIMS.length, 'turned and undone: a dimension again');
}
{   // an edited dimension is written from CadCraft's own
  const doc = open(bytes, 'AC1032');
  const e = [...doc.model.values()].find((x) => x.type === 'dim' && x.kind === 'aligned');
  doc.change('STRETCH', () => { const n = { ...e, p2: { x: 30, y: 0 } }; delete n.block; doc.update(e.id, n); });
  const d = dimsOf(save(doc, '2018').db).find((x) => x.type === 'DIMENSION_ALIGNED' && x.text !== 'about <>');
  ok(d.measurement === 30 && d.xline2.x === 30 && d.attach === 5, 'an edited dimension: its new points, not the old record', JSON.stringify([d.measurement, d.xline2, d.attach]));
}
{   // a DXF save gives every object a handle: no edit
  const doc = open(bytes, 'AC1032');
  writeDxf2000(doc); addLine(doc);
  const d = dimsOf(save(doc, '2018').db);
  ok(d.length === DIMS.length && d.every((e, i) => !same(dimsOf(was)[i], e, FIELDS)), 'saved as DXF first: every dimension still goes back as it came');
}
/** A small drawing of its own: model space entities and more blocks. */
const small = (entities, blocks = [], vars = null) => writeDwg({ version: 'AC1032', header: { INSUNITS: 4 }, tables: { layers: [{ name: '0', color: { index: 7 } }], ...(vars ? { dimstyles: [{ name: 'Standard', vars: {} }, { name: 'Shop', vars }] } : {}) },
  blocks: [{ name: '*Model_Space', entities }, { name: '*Paper_Space', entities: [] }, ...blocks] }, { version: 'AC1032', created: new Date(Date.UTC(2000, 0, 1)) }).bytes;
const ang = { type: 'DIMENSION', layer: '0', style: 'Standard', block: '*D1', ...DIMS[0] };
const pic = (name, more = []) => ({ name, base: p(0, 0), entities: [line(p(0, 1), p(20, 1)), ...more] });
{   // its style: renamed, purged, deleted
  const doc = open(small([{ ...ang, style: 'Shop' }, { ...ang, ...DIMS[5], style: 'Shop', block: '*D2' }], [pic('*D1'), pic('*D2')], { DIMTXT: 7 }), 'AC1032');
  purge(doc, null, { nested: true });
  ok(doc.dimStyles.has('Shop') && deleteStyle(doc, 'Shop').error === 'inuse', 'the style of a dimension that opened as a block is in use');
  renameStyle(doc, 'Shop', 'Office');
  const { db } = save(doc, '2018');
  ok(dimsOf(db).map((d) => d.style + d.attach).join() === 'Office5,Office2' && !db.tables.dimstyles.some((s) => s.name === 'Shop') && db.tables.dimstyles.find((s) => s.name === 'Office').vars.DIMTXT === 7, 'and followed when it is renamed, which is no edit of the dimensions', dimsOf(db).map((d) => d.style + d.attach).join());
}
{   // no measurement worked out and no text point: CadCraft's, not the empty ones
  const doc = open(small([{ ...ang, dimType: 0, xline1: p(0, 0), xline2: p(20, 0), defPoint: p(20, 4), textMid: p(0, 0), measurement: -1, flags: 32 }], [pic('*D1')]), 'AC1032');
  addLine(doc);
  const [d] = dimsOf(save(doc, '2018').db);
  ok(d.measurement === 20 && d.textMid.x === 10 && d.textMid.y > 0, 'a dimension without a measurement or a text point gets them', JSON.stringify([d.measurement, d.textMid]));
}
{   // damaged: a picture that holds its own dimension, and pictures that hold two of the next
  const kind = (more) => ({ ...ang, ...more }), many = [...Array(40).keys()].map((i) => pic('*D' + (i + 1), i < 39 ? [kind({ block: '*D' + (i + 2) }), kind({ block: '*D' + (i + 2) })] : []));
  for (const [what, ents, blocks] of [['itself', [ang], [pic('*D1', [ang])]], ['itself, a dimension CadCraft has', [{ ...ang, ...DIMS[4] }], [pic('*D1', [{ ...ang, ...DIMS[4] }])]], ['two more, 40 deep', [ang], many]]) {
    const doc = open(small(ents, blocks), 'AC1032');
    addLine(doc);
    let r = null;
    try { r = save(doc, '2018'); } catch (e) { ok(false, 'a picture that holds ' + what, e.message); continue; }
    ok(dimsOf(r.db).length === 1 && r.db.blocks.length < 200, 'a damaged file, a picture that holds ' + what + ': it is saved', String(r.db.blocks.length));
  }
}
{   // a changed style stays with its dimensions
  const doc = open(bytes, 'AC1032');
  const e = [...doc.model.values()].find((x) => x.type === 'dim' && x.kind === 'aligned');
  doc.change('DIMOVERRIDE', () => { const n = { ...e, st: { ...e.st, asz: 3 } }; delete n.block; doc.update(e.id, n); });
  const back = [...open(save(doc, '2018').bytes, 'AC1032').model.values()].find((x) => x.type === 'dim' && x.kind === 'aligned');
  ok(back.st.asz === 3, 'a setting changed on a dimension is saved', String(back.st.asz));
}
{   // the note: edited, moved, erased
  const noteIn = (doc) => [...doc.model.values()].find((e) => e.type === 'text' && e.s === 'one line');
  for (const [what, edit] of [['edited', (d, e) => d.update(e.id, { ...e, s: 'two' })], ['moved', (d, e) => d.update(e.id, txEntity(e, mTranslate(5, 5)))], ['erased', (d, e) => d.remove(e.id)]]) {
    const doc = open(bytes, 'AC1032');
    doc.change('E', () => edit(doc, noteIn(doc)));
    const l = leadersOf(save(doc, '2018').db)[0];
    ok(l.annotType === 3 && !l.annotation && l.vertices.length === 3, `the note is ${what}: the leader is saved without a note`, JSON.stringify([l.annotType, l.annotation]));
  }
  {   // a clipped reference is written with a handle and a dictionary of its own
    const doc = open(bytes, 'AC1032');
    doc.change('XCLIP', () => { const e = [...doc.model.values()].find((x) => x.block === 'Balloon'); doc.update(e.id, { ...e, clip: { pts: [{ x: -1, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 1 }] } }); });
    const { db, bytes: out } = save(doc, '2018'), n = noteOf(db, leadersOf(db)[2]);
    ok(n?.type === 'INSERT' && !!n.extDict && [...open(out, 'AC1032').model.values()].find((x) => x.block === 'Balloon').clip?.pts.length === 3, 'the note is a block reference that was clipped: linked, and still clipped');
  }
  {   // the same drawing brought in as a block: the same handles twice
    const doc = open(bytes, 'AC1032'), other = importDwg(readDwg(bytes), { versionTag: 'AC1032' });
    doc.change('INSERT', () => { const r = applyCopy(doc, other, planCopy(doc, other, { whole: 'Part' }), 'rename'); doc.add({ type: 'insert', layer: '0', block: r.name, x: 300, y: 0, sx: 1, sy: 1, rot: 0 }); doc.remove(noteIn(doc).id); });
    const { db } = save(doc, '2018'), l = leadersOf(db)[0], b = leadersOf(db, 'Part')[0], hs = db.blocks.flatMap((x) => x.entities.map((e) => e.handle));
    ok(l.annotType === 3 && !l.annotation && noteOf(db, b, 'Part')?.type === 'MTEXT' && new Set(hs).size === hs.length, 'a leader never points at a note in another block', JSON.stringify([l.annotType, l.annotation, b.annotation]));
  }
  const doc = open(bytes, 'AC1032');
  doc.change('COPY', () => { const e = [...doc.model.values()].find((x) => x.type === 'mleader'); doc.add(txEntity(e, mTranslate(0, 0))); doc.add(txEntity(e, mTranslate(3, 0))); });
  const all = leadersOf(save(doc, '2018').db), linked = all.filter((l) => l.annotation);
  ok(all.length === 6 && linked.length === 3 && all.filter((l) => l.annotType !== 3).length === 3, 'a copied leader does not take the note with it', JSON.stringify(all.map((l) => l.annotType)));
}
console.log(`\ntest-cadcraft-dwg-dims: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
