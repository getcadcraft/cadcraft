#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-lisp-undo.mjs — a routine that answers UNDO as on the command line: Begin and End, Mark and Back, a number, Auto and Control
 * (lisp/undo-options.js, host-cad.js command), and vla-StartUndoMark / vla-EndUndoMark (vla-host.js). None of them touches what was drawn before.
 * Usage: node bin/test-cadcraft-lisp-undo.mjs        (npm test; or node tests/bin/test-cadcraft-lisp-undo.mjs from the clone)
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
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
/** A drawing with two points, each a step of the person's own. Points and lines are told apart by type. */
function start() {
  const doc = new Doc(), said = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, settings: {} };
  for (const x of [1, 2]) doc.change('USER', () => doc.add({ type: 'point', x, y: 0, layer: '0' }));
  return { doc, said, eng: new Cmd.Engine(doc, host) };
}
const LINE = (n) => `(command "_.LINE" "0,0" "${n},1" "") `;
async function run(text, h = start()) {
  await installLisp.ctx.runHidden(h.eng, '_LISPEVAL', text, { kind: 'eval', text });
  return { ...h, error: h.said.find((s) => /; error:/.test(s)) || '' };
}
const has = (doc) => ['point', 'line'].map((k) => doc.all().filter((e) => e.type === k).length);
/** What the routine leaves, then what one Ctrl+Z leaves. */
async function check(what, text, want, after = [2, 0]) {
  const r = await run(text), now = has(r.doc);
  if (want[1]) r.doc.undo();
  same([r.error, now, has(r.doc)], ['', want, after], what);
}
for (const [a, b] of [['_G', '_E'], ['_Group', '_End'], ['_BE', '_E'], ['_.Begin', '_.End'], ['BEGIN', 'end'], ['_BEG', '_EN']]) await check(`UNDO ${a} … UNDO ${b}`, `(command "_.UNDO" "${a}") ${LINE(1)}${LINE(2)}(command "_.UNDO" "${b}")`, [2, 2]);
await check('the group is one step for U in the routine', `${LINE(1)}(command "_.UNDO" "_BE") ${LINE(2)}${LINE(3)}(command "_.UNDO" "_E") (command "_.U")`, [2, 1]);
await check('vla-StartUndoMark and vla-EndUndoMark do the same', `(vl-load-com) (setq d (vla-get-activedocument (vlax-get-acad-object))) ${LINE(1)}(vla-startundomark d) ${LINE(2)}${LINE(3)}(vla-endundomark d) (command "_.U")`, [2, 1]);
await check('all in one (command …)', '(command "_.UNDO" "_BE" "_.LINE" "0,0" "1,1" "" "_.LINE" "0,0" "2,1" "" "_.UNDO" "_E" "_.U")', [2, 0]);
await check('a second Begin ends the group before it', `(command "_.UNDO" "_BE") ${LINE(1)}${LINE(2)}(command "_.UNDO" "_BE") ${LINE(3)}${LINE(4)}(command "_.UNDO" "_E") (command "_.U")`, [2, 2]);
await check('a command right after UNDO, in one call, as before', `${LINE(1)}${LINE(2)}${LINE(3)}${LINE(4)}(command "_.UNDO" "_.LINE" "0,0" "5,5" "") (command "_.UNDO" "_.UNDO" "_U")`, [2, 1]);
await check('End with no Begin', `${LINE(1)}${LINE(2)}(command "_.UNDO" "_E") (command "_.U")`, [2, 1]);
await check('Mark and Back', `${LINE(1)}(command "_.UNDO" "_M") ${LINE(2)}${LINE(3)}(command "_.UNDO" "_B")`, [2, 1]);
await check('two marks', `(command "_.UNDO" "_M") ${LINE(1)}(command "_.UNDO" "_M") ${LINE(2)}(command "_.UNDO" "_B") (command "_.UNDO" "_B")`, [2, 0]);
await check('Back with no mark undoes nothing, with or without a yes', `${LINE(1)}(command "_.UNDO" "_B") (command "_.UNDO" "_B" "_Y")`, [2, 1]);
await check('a number', `${LINE(1)}${LINE(2)}${LINE(3)}(command "_.UNDO" 2)`, [2, 1]);
await check('a number as text', `${LINE(1)}${LINE(2)}${LINE(3)}(command "_.UNDO" "2")`, [2, 1]);
await check('UNDO alone, and with Enter, undoes one step as before', `${LINE(1)}${LINE(2)}${LINE(3)}(command "_.UNDO") (command "_.UNDO" "")`, [2, 1]);
await check('Auto and Control change nothing', `(command "_.UNDO" "_A" "_OFF") (command "_.UNDO" "_C" "_A") (command "_.UNDO" "_Control" "_All") ${LINE(1)}`, [2, 1]);
{
  const r = await run(`${LINE(1)}(command "_.UNDO" "nope")`); same([/nope/.test(r.error), has(r.doc)], [true, [2, 1]], 'a word UNDO does not know is an error, and nothing is undone');
}
{   // a mark is a place in the drawing's history, for the next routine too
  const h = start(); await run('(command "_.UNDO" "_M")', h); h.doc.change('USER', () => h.doc.add({ type: 'point', x: 3, y: 0, layer: '0' })); await run(LINE(1), h);
  await run('(command "_.UNDO" "_B")', h); same(has(h.doc), [2, 0], 'Mark in one routine, Back in a later one');
}
{   // a mark belongs to its drawing
  const h = start(); h.doc.undo(); h.doc.undo(); await run('(command "_.UNDO" "_M")', h); h.doc.load({ entities: [] });
  for (const x of [3, 4]) h.doc.change('USER', () => h.doc.add({ type: 'point', x, y: 0, layer: '0' })); await run('(command "_.UNDO" "_B")', h);
  same(has(h.doc), [2, 0], 'a mark of another drawing: nothing is undone');
}
{   // tabs: the drawings trade places in the same Doc (doctabs.js)
  const h = start(), other = new Doc(), back = () => run('(command "_.UNDO" "_B")', h), point = (x) => h.doc.change('USER', () => h.doc.add({ type: 'point', x, y: 0, layer: '0' }));
  await run('(command "_.UNDO" "_M")', h); point(3);
  h.doc.swapContent(other); point(4); await back(); same(has(h.doc), [1, 0], 'Back in another tab: that drawing has no mark');
  h.doc.swapContent(other); await back(); same(has(h.doc), [2, 0], 'back in the first tab, its mark is still there');
}
{   // a mark between a routine's own lines, which are one step afterwards
  const h = start(); await run('(command "_.UNDO" "_M")', h); for (const x of [3, 4]) h.doc.change('USER', () => h.doc.add({ type: 'point', x, y: 0, layer: '0' }));
  await run(`${LINE(1)}${LINE(2)}(command "_.UNDO" "_M") ${LINE(3)}`, h); await run('(command "_.UNDO" "_B")', h);
  same(has(h.doc), [4, 3], 'that mark is gone, and no older one is used for it');
}
{   // a routine that stopped between Begin and End
  const h = start(); await run('(command "_.UNDO" "_BE") (car 1)', h); for (const x of [3, 4]) h.doc.change('USER', () => h.doc.add({ type: 'point', x, y: 0, layer: '0' }));
  await run('(command "_.UNDO" "_E")', h); h.doc.undo(); same(has(h.doc), [3, 0], 'a Begin left open does not join what the person draws after it');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
