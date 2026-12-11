/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — the words a person sees go through t() in svgin-cmd.js. */
/**
 * svgin.js — an SVG drawing as CadCraft objects (MW.310, SVGIN). DOM-free. svgread.js reads the file as curves; this turns them into objects you can edit:
 * lines and circular arcs that run on from each other become one polyline (arcs as bulges), a full circle a circle, a lone arc an arc, an
 * ellipse or an elliptical arc an ellipse, a Bezier curve a spline (degree 3, or 2 for a quadratic) on its own control points, and a fill a
 * solid hatch. The color of the object is the stroke's (the fill's when there is no stroke); black and white become color 7.
 *
 *   sizeOf(data, mmPerUnit) → { w, h } the file's size in drawing units
 *   scaleFor({ width, scale }, data, mmPerUnit) → drawing units per mm of the file
 *   buildObjects(data, { k, at, layers, byDefaultLayer }) → { objects: [entity…], layerNames: [...], counts: { poly, line, circle, arc, ellipse, spline, hatch } }
 *   placeSvg(doc, data, opts) → { ids, counts, blockName? }      one undo step; loose objects, or one block (opts.block = a name) and its reference
 */
import { cvSpline } from './spline.js';
import { ellAt, bezAt } from './svgread.js';

const TAU = Math.PI * 2;
const near = (a, b, t) => Math.abs(a[0] - b[0]) <= t && Math.abs(a[1] - b[1]) <= t;
const MAX_LOOP = 4000;

export const sizeOf = (data, mmPerUnit = 1) => ({ w: data.size.w / mmPerUnit, h: data.size.h / mmPerUnit });
/** Drawing units per mm of the file: from a typed width (in drawing units), or a typed scale (1 = the file's own size), else the file's own size. */
export function scaleFor({ width = null, scale = null } = {}, data, mmPerUnit = 1) {
  if (width !== null && width !== undefined) { if (!(width > 0) || !Number.isFinite(width)) return null; return width / data.size.w; }
  if (scale !== null && scale !== undefined) { if (!(scale > 0) || !Number.isFinite(scale)) return null; return scale / mmPerUnit; }
  return 1 / mmPerUnit;
}

const colorOf = (c) => (c === null || c === undefined ? null : c === '#000000' || c === '#ffffff' ? 7 : c);

// a curve's ends
const startOf = (q) => (q.k === 'line' ? q.a : q.k === 'bez' ? q.P[0] : ellAt(q, q.t0));
const endOf = (q) => (q.k === 'line' ? q.b : q.k === 'bez' ? q.P[q.P.length - 1] : ellAt(q, q.t1));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
/** Is the ellipse piece a circle's? → { r, ccw } | null. */
function circleOf(q) {
  const lu = Math.hypot(q.u[0], q.u[1]), lv = Math.hypot(q.v[0], q.v[1]);
  if (!(lu > 0) || Math.abs(lu - lv) > 1e-9 * lu || Math.abs(dot(q.u, q.v)) > 1e-9 * lu * lu) return null;
  return { r: lu, ccw: cross(q.u, q.v) > 0 };
}
/** The polyline bulge of a circular arc piece, from its start to its end (the sweep seen in the drawing: ccw is positive). */
function bulgeOf(q, c) {
  const sweep = (q.t1 - q.t0) * (c.ccw ? 1 : -1);
  return Math.tan(sweep / 4);
}

/** Group a run of curves that start where the last one ended. */
function runsOf(curves, tol) {
  const runs = [];
  for (const q of curves) {
    const run = runs[runs.length - 1];
    if (run && near(endOf(run[run.length - 1]), startOf(q), tol)) run.push(q); else runs.push([q]);
  }
  return runs;
}

