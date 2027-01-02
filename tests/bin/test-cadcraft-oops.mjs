#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-oops.mjs — OOPS, BASE, REVERSE (oops-cmd.js), SCALETEXT and JUSTIFYTEXT (scaletext-cmd.js), at the command line and in a LISP
 * routine.
 * Usage: node bin/test-cadcraft-oops.mjs        (npm test; or node tests/bin/test-cadcraft-oops.mjs from the clone)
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

await load('oops-cmd.js');
const ST = await load('scaletext-cmd.js');
const { installDimAssoc, reassociate, linkCount } = await load('dims-assoc.js');
const { textCorners } = await load('geom.js');
const GR = await load('groups.js');
const SS = await load('selsets.js');
const PS = await load('groups.js');
const { addShapeWithFill } = await load('fill.js');
const { wblockDoc } = await load('wblock.js');
const Dxf = await load('dxf.js');
const Dxf2000 = await load('dxf2000.js');
await load('tables-cmd.js');
const TC = await load('tables-cad.js');
const AR = await load('arrays.js');
await load('arrays-cmd.js');

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const R = (v) => +(+v).toFixed(4) + 0;
const line = (x1, y1, x2, y2, o = {}) => ({ type: 'line', layer: '0', color: null, x1, y1, x2, y2, ...o });
const text = (x, y, s, o = {}) => ({ type: 'text', layer: '0', color: null, x, y, h: 2.5, rot: 0, s, ha: 'left', va: 'baseline', wf: 1, ...o });

function start(...objects) {
  const doc = new Doc(), said = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, hit: null, view: { scale: 1 }, pickAt() { return this.hit; } };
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

