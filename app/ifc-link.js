/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: codes and layer names only; the words a person reads are in ifc-link-ui.js */
/**
 * ifc-link.js — an IFC building model as a linked drawing: one level as plan linework (MW.1364). DOM-free: ifc-link-worker.js
 * and tools/cadcraft-test/test-ifc-link.mjs run it. The reader is cc-ifc (./ifc/); walls are open at their openings because the
 * reader cuts them (with manifold-3d when it is given).
 *
 *   ifcLevels(bytes) → [{ id, name, elevation (mm), count, x, y (mm: where the level is placed) }]   no geometry is built
 *   await ifcPlan(bytes, { level (name), elevation (mm, if the name is gone), cutHeight (mm above the level), below, base,
 *       manifold, onProgress(done, total), confirmBig(triangles) → bool }) → { entities, layers, blocks: [], meta, report }
 *       entities and base are in millimeters, at the file's own coordinates.
 *
 * Every element of the level is meshed; where the plane at cutHeight crosses it, the section is drawn as closed polylines on
 * layer IFC-<Kind>; elements wholly under the plane (and not under the level) give their sharp edges, seen from above, on
 * IFC-<Kind>-below. Nothing under the cut is hidden by what lies above it. A door that says it swings one way is drawn as its
 * leaf and swing arc.
 */
import { IfcFile } from './ifc/model.js';
import { Geometry } from './ifc/geometry.js';
import { setManifold, hasManifold } from './ifc/geo-bool.js';

export const BIG_TRIANGLES = 2_000_000;
const WELD_MM = 0.01;        // segment ends this close are one point
const MIN_AREA_MM2 = 1;      // smaller loops are slivers of a cut exactly at a face
const ARC_TOL = 0.05;        // mm
const LEVEL_SLACK = 50;      // mm: a floor slab's top at the level still shows below

/** The kinds, their classes and our layer colors (color index). */
export const KINDS = [
  ['Wall', 7, ['IFCWALL', 'IFCCURTAINWALL']],
  ['Column', 1, ['IFCCOLUMN']],
  ['Beam', 6, ['IFCBEAM', 'IFCMEMBER']],
  ['Slab', 8, ['IFCSLAB']],
  ['Stair', 3, ['IFCSTAIR', 'IFCSTAIRFLIGHT', 'IFCRAMP', 'IFCRAMPFLIGHT']],
  ['Door', 2, ['IFCDOOR']],
  ['Window', 4, ['IFCWINDOW']],
  ['Furniture', 30, ['IFCFURNISHINGELEMENT']],
  ['Roof', 14, ['IFCROOF']],
  ['Railing', 5, ['IFCRAILING']],
  ['Other', 9, []],
];
const NOT_DRAWN = ['IFCOPENINGELEMENT', 'IFCSPACE', 'IFCSITE', 'IFCBUILDING', 'IFCBUILDINGSTOREY', 'IFCSPATIALZONE', 'IFCGRID', 'IFCANNOTATION', 'IFCVIRTUALELEMENT'];

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const refId = (v) => (v && typeof v === 'object' && typeof v.ref === 'number' ? v.ref : null);
const refIds = (v) => (Array.isArray(v) ? v.map(refId).filter((x) => x !== null) : []);
const text = (v) => (typeof v === 'string' ? v : v && typeof v === 'object' && 'typed' in v ? text(v.value) : '');
const enumOf = (v) => (v && typeof v === 'object' && 'enum' in v ? String(v.enum) : '');

function openModel(bytes) {
  const bad = () => Object.assign(new Error('not an IFC file'), { code: 'ifc.bad' });
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!new TextDecoder().decode(b.subarray(0, 4096)).includes('ISO-10303-21')) throw bad();
  const f = IfcFile.open(b);
  if (!f.ofType('IFCPROJECT').length) throw bad();
  return f;
}

