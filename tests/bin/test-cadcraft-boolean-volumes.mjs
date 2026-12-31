#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// The volume a boolean reports when a circle is cut into: the true one, also on a solid that itself came from a boolean, and
// without the rounding of the engine's 32-bit corners. Node only; run: node bin/test-cadcraft-boolean-volumes.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const D = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const load = (f) => import(new URL(f, D));
const { init } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(new URL('lang/en.json', D), 'utf8')) });
const M3 = await load('model3d.js');
const K = await load('m3d/model.js');
const V = await load('m3d/vec.js');
const B = await load('boolean3d.js');
const M = await B.manifold(() => import(new URL('../public_html/assets/vendor/manifold-3d/current/manifold.js', import.meta.url)));

let n = 0;
const test = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', name, '-', e.message); process.exitCode = 1; } };

// drawn in millimeters (the model is in meters), volumes read back in cubic millimeters
const MM = 0.001, PI = Math.PI;
const box = (m, x0, y0, x1, y1, h = 30, z = 0) => M3.makeBox(m, [x0 * MM, y0 * MM], [x1 * MM, y1 * MM], z * MM, h * MM);
const cyl = (m, x, y, r = 5, h = 40, z = 0) => M3.makeCylinder(m, [x * MM, y * MM], r * MM, z * MM, h * MM);
const run = (m, op, a, b = []) => B.booleanSolids(M, m, op, a, b).iid;
const two = (m) => run(m, 'union', [box(m, 0, 0, 50, 50), box(m, 25, 0, 75, 50)]);        // 75 x 50 x 30 = 112500
const touching = (m) => run(m, 'union', [box(m, 0, 0, 50, 50), box(m, 50, 0, 100, 50)]);  // 100 x 50 x 30 = 150000

/** The solid as the commands and the model list it: closed, `want` mm³ to 9 digits (`tol`), from the true curves or not. */
function solid(m, iid, want, curve = true, tol = 1e-9) {
  const s = M3.solidsOf(m).find((x) => x.iid === iid), got = s.volume / MM ** 3;
  assert.ok(s.closed, 'not a closed solid');
  assert.ok(Math.abs(got - want) <= want * tol, `volume ${got}, want ${want}`);
  assert.equal(s.curve, curve, curve ? 'not said to be from the true curves' : 'said to be from the true curves');
}
/** make(model) → a solid's id, in a model of its own. */
const check = (make, ...want) => { const m = new M3.Model3D(); solid(m, make(m), ...want); return m; };