// OOPS
{ const h = start(line(0, 0, 1, 0), line(0, 1, 1, 1), line(0, 2, 1, 2)), [a, b, c] = h.ids, was = JSON.stringify(h.doc.get(a));
  const none = await run(h, 'OOPS'); same([none.at(-1).startsWith('Nothing to bring back'), h.doc.all().length], [true, 3], 'OOPS before anything is erased');
  await run(h, 'ERASE', { select: [a, b] }); await run(h, 'CIRCLE', '5,5', '1'); const said = await run(h, 'OOPS');
  same([!!h.doc.get(a), !!h.doc.get(b), !!h.doc.get(c), kinds(h).filter((k) => k === 'circle').length, said.at(-1)], [true, true, true, 1, '2 objects are back.'], 'OOPS brings the erased objects back and keeps the circle drawn since');
  same(JSON.stringify(h.doc.get(a)), was, 'each as it was, with its own id');
  const again = await run(h, 'OOPS'); same([again.at(-1), h.doc.all().length], ['What was erased last is back already.', 4], 'a second OOPS has nothing left');
  h.doc.undo(); same([!!h.doc.get(a), h.doc.all().length], [false, 2], 'OOPS is one undo step'); h.doc.redo(); same([!!h.doc.get(a), h.doc.all().length], [true, 4], 'and Redo does it again'); }
{ const h = start(line(0, 0, 1, 0)); await run(h, 'ERASE', { select: h.ids }); h.doc.undo(); const said = await run(h, 'OOPS'); same([said.at(-1), h.doc.all().length], ['What was erased last is back already.', 1], 'after Undo brought them back'); }
{ const h = start(line(0, 0, 1, 0), line(0, 1, 1, 1)); await run(h, 'ERASE', { select: [h.ids[0]] }); await run(h, 'ERASE', { select: [h.ids[1]] }); await run(h, 'OOPS'); same([!!h.doc.get(h.ids[0]), !!h.doc.get(h.ids[1])], [false, true], 'only the last ERASE'); }
{ const h = start(line(0, 0, 1, 0)); await run(h, 'ERASE', { select: h.ids }); await run(h, 'NEWLAYOUT'); const n = h.doc.all().length, said = await run(h, 'OOPS'); same([h.doc.space !== h.doc.model, said.at(-1).includes('another sheet'), h.doc.all().length], [true, true, n], 'erased in the model, asked for on a sheet: it says where'); await run(h, 'MODEL'); await run(h, 'OOPS'); same(kinds(h), ['line'], 'and works there'); }
// a table, an array: the block they are drawn from goes with them, and comes back
const shape = (h) => JSON.stringify([h.doc.all(), [...h.doc.blocks]]);
{ const h = start(line(0, 0, 1, 0)); await run(h, 'TABLE', '3', '3', '2.5', '0,0'); const tb = h.doc.all().find((e) => e.type === 'insert'), was = shape(h), name = tb?.block; h.host.selection = new Set(h.doc.all().map((e) => e.id)); await run(h, 'ERASE'); same([h.doc.all().length, h.doc.blocks.has(name)], [0, false], '(a table and its block are erased)');
  const said = await run(h, 'OOPS'); same([said.at(-1), shape(h) === was, !!TC.tableOf(h.doc.get(tb.id), h.doc)], ['2 objects are back.', true, true], 'OOPS brings back a table'); h.doc.undo(); same([h.doc.all().length, h.doc.blocks.size], [0, 0], 'Undo'); h.doc.redo(); same(shape(h), was, 'Redo');
  h.doc.undo(); await run(h, 'TABLE', '2', '2', '2.5', '90,0'); const other = h.doc.all()[0]; same(other.block, name, '(a table drawn since takes the free name)'); const mine = JSON.stringify(h.doc.blocks.get(name)); await run(h, 'OOPS'); const back = h.doc.get(tb.id);
  same([back.block !== name, JSON.stringify(h.doc.blocks.get(name)) === mine, TC.tableOf(back, h.doc)?.cols.length, TC.tableOf(h.doc.get(other.id), h.doc)?.cols.length], [true, true, 3, 2], 'then the old one comes back under another name'); }
{ const h = start(line(0, 0, 1, 0)); await run(h, 'ARRAYRECT', { select: h.ids }, 'AS', 'Y', 'COU', '3', '2', ''); const e = h.doc.all()[0], was = shape(h); same([h.doc.all().length, !!AR.arrayOf(e)], [1, true], '(an associative array)'); await run(h, 'ERASE', { select: [e.id] }); same([h.doc.all().length, h.doc.blocks.size], [0, 0], '(erased with its blocks)');
  await run(h, 'OOPS'); same([shape(h) === was, !!AR.arrayOf(h.doc.get(e.id))], [true, true], 'OOPS brings back an associative array');
  await run(h, 'ERASE', { select: [e.id] }); h.doc.change('x', () => { h.doc.defineBlock({ name: '*U1', base: { x: 0, y: 0 }, entities: [line(0, 0, 9, 9)] }); h.doc.defineBlock({ name: '*U2', base: { x: 0, y: 0 }, entities: [line(0, 0, 8, 8)] }); h.doc.add({ type: 'insert', layer: '0', color: null, block: '*U1', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }); h.doc.add({ type: 'insert', layer: '0', color: null, block: '*U2', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }); });
  await run(h, 'OOPS'); const b = h.doc.get(e.id), a = AR.arrayOf(b), items = h.doc.blocks.get(b.block).entities; same([items.length, new Set(items.map((x) => x.block)).size, items[0].block === a?.src, h.doc.blocks.get(a?.src)?.entities[0].x2, ['*U1', '*U2'].includes(a?.src)], [6, 1, true, 1, false], 'also when both its block names are taken by then'); }
{ const h = start(line(0, 0, 1, 0), line(0, 1, 1, 1)); await run(h, 'BLOCK', 'Door', '0,0', { select: h.ids }); same(kinds(h), ['insert'], '(BLOCK typed by a person leaves a reference)'); await run(h, 'OOPS'); same(kinds(h), ['line', 'line', 'insert'], 'OOPS after BLOCK'); }

// BASE and INSBASE
{ const h = start(); h.eng.run('BASE'); await wait(2); same(h.eng.promptText(), 'Enter base point <0,0>:', 'BASE shows the point it has'); h.eng.text('10,20'); await wait(2); same([h.doc.meta.insbase, h.eng.running], [{ x: 10, y: 20 }, null], 'BASE sets it');
  const steps = h.doc.undoStack.length; await run(h, 'BASE', ''); same([h.doc.meta.insbase, h.doc.undoStack.length], [{ x: 10, y: 20 }, steps], 'Enter keeps it');
  await lisp(h, '(progn (setq p (getvar "INSBASE")) (setvar "INSBASE" (list 3.0 4.0)) (command "_.POINT" p))'); const p = h.doc.all().find((e) => e.type === 'point'); same([h.doc.meta.insbase, [p?.x, p?.y]], [{ x: 3, y: 4 }, [10, 20]], 'INSBASE reads and sets it in a routine');
  await lisp(h, '(command "_.BASE" "1,2")'); same([h.doc.meta.insbase, h.ask], [{ x: 1, y: 2 }, ''], 'BASE in a routine');
  const at = (out) => { const s = typeof out === 'string' ? out : out.text ?? new TextDecoder('latin1').decode(out.bytes ?? out), m = /\$INSBASE\r?\n\s*10\r?\n\s*([^\r\n]+)\r?\n\s*20\r?\n\s*([^\r\n]+)/.exec(s); return m ? [+m[1], +m[2]] : null; };
  same(at(Dxf.writeDxf(h.doc)), [1, 2], 'DXF R12 keeps it'); }

