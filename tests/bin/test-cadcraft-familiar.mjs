#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-familiar.mjs — OPTIONS, DSETTINGS, HYPERLINK, MREDO and ADDSELECTED (familiar-cmd.js), and the names QNEW, QUIT, EXIT, OS
 * and MTEDIT.
 * Usage: node bin/test-cadcraft-familiar.mjs        (npm test; or node tests/bin/test-cadcraft-familiar.mjs from the clone)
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

const { commandFor } = await load('familiar-cmd.js');
await load('leader-cmd.js');
await load('spline-cmd.js');
const { setObjectStyle, objectStyle } = await load('stb.js');
const { withGradient, gradOf } = await load('hatch-gradient.js');
const { runInput } = await load('agents.js');
const script = async (h, text) => { await runInput(h.eng, h.doc, h.host, text, { capture: () => () => {} }); await wait(20); h.ask = h.eng.running ? h.eng.promptText() : ''; if (h.ask) { h.eng.escape(); await wait(2); } };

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


// names
same(['QNEW', 'QUIT', 'EXIT', 'OS', 'MTEDIT', 'OP', 'PREFERENCES', 'DS', 'SE', '-HYPERLINK'].map((n) => Cmd.lookup(n)?.name), ['NEW', 'CLOSEALL', 'CLOSEALL', 'OSNAP', 'TEXTEDIT', 'OPTIONS', 'OPTIONS', 'DSETTINGS', 'DSETTINGS', 'HYPERLINK'], 'the other names');
{ const h = start(); let open = 0; const none = await run(h, 'OPTIONS'); h.host.openSettings = () => { open++; return true; }; const said = await run(h, 'OP'); same([none.at(-1), open, said.length], ['The Settings window is in the app.', 1, 1], 'OPTIONS opens the Settings window'); }
{ const h = start(); let open = 0; h.host.openSnapKinds = () => { open++; }; const said = await run(h, 'DS'); same([open, said.at(-1).includes('POLARANG')], [1, true], 'DSETTINGS opens the object snaps and says where the rest is'); }

// HYPERLINK
const urls = (h) => h.ids.map((id) => h.doc.get(id).url ?? null);
{ const h = start(line(0, 0, 1, 0), line(0, 1, 1, 1), line(0, 2, 1, 2)), [a, b] = h.ids, steps = h.doc.undoStack.length; const said = await run(h, 'HYPERLINK', '', { select: [a, b] }, 'https://example.org/a b');
  same([urls(h), said.at(-1), h.doc.undoStack.length - steps], [['https://example.org/a b', 'https://example.org/a b', null], '2 objects have the link https://example.org/a b now.', 1], 'HYPERLINK: an address for two objects, one undo step');
  await run(h, 'HYPERLINK', 'I', { select: [a] }, ''); same(urls(h)[0], 'https://example.org/a b', 'Enter keeps the address'); await run(h, 'HYPERLINK', 'I', { select: [a] }, 'www.example.org'); same(urls(h)[0], 'https://www.example.org', 'www. gets its https://');
  const off = await run(h, 'HYPERLINK', 'R', { select: [a, b] }); same([urls(h), off.at(-1)], [[null, null, null], 'The links are taken off 2 objects.'], 'Remove'); h.doc.undo(); same(urls(h), ['https://www.example.org', 'https://example.org/a b', null], 'Undo'); 
  const none = await run(h, 'HYPERLINK', 'I', { select: [h.ids[2]] }, ''); same([none.at(-1), urls(h)[2]], ['No address, so nothing is changed.', null], 'no address'); }
{ const h = start(line(0, 0, 1, 0)); await lisp(h, '(command "_.-HYPERLINK" "_I" "_O" (ssget "_X") "" "plan.pdf" "Page 2" "The plan")'); same([urls(h), h.ask, h.said.some((s) => /Unknown command/.test(s))], [['plan.pdf#Page 2'], '', false], 'in a routine: object, address, place and description'); await lisp(h, '(command "_.-HYPERLINK" "_R" (ssget "_X") "")'); same([urls(h), h.ask], [[null], ''], 'Remove in a routine'); }

