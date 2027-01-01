#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-layer-rename.mjs — a layer that is renamed, merged or translated takes everything with it that names it: the attributes of blocks, the
 * layer for each kind of new object and the saved layer states (layer-rename.js; doc.js setLayer, layertools.js mergeLayers, laytrans.js).
 * Usage: node bin/test-cadcraft-layer-rename.mjs        (npm test; or node tests/bin/test-cadcraft-layer-rename.mjs from the clone)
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
const { mergeLayers } = await load('layertools.js');
const { translate } = await load('laytrans.js');
const { layerForNew } = await load('kind-layers.js');
const { saveState, restoreState, statesOf } = await load('layerstates.js');

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };

/** A door block whose number is an attribute on the layer Tags; one door has its number placed on its own. New text goes on Tags, and there is a state. */
function drawing() {
  const doc = new Doc();
  doc.change('X', () => {
    for (const [name, color] of [['Tags', 1], ['Notes', 2], ['Doors', 3]]) doc.addLayer({ name, color });
    doc.defineBlock({ name: 'Door', base: { x: 0, y: 0 }, entities: [{ type: 'line', x1: 0, y1: 0, x2: 1, y2: 0, layer: '0' }], attdefs: [{ tag: 'NO', prompt: '', value: '', x: 0, y: 0, h: 1, rot: 0, layer: 'Tags' }, { tag: 'FIRE', prompt: '', value: '', x: 0, y: 2, h: 1, rot: 0, layer: 'Notes' }] });
    doc.add({ type: 'insert', block: 'Door', x: 5, y: 5, sx: 1, sy: 1, rot: 0, layer: 'Doors', attrs: { NO: '12', FIRE: 'EI30' }, attloc: { NO: { x: 1, y: 1, h: 1, rot: 0, layer: 'Tags' } } });
    doc.setMeta({ kindLayers: { text: { layer: 'Tags', color: 1 }, hatch: { layer: 'Notes' } } });
  });
  saveState(doc, 'Plan');
  return doc;
}
const where = (doc) => ({
  defs: doc.blocks.get('Door').attdefs.map((d) => d.layer), placed: doc.all().find((e) => e.type === 'insert').attloc.NO.layer, insert: doc.all().find((e) => e.type === 'insert').layer,
  text: layerForNew(doc, 'text'), hatch: layerForNew(doc, 'hatch'), state: statesOf(doc)[0]?.layers.map((l) => l.name),
});
const BEFORE = where(drawing());
same(BEFORE, { defs: ['Tags', 'Notes'], placed: 'Tags', insert: 'Doors', text: 'Tags', hatch: 'Notes', state: ['0', 'Tags', 'Notes', 'Doors'] }, 'the drawing');

{
  const doc = drawing(); doc.setLayer('Tags', { name: 'Labels' });
  same(where(doc), { defs: ['Labels', 'Notes'], placed: 'Labels', insert: 'Doors', text: 'Labels', hatch: 'Notes', state: ['0', 'Labels', 'Notes', 'Doors'] }, 'renamed: the attributes, the layer for new text and the layer state follow');
  doc.setLayer('Labels', { color: 6, on: false });
  const r = restoreState(doc, 'Plan');
  same([r.missing, doc.layers.get('Labels').color, doc.layers.get('Labels').on], [[], 1, true], 'the state still restores the layer');
  doc.undo(); doc.undo(); doc.undo();
  same([where(doc), doc.layers.has('Labels')], [BEFORE, false], 'undo brings all of it back');
  doc.redo(); same(where(doc).defs, ['Labels', 'Notes'], 'redo');
}
{
  const doc = drawing(), r = mergeLayers(doc, ['Tags'], 'Notes');
  same([r.error ?? '', where(doc), doc.layers.has('Tags')], ['', { defs: ['Notes', 'Notes'], placed: 'Notes', insert: 'Doors', text: 'Notes', hatch: 'Notes', state: ['0', 'Notes', 'Doors'] }, false], 'merged: the same, and the state keeps what it says of the target');
  same(statesOf(doc)[0].layers.find((l) => l.name === 'Notes').color, 2, 'the target\'s own color in the state');
  doc.undo(); same([where(doc), doc.layers.has('Tags')], [BEFORE, true], 'one undo step');
}
{
  const doc = drawing(), r = translate(doc, [{ from: 'Tags', to: 'A-ANNO' }, { from: 'DOORS', to: 'A-DOOR' }], []);
  same([r.ok, where(doc)], [true, { defs: ['A-ANNO', 'Notes'], placed: 'A-ANNO', insert: 'A-DOOR', text: 'A-ANNO', hatch: 'Notes', state: ['0', 'A-ANNO', 'Notes', 'A-DOOR'] }], 'LAYTRANS');
}
{   // nothing that names the layer is touched without need
  const doc = drawing(), door = doc.blocks.get('Door'), meta = doc.meta.kindLayers; doc.setLayer('Doors', { name: 'Openings' });
  same([doc.blocks.get('Door') === door, doc.meta.kindLayers === meta, where(doc).insert], [true, true, 'Openings'], 'a layer no block or setting names: they stay the same objects');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
