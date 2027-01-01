#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-lisp-names.mjs — a LISP routine, or CLAYER typed, that names a layer or a block in other capitals than the drawing: it means the
 * one the drawing has, as tblsearch, -LAYER and -INSERT take it (lisp/dxflist.js ownName).
 * Usage: node bin/test-cadcraft-lisp-names.mjs        (npm test; or node tests/bin/test-cadcraft-lisp-names.mjs from the clone)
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
const { sessionFor } = await load('lisp/session.js');
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };

/** Run LISP in a drawing with the layers Walls and Doors and the block Chair. */
async function run(code) {
  const doc = new Doc();
  doc.addLayer({ name: 'Walls', color: 1 }); doc.addLayer({ name: 'Doors', color: 2 });
  doc.change('BLOCK', () => doc.defineBlock({ name: 'Chair', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: '0', x1: 0, y1: 0, x2: 1, y2: 1 }] }));
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print() {}, prompt() {}, preview() {}, setSelection(s) { this.selection = s; }, settings: {} };
  const engine = new Cmd.Engine(doc, host), r = await sessionFor(engine, { lookup: Cmd.lookup }).evalText(code);
  return { doc, engine, error: r.ok ? '' : String(r.error), layers: [...doc.layers.values()].map((l) => l.name + ' ' + l.color), blocks: [...doc.blocks.keys()], objects: doc.all().map((e) => [e.type, e.layer, e.block].filter((x) => x !== undefined)), current: doc.current.layer };
}
const LAYERS = ['0 7', 'Walls 1', 'Doors 2'];
const LINE = (layer) => `(entmake (list (cons 0 "LINE") (cons 8 "${layer}") (list 10 0.0 0.0 0.0) (list 11 5.0 5.0 0.0)))`;
const VLA = '(vl-load-com) (setq d (vla-get-activedocument (vlax-get-acad-object)) ms (vla-get-modelspace d) ls (vla-get-layers d)) ';

let r = await run('(if (tblsearch "LAYER" "WALLS") (setvar "CLAYER" "WALLS"))');
same([r.error, r.current, r.layers], ['', 'Walls', LAYERS], 'a layer that tblsearch finds can be made current');
r = await run('(setvar "CLAYER" "NOWHERE")');
same([r.error !== '', r.current], [true, '0'], 'a layer the drawing does not have is still refused');
r = await run('(command "_.CLAYER" "walls")');
same(r.current, 'Walls', 'CLAYER typed');
r = await run(LINE('WALLS'));
same([r.objects, r.layers], [[['line', 'Walls']], LAYERS], 'entmake draws on the layer of the drawing');
r = await run(LINE('Roof'));
same([r.objects, r.layers.length], [[['line', 'Roof']], 4], 'and makes one it does not have, as before');
r = await run(LINE('0') + ' (setq e (entget (entlast))) (entmod (subst (cons 8 "doors") (assoc 8 e) e))');
same([r.objects, r.layers], [[['line', 'Doors']], LAYERS], 'entmod moves it to the layer of the drawing');
r = await run('(entmake (list (cons 0 "INSERT") (cons 2 "CHAIR") (list 10 0.0 0.0 0.0)))');
same([r.error, r.objects], ['', [['insert', '0', 'Chair']]], 'entmake places the block');
r = await run('(entmake (list (cons 0 "INSERT") (cons 2 "TABLE") (list 10 0.0 0.0 0.0)))');
same(r.objects, [], 'but not one the drawing does not have');
r = await run('(entmake (list (cons 0 "LAYER") (cons 100 "AcDbSymbolTableRecord") (cons 100 "AcDbLayerTableRecord") (cons 2 "WALLS") (cons 70 0) (cons 62 3)))');
same(r.layers, ['0 7', 'Walls 3', 'Doors 2'], 'entmake of such a layer makes no second one');
r = await run('(entmake (list (cons 0 "BLOCK") (cons 2 "CHAIR") (cons 70 0) (list 10 0.0 0.0 0.0))) ' + LINE('0') + LINE('0') + ' (entmake (list (cons 0 "ENDBLK")))');
same([r.blocks, r.doc.blocks.get('Chair').entities.length], [['Chair'], 2], 'nor does entmake of a block: it gives the block its new content');
r = await run(VLA + '(vla-insertblock ms (vlax-3d-point 0 0 0) "CHAIR" 1 1 1 0)');
same([r.error, r.objects], ['', [['insert', '0', 'Chair']]], 'vla-InsertBlock');
r = await run(VLA + LINE('0') + ' (vla-put-layer (vlax-ename->vla-object (entlast)) "WALLS")');
same([r.objects, r.layers], [[['line', 'Walls']], LAYERS], 'vla-put-Layer');
r = await run(VLA + '(vla-put-color (vla-add ls "WALLS") 5)');
same([r.error, r.layers], ['', ['0 7', 'Walls 5', 'Doors 2']], 'vla-Add of a layer gives the one there is');
r = await run(VLA + '(vla-put-name (vla-item ls "Walls") "DOORS")');
same([r.error !== '', r.layers], [true, LAYERS], 'a layer cannot take the name of another one in other capitals');
r = await run(VLA + LINE('Walls') + ' (vla-put-name (vla-item ls "Walls") "WALLS")');
same([r.error, r.layers, r.objects], ['', ['0 7', 'WALLS 1', 'Doors 2'], [['line', 'WALLS']]], 'but its own name can be written in capitals');
r = await run(VLA + '(entmake (list (cons 0 "INSERT") (cons 2 "Chair") (list 10 0.0 0.0 0.0))) (vla-put-name (vla-item (vla-get-blocks d) "Chair") "CHAIR")');
same([r.error, r.blocks, r.objects], ['', ['CHAIR'], [['insert', '0', 'CHAIR']]], 'and so can the name of a block');
r = await run(VLA + '(vla-add (vla-get-blocks d) (vlax-3d-point 0 0 0) "Desk") (vla-put-name (vla-item (vla-get-blocks d) "Desk") "CHAIR")');
same([r.error !== '', r.blocks.sort()], [true, ['Chair', 'Desk']], 'which cannot take the name of another block either');
r = await run('(command "_.-LAYER" "_M" "Straße" "" "_S" "0" "") ' + LINE('STRASSE'));
same(r.objects, [["line", 'STRASSE']], 'ß and SS are different letters');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
