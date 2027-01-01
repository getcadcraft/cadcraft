#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-insert-names.mjs — a drawing inserted as a block, or objects pasted from another one, whose layers and blocks are this drawing's in
 * other capitals (blockcopy.js, clipboard.js): they are the same ones, as -LAYER and -INSERT take them. No second layer, no second block.
 * Usage: node bin/test-cadcraft-insert-names.mjs        (npm test; or node tests/bin/test-cadcraft-insert-names.mjs from the clone)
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
const { planCopy, applyCopy } = await load('blockcopy.js');
const { pasteClip } = await load('clipboard.js');
const { clashPolicy } = await load('blocklib.js');
const { saveDwg } = await load('dwg-save.js');
const { readDwg } = await load('dwg/read.js');

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };

const line = (layer, n = 1) => ({ type: 'line', layer, color: null, x1: 0, y1: 0, x2: n, y2: n });
const insert = (block, layer = '0') => ({ type: 'insert', layer, color: null, block, x: 0, y: 0, sx: 1, sy: 1, rot: 0 });
const block = (name, ...entities) => ({ name, base: { x: 0, y: 0 }, entities });
/** This drawing: the layer Walls (red, off) and the block Chair (one line). */
function here() {
  const doc = new Doc();
  doc.addLayer({ name: 'Walls', color: 1, on: false });
  doc.change('BLOCK', () => doc.defineBlock(block('Chair', line('0'))));
  return doc;
}
const layers = (doc) => [...doc.layers.values()].map((l) => l.name + ' ' + l.color);
const blocks = (doc) => [...doc.blocks.values()].map((b) => b.name + ': ' + b.entities.map((e) => e.layer + (e.block ? ' ' + e.block : '')).join(', '));
function bring(doc, src, what, onClash) { const plan = planCopy(doc, src, what); let r; doc.change('INSERT', () => { r = applyCopy(doc, src, plan, onClash); }); return { plan, r }; }
const other = { entities: [line('WALLS'), insert('CHAIR', 'walls')], blocks: [block('CHAIR', line('WALLS'), line('0'))], layers: [{ name: 'WALLS', color: 3 }], meta: {} };

{
  const doc = here(), { plan, r } = bring(doc, other, { whole: 'Room.dwg' }, 'keep');
  same(plan.clashes, ['CHAIR'], 'a block in other capitals is one this drawing has: the question is asked');
  same([layers(doc), r.layers], [['0 7', 'Walls 1'], []], 'a file as a block: no second layer');
  same(blocks(doc), ['Chair: 0', 'Room: Walls, Walls Chair'], 'its objects are on the layer and use the block of this drawing');
}
{
  const doc = here(), { r } = bring(doc, other, { whole: 'Room.dwg' }, 'rename');
  same(blocks(doc), ['Chair: 0', 'CHAIR (2): Walls, 0', 'Room: Walls, Walls CHAIR (2)'], 'the other answer: its own block comes in under a new name');
  same([...r.renamed], [['CHAIR', 'CHAIR (2)']], 'and that is said');
}
{
  const doc = here(), { plan, r } = bring(doc, { ...other, entities: [line('0')] }, { whole: 'chair.dxf' }, 'keep');
  same([plan.clashes, r.name, blocks(doc)], [['chair'], 'Chair', ['Chair: 0']], 'a file named as a block here');
}
{
  const doc = here(), { r } = bring(doc, other, { block: 'CHAIR' }, 'keep');
  same([r.name, blocks(doc)], ['Chair', ['Chair: 0']], 'one block of a file: the one to place is this drawing\'s');
}
{
  const doc = here();
  let r;
  doc.change('PASTE', () => { r = pasteClip(doc, { entities: other.entities, blocks: other.blocks, layers: other.layers, units: '' }, 5, 0); });
  same([layers(doc), r.layers, blocks(doc)], [['0 7', 'Walls 1'], [], ['Chair: 0']], 'a paste: no second layer or block');
  same(doc.all().map((e) => [e.type, e.layer, e.block].filter(Boolean)), [['line', 'Walls'], ['insert', 'Walls', 'Chair']], 'the pasted objects are on the layer and use the block of this drawing');
  same([...r.renamed], [], 'and no block is reported as renamed');
  const names = readDwg(saveDwg(doc, { version: '2018' }).bytes).tables.layers.map((l) => l.name).sort();
  same(names, ['0', 'Walls'], 'a DWG of it has the one layer');
}

{
  const doc = here(), file = { ...other, entities: [line('WALLS'), insert('SEAT', 'walls')], blocks: [block('SEAT', line('WALLS'))] };
  const { r } = bring(doc, file, { whole: 'Room.dwg' }, 'rename');
  same([r.copied, [...r.renamed]], [2, []], 'a Library file, the first time');
  for (const whole of ['Room.dwg', 'ROOM.dwg']) { const p = clashPolicy(doc, file, { whole }); same([p.plan.clashes.length, p.onClash], [2, 'keep'], 'again, as ' + whole + ': its definitions are here already, so no question'); }
  doc.change('BEDIT', () => doc.defineBlock(block('SEAT', line('0', 9))));
  same(clashPolicy(doc, file, { whole: 'Room.dwg' }).onClash, null, 'a definition that was changed since is asked about');
}
{
  const doc = here(); doc.change('BLOCK', () => doc.defineBlock(block('Chair (2)', line('0'))));
  const { r } = bring(doc, { ...other, blocks: [block('CHAIR', insert('chair (3)')), block('chair (3)', line('0'))] }, { whole: 'Room.dwg' }, 'rename');
  same([...r.renamed], [['CHAIR', 'CHAIR (4)']], 'a new name is one that neither drawing has in any capitals');
}
{
  const doc = here(), { r } = bring(doc, { entities: [insert('Desk')], blocks: [block('Desk', line('0'))], layers: [], meta: {} }, { whole: 'DESK.dxf' }, 'rename');
  same([r.name, blocks(doc)], ['DESK (2)', ['Chair: 0', 'Desk: 0', 'DESK (2): 0 Desk']], 'a file with a block of its own name');
}

