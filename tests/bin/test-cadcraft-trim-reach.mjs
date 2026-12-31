#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-trim-reach.mjs — TRIM and EXTEND look only at the objects the one under the pointer can reach, and only once while the
 * pointer stays on it: the cuts are the same as when every part of the drawing is tried, and a far part of a block is not looked at.
 * Usage: node bin/test-cadcraft-trim-reach.mjs
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const I18n = await load('i18n.js');
const { default: EN } = await import(pathToFileURL(path.join(APP, 'lang/en.json')).href, { with: { type: 'json' } });
I18n.init({ strings: EN });
const { Doc } = await load('doc.js');
const { Engine } = await load('commands.js');
const G = await load('geom.js');

let passed = 0, failed = 0;
const ok = (c, what, extra = '') => { if (c) passed++; else { failed++; console.log(`  FAIL ${what}${extra ? ' — ' + extra : ''}`); } };
let seed = 20261231;
const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 48271) % 2147483647) / 2147483647);
const one = (...l) => l[Math.floor(rnd(0, l.length))];

// ---- the same cuts as trying everything ----
const L = { layer: '0' }, TAU = Math.PI * 2;
const pts = (x, y, n, s) => Array.from({ length: n }, () => ({ x: x + rnd(-s, s), y: y + rnd(-s, s), b: rnd() < 0.3 ? rnd(-1.5, 1.5) : 0 }));
function shape(size, types) {
  const x = rnd(0, size), y = rnd(0, size), s = size * one(0.03, 0.1, 0.5), a = rnd(0, TAU);
  switch (one(...types)) {
    case 'arc': return { ...L, type: 'arc', cx: x, cy: y, r: s, a0: a, a1: (a + rnd(0.3, 5)) % TAU };
    case 'circle': return { ...L, type: 'circle', cx: x, cy: y, r: s };
    case 'poly': return { ...L, type: 'poly', closed: rnd() < 0.5, pts: pts(x, y, one(2, 3, 5, 12), s) };
    case 'long': return { ...L, type: 'poly', closed: rnd() < 0.5, pts: Array.from({ length: 90 }, (_, i) => ({ x: size * i / 90, y: y + s * Math.sin(i / 6), b: i % 7 ? 0 : 0.4 })) };   // more segments than are tested one by one
    case 'ellipse': return { ...L, type: 'ellipse', cx: x, cy: y, mx: s, my: s / 3, ratio: rnd(0.2, 1), t0: 0, t1: TAU };
    case 'xline': case 'ray': return { ...L, type: one('xline', 'ray'), x, y, dx: Math.cos(a), dy: Math.sin(a) };
    default: return rnd() < 0.2 ? { ...L, type: 'line', x1: x, y1: y, x2: rnd() < 0.5 ? x : x + s, y2: y + (rnd() < 0.5 ? s : 0) } : { ...L, type: 'line', x1: x, y1: y, x2: x + rnd(-s, s), y2: y + rnd(-s, s) };
  }
}
const PARTS = ['line', 'line', 'arc', 'circle', 'poly', 'ellipse', 'xline'];
const insert = (block, size) => ({ ...L, type: 'insert', block, x: rnd(0, size / 2), y: rnd(0, size / 2), ...one({ sx: 1, sy: 1 }, { sx: 0.5, sy: 0.5 }, { sx: -1, sy: 1 }, { sx: 1.5, sy: 0.4 }), rot: one(0, 0, Math.PI / 2, rnd(0, TAU)) });
function drawing() {
  const doc = new Doc();
  doc.blocks.set('IN', { name: 'IN', base: { x: 3, y: 2 }, entities: Array.from({ length: 25 }, () => shape(40, PARTS)) });
  doc.blocks.set('OUT', { name: 'OUT', base: { x: 0, y: 0 }, entities: [...Array.from({ length: 40 }, () => shape(100, PARTS)), insert('IN', 100), insert('IN', 100)] });
  doc.change('make', () => { for (let i = 0; i < 25; i++) doc.add(shape(100, PARTS)); doc.add(insert('OUT', 60)); doc.add(insert('IN', 100)); });
  return doc;
}
/** Every part of every object tried against every part of e: the parameters of the cuts, sorted. */
function cutsOf(e, others, blocks, edgeExtend) {
  const own = e.type === 'poly' ? G.polyPrims(e) : G.prims(e), ts = [];
  for (const c of others) for (const q of G.prims(c, blocks)) own.forEach((p, i) => { for (const x of G.intersect(p, q, false, edgeExtend && (c.type === 'line' || c.type === 'arc'))) { const t = G.primParam(p, x); ts.push((e.type === 'poly' ? i : 0) + (p.rev ? 1 - t : t)); } });
  return ts.sort((a, b) => a - b);
}
const inside = (ts, a, b, tol) => ts.filter((t) => t > a + tol && t < b - tol);
let cuts = 0;
for (const edgeExtend of [false, true]) {
  let wrong = 0, tried = 0, why = '';
  for (let d = 0; d < 12; d++) {
    const doc = drawing(), others = doc.all();
    for (let k = 0; k < 14; k++) {
      const e = shape(100, ['line', 'line', 'arc', 'circle', 'poly', 'long', 'xline']), split = G.trimSplit(e, others, doc.blocks, { edgeExtend });
      const all = cutsOf(e, others, doc.blocks, edgeExtend), maxT = split.maxT, tol = G.UNBOUNDED.has(e.type) ? 1e-14 : 2e-9;
      // each piece ends at a cut that is there, and no cut lies inside a piece
      const ends = split.pieces.flatMap((p) => (p.whole ? [] : [p.t0 % maxT, p.t1 % maxT])), isEnd = (t) => !split.closed && (t < tol || Math.abs(t - maxT) < tol);
      const near = (t) => all.some((u) => Math.abs(u - t) <= tol || Math.abs(Math.abs(u - t) - maxT) <= tol);
      const missed = split.pieces.some((p) => (p.whole ? all.length > 1 && all[all.length - 1] - all[0] > 1e-6 && all[0] + maxT - all[all.length - 1] > 1e-6 : inside(all, p.t0, p.t1, tol * 2).length || (p.t1 > maxT && inside(all.map((t) => t + maxT), p.t0, p.t1, tol * 2).length)));
      const extra = ends.some((t) => !isEnd(t) && !near(t));
      cuts += all.length; tried++;
      if (missed || extra) { wrong++; why ||= `${e.type}: ${missed ? 'a cut is missing' : 'a cut that is not there'}`; }
    }
  }
  ok(!wrong, `trimSplit${edgeExtend ? ' with implied edges' : ''}: the cuts of ${tried} objects are those of trying everything`, `${wrong} differ, first: ${why}`);
}
ok(cuts > 5000, 'the random drawings hold enough crossings to mean something', String(cuts));

