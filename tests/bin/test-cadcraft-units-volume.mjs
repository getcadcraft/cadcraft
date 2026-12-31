#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// Other drawing units with solids in the drawing (Properties; model3d.js setUnits): the true volume of a revolved solid, of
// one whose circle was cut into and of one with a hole through it goes with the new size.
// Node only; run: node bin/test-cadcraft-units-volume.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const D = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const load = (f) => import(new URL(f, D));
const { init } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(new URL('lang/en.json', D), 'utf8')) });
const { Doc } = await load('doc.js');
const M3 = await load('model3d.js');
const S3 = await load('shapes3d.js');
const { readDxf, writeDxf } = await load('dxf.js');
const B = await load('boolean3d.js');
const M = await B.manifold(() => import(new URL('../public_html/assets/vendor/manifold-3d/current/manifold.js', import.meta.url)));

let n = 0;
const test = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', name, '-', e.message); process.exitCode = 1; } };

const MM = 0.001;
const drawing = () => { const doc = new Doc(); doc.meta.units = 'millimeters'; return { doc, m: doc.model3d }; };
/** The volumes as the commands read them, in cubic drawing units; every solid closed. */
const read = (doc) => { const k = doc.model3d.k; return M3.solidsOf(doc.model3d).map((s) => { assert.ok(s.closed, 'not a closed solid'); return { v: s.volume / k ** 3, curve: s.curve }; }); };
function holds(doc, want, what, tol = 1e-9) {
  const [s, ...more] = read(doc);
  assert.equal(more.length, 0, what);
  assert.ok(s.curve, `${what}: the volume is not from the true curves any more (${s.v})`);
  assert.ok(Math.abs(s.v - want) <= want * tol, `${what}: ${s.v}, want ${want}`);
}

/** A ring: the square 10 × 10 whose middle is 25 from the axis. */
const RING = 2 * Math.PI * 25 * 100;
function ring({ doc, m }) {
  const sq = [[20, 0], [30, 0], [30, 10], [20, 10]].map(([x, y]) => [x * MM, y * MM]);
  doc.change('REVOLVE', () => m.change('Revolve', (mm) => S3.makeRevolved(mm, sq, [0, 0], [0, 1], undefined, undefined, { area: 100 * MM * MM, x: 25 * MM, y: 5 * MM })));
}
/** A box 50 × 50 × 30 with a quarter of a cylinder of radius 10 taken off one corner: that circle is no longer whole. */
const BITE = 75000 - Math.PI * 100 / 4 * 30;
function bite({ doc, m }) {
  let iid;
  doc.change('SUBTRACT', () => {
    const a = M3.makeBox(m, [0, 0], [50 * MM, 50 * MM], 0, 30 * MM), b = M3.makeCylinder(m, [0, 0], 10 * MM, 0, 30 * MM);
    iid = B.booleanSolids(M, m, 'subtract', [a], [b]).iid;
  });
  return iid;
}

/** The same box with a hole of radius 6 through it, away from any round position: that circle stays whole. */
const HOLE = 75000 - Math.PI * 36 * 30;
function hole({ doc, m }) {
  let iid;
  doc.change('SUBTRACT', () => {
    const a = M3.makeBox(m, [0, 0], [50 * MM, 50 * MM], 0, 30 * MM), b = M3.makeCylinder(m, [25.3 * MM, 24.7 * MM], 6 * MM, 0, 30 * MM);
    iid = B.booleanSolids(M, m, 'subtract', [a], [b]).iid;
  });
  return iid;
}

for (const [name, make, want] of [['a revolved ring', ring, RING], ['a box with a bite out of a corner', bite, BITE], ['a box with a hole', hole, HOLE]]) {
  const tol = make === bite ? 1e-6 : 1e-9;   // a boolean works its true volume out from finer drawn circles
  test(`${name}: every unit, one after the other`, () => {
    const d = drawing();
    make(d);
    holds(d.doc, want, 'in millimeters', tol);
    for (const u of ['meters', 'inches', 'feet', 'centimeters', 'millimeters']) {
      assert.ok(M3.setUnits(d.doc, u).scaled);
      holds(d.doc, want, `in ${u}`, tol);
    }
  });
  test(`${name}: undo and redo`, () => {
    const d = drawing();
    make(d);
    M3.setUnits(d.doc, 'inches');
    d.doc.undo();
    assert.equal(d.doc.meta.units, 'millimeters');
    holds(d.doc, want, 'after undo', tol);
    d.doc.redo();
    assert.equal(d.doc.meta.units, 'inches');
    holds(d.doc, want, 'after redo', tol);
  });
}