for (const whole of ['chair.dwg', 'Chair.dwg']) {
  const doc = new Doc(); doc.change('BLOCK', () => doc.defineBlock(block('Table', line('0'))));
  const src = { entities: [insert('Chair'), insert('Table'), line('0')], blocks: [block('Chair', line('0')), block('Table', line('0'))], layers: [], meta: {} };
  const { r } = bring(doc, src, { whole }, 'keep');
  same([r.name.toLowerCase(), doc.blocks.get(r.name).entities.length], ['chair (2)', 3], whole + ' with a block of that name in it, and a clash that is kept: the whole file is placed');
}
for (const whole of ['chair.dwg', 'Chair.dwg']) {
  const doc = new Doc(), src = { entities: [insert('Chair'), line('0')], blocks: [block('Chair', line('0'))], layers: [], meta: {} };
  const first = bring(doc, src, { whole }, 'keep').r.name, again = clashPolicy(doc, src, { whole }), second = bring(doc, src, { whole }, 'keep').r.name;
  same([first.toLowerCase(), again.onClash, second === first, blocks(doc).length], ['chair (2)', 'keep', true, 2], whole + ' with a block of that name in it, inserted twice: the file both times, no question and no third block');
  const other2 = new Doc(); other2.change('BLOCK', () => other2.defineBlock(block('Chair', line('0', 9))));
  same([bring(other2, src, { whole }, 'rename').r.name.toLowerCase(), blocks(other2).length], ['chair (3)', 3], whole + ' beside another Chair, both kept');
}
for (const paste of [false, true]) {
  const doc = new Doc(); doc.addLayer({ name: 'walls' }); doc.change('BLOCK', () => doc.defineBlock(block('chair', line('0'))));
  const src = { entities: [line('Walls'), line('WALLS'), insert('Chair'), insert('CHAIR')], blocks: [block('Chair', line('0')), block('CHAIR', line('0'), line('0'))], layers: [{ name: 'Walls', color: 5 }, { name: 'WALLS', color: 3 }], meta: {}, units: '' };
  if (paste) doc.change('PASTE', () => pasteClip(doc, src, 5, 0)); else bring(doc, src, { whole: 'Two.dxf' }, 'keep');
  same([layers(doc), blocks(doc).slice(0, 3)], [['0 7', 'walls 7', 'Walls 5', 'WALLS 3'], ['chair: 0', 'Chair: 0', 'CHAIR: 0, 0']], (paste ? 'a paste' : 'a file') + ' with two spellings, and a third one here: none is merged');
}

// ---- what stays as it was ---------------------------------------------------------------------------------------------------------
{
  const doc = here(), src = { ...other, entities: [line('Walls'), line('WALLS'), insert('Chair'), insert('CHAIR')], blocks: [block('Chair', line('0')), ...other.blocks], layers: [{ name: 'Walls', color: 5 }, { name: 'WALLS', color: 3 }] };
  bring(doc, src, { whole: 'Two.dxf' }, 'keep');
  same([layers(doc), blocks(doc)], [['0 7', 'Walls 1', 'WALLS 3'], ['Chair: 0', 'CHAIR: WALLS, 0', 'Two: Walls, WALLS, 0 Chair, 0 CHAIR']], 'two names that the other drawing keeps apart stay apart');
}
{
  const doc = new Doc(), { r } = bring(doc, { entities: [insert('Desk'), insert('DESK')], blocks: [block('Desk', line('0')), block('DESK', line('0'), line('0'))], layers: [], meta: {} }, { whole: 'Two.dxf' }, 'rename');
  same([[...r.renamed], blocks(doc)], [[], ['Desk: 0', 'DESK: 0, 0', 'Two: 0 Desk, 0 DESK']], 'so do two such blocks that are new here');
}
{
  const doc = here(), { r } = bring(doc, { entities: [line('Roof')], blocks: [], layers: [{ name: 'Roof', color: 6 }], meta: {} }, { whole: 'Roof.dxf' }, 'keep');
  same([layers(doc), r.layers], [['0 7', 'Walls 1', 'Roof 6'], ['Roof']], 'a layer this drawing does not have comes along with its color');
}
{
  const doc = new Doc(); doc.addLayer({ name: 'Straße', color: 2 });
  bring(doc, { entities: [line('STRASSE')], blocks: [], layers: [{ name: 'STRASSE', color: 4 }], meta: {} }, { whole: 'Map.dxf' }, 'keep');
  same(layers(doc), ['0 7', 'Straße 2', 'STRASSE 4'], 'only capitals count: another way of writing a word is another name');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
