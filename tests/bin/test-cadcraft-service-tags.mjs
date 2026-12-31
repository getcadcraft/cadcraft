#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-service-tags.mjs — the tag of a block reference that counts as building-services equipment (FX.1410):
 *   typed for one insert in Properties › Building services, or the value of the attribute the block's definition names
 *   kept when the block's definition or the insert's height changes, and when another tool wrote it into the record
 *   the file side: DXF R12 and 2000, DWG 2000–2018
 * BimCraft takes `tag` from an equipment record (mep/from2d.js, 40 characters) and gives it to the piece it builds.
 * Usage: node bin/test-cadcraft-service-tags.mjs
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const I18n = await load('i18n.js');
const { default: EN } = await import(pathToFileURL(path.join(APP, 'lang/en.json')).href, { with: { type: 'json' } });
I18n.init({ strings: EN });
const { Doc } = await load('doc.js');
const P = await load('propdefs.js');
const S = await load('service-symbols.js');
const C = await load('service-symbols-cmd.js');
const { attdef } = await load('attrs.js');
const { encodeItems, DATA } = await load('addons/objects.js');
const { writeDxf, readDxf } = await load('dxf.js');
const { writeDxf2000 } = await load('dxf2000.js');
const { readDxfModel } = await load('dxf-model.js');
const { saveDwg } = await load('dwg-save.js');
const { readDwg } = await load('dwg/read.js');
const { importDwg } = await load('dwg-import.js');

const rect = (x0, y0, x1, y1) => ({ type: 'poly', layer: '0', closed: true, pts: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] });
const label = (y, tag, more = {}) => attdef({ x: 0, y, h: 100 }, { tag, prompt: tag, ...more });

