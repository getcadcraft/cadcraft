#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-offset-poly.mjs — OFFSET of polylines past their corners (offset-poly.js): a shape too narrow for the distance, one that falls apart at
 * its neck, a notch or a rounded corner the distance swallows, a corner between a line and an arc, an open polyline beside itself; and random outlines
 * checked point by point against the distance to the original.
 * Usage: node bin/test-cadcraft-offset-poly.mjs        (npm test; or node tests/bin/test-cadcraft-offset-poly.mjs from the clone)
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
const Ed = await load('edit-depth.js');
const { polyPrims, primPoint, distToPrim, intersect, pointInPoly } = await load('geom.js');
const copies = Ed.offsetAll || ((...a) => [Ed.offsetGap(...a)].filter(Boolean));

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** "0,0 10,0b1 10,6": vertices, b = the bulge of the segment that starts there. */
const poly = (text, closed = true) => ({ type: 'poly', layer: '0', closed, pts: text.split(' ').map((q) => { const [a, b] = q.split('b'), [x, y] = a.split(',').map(Number); return { x, y, b: +(b || 0) }; }) });
const num = (v) => String(+v.toFixed(3) + 0);
/** Each polyline as its vertices, started at the lowest left one when it is closed. */
function told(list) {
  return list.map((o) => {
    const v = o.pts.map((p) => num(p.x) + ',' + num(p.y) + (Math.abs(p.b || 0) > 1e-9 ? 'b' + num(p.b) : ''));
    const k = o.closed ? o.pts.reduce((m, p, i) => (p.x + p.y < o.pts[m].x + o.pts[m].y - 1e-6 ? i : m), 0) : 0;
    return (o.closed ? '' : 'open ') + [...v.slice(k), ...v.slice(0, k)].join(' ');
  }).sort();
}
const made = (e, d, x, y, gap = 0) => told(copies(e, d, { x, y }, gap));

const box = poly('0,0 10,0 10,6 0,6');
same(made(box, 1, 5, 3), ['1,1 9,1 9,5 1,5'], 'inside a rectangle');
same(made(box, 2, 15, 3), ['-2,-2 12,-2 12,8 -2,8'], 'outside it');
same(made(box, 2, 15, 3, 2), ['-2,0 0,-2 10,-2 12,0 12,6 10,8 0,8 -2,6'], 'outside it, corners cut');
same([made(box, 3, 5, 3), made(box, 4, 5, 3)], [[], []], 'half its width or more: nothing is that far inside');
same(made(poly('0,0 10,0 10,2 2,2 2,10 0,10'), 1.5, 5, 1), [], 'an L narrower than twice the distance');
const neck = poly('0,0 10,0 10,4 14,4 14,0 24,0 24,10 14,10 14,6 10,6 10,10 0,10');
for (const gap of [0, 1, 2]) same(made(neck, 0.5, 5, 5, gap).length, 1, 'two squares with a neck, half a unit in: one outline, corners ' + gap);
same(made(neck, 2, 5, 5), ['16,2 22,2 22,8 16,8', '2,2 8,2 8,8 2,8'], 'two units in: two squares');
same(made(poly('0,0 20,0 20,10 11,10 11,5 9,5 9,10 0,10'), 2, 30, 5), ['-2,-2 22,-2 22,12 -2,12'], 'a notch the distance closes');
same(made(poly('2,0 18,0b0.41421356 20,2 20,8b0.41421356 18,10 2,10b0.41421356 0,8 0,2b0.41421356'), 3, 10, 5), ['3,3 17,3 17,7 3,7'], 'rounded corners smaller than the distance become square');
same(made(poly('2,0 18,0b0.41421356 20,2 20,8b0.41421356 18,10 2,10b0.41421356 0,8 0,2b0.41421356'), 1, 10, 5), ['2,1 18,1b0.414 19,2 19,8b0.414 18,9 2,9b0.414 1,8 1,2b0.414'], 'larger ones stay round');
{
  const e = poly('0,0 10,0b0.5 14,6 0,6');
  for (const [side, d] of [[{ x: 5, y: 3 }, 1], [{ x: 5, y: 30 }, 1]]) {
    const worst = Math.max(...copies(e, d, side, 0).flatMap((o) => polyPrims(o)).filter((p) => p.k === 'A').flatMap((p) => [0, 0.5, 1].map((t) => Math.abs(Math.min(...polyPrims(e).map((q) => distToPrim(q, primPoint(p, t)))) - d))));
    same(worst < 1e-6, true, 'a corner between a line and an arc: the arc of the copy is the distance away, side ' + side.y);
  }
}
same(made(poly('0,10 0,0 4,0 4,10', false), 1, 2, 5), ['open 1,10 1,1 3,1 3,10'], 'inside an open U');
same(made(poly('0,10 0,0 4,0 4,10', false), 3, 2, 5), [], 'inside an open U that is too narrow');
same(made(poly('0,10 0,0 4,0 4,10', false), 1, -5, 5), ['open -1,10 -1,-1 5,-1 5,10'], 'outside it');
same(made(poly('0,0 20,0 20,10 5,10 5,-5 0,-5'), 1, 15, 5), ['-1,-6 -1,1 19,1 19,9 6,9 6,-6'], 'an outline that crosses itself gets the same copy as before');
{
  const both = Ed.offsetBoth(neck, 2); same([both.ok, both.entities.length], [true, 3], 'OFFSET Both: the outside and the two inside pieces');
  const one = Ed.offsetBoth(box, 4); same([one.ok, one.entities.length, one.short], [true, 1, true], 'OFFSET Both with no room inside: the outside copy, and the command says the other is not possible');
}

