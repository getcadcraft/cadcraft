#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-live-discard.mjs — going back to an earlier point in a live session: REFCLOSE and BCLOSE with Discard, the preview of
 * an assistant's edit, Undo in the assistants' list. Two windows, each a drawing with an engine as in test-cadcraft-live.mjs, first with
 * a stand-in for the connection that checks and passes on each edit as the host does, then with the real live-client.js and a stand-in
 * for the session server that decides edits by the same rules, when the test says so: no session server is needed.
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
const { LiveClient, pack, unpack } = await load('live-client.js');

let passed = 0, failed = 0;
const is = (got, want, what) => { if (JSON.stringify(got) === JSON.stringify(want)) passed++; else { failed++; console.log(`  FAIL ${what} — ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); } };
const said = async (typed) => (await typed).split(' ')[0];                                 // "Undid", whatever the step is called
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
  is([await said(a.type('U')), a.kinds()], ['Undid', 'insert'], `U takes back what came before the edit, ${where}`);
  is([await said(a.type('REDO')), a.kinds()], ['Redid', 'insert line'], `and REDO brings it back, ${where}`);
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
  is([await said(a.type('U')), a.kinds(), same(a, b)], ['Undid', 'insert', true], 'Undo goes on with what comes after');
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

// ---- the real client: edits wait for an answer, and can be refused ----
/** The session server's part in an edit (LIVE-PROTOCOL § 6.2): holds and versions, then the same order for everyone. */
class Server {
  constructor() { this.seq = 0; this.keys = new Map(); this.holds = new Map(); this.conns = []; this.queue = []; }
  join(h) {
    const conn = { h, out: [], c: this.conns.push(null) };
    this.conns[conn.c - 1] = conn;
    queueMicrotask(() => h.open());
    return { close() {}, send: (bytes) => {
      const m = unpack(bytes), b = m.b;
      if (m.t === 'hello') conn.out.push({ t: 'welcome', q: 0, b: { c: conn.c, role: 'editor', prefix: 'p' + conn.c, token: 't', session: 's', catchup: 'none' } });
      else if (m.t === 'edit') this.queue.push({ conn, n: m.n, b });
      else if (m.t === 'hold') for (const k of b.keys) this.holds.set(k, conn);
      else if (m.t === 'release') this.holds.clear();
    } };
  }
  refusal({ conn, b }) {
    for (const t of b.touched) if ((t.m === 's' || t.m === 'd' || t.g) && this.holds.has(t.k) && this.holds.get(t.k) !== conn) return 'held';
    for (const t of b.touched) {
      const k = this.keys.get(t.k);
      if (t.m === 'c') { if (k && !k.gone) return 'exists'; } else if (k && k.gone) return 'deleted';
      if (t.m === 's' && t.r !== undefined && (k ? k.rev : 0) !== t.r) return 'changed';
    }
    return null;
  }
  decide() {
    for (const e of this.queue.splice(0)) {
      const reason = this.refusal(e);
      if (reason) { e.conn.out.push({ t: 'refuse', n: e.n, b: { n: e.n, reason } }); continue; }
      const q = ++this.seq;
      for (const t of e.b.touched) if (t.m !== 'r') this.keys.set(t.k, { rev: q, gone: t.m === 'd' });
      for (const c of this.conns) c.out.push({ t: 'commit', q, b: { ...e.b, c: e.conn.c, n: e.n } });
    }
    for (const c of this.conns) for (const m of c.out.splice(0)) c.h.message(pack(m));
  }
}
async function room() {
  const srv = new Server(), flushes = [], ws = [win(0), win(0)];
  for (const w of ws) {
    let n = 0;
    const eng = w.eng, groups = new Map();
    w.adapter = createLive(w.doc, { engine: eng, group: () => { if (!eng.busy) return 's' + (++n); if (!groups.has(eng.done)) groups.set(eng.done, 'c' + (++n)); return groups.get(eng.done); } });
    w.c = new LiveClient({ transport: (h) => srv.join(h), adapter: w.adapter, secure: false, setTimeout: () => 0, clearTimeout: () => {}, schedule: (f) => flushes.push(f) });
    w.adapter.bind(w.c);
    w.no = []; w.c.on('refused', (r) => w.no.push(r.reason));
    w.c.connect(); await tick(); srv.decide();
  }
  /** Every edit answered, and the answers applied. */
  const settle = async () => { for (let i = 0; i < 8; i++) { srv.decide(); for (const f of flushes.splice(0)) f(); await tick(); } };
  await settle();
  return [...ws, settle];
}
const recolor = (w, id, color) => w.doc.change('Color', () => w.doc.update(id, { ...w.doc.get(id), color }));
const layerColor = (w, name) => w.doc.layers.get(name).color;
const sheet = (w) => w.doc.change('Sheet', () => w.doc.setLayouts([...w.doc.layouts, { name: 'New', paper: { x0: 0, y0: 0, w: 100, h: 100 }, entities: new Map() }]));

await part('real client: REFEDIT', async () => {
  const [a, b, settle] = await room();
  await a.type('LINE', '0,0', '10,0', ''); await settle();
  await a.edit('REFEDIT'); await a.type('CIRCLE', '50,50', '5'); await settle();
  await a.type('REFCLOSE', 'D'); await settle();
  is([a.kinds(), b.kinds(), same(a, b), a.no], ['insert line', 'insert line', true, []], 'real client: Discard');
  await a.type('U'); await settle();
  is([a.kinds(), same(a, b)], ['insert', true], 'and U goes on with what came before the edit');
});
await part('real client: U', async () => {
  const [a, b, settle] = await room(), mark = a.doc.mark();
  recolor(a, a.ref, 3); await settle(); recolor(a, a.ref, 5); await settle(); a.doc.undo(); await settle();
  let id;
  a.doc.change('Draw', () => { id = a.doc.add({ type: 'point', layer: '0', x: 0, y: 0 }).id; }); await settle();
  a.doc.change('Erase', () => a.doc.remove(id)); await settle(); a.doc.undo(); await settle();
  a.doc.undoTo(mark, true); await settle();
  is([a.doc.get(a.ref).color ?? null, a.kinds(), same(a, b)], [null, 'insert', true], 'a second change or an erasure that U took back: the first change and the drawn object go too');
});
await part('real client: between two steps', async () => {
  const [a, b, settle] = await room(), mark = a.doc.mark();
  newLayer(a.doc, 'One'); await settle();
  b.doc.setLayer('Walls', { color: 4 }); recolor(b, b.ref, 6); await settle();
  newLayer(a.doc, 'Two'); a.doc.change('Move', () => a.doc.update(a.ref, { ...a.doc.get(a.ref), x: 9 })); await settle();
  a.doc.undoTo(mark, true); await settle();
  is([layerColor(a, 'Walls'), a.doc.get(a.ref).color, a.doc.get(a.ref).x, [...b.doc.layers.keys()], same(a, b)], [4, 6, 20, ['0', 'Walls'], true], 'what the other person changed between two of the steps stays');
});
await part('real client: a new sheet', async () => {
  const [a, b, settle] = await room(), mark = a.doc.mark();
  sheet(a); await settle();
  a.doc.change('Draw', () => a.doc.add({ type: 'point', layer: '0', x: 0, y: 0 }, a.doc.layouts[0].entities));
  b.doc.change('Draw', () => b.doc.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 1, y2: 1 }, b.doc.layouts[0].entities)); await settle();
  a.doc.undoTo(mark, true); await settle();
  is([a.doc.layouts.map((l) => [...l.entities.values()].map((e) => e.type)), same(a, b)], [[['line']], true], 'a new sheet that someone else drew on by then stays, with their work');
  const again = a.doc.mark();
  a.doc.change('Sheet', () => a.doc.setLayouts([])); sheet(a); await settle();
  a.doc.undoTo(again, true); await settle();
  is([a.doc.layouts.map((l) => l.entities.size), same(a, b)], [[1], true], 'one that was removed comes back, a new one nobody drew on goes');
});
await part('real client: only in this window', async () => {
  const [a, , settle] = await room();
  a.doc.change('Draw', () => a.doc.add({ type: 'point', layer: '0', x: 0, y: 0 })); await settle();
  const mark = a.doc.mark();
  a.doc.setLayer('Walls', {}, { current: true }); a.doc.change('Order', () => a.doc.reorder([a.doc.all()[1].id]));
  a.doc.undoTo(mark, true);
  is([a.doc.current.layer, a.kinds(), a.doc.all()[0].type], ['0', 'insert point', 'insert'], 'the current layer and the draw order are put back');
  await a.type('BEDIT', 'CHAIR'); a.adapter.lidOf(a.doc.space);                          // as presence does: it says which space is open
  const depth = a.doc.mark(), n = a.doc.count();
  await a.type('CIRCLE', '0,0', '4'); a.doc.undoTo(depth, true); await settle();
  is([a.doc.count(), a.no], [n, []], 'a preview in the block editor');
});
await part('real client: no answer yet', async () => {
  const [a, b, settle] = await room(), mark = a.doc.mark();
  a.doc.change('Block', () => a.doc.defineBlock({ ...a.doc.blocks.get('CHAIR'), entities: [] }));
  a.doc.undoTo(mark, true); await settle();
  is([a.doc.blocks.get('CHAIR').entities.length, b.doc.blocks.get('CHAIR').entities.length], [2, 2], 'a preview that redefines a block, put back before the session answered');
  await a.edit('REFEDIT'); await settle();
  const copy = [...a.doc.refEdit.ids][0];
  b.doc.change('Erase', () => b.doc.remove(copy)); closeRefEdit(a.doc, false); await settle();
  is([a.kinds(), b.kinds(), a.no.at(-1)], ['insert', 'insert', 'deleted'], 'the other person erased an opened object at the same moment: refused, then put back all the same');
});
await part('real client: held', async () => {
  const [a, b, settle] = await room();
  await a.type('LINE', '0,0', '10,0', ''); await a.edit('REFEDIT'); await settle();
  b.c.hold(['e:' + [...a.doc.refEdit.ids][0]]); closeRefEdit(a.doc, false); await settle();
  is([a.kinds(), a.no, same(a, b)], ['circle insert line line', ['held'], true], 'someone else has an opened object selected: Discard is refused');
  b.c.release(); await a.type('U'); await settle();
  is([a.kinds(), b.kinds()], ['insert line', 'insert line'], 'and U can take the edit back later, not what came before it');
});
await part('real client: a layer renamed', async () => {
  const [a, b, settle] = await room(), mark = a.doc.mark();
  recolor(a, a.ref, 1); a.doc.change('Layer of it', () => a.doc.update(a.ref, { ...a.doc.get(a.ref), layer: 'Walls' })); await settle();
  const from = a.doc.mark();
  a.doc.setLayer('Walls', { name: 'Outside' }); await settle();
  b.doc.change('Draw', () => b.doc.add({ type: 'point', layer: 'Outside', x: 0, y: 0 })); await settle();
  a.doc.undoTo(from, true); await settle();
  is([a.doc.get(a.ref).layer, [...a.doc.layers.keys()].sort(), same(a, b), a.no], ['Walls', ['0', 'Outside', 'Walls'], true, []], 'the old layer comes back with its objects; the new name stays where someone drew on it');
  a.doc.change('Erase', () => { a.doc.remove(a.ref); a.doc.removeBlock('CHAIR'); }); await settle();
  a.doc.undo(); await settle();
  is([a.doc.blocks.has('CHAIR'), b.kinds(), same(a, b), a.no], [true, 'insert point', true, []], 'U brings back a block with its reference');
});

console.error = quiet;
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
