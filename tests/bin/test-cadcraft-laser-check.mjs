#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-laser-check.mjs: the Cut check (laser-check.js) lists a cut outline that crosses itself, and lines of 0.01 mm or
 * less. node bin/test-cadcraft-laser-check.mjs
 * Such an outline used to pass with nothing found; a figure of eight with equal halves has no area and was not even counted.
 * What only touches itself, and what join() happens to chain through a shared corner, must stay unlisted.
 * One rule for near things: sides 0.01 mm or less apart lie on each other, so passing through along a shared stretch is listed,
 * and a corner or arc that goes 0.01 mm or less past a side and comes back is not.
 */
import { cutCheck, CODES } from '../public_html/assets/apps/cadcraft/dev/laser/laser-check.js';
import en from '../public_html/assets/apps/cadcraft/dev/lang/en.json' with { type: 'json' };

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (extra ? ' - ' + extra : '')); } };

const P = (...a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push({ x: a[i], y: a[i + 1] }); return o; };
const closed = (...paths) => ({ shapes: [{ layer: 'CUT', loops: paths, closed: true }] });
const pieces = (...paths) => ({ shapes: paths.map((p) => ({ layer: 'CUT', loops: [p], closed: false })) });
const found = (input, rules = {}) => cutCheck(input, { name: 'r', ...rules }).findings;
const crossings = (input, rules) => found(input, rules).filter((f) => f.code === 'self-cross');

/** Listed once, at these places (any order). */
function crosses(name, input, places, rules) {
  const f = crossings(input, rules);
  const got = f.length === 1 ? f[0].places : [];
  ok(f.length === 1 && got.length === places.length && places.every((p) => got.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-3)), name, JSON.stringify(f.map((x) => x.places)));
}
const clean = (name, input, rules) => { const f = crossings(input, rules); ok(!f.length, name, JSON.stringify(f.map((x) => x.places))); };

const limits = { minHole: 3, minSlot: 2, minBridge: 2, minPart: 10, maxW: 1000, maxH: 1000 };
crosses('figure of eight with equal halves (no area)', closed(P(0, 0, 50, 50, 50, 0, 0, 50)), [[25, 25]], limits);
crosses('figure of eight with unequal halves', closed(P(0, 0, 50, 50, 50, 0, 0, 30)), [[18.75, 18.75]], limits);
crosses('with no limit typed', closed(P(0, 0, 50, 50, 50, 0, 0, 50)), [[25, 25]]);
crosses('a side that runs out through another and back', closed(P(0, 0, 60, 0, 60, 60, 40, -10, 0, 60)), [[60 - 20 * 6 / 7, 0], [40 - 40 / 7, 0]]);
crosses('crossing at a corner of both sides', closed(P(0, 0, 25, 25, 50, 50, 50, 0, 25, 25, 0, 50)), [[25, 25]]);
crosses('a corner that goes through a side', closed(P(0, 0, 10, 0, 10, 10, 5, -1, 0, 10)), [[10 - 50 / 11, 0], [50 / 11, 0]]);
crosses('an arc through the opposite side', closed([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 4.5, b: -1 }, { x: 0, y: 4.5 }]), [[5 - Math.sqrt(25 - 20.25), 0], [5 + Math.sqrt(25 - 20.25), 0]]);
crosses('four separate lines that cross', pieces(P(0, 0, 50, 50), P(50, 50, 50, 0), P(50, 0, 0, 50), P(0, 50, 0, 0)), [[25, 25]]);
ok(found(closed(P(0, 0, 50, 50, 50, 0, 0, 50)), limits)[0]?.layer === 'CUT', 'the finding names the layer');

