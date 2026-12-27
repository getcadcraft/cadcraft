#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-layerparts.mjs — PERF.28: a layer switch leaves the layer out of the picture as built (layerparts.js) instead of
 * building it again, and the pick grid is kept across edits (pointer-perf.js BoxGrid.patch). Every picture that was not built
 * again is compared, record by record, with one built from nothing. The graphics card's pictures are kept; the canvas's are
 * built again as before.
 * No browser. Ends with one line "N passed, M failed".
 *
 *   node bin/test-cadcraft-layerparts.mjs [--build dev] [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const VERBOSE = args.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });

// a canvas path that writes down what it is told
globalThis.Path2D = class { constructor() { this.ops = []; } moveTo(...a) { this.ops.push('M' + a); } lineTo(...a) { this.ops.push('L' + a); } arc(...a) { this.ops.push('A' + a); } closePath() { this.ops.push('Z'); } };

const { Doc } = await load('doc.js');
const { View } = await load('view.js');
const { BoxGrid } = await load('pointer-perf.js');
const { REC } = await load('glgeom.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' - ' + extra : '')); } };
const section = (s) => console.log('\n' + s);

let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const line = (layer, x, y, dx = 3, dy = 2) => ({ type: 'line', layer, x1: x, y1: y, x2: x + dx, y2: y + dy });

/** Layers A, B, D show their own objects only; C is also inside the block MIX. The border on 0 holds the extents. */
function drawing() {
  seed = 7;
  const d = new Doc();
  const heavy = [];
  for (let i = 0; i < 260; i++) heavy.push(line('0', (i % 26) * 0.3, Math.floor(i / 26) * 0.3, 0.2, 0.2));
  d.change('setup', () => {
    for (const [name, color] of [['A', 1], ['B', 2], ['C', 3], ['D', 1]]) d.addLayer({ name, color });
    d.defineBlock({ name: 'SYM', base: { x: 0, y: 0 }, entities: [line('0', -1, -1, 2, 0), line('0', 1, -1, 0, 2)] });
    d.defineBlock({ name: 'HEAVY', base: { x: 0, y: 0 }, entities: heavy });
    d.defineBlock({ name: 'MIX', base: { x: 0, y: 0 }, entities: [line('C', 0, 0, 4, 0), line('0', 0, 1, 4, 0)] });
    d.add({ type: 'poly', layer: '0', closed: true, pts: [{ x: -20, y: -20 }, { x: 220, y: -20 }, { x: 220, y: 220 }, { x: -20, y: 220 }] });
    for (let i = 0; i < 1200; i++) {
      const layer = 'ABCD'[(rnd() * 4) | 0], x = rnd() * 200, y = rnd() * 200, k = i % 12;
      if (k < 5) d.add(line(layer, x, y, rnd() * 8 - 4, rnd() * 8 - 4));
      else if (k === 5) d.add({ type: 'poly', layer, closed: false, pts: [{ x, y }, { x: x + 3, y: y + 1 }, { x: x + 5, y: y + 4 }] });
      else if (k === 6) d.add({ type: 'circle', layer, cx: x, cy: y, r: 0.5 + rnd() * 3 });
      else if (k === 7) d.add({ type: 'text', layer, x, y, h: 2, rot: 0, s: 'T' + i, ha: 'left', va: 'baseline' });
      else if (k === 8) d.add({ type: 'insert', layer, block: 'SYM', x, y, sx: 1, sy: 1, rot: rnd() });
      else if (k === 9) d.add({ type: 'hatch', layer, solid: true, loops: [[x, y, x + 2, y, x + 2, y + 2]] });
      else if (k === 10) d.add({ type: 'point', layer, x, y });
      else d.add(line(layer, x, y, 0.001, 0.001));
    }
    d.add({ type: 'xline', layer: 'B', x: 5, y: 5, dx: 1, dy: 0.5 });
    // the same line and the same speck on two layers: drawn once, and the other one's still there when the first one's layer goes
    for (let i = 0; i < 20; i++) for (const layer of ['A', 'D', 'A']) { d.add(line(layer, 5 + i * 7, 180, 4, 3)); d.add(line(layer, 5 + i * 7, 190, 0.001, 0.001)); }
    for (let i = 0; i < 3; i++) d.add({ type: 'insert', layer: 'B', block: 'HEAVY', x: 40 + i * 30, y: 100, sx: 1, sy: 1, rot: 0 });
    for (let i = 0; i < 3; i++) d.add({ type: 'insert', layer: 'A', block: 'MIX', x: 30 + i * 20, y: 50, sx: 1, sy: 1, rot: 0 });
  });
  return d;
}

/** A View without a page: enough of it to build pictures and pick. */
function viewOf(doc, card) {
  const v = Object.assign(Object.create(View.prototype), { doc, caches: new WeakMap(), cx: 100, cy: 100, zoom: 4, w: 800, h: 600, x0: 0, y0: 0, tw: 0, layerParts: true, gl: false, cursorSize: 'medium', state: { selection: new Set() }, invalidate() {} });
  if (card) v.glOn = () => true;   // the graphics card's pictures: records instead of paths
  return v;
}

/**
 * What a picture draws: every segment, ring, text and point with its look, sorted. Where one batch or run ends and the next begins
 * is left out: a hidden object can split a run that a picture without it would not split. A mark is the one stroke for the objects
 * under a pixel in a cell, once per run, so where runs split elsewhere another object of the cell may stand for it: marks are
 * compared by where they are (`differs`), not one for one.
 */
function dump(c) {
  const n = (x) => Math.round(x * 1e4) / 1e4, round = (a) => Array.from(a, n).join(' ');
  const out = [], marks = [];   // (apart: by colour, level and middle)
  const middles = (e) => {
    if (e.g) return Array.from({ length: e.g.count }, (_, i) => { const a = e.g.page.data, o = (e.g.first + i) * REC; return [a[o] + a[o + 2] / 2, a[o + 1] + a[o + 3] / 2]; });
    const got = [];
    for (let i = 0; i + 1 < e.path.ops.length; i += 2) { const p = e.path.ops[i].slice(1).split(',').map(Number), q = e.path.ops[i + 1].slice(1).split(',').map(Number); got.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); }
    return got;
  };
  /** The pieces of a batch: the card's records, or the canvas path's strokes from point to point (a fill's: its rings). */
  const pieces = (e, fill) => {
    if (e.g) return Array.from({ length: e.g.count }, (_, i) => round(e.g.page.data.subarray((e.g.first + i) * REC, (e.g.first + i + 1) * REC)));
    if (fill) return e.path.ops.join(';').split(/;(?=M)/);
    const got = [];
    let at = '';
    for (const op of e.path.ops) { if (op[0] !== 'M') got.push(at + '>' + op); at = op.slice(1); }
    return got;
  };
  const form = (p) => `ref ${p.item.form.name} ${p.item.j} ${round(p.item.m)} ${p.a}-${p.b}`;
  for (const r of c.runs) {
    for (const f of r.fills) if (f.form) out.push(`fillref ${f.form.name} ${round(f.m)}`); else for (const q of pieces(f, true)) out.push(`fill ${f.color} ${f.alpha} ${q}`);
    for (const e of r.lines) {
      if (e.item) { out.push(form(e)); continue; }
      if (e.lvl === undefined) for (const q of pieces(e, false)) out.push(`line ${e.color} ${e.lw} ${e.alpha} c${e.cls} ${q}`);
      else for (const [x, y] of middles(e)) marks.push({ color: e.color, lvl: e.lvl, x, y });
    }
    for (const t of r.texts) out.push(`text ${t.color} ${t.e.s} ${round([t.e.x, t.e.y])}`);
  }
  for (const p of c.points) out.push(`point ${p.color} ${round([p.x, p.y])}`);
  for (const r of c.rays) out.push(`ray ${r.color} ${r.e.id}`);
  return { drawn: out.sort().join('\n'), marks, t0: c.t0 };
}
/** A picture's batches and records in their order, to tell that tagging changed nothing while every layer shows. */
function inOrder(c) {
  const rec = (e) => (e.g ? Array.from(e.g.page.data.subarray(e.g.first * REC, (e.g.first + e.g.count) * REC)).join() : e.item ? `ref ${e.a}-${e.b}` : e.form ? 'ref' : '-');
  return c.runs.map((r) => [r.fills.length, ...r.fills.map(rec), r.lines.length, ...r.lines.map((e) => `${e.color} ${e.lvl ?? 'c' + e.cls} ${rec(e)}`), r.over.length, ...r.over.map(rec), r.texts.length].join('|')).join('\n');
}
/** '' when `got` draws what `want` (built from nothing) draws, else what differs. */
function differs(got, want) {
  const a = dump(got), b = dump(want);
  if (a.drawn !== b.drawn) return firstDiff(a.drawn, b.drawn);
  // a level's cell is t0 · 2^(level − 2) across: a mark that is there stands within a cell and a half of the one asked for
  const lost = (from, to) => from.filter((m) => { const near = b.t0 * 2 ** (m.lvl - 2) * 1.5; return !to.some((o) => o.color === m.color && o.lvl === m.lvl && Math.abs(o.x - m.x) <= near && Math.abs(o.y - m.y) <= near); });
  const gone = lost(b.marks, a.marks), extra = lost(a.marks, b.marks);
  return gone.length || extra.length ? `marks: ${gone.length} of ${b.marks.length} have none near, ${extra.length} of ${a.marks.length} are where there is none` : '';
}
const firstDiff = (a, b) => { const x = a.split('\n'), y = b.split('\n'); for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) return `line ${i} of ${x.length}/${y.length}: ${String(x[i]).slice(0, 90)} | ${String(y[i]).slice(0, 90)}`; return ''; };

