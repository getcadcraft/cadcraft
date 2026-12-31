#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-laser-check.mjs: the Cut check (laser-check.js) lists a cut outline that crosses itself. node bin/test-cadcraft-laser-check.mjs
 * Such an outline used to pass with nothing found; a figure of eight with equal halves has no area and was not even counted.
 * What only touches itself, and what join() happens to chain through a shared corner, must stay unlisted.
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

ok(cutCheck(closed(P(0, 0, 50, 50, 50, 0, 0, 50)), { name: 'r' }, { layers: [{ name: 'CUT', mode: 'score' }] }).findings.length === 0, 'a scored outline is not checked');
ok(CODES.every((c) => typeof en['laser.ck-kind-' + c] === 'string'), 'every kind of finding has its words', CODES.filter((c) => !en['laser.ck-kind-' + c]).join(', '));

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
