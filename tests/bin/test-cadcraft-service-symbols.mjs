#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-service-symbols.mjs — a person's own blocks as building-services equipment (FX.1410):
 *   service-symbols.js       one definition per block, the record on every insert, new and pasted inserts, rename, purge
 *   service-symbols-cmd.js   Properties › Building services, one undo step per change, drawing units
 *   the file side            DXF R12 and 2000, DWG 2000–2018: the record and the definition come back
 * The record is checked the way BimCraft takes it from a DXF (mep/from2d.js: the insert's extended data under CC_MEPDRAFT, the
 * 1000 strings after "CCDATA" joined are JSON). With BIMCRAFT_APP=<a BimCraft checkout>/app set, the same DXF also goes through
 * BimCraft's own entitiesFromModel and planFrom2d; without it that part is skipped.
 * Usage: node bin/test-cadcraft-service-symbols.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const I18n = await load('i18n.js');
const EN = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
I18n.init({ strings: EN });
const { Doc } = await load('doc.js');
const P = await load('propdefs.js');
const S = await load('service-symbols.js');
const C = await load('service-symbols-cmd.js');
const { renameBlock } = await load('layertools.js');
const { writeDxf, readDxf } = await load('dxf.js');
const { writeDxf2000 } = await load('dxf2000.js');
const { readDxfModel } = await load('dxf-model.js');
const { saveDwg } = await load('dwg-save.js');
const { readDwg } = await load('dwg/read.js');
const { importDwg } = await load('dwg-import.js');

const rect = (x0, y0, x1, y1) => ({ type: 'poly', layer: '0', closed: true, pts: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] });
const BLOCKS = { 'My radiator': rect(-600, 0, 600, 120), 'FCU own': rect(-500, -250, 500, 250), Chair: rect(-200, -200, 200, 200) };

function drawing(units = 'millimeters', k = 1) {
  const doc = new Doc();
  doc.meta.units = units;
  doc.change('blocks', () => {
    for (const [name, r] of Object.entries(BLOCKS)) doc.defineBlock({ name, base: { x: 0, y: 0 }, entities: [{ ...r, pts: r.pts.map((p) => ({ x: p.x / k, y: p.y / k })) }] });
  });
  return doc;
}
const put = (doc, block, x, y, extra = {}) => doc.change('INSERT', () => doc.add({ type: 'insert', block, x, y, sx: 1, sy: 1, rot: 0, layer: '0', ...extra }, doc.model));
const rec = (doc, e) => S.recordOf(doc.get(e.id));

/** The panel's own way in: the descriptor the Properties panel shows, applied the way the panel applies it. */
const rows = (doc, ents) => { const now = ents.map((e) => doc.get(e.id)); return P.defsFor('insert', now, { doc }).filter((d) => d.sec === 'services'); };
const row = (doc, ents, key) => rows(doc, ents).find((d) => d.key === 'services:' + key);
const get = (doc, ents, key) => P.valueOf(row(doc, ents, key), ents.map((e) => doc.get(e.id)), { doc });
function set(doc, ents, key, v) {
  const def = row(doc, ents, key);
  assert.ok(def, 'the Properties row ' + key);
  const r = P.applyValue(doc, def, ents.map((e) => doc.get(e.id)), v, { doc });
  assert.ok(r.ok, r.error);
}

const doc = drawing();
C.installServiceSymbols({ doc });
const rad1 = put(doc, 'My radiator', 1000, 0), rad2 = put(doc, 'My radiator', 4000, 0, { rot: Math.PI / 2 });
const fcu = put(doc, 'FCU own', 2500, 3000), chair = put(doc, 'Chair', 0, 2000);

// ---- say once what the block is ----
assert.deepEqual(rows(doc, [rad1]).map((d) => d.key), ['services:eq'], 'an unmapped block shows one row');
let steps = doc.undoStack.length;
set(doc, [rad1], 'eq', 'radiator');
assert.equal(doc.undoStack.length, steps + 1, 'one undo step');
for (const e of [rad1, rad2]) assert.deepEqual(rec(doc, e), { role: 'equip', eq: 'radiator', p: { a: 1200, b: 120 }, svc: '', size: '1200x120', z: 150, by: 'block' }, 'every insert, sizes as drawn');
assert.equal(rec(doc, chair), null, 'another block is left alone');
assert.equal(row(doc, [rad1], 'base'), undefined, 'the base point is where a radiator stands');
assert.equal(doc.undo(), 'PROPERTIES');
assert.equal(rec(doc, rad1), null);
assert.equal(rec(doc, rad2), null);
assert.equal(doc.meta.addonData, undefined, 'undo takes the definition away too');
doc.redo();
assert.equal(rec(doc, rad2).eq, 'radiator');

