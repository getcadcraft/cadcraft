#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-service-tags.mjs — the tag of a block reference that counts as building-services equipment (FX.1410):
 *   typed for one insert in Properties › Building services, or the value of the attribute the block's definition names
 *   kept when the block's definition or the insert's height changes, and when another tool wrote it into the record
 *   an insert without that attribute (older, or the attribute renamed or removed) keeps its tag
 *   the file side: DXF R12 and 2000, DWG 2000–2018, also with letters and text codes (%%c, \U+00E9) in tags and attribute names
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
const { applyAttdefs } = await load('attedit.js');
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
steps = doc.undoStack.length;
set(doc, [fcu1, fcu2, fcu3], 'tagFrom', 'MARK');
assert.equal(doc.undoStack.length, steps + 1, 'three inserts selected: one undo step');
assert.deepEqual([fcu1, fcu2, fcu3].map((e) => rec(doc, e).tag), ['FCU-11', 'FCU-02', 'FCU-03']);
S.setBlockEquipment(doc, 'FCU', { tagFrom: 'MARK' });
assert.equal(doc.undoStack.length, steps + 1, 'the same choice again is no change');

// ---- saved and opened again ----
const want = () => JSON.stringify([...doc.model.values()].map((e) => [e.block, Math.round(e.x), S.recordOf(e)]).sort());
assert.deepEqual([...doc.model.values()].map((e) => S.recordOf(e).tag).sort(), ['CH-77', 'FCU-02', 'FCU-03', 'FCU-11', 'R-01']);
const files = [['DXF R12', (d) => readDxf(writeDxf(d).text)], ['DXF 2000', (d) => readDxf(writeDxf2000(d).text)],
  ...['2000', '2004', '2007', '2010', '2013', '2018'].map((v) => ['DWG ' + v, (d) => importDwg(readDwg(saveDwg(d, { version: v }).bytes), { versionTag: 'x' })])];
