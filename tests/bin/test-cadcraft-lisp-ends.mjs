#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-lisp-ends.mjs — a routine's next (command …) after one that still asks: TEXT, POINT and EXPLODE end by themselves, a FILLET
 * that was only given a radius ends when the next command starts, and LAYER, LINETYPE and DIMSTYLE with answers ask on the command line
 * (lisp/host-cad.js onceDone, goesOn). Before, the next command's name went into the text, or stopped the routine.
 * Usage: node bin/test-cadcraft-lisp-ends.mjs        (npm test; or node tests/bin/test-cadcraft-lisp-ends.mjs from the clone)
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
for (const m of ['cmdline-cmds.js', 'layerline-cmd.js']) await load(m);
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
/** A drawing with one line, run the routine, and say what it made: [error, objects, what still runs]. */
async function run(text) {
  const doc = new Doc(), said = []; let asked = 0;
  doc.change('X', () => { doc.defineBlock({ name: 'Door', base: { x: 0, y: 0 }, entities: [{ type: 'circle', cx: 0, cy: 0, r: 1, layer: '0' }, { type: 'circle', cx: 5, cy: 0, r: 1, layer: '0' }] }); doc.add({ type: 'line', x1: 0, y1: 0, x2: 9, y2: 0, layer: '0' }); doc.add({ type: 'insert', block: 'Door', x: 50, y: 50, sx: 1, sy: 1, rot: 0, layer: '0' }); });
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, layerManager: async () => { asked++; }, linetypeManager: async () => { asked++; }, settings: {} };
  const eng = new Cmd.Engine(doc, host), had = new Set(doc.all().map((e) => e.id));
  const job = installLisp.ctx.runHidden(eng, '_LISPEVAL', text, { kind: 'eval', text });
  const open = await Promise.race([job.then(() => ''), new Promise((r) => setTimeout(() => r(eng.expects), 400))]);
  const r = { doc, asked, open, error: said.find((s) => /; error:/.test(s)) || '', cancel: said.includes('*Cancel*'), made: doc.all().filter((e) => !had.has(e.id)).map((e) => (e.type === 'text' ? 'text ' + e.s : e.type)) };
  if (open) { eng.escape(); await job; }
  return r;
}
const NEXT = ' (command "_.CIRCLE" "0,0" "2")';
async function goes(what, text, made) { const r = await run(text + NEXT); same([r.error, r.made, r.open, r.cancel], ['', [...made, 'circle'], '', false], what); return r; }

await goes('TEXT with its text last', '(command "_.TEXT" "0,0" "2.5" "0" "Hello")', ['text Hello']);
await goes('TEXT, Justify, with numbers', '(command "_.TEXT" "_J" "_MC" \'(0.0 0.0) 2.5 0 "Hello")', ['text Hello']);
await goes('TEXT with a last Enter, as before', '(command "_.TEXT" "0,0" "2.5" "0" "Hello" "")', ['text Hello']);
await goes('TEXT with two lines in one call, as before', '(command "_.TEXT" "0,0" "2.5" "0" "Hello" "you" "")', ['text Hello', 'text you']);
await goes('TEXT in a loop', '(foreach s (list "A" "LINE" "C") (command "_.TEXT" "0,0" "2.5" "0" s))', ['text A', 'text LINE', 'text C']);
await goes('command-s with TEXT', '(command-s "_.TEXT" "0,0" "2.5" "0" "Hello")', ['text Hello']);
await goes('POINT', '(command "_.POINT" "1,1")', ['point']);
await goes('POINT with a last Enter, as before', '(command "_.POINT" "1,1" "")', ['point']);
await goes('EXPLODE with an entity name', '(command "_.EXPLODE" (entlast))', ['circle', 'circle']);
await goes('EXPLODE with a last Enter, as before', '(command "_.EXPLODE" (entlast) "")', ['circle', 'circle']);
for (const [c, a] of [['FILLET', '"_R" "1"'], ['CHAMFER', '"_D" "1" "1"'], ['-DIMSTYLE', '"_R" "Standard"'], ['DIMSTYLE', '"_R" "Standard"']]) await goes(c + ' with a setting only', `(command "_.${c}" ${a})`, []);
{
  const r = await goes('LAYER with its answers', '(command "_.LAYER" "_M" "Walls" "_C" "3" "" "")', []);
  same([r.doc.layers.get('Walls')?.color, r.doc.current.layer, r.asked], [3, 'Walls', 0], 'the layer is made and current, and no window opened');
  const q = await goes('LINETYPE with its answers', '(command "_.LINETYPE" "_S" "HIDDEN" "")', []); same([q.doc.current.linetype, q.asked], ['HIDDEN', 0], 'the linetype is current');
  same((await run('(command "LAYER")')).asked, 1, 'LAYER alone still opens its window');
}
{   // LINETYPE Load: nothing becomes current, and the routine goes on
  const q = await goes('LINETYPE Load', '(command "_.LINETYPE" "_L" "HIDDEN" "acad.lin" "")', []); same([q.doc.current.linetype ?? null, q.asked], [null, 0], 'Load leaves the current linetype');
  const r = await goes('LINETYPE Load, then Set', '(command "_.-LINETYPE" "_L" "HIDDEN,CENTER" "acad.lin" "_S" "CENTER" "")', []); same(r.doc.current.linetype, 'CENTER', 'Set after Load');
}
{   // what a routine does between two calls is not what the command made
  const set = ' (setvar "CLAYER" "0") (entmake (list (cons 0 "POINT") (list 10 7.0 7.0 0.0))) ';
  await goes('TEXT over three calls', `(command "_.TEXT" "0,0" "2.5")${set}(command "0") (command "Hello")`, ['point', 'text Hello']);
  for (const [c, first] of [['MOVE', '(entnext) "" "0,0"'], ['LINE', '"0,0"'], ['LINE', '"0,0" "1,1"'], ['FILLET', '"_R" "1" "5,0"'], ['COPY', '(entnext) "" "0,0" "5,5"']]) { const r = await run(`(command "_.${c}" ${first})${set}${NEXT}`); same(/; error:/.test(r.error), true, `${c} ${first}, then another command: still an error, nothing dropped in silence`); }
  const r = await run('(command "_.DTEXT" "0,0" "2.5" "0" "Hello") (command "you" "")'); same([r.error, r.made], ['', ['text Hello', 'text you']], 'DTEXT goes on until an Enter, as before');
}
{   // what still waits, and what is still refused
  let r = await run('(command "_.TEXT" "0,0" "2.5" "0")'); same([r.error, r.made], ['', []], 'TEXT with no text yet makes none');
  r = await run('(command "_.LINE" "0,0")'); same([r.error, r.made], ['', []], 'LINE with one point makes none');
  r = await run('(command "_.LINE" "0,0" "1,1") (command "2,2" "")'); same([r.error, r.made, r.open], ['', ['line', 'line'], ''], 'the next (command …) may go on with the same LINE');
  r = await run('(command "_.LINE" "0,0" "1,1" "2,0") (command "_U" "")'); same([r.error, r.made.length, r.open], ['', 1, ''], 'U while LINE asks takes back its last point');
  r = await run('(command "_.LINE" "0,0" "1,1" "2,0") (command "_Close")'); same([r.error, r.made.length, r.open], ['', 3, ''], 'an option of the open command is its answer');
  r = await run('(command "_.CIRCLE" "0,0") (command "_.LINE" "0,0" "1,1" "")'); same([/LINE/.test(r.error), r.made], [true, []], 'a command that has done nothing yet still refuses a wrong answer');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
