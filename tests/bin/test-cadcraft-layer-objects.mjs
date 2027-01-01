#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-layer-objects.mjs — LAYCUR, LAYLCK, LAYULK, SETBYLAYER and LAYERP (layer-object-cmd.js), at the command line and in a LISP
 * routine.
 * Usage: node bin/test-cadcraft-layer-objects.mjs        (npm test; or node tests/bin/test-cadcraft-layer-objects.mjs from the clone)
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
await load('layerline-cmd.js');
const { objectStyle, setObjectStyle } = await load('stb.js');
const { lastLayerChange } = await load('layer-object-cmd.js');
const { changeLayers } = await load('layertools.js');

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Layers Walls (red), Doors (green) and Notes (blue), with a line on each: a, b and c. 0 is current. */
function start() {
  const doc = new Doc(), said = [], ids = {};
  for (const [name, color] of [['Walls', 1], ['Doors', 3], ['Notes', 5]]) doc.setLayer(name, { color });
  doc.change('x', () => { ['Walls', 'Doors', 'Notes'].forEach((layer, i) => { ids['abc'[i]] = doc.add({ type: 'line', layer, color: null, x1: 0, y1: i * 10, x2: 10, y2: i * 10 }).id; }); });
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, hit: null, view: { scale: 1 },
    pickAt() { const e = doc.get(this.hit); return e && (doc.editable(e) || (h.eng.waiting?.opts?.locked && doc.lockedOnly(e))) ? e.id : null; } };
  const h = { doc, said, host, ids, eng: new Cmd.Engine(doc, host) };
  return h;
}
/** A command with these answers: text, or { pick: id }, or { select: [ids] } for a selection with Enter. */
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
const lisp = async (h, text) => { installLisp.ctx.runHidden(h.eng, '_LISPEVAL', text, { kind: 'eval', text }); await wait(30); h.ask = h.eng.running ? h.eng.promptText() : ''; if (h.ask) { h.eng.escape(); await wait(2); } };
const layer = (h, n) => h.doc.layers.get(n);

// LAYCUR
{ const h = start(), steps = h.doc.undoStack.length; const said = await run(h, 'LAYCUR', { select: [h.ids.a, h.ids.b] });
  same([h.doc.get(h.ids.a).layer, h.doc.get(h.ids.b).layer, h.doc.get(h.ids.c).layer], ['0', '0', 'Notes'], 'LAYCUR: the selected objects go to the current layer');
  same([said.at(-1), h.doc.undoStack.length - steps], ['2 objects moved to layer 0, the current layer.', 1], 'it says how many, as one undo step'); }
{ const h = start(); layer(h, 'Walls').locked = true; h.host.selection = new Set([h.ids.a, h.ids.c]); const said = await run(h, 'LAYCUR');
  same([h.doc.get(h.ids.a).layer, h.doc.get(h.ids.c).layer, said.some((s) => /locked/.test(s))], ['Walls', '0', true], 'objects on a locked layer stay, and it says so'); }
{ const h = start(); await lisp(h, '(command "_.LAYCUR" (ssget "_X" \'((8 . "Doors"))) "")'); same([h.doc.get(h.ids.b).layer, h.ask], ['0', ''], 'LAYCUR in a routine'); }

// LAYLCK, LAYULK
{ const h = start(); const said = await run(h, 'LAYLCK', { pick: h.ids.a }); same([layer(h, 'Walls').locked, layer(h, 'Doors').locked, said.at(-1), h.ask], [true, false, 'Layer Walls is locked.', ''], 'LAYLCK: one pick locks its layer');
  await run(h, 'LAYLCK', { pick: h.ids.a }); same(h.ask, 'Select an object on the layer to be locked:', 'LAYLCK does not pick on a locked layer, as other commands');
  const back = await run(h, 'LAYULK', { pick: h.ids.a }); same([layer(h, 'Walls').locked, back.at(-1), h.ask], [false, 'Layer Walls is unlocked.', ''], 'LAYULK takes an object on a locked layer');
  const again = await run(h, 'LAYULK', { pick: h.ids.a }); same(again.at(-1), 'Layer Walls is not locked.', 'LAYULK on a layer that is not locked says so');
  h.doc.undo(); same(layer(h, 'Walls').locked, true, 'Undo locks it again'); }
{ const h = start(); h.host.selection = new Set([h.ids.b]); await run(h, 'LAYLCK'); same([layer(h, 'Doors').locked, h.ask], [true, ''], 'with one object selected, LAYLCK takes that'); }
{ const h = start(); layer(h, 'Walls').locked = true; h.host.selection = new Set([h.ids.b]); await run(h, 'LAYULK', { pick: h.ids.a }); same([layer(h, 'Walls').locked, h.ask], [false, ''], 'LAYULK asks when the selected object is on no locked layer');
  layer(h, 'Walls').locked = true; h.host.selection = new Set([h.ids.a]); await run(h, 'LAYULK'); same([layer(h, 'Walls').locked, h.ask], [false, ''], 'and takes it when it is'); }
{ const h = start(); await run(h, 'LAYLCK', ''); same([h.ask, layer(h, 'Walls').locked], ['', false], 'Enter ends it'); }
{ const h = start(); await lisp(h, '(progn (command "_.LAYLCK" (ssname (ssget "_X" \'((8 . "Walls"))) 0)) (command "_.LAYLCK" (ssname (ssget "_X" \'((8 . "Notes"))) 0)))'); same([layer(h, 'Walls').locked, layer(h, 'Notes').locked, h.ask], [true, true, ''], 'LAYLCK in a routine');
  await lisp(h, '(command "_.LAYULK" (ssname (ssget "_X" \'((8 . "Walls"))) 0))'); same([layer(h, 'Walls').locked, layer(h, 'Notes').locked, h.ask], [false, true, ''], 'LAYULK in a routine, with an object on a locked layer'); }