section('the canvas\'s picture');
{
  const d = drawing(), v = viewOf(d, false), first = v.cacheOf(d.model);
  d.setLayer('B', { on: false });
  const off = v.cacheOf(d.model);
  ok(!first.parts && off !== first && !differs(off, viewOf(d, false).cacheOf(d.model)), 'a layer off: built again, as before (a canvas path can\'t be cut)');
}

section('the graphics card\'s picture');
{
  const card = true, d = drawing(), v = viewOf(d, card);
  const built = () => v.cacheOf(d.model).parts.full;
  const same = (name) => { const got = v.cacheOf(d.model), want = viewOf(d, card).cacheOf(d.model), off = differs(got, want); ok(!off && got.segs === want.segs, name + ': the same picture as one built from nothing', off || `segs ${got.segs} / ${want.segs}`); return got; };
  const first = v.cacheOf(d.model), all = JSON.stringify(dump(first).drawn);
  const asBuilt = () => JSON.stringify(dump(v.cacheOf(d.model)).drawn) === all;
  ok(!!first.parts && first.placed > 0 && first.fills.length && first.texts.length && first.points.length && first.rays.length, 'the picture tells layers apart and holds fills, texts, points, a construction line and block references');
  const plain = viewOf(d, card); plain.layerParts = false;
  ok(inOrder(first) === inOrder(plain.cacheOf(d.model)), 'every layer showing: the same batches and records, in the same order, as without telling layers apart');
  ok(first.runs.some((r) => r.lines.some((e) => e.g?.mixed && e.g.spare > 0 && e.lvl === undefined)) && first.runs.some((r) => r.lines.some((e) => e.g?.mixed && e.g.spare > 0 && e.lvl !== undefined)), 'lines and marks drawn in another layer\'s place are kept aside');
  ok([...first.parts.inner].sort().join() === 'C', 'only the layer drawn inside another layer\'s block cannot be left out', [...first.parts.inner].join());

  d.setLayer('B', { on: false });
  ok(built() === first, 'a layer off: the picture is not built again');
  const without = same('layer B off (lines, texts, fills, points, a construction line, block references)');
  ok(without.segs < first.segs && without.rays.length === 0 && !without.texts.some((t) => t.ly === 'B'), '…and nothing of B is left in it');

  d.setLayer('A', { frozen: true });
  ok(built() === first, 'a second layer frozen: still not built again');
  same('layer A frozen, with blocks of its own whose content is on C');
  d.setLayer('A', { frozen: false });
  d.setLayer('B', { on: true });
  ok(built() === first && asBuilt(), 'both back on: the picture as it was built, without building it');

  d.setLayer('D', { on: false });
  d.undo();
  ok(built() === first && asBuilt(), 'undo of a layer switch: not built again');
  d.redo();
  ok(built() === first, 'redo of a layer switch: not built again');
  same('after redo');
  d.undo();

  d.setLayer('C', { on: false });
  const noC = built();
  ok(noC !== first, 'a layer that is also inside another layer\'s block: built again');
  same('layer C off');
  d.setLayer('C', { on: true });
  ok(built() !== noC, 'a layer that was off when the picture was built comes on: built again');
  same('layer C on again');

  const before = built();
  d.setLayer('A', { color: 5 });
  ok(built() !== before, 'a layer\'s colour changed: built again');
  same('after the colour change');

  const id = [...d.model.keys()][20], e = d.get(id);
  let was = built();
  d.change('move', () => d.update(id, { ...e, ...(e.x1 !== undefined ? { x1: e.x1 + 9, x2: e.x2 + 9 } : { layer: 'D' }) }));
  ok(built() !== was, 'an edit: built again');
  d.setLayer('B', { on: false });
  same('an edit, then a layer off');
  was = built();
  d.undo(); d.undo();
  ok(built() !== was, 'undo of the edit: built again');
  same('after undo');
  d.redo();
  same('after redo of the edit');

  // a sheet viewport's picture (some layers frozen in it) is kept the same way
  const frz = new Set(['D']);
  const vp = v.cacheOf(d.model, frz);
  d.setLayer('A', { on: false });
  const vp2 = v.cacheOf(d.model, frz);
  const vpOff = differs(vp2, viewOf(d, card).cacheOf(d.model, frz));
  ok(vp2.parts.full === vp.parts.full && !vpOff, 'a viewport with frozen layers: not built again, and the same picture', vpOff);

  // many layers that share colours and batches, most of them off
  const m = new Doc();
  seed = 11;
  m.change('setup', () => {
    for (let i = 0; i < 40; i++) m.addLayer({ name: 'L' + i, color: 1 + (i % 3) });
    m.add({ type: 'poly', layer: '0', closed: true, pts: [{ x: -20, y: -20 }, { x: 170, y: -20 }, { x: 170, y: 170 }, { x: -20, y: 170 }] });   // holds the extents, so both pictures have one origin
    for (let i = 0; i < 6000; i++) {
      const layer = 'L' + ((rnd() * 40) | 0), x = (rnd() * 150) | 0, y = (rnd() * 150) | 0, s = i % 4 === 0 ? 0.001 : (i % 4) * 2;
      m.add(i % 7 === 6 ? { type: 'hatch', layer, solid: true, loops: [[x, y, x + 3, y, x + 3, y + 3]] } : i % 11 === 10 ? { type: 'circle', layer, cx: x, cy: y, r: 2 } : line(layer, x, y, s, s));
    }
  });
  const mv = viewOf(m, card), mFirst = mv.cacheOf(m.model);
  for (const some of [[3], [0, 1, 2, 5, 8, 13, 21, 34], Array.from({ length: 36 }, (_, i) => i)]) {
    for (let i = 0; i < 40; i++) m.setLayer('L' + i, { on: !some.includes(i) });
    const got = mv.cacheOf(m.model), want = viewOf(m, card).cacheOf(m.model), off = differs(got, want);
    ok(got.parts.full === mFirst && !off && got.segs === want.segs, `${some.length} of 40 layers off: not built again, and the same picture`, off || `segs ${got.segs} / ${want.segs}`);
  }

  const small = viewOf(d, card); delete small.layerParts;
  ok(!small.cacheOf(d.model).parts, 'a small drawing is built as before');
}