clean('rectangle', closed(P(0, 0, 40, 0, 40, 20, 0, 20)));
const q = Math.tan(Math.PI / 8);
clean('rounded rectangle', closed([{ x: 4, y: 0 }, { x: 36, y: 0, b: q }, { x: 40, y: 4 }, { x: 40, y: 16, b: q }, { x: 36, y: 20 }, { x: 4, y: 20, b: q }, { x: 0, y: 16 }, { x: 0, y: 4, b: q }]));
clean('circle of two arcs', closed([{ x: 0, y: 0, b: 1 }, { x: 10, y: 0, b: 1 }]));
clean('finely divided ellipse', closed(Array.from({ length: 2000 }, (_, i) => ({ x: 50 * Math.cos(Math.PI * i / 1000), y: 30 * Math.sin(Math.PI * i / 1000) }))));
clean('an arc that only touches the opposite side', closed([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5, b: -1 }, { x: 0, y: 5 }]));
clean('a corner that only touches a side', closed(P(0, 0, 10, 0, 10, 10, 5, 0, 0, 10)));
clean('two triangles that meet at a point', closed(P(0, 0, 10, 0, 5, 5, 10, 10, 0, 10, 5, 5)));
clean('a slit into a cut-out', closed(P(0, 0, 20, 0, 20, 20, 0, 20, 0, 10, 5, 10, 5, 15, 15, 15, 15, 5, 5, 5, 5, 10, 0, 10)));
clean('a spur out and back (a line drawn twice)', closed(P(0, 0, 20, 0, 20, 20, 25, 20, 20, 20, 0, 20)));
// two squares that share a corner, drawn line by line: which line follows which there is the check's own choice
const two = [P(0, 0, 10, 0), P(10, 0, 10, 10), P(10, 10, 0, 10), P(0, 10, 0, 0), P(10, 10, 20, 10), P(20, 10, 20, 20), P(20, 20, 10, 20), P(10, 20, 10, 10)];
for (let k = 0; k < two.length; k++) {
  clean('squares that share a corner, order ' + k, pieces(...two.slice(k), ...two.slice(0, k)));
  clean('squares that share a corner, reversed order ' + k, pieces(...[...two.slice(k), ...two.slice(0, k)].reverse()));
}

// --- two sides that lie on each other for a stretch: listed when the outline leaves on the far side, however long the stretch
/** Listed once, with one place, on the stretch from a to b. */
function crossesOn(name, input, a, b) {
  const f = crossings(input), p = f.length === 1 && f[0].places.length === 1 ? f[0].places[0] : null;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const along = p ? ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L : NaN, off = p ? Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / L : NaN;
  ok(p !== null && along > -1e-3 && along < L + 1e-3 && off < 1e-3, name, JSON.stringify(f.map((x) => x.places)));
}
const turned = (path, deg, dx, dy) => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); return path.map((p) => ({ ...p, x: p.x * c - p.y * s + dx, y: p.x * s + p.y * c + dy })); };
const doubles = (input) => found(input).filter((f) => f.code === 'double-line');
for (const w of [0.005, 0.02, 0.5, 0.99, 1.5, 10]) {
  // the outline comes down onto its first side at x = 10, lies on it for w mm and leaves below: an upper half and a lower half
  const through = P(0, 0, 30, 0, 30, 20, 10, 20, 10, 0, 10 + w, 0, 10 + w, -10, 0, -10);
  crossesOn('through a shared stretch of ' + w + ' mm', closed(through), [10, 0], [10 + w, 0]);
  const [a, b] = turned(P(10, 0, 10 + w, 0), 33, 1234.5, -987.25);
  crossesOn('the same turned and moved, ' + w + ' mm', closed(turned(through, 33, 1234.5, -987.25)), [a.x, a.y], [b.x, b.y]);
  // the second pass the other way along the stretch: up from below at x = 10 + w, away above at x = 10
  crossesOn('the stretch run the other way, ' + w + ' mm', closed(P(0, 0, 30, 0, 30, -10, 10 + w, -10, 10 + w, 0, 10, 0, 10, 20, 0, 20)), [10, 0], [10 + w, 0]);
  // down onto the side, along it and back up on the side it came from: touching
  const touching = closed(P(0, 0, 30, 0, 30, 20, 20, 20, 10 + w, 0, 10, 0, 5, 20, 0, 20));
  clean('touching along ' + w + ' mm and back up', touching);
  ok((doubles(closed(through)).length === 1) === (w > 1) && (doubles(touching).length === 1) === (w > 1), 'a line drawn twice is listed over 1 mm only, ' + w + ' mm');
}

