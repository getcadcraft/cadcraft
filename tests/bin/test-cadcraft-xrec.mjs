#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: light
/**
 * test-cadcraft-xrec.mjs — other programs' data records (XRECORD) on objects, s-3210: a DWG's records stay with the
 * object through open, save, copy/paste, cut/paste (same drawing and another tab) and WBLOCK, with a dictionary and a
 * record of each object's own; a record CadCraft cannot carry is said at open and refused by the clipboard's check.
 *
 *   node bin/test-cadcraft-xrec.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const Cb = await load('clipboard.js');
const { wblockDoc } = await load('wblock.js');
const { saveDwg, DWG_VERSIONS } = await load('dwg-save.js');
const { importDwg } = await load('dwg-import.js');
const { readDwg } = await load('dwg/read.js');
const { writeDwg } = await load('dwg/write.js');
const { cleanXrec } = await load('xrec.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

const DATA = [[1, 'mark A-7'], [160, 42], [40, 2.5], [70, 3], [10, { x: 1, y: 2, z: 3 }], [290, 1], [310, '0aff']];
const P = (x, y) => ({ x, y, z: 0 });
/** A file as another program writes it: six kinds of object (one in a block), each with its own dictionary and record. */
function source(version, extra = {}) {
  const ents = [
    { type: 'POINT', position: P(1, 1) },
    { type: 'LINE', start: P(0, 0), end: P(10, 0) },
    { type: 'CIRCLE', center: P(5, 5), radius: 2 },
    { type: 'ARC', center: P(8, 8), radius: 2, startAngle: 0, endAngle: 1 },
    { type: 'LWPOLYLINE', vertices: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }] },
    { type: 'INSERT', block: 'TAGGED', insert: P(20, 20), scale: { x: 1, y: 1, z: 1 }, rotation: 0 },
  ];
  const inBlock = { type: 'POINT', position: P(2, 2) };
  const all = [...ents, inBlock], objects = [];
  all.forEach((e, i) => {
    const h = (0x100 + i).toString(16), d = (0x200 + i).toString(16), x = (0x300 + i).toString(16);
    Object.assign(e, { handle: h.toUpperCase(), extDict: d.toUpperCase(), layer: '0' });
    objects.push({ handle: e.extDict, owner: e.handle, reactors: [e.handle], type: 'DICTIONARY', entries: { SURVEY: x.toUpperCase(), ...(extra.entries || {}) }, hardOwner: 1, cloning: 1 });
    objects.push({ handle: x.toUpperCase(), owner: e.extDict, reactors: [e.extDict], type: 'XRECORD', data: DATA, cloning: 1 });
  });
  objects.push(...(extra.objects || []));
  const model = { version: 'AC1032', header: {}, tables: {}, objects, classes: [], layouts: [],
    blocks: [{ name: '*Model_Space', entities: ents }, { name: '*Paper_Space', entities: [] }, { name: 'TAGGED', base: P(0, 0), entities: [inBlock] }] };
  return writeDwg(model, { version }).bytes;
}
const open = (bytes) => { const db = readDwg(bytes), r = importDwg(db, { versionTag: 'x' }), doc = new Doc(); doc.load(r); return { db, r, doc }; };

/** Every POINT/… of a written file that has a record: its dictionary and record are its own. → [entity types], or a fault. */
function linked(bytes) {
  const db = readDwg(bytes), by = new Map(db.objects.map((o) => [o.handle, o])), dicts = new Set(), recs = new Set(), out = [], bad = [];
  for (const b of db.blocks) for (const e of b.entities) {
    if (!e.extDict) continue;
    const d = by.get(e.extDict), x = d && by.get(d.entries?.SURVEY);
    if (!d || !x) continue;
    if (d.owner !== e.handle) bad.push('dictionary owner ' + e.type);
    if (x.owner !== d.handle || x.type !== 'XRECORD') bad.push('record owner ' + e.type);
    if (dicts.has(d.handle) || recs.has(x.handle)) bad.push('shared ' + e.type);
    dicts.add(d.handle); recs.add(x.handle);
    const got = x.data.map(([c, v]) => [c, c === 310 ? String(v).toLowerCase() : v]);
    if (JSON.stringify(got) !== JSON.stringify(DATA)) bad.push('data ' + e.type + ' ' + JSON.stringify(got));
    out.push(e.type);
  }
  return { types: out.sort(), bad };
}
const SIX = ['ARC', 'CIRCLE', 'INSERT', 'LINE', 'LWPOLYLINE', 'POINT'];
const all7 = [...SIX, 'POINT'].sort();
const check = (bytes, want, name) => { const r = linked(bytes); ok(!r.bad.length && JSON.stringify(r.types) === JSON.stringify(want), name, JSON.stringify(r)); };
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