section('a sheet, its own picture and the model through its viewports');
{
  const d = drawing(), v = viewOf(d, true), sheet = new Map();
  d.layouts.push({ name: 'S1', paper: { x0: 0, y0: 0, w: 420, h: 297 }, entities: sheet });
  d.change('sheet', () => {
    d.add({ type: 'poly', layer: '0', closed: true, pts: [{ x: -10, y: -10 }, { x: 200, y: -10 }, { x: 200, y: 120 }, { x: -10, y: 120 }] }, sheet);   // holds the extents, so both pictures have one origin
    for (let i = 0; i < 120; i++) d.add(line('ABCD'[i % 4], (i % 20) * 9, Math.floor(i / 20) * 9, 7, i % 3), sheet);
    for (let i = 0; i < 4; i++) d.add({ type: 'insert', layer: i % 2 ? 'A' : 'D', block: 'MIX', x: 20 + i * 30, y: 80, sx: 1, sy: 1, rot: 0 }, sheet);
  });
  // a viewport with layer colours, lineweight and transparency of its own (walk.js frozenSet gives such a set `ovr`)
  const overridden = new Set(['B']);
  overridden.ovr = new Map([['A', { color: 4, tr: 50 }], ['D', { lw: 1 }]]);
  // what each picture on the sheet draws: the sheet's own, and the model's for each set of layers a viewport freezes
  const sets = [['model tab', d.model, undefined], ['viewport freezing B', d.model, new Set(['B'])], ['viewport freezing B and D', d.model, new Set(['B', 'D'])], ['viewport with overrides', d.model, overridden], ['the sheet', sheet, undefined]];
  const got = () => sets.map(([, map, frz]) => v.cacheOf(map, frz));
  const first = got().map((c) => c.parts?.full);
  ok(first.every(Boolean), 'the sheet and the viewports\' pictures tell layers apart too');
  ok(dump(got()[3]).drawn.includes('#00ffff') && !dump(got()[0]).drawn.includes('#00ffff'), 'the overridden viewport draws layer A in its own colour');
  const step = (name, act, kept) => {
    act();
    got().forEach((c, i) => {
      const [what, map, frz] = sets[i], plain = viewOf(d, true);
      plain.layerParts = false;
      const want = plain.cacheOf(map, frz), off = differs(c, want);
      ok(!off && c.segs === want.segs, name + ', ' + what + ': the same picture as one built the old way', off || `segs ${c.segs} / ${want.segs}`);
      if (kept) ok(c.parts?.full === first[i], name + ', ' + what + ': not built again');
    });
  };
  step('B off', () => d.setLayer('B', { on: false }), true);
  step('A frozen too', () => d.setLayer('A', { frozen: true }), true);
  step('both back', () => { d.setLayer('B', { on: true }); d.setLayer('A', { frozen: false }); }, true);
  step('D off', () => d.setLayer('D', { on: false }), true);
  step('undo', () => d.undo(), true);
  step('C off (inside a block on other layers)', () => d.setLayer('C', { on: false }), false);
  step('C on', () => d.setLayer('C', { on: true }), false);
}

