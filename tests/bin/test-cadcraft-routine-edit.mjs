#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-routine-edit.mjs — TRIM, EXTEND, BREAK, ARRAY, COPY, STRETCH and PEDIT answered by LISP routines in the order other programs take (routine-answers.js).
 * Usage: node bin/test-cadcraft-routine-edit.mjs        (npm test; or node tests/bin/test-cadcraft-routine-edit.mjs from the clone)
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
const G = await load('geom.js');
await load('spline-cmd.js');
const { edgesFirst, oldArray, isPoint } = await load('routine-answers.js');
const R = (v) => +(+v).toFixed(3) + 0;
const told = (e) => (e.type === 'line' ? [e.x1, e.y1, e.x2, e.y2].map(R).join(',') : e.type === 'circle' ? 'circle ' + [e.cx, e.cy, e.r].map(R).join(',') : e.type === 'poly' ? 'poly ' + e.pts.map((p) => R(p.x) + ',' + R(p.y)).join(' ') + (e.closed ? ' closed' : '') : e.type);
/** A drawing with these lines [x1, y1, x2, y2] or circles [x, y, r], in order, and a page that picks and windows. */
function start(...shapes) {
  const doc = new Doc(), said = [];
  doc.change('x', () => { for (const s of shapes) doc.add(s.length === 3 ? { type: 'circle', cx: s[0], cy: s[1], r: s[2], layer: '0' } : { type: 'line', x1: s[0], y1: s[1], x2: s[2], y2: s[3], layer: '0' }); });
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, view: { scale: 1 }, settings: {},
    pickAt: (p) => { let best = null, bd = 0.5; for (const e of doc.all()) { const d = G.distToEntity(e, p, doc.blocks); if (d < bd) { bd = d; best = e.id; } } return best; },
    pickWindow: (w, crossing) => doc.all().filter((e) => G.inWindow(e, w, crossing, doc.blocks)).map((e) => e.id) };
  return { doc, said, host, eng: new Cmd.Engine(doc, host) };
}
/** Run a routine; its last line draws a marker, so a command that took too few or too many answers shows. → what the drawing holds, or the error. */
async function lisp(code, h) {
  const all = '(setq a (entnext) b (entnext a) z (entlast)) ' + code + ' (command "_.LINE" "90,90" "91,91" "")';
  await installLisp.ctx.runHidden(h.eng, '_LISPEVAL', all, { kind: 'eval', text: all }); await wait(5);
  const err = h.said.find((s) => /; error/.test(s));
  const out = h.doc.all().map(told), mark = out.pop();
  return err ? err : h.eng.running ? 'still asks: ' + h.eng.promptText() : mark !== '90,90,91,91' ? 'no marker' : out.sort().join(' | ');
}
const typed = async (answers, h) => { for (const a of answers) { h.eng.text(a); await wait(3); } h.ask = h.eng.running ? h.eng.promptText() : ''; if (h.ask) { h.eng.escape(); await wait(2); } return h; };