/** child id → the container or whole it belongs to. */
function parents(f) {
  const map = new Map();
  for (const [type, one, many] of [['IFCRELCONTAINEDINSPATIALSTRUCTURE', 5, 4], ['IFCRELAGGREGATES', 4, 5]]) {
    for (const id of f.ofType(type, true)) {
      const p = f.params(id), to = refId(p[one]);
      if (to === null) continue;
      for (const r of refIds(p[many])) if (!map.has(r)) map.set(r, to);
    }
  }
  return map;
}

function storeyOf(f, up, id) {
  const seen = new Set();
  for (let cur = id; cur !== null && cur !== undefined && !seen.has(cur); cur = up.get(cur)) {
    seen.add(cur);
    if (f.type(cur) === 'IFCBUILDINGSTOREY') return cur;
  }
  return null;
}

/** The storeys, lowest first, with their height in mm; storeys of one name and height (several buildings) are one level. */
function levelsOf(f, geo) {
  const mm = geo.g.lengthUnit * 1000, byKey = new Map(), levels = [], ofStorey = new Map();
  for (const id of f.ofType('IFCBUILDINGSTOREY')) {
    const p = f.params(id);
    const place = refId(p[5]);
    const z = place !== null ? geo.g.placement(place)[14] : typeof p[9] === 'number' ? p[9] : 0;
    const name = text(p[2]) || text(p[7]) || 'Level';
    const key = name + '|' + Math.round(z * mm);
    let lv = byKey.get(key);
    const at = place !== null ? geo.g.placement(place) : null;
    if (!lv) { lv = { id, name, elevation: z * mm, count: 0, x: at ? at[12] * mm : 0, y: at ? at[13] * mm : 0 }; byKey.set(key, lv); levels.push(lv); }
    ofStorey.set(id, lv);
  }
  levels.sort((a, b) => a.elevation - b.elevation || a.name.localeCompare(b.name));
  // two different levels of one name are told apart
  const seen = new Map();
  for (const l of levels) { const n = (seen.get(l.name) || 0) + 1; seen.set(l.name, n); if (n > 1) l.name += ' (' + n + ')'; }
  return { levels, ofStorey };
}

export function ifcLevels(bytes) {
  const f = openModel(bytes), geo = new Geometry(f);
  const { levels, ofStorey } = levelsOf(f, geo);
  const up = parents(f);
  const skip = new Set(NOT_DRAWN.flatMap((t) => f.schema.subtypes(t)));
  for (const [child] of up) {
    if (skip.has(f.type(child))) continue;
    const s = storeyOf(f, up, child);
    if (s !== null) ofStorey.get(s).count++;
  }
  return levels;
}

function kindTable(schema) {
  const map = new Map();
  for (const [kind, , classes] of KINDS) for (const c of classes) for (const t of schema.subtypes(c)) map.set(t, kind);
  return map;
}

// ---- plane cut and edges -----------------------------------------------------------------------------------------------------

/** Triangles of mesh `pos` (x y z, world, mm) against the plane z: segments [ax, ay, bx, by, …]. A vertex on the plane counts as above. */
function cutSegments(P, I, z, out) {
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    const above = v.map((k) => P[k + 2] >= z);
    if (above[0] === above[1] && above[1] === above[2]) continue;
    const pts = [];
    for (let e = 0; e < 3; e++) {
      const a = v[e], b = v[(e + 1) % 3];
      if (above[e] === above[(e + 1) % 3]) continue;
      const [lo, hi] = above[e] ? [b, a] : [a, b];   // the same edge gives the same point from both triangles
      const s = (z - P[lo + 2]) / (P[hi + 2] - P[lo + 2]);
      pts.push(P[lo] + (P[hi] - P[lo]) * s, P[lo + 1] + (P[hi + 1] - P[lo + 1]) * s);
    }
    if (pts.length === 4 && Math.hypot(pts[2] - pts[0], pts[3] - pts[1]) > 1e-6) out.push(...pts);
  }
  return out;
}

/** Points merged within `tol`: add(x, y) → index; pts[index] = [x, y]. */
function welder(tol) {
  const grid = new Map(), pts = [];
  return {
    pts,
    add(x, y) {
      const i = Math.floor(x / tol), j = Math.floor(y / tol);
      for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const k of grid.get(a + ':' + b) || []) if (Math.abs(pts[k][0] - x) <= tol && Math.abs(pts[k][1] - y) <= tol) return k;
      const k = pts.push([x, y]) - 1, key = i + ':' + j;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(k);
      return k;
    },
  };
}