// --- going past another side and coming back counts from more than 0.01 mm (lines that near lie on each other here)
const notch = (d, half) => closed(P(0, 0, 40, 0, 40, 10, 20 + half, 10, 20, -d, 20 - half, 10, 0, 10));   // a V from the top side, its point d below the bottom side
for (const half of [0.2, 5, 15]) {
  clean('a corner 0.004 mm past a side, ' + 2 * half + ' wide', notch(0.004, half));
  clean('a corner 0.0099 mm past a side, ' + 2 * half + ' wide', notch(0.0099, half));
  ok(crossings(notch(0.0101, half)).length === 1, 'a corner 0.0101 mm past a side, ' + 2 * half + ' wide');
  ok(crossings(notch(0.05, half)).length === 1, 'a corner 0.05 mm past a side, ' + 2 * half + ' wide');
}
// an arc of radius r that hangs from two posts, its lowest point d below the bottom side
const hanging = (r, d) => { const w = Math.min(r * 0.8, 30), h = r - Math.sqrt(r * r - w * w); return closed([{ x: -40, y: 0 }, { x: 40, y: 0 }, { x: 40, y: 40 }, { x: w, y: 40 }, { x: w, y: h - d, b: -Math.tan(Math.asin(w / r) / 2) }, { x: -w, y: h - d }, { x: -w, y: 40 }, { x: -40, y: 40 }]); };
for (const r of [0.5, 5, 500]) {
  clean('an arc of radius ' + r + ' that touches a side', hanging(r, 0));
  clean('an arc of radius ' + r + ', a millionth of a millimeter past a side', hanging(r, 1e-6));
  clean('an arc of radius ' + r + ', 0.005 mm past a side', hanging(r, 0.005));
  clean('an arc of radius ' + r + ', 0.0099 mm past a side', hanging(r, 0.0099));
  for (const d of [0.0101, 0.02, 0.1]) { const x = Math.sqrt(2 * r * d - d * d); crosses('an arc of radius ' + r + ', ' + d + ' mm past a side', hanging(r, d), [[-x, 0], [x, 0]]); }
}
crosses('a figure of eight of four half circles', closed([{ x: 0, y: 0, b: 1 }, { x: 10, y: 0, b: -1 }, { x: 20, y: 0, b: -1 }, { x: 10, y: 0, b: 1 }]), [[10, 0]]);
clean('two circles that touch, drawn as one outline', closed([{ x: 0, y: 0, b: 1 }, { x: 10, y: 0, b: 1 }, { x: 20, y: 0, b: 1 }, { x: 10, y: 0, b: 1 }]));
crosses('a long thin bow tie', closed(P(0, 0, 100, 0.2, 100, 0, 0, 0.2)), [[50, 0.1]]);

