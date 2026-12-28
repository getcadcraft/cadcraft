#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-attribute-no-definition.mjs — a value on a block reference whose block has no definition for it (a tag put
 * there by a command, an add-on or a script) is saved and comes back: DXF R12 and 2000, DWG 2000–2018.
 * Usage: node bin/test-cadcraft-attribute-no-definition.mjs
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
const { attdef, attrRows } = await load('attrs.js');
const { attrTexts } = await load('geom.js');
const { writeDxf, readDxf } = await load('dxf.js');
const { writeDxf2000 } = await load('dxf2000.js');
const { saveDwg } = await load('dwg-save.js');
const { readDwg } = await load('dwg/read.js');
const { importDwg } = await load('dwg-import.js');

const line = { type: 'line', layer: '0', x1: 0, y1: 0, x2: 500, y2: 100 };
const doc = new Doc();
doc.change('blocks', () => {
  doc.defineBlock({ name: 'PLAIN', base: { x: 100, y: 0 }, entities: [{ ...line }] });
  doc.defineBlock({ name: 'ASKS', base: { x: 0, y: 0 }, entities: [{ ...line }], attdefs: [attdef({ type: 'text', layer: '0', x: 0, y: 150, h: 50 }, { tag: 'ROOM' })] });
});
doc.change('inserts', () => {
  const at = { type: 'insert', sx: 1, sy: 1, rot: 0, layer: '0' };
  doc.add({ ...at, block: 'PLAIN', x: 1000, y: 2000, rot: Math.PI / 2, attrs: { TAG: 'RAD-01', NOTE: '' } }, doc.model);
  doc.add({ ...at, block: 'ASKS', x: 3000, y: 0, attrs: { ROOM: '12', TAG: 'RAD-02' } }, doc.model);
});

const files = [['DXF R12', (d) => readDxf(writeDxf(d).text)], ['DXF 2000', (d) => readDxf(writeDxf2000(d).text)],
  ...['2000', '2004', '2007', '2010', '2013', '2018'].map((v) => ['DWG ' + v, (d) => importDwg(readDwg(saveDwg(d, { version: v }).bytes), { versionTag: 'x' })])];
for (const [label, round] of files) {
  let d = doc;
  for (const pass of [1, 2]) {   // twice: what was read back is saved again the same way
    const read = round(d);
    d = new Doc();
    d.load(read);
    const inserts = [...d.model.values()].filter((e) => e.type === 'insert').sort((a, b) => a.x - b.x);
    assert.deepEqual(inserts.map((e) => e.attrs), [{ TAG: 'RAD-01', NOTE: '' }, { ROOM: '12', TAG: 'RAD-02' }], `${label}, pass ${pass}: the values`);
    const [plain, asks] = inserts;
    assert.deepEqual(attrTexts(plain, d.blocks.get(plain.block)), [], `${label}, pass ${pass}: the value draws nothing`);
    assert.deepEqual(attrTexts(asks, d.blocks.get(asks.block)).map((t) => t.s), ['12'], `${label}, pass ${pass}: the defined one still draws`);
    assert.deepEqual(attrRows(plain, d.blocks.get(plain.block)).map((r) => r.value), ['RAD-01', ''], `${label}, pass ${pass}: Properties lists them`);
  }
}
console.log('attribute without definition: all checks passed');