function drawing() {
  const doc = new Doc();
  doc.meta.units = 'millimeters';
  doc.change('blocks', () => {
    doc.defineBlock({ name: 'RAD', base: { x: 0, y: 0 }, entities: [rect(-600, 0, 600, 120)] });   // no attributes
    doc.defineBlock({ name: 'FCU', base: { x: 0, y: 0 }, entities: [rect(-500, -250, 500, 250)], attdefs: [label(300, 'MARK'), label(450, 'ZONE'), label(600, 'MAKER', { constant: true, def: 'Maker' })] });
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
const rad1 = put(doc, 'RAD', 1000, 0), rad2 = put(doc, 'RAD', 4000, 0);
const fcu1 = put(doc, 'FCU', 1000, 3000, { attrs: { MARK: 'FCU-01', ZONE: 'North' } }), fcu2 = put(doc, 'FCU', 4000, 3000, { attrs: { MARK: ' FCU-02 ', ZONE: 'South' } });
set(doc, [rad1], 'eq', 'radiator');
set(doc, [fcu1], 'eq', 'fancoil');

// ---- a tag typed for one insert ----
assert.equal(row(doc, [rad1], 'tagFrom'), undefined, 'a block without attributes has no attribute to choose');
assert.equal(get(doc, [rad1], 'tag'), '');
let steps = doc.undoStack.length;
set(doc, [rad1], 'tag', '  R-01 ');
assert.equal(doc.undoStack.length, steps + 1, 'one undo step');
assert.deepEqual(rec(doc, rad1), { role: 'equip', eq: 'radiator', p: { a: 1200, b: 120 }, svc: '', size: '1200x120', z: 150, by: 'block', tag: 'R-01' });
assert.equal(rec(doc, rad2).tag, undefined, 'the other insert has none');
assert.equal(get(doc, [rad1], 'tag'), 'R-01');
assert.equal(get(doc, [rad1, rad2], 'tag'), P.VARIES);
assert.equal(doc.undo(), 'PROPERTIES');
assert.equal(rec(doc, rad1).tag, undefined);
doc.redo();
assert.equal(rec(doc, rad1).tag, 'R-01');
steps = doc.undoStack.length;
set(doc, [rad1], 'tag', 'R-01');
assert.equal(doc.undoStack.length, steps, 'the same tag again is no change');
set(doc, [rad2], 'tag', 'A tag that is far longer than the forty characters BimCraft keeps');
assert.equal(rec(doc, rad2).tag, 'A tag that is far longer than the forty', '40 characters at most, and no space left at the end');
set(doc, [rad2], 'tag', 'R-02');

// ---- it stays when the block or the insert changes ----
set(doc, [rad2], 'system', 'HF');
set(doc, [rad2], 'ref', 'Maker 22-600');
set(doc, [rad1], 'here', 900);
set(doc, [rad1], 'z', 200);
assert.deepEqual([rec(doc, rad1).tag, rec(doc, rad1).z, rec(doc, rad1).svc], ['R-01', 900, 'HF']);
assert.deepEqual([rec(doc, rad2).tag, rec(doc, rad2).z, rec(doc, rad2).ref], ['R-02', 200, 'Maker 22-600']);
set(doc, [rad1], 'here', 200);
assert.equal(rec(doc, rad1).tag, 'R-01', 'back at the block\'s height');
set(doc, [rad1], 'eq', 'boiler');
assert.equal(rec(doc, rad2).tag, 'R-02', 'another kind of equipment');
set(doc, [rad1], 'eq', 'radiator');
doc.change('MOVE', () => doc.update(rad1.id, { ...doc.get(rad1.id), x: 1500 }, doc.model));
assert.equal(rec(doc, rad1).tag, 'R-01', 'moved');
let copy;
doc.change('COPY', () => { const { id, ...rest } = doc.get(rad1.id); copy = doc.add({ ...rest, y: 800 }, doc.model); });
assert.equal(rec(doc, copy).tag, 'R-01', 'a copy starts with the tag of its original');
set(doc, [copy], 'tag', '');
assert.equal(rec(doc, copy).tag, undefined, 'emptied: no tag');
assert.equal(rec(doc, rad1).tag, 'R-01');
doc.change('ERASE', () => doc.remove(copy.id));

// ---- what another tool wrote into the record stays ----
const written = (e, more) => ({ ...e, xd: { ...e.xd, [S.RECORD_APP]: encodeItems(DATA, null, 1, { ...S.recordOf(e), ...more }) } });
doc.change('another tool', () => doc.update(rad2.id, written(doc.get(rad2.id), { tag: 'CH-77', note: 'theirs' }), doc.model));
assert.equal(rec(doc, rad2).tag, 'CH-77', 'a tag another tool gave');
assert.equal(rec(doc, rad2).note, 'theirs', 'and a field we do not know');
set(doc, [rad2], 'system', 'HR');
set(doc, [rad2], 'here', 450);
assert.deepEqual([rec(doc, rad2).tag, rec(doc, rad2).note, rec(doc, rad2).svc, rec(doc, rad2).z], ['CH-77', 'theirs', 'HR', 450]);
assert.equal(get(doc, [rad2], 'tag'), 'CH-77', 'Properties shows it');
// the add-on's own records are still not ours
const theirs = put(doc, 'RAD', 9000, 9000, { xd: { [S.RECORD_APP]: encodeItems(DATA, null, 1, { role: 'equip', eq: 'boiler', p: { a: 600, b: 600 }, svc: 'HF', z: 0, tag: 'B-1' }) } });
assert.deepEqual(rows(doc, [theirs]), []);
assert.equal(S.setInsertTag(doc, doc.get(theirs.id), 'X'), doc.get(theirs.id));
doc.change('ERASE', () => doc.remove(theirs.id));

// ---- the tag from an attribute of the block ----
assert.deepEqual(row(doc, [fcu1], 'tagFrom').choices(), [['', EN['svcsym.tagfrom.none']], ['MARK', 'MARK'], ['ZONE', 'ZONE']], 'the attributes a value is asked for, not the constant one');
assert.equal(get(doc, [fcu1], 'tagFrom'), '');
set(doc, [fcu1], 'tag', 'typed');
steps = doc.undoStack.length;
set(doc, [fcu1], 'tagFrom', 'MARK');
assert.equal(doc.undoStack.length, steps + 1, 'one undo step');
assert.equal(rec(doc, fcu1).tag, 'FCU-01');
assert.equal(rec(doc, fcu2).tag, 'FCU-02', 'every insert, without the spaces round it');
assert.equal(rec(doc, fcu2).tagFrom, 'MARK');
assert.equal(S.definitionOf(doc, doc.get(fcu2.id)).tagFrom, 'MARK');
assert.equal(row(doc, [fcu1], 'tag'), undefined, 'not typed any more');
assert.equal(get(doc, [fcu1], 'tagIs'), 'FCU-01');
assert.equal(row(doc, [fcu1], 'tagIs').set, undefined, 'shown, changed in the attribute');
assert.equal(S.setInsertTag(doc, doc.get(fcu1.id), 'X'), doc.get(fcu1.id));
assert.equal(rec(doc, rad1).tag, 'R-01', 'another block is left alone');
doc.undo();
assert.equal(rec(doc, fcu1).tag, 'typed');
assert.equal(rec(doc, fcu2).tag, undefined);
doc.redo();

// the attribute changes: the tag follows in the same undo step
steps = doc.undoStack.length;
doc.change('ATTEDIT', () => doc.update(fcu1.id, { ...doc.get(fcu1.id), attrs: { ...doc.get(fcu1.id).attrs, MARK: 'FCU-11' } }, doc.model));
assert.equal(rec(doc, fcu1).tag, 'FCU-11');
assert.equal(doc.undoStack.length, steps + 1);
doc.undo();
assert.equal(rec(doc, fcu1).tag, 'FCU-01');
assert.equal(doc.get(fcu1.id).attrs.MARK, 'FCU-01');
doc.redo();
doc.change('ATTEDIT', () => doc.update(fcu2.id, { ...doc.get(fcu2.id), attrs: { ...doc.get(fcu2.id).attrs, MARK: '' } }, doc.model));
assert.equal(rec(doc, fcu2).tag, undefined, 'an empty attribute: no tag');
doc.undo();
const fcu3 = put(doc, 'FCU', 7000, 3000, { attrs: { MARK: 'FCU-03', ZONE: 'East' } });
assert.equal(rec(doc, fcu3).tag, 'FCU-03', 'an insert placed later');
set(doc, [fcu3], 'here', 2600);
assert.deepEqual([rec(doc, fcu3).tag, rec(doc, fcu3).z], ['FCU-03', 2600]);
set(doc, [fcu1], 'tagFrom', 'ZONE');
assert.deepEqual([fcu1, fcu2, fcu3].map((e) => rec(doc, e).tag), ['North', 'South', 'East'], 'another attribute');
set(doc, [fcu1], 'tagFrom', 'MARK');

// ---- saved and opened again ----
const want = () => JSON.stringify([...doc.model.values()].map((e) => [e.block, Math.round(e.x), S.recordOf(e)]).sort());
assert.deepEqual([...doc.model.values()].map((e) => S.recordOf(e).tag).sort(), ['CH-77', 'FCU-02', 'FCU-03', 'FCU-11', 'R-01']);
const files = [['DXF R12', () => readDxf(writeDxf(doc).text)], ['DXF 2000', () => readDxf(writeDxf2000(doc).text)],
  ...['2000', '2004', '2007', '2010', '2013', '2018'].map((v) => ['DWG ' + v, () => importDwg(readDwg(saveDwg(doc, { version: v }).bytes), { versionTag: 'x' })])];
for (const [name, read] of files) {
  const b = new Doc();
  b.load(read());
  S.catchUp(b);
  const got = [...b.model.values()];
  assert.equal(JSON.stringify(got.map((e) => [e.block, Math.round(e.x), S.recordOf(e)]).sort()), want(), name + ': the records, tags and all');
  const f = got.find((e) => S.recordOf(e)?.tag === 'FCU-11');
  assert.equal(S.definitionOf(b, f).tagFrom, 'MARK', name + ': the attribute the tag is from');
  b.change('ATTEDIT', () => b.update(f.id, { ...b.get(f.id), attrs: { ...b.get(f.id).attrs, MARK: 'FCU-21' } }, b.model));
  assert.equal(S.recordOf(b.get(f.id)).tag, 'FCU-21', name + ': it still follows the attribute');
  const r = got.find((e) => S.recordOf(e)?.tag === 'CH-77');
  assert.equal(S.recordOf(b.get(r.id)).note, 'theirs', name);
}

// ---- what BimCraft takes from the DXF ----
const model = readDxfModel(writeDxf2000(doc).text);
const asBimCraft = (e) => {
  const items = e.xdata?.CC_MEPDRAFT;
  return items ? JSON.parse(items.filter(([c, v]) => c === 1000 && v !== 'CCDATA').map(([, v]) => v).join('')) : null;
};
assert.deepEqual(model.blocks.find((b) => b.name === '*Model_Space').entities.filter((e) => e.type === 'INSERT').map((e) => asBimCraft(e)?.tag).sort(), ['CH-77', 'FCU-02', 'FCU-03', 'FCU-11', 'R-01']);

// ---- the attribute was changed in another program: the tag is put right when the drawing opens ----
const stale = { ...doc.get(fcu2.id), attrs: { ...doc.get(fcu2.id).attrs, MARK: 'FCU-52' } };
doc.model.set(fcu2.id, stale);
const typed = doc.get(rad1.id);
S.catchUp(doc);
assert.equal(rec(doc, fcu2).tag, 'FCU-52');
assert.equal(doc.get(rad1.id), typed, 'a typed tag is not touched');

// ---- no attribute any more: the tags stay as they are, and are typed again ----
set(doc, [fcu1], 'tagFrom', '');
assert.deepEqual([fcu1, fcu2, fcu3].map((e) => rec(doc, e).tag), ['FCU-11', 'FCU-52', 'FCU-03']);
assert.equal(rec(doc, fcu1).tagFrom, undefined);
set(doc, [fcu1], 'tag', 'FCU-A');
assert.equal(rec(doc, fcu1).tag, 'FCU-A');
doc.change('ATTEDIT', () => doc.update(fcu1.id, { ...doc.get(fcu1.id), attrs: { ...doc.get(fcu1.id).attrs, MARK: 'other' } }, doc.model));
assert.equal(rec(doc, fcu1).tag, 'FCU-A', 'the attribute no longer decides');
set(doc, [fcu1], 'tagFrom', 'MARK');

// ---- pasted with its block into another drawing: the attribute comes with it ----
const other = new Doc();
other.change('PASTE', () => {
  other.defineBlock(doc.blocks.get('FCU'));
  const { id, ...rest } = doc.get(fcu3.id);
  other.add(rest, other.model);
});
const pasted = [...other.model.values()][0];
assert.equal(S.definitionOf(other, pasted).tagFrom, 'MARK');
assert.equal(rec(other, put(other, 'FCU', 5, 5, { attrs: { MARK: 'FCU-90' } })).tag, 'FCU-90');

// ---- not equipment any more: the tag goes with the record ----
set(doc, [rad1], 'eq', '');
assert.equal(rec(doc, rad1), null);
doc.undo();
assert.equal(rec(doc, rad1).tag, 'R-01');

// every word the rows ask for is in the language file
for (const k of ['svcsym.tagfrom', 'svcsym.tagfrom.none', 'svcsym.tagfrom.tip', 'svcsym.tag', 'svcsym.tag.tip', 'svcsym.tag.attr.tip']) assert.ok(EN[k], k);
for (const d of rows(doc, [fcu1])) if (d.title) assert.ok(EN[d.title], d.title);

console.log('service tags: all checks passed');