for (const edgeExtend of [false, true]) {
  let wrong = 0, moved = 0;
  for (let d = 0; d < 12; d++) {
    const doc = drawing(), others = doc.all();
    for (let k = 0; k < 14; k++) {
      const e = shape(60, ['line', 'line', 'arc', 'poly']), pick = { x: rnd(0, 60), y: rnd(0, 60) };
      if (e.type === 'poly') { e.closed = false; e.pts.forEach((p) => { p.b = 0; }); }
      const got = G.extendEntity(e, others, pick, doc.blocks, { edgeExtend });
      const flat = others.flatMap((c) => G.prims(c, doc.blocks).map((q) => ({ q, ext: edgeExtend && (c.type === 'line' || c.type === 'arc') })));
      const start = G.extendsStart(e, pick);
      let want = null;
      if (e.type === 'arc') {
        const [a0, a1] = G.arcRange(e.a0, e.a1), all = { k: 'A', cx: e.cx, cy: e.cy, r: e.r, a0: 0, a1: TAU, full: true };
        for (const { q, ext } of flat) for (const x of G.intersect(all, q, true, ext)) { const a = G.normAngle(Math.atan2(x.y - e.cy, x.x - e.cx)), gap = start ? G.normAngle(a0 - a) : G.normAngle(a - a1); if (gap > 1e-9 && gap < TAU - (a1 - a0) && (want === null || gap < want)) want = gap; }
        const gap = got && (start ? G.normAngle(a0 - got.a0) : G.normAngle(got.a1 - a1));
        if ((want === null) !== !got || (got && Math.abs(gap - want) > 1e-7)) wrong++;
      } else {
        const p = e.type === 'line' ? [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }] : start ? [e.pts[0], e.pts[1]] : e.pts.slice(-2), [a, b] = start ? [p[1], p[0]] : p;
        const r = { k: 'L', x1: a.x, y1: a.y, x2: b.x, y2: b.y };
        for (const { q, ext } of flat) for (const x of G.intersect(r, q, true, ext)) { const t = G.primParam(r, x, false); if (t > 1 + 1e-9 && (want === null || t < want)) want = t; }
        const at = got && (got.type === 'line' ? (start ? { x: got.x1, y: got.y1 } : { x: got.x2, y: got.y2 }) : start ? got.pts[0] : got.pts[got.pts.length - 1]);
        if ((want === null) !== !got || (got && Math.abs(G.primParam(r, at, false) - want) > 1e-7 * want)) wrong++;
      }
      if (got) moved++;
    }
  }
  ok(!wrong && moved > 100, `extendEntity${edgeExtend ? ' with implied edges' : ''}: the same boundary as trying everything`, `${wrong} differ, ${moved} extended`);
}

