#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-layer-purge-lines.mjs — the -LAYER and -PURGE lines of LISP routines and scripts (layerline-cmd.js, purge-line.js).
 * Usage: node bin/test-cadcraft-layer-purge-lines.mjs        (npm test; or node tests/bin/test-cadcraft-layer-purge-lines.mjs from the clone)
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
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await load('layerline-cmd.js');
const { runInput } = await load('agents.js');
/** Layer 0 (current), Walls with a line on it, Old and Older empty; the blocks Door (used), Spare and Extra (not); an unused text style. */
function start() {
  const doc = new Doc(), said = [];
  doc.change('x', () => {
    for (const name of ['Walls', 'Old', 'Older']) doc.addLayer({ name, color: 3 });
    for (const name of ['Door', 'Spare', 'Extra']) doc.defineBlock({ name, base: { x: 0, y: 0 }, entities: [{ type: 'line', x1: 0, y1: 0, x2: 1, y2: 0, layer: '0' }] });
    doc.add({ type: 'line', x1: 0, y1: 0, x2: 9, y2: 0, layer: 'Walls' });
    doc.add({ type: 'insert', block: 'Door', x: 0, y: 0, sx: 1, sy: 1, rot: 0, layer: '0' });
    doc.setStyle('textStyles', 'Spare text', { name: 'Spare text', font: 'romans.shx' });
  });
  const host = { windows: 0, cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, view: { scale: 1 }, purgeDialog() { this.windows++; } };
  return { doc, said, host, eng: new Cmd.Engine(doc, host) };
}
const LINE = ' (command "_.LINE" "0,5" "9,5" "")';
/** Run a routine; its last line draws one, so a command that took too few or too many answers shows. */
async function lisp(code, h = start()) {
  const n = h.doc.all().length; h.said.length = 0;
  await installLisp.ctx.runHidden(h.eng, '_LISPEVAL', code + LINE, { kind: 'eval', text: code + LINE }); await wait(5);
  h.fine = h.doc.all().length === n + 1 && !h.eng.running && !h.said.some((s) => /; error/.test(s));
  return h;
}
const script = async (input, h = start()) => { h.r = await runInput(h.eng, h.doc, h.host, input, { capture: () => () => {} }); await wait(5); return h; };
const typed = async (answers, h = start()) => { for (const a of answers) { h.eng.text(a); await wait(3); } h.ask = h.eng.running ? h.eng.promptText() : ''; if (h.ask) { h.eng.escape(); await wait(2); } return h; };
const layers = (h) => [...h.doc.layers.keys()], blocks = (h) => [...h.doc.blocks.keys()], off = (h) => [...h.doc.layers.values()].filter((l) => !l.on).map((l) => l.name);

// -LAYER
{ const h = await lisp('(command "_.-LAYER" "_S" "0" "_OFF" "*" "_N" "")'); same([h.fine, off(h)], [true, ['Walls', 'Old', 'Older']], 'OFF * and No: all but the current layer'); }
{ const h = await lisp('(command "_.-LAYER" "_OFF" "*" "_Y" "")'); same([h.fine, off(h)], [true, ['0', 'Walls', 'Old', 'Older']], 'OFF * and Yes: all of them'); }
{ const h = await lisp('(command "_.-LAYER" "_OFF" "Old" "_ON" "Older" "")'); same([h.fine, off(h)], [true, ['Old']], 'OFF of another layer asks nothing'); }
{ const h = await typed(['-LAYER', 'OFF', '', '', '']); same([off(h), h.ask, h.said.some((s) => s.includes('"0" is the current layer'))], [[], '', false], 'typed: Enter at the question keeps the current layer on'); }
{ const h = await typed(['-LAYER', 'OFF', '']); same(h.ask.includes('"0" is the current layer'), true, 'and the question names it'); }
{ const h = await lisp('(command "_.-LAYER" "_C" "_T" "255,128,0" "Old" "_C" "_red" "Older" "_C" "10,20,30" "Walls" "")'); same([h.fine, ...['Old', 'Older', 'Walls'].map((n) => h.doc.layers.get(n).color)], [true, '#ff8000', 1, '#0a141e'], 'colors: Truecolor, a name, r,g,b'); }
{ const h = await lisp('(command "_.-LAYER" "_P" "_N" "Old,Older" "_P" "_P" "Older" "")'); same([h.fine, h.doc.layers.get('Old').plot, h.doc.layers.get('Older').plot, h.doc.layers.get('Walls').plot], [true, false, true, true], 'Plot: no and yes'); }
{ const h = await lisp('(command "_.-LAYER" "_M" "New one" "_C" "5" "" "_L" "Continuous" "" "")'); same([h.fine, h.doc.current.layer, h.doc.layers.get('New one').color], [true, 'New one', 5], 'Make, Color and Ltype go on as before'); }

