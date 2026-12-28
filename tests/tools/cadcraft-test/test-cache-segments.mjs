#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// PERF.28: the redraw cache of a big drawing is kept in segments, so an edit rebuilds only the segments it touched. 0.13 had this and it
// was lost before 0.14 without anything failing; this suite (no browser) fails if it goes again. It also holds the segmented picture to the
// whole-drawing build: the same runs, and in each the same fills, strokes and texts in the same order.
//   node tools/cadcraft-test/test-cache-segments.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = process.env.CC_APP || path.resolve(HERE, '../../public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra === undefined ? '' : ' | ' + JSON.stringify(extra))); } };

// a Path2D that keeps what was put into it
globalThis.Path2D = class { constructor() { this.ops = []; } moveTo(x, y) { this.ops.push('M', x, y); } lineTo(x, y) { this.ops.push('L', x, y); } arc(x, y, r, a, b) { this.ops.push('A', x, y, r, a, b); } closePath() { this.ops.push('Z'); } };
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const { View } = await load('view.js');

const mkView = (doc, o) => Object.assign(Object.create(View.prototype), { doc, caches: new WeakMap(), frzCaches: new WeakMap(), w: 1000, h: 700, x0: 0, y0: 0, dpr: 1, lwDisplay: false, gl: false, invalidate() {} }, o);
const whole = (doc) => mkView(doc, { segFrom: Infinity });
const doc = new Doc();
doc.change('make', () => {
  doc.addLayer({ name: 'L1', color: 1 }); doc.addLayer({ name: 'L2', color: 3 });
  for (let j = 0; j < 100; j++) for (let i = 0; i < 100; i++) {
    const x = i * 10, y = j * 10, layer = (i + j) % 11 === 0 ? 'L1' : (i * j) % 13 === 0 ? 'L2' : '0';
    doc.add({ type: 'line', layer, color: null, x1: x, y1: y, x2: x + 8, y2: y + 3 });
    if ((i + 2 * j) % 3 === 0) doc.add({ type: 'circle', layer, color: null, cx: x + 4, cy: y + 4, r: 2 });
    if ((i + j) % 17 === 0) doc.add({ type: 'text', layer, color: null, x: x + 1, y: y + 6, h: 2, rot: 0, s: 'T' + i + '.' + j, ha: 'left', va: 'baseline', wf: 1 });
    if ((i * 3 + j) % 97 === 0) doc.add({ type: 'hatch', layer, color: null, solid: true, loops: [[x, y, x + 6, y, x + 6, y + 6, x, y + 6, x, y]] });
    // a fill over lines of an earlier segment: the runs must split there as in one build
    if (j === 60 && i % 25 === 0) doc.add({ type: 'hatch', layer: 'L1', color: null, solid: true, loops: [[x, 0, x + 6, 0, x + 6, 200, x, 200, x, 0]] });
  }
});
ok(doc.model.size > 8192, 'the drawing is big enough to be cached in segments', doc.model.size);

/** A picture as it is drawn: per run its fills in order, each look's strokes in order (the looks in the order they begin) and its texts.
 *  How they are cut into batches is not compared: a segment starts batches of its own (where lines of two looks cross, the pixel test
 *  browser-cad-13-seg.mjs holds the difference to a few edge pixels). */
function drawn(cache) {
  const nums = (p) => (p.item ? 'ref(' + p.item.m.join(' ') + ')' + p.a + '-' + p.b : p.form ? 'fillref(' + p.m.join(' ') + ')' : p.path.ops.join(','));
  const grouped = (list, look) => { const by = new Map(); for (const p of list) by.set(look(p), (by.get(look(p)) || '') + nums(p) + ','); return [...by].map((l) => l.join(':')).join(';'); };
  return cache.runs.map((r) => {
    const fills = [];
    for (const f of r.fills) { const l = f.color + '|' + f.alpha; if (fills.length && fills[fills.length - 1][0] === l) fills[fills.length - 1][1] += ',' + nums(f); else fills.push([l, nums(f)]); }
    return { fills: fills.map((l) => l.join(':')).join(';'), lines: grouped(r.lines, (p) => (p.item ? p.look : [p.color, p.lw, p.alpha, p.cls ?? 'mark' + p.lvl].join('|'))), texts: r.texts.map((t) => t.color + t.e.s + '@' + t.e.x + ',' + t.e.y).join(';'), masks: r.masks.map((m) => m.loop.join(' ')).join(';'), over: r.over.map(nums).join(';'), at: cache.origin.x + ',' + cache.origin.y };
  });
}
// the size-class batches and the marks of level of detail are cut per segment: compared without them (lod false), and counted with them
const same = (a, b, what) => {
  const x = drawn(a), y = drawn(b);
  ok(x.length === y.length, what + ': as many draw-order runs', [x.length, y.length]);
  for (const k of ['fills', 'lines', 'masks', 'over', 'texts', 'at']) { const at = x.findIndex((r, i) => !y[i] || r[k] !== y[i][k]); ok(at < 0, what + ': the same ' + k + ' in the same order', { run: at }); }
};

const v = mkView(doc, { lod: false }), w = whole(doc); w.lod = false;
const space = doc.model;
let c = v.ensureCache();
ok(c.segments >= 4, 'a big drawing is cached in segments', c.segments || 0);
ok(c.rebuilt === c.segments, 'the first build makes them all', [c.rebuilt, c.segments]);
same(c, w.ensureCache(), 'first build');
ok(c.runs.length > 1 && c.runs.length < 256, 'the drawing has several draw-order runs, under the limit', c.runs.length);