/** Segments joined end to end → [{ pts, closed }]; equal segments once. */
export function chain(segs, tol = WELD_MM) {
  const w = welder(tol), adj = [], edges = [], seen = new Set();
  for (let i = 0; i < segs.length; i += 4) {
    const a = w.add(segs[i], segs[i + 1]), b = w.add(segs[i + 2], segs[i + 3]);
    const key = a < b ? a + ':' + b : b + ':' + a;
    if (a === b || seen.has(key)) continue;
    seen.add(key);
    const e = edges.push({ a, b, used: false }) - 1;
    (adj[a] ||= []).push(e); (adj[b] ||= []).push(e);
  }
  const out = [];
  const walk = (start) => {
    const path = [start];
    let cur = start;
    for (;;) {
      const e = adj[cur].find((k) => !edges[k].used);
      if (e === undefined) break;
      edges[e].used = true;
      cur = edges[e].a === cur ? edges[e].b : edges[e].a;
      path.push(cur);
      if (cur === start) break;
    }
    if (path.length < 2) return;
    const closed = path.length > 3 && path[path.length - 1] === path[0];
    if (closed) path.pop();
    out.push({ pts: path.map((k) => w.pts[k]), closed });
  };
  for (let v = 0; v < adj.length; v++) if (adj[v]?.length % 2) while (adj[v].some((k) => !edges[k].used)) walk(v);   // open paths from their ends
  for (let v = 0; v < adj.length; v++) while (adj[v]?.some((k) => !edges[k].used)) walk(v);
  return out;
}

/** Drop points that lie on the straight line between their neighbors. */
export function straighten(pts, closed, tol = WELD_MM / 2) {
  const p = pts.slice();
  for (let i = closed ? 0 : 1; i < p.length - (closed ? 0 : 1) && p.length > (closed ? 3 : 2);) {
    const a = p[(i - 1 + p.length) % p.length], b = p[i], c = p[(i + 1) % p.length];
    const dx = c[0] - a[0], dy = c[1] - a[1], len = Math.hypot(dx, dy);
    const off = len ? Math.abs((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) / len : Math.hypot(b[0] - a[0], b[1] - a[1]);
    const between = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) >= 0;
    if (off <= tol && between) p.splice(i, 1); else i++;
  }
  return p;
}

export function area(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += (a[0] - pts[0][0]) * (b[1] - pts[0][1]) - (b[0] - pts[0][0]) * (a[1] - pts[0][1]); }
  return s / 2;
}

function circle(a, b, c) {
  const bx = b[0] - a[0], by = b[1] - a[1], cx = c[0] - a[0], cy = c[1] - a[1], d = 2 * (bx * cy - by * cx);
  if (Math.abs(d) < 1e-9) return null;
  const ux = (cy * (bx * bx + by * by) - by * (cx * cx + cy * cy)) / d, uy = (bx * (cx * cx + cy * cy) - cx * (bx * bx + by * by)) / d;
  return { x: a[0] + ux, y: a[1] + uy, r: Math.hypot(ux, uy) };
}

/** pts[i..j] on one circle, turning one way in steps of at most 30 degrees → { sweep } | null. */
function arcOver(p, i, j) {
  const c = circle(p[i], p[(i + j) >> 1], p[j]);
  if (!c || c.r > 1e7) return null;
  let sweep = 0;
  for (let k = i; k <= j; k++) {
    if (Math.abs(Math.hypot(p[k][0] - c.x, p[k][1] - c.y) - c.r) > ARC_TOL) return null;
    if (k === j) break;
    let d = Math.atan2(p[k + 1][1] - c.y, p[k + 1][0] - c.x) - Math.atan2(p[k][1] - c.y, p[k][0] - c.x);
    if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
    if (Math.abs(d) > Math.PI / 6 + 1e-6 || (sweep && d * sweep < 0)) return null;
    sweep += d;
  }
  return Math.abs(sweep) < 2 * Math.PI - 1e-3 ? { sweep } : null;
}

