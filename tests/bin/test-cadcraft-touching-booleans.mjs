#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// boolean3d.js on solids that only touch, or whose faces fall together: a result is a closed solid with its true volume, or
// the command says why not and keeps what was there. Node only; run: node bin/test-cadcraft-touching-booleans.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const D = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const load = (f) => import(new URL(f, D));
const { init, t } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(new URL('lang/en.json', D), 'utf8')) });
const M3 = await load('model3d.js');
const V = await load('m3d/vec.js');
const B = await load('boolean3d.js');
const M = await B.manifold(() => import(new URL('../public_html/assets/vendor/manifold-3d/current/manifold.js', import.meta.url)));

let n = 0;
const test = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', name, '-', e.message); process.exitCode = 1; } };

// drawn in millimeters (the model is in meters), volumes read back in cubic millimeters
const MM = 0.001;
const box = (m, x0, y0, x1, y1, h = 30, z = 0) => M3.makeBox(m, [x0 * MM, y0 * MM], [x1 * MM, y1 * MM], z * MM, h * MM);
const cyl = (m, x, y, r = 5, h = 30) => M3.makeCylinder(m, [x * MM, y * MM], r * MM, 0, h * MM);
const grid = (m, cols, rows) => Array.from({ length: cols * rows }, (_, i) => { const x = (i % cols) * 8, y = Math.floor(i / cols) * 8; return box(m, x, y, x + 10, y + 10, 10); });
const HOLE = Math.PI * 25 * 30;

/** The solid `iid` as the commands read it: closed, with this volume. */
function solid(m, iid, want, tol = 1e-6) {
  const s = M3.solidsOf(m).find((x) => x.iid === iid);
  assert.ok(s.closed, 'not a closed solid');
  const got = s.volume / MM ** 3;
  assert.ok(Math.abs(got - want) <= want * tol, `volume ${got}, want ${want}`);
}
/** make(model) → [op, a, b]: the boolean gives one closed solid of `want` mm³ → {m, iid}. */
function run(make, want, tol) {
  const m = new M3.Model3D(), [op, a, b = []] = make(m);
  const r = B.booleanSolids(M, m, op, a, b);
  assert.equal(m.root.insts.size, 1);
  assert.ok(r.closed && Math.abs(r.volume / MM ** 3 - want) <= want * (tol || 1e-6), `the command reads ${r.volume / MM ** 3}, want ${want}`);
  solid(m, r.iid, want, tol);
  return { m, iid: r.iid };
}
/** A boolean that is refused: the message, and the model as it was. */
function refused(m, message, op, a, b = [], engine = M) {
  const was = JSON.stringify(m.toJSON());
  assert.throws(() => B.booleanSolids(engine, m, op, a, b), { message });
  assert.equal(JSON.stringify(m.toJSON()), was, 'the model changed');
}

const edge = (m) => ['union', [box(m, 0, 0, 50, 50), box(m, 50, 50, 100, 100)]];
const wall = (m) => ['subtract', [box(m, 0, 0, 50, 50)], [cyl(m, 5, 25)]];