// REVERSE
const ends = (e) => (e.type === 'line' ? [e.x1, e.y1, e.z1 ?? 0, e.x2, e.y2, e.z2 ?? 0] : e.pts.map((p) => [p.x, p.y, R(p.b || 0)]));
{ const h = start(line(0, 0, 5, 1, { z1: 3 }), { type: 'poly', layer: '0', color: null, closed: false, pts: [{ x: 0, y: 0, b: 0.5 }, { x: 4, y: 0 }, { x: 4, y: 4 }] }, { type: 'circle', layer: '0', color: null, cx: 0, cy: 0, r: 1 });
  const said = await run(h, 'REVERSE', { select: h.ids }); same([ends(h.doc.get(h.ids[0])), ends(h.doc.get(h.ids[1])), said.slice(-2)], [[5, 1, 0, 0, 0, 3], [[4, 4, 0], [4, 0, -0.5], [0, 0, 0]], ['1 object is no line, polyline or spline and stays as it is.', '2 objects are turned round.']], 'REVERSE: a line with its heights and a polyline with an arc; a circle stays');
  await lisp(h, '(command "_.REVERSE" (ssget "_X" \'((0 . "LINE"))) "")'); same([ends(h.doc.get(h.ids[0])), h.ask], [[0, 0, 3, 5, 1, 0], ''], 'REVERSE in a routine'); }
{ installDimAssoc(Doc); const h = start(line(0, 0, 10, 0), { type: 'poly', layer: '0', color: null, closed: false, pts: [{ x: 0, y: 5 }, { x: 10, y: 5 }, { x: 10, y: 9 }] }), [a, b] = h.ids, dims = [];
  h.doc.change('x', () => { for (const [x, y, u, v] of [[0, 0, 0, 5], [10, 0, 10, 9]]) dims.push(h.doc.add({ type: 'dim', kind: 'linear', layer: '0', color: null, p1: { x, y }, p2: { x: u, y: v }, at: { x: 20, y: 2 }, rot: Math.PI / 2 }).id); });
  h.doc.change('x', () => { reassociate(h.doc, dims[0], { p1: { id: a, g: 'p1' }, p2: { id: b, g: 'v0' } }); reassociate(h.doc, dims[1], { p1: { id: a, g: 'p2' }, p2: { id: b, g: 'v2' } }); });
  const where = () => dims.map((id) => { const d = h.doc.get(id); return [d.p1.x, d.p1.y, d.p2.x, d.p2.y, linkCount(d)]; }), was = where(); same(was, [[0, 0, 0, 5, 2], [10, 0, 10, 9, 2]], '(two dimensions tied to the line and the polyline)');
  await run(h, 'REVERSE', { select: [a, b] }); same(where(), was, 'dimensions tied to the ends stay where they are, and tied');
  h.doc.change('x', () => h.doc.update(a, { ...h.doc.get(a), x2: -3 })); same(where()[0], [-3, 0, 0, 5, 2], 'and follow the end they were on'); await run(h, 'PEDIT', { pick: b }, 'R', ''); same(where()[1], was[1], 'PEDIT Reverse too'); }