/** A path → polyline vertices [{ x, y, b }]: runs of at least 5 points on one circle become one arc segment (at most half a turn each). */
export function fitArcs(pts, closed) {
  let p = pts;
  if (closed && p.length >= 6) {
    // start at the sharpest corner, so an arc is not cut in two by where the loop happens to begin
    let best = 0, turn = -1;
    for (let i = 0; i < p.length; i++) {
      const a = p[(i - 1 + p.length) % p.length], b = p[i], c = p[(i + 1) % p.length];
      let d = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
      if (d > Math.PI) d = 2 * Math.PI - d;
      if (d > turn + 1e-9) { turn = d; best = i; }
    }
    p = [...p.slice(best), ...p.slice(0, best), p[best]];
  } else if (closed) p = [...p, p[0]];
  const out = [];
  let i = 0;
  while (i < p.length - 1) {
    let j = i + 4, hit = j < p.length ? arcOver(p, i, j) : null;
    if (hit) {
      while (j + 1 < p.length) { const more = arcOver(p, i, j + 1); if (!more || Math.abs(more.sweep) > Math.PI + 1e-6) break; j++; hit = more; }
      out.push({ x: p[i][0], y: p[i][1], b: Math.tan(hit.sweep / 4) });
      i = j;
    } else { out.push({ x: p[i][0], y: p[i][1], b: 0 }); i++; }
  }
  if (!closed) { const l = p[p.length - 1]; out.push({ x: l[0], y: l[1], b: 0 }); }
  return out;
}

/** The sharp edges (over 30 degrees, and open ones) of a mesh seen from above → segments. */
function edgesFromAbove(P, I, out) {
  const id = new Map(), at = [];
  const vid = (k) => {
    const key = Math.round(P[k * 3] * 100) + ',' + Math.round(P[k * 3 + 1] * 100) + ',' + Math.round(P[k * 3 + 2] * 100);
    let n = id.get(key);
    if (n === undefined) { n = at.push(k) - 1; id.set(key, n); }
    return n;
  };
  const edges = new Map();
  for (let t = 0; t < I.length; t += 3) {
    const v = [vid(I[t]), vid(I[t + 1]), vid(I[t + 2])];
    const [a, b, c] = v.map((n) => at[n] * 3);
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz);
    if (!l) continue;
    nx /= l; ny /= l; nz /= l;
    for (let e = 0; e < 3; e++) {
      const x = v[e], y = v[(e + 1) % 3], key = x < y ? x + ':' + y : y + ':' + x;
      const had = edges.get(key);
      if (!had) edges.set(key, { x, y, n: [nx, ny, nz], count: 1, sharp: false });
      else { had.count++; if (had.n[0] * nx + had.n[1] * ny + had.n[2] * nz < Math.cos(Math.PI / 6)) had.sharp = true; }
    }
  }
  for (const e of edges.values()) {
    if (e.count > 1 && !e.sharp) continue;
    const a = at[e.x] * 3, b = at[e.y] * 3;
    if (Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1]) > 0.5) out.push(P[a], P[a + 1], P[b], P[b + 1]);   // vertical edges are seen end on
  }
  return out;
}

// ---- doors -------------------------------------------------------------------------------------------------------------------

