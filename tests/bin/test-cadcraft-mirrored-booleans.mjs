#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// UNION, SUBTRACT and INTERSECT on mirrored solids (a negative scale): the same volumes as unmirrored ones. A mirror turns a
// surface inside out, so its triangles are taken the other way round. Node only; run: node bin/test-cadcraft-mirrored-booleans.mjs
import assert from 'node:assert/strict';
const D = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const load = (f) => import(new URL(f, D));
const { init } = await load('i18n.js');
const { default: strings } = await import(new URL('lang/en.json', D), { with: { type: 'json' } });
init({ strings });
const M3 = await load('model3d.js');
const V = await load('m3d/vec.js');
const B = await load('boolean3d.js');
const { Doc } = await load('doc.js');
const { readDxf, writeDxf } = await load('dxf.js');
const M = await B.manifold(() => import(new URL('../public_html/assets/vendor/manifold-3d/current/manifold.js', import.meta.url)));

let n = 0, failed = 0;
const test = (name, fn) => { try { fn(); n++; } catch (e) { failed++; console.error('FAIL', name, '-', e.message); process.exitCode = 1; } };

// drawn in millimeters (the model is in meters), volumes read back in cubic millimeters
const MM = 0.001;
const box = (m, x0, y0, x1, y1, h = 10, z = 0) => M3.makeBox(m, [x0 * MM, y0 * MM], [x1 * MM, y1 * MM], z * MM, h * MM);
const cyl = (m, x, y, r, h, z = 0) => M3.makeCylinder(m, [x * MM, y * MM], r * MM, z * MM, h * MM);
const near = (got, want, what, tol = 1e-6) => assert.ok(Math.abs(got - want) <= Math.abs(want) * tol, `${what}: ${got}, want ${want}`);
const listed = (m, iid) => M3.solidsOf(m).find((x) => x.iid === iid).volume / MM ** 3;

/** The matrix that scales by (sx, sy, sz) about the point c (mm): an odd number of -1 mirrors. */
const flip = ([sx, sy, sz], [x, y, z] = [0, 0, 0]) => [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, x * MM * (1 - sx), y * MM * (1 - sy), z * MM * (1 - sz), 1];
const mirror = (inst, s, c) => { inst.m = V.mmul(flip(s, c), inst.m); };
/** The boolean gives a closed solid of `want` mm³, as the command says it and as the model lists it → its id. */
function boolean(m, op, a, b, want, tol) {
  const r = B.booleanSolids(M, m, op, a, b);
  assert.ok(r.closed, 'not a closed solid');
  near(r.volume / MM ** 3, want, op, tol);
  near(listed(m, r.iid), want, op + ', listed', tol);
  return r.iid;
}

test('SUBTRACT of a mirrored cylinder takes it away', () => {
  const m = new M3.Model3D(), plate = box(m, 0, 0, 100, 100, 20), hole = cyl(m, 30, 50, 10, 40, -10);
  mirror(m.root.insts.get(hole), [-1, 1, 1], [50, 0, 0]);   // now at x 70
  boolean(m, 'subtract', [plate], [hole], 200000 - Math.PI * 100 * 20);
});

// two 10 mm cubes that share a 5 mm cube; each is mirrored about its own middle, so it stays where it was
for (const s of [[-1, 1, 1], [1, -1, 1], [1, 1, -1], [-1, -1, -1], [-1, -1, 1]]) {
  for (const which of ['the first', 'the second', 'both']) {
    test(`scale ${s} on ${which} cube`, () => {
      for (const [op, want] of [['union', 1875], ['subtract', 875], ['intersect', 125]]) {
        const m = new M3.Model3D(), a = box(m, 0, 0, 10, 10), b = box(m, 5, 5, 15, 15, 10, 5);
        if (which !== 'the second') mirror(m.root.insts.get(a), s, [5, 5, 5]);
        if (which !== 'the first') mirror(m.root.insts.get(b), s, [10, 10, 10]);
        boolean(m, op, op === 'subtract' ? [a] : [a, b], op === 'subtract' ? [b] : [], want);
      }
    });
  }
}

test('a mirrored group inside a group, the group mirrored, and both', () => {
  for (const [inner, outer] of [[true, false], [false, true], [true, true]]) {
    const m = new M3.Model3D(), plate = box(m, 0, 0, 20, 20), tool = box(m, 5, 5, 15, 15);
    const inst = m.root.insts.get(tool), group = m.newDef('group', 'Group');
    const sub = m.place(group, inst.def, inst.m);
    m.root.insts.delete(tool);
    const whole = m.place(m.root, group.id, V.ident());
    if (inner) mirror(group.insts.get(sub), [-1, 1, 1], [10, 0, 0]);
    if (outer) mirror(m.root.insts.get(whole), [1, -1, 1], [0, 10, 0]);
    boolean(m, 'subtract', [plate], [whole], 3000);
  }
});