// block references drawn by reference (blockforms.js) and text masks, spread over the segments
doc.change('blocks', () => {
  doc.defineBlock({ name: 'BOLT', base: { x: 0, y: 0 }, entities: Array.from({ length: 240 }, (_, i) => ({ type: 'line', layer: '0', color: null, x1: i % 16, y1: (i / 16) | 0, x2: (i % 16) + 0.7, y2: ((i / 16) | 0) + 0.4 })) });
  for (let k = 0; k < 40; k++) {
    doc.add({ type: 'insert', layer: '0', color: null, block: 'BOLT', x: (k % 10) * 100 + 3, y: ((k / 10) | 0) * 250 + 3, sx: 1, sy: 1, rot: 0 });
    doc.add({ type: 'text', layer: '0', color: null, x: (k % 10) * 100 + 4, y: ((k / 10) | 0) * 250 + 5, h: 3, rot: 0, s: 'M' + k, ha: 'left', va: 'baseline', wf: 1, bgm: { color: 'bg', scale: 1.5 } });
    for (let n = 40; n < 90; n++) doc.add({ type: 'line', layer: 'L2', color: null, x1: (k % 10) * 100 + n, y1: ((k / 10) | 0) * 250, x2: (k % 10) * 100 + n + 1, y2: ((k / 10) | 0) * 250 + 30 });
  }
});
c = v.ensureCache();
{
  const full = w.ensureCache();
  ok(c.placed === 40 && c.runs.some((r) => r.refs.length) && c.masks.length === 40, 'the block references are drawn by reference and the masks are there', [c.placed, c.masks.length]);
  // a mask starts a run of its own where one falls at a segment boundary the batches before it may land in the next run: the same order,
  // cut elsewhere. So here each look's strokes, the masks and the texts are compared over all the runs
  const all = (cc) => { const by = new Map(), add = (k, t) => by.set(k, (by.get(k) || '') + t + ','); for (const r of cc.runs) { for (const p of [...r.lines, ...r.over]) add(p.item ? 'ref ' + p.look : [p.color, p.lw, p.alpha].join('|'), p.item ? p.item.m.join(' ') : p.path.ops.join(',')); for (const m of r.masks) add('mask', m.loop.join(' ')); for (const t of r.texts) add('text', t.e.s); } return by; };
  const x = all(c), y = all(full);
  ok(x.size === y.size && [...x].every(([k, t]) => y.get(k) === t), 'blocks and text masks: the same strokes, masks and texts in the same order', [...x.keys()].filter((k) => y.get(k) !== x.get(k)));
}
const ids = () => [...space.keys()];
const boxesInOrder = (cc) => { const a = [...cc.bounds.keys()], b = ids(); return a.length === b.length && a.every((x, i) => x === b[i]); };
const step = (name, fn, most = 3) => {
  fn();
  const inc = v.ensureCache(), full = mkView(doc, { lod: false }).ensureCache();
  ok(inc.segments && inc.rebuilt <= most, name + ': only the touched segments are built again', [inc.rebuilt, inc.segments]);
  ok(boxesInOrder(inc), name + ': the boxes the pick grid reads are in the drawing\'s order');
  // an incremental build keeps the origin it had; compare with a full build from the same one
  if (inc.origin.x === full.origin.x && inc.origin.y === full.origin.y) same(inc, full, name);   // (both segmented: cut at the same places)
  else ok(false, name + ': the same origin as a full build', [inc.origin, full.origin]);
};
const move = (id) => { const e = doc.get(id); doc.update(id, { ...e, ...(e.x1 !== undefined ? { x1: e.x1 + 1, x2: e.x2 + 1 } : e.cx !== undefined ? { cx: e.cx + 1 } : e.x !== undefined ? { x: e.x + 1 } : {}) }); };
step('move one object', () => doc.change('m', () => move(ids()[5000])), 1);
step('move objects in three segments', () => doc.change('m', () => { for (const i of [100, 5000, 9000]) move(ids()[i]); }));
step('erase', () => doc.change('e', () => { const k = ids(); for (const i of [3000, 3001, 7000]) doc.remove(k[i]); }));
step('add', () => doc.change('a', () => { doc.add({ type: 'line', layer: '0', color: null, x1: 5, y1: 5, x2: 500, y2: 400 }); doc.add({ type: 'hatch', layer: 'L1', color: null, solid: true, loops: [[100, 100, 300, 100, 300, 300, 100, 300, 100, 100]] }); }));
step('undo', () => doc.undo());
step('undo again', () => doc.undo());
step('redo', () => doc.redo());
doc.setLayer('L1', { on: false });
c = v.ensureCache();
ok(c.rebuilt === c.segments, 'a layer switch builds everything again', [c.rebuilt, c.segments]);
same(c, mkView(doc, { lod: false }).ensureCache(), 'layer off');
doc.setLayer('L1', { on: true });

// with level of detail (the program's way): every segment's batches and marks are there
const lv = mkView(doc, {}).ensureCache(), lw = whole(doc).ensureCache();
ok(lv.segments >= 4 && lv.segs === lw.segs && lv.t0 === lw.t0, 'level of detail: the same segment count and size classes', [lv.segs, lw.segs, lv.t0, lw.t0]);
// a small drawing is one build, as before
const small = new Doc();
small.change('s', () => small.add({ type: 'line', layer: '0', color: null, x1: 0, y1: 0, x2: 1, y2: 1 }));
ok(!mkView(small, {}).ensureCache().segments, 'a small drawing is built whole');
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