// SETBYLAYER
const styled = (h, id, o) => h.doc.change('x', () => h.doc.update(id, { ...h.doc.get(id), ...o }));
const own = (e) => [e.color ?? null, e.lt ?? null, e.lw ?? null, e.tr ?? null, e.lts ?? null];
{ const h = start(); styled(h, h.ids.a, { color: 2, lt: 'DASHED', lw: 0.5, tr: 30, lts: 2 }); styled(h, h.ids.b, { color: 4 });
  const steps = h.doc.undoStack.length, said = await run(h, 'SETBYLAYER', { select: [h.ids.a, h.ids.c] }, '');
  same([own(h.doc.get(h.ids.a)), h.doc.get(h.ids.b).color, said.at(-1), h.ask], [[null, null, null, null, 2], 4, '1 object is set by its layer.', ''], 'SETBYLAYER: color, linetype, lineweight and transparency follow the layer; the linetype scale stays');
  same(h.doc.undoStack.length - steps, 1, 'one undo step'); }
{ const h = start(); styled(h, h.ids.a, { color: 0, lt: 'ByBlock', lw: -2 }); await run(h, 'SETBYLAYER', { select: [h.ids.a] }, 'N'); same(own(h.doc.get(h.ids.a)), [0, 'ByBlock', -2, null, null], 'ByBlock stays with No');
  await run(h, 'SETBYLAYER', { select: [h.ids.a] }, 'Y'); same(own(h.doc.get(h.ids.a)), [null, null, null, null, null], 'and goes with Yes'); }
/** Block Outer with a yellow line and Inner; Inner with a ByBlock line and a cyan line on a locked layer. */
function withBlocks() {
  const h = start();
  h.doc.change('x', () => {
    h.doc.defineBlock({ name: 'Inner', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: '0', color: 0, x1: 0, y1: 0, x2: 1, y2: 0 }, { type: 'line', layer: 'Notes', color: 4, x1: 0, y1: 0, x2: 1, y2: 1 }] });
    h.doc.defineBlock({ name: 'Outer', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: '0', color: 2, x1: 0, y1: 0, x2: 1, y2: 0 }, { type: 'insert', layer: '0', color: null, block: 'Inner', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }] });
    h.ids.d = h.doc.add({ type: 'insert', layer: 'Doors', color: 6, block: 'Outer', x: 5, y: 5, sx: 1, sy: 1, rot: 0 }).id;
  });
  layer(h, 'Notes').locked = true;
  return h;
}
const inside = (h) => ['Outer', 'Inner'].map((n) => h.doc.blocks.get(n).entities.map((e) => e.color ?? null));
{ const h = withBlocks(); await run(h, 'SETBYLAYER', { select: [h.ids.d] }, 'Y', 'N'); same([h.doc.get(h.ids.d).color, inside(h)], [null, [[2, null], [0, 4]]], 'a block reference, without what is in the block'); }
{ const h = withBlocks(), before = inside(h), said = await run(h, 'SETBYLAYER', { select: [h.ids.d] }, 'Y', 'Y'); same([h.doc.get(h.ids.d).color, inside(h), said.at(-1)], [null, [[null, null], [null, 4]], '1 object is set by its layer. 2 block definitions are changed too.'], 'with the blocks, nested ones too; objects on a locked layer stay');
  h.doc.undo(); same([h.doc.get(h.ids.d).color, inside(h)], [6, before], 'one Undo brings it all back'); }
{ const h = withBlocks(); await run(h, 'SETBYLAYER', { select: [h.ids.d] }, 'N', 'Y'); same(inside(h), [[null, null], [0, 4]], 'ByBlock No counts in the blocks too'); }
{ const h = start(); styled(h, h.ids.a, { color: 2 }); await lisp(h, '(command "_.SETBYLAYER" (ssget "_X") "" "_Y" "_Y")'); same(own(h.doc.get(h.ids.a))[0], null, 'SETBYLAYER in a routine'); }
{ const h = withBlocks(); await lisp(h, '(command "_.SETBYLAYER" (ssget "_X") "" "_Y" "_Y")'); same([inside(h), h.ask, h.said.some((s) => /Unknown command/.test(s))], [[[null, null], [null, 4]], '', false], 'a routine answers the question about the blocks'); }
{ // a dynamic block: its copy shows the first of two lines; the definition shows the second
  const h = start(), L = (y, color) => ({ type: 'line', layer: '0', color, x1: 0, y1: y, x2: 1, y2: y }), cols = (n) => { const b = h.doc.blocks.get(n); return [b.entities.map((e) => e.color), b.dyn.all.flat().map((e) => e.color)]; };
  h.doc.change('x', () => { h.doc.defineBlock({ name: 'Gate', base: { x: 0, y: 0 }, entities: [L(1, 3)], dyn: { def: true, all: [[L(0, 2)], [L(1, 3)]], shown: [false, true], ad: [], h: [] } });
    h.doc.defineBlock({ name: '*U1', base: { x: 0, y: 0 }, entities: [L(0, 2)], dyn: { of: 'Gate', all: [[L(0, 2)], [L(1, 3)]], shown: [true, false], ad: [], h: [] } }); h.ids.d = h.doc.add({ type: 'insert', layer: '0', color: null, block: '*U1', x: 5, y: 5, sx: 1, sy: 1, rot: 0 }).id; });
  await run(h, 'SETBYLAYER', { select: [h.ids.d] }, 'Y', 'Y'); same([cols('*U1'), cols('Gate')], [[[null], [null, null]], [[null], [null, null]]], 'a dynamic block: the states that are not shown, and the block it was made from, too'); }