section('groups of lines are stacked as a picture built without the layer stacks them');
{
  // lines, circles, marks, placed block pieces and lines over a text mask, in six colours on eight layers
  const d = new Doc();
  seed = 23;
  d.change('setup', () => {
    for (let i = 0; i < 8; i++) d.addLayer({ name: 'L' + i, color: 1 + (i % 6) });
    const heavy = [];
    for (let i = 0; i < 260; i++) heavy.push(line('0', (i % 26) * 0.3, Math.floor(i / 26) * 0.3, 0.2, 0.2));
    d.defineBlock({ name: 'HEAVY', base: { x: 0, y: 0 }, entities: heavy });
    d.add({ type: 'poly', layer: '0', closed: true, pts: [{ x: -20, y: -20 }, { x: 220, y: -20 }, { x: 220, y: 220 }, { x: -20, y: 220 }] });
    for (let i = 0; i < 500; i++) {
      const layer = 'L' + ((rnd() * 8) | 0), x = rnd() * 200, y = rnd() * 200, k = i % 10;
      if (k < 5) d.add(line(layer, x, y, rnd() * 8 - 4, rnd() * 8 - 4));
      else if (k === 5) d.add({ type: 'circle', layer, cx: x, cy: y, r: 0.5 + rnd() * 3 });
      else if (k === 6) d.add(line(layer, x, y, 0.001, 0.001));
      else if (k === 7 && i < 80) d.add({ type: 'insert', layer, block: 'HEAVY', x, y, sx: 1, sy: 1, rot: 0 });
      else d.add(line(layer, x, y, 1, 1));
    }
  });
  // the colours of each run's groups, one after another as they are painted
  const colours = (a) => a.map((e) => (e.item ? e.look.split('|')[0] : e.color) + (e.lvl === undefined ? '' : '@')).filter((c, i, l) => c !== l[i - 1]).join(' ');
  const stacked = (c) => c.runs.map((r) => colours(r.lines.filter((e) => e.lvl === undefined)) + ' | ' + colours(r.over)).join('\n');
  const compare = (doc, offs, name) => {
    const v = viewOf(doc, true), first = v.cacheOf(doc.model).parts.full;
    let wrong = '', moved = 0;
    for (const off of offs) {
      for (const n of [...doc.layers.keys()]) if (n !== '0') doc.setLayer(n, { on: !off.includes(n) });   // (a switch files the layer anew: not over the table itself)
      const got = v.cacheOf(doc.model), plain = viewOf(doc, true);
      plain.layerParts = false;
      const want = stacked(plain.cacheOf(doc.model));
      if (got.parts.full !== first) wrong ||= off.join() + ': built again';
      else if (stacked(got) !== want) wrong ||= off.join() + ': ' + firstDiff(stacked(got), want);
      if (stacked({ runs: first.runs.map((r) => ({ lines: r.lines.filter((e) => !off.includes(e.ly)), over: r.over.filter((e) => !off.includes(e.ly)) })) }) !== want) moved++;
    }
    for (const n of [...doc.layers.keys()]) doc.setLayer(n, { on: true });
    ok(!wrong, name, wrong);
    return moved;
  };
  const placed = viewOf(d, true).cacheOf(d.model);
  ok(placed.runs.some((r) => r.lines.some((e) => e.item)) && placed.runs.some((r) => r.lines.some((e) => e.lvl !== undefined)), 'the picture holds placed block pieces and marks');
  const sets = [...Array.from({ length: 8 }, (_, i) => ['L' + i]), ['L0', 'L1'], ['L0', 'L6'], ['L0', 'L1', 'L2', 'L3'], ['L1', 'L3', 'L5', 'L7']];
  ok(compare(d, sets, `${sets.length} sets of layers off: the colours lie over each other as built without them`) > 0, '…and leaving the groups in the order they were built would not do that');

  // lines drawn after a text mask and across it are stacked the same way
  const m = new Doc();
  m.change('setup', () => {
    for (const [name, color] of [['X', 1], ['A', 1], ['B', 2]]) m.addLayer({ name, color });
    m.add({ type: 'poly', layer: '0', closed: true, pts: [{ x: -20, y: -20 }, { x: 220, y: -20 }, { x: 220, y: 220 }, { x: -20, y: 220 }] });
    m.add({ type: 'text', layer: '0', x: 50, y: 50, h: 10, rot: 0, s: 'MASKED', ha: 'left', va: 'baseline', bgm: { color: 'bg', scale: 1.5 } });
    for (const [layer, y] of [['X', 52], ['B', 54], ['A', 56]]) m.add(line(layer, 30, y, 90, 0));
  });
  ok(viewOf(m, true).cacheOf(m.model).runs.some((r) => r.over.length > 1), 'lines over a text mask are groups of their own');
  ok(compare(m, [['X']], 'lines over a text mask: stacked as built without the layer') > 0, '…which also has to move');
}