// a side picked close to an arc: between the arc and its chords is still inside
{
  const B = Math.SQRT2 - 1, rounded = poly(`90,0b${B} 100,10 100,50b${B} 90,60 10,60b${B} 0,50 0,10b${B} 10,0`), wide = (e) => { const x = e.pts.map((p) => p.x); return Math.round(Math.max(...x) - Math.min(...x)); };
  same(Ed.offsetBoth(rounded, 2).entities.map(wide), [104, 96], 'OFFSET Both of an outline that starts with an arc: one inside, one outside');
  const disc = poly('10000,0b1 -10000,0'), q = { x: 9997.477166, y: 174.506613 }, r = (e) => Math.round(Math.max(...e.pts.map((p, i, l) => (p.b ? Math.hypot(l[(i + 1) % l.length].x - p.x, l[(i + 1) % l.length].y - p.y) / 2 * (1 + p.b * p.b) / (2 * Math.abs(p.b)) : 0))));
  same(Ed.offsetAll(disc, 20, q).map(r), [9980], 'a point just inside a large arc gives the inside copy');
  const four = poly('90,0b.4142 100,10 100,50b.4142 90,60 10,60b.4142 0,50 0,10b.4142 10,0');
  same([{ x: 50, y: -9 }, { x: 50, y: 30 }].map((s) => Ed.offsetAll(four, 2, s).map((e) => e.pts.length)), [[8], [8]], 'bulges rounded to four decimals: no tiny extra pieces');
}

/** The command, typed. */
async function typed(e, answers) {
  const doc = new Doc(), said = []; doc.change('X', () => doc.add(e));
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => doc.all()[0].id, settings: {} };
  const eng = new Cmd.Engine(doc, host); eng.run('OFFSET'); await wait(3);
  for (const a of answers) { eng.text(a, { script: true }); await wait(3); }
  if (eng.running) eng.escape();
  return { doc, said };
}
{
  let h = await typed(neck, ['2', '5,0', '5,5', '']); same(h.doc.all().length, 3, 'the command adds both squares'); h.doc.undo(); same(h.doc.all().length, 1, 'one undo step takes them back');
  h = await typed(box, ['4', '5,0', '5,3', '']); same([h.doc.all().length, h.said.some((s) => /far/i.test(s))], [1, true], 'too far: nothing is drawn and the line says so');
}

