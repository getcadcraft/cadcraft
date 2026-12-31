#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-assistant-undo.mjs — Undo in the assistants' list (Activity) takes back the change of that row and what came after it, and
 * nothing else: what CadCraft hands over (shell-mount.js cadHost), used as app-ai-activity.js uses it.
 * Usage: node bin/test-cadcraft-assistant-undo.mjs
 */
import fs from 'node:fs';

const D = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const load = (f) => import(new URL(f, D));
globalThis.window ??= globalThis;
const { init } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(new URL('lang/en.json', D), 'utf8')) });
const { Doc } = await load('doc.js');
const { cadHost } = await load('shell-mount.js');

let passed = 0, failed = 0;
const is = (got, want, what) => { if (JSON.stringify(got) === JSON.stringify(want)) passed++; else { failed++; console.log(`  FAIL ${what} — ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); } };

function drawing() {
  const doc = new Doc(), said = [];
  doc.note = (s) => said.push(s);
  const host = cadHost({ doc, control: {}, selected: () => [], onSelection: () => {}, setSelection: () => {}, describe: () => '', path: () => '',
    undoTo: (i) => { while (doc.undoStack.length > i && doc.canUndo) doc.undo(); } });
  const line = (x, label = 'LINE') => doc.change(label, () => doc.add({ type: 'line', layer: '0', x1: x, y1: 0, x2: x, y2: 1 }));
  /** An assistant's change → its row in the list. */
  const row = (x) => { line(x, 'Assistant: LINE'); return host.rev(); };
  const press = (r) => host.undoTo(r - 1);
  return { doc, said, host, line, row, press, xs: () => doc.all().map((e) => e.x1) };
}

{
  const d = drawing();
  d.line(1); d.doc.undo(); d.doc.redo();                    // the version runs ahead of the undo list
  const a = d.row(2), b = d.row(3);
  d.line(4);
  d.press(b);
  is(d.xs(), [1, 2], 'Undo takes back that change and what came after it');
  d.doc.redo(); d.doc.redo();
  is(d.xs(), [1, 2, 3, 4], 'Redo brings it back');
  d.press(a);
  is(d.xs(), [1], 'and an earlier row takes back more');
  d.press(b);
  is([d.xs(), d.said], [[1], ['Nothing to undo.']], 'a change that is undone already: nothing goes, and it says so');
  d.line(5); d.line(6);
  d.press(a); d.press(b);
  is(d.xs(), [1, 5, 6], 'nor what was drawn in its place since');
}
{
  const yesterday = drawing(), old = [yesterday.row(1), yesterday.row(2)];
  await new Promise((r) => setTimeout(r, 5));
  const d = drawing();
  d.line(1); d.line(2); d.row(3);
  for (const r of [...old, 1, 2, 3]) d.press(r);           // rows of another drawing, and of an earlier release (small numbers)
  is(d.xs(), [1, 2, 3], 'a row of an earlier drawing takes nothing back here');
}
{
  const d = drawing(), rows = [];
  d.line(1);
  const mark = d.doc.mark();
  rows.push(d.row(2), d.row(3));
  d.doc.squash(mark, 'Assistant: two lines');               // Accept makes one step of a set
  d.press(rows[1]);
  is(d.xs(), [1], 'a change that was accepted as part of a set goes with the set');
}
{
  const d = drawing(), seen = () => [d.host.dragRev(), d.host.serial()], first = seen();
  d.line(1);
  const drawn = seen();
  d.doc.undo(); d.line(2);
  is([drawn[0] !== first[0], drawn[1] !== first[1], seen()[1] !== drawn[1]], [true, true, true], 'Suggest still sees every change of the drawing');
  is([d.host.rev() === d.host.rev(), Number.isInteger(d.host.rev())], [true, true], 'the same step has the same number');
}
{
  const d = drawing(), r = d.row(1);
  let undos = 0;
  d.doc.undoTo = null; d.doc.liveHook = { undo: () => { if (++undos > 9) throw new Error('never ends'); return 'LINE'; }, step() {}, undone() {} };
  d.press(r);
  is([undos, d.xs(), d.said], [0, [1], ['Nothing to undo.']], 'in a live session, whose undo() leaves the list as long as it was, it does not count down for ever');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