section('lines over a text mask stay when the mask goes off');
{
  const d = new Doc();
  d.change('setup', () => {
    for (const [name, color] of [['T', 7], ['A', 1], ['B', 2]]) d.addLayer({ name, color });
    d.add({ type: 'poly', layer: '0', closed: true, pts: [{ x: -20, y: -20 }, { x: 220, y: -20 }, { x: 220, y: 220 }, { x: -20, y: 220 }] });
    d.add({ type: 'text', layer: 'T', x: 50, y: 50, h: 10, rot: 0, s: 'MASKED', ha: 'left', va: 'baseline', bgm: { color: 'bg', scale: 1.5 } });
    d.add(line('A', 30, 54, 90, 0));
    d.add(line('B', 30, 56, 90, 0));
  });
  const v = viewOf(d, true), built = v.cacheOf(d.model);
  ok(built.runs.some((r) => r.masks.length && r.over.length), 'as built they are stroked over the mask');
  d.setLayer('T', { on: false });
  const got = v.cacheOf(d.model), plain = viewOf(d, true);
  plain.layerParts = false;
  const want = plain.cacheOf(d.model);
  const stroked = (c) => c.runs.flatMap((r) => [...r.lines, ...(r.masks.length ? r.over : [])]).filter((e) => e.lvl === undefined).map((e) => e.color).filter((x, i, l) => x !== l[i - 1]).join(' ');
  ok(got.parts.full === built, 'the picture was not built again');
  ok(stroked(got) === stroked(want) && stroked(got).includes('#ff0000'), 'every line is still stroked, in the order of a picture built without the mask', stroked(got) + ' / ' + stroked(want));
}