test('UNION of boxes touching along an edge', () => run(edge, 150000));
test('SUBTRACT of a hole touching a side wall', () => run(wall, 75000 - HOLE));
test('UNION of cylinders touching along a line', () => run((m) => ['union', [cyl(m, 0, 0), cyl(m, 10, 0)]], 2 * HOLE));
test('SUBTRACT of a hole touching two walls', () => run((m) => ['subtract', [box(m, 0, 0, 50, 50)], [cyl(m, 5, 5)]], 75000 - HOLE));
test('SUBTRACT of two holes touching each other', () => run((m) => ['subtract', [box(m, 0, 0, 50, 50)], [cyl(m, 20, 25), cyl(m, 30, 25)]], 75000 - 2 * HOLE));
for (const [cols, rows, want] of [[10, 2, 14760], [6, 6, 25000], [10, 5, 34440]]) {
  test(`UNION of ${cols * rows} overlapping boxes`, () => run((m) => ['union', grid(m, cols, rows)], want));
}
test('a result that touches itself takes further booleans', () => {
  const a = run(edge, 150000);
  const cut = B.booleanSolids(M, a.m, 'subtract', [a.iid], [box(a.m, 40, 40, 60, 60)]);
  solid(a.m, cut.iid, 144000);
  const b = run(edge, 150000);
  const bridged = B.booleanSolids(M, b.m, 'union', [b.iid, box(b.m, 45, 45, 55, 55)]);
  solid(b.m, bridged.iid, 151500);
  const c = run(wall, 75000 - HOLE);
  const second = B.booleanSolids(M, c.m, 'subtract', [c.iid], [cyl(c.m, 25, 25)]);
  solid(c.m, second.iid, 75000 - 2 * HOLE);
});
test('the same along a slanted edge', () => run((m) => {
  const c = Math.cos(0.5), s = Math.sin(0.5), ids = [box(m, 0, 0, 50, 50), box(m, 50, 50, 100, 100)];
  for (const iid of ids) { const inst = m.root.insts.get(iid); inst.m = V.mmul([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], inst.m); }
  return ['union', ids];
}, 150000, 1e-4));
test('it keeps its volume when saved and opened', () => {
  for (const [make, want] of [[edge, 150000], [wall, 75000 - HOLE]]) {
    const { m } = run(make, want), back = new M3.Model3D();
    back.load(JSON.parse(JSON.stringify(m.toJSON())));
    solid(back, M3.solidsOf(back)[0].iid, want);
  }
});
test('INTERSECT of boxes sharing only a face: nothing in common, both kept', () => {
  const m = new M3.Model3D();
  refused(m, t('cmd.bool.empty.intersect'), 'intersect', [box(m, 0, 0, 50, 50), box(m, 50, 0, 100, 50)]);
  assert.equal(m.root.insts.size, 2);
});
test('a thin but real overlap is still a solid', () => run((m) => ['intersect', [box(m, 0, 0, 50, 50), box(m, 49.998, 0, 100, 50)]], 3, 1e-3));
test('a result that does not close is refused, the solids kept', () => {
  // an engine whose answer is a tetrahedron with one side missing
  const open = { numProp: 3, vertProperties: new Float32Array([0, 0, 0, 0.01, 0, 0, 0, 0.01, 0, 0, 0, 0.01]), triVerts: new Uint32Array([0, 2, 1, 0, 1, 3, 0, 3, 2]) };
  const answer = { isEmpty: () => false, volume: () => 1, surfaceArea: () => 1, delete() {}, getMesh: () => open };
  const Manifold = function (mesh) { return new M.Manifold(mesh); };
  Manifold.union = () => answer;
  const m = new M3.Model3D();
  refused(m, t('cmd.bool.invalid'), 'union', [box(m, 0, 0, 10, 10), box(m, 20, 0, 30, 10)], [], { Mesh: M.Mesh, Manifold });
});
test('an open solid is refused in plain words, the solids kept', () => {
  const m = new M3.Model3D(), ids = [box(m, 0, 0, 10, 10), box(m, 5, 5, 15, 15)];
  const def = m.def(m.root.insts.get(ids[0]).def);
  def.faces.delete([...def.faces.keys()][0]);
  refused(m, t('cmd.bool.open', { name: def.name }), 'union', ids);
});
test('a solid the engine reads wrongly is refused, the solids kept', () => {
  const Manifold = function () { return { status: () => 'NoError', isEmpty: () => false, volume: () => 1, surfaceArea: () => 1, delete() {} }; };
  const m = new M3.Model3D(), ids = [box(m, 0, 0, 10, 10), box(m, 20, 0, 30, 10)];
  const name = m.def(m.root.insts.get(ids[0]).def).name;
  refused(m, t('cmd.bool.misread', { name }), 'union', ids, [], { Mesh: M.Mesh, Manifold });
});

console.log(`${n} passed${process.exitCode ? ', some FAILED' : ''}`);
