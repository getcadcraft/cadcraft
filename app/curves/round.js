/* SPDX-License-Identifier: Apache-2.0 */
/**
 * round.js (cc-curves): volumes and areas of circles, cylinders and holes from the TRUE curves while the shape stays faceted.
 * DOM-free, no imports. Canonical in lib/curves; each app carries a copy in dev/curves/ (node tools/curves/sync.mjs).
 *
 * The rule: a number is only worked out from a curve when the shape still says which edges are that circle (ModelCraft's `curve:
 * 'circle:N'` edge tags, or a caller's own) AND the geometry still agrees: every such rim is a closed, evenly spaced polygon on one circle,
 * and what joins it to the other rim is a straight band of quads. Anything else (a moved corner, a slanted cut, a cylinder partly cut away,
 * some other faceted curved surface) returns null and the caller keeps the mesh's own number, not labelled exact.
 *
 *   exactSolid({ verts, faces, edges }) → { volume, area, bands, circles } | null
 *     verts  Map<id, [x, y, z]>      faces  Map<id, {loops: [[vid…]…]}> (outer loop first)      edges  Map<id, {a, b, soft?, curve?}>
 *     null: not a closed solid, no circular band in it (the mesh numbers are already exact), or the curves cannot be trusted
 *   exactDef(def)  the same for a model definition: its own tagged edges, or a mesh that was made round (ROUND_MESHES; its rims are the
 *     edges of its two ends) and is checked corner by corner like any other → null for a group with placements inside
 *   shapeSig · isPlanar · refineRound   for a boolean that cuts into a circle: it measures the solids drawn finer and keeps the figure
 *   findRim(verts, centre, axis, r) → [[vid…]…]   every level of verts at distance r from the axis (used to re-tag a boolean's result)
 *   polygonArea(n, r) = the faceted circle · circleArea(r)
 */

export const circleArea = (r) => Math.PI * r * r;
export const polygonArea = (n, r) => (n / 2) * r * r * Math.sin((2 * Math.PI) / n);
export const polygonLength = (n, r) => 2 * n * r * Math.sin(Math.PI / n);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const newell = (P) => {
  const n = [0, 0, 0];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return n;
};
const key = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
/** How far a corner may sit off its circle: 2 µm (a boolean rounds to 1 µm) plus a hair for big radii. Metres. */
const tolOf = (r) => 2e-6 + r * 1e-7;
/** Two neighbouring faces that bend by less than this (and more than flat) read as facets of a curved surface. */
const FACET_MAX = Math.cos(25 * Math.PI / 180), FLAT = Math.cos(0.2 * Math.PI / 180);

/** Flat neighbours as one face (a boolean leaves triangles), except across a circle's rim → Map of {loops}, or null when that is not one polygon. */
function flatFaces(verts, faces, edges) {
  const rim = new Set();
  for (const e of edges.values()) if (e.curve) rim.add(key(e.a, e.b));
  const list = [...faces.values()], normal = list.map((f) => unit(newell(f.loops[0].map((v) => verts.get(v)))));
  const up = list.map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const seen = new Map();
  list.forEach((f, i) => {
    for (const l of f.loops) for (let j = 0; j < l.length; j++) {
      const k = key(l[j], l[(j + 1) % l.length]), o = seen.get(k);
      if (o === undefined) seen.set(k, i);
      else if (!rim.has(k) && dot(normal[i], normal[o]) > 1 - 1e-9) up[find(i)] = find(o);
    }
  });
  const groups = new Map();
  list.forEach((_, i) => { const g = find(i); (groups.get(g) || groups.set(g, []).get(g)).push(i); });
  const out = new Map();
  for (const [g, members] of groups) {
    if (members.length === 1) { out.set(g, list[g]); continue; }
    const half = new Set();
    for (const i of members) for (const l of list[i].loops) for (let j = 0; j < l.length; j++) half.add(l[j] + '|' + l[(j + 1) % l.length]);
    const next = new Map();
    for (const h of half) {
      const [a, b] = h.split('|');
      if (half.has(b + '|' + a)) continue;
      const from = list[members[0]].loops[0];
      const id = typeof from[0] === 'number' ? Number : String;
      if (next.has(id(a))) return null;
      next.set(id(a), id(b));
    }
    const loops = [];
    while (next.size) {
      const l = [];
      for (let v = next.keys().next().value; next.has(v);) { l.push(v); const w = next.get(v); next.delete(v); v = w; }
      loops.push(l);
    }
    const turn = loops.map((l) => dot(newell(l.map((v) => verts.get(v))), normal[g]));
    if (turn.filter((t) => t > 0).length !== 1) return null;
    const first = turn.findIndex((t) => t > 0);
    out.set(g, { loops: [loops[first], ...loops.filter((_, i) => i !== first)] });
  }
  return out;
}