{   // routines and scripts that give no Yes or No: all of it goes off, as before, and what follows is not taken as the answer
  const h = await lisp('(command "_.-LAYER" "_OFF" "*" "")'); same([h.fine, off(h).length], [true, 4], 'LISP: OFF * alone');
  const g = await lisp('(command "_.-LAYER" "_OFF" "0" "_S" "Walls" "")'); same([g.fine, off(g), g.doc.current.layer], [true, ['0'], 'Walls'], 'LISP: OFF 0, then Set');
  const n = await lisp('(command "_.-LAYER" "_OFF" "0" "_N" "Fresh" "")'); same([n.fine, off(n), n.doc.layers.has('Fresh')], [true, ['0'], true], 'LISP: OFF 0, then New and a name');
  const o = await lisp('(command "_.-LAYER" "_OFF" "0" "_N" "_S" "Walls" "")'); same([o.fine, off(o), o.doc.current.layer], [true, [], 'Walls'], 'LISP: OFF 0, No, then Set');
  const s = await script('-LAYER\nOFF\n*\n\nLINE\n0,5\n9,5\n\n'); same([off(s).length, s.doc.all().length, s.r.waiting], [4, 3, null], 'a script: OFF * alone');
  const y = await script('-LAYER OFF * Y \nLINE 0,5 9,5 \n'); same([off(y).length, y.doc.all().length, y.r.waiting], [4, 3, null], 'a script: OFF * Y');
  const w = await script('-LAYER OFF * ON Walls S Walls \nLINE 0,5 9,5 \n'); same([off(w), w.doc.current.layer, w.doc.all().length], [['0', 'Old', 'Older'], 'Walls', 3], 'a script: OFF *, ON, Set');
  const a = start(); a.doc.setLayer('0', { on: false }); await typed(['-LAYER', 'OFF', '0', ''], a); same([off(a), a.ask], [['0'], ''], 'the current layer already off: no question');
}

