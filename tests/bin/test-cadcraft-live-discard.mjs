#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-live-discard.mjs — going back to an earlier point in a live session: REFCLOSE and BCLOSE with Discard, the preview of
 * an assistant's edit, Undo in the assistants' list. Two windows, each a drawing with an engine as in test-cadcraft-live.mjs, with a
 * stand-in for the connection that checks and passes on each edit as the host does: no session server is needed.
 * Usage: node bin/test-cadcraft-live-discard.mjs
 */
import fs from 'node:fs';

const D = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const load = (f) => import(new URL(f, D));
const { init } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(new URL('lang/en.json', D), 'utf8')) });
const { Doc } = await load('doc.js');
const { Engine, closeRefEdit } = await load('commands.js');
const { createLive } = await load('live.js');

let passed = 0, failed = 0;
const is = (got, want, what) => { if (JSON.stringify(got) === JSON.stringify(want)) passed++; else { failed++; console.log(`  FAIL ${what} — ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); } };
const tick = () => new Promise((r) => setTimeout(r, 0));
const quiet = console.error; console.error = () => {};

/** One person's connection: passes each edit on to the other window and keeps it for Undo, as live-client.js does. */
class Connection {
  constructor(w) { this.w = w; this.peers = []; this.refused = []; this.undoStack = []; this.redoStack = []; }
  on() { return () => {}; }
  send(ops) { for (const p of this.peers) { const no = p.adapter.validate(ops); if (no) return this.refused.push(no); } for (const p of this.peers) p.adapter.apply(structuredClone(ops), 'remote'); return 0; }
  localChange(step) { if (this.send(step.ops)) { this.w.adapter.apply(step.inverse, 'rollback'); return; } this.undoStack.push(step); this.redoStack = []; }
  turn(from, to) {
    const s = from.pop();
    if (!s) return false;
    const inverse = this.w.adapter.invert(s.inverse);
    this.w.adapter.apply(s.inverse, 'undo'); this.send(s.inverse); to.push({ label: s.label, ops: s.inverse, inverse });
    return true;
  }
  undo() { return this.turn(this.undoStack, this.redoStack); }
  redo() { return this.turn(this.redoStack, this.undoStack); }
}
function win(live) {
  const doc = new Doc(), log = [], w = { doc, log }, host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), shift: false,
    print: (s) => log.push(s), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: () => null, pickWindow: () => [], zoomExtents: () => {}, zoomWindow: () => {},
  };
  doc.change('setup', () => {
    doc.addLayer({ name: 'Walls', color: 1 });
    doc.defineBlock({ name: 'CHAIR', base: { x: 0, y: 0 }, entities: [{ type: 'circle', layer: '0', cx: 0, cy: 0, r: 1 }, { type: 'line', layer: '0', x1: 0, y1: 0, x2: 1, y2: 0 }] });
    w.ref = doc.add({ type: 'insert', layer: '0', block: 'CHAIR', x: 20, y: 20, sx: 1, sy: 1, rot: 0 }).id;
  });
  for (const e of doc.all()) if (e.key !== undefined) e.key = 'f' + e.id;   // both windows opened one file
  doc.undoStack.length = 0;
  const undo = doc.undo.bind(doc);
  w.undos = 0;
  doc.undo = () => { if (++w.undos > 200) throw new Error('undo never ends'); return undo(); };
  const eng = w.eng = new Engine(doc, host), groups = new Map();
  let n = 0;
  if (live) {
    w.adapter = createLive(doc, { engine: eng, group: () => { if (!eng.busy) return 's' + (++n); if (!groups.has(eng.done)) groups.set(eng.done, 'c' + (++n)); return groups.get(eng.done); } });
    w.c = new Connection(w);
    w.adapter.bind(w.c);
    w.c.c = live; doc.nextId = live * 1000000 + 1;
  }
  /** Type the lines → the last line of the history. */
  w.type = async (...lines) => { for (const l of lines) { eng.text(l); await tick(); } await eng.done; return log[log.length - 1]; };
  w.edit = async (name) => { host.selection = new Set([w.ref]); return w.type(name); };
  w.kinds = () => doc.all().map((e) => e.type).sort().join(' ');
  return w;
}
function pair() { const a = win(1), b = win(2); a.c.peers = [b]; b.c.peers = [a]; return [a, b]; }
/** One part of the test: an error in it is a failure, and the rest still runs. */
const part = async (name, fn) => { try { await fn(); } catch (err) { failed++; console.log(`  FAIL ${name} — ${err.message}`); } };
const newLayer = (doc, name) => doc.change('Layer', () => doc.setLayerState({ list: [...doc.layers.values(), { ...doc.layers.get('Walls'), name }], current: doc.current.layer }));
const same = (a, b) => a.adapter.hash({ order: false }) === b.adapter.hash({ order: false });

for (const live of [false, true]) {
  const where = live ? 'in a live session' : 'alone', [a, b] = live ? pair() : [win(0)];
  await a.type('LINE', '0,0', '10,0', '');
  await a.edit('REFEDIT');
  is(a.kinds(), 'circle insert line line', `REFEDIT opens the block, ${where}`);
  await a.type('CIRCLE', '50,50', '5');
  await a.type('MOVE', 'ALL', '', '0,0', '3,0');
  is([await a.type('REFCLOSE', 'D'), a.kinds(), a.undos < 200], ['Discarded the changes to "CHAIR".', 'insert line', true], `REFCLOSE Discard, ${where}`);
  is([a.doc.refEdit, a.doc.blocks.get('CHAIR').entities.length, a.doc.redoStack.length], [null, 2, 0], `the block is as it was, ${where}`);
  if (live) is([b.kinds(), same(a, b), a.c.refused], ['insert line', true, []], 'the other window has the same');
  is([await a.type('U'), a.kinds()], [live ? 'Undid add' : 'Undid LINE', 'insert'], `U takes back what came before the edit, ${where}`);
  is([await a.type('REDO'), a.kinds()], [live ? 'Redid add' : 'Redid LINE', 'insert line'], `and REDO brings it back, ${where}`);
}
await part('another person works on', async () => {
  const [a, b] = pair();
  await a.type('LINE', '0,0', '10,0', '');
  await a.edit('REFEDIT');
  await a.type('CIRCLE', '50,50', '5');
  const mine = a.doc.all().filter((e) => e.type === 'circle').map((e) => e.id);
  await b.type('CIRCLE', '90,90', '2');                                                   // the other person works on
  b.doc.change('Erase', () => b.doc.remove(mine[0]));                                    // and erases one of the opened objects
  const line = a.doc.all().find((e) => e.type === 'line' && e.x2 === 10).id;
  b.doc.change('Color', () => b.doc.update(line, { ...b.doc.get(line), color: 3 }));
  is([await a.type('REFCLOSE', 'D'), a.kinds(), b.kinds()], ['Discarded the changes to "CHAIR".', 'circle insert line', 'circle insert line'], 'Discard leaves what the other person drew');
  is([a.doc.get(line).color, same(a, b), a.c.refused], [3, true, []], 'and what they changed');
  is([await b.type('U'), b.doc.get(line).color ?? null, same(a, b)], ['Undid Color', null, true], 'their own Undo still works');
});
await part('U during the edit', async () => {
  const [a, b] = pair();
  await a.edit('REFEDIT');
  await a.type('CIRCLE', '50,50', '5');
  await a.type('U');
  await a.type('LINE', '5,5', '6,6', '');
  await a.type('REFCLOSE', 'D');
  is([a.kinds(), same(a, b), a.c.refused], ['insert', true, []], 'U during the edit, then Discard');
  is([await a.type('U'), await a.type('REDO'), a.kinds(), b.kinds()], ['Nothing to undo.', 'Nothing to redo.', 'insert', 'insert'], 'nothing of a discarded edit is left to undo or redo');
  await a.type('LINE', '0,0', '1,1', '');
  is([await a.type('U'), a.kinds(), same(a, b)], ['Undid add', 'insert', true], 'Undo goes on with what comes after');
});
await part('new layers', async () => {
  const [a, b] = pair();
  await a.edit('REFEDIT');
  for (const name of ['Mine', 'Shared']) newLayer(a.doc, name);
  b.doc.change('add', () => b.doc.add({ type: 'line', layer: 'Shared', x1: 0, y1: 0, x2: 1, y2: 1 }));
  closeRefEdit(a.doc, false);                                                            // the Discard button: no command runs
  is([a.kinds(), [...a.doc.layers.keys()], same(a, b), a.c.refused], ['insert line', ['0', 'Walls', 'Shared'], true, []], 'a new layer goes again, one that someone else drew on by then stays');
});
await part('the block editor', async () => {
  const [a, b] = pair();
  await a.type('LINE', '0,0', '10,0', '');
  await a.type('BEDIT', 'CHAIR');
  await a.type('CIRCLE', '0,0', '4');
  newLayer(a.doc, 'New');
  is([await a.type('BCLOSE', 'D'), a.undos < 200, a.kinds(), a.doc.blocks.get('CHAIR').entities.length, a.doc.layers.has('New'), same(a, b)], ['Changes to block "CHAIR" discarded.', true, 'insert line', 2, false, true], 'BCLOSE Discard after making a layer in the block editor');
});
await part('a preview', async () => {
  const [a, b] = pair();
  await a.type('LINE', '0,0', '10,0', '');
  const depth = a.doc.mark();
  await a.type('CIRCLE', '50,50', '5'); await a.type('MOVE', 'ALL', '', '0,0', '3,0');
  a.doc.undoTo(depth, true);                                                             // the preview of an assistant's edit
  is([a.kinds(), a.doc.all().find((e) => e.type === 'line').x1, same(a, b), a.doc.mark()], ['insert line', 0, true, depth], 'a preview takes back its own steps only');
  await a.type('CIRCLE', '50,50', '5');
  a.doc.undoTo(depth);                                                                   // Undo in the assistants' list
  is([a.kinds(), await a.type('U') !== 'Nothing to undo.', a.kinds(), same(a, b)], ['insert line', true, 'circle insert line', true], 'Undo in the list can itself be undone');
});
await part('one command', async () => {
  const [a, b] = pair();
  await a.eng.run('ROUTINE', { name: 'ROUTINE', aliases: [], fn: async (c) => {
    c.doc.change('add', () => c.doc.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 1, y2: 1 }));
    const m = c.doc.mark();
    c.doc.change('add', () => c.doc.add({ type: 'circle', layer: '0', cx: 0, cy: 0, r: 1 }));
    c.doc.undoTo(m, true);
    c.doc.change('add', () => c.doc.add({ type: 'point', layer: '0', x: 0, y: 0 }));
  } });
  is([a.kinds(), same(a, b)], ['insert line point', true], 'inside one command');
  await a.type('U');
  is([a.kinds(), same(a, b)], ['insert', true], 'and one U still takes back the whole command');
});

console.error = quiet;
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