section('a look split at 2,500 segments is one again when what is left fits');
{
  const d = new Doc();
  d.change('setup', () => {
    for (const [name, color] of [['A', 1], ['H', 1], ['B', 2], ['C', 3]]) d.addLayer({ name, color });
    d.add({ type: 'poly', layer: '0', closed: true, pts: [{ x: -20, y: -20 }, { x: 320, y: -20 }, { x: 320, y: 320 }, { x: -20, y: 320 }] });
    // red on A and H, then green and yellow, then more red: red's first group fills up and its second one starts after them
    const red = (i, layer) => d.add(line(layer, (i % 100) * 3, Math.floor(i / 100) * 3, 2, 2));
    for (let i = 0; i < 2400; i++) red(i, i % 2 ? 'H' : 'A');
    for (let i = 0; i < 40; i++) d.add(line(i % 2 ? 'B' : 'C', i * 7, 250, 3, 3));
    for (let i = 2400; i < 3000; i++) red(i, 'A');
  });
  const v = viewOf(d, true), built = v.cacheOf(d.model);
  const order = (c) => c.runs.map((r) => r.lines.filter((e) => e.lvl === undefined).map((e) => e.color).filter((x, i, l) => x !== l[i - 1]).join(' ')).join('\n');
  ok(order(built).split(' ').length === 5, 'as built: the border, red, green, yellow, red', order(built));
  d.setLayer('H', { on: false });
  const got = v.cacheOf(d.model), plain = viewOf(d, true);
  plain.layerParts = false;
  const want = plain.cacheOf(d.model);
  ok(got.parts.full === built, 'the picture was not built again');
  ok(order(got) === order(want) && order(got).split(' ').length === 4, 'the border, red, then the rest, as built without the layer', order(got) + ' / ' + order(want));
  d.setLayer('H', { on: true });
  ok(order(v.cacheOf(d.model)) === order(built), '…and as it was built when the layer comes back');
}