// --- very short lines: 0.01 mm or less, the length at which two ends count as one point
const shorts = (input, rules) => found(input, rules).filter((f) => f.code === 'short-line');
/** Listed once, with the shortest length and these places (any order). */
function short(name, input, value, places, rules) {
  const f = shorts(input, rules), got = f.length === 1 ? f[0].places : [];
  ok(f.length === 1 && Math.abs(f[0].value - value) < 1e-6 && f[0].limit === 0.01 && f[0].layer === 'CUT' && got.length === places.length && places.every((p) => got.some((g) => Math.hypot(p[0] - g[0], p[1] - g[1]) < 1e-4)), name, JSON.stringify(f.map((x) => [x.value, x.places])));
}
const none = (name, input, rules) => { const f = shorts(input, rules); ok(!f.length, name, JSON.stringify(f.map((x) => [x.value, x.places]))); };
const ring = (d, n) => closed(Array.from({ length: n }, (_, i) => ({ x: d / 2 * Math.cos(2 * Math.PI * i / n), y: d / 2 * Math.sin(2 * Math.PI * i / n) })));
short('a 0.004 mm side at a corner', closed(P(0, 0, 40, 0, 40, 20, 0.004, 20, 0, 20)), 0.004, [[0.002, 20]]);
short('the same with limits typed', closed(P(0, 0, 40, 0, 40, 20, 0.004, 20, 0, 20)), 0.004, [[0.002, 20]], limits);
short('a 0.004 mm step in a side', closed(P(0, 0, 20, 0, 20.004, 0, 40, 0, 40, 20, 0, 20)), 0.004, [[20.002, 0]]);
short('a side of 0.01 mm', closed(P(0, 0, 40, 0, 40, 20, 0.01, 20, 0, 20)), 0.01, [[0.005, 20]]);
short('a corner cut off by 0.007 mm', closed(P(0, 0, 40, 0, 40, 20, 0.005, 20, 0, 19.995)), Math.hypot(0.005, 0.005), [[0.0025, 19.9975]]);
short('two in one outline are one finding', closed(P(0, 0, 20, 0, 20.004, 0, 40, 0, 40, 20, 0.006, 20, 0, 20)), 0.004, [[20.002, 0], [0.003, 20]]);
short('a 0.005 mm line that joins separate lines', pieces(P(0, 0, 10, 0), P(10, 0, 10.005, 0), P(10.005, 0, 10.005, 10), P(10.005, 10, 0, 10), P(0, 10, 0, 0)), 0.005, [[10.0025, 0]]);
short('a corner rounded with a radius of 0.006 mm', closed([{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 40, y: 20 }, { x: 0.006, y: 20, b: q }, { x: 0, y: 19.994 }]), 0.006 * Math.PI / 2, [[0.006 - 0.006 * Math.SQRT1_2, 19.994 + 0.006 * Math.SQRT1_2]]);
{
  const f = shorts(ring(0.2, 72));
  ok(f.length === 1 && f[0].places.length === 20 && Math.abs(f[0].value - 0.2 * Math.sin(Math.PI / 72)) < 1e-9, 'a circle 0.2 mm across drawn as 72 lines: one finding, 20 places', JSON.stringify(f.map((x) => [x.value, x.places.length])));
}
none('a circle 1 mm across drawn as 72 lines', ring(1, 72));
none('rectangle', closed(P(0, 0, 40, 0, 40, 20, 0, 20)));
none('rounded rectangle', closed([{ x: 4, y: 0 }, { x: 36, y: 0, b: q }, { x: 40, y: 4 }, { x: 40, y: 16, b: q }, { x: 36, y: 20 }, { x: 4, y: 20, b: q }, { x: 0, y: 16 }, { x: 0, y: 4, b: q }]));
none('circle of two arcs', closed([{ x: 0, y: 0, b: 1 }, { x: 10, y: 0, b: 1 }]));
none('finely divided ellipse (lines of 0.1 mm and more)', closed(Array.from({ length: 2000 }, (_, i) => ({ x: 50 * Math.cos(Math.PI * i / 1000), y: 30 * Math.sin(Math.PI * i / 1000) }))));
none('a side of 0.0101 mm', closed(P(0, 0, 40, 0, 40, 20, 0.0101, 20, 0, 20)));
none('a corner cut off by 0.011 mm', closed(P(0, 0, 40, 0, 40, 20, 0.008, 20, 0, 19.992)));
none('a corner that is only repeated', closed(P(0, 0, 40, 0, 40, 0, 40, 20, 0, 20)));
{
  const f = found(pieces(P(0, 0, 0.005, 0)));           // as before: a short line on its own is an open outline
  ok(f.length === 1 && f[0].code === 'open-outline', 'a 0.005 mm line on its own is an open outline', JSON.stringify(f.map((x) => x.code)));
}
ok(cutCheck(closed(P(0, 0, 40, 0, 40, 20, 0.004, 20, 0, 20)), { name: 'r' }, { layers: [{ name: 'CUT', mode: 'score' }] }).findings.length === 0, 'a scored outline is not checked for short lines');

ok(cutCheck(closed(P(0, 0, 50, 50, 50, 0, 0, 50)), { name: 'r' }, { layers: [{ name: 'CUT', mode: 'score' }] }).findings.length === 0, 'a scored outline is not checked');
{
  // the search has a limit, and a check that did not get to the end says so instead of finding nothing in silence
  const spokes = (n) => closed(Array.from({ length: 2 * n }, (_, i) => (i % 2 ? { x: 80 * Math.cos(Math.PI * i / n), y: 80 * Math.sin(Math.PI * i / n) } : { x: 0, y: 0 })));
  ok(cutCheck(spokes(600), { name: 'r' }).stats.unfinished === 1, 'an outline that comes back to one point 600 times is said to be unfinished');
  ok(cutCheck(spokes(60), { name: 'r' }).stats.unfinished === 0 && !crossings(spokes(60)).length, 'one that comes back 60 times is looked over to the end');
  ok(cutCheck(closed(P(0, 0, 50, 50, 50, 0, 0, 50)), { name: 'r' }).stats.unfinished === 0, 'a figure of eight is looked over to the end');
  ok(typeof en['laser.ck-unfinished'] === 'string' && en['laser.ck-unfinished'].includes('{n}'), 'the words for it');
}
ok(CODES.every((c) => typeof en['laser.ck-kind-' + c] === 'string'), 'every kind of finding has its words', CODES.filter((c) => !en['laser.ck-kind-' + c]).join(', '));

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