// TRIM and EXTEND: a and b are the edge and the object
const CROSS = [[5, -5, 5, 5], [0, 0, 10, 0], [2, -5, 2, 5]];   // the edge at x 5; the object; another line at x 2
const cut = '0,0,5,0 | 2,-5,2,5 | 5,-5,5,5';
same(await lisp('(command "_.TRIM" a "" "8,0" "")', start(...CROSS)), cut, 'TRIM with an edge, then a point on the piece to go');
same(await lisp('(command "_.TRIM" a "" (list b (list 8 0)) "")', start(...CROSS)), cut, 'TRIM: the object as entsel gives it');
same(await lisp('(command "_.TRIM" (ssadd a (ssadd)) "" "_non" (list 8 0) "")', start(...CROSS)), cut, 'TRIM: the edge as a selection set, a snap word before the point');
same(await lisp('(command "_.TRIM" a "") (command (list 8 0) "")', start(...CROSS)), cut, 'TRIM: the answers in two calls');
same(await lisp('(command "_.TRIM" "" "3,0" "")', start(...CROSS)), '0,0,2,0 | 2,-5,2,5 | 5,-5,5,5 | 5,0,10,0', 'TRIM: Enter, so every object is an edge');
same(await lisp('(command "_.TRIM" a "" "3,0" "")', start(...CROSS)), '2,-5,2,5 | 5,-5,5,5 | 5,0,10,0', 'TRIM: only the edge given cuts');
same(await lisp('(command "_.TRIM" "_T" a "" "8,0" "")', start(...CROSS)), cut, 'TRIM: cuTting edges named');
same(await lisp('(command "_.TRIM" (list b (list 8 0)) "")', start(...CROSS)), cut, 'TRIM: only an object with its point, as Quick mode takes it');
same(await lisp('(command "_.EXTEND" z "" "4,0" "")', start([0, 0, 5, 0], [7, -5, 7, 5], [9, -5, 9, 5])), '0,0,9,0 | 7,-5,7,5 | 9,-5,9,5', 'EXTEND: to the boundary given, past the nearer line');
{ const h = start(...CROSS); await lisp('(command "_.TRIM" a "" "8,0" "")', h); same(h.eng.trimMode || 'quick', 'quick', 'the person\'s own mode stays'); await typed(['TRIM'], h); same(h.ask.includes('cutting edges (Enter'), false, 'and TRIM typed asks as before'); }
same(await lisp('(command "_.TRIM" a "" (list b (list 8 0)) "" "_.CIRCLE" "50,50" 2)', start(...CROSS)), cut + ' | circle 50,50,2', 'TRIM, then another command in the same call');
same(await lisp('(command "TRIM" (list b (list 8 0)) "" "CIRCLE" "50,50" 2)', start(...CROSS)), cut + ' | circle 50,50,2', 'TRIM as Quick mode takes it, then another command in the same call');
same(await lisp('(command "_.TRIM" "_L" "" (list 0.5 0) "")', start(...CROSS)), '2,-5,2,5 | 2,0,10,0 | 5,-5,5,5', 'TRIM: the last object as the edge');
same(await lisp('(command "_.TRIM" a "" "_F" "8,-1" "8,1" "" "")', start(...CROSS)), cut, 'TRIM: an edge, then a fence');
same(await lisp('(command "_.TRIM" "_F" "8,-1" "8,1" "" "")', start(...CROSS)), cut, 'TRIM: only a fence');
same(await lisp('(command "_.TRIM" "_F" "8,-1" "8,1" "" "_F" "0.5,-1" "0.5,1" "" "")', start(...CROSS)), '2,-5,2,5 | 2,0,5,0 | 5,-5,5,5', 'TRIM: two fences, no edges');
same(await lisp('(command "_.TRIM" "_F" "8,-1" "8,1" "" "0.5,0" "")', start(...CROSS)), '2,-5,2,5 | 2,0,5,0 | 5,-5,5,5', 'TRIM: a fence, then a point');
same(await lisp('(command "_.TRIM" "_F" "4,-1" "6,-1" "" "" "8,0" "")', start(...CROSS)), cut, 'TRIM: the edge chosen with a fence, then a point');
for (const [next, made] of [['"C" "50,50" 2', 'circle 50,50,2'], ['"E" z ""', null], ['"F" "_R" 1', null]]) same((await lisp('(command "TRIM" "8,0" "" ' + next + ')', start(...CROSS))), made ? cut + ' | ' + made : next[1] === 'E' ? '0,0,5,0 | 5,-5,5,5' : cut, 'TRIM with one point, then ' + next);
{ const h = start(...CROSS); same(await lisp('(command "_.LINE" "30,0" "31,0" "") (command "_.TRIM" a "" "_U" "")', h), '0,0,10,0 | 2,-5,2,5 | 30,0,31,0 | 5,-5,5,5', 'TRIM: Undo with nothing trimmed leaves what came before TRIM'); }
same([[['', 1]], [[{ e: 1 }, '']], [[{ ids: [1] }, '', [1, 2], '']], [[[1, 2], '']], [['_T', { e: 1 }, '', [1, 2], '']], [[]], [['_F', [0, 0], [1, 1], '', '']], [[[1, 2], '', 'LINE', [0, 0]]], [['5,0', '', '8,0', '']], [['5,0', '', '\\', '']]].map(([a]) => edgesFirst(a)), [true, true, true, false, false, false, false, false, true, true], 'which answers give the edges first');