/** The circle through a closed rim: {c, axis, r, n}, or null when it is not an evenly spaced polygon on one circle. */
function rimCircle(P) {
  const n = P.length;
  if (n < 3) return null;
  const c = [0, 0, 0];
  for (const p of P) { c[0] += p[0] / n; c[1] += p[1] / n; c[2] += p[2] / n; }
  const axis = unit(newell(P));
  const r = len(sub(P[0], c)), tol = tolOf(r), side = len(sub(P[1], P[0]));
  if (!(r > tol)) return null;
  for (let i = 0; i < n; i++) {
    const d = sub(P[i], c);
    if (Math.abs(len(d) - r) > tol || Math.abs(dot(d, axis)) > tol) return null;
    if (Math.abs(len(sub(P[(i + 1) % n], P[i])) - side) > 2 * tol) return null;
  }
  // once round, not twice (a star has equal sides too)
  if (Math.abs(side - 2 * r * Math.sin(Math.PI / n)) > 2 * tol) return null;
  return { c, axis, r, n };
}

export function exactSolid(def) {
  return fromCurves(def) || fromCut(def);
}

/** What a shape looked like when a figure was kept for it: any corner moved or face changed makes another. */
export function shapeSig({ verts, faces }) {
  let h = 0;
  for (const p of verts.values()) for (let k = 0; k < 3; k++) h = (Math.imul(h, 31) + Math.round(p[k] * 1e6)) | 0;
  return verts.size + ':' + faces.size + ':' + (h >>> 0).toString(36);
}

/** A solid whose circles a boolean cut into: the rims are gone, so the boolean kept the true volume with the shape (boolean3d.js). */
function fromCut(def) {
  const c = def.exactCut;
  return c && c.sig === shapeSig(def) ? { volume: c.v, area: null, bands: 0, circles: [] } : null;
}

/** Flat faces only, as far as the shape can say: no curve tag, no soft edge, no two faces bending like facets of a curve. */
export function isPlanar({ verts, faces, edges }) {
  if ([...edges.values()].some((e) => e.soft || (e.curve && !String(e.curve).startsWith('polygon:')))) return false;
  const seen = new Map();
  for (const f of faces.values()) {
    const n = unit(newell(f.loops[0].map((v) => verts.get(v))));
    for (const l of f.loops) for (let i = 0; i < l.length; i++) {
      const k = key(l[i], l[(i + 1) % l.length]), o = seen.get(k);
      if (!o) { seen.set(k, n); continue; }
      const d = dot(o, n);
      if (d < FLAT && d > FACET_MAX) return false;
    }
  }
  return true;
}

/**
 * The triangles of a solid with its true circles (world: [{c, axis, r, n}]) drawn 2^levels times finer: every chord of a circle is
 * halved at a point on the circle, both triangles that share it alike, so the solid stays closed.
 */
