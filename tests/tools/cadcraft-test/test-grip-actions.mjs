// SPDX-License-Identifier: Apache-2.0
// grip-actions.js (MW.1217): the steps, which grips take them, and what Move, Rotate, Scale and Mirror do from the grip.
//   node tools/cadcraft-test/test-grip-actions.mjs
import assert from 'node:assert/strict';
import { ACTIONS, next, steps, apply, matrix } from '../../public_html/assets/apps/cadcraft/dev/grip-actions.js';

let n = 0;
const ok = (v, msg) => { assert.ok(v, msg); n++; };
const near = (a, b, msg) => { assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} != ${b}`); n++; };
const line = { id: 1, type: 'line', x1: 0, y1: 0, x2: 100, y2: 0 };
const circle = { id: 2, type: 'circle', cx: 50, cy: 50, r: 10 };
const base = { x: 100, y: 0 };

assert.deepEqual([...ACTIONS], ['stretch', 'move', 'rotate', 'scale', 'mirror']); n++;
let a;
for (const want of ['move', 'rotate', 'scale', 'mirror', 'stretch', 'move']) { a = next(a); assert.equal(a, want); n++; }

ok(steps(line, 'p2'), 'a line grip steps');
ok(!steps(line, 'p2', 'flip'), 'a shaped grip does not');
ok(!steps({ type: 'hatch' }, 'o'), 'hatch grips do not');
ok(!steps(line, 'wall:a'), 'wall grips do not');
ok(!steps(line, 'bp:0'), 'parametric block grips do not');
ok(!steps({ type: 'dim' }, 'tp'), 'a dimension text grip does not');
ok(steps({ type: 'dim' }, 'p1'), 'a dimension definition grip does');

const before = JSON.stringify([line, circle]);
let r = apply('move', [line, circle], base, { x: 100, y: 50 });
near(r.entities[0].x1, 0, 'move x1'); near(r.entities[0].y1, 50, 'move y1'); near(r.entities[1].cy, 100, 'move cy');
r = apply('move', [line], base, { x: 100, y: 7 }, 20);
near(r.entities[0].y2, 20, 'typed distance along the pointer'); near(r.entities[0].x2, 100, 'typed distance x');
assert.equal(matrix('move', base, base, 5).error, 'direction'); n++;

r = apply('rotate', [line, circle], base, null, Math.PI / 2);
near(r.entities[0].x1, 100, 'rotate x1'); near(r.entities[0].y1, -100, 'rotate y1'); near(r.entities[0].x2, 100, 'the grip stays');
near(r.entities[1].cx, 50, 'rotate cx'); near(r.entities[1].cy, -50, 'rotate cy');
r = apply('rotate', [line], base, { x: 100, y: 30 });
near(r.entities[0].y1, -100, 'a click gives the angle from the grip');

r = apply('scale', [line, circle], base, null, 2);
near(r.entities[0].x1, -100, 'scale x1'); near(r.entities[1].r, 20, 'scale r'); near(r.entities[1].cy, 100, 'scale cy');
r = apply('scale', [circle], base, { x: 103, y: 4 });
near(r.entities[0].r, 50, 'a click: the factor is the distance from the grip, as SCALE has it');
assert.equal(matrix('scale', base, base).error, 'factor'); n++;
assert.equal(matrix('scale', base, base, 0).error, 'factor'); n++;
assert.equal(matrix('scale', base, base, -2).error, 'factor'); n++;

r = apply('mirror', [line, circle], base, { x: 100, y: 50 });
near(r.entities[0].x1, 200, 'mirror x1'); near(r.entities[0].x2, 100, 'mirror x2'); near(r.entities[1].cx, 150, 'mirror cx'); near(r.entities[1].cy, 50, 'mirror cy');
assert.equal(matrix('mirror', base, base).error, 'mirror'); n++;

assert.equal(JSON.stringify([line, circle]), before, 'the given objects are not touched'); n++;
console.log(`test-grip-actions: ${n} checks passed`);
