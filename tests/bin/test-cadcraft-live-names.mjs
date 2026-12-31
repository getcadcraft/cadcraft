#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-live-names.mjs — in a live session a step is called after the command that made it, for Undo and Redo and for
 * the others ("changed that last: LINE"). Drawings and engines as in test-cadcraft-live.mjs, with a stand-in for the connection:
 * no session server is needed.
 * Usage: node bin/test-cadcraft-live-names.mjs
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

/** Keeps what the drawing hands over and undoes it, as live-client.js does once the host has taken each edit. */
class Connection {
  constructor(adapter) { this.adapter = adapter; this.sent = []; this.undoStack = []; this.redoStack = []; }
  on() { return () => {}; }
  localChange(step) { this.sent.push(step.label); this.undoStack.push(step); this.redoStack = []; }
  turn(from, to) { const s = from.pop(); if (!s) return false; this.adapter.apply(s.inverse, 'undo'); to.push({ label: s.label, ops: s.inverse, inverse: s.ops }); return true; }
  undo() { return this.turn(this.undoStack, this.redoStack); }
  redo() { return this.turn(this.redoStack, this.undoStack); }
}
function drawing(live = true) {
  const doc = new Doc(), log = [], host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), shift: false,
    print: (s) => log.push(s), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: () => doc.all()[0]?.id ?? null, pickWindow: () => [], zoomExtents: () => {}, zoomWindow: () => {},
  };
  const eng = new Engine(doc, host), groups = new Map();
  let n = 0;
  const adapter = createLive(doc, { engine: eng, group: () => { if (!eng.busy) return 's' + (++n); if (!groups.has(eng.done)) groups.set(eng.done, 'c' + (++n)); return groups.get(eng.done); } });
  const c = new Connection(adapter);
  if (live) adapter.bind(c);
  /** Type the lines → the last line of the history. */
  const type = async (...lines) => { for (const l of lines) { eng.text(l); await tick(); } await eng.done; return log[log.length - 1]; };
  return { doc, eng, c, type, host };
}

for (const live of [false, true]) {
  const { doc, type } = drawing(live), where = live ? 'in a live session' : 'alone';
  await type('LINE', '0,0', '10,0', '10,10', '');
  await type('CIRCLE', '50,50', '5');
  await type('MOVE', 'ALL', '', '0,0', '100,0');
  is([await type('U'), await type('U'), await type('U')], ['Undid MOVE', 'Undid CIRCLE', 'Undid LINE'], `U, ${where}`);
  is(doc.all().length, 0, `U takes all of it back, ${where}`);
  is([await type('REDO'), await type('REDO'), await type('REDO')], ['Redid LINE', 'Redid CIRCLE', 'Redid MOVE'], `REDO, ${where}`);
  is(doc.all().length, 3, `REDO brings all of it back, ${where}`);
}
{
  const { doc, eng, c, type } = drawing();
  await type('LINE', '0,0', '10,0', '10,10', '20,10', '');
  is(c.sent, ['LINE', 'LINE', 'LINE'], 'each part of a command goes out under its name');
  c.sent.length = 0;
  await type('LINE', '0,50', '10,50', '10,60', 'U', '');
  is(c.sent, ['LINE', 'LINE', 'LINE'], 'so does U inside the command');
  c.sent.length = 0;
  await type('L', '0,80', '5,80', '');
  is(c.sent, ['LINE'], 'an alias goes out under the full name');
  c.sent.length = 0;
  doc.change('Properties', () => doc.update(doc.all()[0].id, { ...doc.all()[0], color: 1 }));
  is(c.sent, ['Properties'], 'a change made with no command running keeps its own name');
  c.sent.length = 0;
  await eng.runTool('_drag', async () => { doc.change('Stretch', () => doc.update(doc.all()[0].id, { ...doc.all()[0], x2: 11 })); });
  is(c.sent, ['Stretch'], 'and so does one made with a pointer tool');
  doc.change('Color', () => doc.update(doc.all()[0].id, { ...doc.all()[0], color: 2 }));
  is(c.sent, ['Stretch', 'Color'], 'also after a tool has ended');
  c.sent.length = 0;
  eng.text('LINE'); await tick(); eng.text('0,0'); await tick(); eng.text('1,1'); await tick(); eng.escape(); await eng.done;
  doc.change('Color', () => doc.update(doc.all()[0].id, { ...doc.all()[0], color: 3 }));
  is(c.sent, ['LINE', 'Color'], 'or after a command that was cancelled');
}
for (const live of [false, true]) {
  const { doc, c, type, host } = drawing(live), where = live ? 'in a live session' : 'alone';
  await type('LINE', '0,0', '10,0', '');
  /** The page writes a pan or zoom inside a viewport as a step of its own when the next command starts (cadcraft.js onCommand). */
  const pan = (color) => { host.onCommand = (name) => { if (!name) return; host.onCommand = null; doc.change('Viewport view', () => doc.update(doc.all()[0].id, { ...doc.all()[0], color })); }; };
  pan(1);
  is(await type('U'), 'Undid Viewport view', `a step made as U starts keeps its own name, ${where}`);
  await type('LINE', '0,0', '10,0', '');
  c.sent.length = 0;
  pan(2);
  await type('LINE', '0,5', '10,5', '');
  if (live) is(c.sent, ['Viewport view', 'LINE'], 'and one made as LINE starts');
}
for (const live of [false, true]) {
  const { doc, eng, type } = drawing(live), where = live ? 'in a live session' : 'alone';
  const line = (x) => ({ type: 'line', x1: x, y1: 0, x2: x, y2: 5, layer: '0' });
  /** As TRIM and EXTEND do: a step for each pick, and U takes the last one back. */
  await eng.run('TRIM', { name: 'TRIM', aliases: [], fn: async () => { doc.change('inner', () => doc.add(line(1))); doc.change('inner', () => doc.add(line(2))); doc.undo(); } });
  is(doc.all().length, 1, `U inside a command takes its last step back, ${where}`);
  is(await type('U'), 'Undid TRIM', `and U after it names the command, ${where}`);
  is(doc.all().length, 0, `and takes back the rest, ${where}`);
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
