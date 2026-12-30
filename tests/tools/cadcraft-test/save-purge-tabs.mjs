#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1255: DXF save choices (dxf-save-options.js + the writers), the PURGE list (purge-list.js) and the old PURGE path, the tabs' close-the-others.
 *  node tools/cadcraft-test/save-purge-tabs.mjs */
import { Doc } from '../../public_html/assets/apps/cadcraft/dev/doc.js';
import { writeDxf, readDxf } from '../../public_html/assets/apps/cadcraft/dev/dxf.js';
import { writeDxf2000 } from '../../public_html/assets/apps/cadcraft/dev/dxf2000.js';
import { cleanOptions, rounder, selectionDoc } from '../../public_html/assets/apps/cadcraft/dev/dxf-save-options.js';
import { unused, purge } from '../../public_html/assets/apps/cadcraft/dev/purge-list.js';
import { Engine } from '../../public_html/assets/apps/cadcraft/dev/commands.js';
import { createDocTabs } from '../../public_html/assets/apps/cadcraft/dev/doctabs.js';

let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x ? ' : ' + x : '')); } };
const J = JSON.stringify;

// ---- options ----
ok(J(cleanOptions()) === J({ decimals: 16, scope: 'all', preview: null }), 'defaults', J(cleanOptions()));
ok(J(cleanOptions({ decimals: -3, scope: 'x', preview: 'yes' })) === J({ decimals: 0, scope: 'all', preview: null }), 'clamped low, junk ignored');
ok(cleanOptions({ decimals: 99, scope: 'selection', preview: true }).decimals === 16 && cleanOptions({ decimals: '3' }).decimals === 3 && cleanOptions({ decimals: '' }).decimals === 16, 'clamped high, text read');
ok(rounder(16) === null && rounder(undefined) === null, 'no rounder at 16');

// ---- rounding leaves everything that is not a coordinate or a length alone ----
const P = 1.234567890123;
const doc = new Doc();
doc.load({ meta: { name: 'T' }, layers: [{ name: '0', color: 7 }, { name: 'WALLS', color: 1 }, { name: 'OTHER', color: 2 }] });
doc.change('make', () => {
  doc.defineBlock({ name: 'A', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: 'OTHER', x1: 0, y1: 0, x2: P, y2: P }] });
  doc.add({ type: 'line', layer: 'WALLS', x1: P, y1: P, x2: 10 + P, y2: P });
  doc.add({ type: 'circle', layer: 'WALLS', cx: P, cy: P, r: P });
  doc.add({ type: 'insert', layer: '0', block: 'A', x: P, y: P, sx: P, sy: P, rot: P });
  doc.add({ type: 'text', layer: '0', x: P, y: P, h: P, rot: P, s: 'n ' + P });
  doc.add({ type: 'arc', layer: '0', cx: 0, cy: 0, r: 2, a0: P, a1: 2 * P });
});
const pairs = (t) => { const l = t.split(/\r?\n/), o = []; for (let i = 0; i + 1 < l.length; i += 2) o.push([Number(l[i]), l[i + 1]]); return o; };
for (const [label, w] of [['R2000', (o) => writeDxf2000(doc, o).text], ['R12', (o) => writeDxf(doc, o).text]]) {
  w({});   // the first write of a drawing hands out the handles
  const full = w({}), three = w({ decimals: 3 });
  ok(full === w({ decimals: 16 }), label + ': 16 decimals is byte for byte the writer as before');
  const a = pairs(full), b = pairs(three);
  ok(a.length === b.length, label + ': same number of groups');
  const changed = new Set();
  let ent = '';
  for (let i = 0; i < a.length; i++) {
    if (a[i][0] === 0) ent = a[i][1];
    if (a[i][1] !== b[i][1]) changed.add(ent + ':' + a[i][0]);
  }
  ok(changed.has('LINE:10') && changed.has('CIRCLE:40') && changed.has('TEXT:40') && changed.has('INSERT:10'), label + ': coordinates and lengths rounded', [...changed].join(' '));
  ok(![...changed].some((k) => /:(5|330|50|51|53)$|^INSERT:4[123]$|^ARC:5|^TEXT:1$/.test(k)), label + ': handles, angles, scales and text untouched', [...changed].join(' '));
  ok(b.some((p) => p[0] === 10 && p[1] === '1.235'), label + ': three decimals');
}

