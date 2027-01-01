#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-live-undo.mjs — Undo and Redo of what never leaves the window in a live session: the current layer and the block
 * editor's own objects. Two windows with a stand-in for the connection that passes each edit on: no session server is needed.
 * Usage: node bin/test-cadcraft-live-undo.mjs
 */
import fs from 'node:fs';

const D = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const load = (f) => import(new URL(f, D));
const { init } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(new URL('lang/en.json', D), 'utf8')) });
const { Doc } = await load('doc.js');
const { Engine } = await load('commands.js');
const { createLive } = await load('live.js');

let passed = 0, failed = 0;
const is = (got, want, what) => { if (JSON.stringify(got) === JSON.stringify(want)) passed++; else { failed++; console.log(`  FAIL ${what} — ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); } };
const tick = () => new Promise((r) => setTimeout(r, 0));

function win(live) {
  const doc = new Doc(), log = [], w = { doc, sent: [], peers: [] }, host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), shift: false,
    print: (s) => log.push(s), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: () => null, pickWindow: () => [], zoomExtents: () => {}, zoomWindow: () => {},
  };
  doc.addLayer({ name: 'Walls', color: 1 }); doc.addLayer({ name: 'Doors', color: 2 });
  doc.change('setup', () => doc.defineBlock({ name: 'CHAIR', base: { x: 0, y: 0 }, entities: [{ type: 'circle', layer: '0', cx: 0, cy: 0, r: 1 }] }));
  doc.undoStack.length = 0;
  const eng = new Engine(doc, host);
  if (live) {
    const groups = new WeakMap(); let n = 0;   // one group a command, else one a step, as the app has it
    w.adapter = createLive(doc, { engine: eng, group: () => { if (!eng.busy) return 's' + (++n); if (!groups.has(eng.done)) groups.set(eng.done, 'c' + (++n)); return groups.get(eng.done); } });
    const pass = (ops) => { w.sent.push(ops); for (const p of w.peers) p.adapter.apply(structuredClone(ops), 'remote'); };
    const c = w.c = { c: live, undoStack: [], redoStack: [], on: () => () => {}, localChange: (s) => { pass(s.ops); c.undoStack.push(s); c.redoStack = []; },
      undo: () => turn(c.undoStack, c.redoStack), redo: () => turn(c.redoStack, c.undoStack) };
    const turn = (from, to) => { const s = from.pop(); if (!s) return false; w.adapter.apply(s.inverse, 'undo'); pass(s.inverse); to.push({ ...s, ops: s.inverse, inverse: s.ops }); return true; };
    w.adapter.bind(c);
  }
  w.eng = eng;
  w.type = async (...lines) => { for (const l of lines) { eng.text(l); await tick(); } await eng.done; return log[log.length - 1]; };
  w.layers = () => [...doc.layers.values()].map((l) => l.name + ' ' + l.color).join(', ');
  w.setLayers = (fn, current = doc.current.layer) => doc.change('Layer', () => doc.setLayerState({ list: fn([...doc.layers.values()]), current }));
  return w;
}
function pair() { const a = win(1), b = win(2); a.peers = [b]; b.peers = [a]; return [a, b]; }

// ---- the current layer: each person's own ----
{
  const [a, b] = pair();
  a.setLayers((l) => l, 'Walls');
  is([a.sent.length, a.doc.current.layer, b.doc.current.layer], [0, 'Walls', '0'], 'the current layer is not sent');
  b.setLayers((l) => [...l.map((x) => (x.name === 'Doors' ? { ...x, color: 6 } : x)), { ...l[1], name: 'Roof', color: 4 }]);
  is([a.layers(), a.doc.undo()], ['0 7, Walls 1, Doors 6, Roof 4', 'Layer'], 'Undo of the current layer');
  is([a.doc.current.layer, a.layers(), a.layers() === b.layers()], ['0', '0 7, Walls 1, Doors 6, Roof 4', true], 'keeps the layers others made and changed since');
  a.doc.redo();
  is([a.doc.current.layer, a.layers() === b.layers()], ['Walls', true], 'and so does Redo');
  b.setLayers((l) => l.filter((x) => x.name !== 'Walls'));
  a.doc.undo(); a.doc.redo();
  is([a.doc.current.layer, a.layers()], ['0', '0 7, Doors 6, Roof 4'], 'a layer someone deleted since does not come back as the current one');
}
{
  const [a, b] = pair();   // a step a command takes back itself (Undo inside it) goes through the drawing's own Undo
  await a.type('LINE', '0,0', '1,1', '');
  a.setLayers((l) => l.map((x) => (x.name === 'Walls' ? { ...x, color: 3 } : x)));
  b.setLayers((l) => [...l, { ...l[1], name: 'Roof', color: 4 }]);
  a.doc.rollback(a.doc.undoStack.pop().ops);
  is(a.layers(), '0 7, Walls 1, Doors 2, Roof 4', 'only the layer that step changed goes back');
}
// the same step taken back while a command runs, after someone else worked on the layers: both windows end alike
const frozen = (l) => l.map((x) => (x.name === 'Walls' ? { ...x, frozen: true } : x));
for (const [what, theirs, want] of [
  ['its color changed', (b) => b.setLayers((l) => l.map((x) => (x.name === 'Walls' ? { ...x, color: 5 } : x))), '0 7, Walls 5, Doors 2'],
  ['the layers in another order', (b) => b.setLayers((l) => [l[0], l[2], l[1]]), '0 7, Doors 2, Walls 1'],
  ['it renamed', (b) => b.doc.setLayer('Walls', { name: 'Brick' }), '0 7, Brick 1, Doors 2'],
  ['it deleted', (b) => b.setLayers((l) => l.filter((x) => x.name !== 'Walls')), '0 7, Doors 2'],
]) {
  const [a, b] = pair(), table = (w) => JSON.stringify([...w.doc.layers.values()]);
  a.eng.text('LINE'); await tick();
  a.setLayers(frozen); theirs(b); a.doc.undo();
  is([a.layers(), table(a) === table(b)], [want, true], `a layer step taken back inside a command, ${what} by someone else meanwhile`);
}
{
  const a = win(0);
  a.setLayers((l) => [l[0], { ...l[2], color: 5 }, { ...l[1], name: 'New' }], 'New');
  a.doc.undo();
  is([a.layers(), a.doc.current.layer], ['0 7, Walls 1, Doors 2', '0'], 'alone, Undo puts the whole layer list back, in its order');
  a.doc.redo();
  is([a.layers(), a.doc.current.layer], ['0 7, Doors 5, New 1', 'New'], 'and Redo likewise');
}

// ---- the block editor ----
for (const live of [false, true]) {
  const [a, b] = live ? pair() : [win(0)], where = live ? 'in a live session' : 'alone';
  await a.type('LINE', '0,0', '1,1', '');
  await a.type('BEDIT', 'CHAIR');
  if (live) { a.adapter.lidOf(a.doc.space); a.sent.length = 0; }   // the others are told which space a person is in
  await a.type('CIRCLE', '0,0', '4');
  await a.type('LINE', '0,0', '3,0', '');
  is(a.doc.all().length, 3, `drawn in the block editor, ${where}`);
  await a.type('U');
  is([a.doc.all().map((e) => e.type), a.doc.model.size], [['circle', 'circle'], 1], `U in the block editor takes back the last thing drawn there, ${where}`);
  await a.type('REDO');
  is(a.doc.all().length, 3, `REDO brings it back, ${where}`);
  if (live) is(a.sent.length, 0, 'none of it is sent before BCLOSE');
  await a.type('BCLOSE', 'S');
  is([a.doc.blocks.get('CHAIR').entities.length, a.doc.model.size], [3, 1], `BCLOSE saves the block, ${where}`);
  if (live) is(b.doc.blocks.get('CHAIR').entities.length, 3, 'in the other window too');
}
for (const live of [false, true]) {   // a layer made there goes out at once: Undo takes it back in its turn, and not something in the drawing instead
  const [a, b] = live ? pair() : [win(0)], where = live ? 'in a live session' : 'alone', now = () => [a.doc.all().length, a.doc.layers.has('Seat'), a.doc.model.size];
  await a.type('LINE', '0,0', '1,1', '');
  await a.type('BEDIT', 'CHAIR');
  await a.type('CIRCLE', '0,0', '4');
  a.setLayers((l) => [...l, { ...l[1], name: 'Seat' }]);
  a.doc.change('both', () => { a.doc.setLayerState({ list: [...a.doc.layers.values(), { name: 'Back', color: 3 }], current: '0' }); a.doc.add({ type: 'circle', layer: 'Back', cx: 0, cy: 0, r: 2 }); });
  const seen = [now()];
  for (const k of ['U', 'U', 'U', 'REDO', 'REDO', 'REDO']) { await a.type(k); seen.push(now()); }
  is(seen, [[3, true, 1], [2, true, 1], [2, false, 1], [1, false, 1], [2, false, 1], [2, true, 1], [3, true, 1]], `U and REDO in the block editor with a layer made there, ${where}`);
  if (live) is([b.layers(), b.doc.model.size], [a.layers(), 1], 'the other window has the same layers');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