// ---- a cut into a circle, on a solid that came from a boolean
test('a quarter hole at the corner of two joined boxes', () => { check((m) => run(m, 'subtract', [two(m)], [cyl(m, 0, 0)]), 112500 - PI * 25 * 30 / 4); });
test('of two boxes that only touched', () => { check((m) => run(m, 'subtract', [touching(m)], [cyl(m, 0, 0)]), 150000 - PI * 25 * 30 / 4); });
test('a half hole where they touched', () => { check((m) => run(m, 'subtract', [touching(m)], [cyl(m, 50, 0)]), 150000 - PI * 25 * 30 / 2); });
test('a half hole in a box with a notch', () => {
  check((m) => run(m, 'subtract', [run(m, 'subtract', [box(m, 0, 0, 50, 50)], [box(m, 40, 40, 60, 60)])], [cyl(m, 0, 25)]), 75000 - 3000 - PI * 25 * 30 / 2);
});
test('a half hole in what two boxes have in common', () => {
  check((m) => run(m, 'subtract', [run(m, 'intersect', [box(m, 0, 0, 50, 50), box(m, 25, 0, 75, 50)])], [cyl(m, 25, 25)]), 37500 - PI * 25 * 30 / 2);
});
test('a half boss on two joined boxes, and the quarter of a cylinder inside them', () => {
  check((m) => run(m, 'union', [two(m), cyl(m, 0, 25, 5, 30)]), 112500 + PI * 25 * 30 / 2);
  check((m) => run(m, 'intersect', [two(m), cyl(m, 0, 0)]), PI * 25 * 30 / 4);
});
test('one cut after another, and after saving and opening', () => {
  const m = check((x) => run(x, 'subtract', [run(x, 'subtract', [two(x)], [cyl(x, 0, 0)])], [cyl(x, 75, 25)]), 112500 - PI * 25 * 30 * 3 / 4);
  const back = new M3.Model3D();
  back.load(JSON.parse(JSON.stringify(m.toJSON())));
  const iid = M3.solidsOf(back)[0].iid;
  solid(back, iid, 112500 - PI * 25 * 30 * 3 / 4);
  solid(back, run(back, 'subtract', [iid], [cyl(back, 40, 50)]), 112500 - PI * 25 * 30 * 5 / 4);
});
test('turned about a slanted axis', () => {   // the corners are kept to 1 µm, so to 5 digits (the flat sides are off by 4 in the 4th)
  const m = new M3.Model3D(), c = Math.cos(0.5), s = Math.sin(0.5), ids = [box(m, 0, 0, 50, 50), box(m, 25, 0, 75, 50), cyl(m, 0, 0, 25)];
  const turn = V.mmul([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
  for (const iid of ids) { const inst = m.root.insts.get(iid); inst.m = V.mmul(turn, inst.m); }
  solid(m, run(m, 'subtract', [run(m, 'union', ids.slice(0, 2))], [ids[2]]), 112500 - PI * 625 * 30 / 4, true, 1e-5);
});

// ---- a curve nothing is known about still gives the volume of its flat sides, and is not called true
/** A closed solid of triangles from another program: a prism over a ring of [x, y]. */
function foreign(m, ring, h = 30) {
  const at = (p, z) => [p[0] * MM, p[1] * MM, z * MM], polys = [];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    polys.push([at(p, 0), at(q, 0), at(q, h)], [at(p, 0), at(q, h), at(p, h)]);
    if (i && i + 1 < ring.length) polys.push([at(ring[0], 0), at(q, 0), at(p, 0)], [at(ring[0], h), at(p, h), at(q, h)]);
  });
  return m.place(m.root, K.meshDef(m, polys, 'Faces').id, V.ident());
}
const round = (r, k) => Array.from({ length: k }, (_, i) => [r * Math.cos(2 * PI * i / k), r * Math.sin(2 * PI * i / k)]);
const flatArea = (r, k) => k / 2 * r * r * Math.sin(2 * PI / k);
test('another program\'s round solid: its flat sides', () => {
  const m = new M3.Model3D(), pipe = foreign(m, round(10, 48));
  solid(m, pipe, flatArea(10, 48) * 30, false);
  // a hole of 48 sides on the edge of a box beside it: both measured as they are drawn
  const joined = run(m, 'union', [pipe, box(m, 20, 0, 70, 50)]);
  solid(m, run(m, 'subtract', [joined], [cyl(m, 45, 0)]), 75000 + flatArea(10, 48) * 30 - flatArea(5, 48) * 15, false, 1e-6);
});
test('another program\'s box of triangles: a cut into a circle is the true one', () => {
  check((m) => run(m, 'subtract', [foreign(m, [[0, 0], [50, 0], [50, 50], [0, 50]])], [cyl(m, 0, 0)]), 75000 - PI * 25 * 30 / 4);
});
test('a cut that left one flat side of a big circle, its solids no longer kept', () => {
  const at = 41.25 * PI / 180, far = 100 * Math.cos(PI / 48) - 2;   // one of the 48 sides cuts 2 mm off the corner at 0,0
  for (const kept of [true, false]) {
    const m = new M3.Model3D(), iid = run(m, 'subtract', [box(m, 0, 0, 50, 50)], [cyl(m, -far * Math.cos(at), -far * Math.sin(at), 100)]);
    if (!kept) delete m.def(m.root.insts.get(iid).def).exactCut.tree;   // as with more triangles than are kept
    assert.equal(B.booleanSolids(M, m, 'subtract', [iid], [cyl(m, 50, 50)]).curve, kept);
  }
});

// ---- the engine's 32-bit corners stay out of the figure
test('a cylinder that touches a wall from outside takes nothing away', () => {
  const m = check((x) => run(x, 'subtract', [box(x, 0, 0, 50, 50)], [cyl(x, -5, 25)]), 75000, false, 1e-12);
  solid(m, run(m, 'subtract', [M3.solidsOf(m)[0].iid], [cyl(m, 0, 0)]), 75000 - PI * 25 * 30 / 4);   // and the box is still a box
});
test('nor does one beside it, or one it lies inside', () => {
  check((m) => run(m, 'subtract', [box(m, 0, 0, 50, 50)], [cyl(m, -50, 25)]), 75000, false, 1e-12);
  check((m) => run(m, 'intersect', [box(m, 0, 0, 50, 50), cyl(m, 25, 25, 100)]), 75000, false, 1e-12);
});
test('nor from a box whose size is not a whole number of µm', () => {   // 1 1/16 in: its corners are rounded, the figure is not
  const w = 1.0625 * 25.4;
  check((m) => run(m, 'subtract', [box(m, 0, 0, w, w, 25.4)], [cyl(m, -5, w / 2)]), w * w * 25.4, true, 1e-10);
});
test('a quarter hole in a plain box, to 10 digits', () => { check((m) => run(m, 'subtract', [box(m, 0, 0, 50, 50)], [cyl(m, 0, 0)]), 75000 - PI * 25 * 30 / 4, true, 1e-10); });
test('a cut that takes the rest of the curve away leaves a plain solid', () => {
  check((m) => run(m, 'subtract', [run(m, 'subtract', [box(m, 0, 0, 50, 50)], [cyl(m, 0, 0)])], [box(m, -10, -10, 10, 10)]), 72000, false, 1e-12);
});
test('curves that make up for each other are still known', () => {
  const m = new M3.Model3D();   // half a boss on one side, half a hole of the same size on the other
  const iid = run(m, 'subtract', [run(m, 'union', [box(m, 0, 0, 50, 50), cyl(m, 50, 25, 5, 30)])], [cyl(m, 0, 25)]);
  solid(m, iid, 75000);
  solid(m, run(m, 'subtract', [iid], [box(m, 40, 0, 60, 50)]), 60000 - PI * 25 * 30 / 2);
});

console.log(`${n} passed${process.exitCode ? ', some FAILED' : ''}`);
