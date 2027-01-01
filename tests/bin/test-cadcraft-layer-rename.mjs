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
const { mergeLayers, deleteLayer } = await load('layertools.js');
const { cleanJob } = await load('laser/laser-model.js');
const { fix } = await load('standards.js');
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

/** What else names a layer: the Laser panel's job, groups, filters, a layer's own scale, a viewport, construction lines and another program's solids. */
function full() {
  const doc = drawing();
  doc.change('X', () => {
    doc.setMeta({ laser: cleanJob({ layers: [{ name: 'Tags', mode: 'cut', power: 80, speed: 500 }, { name: 'Notes', mode: 'off' }, { name: '0', mode: 'off' }], order: ['Tags', 'Notes'], starts: [{ layer: 'Tags', at: [1, 2], dir: 'cw' }], tabAt: [{ layer: 'Tags', at: [3, 4] }],
      vtext: { marks: [{ layer: 'Tags', text: 'A', as: 'serial' }] } }),
      layerGroups: [{ name: 'G', open: true, layers: ['Tags', 'Doors'] }], designLayers: { Tags: { scale: 50 } },
      selFilters: [{ name: 'F', apply: 'all', type: 'any', prop: 'layer', op: '=', value: 'Tags', exclude: false }, { name: 'W', apply: 'all', type: 'any', prop: 'layer', op: '*', value: 'Tags', exclude: false }] });
    doc.setSolids([{ type: '3DSOLID', layer: 'Tags', color: 1, acis: '' }]);
    doc.defineBlock({ ...doc.blocks.get('Door'), constr: [{ type: 'xline', x: 0, y: 0, dx: 1, dy: 0, layer: 'Tags' }], solids: [{ type: '3DSOLID', layer: 'Tags', acis: '' }] });
    doc.add({ type: 'viewport', x: 0, y: 0, w: 9, h: 9, layer: '0', frz: ['Tags'], lov: { Tags: { color: 5 } } });
  });
  return doc;
}
const more = (doc) => { const m = doc.meta, j = m.laser, b = doc.blocks.get('Door'), v = doc.all().find((e) => e.type === 'viewport');
  return { laser: j.layers.map((l) => l.name + ' ' + l.mode), order: j.order, hand: [j.starts[0].layer, j.tabAt[0].layer, j.vtext.marks[0].layer], group: m.layerGroups[0].layers, scale: m.designLayers, filters: m.selFilters.map((f) => f.value), solid: doc.solids[0].layer, block: [b.constr[0].layer, b.solids[0].layer], viewport: [v.frz, Object.keys(v.lov)] }; };
