#!/usr/bin/env node
// boundarycut.js (BOUNDARYCUT): every kind of object cut at a boundary. Node only; run: node bin/test-cadcraft-boundarycut.mjs
import assert from 'node:assert/strict';
const D = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const C = await import(new URL('boundarycut.js', D));
const G = await import(new URL('geom.js', D));
const S = await import(new URL('spline.js', D));
const Grp = await import(new URL('groups.js', D));
const TAU = Math.PI * 2;
const near = (a, b, tol = 1e-7, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} != ${b}`);
let n = 0;
const test = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', name, e); process.exitCode = 1; } };

const rect = C.boundaryFromRect({ x: 0, y: 0 }, { x: 10, y: 10 });
const circle = C.boundaryFromObject({ type: 'circle', cx: 5, cy: 5, r: 3 });
const line = { type: 'line', layer: 'A', color: 3, lw: 25, lt: 'DASHED', x1: -5, y1: 5, x2: 15, y2: 5 };

test('line in / out, properties carried', () => {
  const i = C.cutEntity(line, rect, 'in');
  assert.equal(i.state, 'cut'); assert.equal(i.pieces.length, 1);
  near(i.pieces[0].x1, 0); near(i.pieces[0].x2, 10);
  for (const k of ['layer', 'color', 'lw', 'lt']) assert.equal(i.pieces[0][k], line[k]);
  const o = C.cutEntity(line, rect, 'out');
  assert.equal(o.pieces.length, 2); near(o.pieces[0].x2, 0); near(o.pieces[1].x1, 10);
});
test('wholly inside / outside / touching / along a side', () => {
  const inside = { type: 'line', x1: 1, y1: 1, x2: 9, y2: 9 };
  assert.equal(C.cutEntity(inside, rect, 'in').state, 'same');
  assert.equal(C.cutEntity(inside, rect, 'out').state, 'gone');
  assert.equal(C.cutEntity({ type: 'line', x1: 20, y1: 1, x2: 30, y2: 9 }, rect, 'in').state, 'gone');
  assert.equal(C.cutEntity({ type: 'line', x1: -5, y1: 10, x2: 15, y2: 10 }, rect, 'in').pieces.length, 1);   // along the top side
  const touch = { type: 'circle', cx: 13, cy: 5, r: 3 };
  assert.equal(C.cutEntity(touch, rect, 'in').state, 'gone');
  assert.equal(C.cutEntity(touch, rect, 'out').state, 'same');
  const tangent = { type: 'line', x1: -5, y1: 8, x2: 15, y2: 8 };
  assert.equal(C.cutEntity(tangent, circle, 'out').state, 'same');
  const corner = { type: 'line', x1: -5, y1: -5, x2: 15, y2: 15 };
  const c = C.cutEntity(corner, rect, 'in'); assert.equal(c.pieces.length, 1); near(c.pieces[0].x1, 0); near(c.pieces[0].x2, 10);
});
test('circle to arcs', () => {
  const r = C.cutEntity({ type: 'circle', cx: 0, cy: 5, r: 2 }, rect, 'in');
  assert.equal(r.pieces.length, 1); assert.equal(r.pieces[0].type, 'arc');
  near(r.pieces[0].a0, 3 * Math.PI / 2); near(r.pieces[0].a1, Math.PI / 2);
  const o = C.cutEntity({ type: 'circle', cx: 0, cy: 5, r: 2 }, rect, 'out');
  near(o.pieces[0].a0, Math.PI / 2); near(o.pieces[0].a1, 3 * Math.PI / 2);
});
test('arc', () => {
  const r = C.cutEntity({ type: 'arc', cx: 0, cy: 0, r: 5, a0: -Math.PI / 2, a1: Math.PI / 2 }, rect, 'in');
  near(r.pieces[0].a0, 0); near(r.pieces[0].a1, Math.PI / 2);
});
test('polyline with an arc segment keeps its bulge', () => {
  const p = { type: 'poly', closed: false, pts: [{ x: -5, y: 2, b: 0 }, { x: 8, y: 2, b: 1 }, { x: 8, y: 6, b: 0 }, { x: -5, y: 6, b: 0 }] };
  const r = C.cutEntity(p, rect, 'in');
  assert.equal(r.pieces.length, 1);
  const q = r.pieces[0].pts; assert.equal(q.length, 4);
  near(q[0].x, 0); near(q[3].x, 0); near(q[1].b, 1);
  // the arc itself cut: it bulges to x = 10; a boundary ending at x = 9
  const half = C.cutEntity(p, C.boundaryFromRect({ x: 0, y: 0 }, { x: 9, y: 10 }), 'in');
  assert.equal(half.pieces.length, 2);
  for (const pc of half.pieces) assert.ok(pc.pts.some((q) => q.b > 0)); near(half.pieces[0].pts.at(-1).x, 9); near(half.pieces[1].pts[0].x, 9);
});
test('closed polyline becomes open pieces; widths carried', () => {
  const p = { type: 'poly', closed: true, pts: [{ x: 5, y: 5, b: 0, sw: 1, ew: 3 }, { x: 15, y: 5, b: 0 }, { x: 15, y: 8, b: 0 }, { x: 5, y: 8, b: 0 }] };
  const r = C.cutEntity(p, rect, 'in');
  assert.equal(r.pieces.length, 1); assert.equal(r.pieces[0].closed, false);
  const seg = r.pieces[0].pts.find((q) => q.sw !== undefined); near(seg.sw, 1); near(seg.ew, 2);
});
test('boundary with an arc side', () => {
  const B = C.boundaryFromPoints([{ x: 0, y: 0, b: 0 }, { x: 10, y: 0, b: 1 }, { x: 10, y: 10, b: 0 }, { x: 0, y: 10, b: 0 }]);
  const r = C.cutEntity(line, B, 'in');
  near(r.pieces[0].x1, 0); near(r.pieces[0].x2, 15);
  assert.ok(C.insideBoundary(B, { x: 14, y: 5 })); assert.ok(!C.insideBoundary(B, { x: 14, y: 9.9 }));
  const cw = C.boundaryFromPoints([{ x: 0, y: 10, b: 0 }, { x: 10, y: 10, b: -1 }, { x: 10, y: 0, b: 0 }, { x: 0, y: 0, b: 0 }]);
  assert.ok(C.insideBoundary(cw, { x: 14, y: 5 })); near(C.cutEntity(line, cw, 'in').pieces[0].x2, 15);
});
test('self-crossing refused', () => {
  assert.equal(C.boundaryFromPoints([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 10, y: 0 }, { x: 0, y: 10 }]).error, 'cross');
  assert.equal(C.boundaryFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }]).error, 'area');
  assert.equal(C.boundaryFromObject({ type: 'line', x1: 0, y1: 0, x2: 1, y2: 1 }).error, 'open');
});
test('ellipse to elliptical arcs', () => {
  const e = { type: 'ellipse', cx: 0, cy: 5, mx: 4, my: 0, ratio: 0.5, t0: 0, t1: TAU };
  const r = C.cutEntity(e, rect, 'in');
  assert.equal(r.pieces.length, 1); assert.equal(r.pieces[0].type, 'ellipse');
  near(r.pieces[0].t0, 3 * Math.PI / 2, 1e-6); near(r.pieces[0].t1, Math.PI / 2, 1e-6);
  const o = C.cutEntity(e, rect, 'out'); near(o.pieces[0].t0, Math.PI / 2, 1e-6);
});
const same = (spl, orig, tol) => {
  const [a, b] = S.domain(spl);
  const dense = Array.from({ length: 20001 }, (_, i) => { const [x, y] = S.domain(orig); return S.pointAt(orig, x + (y - x) * i / 20000); });
  for (let i = 0; i <= 20; i++) { const p = S.pointAt(spl, a + (b - a) * i / 20); let d = Infinity; for (let j = 0; j + 1 < dense.length; j++) d = Math.min(d, G.distToPrim({ k: 'L', x1: dense[j].x, y1: dense[j].y, x2: dense[j + 1].x, y2: dense[j + 1].y }, p)); assert.ok(d < tol, 'off the curve by ' + d); }
};
test('spline splits into the same curve', () => {
  const sp = S.fitSpline([{ x: -5, y: 3 }, { x: 2, y: 8 }, { x: 8, y: 2 }, { x: 15, y: 7 }]);
  const r = C.cutEntity(sp, rect, 'in');
  assert.equal(r.pieces.length, 1); const q = r.pieces[0];
  assert.equal(q.type, 'spline'); assert.ok(S.valid(q));
  const e = S.splineEnds(q); near(e.start.x, 0, 1e-6); near(e.end.x, 10, 1e-6);
  same(q, sp, 1e-5);
  const o = C.cutEntity(sp, rect, 'out'); assert.equal(o.pieces.length, 2); near(S.splineEnds(o.pieces[0]).end.x, 0, 1e-6);
});
test('closed spline: the piece across its start is one spline', () => {
  for (const sp of [S.cvSpline([{ x: 8, y: 2 }, { x: 14, y: 2 }, { x: 14, y: 8 }, { x: 8, y: 8 }, { x: 6, y: 5 }], { closed: true }), S.fitSpline([{ x: 13, y: 5 }, { x: 10, y: 8 }, { x: 7, y: 5 }, { x: 10, y: 2 }], { closed: true })]) {
    for (const keep of ['in', 'out']) {
      const r = C.cutEntity(sp, rect, keep);
      assert.equal(r.pieces.length, 1, keep + ' pieces'); const q = r.pieces[0];
      assert.ok(S.valid(q)); assert.equal(q.closed, false);
      const e = S.splineEnds(q); near(e.start.x, 10, 1e-6); near(e.end.x, 10, 1e-6);
      same(q, sp, 1e-4);
    }
  }
});
const loopArea = (l) => { let s = 0; for (let i = 0; i + 3 < l.length; i += 2) s += l[i] * l[i + 3] - l[i + 2] * l[i + 1]; return Math.abs(s / 2); };
test('hatch: area of the intersection, pattern kept, hole, tie lost', () => {
  const h = { type: 'hatch', solid: false, pattern: 'ANSI31', assoc: true, loops: [[-5, -5, 5, -5, 5, 5, -5, 5, -5, -5]] };
  const r = C.cutEntity(h, rect, 'in');
  assert.equal(r.state, 'cut'); assert.equal(r.untied, true); assert.equal(r.pieces[0].pattern, 'ANSI31'); assert.ok(!r.pieces[0].assoc);
  near(r.pieces[0].loops.reduce((s, l) => s + loopArea(l), 0), 25, 1e-6);
  const big = { type: 'hatch', solid: true, loops: [[0, 0, 10, 0, 10, 10, 0, 10, 0, 0]] };
  const out = C.cutEntity(big, circle, 'out');
  assert.equal(out.pieces[0].loops.length, 2);
  const a = out.pieces[0].loops.map(loopArea).sort((x, y) => y - x); near(a[0], 100, 1e-6); near(a[1], Math.PI * 9, 0.01);
  assert.equal(C.cutEntity(big, C.boundaryFromRect({ x: -1, y: -1 }, { x: 11, y: 11 }), 'in').state, 'same');
  assert.equal(C.cutEntity(big, C.boundaryFromRect({ x: 20, y: 20 }, { x: 30, y: 30 }), 'in').state, 'gone');
});
test('text and block reference whole; counts', () => {
  const p = C.planCut([{ type: 'text', x: 1, y: 1, h: 2, s: 'in' }, { type: 'text', x: 11, y: 1, h: 2, s: 'out' }, { type: 'insert', x: 9, y: 9, block: 'B' }, { type: 'viewport' }], rect, 'in');
  assert.equal(p.wholeKept, 2); assert.equal(p.wholeErased, 1); assert.equal(p.skipped, 1);
});

// ---- 3D ----
const box = (x0, y0, z0, x1, y1, z1) => {
  const v = (i) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0];
  return [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].flatMap(([a, b, c, d]) => [[v(a), v(b), v(c)], [v(a), v(c), v(d)]]);
};
const ring = [[0, 0, 0], [2, 0, 0], [2, 2, 0], [1, 1, 0], [0, 2, 0]];   // not convex
const area3 = (ts) => ts.reduce((s, [a, b, c]) => { const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]); return s + Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; }, 0);
const vol = (faces) => faces.reduce((s, f) => { for (let i = 1; i + 1 < f.length; i++) { const [a, b, c] = [f[0], f[i], f[i + 1]]; s += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return s; }, 0);
test('prism is closed and outward', () => {
  const sq = [[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0]];
  near(vol(C.prismPolys(sq, [0, 0, 1], 5)), 40); near(vol(C.prismPolys([...sq].reverse(), [0, 0, -1], 5)), 40);
  const d = [0, Math.SQRT1_2, Math.SQRT1_2]; near(vol(C.prismPolys(sq, d, 5)), 40 * Math.SQRT1_2);
  assert.equal(C.prismPolys(sq, [1, 0, 0], 5), null);
});
test('relation and mesh clip', () => {
  const d = [0, 0, 1];
  assert.equal(C.prismRelation(box(0.2, 0.1, 0, 0.6, 0.5, 1), ring, d), 'in');
  assert.equal(C.prismRelation(box(5, 5, 0, 6, 6, 1), ring, d), 'out');
  assert.equal(C.prismRelation(box(1, 0, 0, 3, 1, 1), ring, d), 'cross');
  assert.equal(C.prismRelation(box(-1, -1, 0, 3, 3, 1), ring, d), 'cross');
  const t = box(1, 0, 0, 3, 0.5, 1);   // half across x = 2
  near(area3(C.clipTrisByPrism(t, ring, d, 'in')), 0.5 * 2 + 0.5 + 2 * 1, 1e-6);
  near(area3(C.clipTrisByPrism(t, ring, d, 'in')) + area3(C.clipTrisByPrism(t, ring, d, 'out')), area3(t), 1e-6);
});
// ---- open surfaces (MW.1495) ----
const F = await import(new URL('boundarycut-faces.js', D));
const R2 = await import(new URL('region2d.js', D));
const sheet = () => Array.from({ length: 16 }, (_, k) => { const x = (k % 4) * 10, y = Math.floor(k / 4) * 10; return { loops: [[[x, y, 0], [x + 10, y, 0], [x + 10, y + 10, 0], [x, y + 10, 0]]], color: '#ff0000' }; });
const faceArea = (faces) => faces.reduce((s, f) => s + area3(F.faceTriangles(f)) , 0);
const disc = C.ringOf(C.boundaryFromObject({ type: 'circle', cx: 20, cy: 20, r: 15 }), 96).map((p) => [p.x, p.y, 0]);
const DISC = 48 * 225 * Math.sin(TAU / 96);   // the 96-gon's own area
test('sheet cut face by face: areas, untouched faces, paint, edges on the circle', () => {
  const src = sheet();
  const i = F.cutFaces(src, disc, [0, 0, 1], 'in'), o = F.cutFaces(src, disc, [0, 0, 1], 'out');
  near(faceArea(i.faces), DISC, 1e-6); near(faceArea(i.faces) + faceArea(o.faces), 1600, 1e-6);
  assert.ok(Math.abs(faceArea(i.faces) - Math.PI * 225) / (Math.PI * 225) < 0.005);
  assert.ok(i.faces.every((f) => f.color === '#ff0000'));
  assert.equal(i.removed, 0); assert.equal(o.removed, 4);                       // the four middle squares lie wholly inside
  const small = C.ringOf(C.boundaryFromObject({ type: 'circle', cx: 20, cy: 20, r: 13 }), 96).map((p) => [p.x, p.y, 0]);
  assert.equal(F.cutFaces(src, small, [0, 0, 1], 'in').removed, 4);            // corner squares not reached
  assert.equal(F.cutFaces(src, small, [0, 0, 1], 'out').faces.filter((f) => src.includes(f)).length, 4);   // kept as they were
  for (const f of i.faces) for (const p of f.loops[0]) assert.ok(Math.hypot(p[0] - 20, p[1] - 20) <= 15 + 1e-7);
  assert.equal(i.faces.length, i.clipped + (16 - i.clipped - i.removed));
});
test('a face with the boundary inside it keeps a hole; a wall seen edge on is still cut', () => {
  const big = [{ loops: [[[0, 0, 0], [40, 0, 0], [40, 40, 0], [0, 40, 0]]] }];
  const o = F.cutFaces(big, disc, [0, 0, 1], 'out');
  assert.equal(o.faces.length, 1); assert.equal(o.faces[0].loops.length, 2); near(faceArea(o.faces), 1600 - DISC, 1e-6);
  const wall = [{ loops: [[[0, 20, 0], [40, 20, 0], [40, 20, 10], [0, 20, 10]]] }];
  near(faceArea(F.cutFaces(wall, disc, [0, 0, 1], 'in').faces), 300, 1e-6);
  near(faceArea(F.cutFaces(wall, disc, [0, 0, 1], 'out').faces), 100, 1e-6);
});
test('a drawing in millimetres (the model is in metres): the same areas', () => {
  for (const k of [0.001, 0.000001]) {
    const small = sheet().map((f) => ({ loops: f.loops.map((l) => l.map((p) => p.map((v) => v * k))) }));
    near(faceArea(F.cutFaces(small, disc.map((p) => p.map((v) => v * k)), [0, 0, 1], 'in').faces) / k / k, DISC, 1e-4, String(k));
  }
});
test('polygon mesh and polyface mesh items', () => {
  const v = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) v.push(i * 8, j * 8, 0);
  const faces = F.meshItemFaces({ type: 'POLYLINE_MESH', mesh: { vertices: v, m: 6, n: 6, flags: 0 } }, 1);
  assert.equal(faces.length, 25); near(faceArea(faces), 1600);
  near(faceArea(F.cutFaces(faces, disc, [0, 0, 1], 'in').faces), DISC, 1e-6);
  const pf = F.meshItemFaces({ type: 'POLYLINE_PFACE', mesh: { vertices: [0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 10, 0], faces: [[1, 2, -3, 0], [1, 3, 4, 0]] } }, 2);
  assert.equal(pf.length, 2); near(faceArea(pf), 400);
});
const region = () => [
  { id: 1, type: 'poly', closed: true, layer: 'R', xdata: null, pts: [{ x: 0, y: 0, b: 0 }, { x: 40, y: 0, b: 0 }, { x: 40, y: 40, b: 0 }, { x: 0, y: 40, b: 0 }] },
  { id: 2, type: 'poly', closed: true, layer: 'R', pts: [{ x: 25, y: 20, b: 1 }, { x: 15, y: 20, b: 1 }] },
];
test('region with a round hole: still a region with its hole, worked areas', () => {
  const B = C.boundaryFromObject({ type: 'circle', cx: 20, cy: 20, r: 15 });
  const i = C.cutRegion(region(), B, 'in'), o = C.cutRegion(region(), B, 'out');
  assert.equal(i.state, 'cut'); assert.equal(i.loops.length, 2);
  const abs = (l) => l.map((p) => Math.abs(R2.loopIntegrals({ type: 'poly', closed: true, pts: p }).A)).sort((a, b) => b - a);
  near(abs(i.loops)[0], Math.PI * 225, 1e-6); near(abs(i.loops)[1], Math.PI * 25, 1e-6);
  assert.equal(o.loops.length, 2); near(abs(o.loops)[0], 1600, 1e-6); near(abs(o.loops)[1], Math.PI * 225, 1e-6);
  assert.equal(C.cutRegion(region(), C.boundaryFromRect({ x: -5, y: -5 }, { x: 45, y: 45 }), 'in').state, 'same');
  assert.equal(C.cutRegion(region(), C.boundaryFromRect({ x: 50, y: 50 }, { x: 60, y: 60 }), 'in').state, 'gone');
  assert.equal(C.cutRegion(region(), C.boundaryFromRect({ x: 18, y: 18 }, { x: 22, y: 22 }), 'in').state, 'gone');   // inside the hole
});
test('planCut takes a region as one area', () => {
  const Gr = region().map((e) => ({ ...e, xdata: undefined }));
  const named = Gr.map((e) => Grp.withGroups(e, [{ name: '*Rtest', desc: '', selectable: true }]));
  const p = C.planCut(named, rect, 'out');
  assert.equal(p.items.length, 1); assert.equal(p.regions, 1); assert.equal(p.items[0].members.length, 2);
});
// the surface path, on tessellated samples of the reader's own test bodies
const Fx = await import('../tools/acis/fixtures.mjs');
const Acis = await import(new URL('acis/index.js', D));
test('surfaces: tessellated, clipped, open, the two sides sum to the whole', () => {
  for (const [name, sat] of [['planar', Fx.region(400).sat(400)], ['patch', Fx.splinePatch(400).sat(400)]]) {
    const r = Acis.readAcis({ format: 'sat', data: sat }, { quality: 'normal' });
    assert.ok(r.bodies.length && !r.notDrawn.length, name);
    const t = F.acisTriangles(r.bodies, 1);
    const sq = [[1, 1, 0], [6, 1, 0], [6, 4, 0], [1, 4, 0]];
    const i = C.clipTrisByPrism(t, sq, [0, 0, 1], 'in'), o = C.clipTrisByPrism(t, sq, [0, 0, 1], 'out');
    assert.ok(i.length && o.length, name);
    near(area3(i) + area3(o), area3(t), 1e-6, name);
    for (const tri of i) for (const p of tri) assert.ok(p[0] >= 1 - 1e-6 && p[0] <= 6 + 1e-6 && p[1] >= 1 - 1e-6 && p[1] <= 4 + 1e-6, name);
  }
});
// ---- the command itself: every kind of 3D thing gets a line, none is skipped without a reason ----
const fs = await import('node:fs');
(await import(new URL('i18n.js', D))).init({ strings: JSON.parse(fs.readFileSync(new URL('lang/en.json', D), 'utf8')) });
const Cmd = await import(new URL('boundarycut-cmd.js', D));
const { Doc } = await import(new URL('doc.js', D));
const M3 = await import(new URL('m3d/model.js', D));
const { ident } = await import(new URL('m3d/vec.js', D));
const run = async (answer) => {
  const d = new Doc();
  const solid = (type, data, layer = '0') => ({ type, layer, color: null, acis: { format: 'sat', data } });
  d.load({ layers: [{ name: '0' }], solids: [solid('PLANESURFACE', Fx.region(400).sat(400)), solid('3DSOLID', Fx.hemisphere(8, 400).sat(400)), solid('SURFACE', 'not acis at all')] });
  const m = d.model3d, k = m.k, P = (x, y, z) => [x * k, y * k, z * k];
  m.change('x', (mm) => {
    const place = (polys, name) => mm.place(mm.root, M3.meshDef(mm, polys, name, 'group').id, ident());
    place([[P(0, 0, 0), P(10, 0, 0), P(10, 10, 0), P(0, 10, 0)]], 'Sheet');
    // a closed box with one face wound the wrong way: the boolean refuses it
    const v = (i) => P(i & 1 ? 10 : 0, i & 2 ? 10 : 0, i & 4 ? 5 : 0);
    const faces = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].map((f) => f.map(v));
    faces[5].reverse();
    place(faces, 'Twisted');
  });
  const said = [], asked = [];
  const c = {
    doc: d,
    host: { selection: new Set(), setSelection() {}, ws3d: { active: true, th: { path: [], sel: [] }, cam: { axes: () => ({ z: [0, 0, 1] }) }, clearSel() {} } },
    print: (x) => said.push(x), preview() {},
    keyword: async (q) => (asked.push(q), asked.length === 1 ? 'R' : answer),
    point: (() => { const q = [{ x: -20, y: -20 }, { x: 5, y: 20 }, { option: 'I' }]; return async () => q.shift(); })(),
    select: async () => new Set(),
  };
  C.hooks.select3d = async (cc, ws) => { ws.th.sel = [...d.model3d.root.insts.keys()].map((id) => ({ t: 'i', id })); return 'all'; };
  await Cmd.boundaryCut(c);
  return { d, said: said.join('\n'), asked };
};
await (await import(new URL('boolean3d.js', D))).manifold(() => import(new URL('../public_html/assets/vendor/manifold-3d/current/manifold.js', import.meta.url).href));
for (const answer of ['Y', 'S']) {
  try {
    const { d, said, asked } = await run(answer);
    assert.equal(asked.length, 2, 'asks once'); assert.match(asked[1], /to be cut: 2\./);
    assert.match(said, /could not be read, left as they were: 1/, said);
    assert.match(said, /Face sheets cut: 1/, said);
    assert.match(said, /Solids that could not be cut: 1 \(Twisted\)/, said);
    assert.doesNotMatch(said, /Surfaces that are not solids/);
    if (answer === 'Y') { assert.match(said, /Surfaces turned into faces[^:]*: 1/, said); assert.match(said, /replaced by drawn solids: 1/, said); assert.equal(d.solids.length, 1); }
    else { assert.match(said, /skipped by your choice: 2/, said); assert.equal(d.solids.length, 3); }
    d.undo(); assert.equal(d.solids.length, 3); assert.equal(d.model3d.root.insts.size, 2);
    n++;
  } catch (e) { console.error('FAIL command', answer, e); process.exitCode = 1; }
}
console.log(`${n} passed${process.exitCode ? ', some FAILED' : ''}`);