set(doc, [rad1], 'system', 'HF');
set(doc, [rad1], 'ref', ' Maker 22-600 ');
assert.equal(rec(doc, rad2).svc, 'HF');
assert.equal(rec(doc, rad2).ref, 'Maker 22-600');
set(doc, [fcu], 'eq', 'fancoil');
set(doc, [fcu], 'depth', 550);
assert.deepEqual(rec(doc, fcu).p, { a: 1000, b: 550 });
assert.equal(rec(doc, fcu).z, 2400, 'the usual height of the kind');
assert.equal(get(doc, [rad1, rad2], 'z'), 150);
assert.equal(get(doc, [rad1, fcu], 'z'), P.VARIES);

// ---- one insert at another height ----
set(doc, [rad2], 'here', 900);
assert.equal(rec(doc, rad2).z, 900);
assert.equal(rec(doc, rad2).own, true);
assert.equal(rec(doc, rad1).z, 150);
set(doc, [rad1], 'z', 200);
assert.equal(rec(doc, rad1).z, 200);
assert.equal(rec(doc, rad2).z, 900, 'its own height stays');
set(doc, [rad2], 'here', 200);
assert.equal(rec(doc, rad2).own, undefined, 'the block\'s height again: it follows the block');
set(doc, [rad2], 'here', 900);

// ---- inserts that come later ----
steps = doc.undoStack.length;
const rad3 = put(doc, 'My radiator', 7000, 0);
assert.equal(rec(doc, rad3).eq, 'radiator');
assert.equal(doc.undoStack.length, steps + 1, 'recorded in the step that placed it');
let copy;
doc.change('COPY', () => { const { id, ...rest } = doc.get(rad2.id); copy = doc.add({ ...rest, y: 500 }, doc.model); });
assert.equal(rec(doc, copy).z, 900, 'a copy keeps its own height');
doc.change('t', () => doc.update(rad3.id, { ...doc.get(rad3.id), block: 'Chair' }, doc.model));
assert.equal(rec(doc, rad3), null, 'changed to another block: no longer a radiator');
doc.undo();
doc.change('ERASE', () => { doc.remove(copy.id); doc.remove(rad3.id); });

// ---- the add-on's own records are not ours to change ----
const { encodeItems, DATA } = await load('addons/objects.js');
const theirs = { [S.RECORD_APP]: encodeItems(DATA, null, 1, { role: 'equip', eq: 'boiler', p: { a: 600, b: 600 }, svc: 'HF', z: 0 }) };
const foreign = put(doc, 'Chair', 9000, 9000, { xd: theirs });
assert.deepEqual(rows(doc, [foreign]), []);
S.setBlockEquipment(doc, 'Chair', { eq: 'tank' });
assert.equal(rec(doc, foreign).eq, 'boiler');
assert.equal(rec(doc, chair).eq, 'tank');
S.setBlockEquipment(doc, 'Chair', null);
assert.equal(rec(doc, chair), null);
assert.equal(rec(doc, foreign).eq, 'boiler');
doc.change('ERASE', () => doc.remove(foreign.id));

// ---- saved and opened again ----
const want = () => JSON.stringify([...doc.model.values()].map((e) => [e.block, Math.round(e.x), S.recordOf(e)]).sort());
const files = [['DXF R12', () => readDxf(writeDxf(doc).text)], ['DXF 2000', () => readDxf(writeDxf2000(doc).text)],
  ...['2000', '2004', '2007', '2010', '2013', '2018'].map((v) => ['DWG ' + v, () => importDwg(readDwg(saveDwg(doc, { version: v }).bytes), { versionTag: 'x' })])];
for (const [label, read] of files) {
  const b = new Doc();
  b.load(read());
  const got = [...b.model.values()];
  // R12 writes block names in capitals with "_" for a space
  const names = new Map([...doc.blocks.keys()].map((n) => [n.toUpperCase().replace(/ /g, '_'), n]));
  assert.equal(JSON.stringify(got.map((e) => [names.get(e.block.toUpperCase().replace(/ /g, '_')), Math.round(e.x), S.recordOf(e)]).sort()), want(), label + ': the records');
  const r = got.find((e) => S.recordOf(e)?.eq === 'radiator');
  assert.equal(S.definitionOf(b, r).z, 200, label + ': the block\'s height, not one insert\'s');
  const added = b.change('INSERT', () => b.add({ type: 'insert', block: r.block, x: 1, y: 1, sx: 1, sy: 1, rot: 0 }, b.model));
  assert.equal(S.recordOf(b.get(added.id))?.ref, 'Maker 22-600', label + ': a new insert still counts');
}

