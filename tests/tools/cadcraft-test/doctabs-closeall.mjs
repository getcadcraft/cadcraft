#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1215: tabs.closeAll — the one question, the order drawings close in, Cancel at each step, and the counts.
 *  node tools/cadcraft-test/doctabs-closeall.mjs */
import { Doc } from '../../public_html/assets/apps/cadcraft/dev/doc.js';
import { createDocTabs } from '../../public_html/assets/apps/cadcraft/dev/doctabs.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };

async function setup(dirtyNames, answers) {
  const node = () => ({ hidden: false, closest: () => null, replaceChildren() {}, append() {}, querySelector: () => null });
  const el = () => ({ addEventListener() {}, append() {}, classList: { add() {}, remove() {} } });
  const doc = new Doc();
  doc.load({ meta: { name: 'A' } });
  const view = { panes: null, beforeSwap() {}, afterSwap() {}, invalidate() {}, restorePanes() {}, fitPaneTo() {} };
  const host = { setSelection() {}, report: null, cancelEdit() {} };
  const asked = [];
  const tabs = createDocTabs({ doc, view, engine: { busy: false }, host, strip: node(), el, t: (k, v) => k + (v?.name ? ':' + v.name : '') + (v?.names ? ':' + v.names : ''),
    ask: async (q) => { asked.push(q.text); return answers.shift(); }, saveCopy: async () => doc.markSaved(), refresh() {} });
  await tabs.add({ name: 'B' }); await tabs.add({ name: 'C' });
  for (const r of tabs.list) if (dirtyNames.includes(tabs.docOf(r.id).meta.name)) tabs.docOf(r.id).savedVersion = -1;
  const names = () => tabs.list.map((r) => tabs.docOf(r.id).meta.name).join(',');
  return { doc, tabs, asked, names };
}
const same = (r, closed, kept) => r.closed === closed && r.kept === kept;

let s = await setup([], []);
let r = await s.tabs.closeAll();
ok(same(r, 3, 0) && s.asked.length === 0 && s.names() === 'Drawing1' && !s.doc.dirty, 'no changes: no question, one empty drawing ' + JSON.stringify(r) + s.names());

s = await setup(['B'], ['cancel']);
r = await s.tabs.closeAll();
ok(r.cancelled && same(r, 0, 3) && s.names() === 'A,B,C' && s.asked[0] === 'doctabs.closeall.text:B', 'Cancel: nothing changes, the question names B ' + s.asked);

s = await setup(['B'], ['discard']);
r = await s.tabs.closeAll();
ok(same(r, 3, 0) && s.asked.length === 1 && s.names() === 'Drawing1' && !s.doc.dirty, 'close all without saving ' + JSON.stringify(r));

s = await setup(['A', 'C'], ['each', 'discard', 'save']);
r = await s.tabs.closeAll();
ok(same(r, 3, 0) && s.names() === 'Drawing1' && s.asked.join('|') === 'doctabs.closeall.text:A, C|doctabs.close.text:A|doctabs.close.text:C', 'ask for each: A then C ' + s.asked.join('|'));

s = await setup(['A', 'C'], ['each', 'discard', 'cancel']);
r = await s.tabs.closeAll();
ok(same(r, 1, 2) && s.names() === 'B,C' && s.doc.meta.name === 'C' && s.doc.dirty, 'Cancel on the second: B and C stay, C shown ' + JSON.stringify(r) + s.names() + s.doc.meta.name);

s = await setup(['A', 'B', 'C'], ['each', 'cancel']);
r = await s.tabs.closeAll();
ok(same(r, 0, 3) && s.names() === 'A,B,C' && s.doc.meta.name === 'A', 'Cancel on the first: all stay');

s = await setup(['A', 'B', 'C'], ['each', 'discard', 'discard', 'discard']);
r = await s.tabs.closeAll();
ok(same(r, 3, 0) && s.names() === 'Drawing1' && !s.doc.dirty, 'all changed, each discarded: one empty drawing ' + s.names());

console.log(`doctabs-closeall: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
