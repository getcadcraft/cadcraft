#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-new-names.mjs — a new block, or a new name for one, that the drawing already has in other capitals: `CHAIR` is the block Chair
 * (BLOCK, WBLOCK, RENAME, BCONVERT). A file cannot hold both. And findLayer, which the Layers panel asks before it makes a layer.
 * Usage: node bin/test-cadcraft-new-names.mjs        (npm test; or node tests/bin/test-cadcraft-new-names.mjs from the clone)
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
const Cmd = await load('commands.js');
await load('cmdline-cmds.js');
const { renameBlock } = await load('layertools.js');
const { findBlock } = await load('draft-small.js');
const { findLayer } = await load('layermove.js');
const { freeBlockName } = await load('blockmatch.js');
const { sessionFor } = await load('lisp/session.js');
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };

const line = (n = 1) => ({ type: 'line', layer: '0', color: null, x1: 0, y1: 0, x2: n, y2: n });
/** A drawing with the blocks Chair (one line, placed once) and Desk, the layer Walls, and two lines. */
function drawing() {
  const doc = new Doc();
  doc.addLayer({ name: 'Walls', color: 1 });
  doc.change('BLOCK', () => {
    doc.defineBlock({ name: 'Chair', base: { x: 0, y: 0 }, entities: [line()] }); doc.defineBlock({ name: 'Desk', base: { x: 0, y: 0 }, entities: [line()] });
    doc.add({ type: 'insert', layer: '0', color: null, block: 'Chair', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }); doc.add(line(5)); doc.add(line(6));
  });
  return doc;
}
const blocks = (doc) => [...doc.blocks.values()].map((b) => b.name + ' ' + b.entities.length);
const placed = (doc) => doc.all().filter((e) => e.type === 'insert').map((e) => e.block);
/** Type a command as a LISP routine does, with what it prints. */
async function type(code) {
  const doc = drawing(), said = [], host = { cursor: { x: 0, y: 0 }, selection: new Set(), print(s) { said.push(String(s)); }, prompt(s) { said.push(String(s?.text ?? s ?? '')); }, preview() {}, setSelection(s) { this.selection = s; }, settings: {} };
  const r = await sessionFor(new Cmd.Engine(doc, host), { lookup: Cmd.lookup }).evalText(code);
  return { doc, error: r.ok ? '' : String(r.error), said: said.join('\n') };
}
const LAST = '(setq e (entlast)) ';

// ---- BLOCK -----------------------------------------------------------------------------------------------------------------------
let r = await type(LAST + '(command "_.BLOCK" "CHAIR" "_Y" "0,0" e "")');
same([r.error, blocks(r.doc), placed(r.doc)], ['', ['Chair 1', 'Desk 1'], ['Chair', 'Chair']], 'CHAIR, Yes: the block Chair gets the new objects');
same(/Chair.* already exists/.test(r.said), true, 'and the question names it as the drawing does');
same(r.doc.blocks.get('Chair').entities[0].x2, 6, 'its content is the new one');
r = await type(LAST + '(command "_.BLOCK" "CHAIR" "_N" "Stool" "0,0" e "")');
same(blocks(r.doc), ['Chair 1', 'Desk 1', 'Stool 1'], 'CHAIR, No: another name is asked for');
r = await type(LAST + '(command "_.BLOCK" "Stool" "0,0" e "")');
same(blocks(r.doc), ['Chair 1', 'Desk 1', 'Stool 1'], 'a name the drawing does not have: no question');

// ---- RENAME ----------------------------------------------------------------------------------------------------------------------
let doc = drawing();
same([!!renameBlock(doc, 'Chair', 'DESK').error, blocks(doc)], [true, ['Chair 1', 'Desk 1']], 'a block cannot take the name of another one in other capitals');
same([renameBlock(doc, 'Chair', 'CHAIR'), blocks(doc).sort(), placed(doc)], [true, ['CHAIR 1', 'Desk 1'], ['CHAIR']], 'its own name can be written in capitals');
r = await type('(command "_.RENAME" "_B" "chair" "DESK")');
same(blocks(r.doc), ['Chair 1', 'Desk 1'], 'RENAME typed');

// ---- the two that look a name up ---------------------------------------------------------------------------------------------------
doc = drawing();
same([findBlock(doc, 'CHAIR'), findBlock(doc, 'Stool'), findLayer(doc, ' walls '), findLayer(doc, 'Roof')], ['Chair', null, 'Walls', null], 'the name the drawing has, or none');
doc.addLayer({ name: 'WALLS', color: 3 }); doc.addLayer({ name: 'Straße' }); doc.change('BLOCK', () => doc.defineBlock({ name: 'CHAIR', base: { x: 0, y: 0 }, entities: [line()] }));
same([findLayer(doc, 'WALLS'), findLayer(doc, 'Walls'), findBlock(doc, 'CHAIR'), findBlock(doc, 'Chair')], ['WALLS', 'Walls', 'CHAIR', 'Chair'], 'a drawing that has both: the one asked for');
same([findLayer(doc, 'STRASSE'), findLayer(doc, 'STRAßE')], [null, 'Straße'], 'only capitals count: another way of writing a word is another name');
doc.change('BLOCK', () => doc.defineBlock({ name: 'BLOCK1', base: { x: 0, y: 0 }, entities: [line()] }));
same(freeBlockName(doc), 'Block2', 'a name the app makes up is free in any capitals');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
