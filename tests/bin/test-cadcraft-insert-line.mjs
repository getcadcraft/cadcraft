#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-insert-line.mjs — -INSERT in a script's order (commands.js placeBlock, line): block name, point, X scale, Y scale, rotation, attributes;
 * INSERT in a LISP routine asks the same. Before, the scale went into the first attribute, or stopped the routine as an unknown command.
 * INSERT typed by a person asks as before.
 * Usage: node bin/test-cadcraft-insert-line.mjs        (npm test; or node tests/bin/test-cadcraft-insert-line.mjs from the clone)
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
const DXF = await load('dxf.js');
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** A drawing with the blocks Desk (no attributes) and Door (the attribute NO, default 1). */
function start() {
  const doc = new Doc(), said = [];
  doc.change('X', () => {
    const line = [{ type: 'line', x1: 0, y1: 0, x2: 1, y2: 0, layer: '0' }];
    doc.defineBlock({ name: 'Desk', base: { x: 0, y: 0 }, entities: line });
    doc.defineBlock({ name: 'Door', base: { x: 0, y: 0 }, entities: line, attdefs: [{ tag: 'NO', prompt: 'Number', def: '1', x: 0, y: 0, h: 1, rot: 0, layer: '0' }] });
  });
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, settings: {} };
  return { doc, said, eng: new Cmd.Engine(doc, host) };
}
/** Each object made: a block as name x y sx sy degrees [attribute], anything else as its type. */
const made = (doc) => doc.all().map((e) => (e.type === 'insert' ? [e.block, e.x, e.y, e.sx, e.sy, Math.round(e.rot * 180 / Math.PI), ...(e.attrs?.NO !== undefined ? [e.attrs.NO] : [])].join(' ') : e.type));
const NEXT = ' (command "_.LINE" "0,0" "1,1" "")';
/** The routine, then a LINE: what was made, and the routine's error. */
async function routine(what, text, want) {
  const h = start();
  await Promise.race([installLisp.ctx.runHidden(h.eng, '_LISPEVAL', text + NEXT, { kind: 'eval', text: text + NEXT }), wait(1500)]);
  same([h.said.find((s) => /; error:/.test(s)) || '', ...made(h.doc)], ['', ...want, 'line'], what);
}
/** Typed answers, one after another. → what was made, and the prompt that is open then ('' = none) */
async function typed(answers, opts, before = () => {}) {
  const h = start(); before(h); h.eng.run(answers[0]); await wait(5);
  for (const a of answers.slice(1)) { h.eng.text(a, opts); await wait(5); }
  const open = h.eng.running ? h.eng.promptText() : '';
  if (h.eng.running) h.eng.escape();
  return [open, ...made(h.doc)];
}

for (const name of ['_.-INSERT', '-insert', '_.INSERT', 'I']) await routine(`${name}: point, scales, rotation`, `(command "${name}" "Desk" "5,6" "2" "3" "90")`, ['Desk 5 6 2 3 90']);
await routine('points and numbers as values', '(command "_.-INSERT" "Desk" (list 5.0 6.0) 2.0 2 45.0)', ['Desk 5 6 2 2 45']);
await routine('Enter takes scale 1, the X factor and no rotation', '(command "_.-INSERT" "Desk" "5,6" "" "" "")', ['Desk 5 6 1 1 0']);
await routine('the Y factor is the X factor at Enter', '(command "_.-INSERT" "Desk" "5,6" "-2" "" "")', ['Desk 5 6 -2 -2 0']);
await routine('the attribute comes last', '(command "_.-INSERT" "Door" "5,6" "1" "1" "0" "12")', ['Door 5 6 1 1 0 12']);
await routine('S before the point: no scale after it', '(command "_.-INSERT" "Door" "_S" "2" "5,6" "90" "12")', ['Door 5 6 2 2 90 12']);
await routine('R before the point: no rotation after it', '(command "_.-INSERT" "Door" "_R" "90" "5,6" "2" "3" "12")', ['Door 5 6 2 3 90 12']);
await routine('S and R before the point', '(command "_.-INSERT" "Door" "_S" "2" "_R" "90" "5,6" "12")', ['Door 5 6 2 2 90 12']);
await routine('a routine that ends at the point, as before', '(command "_.INSERT" "Desk" "5,6")', ['Desk 5 6 1 1 0']);
await routine('the same with command-s', '(command-s "_.-INSERT" "Desk" "5,6")', ['Desk 5 6 1 1 0']);
await routine('and the attribute in a call of its own, as before', '(command "_.INSERT" "Door" "5,6") (command "12")', ['Door 5 6 1 1 0 12']);
await routine('ATTREQ 0: the attributes keep their defaults, unasked', '(setvar "ATTREQ" 0) (command "_.-INSERT" "Door" "5,6" "1" "1" "0")', ['Door 5 6 1 1 0 1']);
await routine('the block is there for entlast', '(command "_.-INSERT" "Desk" "5,6" 2 2 0) (command "_.COPY" (entlast) "" "0,0" "10,0" "")', ['Desk 5 6 2 2 0', 'Desk 15 6 2 2 0']);