section('an edit builds again only the slices of the draw order it touched (segments.js)');
{
  const d = drawing(), v = viewOf(d, true);
  v.sliceSize = 200;
  const fresh = () => { const f = viewOf(d, true); f.sliceSize = 200; return f.cacheOf(d.model); };
  // every record in its order, and what each run waits for: the texts it lies over
  const all = (c) => inOrder(c) + JSON.stringify(c.runs.map((r) => [r.seq, r.under]));
  const first = v.cacheOf(d.model);
  ok(first.slices > 4 && first.built === first.slices, 'the picture is kept in slices', first.slices + ' slices');
  ok(!differs(first, viewOf(d, true).cacheOf(d.model)), 'they draw what one picture draws', differs(first, viewOf(d, true).cacheOf(d.model)));

  const ids = [...d.model.keys()], at = (i) => d.model.get(ids[i]);
  const patched = (name, edit) => {
    edit();
    const got = v.cacheOf(d.model), want = fresh();
    ok(got.built < got.slices && got.built <= 3, name + ': only the touched slices were built', got.built + ' of ' + got.slices);
    ok(all(got) === all(want), name + ': the same picture, in the same order, as one built from nothing', firstDiff(all(got), all(want)));
    return got;
  };
  const move = (i, by) => d.change('move', () => { const e = at(i); if (e.type === 'line') d.update(e.id, { ...e, x1: e.x1 + by, x2: e.x2 + by }); else d.update(e.id, { ...e, x: (e.x ?? e.cx) + by, cx: (e.cx ?? e.x) + by }); });
  patched('a line moved', () => move(1, 2));
  patched('a line drawn', () => d.change('line', () => d.add(line('A', 50, 60, 9, 4))));
  patched('a circle drawn', () => d.change('circle', () => d.add({ type: 'circle', layer: 'D', cx: 70, cy: 70, r: 3 })));
  const gone = ids[601];
  patched('an object erased', () => d.change('erase', () => d.remove(gone)));
  patched('…and back by an undo', () => d.undo());
  ok(d.model.has(gone), 'the erased object is back');
  patched('a redo', () => d.redo());
  patched('a line put on another layer', () => d.change('layer', () => d.update(ids[2], { ...at(2), layer: 'B' })));
  patched('two objects far apart at once', () => d.change('two', () => { d.update(ids[5], { ...at(5), layer: 'C' }); d.update(ids[900], { ...at(900), layer: 'C' }); }));

  // a layer off, then an edit: the slice is built with the layers the kept ones have, and the lot shown without the layer
  d.setLayer('B', { on: false });
  v.cacheOf(d.model);
  move(8, 1);
  const off = v.cacheOf(d.model), plain = viewOf(d, true);
  plain.layerParts = false;
  ok(off.built < off.slices && !differs(off, plain.cacheOf(d.model)), 'an edit while a layer is off: only its slice, and the layer stays off', off.built + ' of ' + off.slices + ' ' + differs(off, plain.cacheOf(d.model)));
  d.setLayer('B', { on: true });
  const on = v.cacheOf(d.model);
  ok(all(on) === all(fresh()), '…and the layer comes back', firstDiff(all(on), all(fresh())));

  const full = (name, edit) => {
    edit();
    const got = v.cacheOf(d.model);
    ok(got.built === got.slices && all(got) === all(fresh()), name + ': built again whole', got.built + ' of ' + got.slices);
  };
  full('a block changed', () => d.change('block', () => d.defineBlock({ name: 'SYM', base: { x: 0, y: 0 }, entities: [line('0', -2, -2, 4, 0)] })));
  full('an object past the extents', () => d.change('far', () => d.add(line('A', 400, 400))));
  full('a layer\'s colour', () => d.setLayer('A', { color: 4 }));
}

section('a fill covers a text of an earlier slice');
{
  const d = new Doc();
  d.change('setup', () => {
    d.add({ type: 'poly', layer: '0', closed: true, pts: [{ x: -20, y: -20 }, { x: 220, y: -20 }, { x: 220, y: 220 }, { x: -20, y: 220 }] });
    d.add({ type: 'text', layer: '0', x: 50, y: 50, h: 5, rot: 0, s: 'UNDER', ha: 'left', va: 'baseline' });
    for (let i = 0; i < 300; i++) d.add(line('0', i % 100, 150 + (i % 7), 1, 1));
    d.add({ type: 'hatch', layer: '0', solid: true, loops: [[45, 45, 80, 45, 80, 60, 45, 60]] });
    for (let i = 0; i < 300; i++) d.add(line('0', i % 100, 170 + (i % 7), 1, 1));
  });
  const v = viewOf(d, true);
  v.sliceSize = 100;
  const c = v.cacheOf(d.model), text = c.runs.find((r) => r.texts.length), fill = c.runs.find((r) => r.fills.length);
  ok(c.slices > 2 && text && fill && text !== fill && (fill.under || []).includes(text.seq), 'the fill\'s run says it lies over the text of the run before', JSON.stringify({ slices: c.slices, text: text?.seq, under: fill?.under }));
}

