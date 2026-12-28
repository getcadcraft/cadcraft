#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// node tools/arcs/test.mjs — the eleven arc methods against hand-worked arcs (lib/arcs/arcs.js)
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const A = await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../lib/arcs/arcs.js')).href);
let pass = 0, fail = 0;
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
const ok = (c, n, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + n + (x ? ' ' + JSON.stringify(x) : '')); } };
const P = (x, y) => ({ x, y }), PI = Math.PI;
const chk = (n, r, cx, cy, rad, a0, a1) => ok(r.arc && near(r.arc.cx, cx) && near(r.arc.cy, cy) && near(r.arc.r, rad) && near(r.arc.a0, a0) && near(r.arc.a1, a1), n, r);

chk('3P upper half', A.solve('3P', [P(5, 0), P(0, 5), P(-5, 0)]), 0, 0, 5, 0, PI);
chk('3P clockwise input, same arc', A.solve('3P', [P(-5, 0), P(0, 5), P(5, 0)]), 0, 0, 5, 0, PI);
ok(A.solve('3P', [P(0, 0), P(1, 1), P(2, 2)]).error === 'line', '3P in a line');
chk('SCE', A.solve('SCE', [P(5, 0), P(0, 0), P(0, 9)]), 0, 0, 5, 0, PI / 2);
chk('CSE = SCE', A.solve('CSE', [P(0, 0), P(5, 0), P(0, 9)]), 0, 0, 5, 0, PI / 2);
chk('SCA +90', A.solve('SCA', [P(5, 0), P(0, 0), PI / 2]), 0, 0, 5, 0, PI / 2);
chk('SCA -90 is the clockwise arc', A.solve('SCA', [P(5, 0), P(0, 0), -PI / 2]), 0, 0, 5, 3 * PI / 2, 0);
chk('CSA', A.solve('CSA', [P(0, 0), P(5, 0), PI]), 0, 0, 5, 0, PI);
chk('SCL chord 5√2 = 90°', A.solve('SCL', [P(5, 0), P(0, 0), 5 * Math.SQRT2]), 0, 0, 5, 0, PI / 2);
chk('SCL negative = clockwise', A.solve('SCL', [P(5, 0), P(0, 0), -5 * Math.SQRT2]), 0, 0, 5, 3 * PI / 2, 0);
chk('CSL = SCL', A.solve('CSL', [P(0, 0), P(5, 0), 10]), 0, 0, 5, 0, PI);
ok(A.solve('SCL', [P(5, 0), P(0, 0), 11]).error === 'chord', 'SCL chord longer than the diameter');
chk('SEA 90° from (1,0) to (0,1)', A.solve('SEA', [P(1, 0), P(0, 1), PI / 2]), 0, 0, 1, 0, PI / 2);
chk('SEA -90° bulges the other way', A.solve('SEA', [P(1, 0), P(0, 1), -PI / 2]), 1, 1, 1, PI, 3 * PI / 2);
chk('SEA 180° half circle', A.solve('SEA', [P(-1, 0), P(1, 0), PI]), 0, 0, 1, PI, 0);
chk('SED east tangent', A.solve('SED', [P(0, 0), P(1, 1), 0]), 0, 1, 1, 3 * PI / 2, 0);
chk('SED north tangent', A.solve('SED', [P(0, 0), P(-1, 1), PI / 2]), -1, 0, 1, 0, PI / 2);
ok(A.solve('SED', [P(0, 0), P(5, 0), 0]).error === 'direction', 'SED end on the tangent');
chk('SER +1 minor', A.solve('SER', [P(1, 0), P(0, 1), 1]), 0, 0, 1, 0, PI / 2);
chk('SER -1 major', A.solve('SER', [P(1, 0), P(0, 1), -1]), 1, 1, 1, 3 * PI / 2, PI);
ok(A.solve('SER', [P(0, 0), P(5, 0), 2]).error === 'radius', 'SER radius too short');
// Continue off a line heading east from the origin, to (1,1): the same arc as SED
chk('CON', A.solve('CON', [P(1, 1)], { from: { x: 0, y: 0, dir: 0 } }), 0, 1, 1, 3 * PI / 2, 0);
const e = A.endTangent({ cx: 0, cy: 0, r: 1, a0: 0, a1: PI / 2 });
ok(near(e.x, 0) && near(e.y, 1) && near(e.dir, PI), 'end tangent of a quarter arc points west');
const t = A.threePoints(A.solve('SCA', [P(5, 0), P(0, 0), PI]).arc);
ok(near(t[1].x, 0) && near(t[1].y, 5) && near(t[2].x, -5), 'threePoints');
const d = A.drag('SCA', [P(5, 0), P(0, 0)], P(0, 3));
ok(d && near(A.sweep(d.arc), PI / 2), 'drag SCA by the pointer');
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