export function refineRound(tris, circles, levels) {
  let out = tris;
  for (let level = 0; level < levels; level++) {
    const at = circles.map((q) => {
      const u = unit(cross(Math.abs(q.axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], q.axis)), w = cross(q.axis, u);
      return { ...q, u, w, step: (2 * Math.PI) / q.n / 2 ** level };
    });
    const mid = (a, b) => {
      for (const q of at) {
        const da = sub(a, q.c), db = sub(b, q.c), tol = tolOf(q.r);
        const ha = dot(da, q.axis), hb = dot(db, q.axis);
        if (Math.abs(Math.hypot(dot(da, q.u), dot(da, q.w)) - q.r) > tol || Math.abs(Math.hypot(dot(db, q.u), dot(db, q.w)) - q.r) > tol) continue;
        let turn = Math.abs(Math.atan2(dot(da, q.w), dot(da, q.u)) - Math.atan2(dot(db, q.w), dot(db, q.u)));
        if (turn > Math.PI) turn = 2 * Math.PI - turn;
        if (turn < q.step / 2 || turn > q.step * 1.01) continue;
        const m = [(da[0] + db[0]) / 2, (da[1] + db[1]) / 2, (da[2] + db[2]) / 2], h = (ha + hb) / 2;
        const radial = [m[0] - h * q.axis[0], m[1] - h * q.axis[1], m[2] - h * q.axis[2]], k = q.r / len(radial);
        return [0, 1, 2].map((i) => q.c[i] + h * q.axis[i] + radial[i] * k);
      }
      return null;
    };
    const next = [];
    for (const [a, b, c] of out) {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      if (ab && bc && ca) next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
      else if (ab && bc) next.push([a, ab, c], [ab, bc, c], [ab, b, bc]);
      else if (bc && ca) next.push([b, bc, a], [bc, ca, a], [bc, c, ca]);
      else if (ca && ab) next.push([c, ca, b], [ca, ab, b], [ca, a, ab]);
      else if (ab) next.push([a, ab, c], [ab, b, c]);
      else if (bc) next.push([b, bc, a], [bc, c, a]);
      else if (ca) next.push([c, ca, b], [ca, a, b]);
      else next.push([a, b, c]);
    }
    out = next;
  }
  return out;
}