// -PURGE in routines
{ const h = await lisp('(command "_.-PURGE" "_LA" "*" "_N")'); same([h.fine, layers(h), blocks(h)], [true, ['0', 'Walls'], ['Door', 'Spare', 'Extra']], 'layers only'); h.eng.run('U'); await wait(5); h.eng.run('U'); await wait(5); same(layers(h), ['0', 'Walls', 'Old', 'Older'], 'undo brings them back'); }
{ const h = await lisp('(command "_.-PURGE" "_LA" "Old" "_Y" "_Y")'); same([h.fine, layers(h)], [true, ['0', 'Walls', 'Older']], 'one name, asked and answered Yes'); }
{ const h = await lisp('(command "_.-PURGE" "_LA" "old*" "_Y" "_N" "_Y")'); same([h.fine, layers(h)], [true, ['0', 'Walls', 'Old']], 'two names, No and Yes; small letters find them'); }
{ const h = await lisp('(command "_.-PURGE" "_B" "Sp*" "_N")'); same([h.fine, blocks(h), layers(h).length], [true, ['Door', 'Extra'], 4], 'blocks by name'); }
{ const h = await lisp('(command "_.-PURGE" "_A" "" "_N")'); same([h.fine, blocks(h), layers(h), h.doc.textStyles.has('Spare text')], [true, ['Door'], ['0', 'Walls'], false], 'All, with Enter for every name'); }
{ const h = await lisp('(command "_.PURGE" "_A" "*" "_N")'); same([h.fine, blocks(h), h.host.windows], [true, ['Door'], 0], 'PURGE in a routine: the same, and no window'); }
{ const h = await lisp('(command "_.-PURGE" "_R" "*" "_N")'); same([h.fine, blocks(h).length, h.said.some((s) => s.startsWith('Nothing to purge'))], [true, 3, true], 'a kind CadCraft keeps nothing of'); }
{ const h = await lisp('(command "_.-PURGE")'); same([h.fine, blocks(h), layers(h).length], [true, ['Door'], 4], 'alone: unused blocks, no questions, as before'); }
{ const h = await lisp('(repeat 3 (command "_.-PURGE" "_A" "*" "_N"))'); same([h.fine, blocks(h)], [true, ['Door']], 'three times over, as routines do'); }

// scripts
{ const h = await script('-PURGE LA * N\nLINE 0,5 9,5 \n'); same([layers(h), h.doc.all().length, h.r.waiting], [['0', 'Walls'], 3, null], 'a script, all on one line'); }
{ const h = await script('-PURGE\nA\n*\nN\nLINE\n0,5\n9,5\n\n'); same([layers(h), blocks(h), h.doc.all().length, h.r.waiting], [['0', 'Walls'], ['Door'], 3, null], 'a script, an answer on each line'); }
{ const h = await script('-PURGE\nL\n0,5\n9,5\n\n'); same([layers(h).length, blocks(h), h.doc.all().length], [4, ['Door'], 3], 'a script that draws a line next: blocks only, and the line'); }
{ const h = await script(['-PURGE', 'LA', '*', 'N']); same([layers(h), h.eng.ahead ?? null], [['0', 'Walls'], null], 'answers as a list; nothing is left behind'); }
{ const h = await script('-PURGE'); same([blocks(h), layers(h).length], [['Door'], 4], 'a script with -PURGE alone'); }

{ const h = await script('-PURGE A  N'); same([layers(h), blocks(h)], [['0', 'Walls'], ['Door']], 'a script: two spaces for every name'); }
{ const h = await script('-PURGE\nLA * N\nLINE 0,5 9,5 \n'); same([layers(h), h.doc.all().length], [['0', 'Walls'], 3], 'a script: the answers on the next line'); }
{ const h = start(); h.doc.addLayer({ name: 'My layer' }); await script('-PURGE LA "My layer" N', h); same(layers(h), ['0', 'Walls', 'Old', 'Older'], 'a script: a name in quotes'); }
{   // -PURGE, then BLOCK on a name there is: redefine it
  const h = await lisp('(command "_.LINE" "20,0" "22,0" "") (command "_.-PURGE" "_B" "Door" "_Y" "20,0" (entlast) "")'); same([blocks(h), h.doc.blocks.get('Door').entities.length, h.doc.blocks.get('Door').entities[0].x2], [['Door'], 1, 22], 'LISP: -PURGE, then BLOCK with a point');
}
{ const h = start(); h.eng.ahead = () => []; await typed(['PURGE'], h); same([blocks(h), h.host.windows], [['Door'], 0], 'PURGE in a toolbar button: no window, as the Help says'); }

// typed by a person
{ const h = await typed(['-PURGE']); same([blocks(h), h.ask], [['Door'], ''], '-PURGE asks nothing'); }
{ const h = await typed(['PURGE']); same([blocks(h).length, h.host.windows], [3, 1], 'PURGE opens its list'); }

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