// BREAK
same(await lisp('(command "_.BREAK" a "2,0" "4,0")', start([0, 0, 10, 0])), '0,0,2,0 | 4,0,10,0', 'BREAK: the object and two points');
same(await lisp('(command "_.BREAK" a "_non" (list 2 0) "_non" (list 4 0))', start([0, 0, 10, 0])), '0,0,2,0 | 4,0,10,0', 'BREAK: with snap words');
same(await lisp('(command "_.BREAK" a "_F" "2,0" "4,0")', start([0, 0, 10, 0])), '0,0,2,0 | 4,0,10,0', 'BREAK: with First');
same(await lisp('(command "_.BREAK" (list a (list 2 0)) "4,0")', start([0, 0, 10, 0])), '0,0,2,0 | 4,0,10,0', 'BREAK: as entsel gives it, and the second point');
same(await lisp('(command "_.BREAK" a "3,0" "@")', start([0, 0, 10, 0])), '0,0,3,0 | 3,0,10,0', 'BREAK: in two at one point');

// ARRAY, COPY, STRETCH
same(await lisp('(command "_.ARRAY" a "" "_P" "0,0" 4 360 "_Y")', start([5, 0, 1])), 'circle -5,0,1 | circle 0,-5,1 | circle 0,5,1 | circle 5,0,1', 'ARRAY Polar: center, items, angle, rotate');
same(await lisp('(command "_.ARRAY" a "" "_R" 2 2 10 20)', start([0, 0, 1])), 'circle 0,0,1 | circle 0,10,1 | circle 20,0,1 | circle 20,10,1', 'ARRAY Rectangular: rows, columns, distances');
same(await lisp('(command "_.ARRAY" a "" "_PO" "0,0" "_I" 2 "_X")', start([5, 0, 1])), 'circle -5,0,1 | circle 5,0,1', 'ARRAY with its own options goes on as before');
same([['_R', 2, 3], ['_P', [0, 0], 4], ['_P', [0, 0], '_I'], ['_R', '_COU']].map(oldArray), [true, true, false, false], 'which answers are in the older order');
same(await lisp('(command "_.COPY" a "" "_M" "0,0" "5,0" "9,0" "")', start([0, 0, 1])), 'circle 0,0,1 | circle 5,0,1 | circle 9,0,1', 'COPY Multiple');
same(await lisp('(command "_.COPY" a "" "_O" "_S" "0,0" "5,0")', start([0, 0, 1])), 'circle 0,0,1 | circle 5,0,1', 'COPY mOde Single: one copy, and it ends');
same(await lisp('(command "_.COPY" a "" "_O" "_M" "0,0" "5,0" "9,0" "")', start([0, 0, 1])), 'circle 0,0,1 | circle 5,0,1 | circle 9,0,1', 'COPY mOde Multiple');
same(await lisp('(command "_.COPY" a "" "_O" "_S" "0,0" "_A" 3 "5,0")', start([0, 0, 1])), 'circle 0,0,1 | circle 10,0,1 | circle 5,0,1', 'COPY mOde Single with an array: it ends');
{ const h = await typed(['COPY', 'ALL', '', 'M'], start([0, 0, 1])); same(h.said.some((s) => /Invalid|not|need|point/i.test(s)) && h.ask.includes('base point'), true, 'typed by a person, M is no option of COPY, as before'); }
same(await lisp('(command "_.STRETCH" "_C" "8,-1" "11,1" "" "0,0" "5,0")', start([0, 0, 10, 0])), '0,0,15,0', 'STRETCH with a crossing window');