// SCALETEXT
const box = (e) => textCorners(e).map((p) => [R(p.x), R(p.y)]);
const told = (e) => [R(e.x), R(e.y), R(e.h)];
{ const h = start(text(0, 0, 'One'), text(10, 0, 'Two', { h: 5 }), line(0, 0, 1, 1)); const said = await run(h, 'SCALETEXT', { select: h.ids }, '', '10'); same([h.ids.slice(0, 2).map((id) => told(h.doc.get(id))), said.includes('1 object is no text and stays as it is.'), said.at(-1), h.ask], [[[0, 0, 10], [10, 0, 10]], true, '2 texts changed.', ''], 'SCALETEXT: one height for all, each at its own insertion point'); }
{ const h = start(text(0, 0, 'One'), text(10, 0, 'Two', { h: 5 })); await run(h, 'SCALETEXT', { select: h.ids }, 'E', 'S', '2'); same(h.ids.map((id) => told(h.doc.get(id))), [[0, 0, 5], [10, 0, 10]], 'Scale factor: each by 2'); h.doc.undo(); same(h.ids.map((id) => h.doc.get(id).h), [2.5, 5], 'one undo step'); }
{ const h = start(text(0, 0, 'One'), text(10, 0, 'Two', { h: 7 })); const said = await run(h, 'SCALETEXT', { select: [h.ids[0]] }, 'E', 'M', { pick: h.ids[1] }); same([h.doc.get(h.ids[0]).h, said.at(-2)], [7, 'Height = 7'], 'Match object'); }
{ const h = start(text(3, 4, 'One two', { rot: 0.5 })), e = h.doc.get(h.ids[0]), b = box(e); await run(h, 'SCALETEXT', { select: h.ids }, 'TR', '5'); const o = h.doc.get(h.ids[0]), n = box(o); same([n[2], o.ha, o.va, R(Math.hypot(n[1][0] - n[0][0], n[1][1] - n[0][1]) / Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]))], [b[2], 'left', 'baseline', 2], 'from the top right of turned text: that corner stays, the justification too'); }
{ const h = start(text(0, 0, 'Some words that wrap in here', { va: 'top', ww: 20 })); await run(h, 'SCALETEXT', { select: h.ids }, 'E', 'S', '3'); same([h.doc.get(h.ids[0]).ww, h.doc.get(h.ids[0]).h], [60, 7.5], 'a paragraph keeps its line breaks'); }
{ const h = start(text(0, 0, 'One')); const said = await run(h, 'SCALETEXT', { select: h.ids }, 'E', '0', '4'); same([h.doc.get(h.ids[0]).h, said.includes('It must be more than zero.')], [4, true], 'a height of 0 is asked again'); }
{ const h = start(text(0, 0, 'One'), text(10, 0, 'Two')); await lisp(h, '(command "_.SCALETEXT" (ssget "_X") "" "_E" 6)'); same([h.ids.map((id) => h.doc.get(id).h), h.ask], [[6, 6], ''], 'SCALETEXT in a routine');
  await lisp(h, '(command "_.SCALETEXT" (ssget "_X") "" "_MC" "_S" 0.5)'); same([h.ids.map((id) => h.doc.get(id).h), h.ask], [[3, 3], ''], 'and with a factor'); }

// JUSTIFYTEXT
for (const key of ['L', 'C', 'M', 'R', 'TL', 'TC', 'TR', 'ML', 'MC', 'MR', 'BL', 'BC', 'BR']) for (const [s, o] of [['Word', { rot: 0.7 }], ['Two\nlines', { va: 'top' }], ['Some words that wrap', { ww: 15, va: 'middle', ha: 'right' }]]) {
  const h = start(text(3, 4, s, o)), b = box(h.doc.get(h.ids[0])); await run(h, 'JUSTIFYTEXT', { select: h.ids }, key); same(box(h.doc.get(h.ids[0])), b, `JUSTIFYTEXT ${key}: "${s.replace('\n', ' / ')}" stays where it is`);
}
{ const h = start(text(0, 0, 'Word')); await run(h, 'JUSTIFYTEXT', { select: h.ids }, 'R'); const e = h.doc.get(h.ids[0]); same([e.ha, e.va, e.x > 1, R(e.y)], ['right', 'baseline', true, 0], 'the insertion point goes to the right end'); await lisp(h, '(command "_.JUSTIFYTEXT" (ssget "_X") "" "_TC")'); same([h.doc.get(h.ids[0]).ha, h.doc.get(h.ids[0]).va, h.ask], ['center', 'top', ''], 'JUSTIFYTEXT in a routine'); }
same([ST.rejustify(text(0, 0, 'a\nb', { va: 'bottom' }), 'L').va, ST.rejustify(text(0, 0, 'a'), 'L')?.va], ['top', 'baseline'], 'Left is the top of a paragraph and the baseline of a line');