test('a cut circle, mirrored, keeps its true volume through a further boolean', () => {
  const m = new M3.Model3D();
  // a cylinder r 10 with a flat at x = 4, then mirrored: the flat is at x = -4 and the round side reaches x = 10
  const cut = B.booleanSolids(M, m, 'subtract', [cyl(m, 0, 0, 10, 10)], [box(m, 4, -20, 20, 20, 30, -10)]).iid;
  const left = (Math.PI * 100 - (100 * Math.acos(0.4) - 4 * Math.sqrt(84))) * 10;
  near(listed(m, cut), left, 'the flat cut', 2e-6);
  mirror(m.root.insts.get(cut), [-1, 1, 1]);
  near(listed(m, cut), left, 'mirrored', 2e-6);
  boolean(m, 'subtract', [cut], [cyl(m, 7, 0, 1, 30, -10)], left - Math.PI * 10, 1e-5);
});

test('a drawing that holds a mirrored placement', () => {
  const doc = new Doc(), m = doc.model3d;
  const [plate, tool] = m.change('Box', (mm) => [box(mm, 0, 0, 20, 20), box(mm, 5, 5, 15, 15)]);
  m.change('Mirror', (mm) => mirror(mm.root.insts.get(tool), [-1, 1, 1], [10, 0, 0]));
  const back = new Doc();
  back.load(readDxf(writeDxf(doc).text));
  const ids = [...back.model3d.root.insts.keys()];
  assert.ok(V.det3(back.model3d.root.insts.get(ids[1]).m) < 0, 'the file keeps the mirror');
  boolean(back.model3d, 'subtract', [ids[0]], [ids[1]], 3000);
});

// another program's DXF: a block of 3D faces (a 10 mm cube, faces outward; `top` = the heights of its top corners)
function dxf(inserts, top = [10, 10, 10, 10]) {
  const [e, f, g, h] = [[0, 0, top[0]], [10, 0, top[1]], [10, 10, top[2]], [0, 10, top[3]]];
  const a = [0, 0, 0], b = [10, 0, 0], c = [10, 10, 0], d = [0, 10, 0];
  const out = [];
  const tag = (code, v) => out.push(code, v);
  tag(0, 'SECTION'); tag(2, 'BLOCKS'); tag(0, 'BLOCK'); tag(8, '0'); tag(2, 'CUBE'); tag(70, 0); tag(10, 0); tag(20, 0); tag(30, 0);
  for (const face of [[a, d, c, b], [e, f, g, h], [a, b, f, e], [b, c, g, f], [c, d, h, g], [d, a, e, h]]) {
    tag(0, '3DFACE'); tag(8, '0');
    face.forEach((p, i) => { tag(10 + i, p[0]); tag(20 + i, p[1]); tag(30 + i, p[2]); });
  }
  tag(0, 'ENDBLK'); tag(0, 'ENDSEC'); tag(0, 'SECTION'); tag(2, 'ENTITIES');
  for (const [x, sx, sy, sz] of inserts) { tag(0, 'INSERT'); tag(8, '0'); tag(2, 'CUBE'); tag(10, x); tag(20, 0); tag(30, 0); tag(41, sx); tag(42, sy); tag(43, sz); }
  tag(0, 'ENDSEC'); tag(0, 'EOF');
  return out.join('\n') + '\n';
}
/** Opened: the model, the group its 3D faces make, and the volume inside them (mm³; below 0 when they face inward). */
function open(text) {
  const doc = new Doc();
  doc.load(readDxf(text));
  const m = doc.model3d, [iid] = [...m.root.insts.keys()];
  const volume = B.solidTriangles(m, iid).reduce((s, [p, q, r]) => s + V.dot(p, V.cross(q, r)) / 6, 0) / MM ** 3;
  return { m, iid, volume };
}

test('a block of 3D faces inserted with a negative scale faces outward', () => {
  for (const s of [[1, 1, 1], [-1, 1, 1], [1, -1, 1], [1, 1, -1], [-1, -1, -1], [-1, -1, 1]]) near(open(dxf([[0, ...s]])).volume, 1000, 'scale ' + s);
});
test('the same with a warped top face', () => {
  const top = [10, 10, 14, 10], want = open(dxf([[0, 1, 1, 1]], top)).volume;
  for (const s of [[-1, 1, 1], [1, -1, 1], [1, 1, -1]]) near(open(dxf([[0, ...s]], top)).volume, want, 'scale ' + s);
});
test('SUBTRACT of a cube that came from a mirrored block takes it away', () => {
  const { m, iid } = open(dxf([[10, -1, 1, 1]]));
  boolean(m, 'subtract', [box(m, -20, -20, 30, 30)], [iid], 24000);
});
test('a plain and a mirrored reference to one block: both volumes count', () => {
  const { m, iid } = open(dxf([[0, 1, 1, 1], [50, -1, 1, 1]]));
  near(listed(m, iid), 2000, 'the group');
});

console.log(`${n} passed, ${failed} failed`);