function fromCurves({ verts, faces: drawn, edges }) {
  if (!drawn.size || ![...edges.values()].some((e) => String(e.curve).startsWith('circle:'))) return null;
  const faces = flatFaces(verts, drawn, edges);
  if (!faces) return null;
  const edgeFaces = new Map(), loopsOf = new Map();
  let vol = 0, area = 0;
  for (const [fid, f] of faces) {
    for (let li = 0; li < f.loops.length; li++) {
      const l = f.loops[li], P = l.map((v) => verts.get(v));
      for (let i = 0; i < l.length; i++) { const k = key(l[i], l[(i + 1) % l.length]); (edgeFaces.get(k) || edgeFaces.set(k, []).get(k)).push(fid); }
      (loopsOf.get(fid) || loopsOf.set(fid, []).get(fid)).push(P);
      // divergence theorem over a fan: holes run the other way round, so they take themselves off
      for (let i = 1; i + 1 < P.length; i++) vol += dot(P[0], cross(P[i], P[i + 1])) / 6;
      area += (li ? -1 : 1) * len(newell(P)) / 2;
    }
  }
  for (const fs of edgeFaces.values()) if (fs.length !== 2) return null;
  const outward = vol < 0 ? -1 : 1;

  // the circles the shape still knows about
  const curves = new Map();
  for (const e of edges.values()) {
    if (!e.curve) continue;
    const kind = String(e.curve).split(':')[0];
    if (kind === 'polygon') continue;                 // a polygon is exactly its straight sides
    if (kind !== 'circle') return null;               // arcs and splines: not worked out here
    (curves.get(e.curve) || curves.set(e.curve, []).get(e.curve)).push(e);
  }
  if (!curves.size) return null;
  const rims = [];
  for (const list of curves.values()) {
    const next = new Map();
    for (const e of list) { if (!edgeFaces.has(key(e.a, e.b))) return null; for (const [x, y] of [[e.a, e.b], [e.b, e.a]]) (next.get(x) || next.set(x, []).get(x)).push(y); }
    // one tag may cover several rings (a copy of a face with holes): each must close
    const seen = new Set();
    for (const start of next.keys()) {
      if (seen.has(start)) continue;
      const ring = [];
      let prev = null, v = start;
      do {
        const to = next.get(v);
        if (!to || to.length !== 2 || seen.has(v)) return null;
        seen.add(v); ring.push(v);
        const w = to[0] === prev ? to[1] : to[0];
        prev = v; v = w;
      } while (v !== start);
      rims.push(ring);
    }
  }

  const done = new Set(), uprights = new Set();
  let bands = 0, dVol = 0, dArea = 0;
  const circles = [];
  const rimKey = (ring) => ring.slice().sort().join(',');
  const queue = rims.slice();
  while (queue.length) {
    const ring = queue.pop(), k = rimKey(ring);
    if (done.has(k)) continue;
    done.add(k);
    const P = ring.map((v) => verts.get(v)), circle = rimCircle(P);
    if (!circle) return null;
    circles.push(circle);
    const { c, axis, r, n } = circle, tol = tolOf(r);
    const inRing = new Set(ring), dC = circleArea(r) - polygonArea(n, r);
    const sides = [[], []];                           // the quads met on either side of the rim
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      for (const fid of edgeFaces.get(key(a, b))) {
        const f = faces.get(fid);
        if (f.loops.every((l) => l.every((v) => Math.abs(dot(sub(verts.get(v), c), axis)) <= tol))) {
          // a flat face in the rim's own plane (the circle is its outline or its hole, or it is one of the quads round a tube's end):
          // the material lies to the left of the edge as that face runs it, towards the middle (+) or away from it (−)
          if (i === 0) {
            const l = f.loops.find((x) => x.some((v, j) => v === a && x[(j + 1) % x.length] === b));
            const [p, q] = l ? [verts.get(a), verts.get(b)] : [verts.get(b), verts.get(a)];
            const left = cross(unit(newell(loopsOf.get(fid)[0])), sub(q, p));
            dArea += dot(left, sub(c, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2])) > 0 ? dC : -dC;
          }
          continue;
        }
        if (f.loops.length !== 1 || f.loops[0].length !== 4) return null;
        const q = f.loops[0], others = q.filter((v) => v !== a && v !== b);
        if (others.length !== 2) return null;
        const at = q.indexOf(a), beside = (v) => q[(q.indexOf(v) + 1) % 4] === (v === a ? b : a) ? q[(q.indexOf(v) + 3) % 4] : q[(q.indexOf(v) + 1) % 4];
        if (at < 0) return null;
        const a2 = beside(a), b2 = beside(b);
        const va = sub(verts.get(a2), verts.get(a)), vb = sub(verts.get(b2), verts.get(b));
        const h = dot(va, axis);
        if (Math.abs(h) <= tol || len(sub(va, [axis[0] * h, axis[1] * h, axis[2] * h])) > 2 * tol || len(sub(va, vb)) > 2 * tol) return null;
        sides[h > 0 ? 1 : 0].push({ fid, a, b, a2, b2, h: Math.abs(h) });
      }
    }
    for (const side of sides) {
      if (!side.length) continue;
      if (side.length !== n) return null;
      const h = side[0].h;
      if (side.some((s) => Math.abs(s.h - h) > 2 * tol)) return null;
      const partner = side.sort((x, y) => ring.indexOf(x.a) - ring.indexOf(y.a)).map((s) => s.a2);
      for (let i = 0; i < n; i++) if (partner[(i + 1) % n] !== side[i].b2) return null;
      const band = [k, rimKey(partner)].sort().join('/');
      for (const s of side) { uprights.add(key(s.a, s.a2)); uprights.add(key(s.b, s.b2)); }
      queue.push(partner);
      if (done.has(band)) continue;
      done.add(band);
      // does the material sit inside the circle (a cylinder) or outside it (a hole)?
      const q = loopsOf.get(side[0].fid)[0];
      const mid = [0, 0, 0];
      for (const p of q) { mid[0] += p[0] / 4; mid[1] += p[1] / 4; mid[2] += p[2] / 4; }
      const radial = sub(mid, c), along = dot(radial, axis);
      const s = outward * dot(newell(q), sub(radial, [axis[0] * along, axis[1] * along, axis[2] * along])) > 0 ? 1 : -1;
      dVol += s * dC * h;
      dArea += (2 * Math.PI * r - polygonLength(n, r)) * h;
      bands++;
    }
  }
  if (!bands) return null;

  // anything else that looks faceted and curved (a sphere, a turned profile, a cylinder that lost its circle) keeps the whole shape unsure
  const smooth = new Set();
  for (const e of edges.values()) if (e.soft && !e.curve) smooth.add(key(e.a, e.b));
  for (const [k, fs] of edgeFaces) {
    if (uprights.has(k) || fs[0] === fs[1]) continue;
    const d = dot(unit(newell(loopsOf.get(fs[0])[0])), unit(newell(loopsOf.get(fs[1])[0])));
    if (d < FLAT && (d > FACET_MAX || smooth.has(k))) return null;
  }
  return { volume: Math.abs(vol) + dVol, area: area + dArea, bands, circles };
}