// PEDIT
const ELL = [[0, 0, 5, 0], [5, 0, 5, 5], [5, 5, 9, 5]], joined = 'poly 0,0 5,0 5,5 9,5';
same(await lisp('(command "_.PEDIT" a "_Y" "_J" "_ALL" "" "")', start(...ELL)), joined, 'PEDIT Join: the objects come right after it');
same(await lisp('(command "_.PEDIT" a "_Y" "_J" (ssget "_X") "" "_X")', start(...ELL)), joined, 'PEDIT Join with a selection set');
same(await lisp('(command "_.PEDIT" a "_Y" "_J" 0 "_ALL" "" "")', start(...ELL)), joined, 'PEDIT Join with a distance first, as before');
same(await lisp('(command "_.PEDIT" "_M" "_ALL" "" "_Y" "_J" 0 "")', start(...ELL)), joined, 'PEDIT Multiple, Join, a distance: those chosen are joined');
same(await lisp('(command "_.PEDIT" "_M" "_ALL" "" "_Y" "_J" "" "")', start(...ELL)), joined, 'PEDIT Multiple, Join, Enter for the distance');
same(await lisp('(command "_.PEDIT" a "_Y" "_J" "" b z "" "")', start(...ELL)), joined, 'PEDIT Join, Enter for the distance, then the objects, as before');
same(await lisp('(command "_.PEDIT" a "_Y" "_J") (command b z "" "")', start(...ELL)), joined, 'PEDIT Join in two calls');
same(await lisp('(command "_.PEDIT" "_M" a b "" "_Y" "_J" 0 z "" "")', start(...ELL)), joined, 'PEDIT Multiple, Join, a distance and one more object');
same(await lisp('(command "_.PEDIT" "_M" "_ALL" "" "_Y" "_J" 0.01 "")', start(...ELL)), joined, 'PEDIT Join with a small distance keeps every point');
same(await lisp('(command "_.PEDIT" "_M" "_ALL" "" "_Y" "_J" 0.01 "")', start([0, 0, 100, 0], [108, 0, 108, 100], [108, 100, 200, 100])), 'poly 0,0 100,0 | poly 108,0 108,100 200,100', 'PEDIT Join: 0.01 does not close a gap of 8');
same(await lisp('(command "_.PEDIT" "_M" "_ALL" "" "_Y" "_J" 9 "")', start([0, 0, 100, 0], [108, 0, 108, 100], [108, 100, 200, 100])).then((s) => s.split(' | ').length), 1, 'PEDIT Join: 9 does');
{   // two chains, each on its own layer
  const h = start([0, 0, 5, 0], [5, 0, 5, 5], [20, 0, 25, 0], [25, 0, 25, 5]); h.doc.addLayer({ name: 'B' });
  h.doc.change('x', () => { for (const e of h.doc.all().slice(2)) h.doc.update(e.id, { ...e, layer: 'B', color: 1 }); });
  await lisp('(command "_.PEDIT" "_M" "_ALL" "" "_Y" "_J" 0 "_W" 1 "")', h);
  same(h.doc.all().filter((e) => e.type === 'poly').map((e) => [e.layer, e.color ?? null, e.w]), [['0', null, 1], ['B', 1, 1]], 'PEDIT Join: each chain keeps its layer and color, and the width goes to both');
}
{ const h = start(...ELL); h.eng.peditFuzz = 0.5; await lisp('(command "_.PEDIT" a "_Y" "_J" b "" "")', h); same(h.eng.peditFuzz, 0.5, 'the person\'s own distance stays'); }
same(await lisp('(command "_.PEDIT" "_M" a "" "_Y" "_J" 0 "")', start(...ELL)), '5,0,5,5 | 5,5,9,5 | poly 0,0 5,0', 'PEDIT Multiple with one object: nothing to join, and it goes on');
same(await lisp('(command "_.PEDIT" a "_Y" "_J" b z "" "")', start([0, 0, 5, 0], [20, 0, 25, 0], [25, 0, 25, 5])), '20,0,25,0 | 25,0,25,5 | poly 0,0 5,0', 'PEDIT Join of one polyline: others that meet only each other stay');
{ const h = await typed(['PEDIT', 'M', 'ALL', '', 'Y', 'J', '0'], start(...ELL)); same(h.ask.includes('bjects'), true, 'typed by a person, Join still asks for the objects'); }
same(['2,0', '@', '@5<30', [1, 2], [1, 2, 3], '5', '_F', '', 4, { e: 1 }].map(isPoint), [true, true, true, true, true, false, false, false, false, false], 'what counts as a point');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