/** The drawing saved, and opened again the way the app opens it. */
const reopened = (d, read) => { const b = new Doc(); b.load(read(d)); S.catchUp(b); return b; };
for (const [name, read] of files) {
  const b = reopened(doc, read);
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

// ---- pasted where the block is known but not declared: it follows the attribute its record names ----
const bare = new Doc();
bare.change('blocks', () => bare.defineBlock(doc.blocks.get('FCU')));
const own = put(bare, 'FCU', 9, 9, { attrs: { MARK: 'T-1' } });
const guest = put(bare, 'FCU', 0, 0, { attrs: doc.get(fcu3.id).attrs, xd: doc.get(fcu3.id).xd });
assert.equal(rec(bare, guest).tag, 'FCU-03');
bare.change('ATTEDIT', () => bare.update(guest.id, { ...bare.get(guest.id), attrs: { ...bare.get(guest.id).attrs, MARK: 'FCU-99' } }, bare.model));
assert.equal(rec(bare, guest).tag, 'FCU-99');
assert.equal(rec(bare, own), null, 'the insert that was there is still not equipment');

// ---- an insert without the attribute keeps the tag it has, and it is typed there ----
{
  const d = drawing();
  const now = put(d, 'FCU', 0, 0, { attrs: { MARK: 'M-1', ZONE: 'North' } }), old = put(d, 'FCU', 3000, 0, { attrs: { ZONE: 'South' } }), none = put(d, 'FCU', 6000, 0);
  set(d, [now], 'eq', 'fancoil');
  for (const [e, v] of [[now, 'T-1'], [old, 'T-2'], [none, 'T-3']]) set(d, [e], 'tag', v);
  set(d, [now], 'tagFrom', 'MARK');
  const tags = () => [now, old, none].map((e) => rec(d, e).tag);
  assert.deepEqual(tags(), ['M-1', 'T-2', 'T-3'], 'only the insert that carries the attribute takes its value');
  assert.equal(row(d, [old], 'tagIs'), undefined);
  set(d, [old], 'tag', 'T-22');
  set(d, [now], 'system', 'CHF');
  assert.deepEqual(tags(), ['M-1', 'T-22', 'T-3']);
  S.catchUp(d);
  assert.deepEqual(tags(), ['M-1', 'T-22', 'T-3'], 'opening the drawing changes none');
  // the attribute renamed in the attribute manager, then removed
  const defs = d.blocks.get('FCU').attdefs;
  d.change('BATTMAN', () => applyAttdefs(d, 'FCU', defs.map((a) => (a.tag === 'MARK' ? { ...a, tag: 'NO' } : a)), { renames: new Map([['MARK', 'NO']]), sync: true }));
  assert.equal(d.get(now.id).attrs.NO, 'M-1');
  assert.deepEqual(tags(), ['M-1', 'T-22', 'T-3'], 'renamed: the tags stay');
  assert.equal(row(d, [now], 'tagIs'), undefined, 'and are typed until the attribute is chosen again');
  assert.deepEqual(row(d, [now], 'tagFrom').choices().map((c) => c[0]), ['', 'NO', 'ZONE', 'MARK'], 'the new name is offered beside the one chosen before');
  d.undo();
  d.change('BATTMAN', () => applyAttdefs(d, 'FCU', defs.filter((a) => a.tag !== 'MARK'), { sync: true }));
  assert.equal(d.get(now.id).attrs.MARK, undefined);
  assert.deepEqual(tags(), ['M-1', 'T-22', 'T-3'], 'removed: the tags stay');
}

// ---- two blocks selected: only an attribute both have, and a block without the chosen one is left alone ----
{
  const d = new Doc();
  d.change('blocks', () => { for (const [name, tags] of [['A', ['MARK', 'FLOOR']], ['B', ['ZONE', 'FLOOR']]]) d.defineBlock({ name, base: { x: 0, y: 0 }, entities: [rect(-500, -250, 500, 250)], attdefs: tags.map((n, i) => label(300 + 150 * i, n)) }); });
  const a = put(d, 'A', 0, 0, { attrs: { MARK: 'A-1', FLOOR: '1' } }), b1 = put(d, 'B', 3000, 0, { attrs: { ZONE: 'N', FLOOR: '2' } }), b2 = put(d, 'B', 6000, 0, { attrs: { ZONE: 'S', FLOOR: '3' } });
  set(d, [a], 'eq', 'fancoil');
  set(d, [b1], 'eq', 'fancoil');
  set(d, [b1], 'tag', 'B-1');
  set(d, [b2], 'tag', 'B-2');
  const offered = () => row(d, [a, b1], 'tagFrom').choices().map((c) => c[0]);
  assert.deepEqual(offered(), ['', 'FLOOR']);
  set(d, [a], 'tagFrom', 'MARK');
  assert.deepEqual(offered(), ['', 'FLOOR', 'MARK'], 'and the one chosen now');
  set(d, [a, b1], 'tagFrom', 'MARK');
  assert.deepEqual([a, b1, b2].map((e) => rec(d, e).tag), ['A-1', 'B-1', 'B-2']);
  assert.equal(S.definitionOf(d, d.get(b1.id)).tagFrom, undefined);
  set(d, [a, b1], 'tagFrom', 'FLOOR');
  assert.deepEqual([a, b1, b2].map((e) => rec(d, e).tag), ['1', '2', '3']);
}

// ---- the cut at 40 characters never leaves half of a character pair ----
set(doc, [rad2], 'tag', 'x'.repeat(39) + '\u{1F642}tail');
assert.equal(rec(doc, rad2).tag, 'x'.repeat(39));
set(doc, [rad2], 'tag', 'x'.repeat(38) + '\u{1F642}tail');
assert.equal(rec(doc, rad2).tag, 'x'.repeat(38) + '\u{1F642}');

// ---- another tool filled the record: what does not fit is not written, and nothing is thrown or lost ----
doc.change('another tool', () => doc.update(rad2.id, written(doc.get(rad2.id), { tag: 'CH-77', note: 'n'.repeat(11830) }), doc.model));
const full = rec(doc, rad2);
set(doc, [rad2], 'tag', 'T'.repeat(40) + '%%%%');
set(doc, [rad2], 'tag', '\u{1F642}'.repeat(20));
assert.equal(rec(doc, rad2), full);
set(doc, [rad2], 'tag', 'OK-1');
assert.deepEqual([rec(doc, rad2).tag, rec(doc, rad2).note.length], ['OK-1', 11830]);
set(doc, [rad2], 'tag', 'R-02');

// ---- letters and text codes in a tag, in the attribute and in its name, saved and opened again (twice) ----
const asJson = (d) => readDxfModel(writeDxf2000(d).text).blocks.find((b) => b.name === '*Model_Space').entities.filter((e) => e.type === 'INSERT').map((e) => asBimCraft(e)?.tag).sort();
// READ: a file says %%c for the diameter sign, so an attribute typed that way comes back with the sign, and its tag with it
for (const [NAME, TYPED, VALUE, READ = VALUE] of [['MARK', 'R-01', '%%c200 \\U+00E9', '⌀200 é'], ['GERÄT', 'VAV %%c200', 'FCU-01'], ['N°', 'caf\\U+00E9 \\M+1889F', 'Gerät 7'], ['ОБОЗН', '%%%d 50%% \\\\U+0041 \\u+0041', 'Ø 1'], ['A\\U+00C4', 'C:\\U\\M+x ^J "q" {}', '散热器-01']]) {
  const d = new Doc();
  d.change('blocks', () => {
    d.defineBlock({ name: 'RAD', base: { x: 0, y: 0 }, entities: [rect(-600, 0, 600, 120)] });
    d.defineBlock({ name: 'FCU', base: { x: 0, y: 0 }, entities: [rect(-500, -250, 500, 250)], attdefs: [label(300, NAME)] });
  });
  const r = put(d, 'RAD', 0, 0), f = put(d, 'FCU', 3000, 0, { attrs: { [NAME]: VALUE } }), f2 = put(d, 'FCU', 6000, 0, { attrs: { [NAME]: '' } });
  set(d, [r], 'eq', 'radiator');
  set(d, [r], 'tag', TYPED);
  set(d, [r], 'ref', TYPED);
  set(d, [f], 'eq', 'fancoil');
  set(d, [f], 'tagFrom', NAME);
  assert.deepEqual([r, f, f2].map((e) => rec(d, e).tag), [TYPED, VALUE, undefined]);
  assert.deepEqual(asJson(d), [TYPED, VALUE, undefined].sort(), 'as BimCraft reads it');
  const literal = NAME.includes('\\');   // a code typed as the name itself: a file cannot tell it from the letter it stands for
  for (const [fmt, read] of files) {
    const what = fmt + ' ' + JSON.stringify([NAME, TYPED, VALUE]);
    const b = reopened(reopened(d, read), read);
    const at = (x) => [...b.model.values()].find((e) => Math.round(e.x) === x);
    assert.deepEqual([0, 3000, 6000].map((x) => S.recordOf(at(x))?.tag), [TYPED, READ, undefined], what);
    assert.equal(S.definitionOf(b, at(0)).ref, TYPED, what);
    assert.deepEqual(Object.keys(b.meta.addonData[S.DATA_ID].blocks), ['RAD', 'FCU'], what + ': the definitions');
    assert.deepEqual(asJson(b), [TYPED, READ, undefined].sort(), what + ': as BimCraft reads it');
    if (literal) continue;
    assert.deepEqual(b.blocks.get('FCU').attdefs.map((a) => a.tag), [NAME], what + ': the name on the block');
    assert.deepEqual(Object.keys(at(3000).attrs), [NAME], what + ': and on the insert');
    b.change('ATTEDIT', () => b.update(at(3000).id, { ...at(3000), attrs: { [NAME]: 'FCU-21' } }, b.model));
    assert.equal(S.recordOf(at(3000)).tag, 'FCU-21', what + ': it still follows the attribute');
  }
}

// ---- not equipment any more: the tag goes with the record ----
set(doc, [rad1], 'eq', '');
assert.equal(rec(doc, rad1), null);
doc.undo();
assert.equal(rec(doc, rad1).tag, 'R-01');

// every word the rows ask for is in the language file
for (const k of ['svcsym.tagfrom', 'svcsym.tagfrom.none', 'svcsym.tagfrom.tip', 'svcsym.tag', 'svcsym.tag.tip', 'svcsym.tag.attr.tip']) assert.ok(EN[k], k);
for (const d of rows(doc, [fcu1])) if (d.title) assert.ok(EN[d.title], d.title);

console.log('service tags: all checks passed');