/**
 * Every ring of n verts that lies on the cylinder (centre, axis, r), one per level along the axis → [[vid…] in order round the axis].
 * A level with another number of verts on the circle is left out (that rim is no longer whole).
 */
export function findRim(verts, { c, axis, r, n }) {
  const tol = tolOf(r), levels = [];
  const u = unit(cross(Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], axis)), w = cross(axis, u);
  for (const [id, p] of verts) {
    const d = sub(p, c), h = dot(d, axis);
    if (Math.abs(Math.hypot(dot(d, u), dot(d, w)) - r) > tol) continue;
    let L = levels.find((x) => Math.abs(x.h - h) <= tol);
    if (!L) levels.push(L = { h, v: [] });
    L.v.push({ id, a: Math.atan2(dot(d, w), dot(d, u)) });
  }
  return levels.filter((L) => L.v.length === n).map((L) => L.v.sort((x, y) => x.a - y.a).map((x) => x.id));
}

/** The mesh recipes (MeshDef.shape.id) whose ends are circles: the Shapes shelf's cylinder and tube, and the Mesh workspace's cylinder. */
export const ROUND_MESHES = ['cylinder', 'tube', 'meshCylinder'];

export function exactDef(d) {
  if (!d || d.insts?.size) return null;
  if (!d.mesh) return exactSolid(d);
  if (!ROUND_MESHES.includes(d.shape?.id) || d.mods?.length || d.curve || d.soft || d.grow) return null;
  const { verts, faces, edges } = d;
  // its own z is the axis: the rims are where a face lying level meets one that does not
  const level = new Map();
  for (const f of faces.values()) {
    const flat = Math.abs(unit(newell(f.loops[0].map((v) => verts.get(v))))[2]) > 1 - 1e-9;
    for (const l of f.loops) for (let i = 0; i < l.length; i++) { const k = key(l[i], l[(i + 1) % l.length]); (level.get(k) || level.set(k, []).get(k)).push(flat); }
  }
  const tagged = new Map();
  for (const [id, e] of edges) { const at = level.get(key(e.a, e.b)); tagged.set(id, at && at[0] !== at[1] ? { a: e.a, b: e.b, curve: 'circle:1' } : { a: e.a, b: e.b, soft: e.soft }); }
  return exactSolid({ verts, faces, edges: tagged });
}