same(await typed(['-INSERT', 'Desk', '5,6', '2', '3', '90'], { script: true }), ['', 'Desk 5 6 2 3 90'], '-INSERT in a script');
same(await typed(['_.-INSERT', 'Door', '5,6', '1', '1', '0', '12'], { script: true }), ['', 'Door 5 6 1 1 0 12'], '_.-INSERT in a script, with its attribute');
same(await typed(['-INSERT', 'Desk', '5,6', '0', '2', '', '']), ['', 'Desk 5 6 2 2 0'], 'a scale of 0 is asked again');
same((await typed(['-INSERT', 'Desk', '5,6']))[0].startsWith('Specify X scale factor'), true, '-INSERT asks the X scale factor after the point');
same(await typed(['INSERT', 'Desk', '5,6']), ['', 'Desk 5 6 1 1 0'], 'INSERT typed by a person is placed at the point, as before');
same(await typed(['INSERT', 'Door', 'S', '2', 'R', '90', '5,6', '12']), ['', 'Door 5 6 2 2 90 12'], 'INSERT typed by a person asks the attribute after the point, as before');

{   // the routine's ATTREQ 0 ends with its command
  const h = start(), ATTREQ0 = '(setvar "ATTREQ" 0) (command "_.-INSERT" "Door" "5,6" 1 1 0) (setvar "ATTREQ" 1)';
  await Promise.race([installLisp.ctx.runHidden(h.eng, '_LISPEVAL', ATTREQ0, { kind: 'eval', text: ATTREQ0 }), wait(1500)]);
  h.eng.run('-INSERT'); await wait(5); for (const a of ['Door', '8,6', '1', '1', '0']) { h.eng.text(a); await wait(5); }
  same(/\(NO\)/.test(h.eng.running ? h.eng.promptText() : ''), true, 'after a routine with ATTREQ 0 a person is asked the attribute again'); h.eng.text('12'); await wait(5);
  same(made(h.doc)[1], 'Door 8 6 1 1 0 12', 'and the answer is kept');
  h.eng.text(''); await wait(5); for (const a of ['Desk', '1,1']) { h.eng.text(a); await wait(5); }
  same((h.eng.running ? h.eng.promptText() : '').startsWith('Specify X scale factor'), true, 'Enter repeats -INSERT, not INSERT'); h.eng.escape();
}
{   // a part drawn in inches, in a drawing in millimeters: 1 keeps its real size
  const part = new Doc(); part.change('X', () => { part.meta.units = 'inches'; part.add({ type: 'line', x1: 0, y1: 0, x2: 1, y2: 0, layer: '0' }); });
  const text = DXF.writeDxf(part).text, file = (h) => { h.doc.meta.units = 'millimeters'; h.eng.host.pickDrawing = async () => ({ drawing: DXF.readDxf(text), fileName: 'part.dxf' }); };
  same(await typed(['-INSERT', 'F', '5,6', '1', '1', '0'], undefined, file), ['', 'part 5 6 25.4 25.4 0'], 'a file in inches: scale 1 is its real size');
  same(await typed(['-INSERT', 'F', '5,6', '2', '', ''], undefined, file), ['', 'part 5 6 50.8 50.8 0'], 'and 2 is twice that');
}
{   // a UCS turned 30 degrees: 0 and Enter are the same angle
  const turn = (h) => { h.doc.ucs = { x: 0, y: 0, ang: Math.PI / 6 }; };
  const a = await typed(['-INSERT', 'Desk', '5,0', '1', '1', '0'], undefined, turn), b = await typed(['-INSERT', 'Desk', '5,0', '1', '1', ''], undefined, turn);
  same([a[1].split(' ').pop(), b[1].split(' ').pop()], ['30', '30'], 'rotation in a turned UCS: 0 typed and Enter');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