// ---- what a pointer move looks at ----
/** A block of short lines in a row, 10 apart; `reads` counts how often each one's geometry is read. */
function row(n) {
  const reads = new Array(n).fill(0);
  const entities = Array.from({ length: n }, (_, i) => { const o = { ...L, type: 'line', y1: -5, x2: i * 10, y2: 5 }; Object.defineProperty(o, 'x1', { enumerable: true, get() { reads[i]++; return i * 10; } }); return o; });
  return { reads, block: { name: 'ROW', base: { x: 0, y: 0 }, entities } };
}
/** The drawing with a command line; under = the object the pointer is on. */
function session(doc) {
  let boxes = { v: -1 };   // the app keeps every object's box (view.js boundsOf)
  const boundsOf = (e) => { if (boxes.v !== doc.version) boxes = { v: doc.version, m: new Map(doc.all().map((o) => [o.id, G.entityBounds(o, doc.blocks)])) }; return boxes.m.get(e.id); };
  const log = [], host = { boundsOf, cursor: null, selection: new Set(), shift: false, under: null, print: (s) => log.push(s), prompt() {}, setSelection() {}, preview() {}, pickAt: () => host.under, pickWindow: () => [] };
  const eng = new Engine(doc, host), tick = () => new Promise((r) => setTimeout(r, 0));
  let looks = 0;
  const visible = doc.visible;
  doc.visible = function (e) { looks++; return visible.call(this, e); };
  const type = async (...l) => { for (const x of l) { eng.text(x); await tick(); await tick(); } };
  /** Move the pointer: the greyed part, and how many times an object was asked whether it can be an edge. */
  const move = (id, x, y) => { host.under = id; looks = 0; const g = eng.preview({ x, y }); return { g: g.map((e) => (e.type === 'line' ? [e.x1, e.y1, e.x2, e.y2].map((v) => Math.round(v * 1e6) / 1e6).join(' ') : e.type)).join('; '), looks }; };
  return { eng, host, log, type, move };
}
{
  const doc = new Doc(), { reads, block } = row(500);
  doc.blocks.set('ROW', block);
  let line, far;
  doc.change('make', () => { doc.add({ ...L, type: 'insert', block: 'ROW', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }); line = doc.add({ ...L, type: 'line', x1: 1003, y1: 0, x2: 1027, y2: 0 }).id; far = doc.add({ ...L, type: 'poly', closed: false, pts: Array.from({ length: 40 }, (_, i) => ({ x: 2002 + i, y: 0, b: 0 })) }).id; });
  const s = session(doc);
  await s.type('TRIM');
  ok(s.move(line, 1015, 0).g === '1010 0 1020 0', 'the piece between two cuts in a block is greyed', s.move(line, 1015, 0).g);
  reads.fill(0);
  s.move(far, 2015, 0);
  ok(reads.slice(0, 195).every((n) => n === 0) && reads.slice(210).every((n) => n === 0), 'parts of the block far from the object are not looked at', `${reads.filter(Boolean).length} of 500 read`);
  ok(Math.max(...reads) <= 4, 'a part near it is read once, not once per segment of the polyline', String(Math.max(...reads)));
  const first = s.move(line, 1015, 0).looks, next = [s.move(line, 1016, 0), s.move(line, 1005, 0), s.move(line, 1025, 0)];
  reads.fill(0); s.move(line, 1017, 0);
  ok(next.every((m) => m.looks <= 1) && reads.every((n) => n === 0), 'moving along the same object looks at no other object again', JSON.stringify([first, ...next.map((m) => m.looks)]));
  ok(next.map((m) => m.g).join(' | ') === '1010 0 1020 0 | 1003 0 1010 0 | 1020 0 1027 0', 'and still greys the piece under the pointer', next.map((m) => m.g).join(' | '));

  // something changes while TRIM waits
  doc.change('add', () => doc.add({ ...L, type: 'line', x1: 1015, y1: -3, x2: 1015, y2: 3 }));
  ok(s.move(line, 1012, 0).g === '1010 0 1015 0', 'a new edge counts at the next move', s.move(line, 1012, 0).g);
  doc.change('move', () => doc.update(line, { ...doc.get(line), y1: 100, y2: 100 }));
  ok(s.move(line, 1012, 100).g === '1003 100 1027 100', 'the object moved away: nothing cuts it any more', s.move(line, 1012, 100).g);
  doc.change('back', () => doc.update(line, { ...doc.get(line), y1: 0, y2: 0 }));
  s.eng.escape();
}
{
  // the pick cuts what was greyed; the edges chosen in Standard mode count, others do not; EXTEND asks per end
  const doc = new Doc();
  let line, a, b;
  doc.change('make', () => { line = doc.add({ ...L, type: 'line', x1: 0, y1: 0, x2: 100, y2: 0 }).id; a = doc.add({ ...L, type: 'line', x1: 30, y1: -10, x2: 30, y2: 10 }).id; b = doc.add({ ...L, type: 'line', x1: 60, y1: -10, x2: 60, y2: 10 }).id; doc.add({ ...L, type: 'line', x1: -40, y1: -10, x2: -40, y2: 10 }); doc.add({ ...L, type: 'line', x1: 150, y1: -10, x2: 150, y2: 10 }); });
  const s = session(doc);
  await s.type('EXTEND');
  ok(s.move(line, 10, 0).g === '0 0 -40 0' && s.move(line, 90, 0).g === '100 0 150 0' && s.move(line, 12, 0).g === '0 0 -40 0', 'EXTEND: each end shows its own part', `${s.move(line, 10, 0).g} | ${s.move(line, 90, 0).g}`);
  ok(s.move(line, 91, 0).looks <= 2, 'EXTEND: the other objects are not asked again', String(s.move(line, 91, 0).looks));
  s.eng.escape(); await s.type('');
  await s.type('TRIM');
  ok(s.move(line, 45, 0).g === '30 0 60 0', 'TRIM, every object an edge', s.move(line, 45, 0).g);
  await s.type('');
  await s.type('TRIM', 'T', 'L', '');   // Cutting edges: the last object drawn, which does not cross it
  ok(s.move(line, 45, 0).g === '', 'TRIM, one chosen edge that does not cross: nothing is greyed', s.move(line, 45, 0).g);
  await s.type('');
  doc.change('last', () => { const o = doc.get(a); doc.remove(a); a = doc.add({ ...o, id: undefined }).id; });
  await s.type('TRIM', 'L', '');
  ok(s.move(line, 45, 0).g === '30 0 100 0' && s.move(line, 10, 0).g === '0 0 30 0', 'TRIM, one chosen edge: the others do not cut', s.move(line, 45, 0).g);
  await s.type('');
  await s.type('TRIM', 'L', '', 'O', 'Q');   // Standard mode is kept and asks for edges first; back to Quick mode while it runs
  ok(s.move(line, 45, 0).g === '30 0 60 0', 'back in Quick mode every object cuts again', s.move(line, 45, 0).g);
  await s.type('F', '45,-5', '45,5', '');   // a fence through the middle piece
  const left = doc.all().filter((e) => e.type === 'line' && e.y1 === 0 && e.y2 === 0).map((e) => [e.x1, e.x2].join(' ')).sort().join('; ');
  ok(left === '0 30; 60 100', 'the fence removes what was greyed', left);
  s.eng.escape();
}
{
  // a file keeps 6 decimals, so a line or an arc drawn up to another object can stop just short of it, or just miss a circle it touches
  const stops = { 'a line of 1,000 that ends 9e-7 short': { ...L, type: 'line', x1: 5, y1: 9e-7, x2: 5, y2: 1000 }, 'an arc of radius 100 that ends 5e-6 short': { ...L, type: 'arc', cx: -95, cy: 0, r: 100, a0: 5e-8, a1: 1 } };
  for (const [name, stop] of Object.entries(stops)) for (const inBlock of [false, true]) {
    const doc = new Doc();
    let line;
    if (inBlock) doc.blocks.set('EDGE', { name: 'EDGE', base: { x: 0, y: 0 }, entities: [stop] });
    doc.change('make', () => { line = doc.add({ ...L, type: 'line', x1: 0, y1: 0, x2: 10, y2: 0 }).id; doc.add(inBlock ? { ...L, type: 'insert', block: 'EDGE', x: 0, y: 0, sx: 1, sy: 1, rot: 0 } : stop); });
    const s = session(doc);
    await s.type('TRIM');
    ok(s.move(line, 2, 0).g === '0 0 5 0', `${name}${inBlock ? ', in a block,' : ''} still cuts`, s.move(line, 2, 0).g);
    s.eng.escape();
  }
  const { hideObjects, unhideAll } = await load('objhide.js'), doc = new Doc();
  let line, edge;
  doc.change('make', () => { line = doc.add({ ...L, type: 'line', x1: 0, y1: 0, x2: 1000, y2: 0 }).id; edge = doc.add({ ...L, type: 'circle', cx: 500, cy: 5.000001, r: 5 }).id; });
  const s = session(doc);
  await s.type('TRIM');
  ok(s.move(line, 2, 0).g === '0 0 500 0', 'a circle the line misses by 1e-6 cuts it where it touches', s.move(line, 2, 0).g);
  hideObjects(doc, [edge]);
  ok(s.move(line, 2, 0).g === '0 0 1000 0', 'an edge hidden while TRIM waits no longer cuts', s.move(line, 2, 0).g);
  unhideAll(doc);
  ok(s.move(line, 2, 0).g === '0 0 500 0', 'and cuts again when it is shown', s.move(line, 2, 0).g);
  s.eng.escape();
}

