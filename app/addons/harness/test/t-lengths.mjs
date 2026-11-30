/* SPDX-License-Identifier: Apache-2.0 */
// Part of test.mjs (0.12 EC.3.2): the two functions the Harness in 3-D add-on uses to read the wire list and to send routed lengths back into it.
const { ok, section } = globalThis.__hnTest;
import path from 'node:path';
import { pathToFileURL } from 'node:url';

section('Lengths from the 3-D route go back into the wire list');
{
  const { APP } = globalThis.__hnTest;
  const { setup } = await import(pathToFileURL(path.join(APP, 'addons/harness/test/harness.mjs')).href);
  const { build } = await import(pathToFileURL(path.join(APP, 'addons/harness/test/fixture.mjs')).href);
  // the add-on puts its two functions on the window, and asks it for the Problems panel's source: a small stand-in of both
  globalThis.window = { ccProblems: { source: (def) => ({ def, set() { return {}; }, invalidate() {}, recheck() { return Promise.resolve({}); }, clear() {}, dispose() {} }) } };
  const H = await setup();
  const { doc, type } = H;
  await build(APP, doc);
  const W = globalThis.window;
  ok(typeof W.ccHarnessWires === 'function' && typeof W.ccHarnessApplyLengths === 'function', 'the add-on puts ccHarnessWires and ccHarnessApplyLengths where another add-on can reach them');
  await type('HNUM');
  const rows = W.ccHarnessWires();
  ok(rows.length === 4 && rows.every((r) => /^W\d+$/.test(r.id) && r.fromDev && r.toDev && r.od > 0), 'four numbered wires, each with its two device tags and a diameter from its gauge', JSON.stringify(rows.slice(0, 2)));
  const w1 = rows[0], u0 = doc.undoStack.length;
  const n = W.ccHarnessApplyLengths([{ id: w1.id, mm: 1234.4 }, { id: 'W999', mm: 50 }, { id: rows[1].id, mm: -5 }, null, { id: rows[2].id, mm: 'x' }]);
  ok(n === 1 && doc.undoStack.length === u0 + 1, 'one wire got a length (an unknown id, a negative and a non-number are left out), one undo step', [n, doc.undoStack.length - u0]);
  const after = W.ccHarnessWires().find((r) => r.id === w1.id);
  ok(after.mm === 1234 && after.how === 'length', 'that wire now has the fixed length 1234 mm (rounded) in the wire list', JSON.stringify(after));
  ok(W.ccHarnessWires().filter((r) => r.how === 'length').length === 1, 'and no other wire changed');
  doc.undo();
  ok(W.ccHarnessWires().find((r) => r.id === w1.id).how !== 'length', 'undo takes the length back');
  ok(W.ccHarnessApplyLengths('x') === 0 && W.ccHarnessApplyLengths([]) === 0, 'a wrong argument or an empty list changes nothing');
  await H.started.loader.setEnabled('harness', false);
  ok(typeof W.ccHarnessWires === 'undefined' && typeof W.ccHarnessApplyLengths === 'undefined', 'switched off, the two functions are gone');
}