// random outlines: every point of the plane is inside the copy exactly when it should be
let seed = 7;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const flat = (e) => polyPrims(e).flatMap((p) => { const n = p.k === 'L' ? 1 : 24; return Array.from({ length: n }, (_, i) => primPoint(p, p.rev ? 1 - i / n : i / n)); });
const crosses = (e) => { const ps = polyPrims(e), n = ps.length; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const ends = j === i + 1 ? [e.pts[j]] : i === 0 && j === n - 1 ? [e.pts[0]] : []; if (intersect(ps[i], ps[j]).some((x) => !ends.some((q) => Math.hypot(q.x - x.x, q.y - x.y) < 1e-3))) return true; } return false; };
{
  let wrong = 0, tried = 0, several = 0, none = 0;
  while (tried < 600) {
    const n = 4 + Math.floor(rnd() * 9), e = { type: 'poly', closed: true, pts: Array.from({ length: n }, () => rnd() * Math.PI * 2).sort((a, b) => a - b).map((a) => { const r = 4 + rnd() * 16; return { x: r * Math.cos(a), y: r * Math.sin(a), b: tried % 2 && rnd() < 0.35 ? (rnd() - 0.5) * 1.4 : 0 }; }) };
    if (crosses(e)) continue;
    tried++;
    const ps = polyPrims(e), f = flat(e), d = 0.2 + rnd() * 6, far = (q) => Math.min(...ps.map((p) => distToPrim(p, q))), out = rnd() < 0.5;
    let side = { x: 1000, y: 1000 };
    if (!out) { let best = 0; for (let i = 0; i < 200; i++) { const q = { x: rnd() * 40 - 20, y: rnd() * 40 - 20 }; if (pointInPoly(q, f) && far(q) > best) { best = far(q); side = q; } } if (!best) continue; }
    const r = copies(e, d, side, 1), loops = r.map(flat), lines = r.flatMap((o) => polyPrims(o));
    several += r.length > 1; none += !r.length;
    let ok = r.every((o) => o.closed);
    for (let i = 0; i < 150 && ok; i++) {
      const q = { x: rnd() * 56 - 28, y: rnd() * 56 - 28 }, m = far(q);
      if (Math.abs(m - d) < 0.08 || lines.some((p) => distToPrim(p, q) < 0.08)) continue;
      ok = (loops.filter((l) => pointInPoly(q, l)).length % 2 === 1) === (out ? pointInPoly(q, f) || m < d : pointInPoly(q, f) && m > d);
    }
    if (!ok) wrong++;
  }
  same([wrong, several > 0, none > 0], [0, true, true], '600 random outlines, lines and arcs, inside and outside');
}
// an outline that crosses itself has no one inside: the copy goes to the side picked at the nearest segment, as it always did
same(made(poly('-6,-4 6,4 6,-4 -6,4'), 0.5, -4, 0), ['-5.5,-3.066 6.5,4.934 6.5,-4.934 -5.5,3.066'], 'a crossing outline: the side picked');
// corners cut (OFFSETGAPTYPE 2) where a neighbour swallows part of the cut
same(made(poly('0,0 10,0 10,1 20,1', false), 2, 5, 3, 2), ['open 0,2 8.268,2 10,3 20,3'], 'a cut corner met by its neighbour');
same(made(poly('0,0 12,0 12,12 8,12 8,4 4,4 4,10 0,10'), 2.3, -1, 5, 2), ['0,-2.3 12,-2.3 14.3,0 14.3,12 12,14.3 8,14.3 5.7,12 5.7,11.549 4,12.3 0,12.3 -2.3,10 -2.3,0'], 'cut corners over a closed bay');
{   // map coordinates and very small shapes
  const put = (list, dx, dy, k) => ({ type: 'poly', layer: '0', closed: true, pts: list.map(([x, y, b = 0]) => ({ x: x * k + dx, y: y * k + dy, b })) });
  const room = [[0, 0], [10, 0], [10, 2], [7, 2], [7, 2.5], [10, 2.5], [10, 6], [0, 6]], back = (list, dx, dy, k) => told(list.map((o) => ({ ...o, pts: o.pts.map((p) => ({ x: (p.x - dx) / k, y: (p.y - dy) / k, b: p.b })) })));
  const near = made(put(room, 0, 0, 1), 0.3, -5, 3), far = (dx, dy, k) => back(copies(put(room, dx, dy, k), 0.3 * k, { x: dx - 5 * k, y: dy + 3 * k }, 0), dx, dy, k);
  same([near.length, far(500000, 200000, 1), far(431234.5, 5412345.25, 1), far(0, 0, 0.001), far(0, 0, 1e5)], [1, near, near, near, near], 'the same copy at map coordinates, very small and very large');
  same(copies(put([[5.7, 4.2], [-7.1, 3, 0.6], [-10.7, -3.7, -0.2], [0.2, -8.5]], 500000, 200000, 1), 0.05, { x: 500300, y: 200000 }, 0).length, 1, 'a small distance at map coordinates');
}
{   // Both with an end: it stands square on the object's own ends also where a copy was cut short
  const both = (text, cap) => told(Ed.offsetBoth(poly(text, false), 2, 0, cap).entities);
  same(both('0,0 10,0 10,1', 'flat'), ['0,-2 12,-2 12,1 8,1 8,2 0,2'].map((t) => told([{ ...poly(t), pts: poly(t).pts.slice().reverse() }])[0]), 'Both, flat end on a short last segment');
  same(both('0,0 10,0 10,1', 'none'), ['open 0,-2 12,-2 12,1', 'open 0,2 8.268,2'].sort(), 'Both without ends: each copy as far as it goes');
}
same(copies({ ...box, frame: box.pts, curve: 'fit' }, 1, { x: 5, y: 3 }, 0).map((o) => [o.frame, o.curve]), [[undefined, undefined]], 'the corners kept behind a fit curve stay with the original');
{   // a long outline answers fast enough to follow the pointer
  const pts = Array.from({ length: 1500 }, (_, i) => { const a = i / 1500 * Math.PI * 2, r = 100 + 5 * Math.sin(a * 23); return { x: r * Math.cos(a), y: r * Math.sin(a), b: 0 }; }), e = { type: 'poly', closed: true, pts };
  copies(e, 12, { x: 0, y: 0 }, 0); const t0 = performance.now(); for (let i = 0; i < 20; i++) copies(e, 12, { x: i, y: 0 }, 0);
  same(performance.now() - t0 < 1000, true, 'the same outline again is remembered');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