for (const [name, make, want] of [['a bite', bite, BITE], ['a hole', hole, HOLE]]) {
  test(`${name}: a further cut after the change works from the true curves`, () => {
    const d = drawing();
    const iid = make(d);
    M3.setUnits(d.doc, 'inches');
    const IN = 0.0254;   // meters to an inch: the box is 50 inches wide now
    const b = M3.makeCylinder(d.m, [50 * IN, 50 * IN], 10 * IN, 0, 30 * IN);
    B.booleanSolids(M, d.m, 'subtract', [iid], [b]);
    holds(d.doc, want - Math.PI * 100 / 4 * 30, 'one bite more', 1e-6);
  });
  test(`${name}: saved and opened after the change`, () => {
    const d = drawing();
    make(d);
    M3.setUnits(d.doc, 'inches');
    const doc = new Doc();
    doc.load(readDxf(writeDxf(d.doc).text));
    assert.equal(doc.meta.units, 'inches');
    holds(doc, want, 'opened again', 1e-6);
  });
  test(`${name}: two solids that share one shape, one of them twice the size`, () => {
    const d = drawing(), inst = d.m.root.insts.get(make(d));
    d.m.change('Copy', (mm) => mm.place(mm.root, inst.def, [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 1, 0, 0, 1]));
    M3.setUnits(d.doc, 'inches');
    const got = read(d.doc);
    assert.ok(got.length === 2 && got.every((s) => s.curve));
    [want, 8 * want].forEach((v, i) => assert.ok(Math.abs(got[i].v - v) <= v * 1e-6, `${got[i].v}, want ${v}`));
  });
}

test('a plain cylinder needs nothing kept with it', () => {
  const d = drawing();
  d.m.change('Cylinder', (mm) => M3.makeCylinder(mm, [0, 0], 10 * MM, 0, 30 * MM));
  M3.setUnits(d.doc, 'meters');
  holds(d.doc, Math.PI * 100 * 30, 'the cylinder');
  assert.ok([...d.m.defs.values()].every((x) => !x.exactCut));
});

test('a volume that no longer fits its shape does not come back', () => {
  const d = drawing();
  ring(d);
  const def = [...d.m.defs.values()].find((x) => x.exactCut), corner = [...def.verts.values()][0];
  corner[0] += 5 * MM;
  M3.setUnits(d.doc, 'inches');
  assert.equal(M3.solidsOf(d.m)[0].curve, false);
});

test('a damaged record from a file does not stop the change', () => {
  for (const tree of [{ op: 'union' }, { tris: 7 }, {}]) {
    const d = drawing();
    bite(d);
    [...d.m.defs.values()].find((x) => x.exactCut).exactCut.tree = tree;
    assert.ok(M3.setUnits(d.doc, 'inches').scaled);
    holds(d.doc, BITE, 'the volume itself is sound', 1e-6);
    assert.equal([...d.m.defs.values()].find((x) => x.exactCut).exactCut.tree, undefined);
  }
});

test('a change that is refused leaves the volume as it was', () => {
  const d = drawing(), sq = [[20, 0], [30, 0], [30, 10], [20, 10]].map(([x, y]) => [x * 1e5, y * 1e5]);   // 6,000 km across
  d.m.change('Revolve', (mm) => S3.makeRevolved(mm, sq, [0, 0], [0, 1], undefined, undefined, { area: 1e12, x: 25e5, y: 5e5 }));
  const was = JSON.stringify(d.m.toJSON()), v = read(d.doc);
  assert.ok(v[0].curve);
  assert.throws(() => M3.setUnits(d.doc, 'meters'), /./);
  assert.equal(d.doc.meta.units, 'millimeters');
  assert.equal(JSON.stringify(d.m.toJSON()), was);
  assert.deepEqual(read(d.doc), v);
});

console.log(`${n} passed${process.exitCode ? ', some failed' : ''}`);