section('slices with nothing between them put their colours one on another as one picture does');
{
  const d = new Doc();
  d.change('setup', () => {
    for (const [name, color] of [['A', 1], ['B', 2], ['C', 3]]) d.addLayer({ name, color });
    d.add({ type: 'poly', layer: '0', closed: true, pts: [{ x: -20, y: -20 }, { x: 220, y: -20 }, { x: 220, y: 220 }, { x: -20, y: 220 }] });
    for (let i = 0; i < 9000; i++) d.add(line('ABC'[i % 3], i % 200, (i / 200) | 0, 3, 2));
  });
  const colours = (size) => {
    const v = viewOf(d, true);
    v.sliceSize = size; v.lod = false;
    const got = [];
    for (const r of v.cacheOf(d.model).runs) for (const e of r.lines) if (got[got.length - 1] !== e.color) got.push(e.color);
    return got.join(' ');
  };
  ok(colours(400) === colours(0), 'the same colours in the same order', colours(400) + ' / ' + colours(0));
}

section('the pick grid is kept across edits');
{
  const d = drawing(), v = viewOf(d, false);
  const spots = () => { seed = 99; return Array.from({ length: 150 }, () => ({ x: rnd() * 200, y: rnd() * 200 })); };
  const picks = (view) => spots().map((p) => view.pickAll(p, 12).join(',')).join(';');
  picks(v);
  const grid = v.cacheOf(d.model).grid;
  ok(grid instanceof BoxGrid, 'picking files the objects in a grid');
  const check = (name) => {
    const got = picks(v), want = picks(viewOf(d, false));
    ok(got === want && v.cacheOf(d.model).grid === grid, name + ': the same grid, the same picks in the same order', v.cacheOf(d.model).grid === grid ? '' : 'the grid was built again');
  };
  const ids = [...d.model.keys()].slice(1);
  d.change('move', () => { for (const id of ids.slice(0, 40)) { const e = d.get(id); if (e.x1 !== undefined) d.update(id, { ...e, x1: e.x1 + 30, x2: e.x2 + 30 }); } });
  check('objects moved');
  d.change('add', () => { d.add(line('A', 100, 100, 1, 1)); d.add(line('B', 300, 300, 5, 5)); d.add({ type: 'xline', layer: 'A', x: 0, y: 0, dx: 1, dy: 1 }); });
  check('objects added, one outside the grid and one endless');
  d.change('erase', () => { for (const id of ids.slice(50, 90)) d.remove(id); });
  check('objects erased');
  d.undo();
  check('undo: the erased objects back in their places');
  d.redo();
  check('redo');
  d.undo(); d.undo(); d.undo();
  check('everything undone');
  d.setLayer('B', { on: false });
  check('a layer off');

  d.change('order', () => d.reorder([...d.model.keys()].reverse()));
  picks(v);
  ok(v.cacheOf(d.model).grid !== grid, 'a new draw order: a new grid');

  // the grid itself, against a search box by box
  seed = 5;
  const boxes = new Map(), box = () => { const x = rnd() * 100, y = rnd() * 100; return { minX: x, minY: y, maxX: x + rnd() * 5, maxY: y + rnd() * 5 }; };
  for (let i = 1; i <= 500; i++) boxes.set(i, box());
  const g = new BoxGrid(boxes);
  let next = 501, right = true;
  let keys = new Map(boxes);
  let gone = [];
  for (let round = 0; round < 40 && right; round++) {
    const touched = new Set(), now = [];
    for (let n = 0; n < 8; n++) {
      const list = [...keys.keys()], id = list[(rnd() * list.length) | 0], k = rnd();
      if (k < 0.3) { keys.delete(id); now.push(id); touched.add(id); }
      else if (k < 0.5 && gone.length) {   // back in the middle, as an undo puts an object
        const back = gone.pop(), at = (rnd() * keys.size) | 0, order = [...keys];
        order.splice(at, 0, [back, box()]); keys = new Map(order); touched.add(back);
      } else if (k < 0.75) { keys.set(id, box()); touched.add(id); }
      else { keys.set(next, box()); touched.add(next++); }
    }
    gone = gone.concat(now);   // (put back in a later round: between two patches an undo returns an object to the place it had)
    right = g.patch(touched, keys, keys);
    for (let q = 0; q < 20 && right; q++) {
      const x = rnd() * 100, y = rnd() * 100, got = g.near(x, y, 4), pos = new Map([...keys.keys()].map((id, i) => [id, i]));
      const must = [...keys].filter(([, b]) => b.minX <= x + 4 && b.maxX >= x - 4 && b.minY <= y + 4 && b.maxY >= y - 4).map(([id]) => id);
      right = must.every((id) => got.includes(id)) && got.every((id, i) => pos.has(id) && (!i || pos.get(got[i - 1]) < pos.get(id)));
    }
  }
  ok(right && g.count === keys.size, '320 random changes: every object near is found, none that is gone, in draw order');
  ok(g.patch(new Set([...keys.keys()].slice(0, 400)), keys, keys) === false, 'too many changes at once: it says to build the grid again');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