for (const { key } of DWG_VERSIONS) {
  const bytes = source(key);
  check(bytes, all7, key + ': the test file holds the records');
  const { doc } = open(bytes);
  ok([...doc.model.values()].every((e) => e.xrec?.[0]?.name === 'SURVEY'), key + ': every object opens with its record');
  const save = (d) => saveDwg(d, { version: key }).bytes;
  check(save(doc), all7, key + ': save keeps them');
  const ids = new Set(doc.model.keys());

  // copy and paste in the same drawing: originals and copies, each with its own
  const storage = memory(), board = new Cb.Clipboard(storage);
  board.put(Cb.makeClip(doc, ids));
  doc.change('PASTECLIP', () => Cb.pasteClip(doc, board.get().clip, 100, 50));
  check(save(doc), [...SIX, ...SIX, 'POINT'].sort(), key + ': copy + paste');

  // cut, then paste in another tab's drawing (through storage and readClip)
  const cut = open(bytes).doc;
  const tab1 = new Cb.Clipboard(storage);
  tab1.put(Cb.makeClip(cut, new Set(cut.model.keys())));
  cut.change('CUTCLIP', () => { for (const id of [...cut.model.keys()]) cut.remove(id); });
  const got = new Cb.Clipboard(storage).get();
  ok(!!got.clip && !got.error && !got.warning, key + ': another tab reads the cut', got.error || got.warning || '');
  const other = new Doc();
  other.change('PASTECLIP', () => Cb.pasteClip(other, got.clip, 0, 0));
  check(save(other), all7, key + ': cut + paste into another drawing');
  cut.change('PASTECLIP', () => Cb.pasteClip(cut, got.clip, 5, 5));
  check(save(cut), all7, key + ': cut + paste in the same drawing');

  // WBLOCK: objects (moved to a base point), a block, the whole drawing
  const src = open(bytes).doc;
  check(save(wblockDoc(src, { ids: new Set(src.model.keys()), base: { x: 3, y: 4 } }).doc), all7, key + ': WBLOCK objects');
  check(save(wblockDoc(src, { block: 'TAGGED' }).doc), ['POINT'], key + ': WBLOCK block');
  check(save(wblockDoc(src, { whole: true }).doc), all7, key + ': WBLOCK entire drawing');
}

// what cannot be carried: a record that refers to another object is left out and said; AutoCAD's own names are not ours
{
  const bytes = source('2018', { entries: { LINKS: '400', ACAD_THING: '401' }, objects: [
    { handle: '400', owner: '200', type: 'XRECORD', data: [[330, '101']], cloning: 1 },
    { handle: '401', owner: '200', type: 'XRECORD', data: [[1, 'x']], cloning: 1 },
  ] });
  const { r, doc } = open(bytes);
  const first = [...doc.model.values()].find((e) => e.type === 'point');
  ok(JSON.stringify(first.xrec.map((x) => x.name)) === '["SURVEY"]', 'only the supported record is carried', JSON.stringify(first.xrec));
  ok(r.report.notes.some((n) => /Data records on objects/.test(n)), 'opening says what is not kept', r.report.notes.join(' | '));
}
// the clipboard's check is strict: anyone can write the browser's storage
{
  const good = { name: 'SURVEY', data: [[160, 42]] };
  const clip = (xrec) => ({ format: Cb.CLIP_FORMAT, version: Cb.CLIP_VERSION, entities: [{ type: 'point', x: 0, y: 0, xrec }] });
  ok(!!Cb.readClip(clip([good])).clip, 'a good record passes');
  for (const [name, bad] of [['not a list', good], ['a handle', [{ name: 'A', data: [[330, '1F']] }]], ['a wrong value', [{ name: 'A', data: [[40, 'x']] }]],
    ['an AutoCAD name', [{ name: 'ACAD_FILTER', data: [] }]], ['two of a name', [good, good]], ['a long chunk', [{ name: 'A', data: [[310, 'ff'.repeat(300)]] }]], ['__proto__', [{ name: '__proto__', data: [] }]]]) {
    ok(!!Cb.readClip(clip(bad)).error, 'refused: ' + name);
  }
  ok(cleanXrec([{ name: 'A', data: [[160, 2 ** 60]] }]) === null, 'a number too big to keep exactly is not carried');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