/** An ellipse piece as a CadCraft ellipse entity: major axis, ratio, parameter range counted from the major axis, counter-clockwise. */
function ellipseEntity(q) {
  const uu = dot(q.u, q.u), vv = dot(q.v, q.v), uv = dot(q.u, q.v);
  const ts = 0.5 * Math.atan2(2 * uv, uu - vv);
  const major = [q.u[0] * Math.cos(ts) + q.v[0] * Math.sin(ts), q.u[1] * Math.cos(ts) + q.v[1] * Math.sin(ts)];
  const minor = [-q.u[0] * Math.sin(ts) + q.v[0] * Math.cos(ts), -q.u[1] * Math.sin(ts) + q.v[1] * Math.cos(ts)];
  let lm = Math.hypot(major[0], major[1]), ln = Math.hypot(minor[0], minor[1]);
  let mx = major[0], my = major[1], t0 = q.t0 - ts, t1 = q.t1 - ts;
  if (ln > lm) { // the "major" found is the short one: turn a quarter
    mx = minor[0]; my = minor[1]; [lm, ln] = [ln, lm]; t0 += Math.PI / 2; t1 += Math.PI / 2;
    // (minor of the swapped frame = -old major)
    if (cross(minor, [-major[0], -major[1]]) < 0) { const a = -t1, b = -t0; t0 = a; t1 = b; }
  } else if (cross(major, minor) < 0) { const a = -t1, b = -t0; t0 = a; t1 = b; }
  const full = Math.abs(q.t1 - q.t0 - TAU) < 1e-9;
  return { type: 'ellipse', cx: q.c[0], cy: q.c[1], mx, my, ratio: Math.min(1, Math.max(1e-6, ln / lm)), t0: full ? 0 : t0, t1: full ? TAU : t1 };
}

/** A curve flattened to points (for fills). */
function flatten(q, out) {
  if (q.k === 'line') { out.push(q.b); return; }
  const n = q.k === 'bez' ? 24 : Math.max(4, Math.ceil(Math.abs(q.t1 - q.t0) / (Math.PI / 24)));
  for (let i = 1; i <= n; i++) out.push(q.k === 'bez' ? bezAt(q.P, i / n) : ellAt(q, q.t0 + ((q.t1 - q.t0) * i) / n));
}

/** The objects for one item of the file (one drawing element) in the file's mm → mapped by `m` ([x, y] → [x, y]). */
export function buildObjects(data, { k = 1, at = { x: 0, y: 0 }, layers = false, defaultLayer = '0' } = {}) {
  const P = (p) => ({ x: at.x + p[0] * k, y: at.y + p[1] * k });
  const counts = { poly: 0, line: 0, circle: 0, arc: 0, ellipse: 0, spline: 0, hatch: 0 };
  const objects = [], layerNames = new Set();
  const tol = 1e-7 * Math.max(data.size.w, data.size.h, 1e-9);
  for (const it of data.items) {
    const layer = layers && it.layer ? it.layer : defaultLayer;
    if (layers && it.layer) layerNames.add(it.layer);
    const color = colorOf(it.stroke !== null ? it.stroke : it.fill);
    const base = { layer, color };
    const add = (e, kind) => { objects.push({ ...e, ...base }); counts[kind]++; };
    for (const run of runsOf(it.curves, tol)) {
      const simple = run.every((q) => q.k === 'line' || (q.k === 'ell' && circleOf(q) && Math.abs(q.t1 - q.t0 - TAU) > 1e-9));
      if (run.length === 1 && run[0].k === 'ell') {
        const q = run[0], c = circleOf(q), full = Math.abs(q.t1 - q.t0 - TAU) < 1e-9;
        if (c && full) { const o = P(q.c); add({ type: 'circle', cx: o.x, cy: o.y, r: c.r * k }, 'circle'); continue; }
        if (c) {   // a lone circular arc, counter-clockwise from its start to its end as drawn
          const o = P(q.c), a0 = Math.atan2(q.u[1] * Math.cos(q.t0) + q.v[1] * Math.sin(q.t0), q.u[0] * Math.cos(q.t0) + q.v[0] * Math.sin(q.t0)), a1 = Math.atan2(q.u[1] * Math.cos(q.t1) + q.v[1] * Math.sin(q.t1), q.u[0] * Math.cos(q.t1) + q.v[0] * Math.sin(q.t1));
          const turn = (x) => ((x % TAU) + TAU) % TAU;   // 0 to 2 pi, counter-clockwise from a0 to a1
          add({ type: 'arc', cx: o.x, cy: o.y, r: c.r * k, a0: turn(c.ccw ? a0 : a1), a1: turn(c.ccw ? a1 : a0) }, 'arc');
          continue;
        }
        const e = ellipseEntity(q), o = P(q.c);
        add({ ...e, cx: o.x, cy: o.y, mx: e.mx * k, my: e.my * k }, 'ellipse');
        continue;
      }
      if (simple && run.length >= 1 && !(run.length === 1 && run[0].k === 'line')) {
        const pts = [];
        run.forEach((q, i) => { const s = P(startOf(q)); pts.push({ x: s.x, y: s.y, b: q.k === 'ell' ? bulgeOf(q, circleOf(q)) : 0 }); if (i === run.length - 1) { const e = P(endOf(q)); pts.push({ x: e.x, y: e.y, b: 0 }); } });
        const closed = pts.length > 2 && near([pts[0].x, pts[0].y], [pts[pts.length - 1].x, pts[pts.length - 1].y], tol * k * 10);
        if (closed) pts.pop();
        add({ type: 'poly', closed, pts }, 'poly');
        continue;
      }
      if (run.every((q) => q.k === 'line')) {   // one line, or a run of lines
        if (run.length === 1) { const a = P(run[0].a), b = P(run[0].b); add({ type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y }, 'line'); continue; }
      }
      for (const q of run) {   // curves of other kinds, one object each
        if (q.k === 'line') { const a = P(q.a), b = P(q.b); add({ type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y }, 'line'); }
        else if (q.k === 'bez') { const s = cvSpline(q.P.map((p) => P(p)), { degree: q.P.length - 1 }); if (s) add(s, 'spline'); }
        else { const c = circleOf(q), o = P(q.c); if (c) add({ type: Math.abs(q.t1 - q.t0 - TAU) < 1e-9 ? 'circle' : 'arc', cx: o.x, cy: o.y, r: c.r * k, ...(Math.abs(q.t1 - q.t0 - TAU) < 1e-9 ? {} : { a0: 0, a1: 0 }) }, 'arc'); else { const e = ellipseEntity(q); add({ ...e, cx: o.x, cy: o.y, mx: e.mx * k, my: e.my * k }, 'ellipse'); } }
      }
    }
    if (it.fill !== null) {   // a fill: a solid hatch of the closed pieces of the shape
      const loops = [];
      for (const run of runsOf(it.curves, tol)) {
        const pts = [startOf(run[0])];
        for (const q of run) flatten(q, pts);
        if (pts.length < 3) continue;
        const pp = pts.slice(0, MAX_LOOP).map(P), flat = [];
        for (const p of pp) flat.push(p.x, p.y);
        loops.push(flat);
      }
      if (loops.length) { objects.push({ type: 'hatch', loops, solid: true, layer, color: colorOf(it.fill) }); counts.hatch++; }
    }
  }
  return { objects, layerNames: [...layerNames], counts };
}

