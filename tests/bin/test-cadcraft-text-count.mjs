#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-text-count.mjs — the words of MTEXT, LEADER, QLEADER and MLEADER from a LISP routine or a script while the app has its typing
 * box (commands.js textWords, leader-cmd.js); TCOUNT and TORIENT (text-count-cmd.js).
 * Usage: node bin/test-cadcraft-text-count.mjs        (npm test; or node tests/bin/test-cadcraft-text-count.mjs from the clone)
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

await load('leader-cmd.js');
const TC = await load('text-count-cmd.js');
const { textCorners } = await load('geom.js');
const { runInput } = await load('agents.js');

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const R = (v) => +(+v).toFixed(4) + 0;
const text = (x, y, s, o = {}) => ({ type: 'text', layer: '0', color: null, x, y, h: 2.5, rot: 0, s, ha: 'left', va: 'baseline', wf: 1, ...o });

function start(...objects) {
  const doc = new Doc(), said = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, hit: null, view: { scale: 1 }, pickAt() { return this.hit; },
    boxes: 0, async editText() { this.boxes++; await wait(5); return { s: 'typed in the box' }; } };   // the app's typing box
  const h = { doc, said, host, ids: [], eng: new Cmd.Engine(doc, host) };
  doc.change('x', () => { for (const e of objects) h.ids.push(doc.add(e).id); });
  return h;
}
/** A command with these answers: text, { pick: id }, or { select: [ids] } for a selection with Enter. → what it said */
async function run(h, name, ...answers) {
  const from = h.said.length;
  h.eng.run(name); await wait(2);
  for (const a of answers) {
    if (a.select) { for (const id of a.select) { h.host.hit = id; h.eng.click({ x: 0, y: 0 }); await wait(1); } h.eng.text(''); }
    else if (a.pick) { h.host.hit = a.pick; h.eng.click({ x: 0, y: 0 }); }
    else h.eng.text(a);
    await wait(2);
  }
  h.ask = h.eng.running ? h.eng.promptText() : '';
  if (h.ask) { h.eng.escape(); await wait(2); }
  return h.said.slice(from);
}
const lisp = async (h, code) => { installLisp.ctx.runHidden(h.eng, '_LISPEVAL', code, { kind: 'eval', text: code }); await wait(30); h.ask = h.eng.running ? h.eng.promptText() : ''; if (h.ask) { h.eng.escape(); await wait(2); } };
const kinds = (h) => h.doc.all().map((e) => e.type);

const script = async (h, text) => { await runInput(h.eng, h.doc, h.host, text, { capture: () => () => {} }); await wait(20); h.ask = h.eng.running ? h.eng.promptText() : ''; if (h.ask) { h.eng.escape(); await wait(2); } };
const notes = (h) => h.doc.all().map((e) => [e.type, e.s, ...(e.ww ? [e.ww] : []), ...(e.type === 'mleader' ? [e.pts.length] : [])]);

// the words of a routine go into the text, not into the typing box
for (const [code, want, what] of [
  ['(command "_.MTEXT" "0,0" "50,-20" "Hello world" "")', ['text', 'Hello world', 50], 'MTEXT: one line'],
  ['(command "_.MTEXT" "0,0" "_J" "_MC" "_H" 5 "_W" 40 "One" "Two" "")', ['text', 'One\nTwo', 40], 'MTEXT: options first, two lines'],
  ['(command "_.LEADER" "0,0" "5,5" "" "Note" "")', ['mleader', 'Note', 2], 'LEADER'],
  ['(command "_.LEADER" "0,0" "5,5" "9,5" "_A" "Note" "")', ['mleader', 'Note', 3], 'LEADER with the Annotation option'],
  ['(command "_.LEADER" "0,0" "5,5" "" "" "")', ['mleader', '', 2], 'LEADER without a note'],
  ['(command "_.MLEADER" "0,0" "5,5" "Note" "")', ['mleader', 'Note', 2], 'MLEADER'],
  ['(command "_.QLEADER" "0,0" "5,5" "" "" "Note" "")', ['mleader', 'Note', 2], 'QLEADER: Enter for the text width'],
  ['(command "_.QLEADER" "0,0" "5,5" "" 0 "Note" "Two" "")', ['mleader', 'Note\nTwo', 2], 'QLEADER: width 0, two lines'],
  ['(command "_.QLEADER" "0,0" "5,5" "9,5" 30 "Note" "")', ['mleader', 'Note', 30, 3], 'QLEADER: three points are the most, then the width'],
  ['(command "LE" "0,0" "5,5" "" "" "Note" "")', ['mleader', 'Note', 2], 'LE'],
]) { const h = start(); await lisp(h, code); same([notes(h), h.host.boxes, h.ask], [[want], 0, ''], what + ' in a routine'); }
{ const h = start(); await lisp(h, '(command "_.MTEXT" "0,0" "50,-20")'); same([notes(h), h.host.boxes], [[['text', 'typed in the box', 50]], 1], 'a routine that gives no words leaves them to the person'); }
{ const h = start(); await script(h, 'MTEXT 0,0 50,-20 Hello world\n\nCIRCLE 0,0 5\n'); same([notes(h), h.host.boxes, h.ask], [[['text', 'Hello world', 50], ['circle', null]], 0, ''], 'MTEXT in a script'); }
{ const h = start(); await run(h, 'MTEXT', '0,0', '50,-20'); await wait(20); same([notes(h), h.host.boxes], [[['text', 'typed in the box', 50]], 1], 'typed by a person, MTEXT opens the box as before'); }
{ const h = start(); await run(h, 'QLEADER', '0,0', '5,5', '9,5', '12,5', ''); await wait(20); same([notes(h), h.host.boxes, h.ask], [[['mleader', 'typed in the box', 4]], 1, ''], 'typed by a person, QLEADER is LEADER: as many points as you like, no width'); }