/** A door that says it is a single swing: its leaf (a line from the hinge) and the arc it sweeps, else null. */
function doorSwing(f, geo, id, typedBy, layer, mm) {
  const typeId = typedBy.get(id) ?? null;
  const own = f.attr(id, 'OperationType'), typed = typeId !== null ? f.attr(typeId, 'OperationType') : null;
  const op = enumOf(typed) || enumOf(own);
  if (op !== 'SINGLE_SWING_LEFT' && op !== 'SINGLE_SWING_RIGHT') return null;
  const width = f.attr(id, 'OverallWidth'), place = refId(f.attr(id, 'ObjectPlacement'));
  if (!(typeof width === 'number' && width > 0) || place === null) return null;
  const m = geo.g.placement(place);
  const world = (x, y) => [(m[0] * x + m[4] * y + m[12]) * mm, (m[1] * x + m[5] * y + m[13]) * mm];
  const left = op === 'SINGLE_SWING_LEFT', h = left ? 0 : width;
  const hinge = world(h, 0), tip = world(h, width), shut = world(left ? width : 0, 0);
  const r = width * Math.hypot(m[0], m[1]) * mm;
  const a = Math.atan2(shut[1] - hinge[1], shut[0] - hinge[0]), b = Math.atan2(tip[1] - hinge[1], tip[0] - hinge[0]);
  // arcs run counterclockwise from a0 to a1
  const ccw = (shut[0] - hinge[0]) * (tip[1] - hinge[1]) - (shut[1] - hinge[1]) * (tip[0] - hinge[0]) > 0;
  const turn = (v) => (v + 2 * Math.PI) % (2 * Math.PI);
  return [
    { type: 'line', layer, color: null, x1: hinge[0], y1: hinge[1], x2: tip[0], y2: tip[1] },
    { type: 'arc', layer, color: null, cx: hinge[0], cy: hinge[1], r, a0: turn(ccw ? a : b), a1: turn(ccw ? b : a) },
  ];
}

// ---- the plan ------------------------------------------------------------------------------------------------------------------