// ---- a line and a circle ----
{
  const across = (e, r, y) => { const s = G.trimSplit(e, [{ ...L, type: 'circle', cx: 50, cy: y, r }], new Map()); return s.pieces.slice(1).map((_, i) => { const p = G.pieceEntity(s, i), q = G.pieceEntity(s, i + 1), at = p.type === 'line' ? { x: p.x2, y: p.y2 } : { x: p.x, y: p.y }; return q && Math.round(at.x * 1e5) / 1e5; }).join(' '); };
  for (const [name, e] of [['XLINE', { ...L, type: 'xline', x: 0, y: 0, dx: 1, dy: 0 }], ['RAY', { ...L, type: 'ray', x: 0, y: 0, dx: 1, dy: 0 }], ['a line of 100,000', { ...L, type: 'line', x1: -99000, y1: 0, x2: 1000, y2: 0 }], ['a line of 100', { ...L, type: 'line', x1: 0, y1: 0, x2: 100, y2: 0 }]]) {
    ok(across(e, 5, 4) === '47 53', `${name} across a circle: cut on both sides`, across(e, 5, 4));
    ok(across(e, 5, 5) === '50', `${name} touching a circle: cut once`, across(e, 5, 5));
    ok(across(e, 5, 100) === '' && across(e, 1, 2) === '' && across(e, 5, 5.001) === '', `${name} past a circle: not cut`, [across(e, 5, 100), across(e, 1, 2), across(e, 5, 5.001)].join(' | '));
  }
  let twice = 0, off = 0;
  for (let i = 0; i < 200; i++) {   // drawn as a tangent at any angle: one cut, at the point where it touches
    const a = rnd(0, TAU), r = rnd(1, 50), at = { x: 40 + r * Math.cos(a), y: 30 + r * Math.sin(a) }, s = G.trimSplit({ ...L, type: 'xline', x: at.x - 70 * Math.sin(a), y: at.y + 70 * Math.cos(a), dx: -Math.sin(a), dy: Math.cos(a) }, [{ ...L, type: 'circle', cx: 40, cy: 30, r }], new Map());
    if (s.pieces.length !== 2) twice++; else off = Math.max(off, G.dist(G.pieceEntity(s, 0), at));
  }
  ok(!twice && off < 1e-5, 'a sloping XLINE that touches a circle is cut once, there', `${twice} of 200 not once, ${off} off`);
  const far = G.intersect({ k: 'L', x1: 6e6, y1: 5e6, x2: 6e6 + 80, y2: 5e6 }, { k: 'A', cx: 6e6 + 40, cy: 5e6 + 4, r: 5, a0: 0, a1: TAU, full: true });
  ok(far.map((p) => p.x - 6e6).join(' ') === '37 43', 'millions of units from 0,0 the crossing is as exact as the coordinates', far.map((p) => p.x - 6e6).join(' '));
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