// TCOUNT
const said = (h) => h.ids.map((id) => h.doc.get(id).s);
{ const h = start(text(0, 0, 'A'), text(20, 0, 'B'), text(10, 0, 'C')), [a, b, c] = h.ids, steps = h.doc.undoStack.length; const s = await run(h, 'TCOUNT', { select: [b, a, c] }, '', '', ''); same([said(h), s.at(-1), h.doc.undoStack.length - steps], [['2 A', '1 B', '3 C'], '3 texts are numbered.', 1], 'TCOUNT: as selected, from 1, before the text, one undo step'); }
{ const h = start(text(0, 0, 'A'), text(20, 1, 'B'), text(10, 0, 'C')); await run(h, 'TCOUNT', { select: h.ids }, 'X', '10,5', 'S'); same(said(h), ['A 10', 'B 20', 'C 15'], 'left to right, 10 and 5 more each, after the text'); }
{ const h = start(text(0, 0, 'A'), text(0, 20, 'B'), text(30, 20.5, 'C'), text(0, 10, 'D')); await run(h, 'TCOUNT', { select: h.ids }, 'Y', '1', 'O'); same(said(h), ['4', '1', '2', '3'], 'top to bottom, each row left to right, in place of the text'); }
{ const h = start(text(0, 0, 'A'), text(9, 0, 'B'), text(20, 0, 'C')); const s = await run(h, 'TCOUNT', { select: h.ids }, 'X', 'abc', '1.0,0.5', 'O'); same([said(h), s.includes('Type one or two numbers, such as 1 or 10,5.')], [['1.0', '1.5', '2.0'], true], 'decimals stay as typed; what is no number is asked again'); }
{ const h = start(text(0, 0, 'RED', { mt: '{\\C1;RED}' })); await run(h, 'TCOUNT', { select: h.ids }, 'S', '7', 'P'); const e = h.doc.get(h.ids[0]); same([e.s, /\\C1;/.test(e.mt || '')], ['7 RED', true], 'formatted text keeps its format'); }
{ const h = start(text(0, 0, 'A'), { type: 'circle', layer: '0', color: null, cx: 0, cy: 0, r: 1 }); await lisp(h, '(command "_.TCOUNT" (ssget "_X") "" "_X" "3,1" "_P")'); same([h.doc.get(h.ids[0]).s, h.ask], ['3 A', ''], 'TCOUNT in a routine; the circle is left out'); }
same([TC.countSpec('1,2,3'), TC.countSpec(''), TC.countSpec('5 2')], [null, null, { start: 5, step: 2, places: 0 }], 'what counts as a start and a step');

// TORIENT
const mid = (e) => { const k = textCorners(e); return [R((k[0].x + k[2].x) / 2), R((k[0].y + k[2].y) / 2)]; }, deg = (e) => R((e.rot || 0) * 180 / Math.PI);
{ const h = start(...[0, 45, 90, 135, 180, 269, 271].map((a, i) => text(i * 20, 0, 'Word', { rot: a * Math.PI / 180 }))), was = h.ids.map((id) => mid(h.doc.get(id))); const s = await run(h, 'TORIENT', { select: h.ids }, ''); same([h.ids.map((id) => deg(h.doc.get(id))), s.at(-1)], [[0, 45, 90, 315, 0, 89, 271], '3 texts turned.'], 'TORIENT: only what reads upside down is turned'); same(h.ids.map((id) => mid(h.doc.get(id))), was, 'each about its own middle'); }
{ const h = start(text(0, 0, 'Word', { rot: 1 }), text(9, 0, 'Two\nlines', { va: 'top' })), was = h.ids.map((id) => mid(h.doc.get(id))); await run(h, 'TORIENT', { select: h.ids }, '30'); same([h.ids.map((id) => deg(h.doc.get(id))), h.ids.map((id) => mid(h.doc.get(id)))], [[30, 30], was], 'an angle for all'); await lisp(h, '(command "_.TORIENT" (ssget "_X") "" 90)'); same([h.ids.map((id) => deg(h.doc.get(id))), h.ask], [[90, 90], ''], 'TORIENT in a routine'); }

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