// ---- selection export, nested block ----
const d2 = new Doc();
d2.load({ meta: { name: 'S' }, layers: [{ name: '0', color: 7 }, { name: 'PICK', color: 1 }, { name: 'IN-A', color: 3 }, { name: 'LEFT', color: 4 }], textStyles: [['Notes', { font: 'simplex', h: 0, wf: 1, obl: 0 }], ['Spare', { font: 'txt', h: 0, wf: 1, obl: 0 }]] });
d2.change('make', () => {
  d2.defineBlock({ name: 'INNER', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: 'IN-A', x1: 0, y1: 0, x2: 1, y2: 0 }] });
  d2.defineBlock({ name: 'OUTER', base: { x: 0, y: 0 }, entities: [{ type: 'insert', layer: 'IN-A', block: 'INNER', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }] });
  d2.defineBlock({ name: 'NOTME', base: { x: 0, y: 0 }, entities: [] });
  d2.add({ type: 'insert', layer: 'PICK', block: 'OUTER', x: 5, y: 5, sx: 1, sy: 1, rot: 0 });
  d2.add({ type: 'line', layer: 'PICK', x1: 0, y1: 0, x2: 2, y2: 2 });
  d2.add({ type: 'line', layer: 'LEFT', x1: 0, y1: 0, x2: 3, y2: 3 });
  d2.add({ type: 'circle', layer: 'LEFT', cx: 0, cy: 0, r: 1 });
});
const ids = [...d2.model.keys()].slice(0, 2);
const sel = selectionDoc(d2, ids);
ok(sel.count === 2 && sel.doc.model.size === 2 && [...sel.doc.blocks.keys()].sort().join() === 'INNER,OUTER', 'two objects, nested blocks', [...(sel.doc?.blocks.keys() || [])].join());
ok([...sel.doc.layers.keys()].sort().join() === '0,IN-A,PICK' && sel.doc.textStyles.size === 0, 'their layers and styles only', [...sel.doc.layers.keys()].join() + ' ' + [...sel.doc.textStyles.keys()].join());
const back = readDxf(writeDxf2000(sel.doc).text);
ok(back.entities.length === 2 && !back.layers.some((l) => l.name === 'LEFT'), 'the file holds the selection', back.entities.length + ' ' + back.layers.map((l) => l.name).join());
ok(d2.model.size === 4 && d2.layers.size === 4, 'the drawing is untouched');

// ---- the PURGE list ----
const p = new Doc();
p.load({ meta: { name: 'P' }, layers: [{ name: '0', color: 7 }, { name: 'Defpoints', color: 7 }, { name: 'USED', color: 1, linetype: 'LT-LAYER' }, { name: 'CUR', color: 2 }, { name: 'UNUSED1', color: 3 }, { name: 'UNUSED2', color: 4 }, { name: 'ONLYINBLOCK', color: 5 }],
  linetypes: [{ name: 'LT-LAYER', pattern: [1, -1] }, { name: 'LT-SPARE', pattern: [2, -1] }, { name: 'LT-ENT', pattern: [3, -1] }],
  textStyles: [['Standard', { font: 'txt', h: 0, wf: 1, obl: 0 }], ['Used', { font: 'txt', h: 0, wf: 1, obl: 0 }], ['Spare', { font: 'txt', h: 0, wf: 1, obl: 0 }], ['ViaDim', { font: 'txt', h: 0, wf: 1, obl: 0 }], ['Cur', { font: 'txt', h: 0, wf: 1, obl: 0 }]],
  dimStyles: [['DimUsed', { txsty: 'ViaDim' }], ['DimSpare', {}]] });
