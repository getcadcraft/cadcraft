#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-undo-limit.mjs — Undo keeps the last 500 steps, and reaching that number changes nothing else: a command, a script, a LISP routine and
 * an edit of a block in place are still one step, which Undo or "discard" takes back whole (doc.js hold, dropOldSteps).
 * Usage: node bin/test-cadcraft-undo-limit.mjs        (npm test; or node tests/bin/test-cadcraft-undo-limit.mjs from the clone)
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
const { runInput, insertBlock, undoSteps } = await load('agents.js');
const { stackRollback } = await load('host.js');
const { mountUndoHook } = await load('undo-hook.js');
const { installLisp } = await load('lisp/install.js');
if (!installLisp.ctx) installLisp({ def: Cmd.commandRegistry.add, lookup: Cmd.lookup, commands: new Map(), aliases: new Map() });

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0)); };
/** A drawing with a block, one reference to it, and `n` steps in its Undo list. */
function start(n) {
  const doc = new Doc();
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print() {}, prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, settings: {} };
  doc.change('BLOCK', () => { doc.defineBlock({ name: 'Door', base: { x: 0, y: 0 }, entities: [{ type: 'line', x1: 0, y1: 0, x2: 1, y2: 0, layer: '0' }] }); doc.ref = doc.add({ type: 'insert', block: 'Door', x: 50, y: 50, sx: 1, sy: 1, rot: 0, layer: '0' }).id; });
  for (let i = 1; i < n; i++) doc.change('USER', () => doc.add({ type: 'point', x: i, y: 0, layer: '0' }));
  return { doc, host, eng: new Cmd.Engine(doc, host) };
}
const type = async (eng, ...lines) => { for (const s of lines) { eng.text(s); await settle(); } };
const lisp = (eng, text) => installLisp.ctx.runHidden(eng, '_LISPEVAL', text, { kind: 'eval', text });
const points = (n) => `(setq i 0) (repeat ${n} (setq i (1+ i)) (entmake (list (cons 0 "POINT") (cons 8 "0") (list 10 (float i) 9.0 0.0))))`;

for (const n of [3, 499, 500, 501, 900]) {
  const at = `after ${n} steps: `;
  { const { doc, eng } = start(n), c0 = doc.count();
    await type(eng, 'LINE', '0,0', '5,0', '5,5', '0,5', '');
    const c1 = doc.count(), label = doc.undo(); same([c1 - c0, label, doc.count() - c0], [3, 'LINE', 0], at + 'LINE with three segments is one step'); }
  { const { doc, eng, host } = start(n), c0 = doc.count();
    await runInput(eng, doc, host, Array.from({ length: 600 }, (_, i) => `POINT ${i},9`).join('\n'), { label: 'SCRIPT x', timeout: 60000 });
    const c1 = doc.count(), label = doc.undo(); same([c1 - c0, label, doc.count() - c0], [600, 'SCRIPT x', 0], at + 'a script with 600 commands is one step'); }
  { const { doc, eng } = start(n), c0 = doc.count();
    await lisp(eng, points(700));
    const c1 = doc.count(); doc.undo(); const c2 = doc.count(); doc.undo(); same([c1 - c0, c2 - c0, doc.count() - c0], [700, 0, -1], at + 'a routine that makes 700 objects is one step, and the step before it is still there');
    doc.redo(); doc.redo(); same(doc.count() - c0, 700, at + 'Redo'); }
  { const { doc, eng, host } = start(n), c0 = doc.count();
    host.selection = new Set([doc.ref]); await type(eng, 'REFEDIT'); const open = !!doc.refEdit;
    await type(eng, 'LINE', '0,0', '5,0', '5,5', '', 'REFCLOSE', 'D');
    same([open, !!doc.refEdit, doc.count() - c0], [true, false, 0], at + 'an edit in place that is discarded leaves nothing in the drawing'); }
}

for (const n of [3, 500, 900]) {   // what remembers a place in the list while nothing runs
  const { doc, eng, host } = start(n), c0 = doc.count(), rb = stackRollback(() => doc), tok = rb.begin();
  doc.change('PREVIEW', () => doc.add({ type: 'point', x: 1, y: 1, layer: '0' })); rb.rollback(tok);
  same(doc.count() - c0, 0, `after ${n} steps: an assistant's preview is taken back`);
  await insertBlock(eng, doc, host, { block: 'Door', at: [1, 1], layer: 'Doors' });
  const c1 = doc.count(); doc.undo(); same([c1 - c0, doc.count() - c0], [1, 0], `after ${n} steps: a block placed on a layer by an assistant is one step`);
}
{   // the list itself
  const undoAll = (doc) => { let n = 0; while (doc.canUndo) { doc.undo(); n++; } return n; };
  { const { doc } = start(3000); same([undoAll(doc), doc.undo(), doc.count()], [500, null, 2500], 'Undo goes back 500 steps, then says there is no more'); }
  const { doc, eng } = start(3000);
  await type(eng, 'BEDIT', 'Door'); for (let i = 0; i < 700; i++) doc.change('USER', () => doc.add({ type: 'point', x: i, y: 1, layer: '0' }));
  await type(eng, 'BCLOSE', 'S'); same(doc.blocks.get('Door').entities.length, 701, 'the block editor: 700 steps in one session');
  doc.undo(); same(doc.blocks.get('Door').entities.length, 1, 'and that session is one step');
  same(undoAll(doc), 499, 'with the 499 before it');
  const release = doc.hold(); release(); release(); same(doc.held, 0, 'a hold ends once');
}
{   // what a window tells Studio: each step once, with the same number for as long as it exists
  const { doc, eng, host } = start(1), sent = [];
  const rep = mountUndoHook({ doc, engine: eng, host, win: { dispatchEvent: (e) => sent.push(e.detail.data) } });
  for (let i = 0; i < 700; i++) doc.change('USER', () => doc.add({ type: 'point', x: i, y: 1, layer: '0' }));
  same(doc.undoStack.length === 701 && doc.undoStack.every((s) => s.label), true, 'the list keeps the names of all steps');
  const last = sent[sent.length - 1];
  same([sent.length, last.depth], [700, 701], 'every step is told, past 500 too');
  same([rep.onMessage('undo.run', { step: last.step }), rep.onMessage('undo.probe').step], [{ ok: true }, sent[698].step], 'and can be undone from there, one after the other');
  let n = 1; while (rep.onMessage('undo.run', {}).ok) n++;
  same([n, doc.count()], [500, 201], 'as far as Undo goes, and not further');
  for (let i = 0; i < 510; i++) doc.change('USER', () => doc.add({ type: 'point', x: i, y: 1, layer: '0' }));
  same([undoSteps(doc, 480, { any: true }).length, undoSteps(doc, 100, { any: true }).length], [480, 20], 'an assistant that asks for more steps than there are gets those there are');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