export async function ifcPlan(bytes, { level = null, elevation = null, cutHeight = 1200, below = true, base = null, manifold = null, onProgress = () => {}, confirmBig = null } = {}) {
  const t0 = now();
  if (manifold) setManifold(manifold);
  const f = openModel(bytes), geo = new Geometry(f);
  geo.tracking = true;
  const mm = geo.g.lengthUnit * 1000;
  const { levels, ofStorey } = levelsOf(f, geo);
  let lv = levels.find((l) => l.name === level) || null, moved = false;
  if (!lv && elevation !== null) { lv = [...levels].sort((a, b) => Math.abs(a.elevation - elevation) - Math.abs(b.elevation - elevation))[0] || null; moved = level !== null && !!lv; }
  if (!lv) lv = levels[0] || null;
  const floor = lv ? lv.elevation : -Infinity;
  const nextUp = lv ? levels.find((l) => l.elevation > lv.elevation + 1) : null;
  const top = nextUp ? nextUp.elevation : floor + 3000;
  const cutZ = (lv ? lv.elevation : 0) + cutHeight;
  const up = parents(f);
  const typedBy = new Map();
  for (const id of f.ofType('IFCRELDEFINESBYTYPE')) { const p = f.params(id), to = refId(p[5]); if (to !== null) for (const r of refIds(p[4])) typedBy.set(r, to); }
  const kinds = kindTable(f.schema);
  const ids = geo.products({ exclude: NOT_DRAWN });

  const entities = [], used = new Set(), byKind = {}, noShape = {};
  let elements = 0, triangles = 0, asked = false, tick = now();
  const addPaths = (segs, layer, cut) => {
    for (const c of chain(segs)) {
      const pts = straighten(c.pts, c.closed);
      if (cut && c.closed && Math.abs(area(pts)) < MIN_AREA_MM2) continue;
      if (pts.length === 2) entities.push({ type: 'line', layer, color: null, x1: pts[0][0], y1: pts[0][1], x2: pts[1][0], y2: pts[1][1] });
      else entities.push({ type: 'poly', layer, color: null, pts: fitArcs(pts, c.closed), closed: c.closed });
      used.add(layer);
    }
  };
  for (let i = 0; i < ids.length; i++) {
    if (now() - tick > 100) { tick = now(); onProgress(i, ids.length); await new Promise((r) => setTimeout(r, 0)); }
    const id = ids[i];
    const storey = storeyOf(f, up, id);
    if (lv && storey !== null && ofStorey.get(storey) !== lv) continue;
    const cls = f.type(id);
    let meshes = [];
    try {
      meshes = geo.pieces(id).map((pc) => {
        const m = geo.mesh(pc.geomId), M = pc.matrix, P = new Float64Array(m.pos.length);
        let zmin = Infinity, zmax = -Infinity;
        for (let k = 0; k < P.length; k += 3) {
          const x = m.pos[k], y = m.pos[k + 1], z = m.pos[k + 2];
          P[k] = (M[0] * x + M[4] * y + M[8] * z + M[12]) * mm;
          P[k + 1] = (M[1] * x + M[5] * y + M[9] * z + M[13]) * mm;
          P[k + 2] = (M[2] * x + M[6] * y + M[10] * z + M[14]) * mm;
          if (P[k + 2] < zmin) zmin = P[k + 2];
          if (P[k + 2] > zmax) zmax = P[k + 2];
        }
        return { P, I: m.idx.slice(), zmin, zmax };
      });
    } catch (e) { geo.note('An element could not be drawn: ' + String(e?.message || e)); }
    geo.sweep();
    const name = f.schema.entity(cls)?.name || cls;
    if (!meshes.length) { if (storey !== null) noShape[name] = (noShape[name] || 0) + 1; continue; }
    const zmin = Math.min(...meshes.map((m) => m.zmin)), zmax = Math.max(...meshes.map((m) => m.zmax));
    if (lv && storey === null && !(zmin < top && zmax > floor)) continue;   // no level of its own: by its height
    for (const m of meshes) triangles += m.I.length / 3;
    if (triangles > BIG_TRIANGLES && confirmBig && !asked) { asked = true; if (!(await confirmBig(triangles))) throw Object.assign(new Error('cancelled'), { code: 'ifc.cancel' }); }
    const kind = kinds.get(cls) || 'Other';
    const crosses = zmin < cutZ && zmax >= cutZ;
    const under = !crosses && below && zmax < cutZ && zmax > floor - LEVEL_SLACK;
    if (!crosses && !under) continue;
    const layer = 'IFC-' + kind + (crosses ? '' : '-below');
    const before = entities.length;
    const swing = crosses && kind === 'Door' ? doorSwing(f, geo, id, typedBy, layer, mm) : null;
    if (swing) { entities.push(...swing); used.add(layer); } else {
      const segs = [];
      // each piece is its own solid
      for (const m of meshes) {
        segs.length = 0;
        if (crosses) { cutSegments(m.P, m.I, cutZ, segs); addPaths(segs, layer, true); }
        else { edgesFromAbove(m.P, m.I, segs); addPaths(segs, layer, false); }
      }
    }
    if (entities.length > before) { elements++; byKind[kind] = (byKind[kind] || 0) + 1; }
  }
  onProgress(ids.length, ids.length);

  const colors = new Map(KINDS.map(([k, c]) => [k, c]));
  const layers = [...used].sort().map((name) => {
    const under = name.endsWith('-below');
    return { name, color: colors.get(name.slice(4).replace(/-below$/, '')), linetype: 'Continuous', lineweight: under ? 9 : 35 };
  });
  // where the linework is: its corner is the block's base when the person wants it at the picked point
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of entities) for (const p of e.type === 'poly' ? e.pts : e.type === 'line' ? [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }] : [{ x: e.cx - e.r, y: e.cy - e.r }, { x: e.cx + e.r, y: e.cy + e.r }]) {
    if (p.x < x0) x0 = p.x; if (p.y < y0) y0 = p.y; if (p.x > x1) x1 = p.x; if (p.y > y1) y1 = p.y;
  }
  const bounds = entities.length ? { x0, y0, x1, y1 } : null;
  const report = {
    level: lv?.name ?? '', levelMoved: moved, elements, byKind, noShape, triangles, bounds,
    openings: hasManifold() || !f.ofType('IFCRELVOIDSELEMENT').length,
    notes: [...geo.notes].map(([s, n]) => (n > 1 ? s + ' (' + n + ')' : s)).slice(0, 20),
    seconds: (now() - t0) / 1000,
  };
  return { entities, layers, blocks: [], meta: { units: 'millimeters', insbase: base || { x: 0, y: 0 } }, levelElevation: lv?.elevation ?? 0, report };
}