// MREDO
{ const h = start(); for (const x of [1, 2, 3, 4]) await run(h, 'LINE', x + ',0', x + ',1', ''); for (let i = 0; i < 4; i++) h.doc.undo(); const n = () => h.doc.all().length; same(n(), 0, '(four steps undone)');
  const said = await run(h, 'MREDO', '2'); same([n(), said.at(-1)], [2, '2 steps are redone.'], 'MREDO 2'); await run(h, 'MREDO', ''); same(n(), 3, 'Enter: the last one'); h.doc.undo(); await run(h, 'MREDO', 'A'); same(n(), 4, 'All'); const none = await run(h, 'MREDO', 'A'); same([n(), none.at(-1)], [4, 'Nothing to redo.'], 'nothing left');
  for (let i = 0; i < 4; i++) h.doc.undo(); await run(h, 'MREDO', '4'); same([n(), h.doc.undoStack.length], [4, 4], 'the steps stay apart'); await run(h, 'MREDO', '0'); same(h.ask !== '', true, '0 is asked again'); }

// ADDSELECTED
const look = (e) => [e.type, e.layer, e.color ?? null, e.lt ?? null, e.lw ?? null, e.tr ?? null, e.lts ?? null];
{ const own = { layer: 'Walls', color: 3, lt: 'DASHED', lw: 0.5, tr: 40, lts: 2 }, h = start({ ...line(0, 0, 1, 0), ...own }); const was = JSON.stringify(h.doc.current), steps = h.doc.undoStack.length;
  await run(h, 'ADDSELECTED', { pick: h.ids[0] }, '5,5', '6,6', '7,5', ''); same(h.doc.all().slice(1).map(look), [0, 1].map(() => ['line', 'Walls', 3, 'DASHED', 0.5, 40, 2]), 'ADDSELECTED: two more lines like the one picked'); same([JSON.stringify(h.doc.current) === was, h.doc.undoStack.length - steps], [true, 1], 'the current settings are as they were; one undo step');
  h.host.selection = new Set(h.ids); h.eng.run('ADDSELECTED'); await wait(2); h.eng.text('8,8'); await wait(1); h.eng.text('9,9'); await wait(1); h.eng.escape(); await wait(5); same([JSON.stringify(h.doc.current) === was, look(h.doc.all().at(-1))], [true, ['line', 'Walls', 3, 'DASHED', 0.5, 40, 2]], 'Esc ends it, and the settings go back too'); }
{ const h = start({ ...text(0, 0, 'A', { h: 7, color: 1 }) }); await run(h, 'ADDSELECTED', { pick: h.ids[0] }, '5,5', '', '', 'New', ''); const e = h.doc.all()[1]; same([e?.type, e?.s, e?.h, e?.color], ['text', 'New', 7, 1], 'a text of the same height'); }
{ const h = start({ type: 'circle', layer: '0', color: null, cx: 0, cy: 0, r: 1, lts: 3 }); h.doc.change('x', () => h.doc.update(h.ids[0], setObjectStyle(h.doc.get(h.ids[0]), 'Half tone'))); await run(h, 'ADDSELECTED', { pick: h.ids[0] }, '5,5', '2'); const e = h.doc.all()[1]; same([e?.type, e?.r, e?.lts, objectStyle(e)], ['circle', 2, 3, 'Half tone'], 'a circle with its plot style'); }
{ const h = start({ type: 'table', layer: '0', color: null, x: 0, y: 0 }); const said = await run(h, 'ADDSELECTED', { pick: h.ids[0] }); same([said.at(-1).startsWith('There is no command'), h.doc.all().length, h.ask], [true, 1, ''], 'a kind without such a command'); }
same([{ type: 'dim', kind: 'arc' }, { type: 'dim', kind: 'jogged' }, { type: 'mleader' }, { type: 'mleader', legacy: true }, { type: 'dim', kind: 'linear' }, { type: 'dim', kind: 'radius' }, { type: 'text', s: 'a', ww: 5 }, { type: 'text', s: 'a' }, { type: 'insert', block: 'Door' }, { type: 'insert', block: '*U1' }, { type: 'solid3d' }].map((e) => commandFor(start().doc, e)), ['DIMARC', 'DIMJOGGED', 'MLEADER', 'LEADER', 'DIMLINEAR', 'DIMRADIUS', 'MTEXT', 'TEXT', 'INSERT', null, null], 'the command for a kind of object');
{ const h = start({ type: 'dim', kind: 'linear', layer: 'Dims', color: 2, p1: { x: 0, y: 0 }, p2: { x: 5, y: 0 }, loc: { x: 2, y: 3 }, rot: 0, text: '', st: { ...start().doc.current.dim, txt: 9 } }); await run(h, 'ADDSELECTED', { pick: h.ids[0] }, '10,0', '20,0', '15,5'); const e = h.doc.all()[1]; same([e?.type, e?.layer, e?.color, e?.st.txt, h.doc.current.dim.txt === 9], ['dim', 'Dims', 2, 9, false], 'a dimension with the same style settings'); }