const cleanBlockName = (s) => String(s ?? '').replace(/\.[^.]+$/, '').replace(/[<>/\\":;?*|=`\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'SVG';

/** Place the drawing: loose objects or one block; layers for the file's groups when asked. One undo step. → { ids, counts, blockName? } */
export function placeSvg(doc, data, { k = 1, at = { x: 0, y: 0 }, layers = false, block = null, style = {} } = {}) {
  const cur = doc.current?.layer || '0';
  const local = block !== null;
  const built = buildObjects(data, { k, at: local ? { x: 0, y: 0 } : at, layers, defaultLayer: local ? '0' : cur });
  return doc.change('SVGIN', () => {
    const s = doc.layerState(), have = new Set([...doc.layers.keys()].map((n) => n.toLowerCase()));
    let made = false;
    for (const n of built.layerNames) if (!have.has(n.toLowerCase())) { s.list.push({ name: n, color: 7, linetype: 'Continuous', lineweight: -3, on: true, frozen: false, locked: false, plot: true }); have.add(n.toLowerCase()); made = true; }
    if (made) doc.setLayerState(s);
    const find = (n) => [...doc.layers.keys()].find((x) => x.toLowerCase() === String(n).toLowerCase()) || n;
    const objs = built.objects.map((o) => ({ ...style, ...o, layer: o.layer === '0' || !o.layer ? o.layer : find(o.layer) }));
    if (!local) return { ids: objs.map((o) => doc.add(o).id), counts: built.counts };
    let name = cleanBlockName(block), n = 1;
    while (doc.blocks.has(name)) name = cleanBlockName(block) + '-' + (++n);
    doc.defineBlock({ name, base: { x: 0, y: 0 }, entities: objs.map((o) => { const c = { ...o }; delete c.id; return c; }) });
    const ref = doc.add({ type: 'insert', layer: cur, block: name, x: at.x, y: at.y, sx: 1, sy: 1, rot: 0, ...(doc.currentStyle ? doc.currentStyle() : {}) });
    return { ids: [ref.id], counts: built.counts, blockName: name };
  });
}
export { cleanBlockName };
