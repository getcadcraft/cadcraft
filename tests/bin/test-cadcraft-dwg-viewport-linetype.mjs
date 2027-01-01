#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-dwg-viewport-linetype.mjs — a layer's linetype in one viewport (layer properties by viewport) after a save as DWG: Continuous, and one
 * linetype written in two ways. dwg-save.js names it by handle; the handle must lead to a linetype of the file.
 * Usage: node bin/test-cadcraft-dwg-viewport-linetype.mjs        (npm test; or node tests/bin/… from the clone)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIRROR = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const APP = fs.existsSync(MIRROR) ? MIRROR : path.join(ROOT, '..', 'app');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const { saveDwg } = await load('dwg-save.js');
const { importDwg } = await load('dwg-import.js');
const { readDwg } = await load('dwg/read.js');

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };

/** Two layers, and a sheet with a viewport for each of `overrides` ({ layer: { lt … } }). */
function drawing(...overrides) {
  const doc = new Doc();
  doc.addLayer({ name: 'Walls', color: 1, linetype: 'DASHED' });
  doc.addLayer({ name: 'Pipes', color: 2, linetype: 'CENTER' });
  doc.change('LINE', () => { for (const layer of ['Walls', 'Pipes']) doc.add({ type: 'line', layer, x1: 0, y1: 0, x2: 100, y2: 0 }); });
  const views = overrides.map((lov, i) => ({ id: 9001 + i, type: 'viewport', layer: '0', color: null, x: 60 + i * 100, y: 100, w: 80, h: 80, cx: 50, cy: 0, s: 1, lov }));
  doc.layouts.push({ name: 'Sheet', paper: { w: 420, h: 297, x0: 0, y0: 0, unit: 'mm' }, entities: new Map(views.map((v) => [v.id, v])) });
  doc.nextId = 9100;
  return doc;
}
const views = (doc) => [...doc.layouts[0].entities.values()].filter((e) => e.type === 'viewport').map((e) => e.lov);
const open = (db, bytes) => { const doc = new Doc(); doc.load(importDwg(db, { versionTag: new TextDecoder().decode(bytes.subarray(0, 6)) })); return doc; };
/** Saved and opened: what the viewports say, and the linetypes in the file. */
function trip(doc, version) {
  const { bytes } = saveDwg(doc, { version }), db = readDwg(bytes);
  return { doc: open(db, bytes), linetypes: db.tables.linetypes.map((l) => l.name.toUpperCase()).sort(), db, bytes };
}

for (const version of ['2018', '2013', '2010', '2007', '2004', '2000']) {
  const r = trip(drawing({ Walls: { lt: 'Continuous' } }, { Walls: { lt: 'HIDDEN', color: 3 } }), version);
  same(views(r.doc)[0], { Walls: { lt: 'Continuous' } }, `DWG ${version}: a layer that is Continuous in one viewport stays so`);
  same([views(r.doc)[1].Walls.lt, views(r.doc)[1].Walls.color], ['HIDDEN', 3], `DWG ${version}: the other viewport keeps its own`);
  same(r.linetypes, ['BYBLOCK', 'BYLAYER', 'CENTER', 'CONTINUOUS', 'DASHED', 'HIDDEN'], `DWG ${version}: no linetype is in the file twice`);
  const again = trip(r.doc, version);
  same([views(again.doc), again.linetypes], [views(r.doc), r.linetypes], `DWG ${version}: nor after a second save`);
}
{
  const r = trip(drawing({ Pipes: { lt: 'Hidden' } }, { Walls: { lt: 'HIDDEN' } }, { Walls: { lt: 'Dashed' }, Pipes: { lt: 'continuous' } }), '2018');
  same(views(r.doc).map((o) => Object.entries(o).map(([n, v]) => n + ' ' + v.lt.toUpperCase()).sort()), [['Pipes HIDDEN'], ['Walls HIDDEN'], ['Pipes CONTINUOUS', 'Walls DASHED']], 'one linetype written in two ways is found for both');
}
{   // a drawing saved by CadCraft 0.17 names no linetype where Continuous was meant
  const r = trip(drawing({ Walls: { lt: 'Continuous' } }), '2018');
  let n = 0;
  for (const o of r.db.objects) if (o.type === 'XRECORD') for (const p of o.data || []) if (p[0] === 343) { p[1] = '0'; n++; }
  same([n, views(open(r.db, r.bytes))], [1, [{ Walls: { lt: 'Continuous' } }]], 'a viewport saved without its linetype is read as Continuous, as it is drawn');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