const square = (x) => ({ type: 'poly', layer: '0', color: null, closed: true, pts: [[x, 0], [x + 10, 0], [x + 10, 10], [x, 10]].map(([px, py]) => ({ x: px, y: py, b: 0 })) });
const loops = [[{ x: 0, y: 0, b: 0 }, { x: 10, y: 0, b: 0 }, { x: 10, y: 10, b: 0 }, { x: 0, y: 10, b: 0 }]];
{ const h = start({ ...line(0, 0, 1, 0), tr: 40 }); h.eng.run('ADDSELECTED'); await wait(2); h.host.hit = h.ids[0]; h.eng.click({ x: 0, y: 0 }); await wait(2); h.eng.text('5,5'); await wait(2); h.doc.model.set(50, { ...line(0, 9, 1, 9), id: 50 }); h.eng.text('6,6'); await wait(2); h.eng.text(''); await wait(5); same([h.doc.get(50).tr ?? null, h.doc.all().at(-1).tr], [null, 40], 'an object someone else draws meanwhile stays as it is'); }
{ const h = start({ ...line(0, 0, 1, 0), layer: 'Walls' }); h.doc.setLayer('Notes', {}); h.doc.change('x', () => h.doc.setLayer('Notes', {})); h.doc.current.layer = 'Notes'; await run(h, 'ADDSELECTED', { pick: h.ids[0] }, '5,5', '6,6', ''); same([h.doc.current.layer, h.doc.all().at(-1).layer], ['Notes', 'Walls'], 'the current layer is never changed'); }
for (const [what, hatch] of [['a gradient', withGradient({ type: 'hatch', layer: 'Fill', color: 2, loops, solid: true }, { type: 'LINEAR', c1: 1, c2: 5, angle: 0 })], ['a pattern of its own', { type: 'hatch', layer: 'Fill', color: 2, loops, solid: false, pattern: 'MYBRICK', pscale: 2, pangle: 0.5, patdef: [{ angle: 0, x: 0, y: 0, dx: 0, dy: 1, dashes: [] }], bg: 7, ox: 1, oy: 2 }], ['a solid fill', { type: 'hatch', layer: 'Fill', color: 2, loops, solid: true }]]) {
  const h = start(square(20), hatch); h.eng.hatch = { pattern: 'ANSI37', scale: 3, angle: 0, color: 4 }; await run(h, 'ADDSELECTED', { pick: h.ids[1] }, 'S', { select: [h.ids[0]] }, ''); const e = h.doc.all().at(-1), pick = (x) => JSON.stringify(['layer', 'color', 'solid', 'pattern', 'pscale', 'pangle', 'patdef', 'bg', 'ox', 'oy'].map((k) => x[k] ?? null).concat([gradOf(x)]));
  same([h.doc.all().length, e.type, pick(e) === pick(h.doc.get(h.ids[1])), h.eng.hatch, h.eng.hatchLib?.has('MYBRICK') ?? false], [3, 'hatch', true, { pattern: 'ANSI37', scale: 3, angle: 0, color: 4 }, false], 'a hatch with ' + what);
}
{ const st = { ...start().doc.current.dim }, h = start({ type: 'dim', kind: 'linear', layer: 'Walls', color: 2, p1: { x: 0, y: 0 }, p2: { x: 5, y: 0 }, loc: { x: 2, y: 3 }, rot: 0, text: '', ann: true, as: 50, st: { ...st, scale: 50 } }); h.doc.change('x', () => h.doc.setMeta({ kindLayers: { dimension: 'Dims' } })); await run(h, 'ADDSELECTED', { pick: h.ids[0] }, '10,0', '20,0', '15,5'); const e = h.doc.all()[1]; same([e.layer, e.ann, e.as, e.st.scale], ['Walls', true, 50, 50], 'the layer of the picked object, not the one for its kind; annotative as it is'); }
{ const h = start({ type: 'mleader', layer: '0', color: 2, pts: [{ x: 0, y: 0 }, { x: 5, y: 5 }], dir: 1, s: 'A', h: 9, st: { asz: 8, dogleg: 7, gap: 6 }, mls: 'Big' }); h.doc.change('x', () => h.doc.setMeta({ mleaderStyles: { cur: 'Small', list: { Small: { h: 1, color: 6 }, Big: { h: 9 } } } })); await run(h, 'ADDSELECTED', { pick: h.ids[0] }, '10,0', '20,5', 'B', ''); const e = h.doc.all()[1]; same([e?.s, e?.mls, e?.h, e?.color, e?.st], ['B', 'Big', 9, 2, { asz: 8, dogleg: 7, gap: 6 }], 'a multileader with its style'); }
{ const h = start(line(0, 0, 1, 0), line(0, 1, 1, 1)); for (const [n, i] of [['Door', 0], ['Old', 1]]) await run(h, 'BLOCK', n, '0,0', { select: [h.ids[i]] }); const id = h.doc.all().find((e) => e.block === 'Door').id; same(h.eng.lastBlock, 'Old', '(the last block is Old)'); await lisp(h, '(command "_.ADDSELECTED" ' + "(ssname (ssget \"_X\" '((2 . \"Door\"))) 0)" + ' "30,30" "" "" "")'); const e = h.doc.all().at(-1); same([h.doc.all().length, e.block, e.x, e.id !== id, h.eng.lastBlock], [3, 'Door', 30, true, 'Old'], 'a block reference: the name is not asked, and the last block stays'); }

// -HYPERLINK: a next command is no place
{ const h = start(line(0, 0, 1, 0)); await script(h, '-HYPERLINK\nI\nALL\n\nhttps://s\nLINE\n100,0\n101,0\n\n'); same([h.doc.get(h.ids[0]).url, h.doc.all().length, h.ask], ['https://s', 2, ''], '-HYPERLINK in a script, then LINE'); }
{ const h = start(line(0, 0, 1, 0)); await script(h, '-HYPERLINK\nI\nO\nALL\n\nplan.pdf\n\n\nLINE\n100,0\n101,0\n\n'); same([h.doc.get(h.ids[0]).url, h.doc.all().length, h.ask], ['plan.pdf', 2, ''], 'empty lines for the place and the description'); }
{ const h = start(line(0, 0, 1, 0)); await lisp(h, '(command "_.-HYPERLINK" "_I" (ssget "_X") "" "plan.dwg" "Layout" "" "_.LINE" "5,5" "6,6" "")'); same([h.doc.get(h.ids[0]).url, h.doc.all().length, h.ask], ['plan.dwg#Layout', 2, ''], 'in a routine a word is the place, also when a command has that name'); }

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