const all = (n, laser, order, group, viewport) => ({ laser, order, hand: [n, n, n], group, scale: { [n]: { scale: 50 } }, filters: [n, 'Tags'], solid: n, block: [n, n], viewport });
const FULL = more(full());
{
  const doc = full(); doc.setLayer('Tags', { name: 'Labels' });
  same(more(doc), all('Labels', ['Labels cut', 'Notes off', '0 off'], ['Labels', 'Notes'], ['Labels', 'Doors'], [['Labels'], ['Labels']]), 'renamed: the laser settings, groups, filters, scales, solids and viewports follow');
  doc.undo(); same(more(doc), FULL, 'one undo step');
}
{
  const doc = full(); mergeLayers(doc, ['Tags'], 'Doors');
  same(more(doc), all('Doors', ['Doors cut', 'Notes off', '0 off'], ['Doors', 'Notes'], ['Doors'], [[], []]), 'merged into a layer with no settings of its own: they go with it; its group and its viewport switches end');
}
{
  const doc = full(); mergeLayers(doc, ['Tags'], 'Notes');
  same([more(doc).laser, more(doc).order], [['Notes off', '0 off'], ['Notes']], 'merged into a layer with its own laser settings: those stay');
}
{
  const doc = full(), r = translate(doc, [{ from: 'Tags', to: 'A-ANNO' }], []);
  same([r.ok, more(doc)], [true, all('A-ANNO', ['A-ANNO cut', 'Notes off', '0 off'], ['A-ANNO', 'Notes'], ['A-ANNO', 'Doors'], [['Tags'], ['Tags']])], 'LAYTRANS: as a rename (viewports on a sheet follow too: laytrans.mjs)');
}
{
  const doc = full(), std = { layers: [{ name: 'A-TAGS', color: 4, linetype: 'Continuous', lineweight: -3, plot: true, description: '' }], textStyles: [], dimStyles: [], linetypes: [] };
  const r = fix(doc, std, { code: 'layer-extra', fix: 'move', args: { name: 'Tags' } }, { target: 'A-TAGS' });
  same([r.ok, doc.layers.has('Tags'), where(doc), more(doc).laser[0], more(doc).solid], [true, false, { defs: ['A-TAGS', 'Notes'], placed: 'A-TAGS', insert: 'Doors', text: 'A-TAGS', hatch: 'Notes', state: ['0', 'A-TAGS', 'Notes', 'Doors'] }, 'A-TAGS cut', 'A-TAGS'], 'CHECKSTANDARDS, move: the same');
}
{   // a file whose layer table has other capitals than its objects and settings
  const doc = full(); doc.change('X', () => { const s = doc.layerState(); s.list.find((l) => l.name === 'Tags').name = 'TAGS'; doc.setLayerState(s); });
  doc.setLayer('TAGS', { name: 'Labels' });
  same([where(doc).defs, where(doc).placed, where(doc).text, more(doc).laser[0], more(doc).solid], [['Labels', 'Notes'], 'Labels', 'Labels', 'Labels cut', 'Labels'], 'capitals do not count');
}
{   // two layers whose names differ in capitals only
  const two = () => { const doc = new Doc(); doc.change('X', () => { for (const name of ['A', 'a', 'B']) doc.addLayer({ name, color: 1 }); for (const layer of ['A', 'a', 'a']) doc.add({ type: 'point', x: 1, y: 1, layer }); }); return doc; };
  const on = (doc) => doc.all().map((e) => e.layer);
  if (two().layers.size === 4) {
    const m = two(), r = mergeLayers(m, ['A'], 'B'), n = two(); n.setLayer('A', { name: 'C' });
    same([r.moved, on(m), on(n)], [1, ['B', 'a', 'a'], ['C', 'a', 'a']], 'layers A and a: only what is on A moves');
  }
}
{
  const doc = drawing(), std = { layers: [], textStyles: [], dimStyles: [], linetypes: [] };
  doc.change('X', () => { doc.addLayer({ name: 'Old', color: 1 }); doc.setSolids([{ type: '3DSOLID', layer: 'Old', color: 1, acis: '' }]); doc.add({ type: 'viewport', x: 0, y: 0, w: 9, h: 9, layer: '0', frz: ['Old', 'Tags'] }); doc.setMeta({ kindLayers: { text: { layer: 'Old' } } }); });
  const r = fix(doc, std, { code: 'layer-extra', fix: 'purge', args: { name: 'Old' } });
  same([r.ok, r.changed, doc.layers.has('Old'), doc.solids[0].layer, doc.all().find((e) => e.type === 'viewport').frz, doc.meta.kindLayers.text.layer], [true, 0, false, 'Old', ['Tags'], 'Old'], 'CHECKSTANDARDS, purge: as before');
}
{   // the count a person reads
  const m = drawing(), r = mergeLayers(m, ['Tags'], 'Doors'), t2 = drawing(), q = translate(t2, [{ from: 'Tags', to: 'Doors' }], []);
  same([r.moved, q.moved], [0, 0], 'LAYMRG and LAYTRANS count objects, not attribute definitions');
}
{   // the state knows a layer of the new name that is gone since
  const doc = drawing(); doc.setLayer('Tags', { on: false }); saveState(doc, 'Off'); deleteLayer(doc, 'Notes'); doc.setLayer('Tags', { name: 'Notes' });
  same(statesOf(doc).find((s) => s.name === 'Off').layers.filter((l) => l.name === 'Notes').map((l) => l.on), [false], 'a state that named a deleted layer like the new name: the renamed layer\'s own counts');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