{ const h = start(); styled(h, h.ids.a, setObjectStyle({}, 'Half tone')); same(objectStyle(h.doc.get(h.ids.a)), 'Half tone', '(a named plot style)'); await run(h, 'SETBYLAYER', { select: [h.ids.a] }, ''); same(objectStyle(h.doc.get(h.ids.a)), '', 'a named plot style goes too'); }

// LAYERP
const look = (h) => ['Walls', 'Doors', 'Notes'].map((n) => { const l = layer(h, n); return l ? [l.color, l.on ? '' : 'off', l.frozen ? 'frozen' : '', l.locked ? 'locked' : ''].filter((x) => x !== '').join(' ') : 'none'; });
{ const h = start(); h.doc.setLayer('Walls', { color: 30 }); h.doc.setLayer('Doors', { on: false }); h.doc.change('x', () => h.doc.add({ type: 'circle', layer: '0', color: null, cx: 0, cy: 0, r: 1 }));
  const n = h.doc.all().length, said = await run(h, 'LAYERP'); same([look(h), h.doc.all().length, said.at(-1)], [['30', '3', '5'], n, 'The layers are as they were before the last change to them.'], 'LAYERP takes back the last layer change and keeps the circle drawn after it');
  await run(h, 'LAYERP'); same(look(h), ['1', '3', '5'], 'again: the change before that');
  const none = await run(h, 'LAYERP'); same([look(h), none.at(-1)], [['1', '3', '5'], 'No earlier layer settings to go back to.'], 'a new layer is no change to take back');
  h.doc.undo(); same(look(h), ['30', '3', '5'], 'Undo takes the second LAYERP back'); await run(h, 'LAYERP'); same(look(h), ['1', '3', '5'], 'and LAYERP can do it again');
  h.doc.setLayer('Notes', { locked: true }); await run(h, 'LAYERP'); same(look(h), ['1', '3', '5'], 'a new change after LAYERP is the next to go'); same(lastLayerChange(h.doc), null, 'nothing is left then'); }
{ const h = start(); h.doc.setLayer('Walls', { color: 30 }); h.doc.setLayer('Walls', { name: 'Brick' }); await run(h, 'LAYERP'); same([layer(h, 'Brick')?.color, !!layer(h, 'Walls')], [1, false], 'a layer renamed since is found; the new name stays'); }
{ const h = start(); h.doc.setLayer('Walls', { name: 'Brick', color: 30 }); await run(h, 'LAYERP'); same([layer(h, 'Brick')?.color, !!layer(h, 'Walls')], [1, false], 'renamed and colored in one step: the color goes back, the name stays'); }
{ const h = start(); h.doc.setLayer('Doors', {}, { current: true }); await run(h, 'LAYERP'); same(h.doc.current.layer, '0', 'the current layer goes back too'); }
{ const h = start(); h.doc.setLayer('Walls', { color: 30 }); h.doc.setLayer('Notes', { color: 6 }); await run(h, 'LAYMRG', { pick: h.ids.c }, '', { pick: h.ids.b }, 'Y'); same(!!layer(h, 'Notes'), false, '(LAYMRG took Notes away)'); await run(h, 'LAYERP'); same([layer(h, 'Walls').color, !!layer(h, 'Notes')], [1, false], 'a change to a layer that is gone is passed over'); }
{ const h = start(); await run(h, 'LAYISO', { select: [h.ids.a] }); same(look(h), ['1', '3 off', '5 off'], '(LAYISO)'); await run(h, 'LAYERP'); same([look(h), h.doc.current.layer], [['1', '3', '5'], '0'], 'LAYERP after LAYISO'); const said = await run(h, 'LAYUNISO'); same([look(h), h.doc.current.layer, said.at(-1).includes('LAYISO')], [['1', '3', '5'], '0', true], 'LAYUNISO has nothing left to do then'); }
{ const h = start(); await lisp(h, '(progn (command "_.-LAYER" "_C" "4" "Walls" "_LO" "Doors" "") (command "_.LINE" "0,0" "1,1" "") (command "_.LAYERP"))'); same([look(h), h.doc.all().length, h.ask], [['1', '3', '5'], 4, ''], 'LAYERP in a routine takes the whole -LAYER back');
  await run(h, 'LAYERP'); same(look(h), ['1', '3', '5'], 'and nothing is left of that routine to take back'); }
{ const h = start(); h.doc.setLayer('Walls', { color: 30 }); h.doc.change('x', () => h.doc.remove(h.ids.a)); await run(h, 'LAYDEL', 'N', 'Walls', '', 'Y'); if (layer(h, 'Walls')) changeLayers(h.doc, 'x', (s) => { s.list = s.list.filter((l) => l.name !== 'Walls'); });
  h.doc.setLayer('Walls', { color: 7 }); same(layer(h, 'Walls').color, 7, '(a new layer Walls)'); await run(h, 'LAYERP'); same(layer(h, 'Walls').color, 7, 'a new layer with the name of a deleted one does not get its settings'); }
{ const h = start(), current = (n) => changeLayers(h.doc, 'CLAYER', (s) => { s.current = n; });
  h.doc.setLayer('Notes', {}); h.doc.setLayer('Spare', {}); current('Notes'); h.doc.setLayer('Walls', { frozen: true }); h.doc.setLayer('Spare', { on: false }); h.doc.setLayer('Walls', { frozen: false }); current('Walls');
  changeLayers(h.doc, 'LAYDEL', (s) => { s.list = s.list.filter((l) => l.name !== 'Notes'); }); await run(h, 'LAYERP'); same([layer(h, 'Spare').on !== false, !!layer(h, 'Walls').frozen, h.doc.current.layer], [true, false, 'Walls'], 'a step that could only freeze the current layer is passed over'); }
{ const h = start(); await run(h, 'LAYISO', { select: [h.ids.a] }); await run(h, 'LAYERP'); h.doc.undo(); same(look(h), ['1', '3 off', '5 off'], '(LAYISO, LAYERP, Undo)'); await run(h, 'LAYUNISO'); same(look(h), ['1', '3', '5'], 'LAYUNISO still knows what LAYISO did'); }
// in a live session Undo and other people change the layers without a step in this list
const other = (h, name, o) => Object.assign(layer(h, name), o);
{ const h = start(); h.doc.setLayer('Walls', { color: 31 }); other(h, 'Walls', { color: 1 }); other(h, 'Walls', { color: 90 }); await run(h, 'LAYERP'); same(look(h), ['90', '3', '5'], 'undone here, then colored by someone else: their color stays'); }
{ const h = start(); h.doc.setLayer('Walls', { color: 31, on: false }); other(h, 'Walls', { color: 90 }); await run(h, 'LAYERP'); same(look(h), ['90', '3', '5'], 'colored by someone else since: their color stays, and the rest goes back'); }
{ const h = start(); h.doc.setLayer('Walls', { color: 31 }); await run(h, 'LAYERP'); same(look(h), ['1', '3', '5'], '(LAYERP)'); other(h, 'Walls', { color: 31 }); await run(h, 'LAYERP'); same(look(h), ['1', '3', '5'], 'LAYERP, Undo and LAYERP again'); }
{ const h = start(); h.doc.setLayer('Walls', { color: 31 }); h.doc.setLayer('Walls', { color: 40 }); other(h, 'Walls', { color: 31 }); await run(h, 'LAYERP'); same(look(h), ['1', '3', '5'], 'the last change was undone: the one before it goes back'); }

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