// ---- what BimCraft takes from the DXF ----
const model = readDxfModel(writeDxf2000(doc).text);
const inserts = model.blocks.find((b) => b.name === '*Model_Space').entities.filter((e) => e.type === 'INSERT');
const asBimCraft = (e) => {
  const items = e.xdata?.CC_MEPDRAFT;
  return items ? JSON.parse(items.filter(([c, v]) => c === 1000 && v !== 'CCDATA').map(([, v]) => v).join('')) : null;
};
assert.deepEqual(inserts.map((e) => asBimCraft(e)?.eq ?? '-').sort(), ['-', 'fancoil', 'radiator', 'radiator']);
if (process.env.BIMCRAFT_APP) {
  const B = await import(pathToFileURL(path.resolve(process.env.BIMCRAFT_APP, 'mep/from2d.js')).href);
  const plan = B.planFrom2d(B.entitiesFromModel(model), { unitsMm: B.unitsMmOf(model) });
  const got = plan.equipment.map((e) => [e.kind, Math.round(e.x), Math.round(e.y), e.z, Math.round(e.rot), e.values.length, e.values.depth ?? e.values.width]).sort();
  assert.deepEqual(got, [['fancoil', 2500, 3000, 2400, 0, 1000, 550], ['radiator', 1000, 0, 200, 0, 1200, 120], ['radiator', 4000, 0, 900, 90, 1200, 120]]);
  assert.deepEqual(plan.skipped, []);
  console.log('BimCraft planFrom2d: ' + JSON.stringify(got));
} else console.log('skip  BimCraft planFrom2d (BIMCRAFT_APP is not set)');

// ---- removed, renamed, purged, caught up ----
steps = doc.undoStack.length;
set(doc, [rad1], 'eq', '');
assert.equal(doc.undoStack.length, steps + 1);
assert.equal(rec(doc, rad1), null);
assert.equal(rec(doc, rad2), null);
assert.equal(rec(doc, fcu).eq, 'fancoil');
doc.undo();
assert.equal(rec(doc, rad2).z, 900, 'undo brings back one insert\'s own height too');

assert.equal(renameBlock(doc, 'My radiator', 'Radiator A'), true);
assert.equal(S.definitionOf(doc, doc.get(rad1.id)).z, 200);
const rad4 = put(doc, 'Radiator A', 1, 1);
assert.equal(rec(doc, rad4).eq, 'radiator');
doc.undo();
doc.undo();
assert.equal(doc.get(rad1.id).block, 'My radiator');
assert.equal(S.definitionOf(doc, doc.get(rad1.id)).z, 200);

doc.change('PURGE', () => { doc.remove(fcu.id); doc.removeBlock('FCU own'); });
assert.deepEqual(Object.keys(doc.meta.addonData[S.DATA_ID].blocks), ['My radiator']);

const bare = { ...doc.get(rad1.id) };
delete bare.xd;
doc.model.set(rad1.id, bare);   // as another program would leave a new insert
S.catchUp(doc);
assert.equal(rec(doc, rad1).eq, 'radiator');

// ---- pasted with its block into another drawing ----
const other = new Doc();
other.change('PASTE', () => {
  other.defineBlock(doc.blocks.get('My radiator'));
  const { id, ...rest } = doc.get(rad2.id);
  other.add(rest, other.model);
});
const pasted = [...other.model.values()][0];
assert.equal(S.definitionOf(other, pasted).eq, 'radiator');
assert.equal(rec(other, put(other, 'My radiator', 5, 5)).z, 200);

// ---- drawing units: typed and shown in them, kept in millimeters; kinds that have no width and depth ----
const inch = drawing('inches', 25.4);
const e = put(inch, 'FCU own', 0, 0);
set(inch, [e], 'eq', 'fancoil');
assert.ok(Math.abs(get(inch, [e], 'width') - 1000 / 25.4) < 0.01);
set(inch, [e], 'z', 96);
assert.equal(rec(inch, e).z, 2438.4);
set(inch, [e], 'eq', 'manifold');
assert.deepEqual(rows(inch, [e]).map((d) => d.key.slice(9)), ['eq', 'outlets', 'system', 'z', 'here', 'ref']);
assert.equal(rec(inch, e).p.a, 4);
assert.equal(rec(inch, e).z, 2438.4, 'a typed height stays when the kind changes');
set(inch, [e], 'eq', 'diffuser_round');
assert.deepEqual(rec(inch, e).p, { a: 1000, b: 0 });
assert.ok(row(inch, [e], 'dia'));
const corner = put(inch, 'Chair', 0, 0);
inch.change('t', () => inch.defineBlock({ name: 'Chair', base: { x: -200 / 25.4, y: -200 / 25.4 }, entities: inch.blocks.get('Chair').entities }));
set(inch, [corner], 'eq', 'boiler');
assert.equal(get(inch, [corner], 'base'), EN['svcsym.base.off']);

// every label the section asks for is in the language file
for (const k of Object.keys(S.KINDS)) assert.ok(EN['svcsym.kind.' + k], k);
for (const k of S.SERVICES) assert.ok(EN['svcsym.svc.' + k], k);

console.log('service symbols: all checks passed');