// what comes back with the objects
const groups = (h) => [...GR.listGroups(h.doc)].map(([n, g]) => n + ':' + g.ids.length);
{ const h = start(line(0, 0, 1, 0), line(0, 1, 1, 1), line(0, 2, 1, 2)); h.doc.change('x', () => { GR.makeGroup(h.doc, 'G1', h.ids); }); h.doc.change('x', () => { SS.saveSet(h.doc, 'MySet', [h.ids[1]]); });
  PS.setPickStyle(0); await run(h, 'ERASE', { select: [h.ids[1], h.ids[2]] }); same(groups(h), ['G1:1'], '(two of three are erased)'); await run(h, 'OOPS'); same([groups(h), SS.findSet(h.doc, 'MySet')?.ids], [['G1:3'], [h.ids[1]]], 'OOPS: the objects are in their group and their selection set again');
  same(h.doc.all().map((e) => e.id), h.ids, 'and where they were in the draw order'); h.doc.undo(); h.doc.redo(); same(h.doc.all().map((e) => e.id), h.ids, 'after Undo and Redo too');
  await run(h, 'COPY', { select: [...h.ids] }, '0,0', '9,0', ''); same(groups(h), ['G1:3', '*A1:3'], 'a copy of the group is a group of its own, as before'); PS.setPickStyle(1); }
{ const h = start(line(0, 0, 1, 0)); await run(h, 'ERASE', { select: h.ids }); await run(h, 'CIRCLE', '5,5', '1'); await run(h, 'OOPS'); same(kinds(h), ['line', 'circle'], 'the only object of a drawing comes back under what was drawn since'); }
{ const h = start(); let shape; h.doc.change('x', () => { shape = addShapeWithFill(h.doc, { type: 'poly', layer: '0', color: null, closed: true, pts: [[0, 0], [9, 0], [9, 9], [0, 9]].map(([x, y]) => ({ x, y, b: 0 })) }, { kind: 'solid', color: 1 }); }); same(kinds(h), ['poly', 'hatch'], '(a shape with its fill)');
  await run(h, 'ERASE', { select: [shape.id] }); same(kinds(h), [], '(the fill goes with its shape)'); await run(h, 'OOPS'); same(kinds(h), ['poly', 'hatch'], 'OOPS brings the fill back too'); }
{ const h = start(line(0, 0, 1, 0)); h.doc.change('x', () => { h.doc.defineBlock({ name: 'Door', base: { x: 0, y: 0 }, entities: [line(0, 0, 1, 0)] }); h.ids.push(h.doc.add({ type: 'insert', layer: '0', color: null, block: 'Door', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }).id); });
  await run(h, 'ERASE', { select: [...h.ids] }); h.doc.change('x', () => h.doc.removeBlock('Door')); const said = await run(h, 'OOPS'); same([kinds(h), said.slice(-2)], [['line'], ['1 block reference stays away: its block is no longer in the drawing.', '1 object is back.']], 'a reference whose block was purged stays away'); }
{ const h = start(line(0, 0, 1, 0)); await run(h, 'ERASE', { select: h.ids }); await run(h, 'OOPS'); h.doc.undo(); const said = await run(h, 'OOPS'); same([said.at(-1), kinds(h)], ['1 object is back.', ['line']], 'OOPS, Undo, OOPS'); }
{ const h = start(line(0, 0, 1, 0)); h.doc.liveHook = { step() {}, undo() {}, undone() {} }; await run(h, 'ERASE', { select: h.ids }); await run(h, 'OOPS'); const again = await run(h, 'OOPS'); same([kinds(h), again.at(-1)], [['line'], 'What was erased last is back already.'], 'in a live session it comes as a new object, once'); }

// REVERSE: the widths stay with their segment
const widths = (e) => (e.closed ? e.pts : e.pts.slice(0, -1)).map((p) => [p.x, p.sw ?? null, p.ew ?? null]);
for (const closed of [false, true]) { const h = start({ type: 'poly', layer: '0', color: null, closed, pts: [{ x: 0, y: 0, b: 0, sw: 0, ew: 2 }, { x: 10, y: 0, b: 1, sw: 1, ew: 1 }, { x: 20, y: 5, b: 0, ...(closed ? { sw: 3, ew: 4 } : {}) }] }), was = widths(h.doc.get(h.ids[0]));
  await run(h, 'REVERSE', { select: h.ids }); same(widths(h.doc.get(h.ids[0])), closed ? [[20, 1, 1], [10, 2, 0], [0, 4, 3]] : [[20, 1, 1], [10, 2, 0]], 'REVERSE turns the widths round' + (closed ? ', closed' : '')); await run(h, 'REVERSE', { select: h.ids }); same([widths(h.doc.get(h.ids[0])), h.doc.get(h.ids[0]).pts.map((p) => p.b)], [was, [0, 1, 0]], 'twice is as it was'); }

// BASE
{ const h = start(line(0, 0, 1, 0)); await run(h, 'BASE', '3,4'); same(wblockDoc(h.doc, { whole: true }).doc.meta.insbase, { x: 3, y: 4 }, 'the whole drawing written by WBLOCK has the base point'); same(wblockDoc(h.doc, { ids: new Set(h.ids) }).doc.meta.insbase ?? null, null, 'chosen objects do not');
  await run(h, 'NEWLAYOUT'); const said = await run(h, 'BASE'); same([h.doc.meta.insbase, said.at(-1)], [{ x: 3, y: 4 }, 'The base point belongs to the model. Go there first, then type BASE.'], 'not on a sheet'); await lisp(h, '(command "_.BASE" "7,7,0")'); same([h.doc.meta.insbase, h.said.some((s) => /Unknown command/.test(s))], [{ x: 3, y: 4 }, false], 'nor in a routine'); }

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