p.change('make', () => {
  p.defineBlock({ name: 'KEPT', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: 'ONLYINBLOCK', x1: 0, y1: 0, x2: 1, y2: 1 }] });
  p.defineBlock({ name: 'LONELY', base: { x: 0, y: 0 }, entities: [{ type: 'insert', layer: '0', block: 'CHILD', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }] });
  p.defineBlock({ name: 'CHILD', base: { x: 0, y: 0 }, entities: [] });
  p.add({ type: 'insert', layer: 'USED', block: 'KEPT', x: 0, y: 0, sx: 1, sy: 1, rot: 0 });
  p.add({ type: 'text', layer: 'USED', x: 0, y: 0, h: 1, s: 'a', style: 'Used', lt: 'LT-ENT' });
  p.add({ type: 'dim', layer: 'USED', dimstyle: 'DimUsed', kind: 'linear', x1: 0, y1: 0, x2: 1, y2: 0, px: 0, py: 1 });
});
p.current.layer = 'CUR'; p.current.textStyle = 'Cur';
const list = unused(p);
const names = (g) => (list.find((x) => x.kind === g)?.items || []).map((i) => i.name).join();
ok(names('block') === 'LONELY', 'only the unused block, not the one it holds', names('block'));
ok(names('layer') === 'UNUSED1,UNUSED2', 'unused layers; 0, Defpoints, current, used and block layers not offered', names('layer'));
ok(names('linetype') === 'LT-SPARE', 'unused linetype', names('linetype'));
ok(names('textStyle') === 'Spare', 'unused text style; Standard, current, used and a dim style’s not offered', names('textStyle'));
ok(names('dimStyle') === 'DimSpare', 'unused dimension style', names('dimStyle'));
ok(list.every((g) => g.count === g.items.length && g.bytes > 0 && g.items.every((i) => i.bytes > 0)), 'each item has about how big it is', J(list.map((g) => [g.kind, g.bytes])));
const undoN = p.undoStack.length;
let r = purge(p, [{ kind: 'layer', name: 'USED' }, { kind: 'layer', name: 'UNUSED1' }, { kind: 'layer', name: '0' }]);
ok(r.removed.length === 1 && p.layers.has('USED') && p.layers.has('0') && !p.layers.has('UNUSED1') && p.layers.has('UNUSED2'), 'a used or never-offered name is never removed', J(r));
p.undo();
r = purge(p, null);
ok(p.undoStack.length === undoN + 1 && !p.blocks.has('LONELY') && p.blocks.has('CHILD') && r.freed === 1, 'all ticked, one step; the freed block is left and counted', J(r));
p.undo();
ok(p.blocks.has('LONELY') && p.layers.has('UNUSED1') && p.layers.has('UNUSED2') && p.linetypes.has('LT-SPARE') && p.textStyles.has('Spare') && p.dimStyles.has('DimSpare') && p.layers.size === 7, 'one Undo brings all back');
r = purge(p, null, { nested: true });
ok(!p.blocks.has('CHILD') && !p.blocks.has('LONELY') && r.freed === 0, 'nested too', J(r.removed.map((x) => x.name)));
p.redo(); p.undo();
ok(p.blocks.has('CHILD') && p.blocks.has('LONELY'), 'nested undo');
p.change('xref', () => { p.defineBlock({ name: 'LINK', base: { x: 0, y: 0 }, entities: [], xref: { path: 'a.dwg' } }); p.addLayer({ name: 'LINK|Walls', color: 1 }); });
ok(!unused(p, { sizes: false }).some((g) => g.items.some((i) => /^LINK/.test(i.name))), 'a linked drawing and its layers are in use');

// ---- the old PURGE path: -PURGE, a script, and no dialog host ----
async function run(line, { dialog = false, script = false } = {}) {
  const d = new Doc();
  d.load({ meta: { name: 'E' }, layers: [{ name: '0', color: 7 }, { name: 'SPARE', color: 1 }] });
  d.change('make', () => d.defineBlock({ name: 'B', base: { x: 0, y: 0 }, entities: [] }));
  const log = []; let asked = 0;
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => log.push(s), prompt() {}, setSelection() {}, preview() {} };
  if (dialog) host.purgeDialog = async () => { asked++; };
  const eng = new Engine(d, host);
  eng.text(line, script ? { script: true } : {});
  await eng.done;
  return { block: d.blocks.has('B'), layer: d.layers.has('SPARE'), asked };
}
let x = await run('-PURGE', { dialog: true });
ok(!x.block && x.layer && !x.asked, '-PURGE: unused blocks only, no questions', J(x));
x = await run('-PU', { dialog: true });
ok(!x.block && !x.asked, '-PU', J(x));
x = await run('PURGE', { dialog: true, script: true });
ok(!x.block && x.layer && !x.asked, 'PURGE from a script keeps the old way', J(x));
x = await run('PURGE', { dialog: true });
ok(x.block && x.asked === 1, 'PURGE typed opens the list', J(x));
x = await run('PU');
ok(!x.block, 'PURGE with no dialog host (tests, headless) as before', J(x));

// ---- close the others ----
{
  const node = () => ({ hidden: false, closest: () => null, replaceChildren() {}, append() {}, querySelector: () => null });
  const el = () => ({ addEventListener() {}, append() {}, classList: { add() {}, remove() {} } });
  globalThis.document ??= { querySelector: () => null };
  const d = new Doc(); d.load({ meta: { name: 'A' } });
  const view = { panes: null, beforeSwap() {}, afterSwap() {}, invalidate() {}, restorePanes() {}, fitPaneTo() {} };
  const answers = [];
  const tabs = createDocTabs({ doc: d, view, engine: { busy: false }, host: { setSelection() {}, cancelEdit() {} }, strip: node(), el, t: (k) => k, ask: async () => answers.shift(), saveCopy: async () => d.markSaved(), refresh() {} });
  await tabs.add({ name: 'B' }); await tabs.add({ name: 'C' });
  const nm = () => tabs.list.map((t) => tabs.docOf(t.id).meta.name).join();
  tabs.docOf(1).savedVersion = -1;
  answers.push('cancel');
  ok(!(await tabs.closeOthers(tabs.list[1].id)) && nm() === 'A,B,C', 'Close the others: Cancel stops', nm());
  answers.push('discard');
  ok((await tabs.closeOthers(tabs.list[1].id)) && nm() === 'B' && d.meta.name === 'B', 'Close the others leaves the clicked one', nm());
}

console.log(`save-purge-tabs: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
