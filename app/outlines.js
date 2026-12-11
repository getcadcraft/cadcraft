/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — shape and field keys are read by code; the words a person sees go through t() in outlines-cmd.js. */
/**
 * outlines.js — ready outlines (MW.307): a star, heart, arrow, gear outline, slot, cross, ring and tag as closed polylines drawn from typed
 * sizes, with the sharp corners rounded to a typed radius. Pure functions of their sizes (no DOM, no document); 64-bit maths.
 *
 *   SHAPES                       the list: { id, fields: [{ key, kind: 'len' | 'int', def (in mm) }], rounds: bool }
 *   defaults(id, mm)             the starting sizes in drawing units (mm = millimeters per drawing unit)
 *   build(id, sizes, radius)     → { ok: true, loops: [[{ x, y, b }…], …], width, height, rounded }   centered on (0, 0); the first loop is the outline,
 *                                  a second one (ring, tag hole) is the hole; b = the polyline bulge to the next point (arcs are exact)
 *                                → { ok: false, code, vars } when a size does not make a shape or the radius is too large for it
 *                                  (vars.max = the largest radius that fits, for code 'radius')
 *   roundPolygon(pts, r)         → { ok, pts } | { ok: false, code: 'radius', max }  the straight corners of a polygon, each replaced by a tangent arc
 */
const TAU = Math.PI * 2;
const EPS = 1e-9;

export const SHAPES = [
  { id: 'star', rounds: true, fields: [{ key: 'points', kind: 'int', def: 5 }, { key: 'outer', kind: 'len', def: 60 }, { key: 'inner', kind: 'len', def: 24 }] },
  { id: 'heart', rounds: true, fields: [{ key: 'width', kind: 'len', def: 60 }, { key: 'height', kind: 'len', def: 54 }] },
  { id: 'arrow', rounds: true, fields: [{ key: 'length', kind: 'len', def: 100 }, { key: 'headWidth', kind: 'len', def: 50 }, { key: 'headLength', kind: 'len', def: 40 }, { key: 'shaftWidth', kind: 'len', def: 20 }] },
  { id: 'gear', rounds: true, fields: [{ key: 'teeth', kind: 'int', def: 12 }, { key: 'outer', kind: 'len', def: 60 }, { key: 'root', kind: 'len', def: 48 }] },
  { id: 'slot', rounds: false, fields: [{ key: 'length', kind: 'len', def: 60 }, { key: 'width', kind: 'len', def: 20 }] },
  { id: 'cross', rounds: true, fields: [{ key: 'size', kind: 'len', def: 60 }, { key: 'arm', kind: 'len', def: 20 }] },
  { id: 'ring', rounds: false, fields: [{ key: 'outer', kind: 'len', def: 60 }, { key: 'inner', kind: 'len', def: 40 }] },
  { id: 'tag', rounds: true, fields: [{ key: 'width', kind: 'len', def: 80 }, { key: 'height', kind: 'len', def: 40 }, { key: 'cut', kind: 'len', def: 12 }, { key: 'hole', kind: 'len', def: 8 }, { key: 'inset', kind: 'len', def: 14 }] },
];
export const shapeOf = (id) => SHAPES.find((s) => s.id === id) || null;

/** The starting sizes in drawing units (round numbers in millimeters, scaled to inches and the like). */
export function defaults(id, mm = 1) {
  const s = shapeOf(id), out = {};
  if (!s) return out;
  const k = mm > 0 ? 1 / mm : 1;
  for (const f of s.fields) out[f.key] = f.kind === 'int' ? f.def : Math.round(f.def * k * 1e4) / 1e4;
  return out;
}

const fail = (code, vars = {}) => ({ ok: false, code, vars });
const pos = (v) => Number.isFinite(v) && v > 0;
const P = (x, y) => ({ x, y, b: 0 });

/**
 * Round the straight corners of a closed polygon with tangent arcs of radius r. Each corner needs a tangent length of r·tan(turn / 2) on
 * both of its sides; two neighbors together must fit on the edge between them, or the radius is refused with the largest one that fits.
 */
export function roundPolygon(pts, r) {
  const n = pts.length;
  if (!(r > 0)) return { ok: true, pts: pts.map((p) => ({ x: p.x, y: p.y, b: 0 })) };
  const turn = [], len = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], p = pts[i], b = pts[(i + 1) % n];
    const ax = p.x - a.x, ay = p.y - a.y, bx = b.x - p.x, by = b.y - p.y;
    turn.push(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));   // signed turn: > 0 turns left
    len.push(Math.hypot(bx, by));                                  // edge i → i + 1
  }
  const m = turn.map((d) => (Math.abs(d) < EPS ? 0 : Math.tan(Math.abs(d) / 2)));
  let max = Infinity;
  for (let i = 0; i < n; i++) { const s = m[i] + m[(i + 1) % n]; if (s > EPS) max = Math.min(max, len[i] / s); }
  if (r > max * (1 + 1e-9)) return { ok: false, code: 'radius', max };
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], p = pts[i], b = pts[(i + 1) % n];
    if (m[i] === 0) { out.push(P(p.x, p.y)); continue; }
    const t = r * m[i], la = Math.hypot(p.x - a.x, p.y - a.y), lb = Math.hypot(b.x - p.x, b.y - p.y);
    const s = { x: p.x - ((p.x - a.x) / la) * t, y: p.y - ((p.y - a.y) / la) * t };
    const e = { x: p.x + ((b.x - p.x) / lb) * t, y: p.y + ((b.y - p.y) / lb) * t };
    out.push({ x: s.x, y: s.y, b: Math.sign(turn[i]) * Math.tan(Math.abs(turn[i]) / 4) }, P(e.x, e.y));
  }
  // two neighbors that share the whole edge between them leave a zero-length straight piece: drop it
  let scale = 0; for (const p of pts) scale = Math.max(scale, Math.abs(p.x), Math.abs(p.y));
  const tiny = 1e-9 * Math.max(scale, 1e-12), keep = out.filter((p, i) => !(p.b === 0 && Math.hypot(out[(i + 1) % out.length].x - p.x, out[(i + 1) % out.length].y - p.y) <= tiny));
  return { ok: true, pts: keep };
}

const circle = (cx, cy, r) => [{ x: cx + r, y: cy, b: 1 }, { x: cx - r, y: cy, b: 1 }];
function bounds(pts) {   // of the straight points (arcs of a rounded polygon stay inside; a circle / slot is measured by its sizes)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  return { width: x1 - x0, height: y1 - y0 };
}
const polygonShape = (poly, r, extra = []) => {
  const got = roundPolygon(poly, r);
  if (!got.ok) return fail(got.code, { max: got.max });
  return { ok: true, loops: [got.pts, ...extra], ...bounds(poly), rounded: r > 0 };
};
const distToSeg = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

function heart(w, h, f) {
  const r = w / 4, y0 = -h / 2, yc = y0 + (h - r), tl = h - r;   // tip (0, y0); lobe centers (±r, yc), radius r; tl = the straight tangent from the tip
  if (!(tl > 0)) return fail('heartshape');
  const d = Math.hypot(r, tl), a0 = Math.atan2(-tl, -r), ph = Math.acos(r / d);
  // the tangent point on the right lobe, on its outside (the candidate with the larger x)
  const al = [a0 + ph, a0 - ph].reduce((m, x) => (Math.cos(x) > Math.cos(m) ? x : m));
  const Pr = { x: r + r * Math.cos(al), y: yc + r * Math.sin(al) }, Pl = { x: -Pr.x, y: Pr.y };
  const ux = Pr.x / tl, uy = (Pr.y - y0) / tl;                    // the right side's direction from the tip; the left one is (-ux, uy)
  const theta = Math.acos(Math.max(-1, Math.min(1, uy * uy - ux * ux)));   // the tip's inside angle
  const maxTip = tl * Math.tan(theta / 2), max = Math.min(maxTip, r);
  if (f > max * (1 + 1e-9)) return fail('radius', { max });
  const pts = [];
  if (f > 0) {
    const tt = f / Math.tan(theta / 2), root = Math.sqrt(f * f + 2 * r * f), beta = Math.atan2(root, r);
    const tr = { x: r - r * Math.cos(beta), y: yc + r * Math.sin(beta) };
    pts.push({ x: -ux * tt, y: y0 + uy * tt, b: Math.tan((Math.PI - theta) / 4) }, P(ux * tt, y0 + uy * tt),
      { x: Pr.x, y: Pr.y, b: Math.tan((Math.PI - beta - al) / 4) }, { x: tr.x, y: tr.y, b: -Math.tan((Math.PI - 2 * beta) / 4) },
      { x: -tr.x, y: tr.y, b: Math.tan((Math.PI - al - beta) / 4) }, P(Pl.x, Pl.y));
  } else {
    pts.push(P(0, y0), { x: Pr.x, y: Pr.y, b: Math.tan((Math.PI - al) / 4) }, { x: 0, y: yc, b: Math.tan((Math.PI - al) / 4) }, P(Pl.x, Pl.y));
  }
  return { ok: true, loops: [pts], width: w, height: h, rounded: f > 0 };
}

export function build(id, s, radius = 0) {
  const f = Number.isFinite(radius) && radius > 0 ? radius : 0;
  if (!(radius === 0 || radius === undefined || (Number.isFinite(radius) && radius >= 0))) return fail('number');
  switch (id) {
    case 'star': {
      const n = Math.round(s.points);
      if (!(n >= 3 && n <= 60) || n !== s.points) return fail('points', { min: 3, max: 60 });
      if (!pos(s.outer) || !pos(s.inner)) return fail('number');
      if (!(s.inner < s.outer)) return fail('starinner');
      const poly = [];
      for (let i = 0; i < 2 * n; i++) { const a = Math.PI / 2 + (i * Math.PI) / n, R = (i % 2 ? s.inner : s.outer) / 2; poly.push(P(R * Math.cos(a), R * Math.sin(a))); }
      return polygonShape(poly, f);
    }
    case 'heart': {
      if (!pos(s.width) || !pos(s.height)) return fail('number');
      return heart(s.width, s.height, f);
    }
    case 'arrow': {
      const { length: L, headWidth: hw, headLength: hl, shaftWidth: sw } = s;
      if (![L, hw, hl, sw].every(pos)) return fail('number');
      if (!(hl < L)) return fail('arrowhead');
      if (!(sw < hw)) return fail('arrowshaft');
      const x = L / 2;
      return polygonShape([P(x, 0), P(x - hl, hw / 2), P(x - hl, sw / 2), P(-x, sw / 2), P(-x, -sw / 2), P(x - hl, -sw / 2), P(x - hl, -hw / 2)], f);
    }
    case 'gear': {
      const n = Math.round(s.teeth);
      if (!(n >= 3 && n <= 200) || n !== s.teeth) return fail('teeth', { min: 3, max: 200 });
      if (!pos(s.outer) || !pos(s.root)) return fail('number');
      if (!(s.root < s.outer)) return fail('gearroot');
      const ro = s.outer / 2, rr = s.root / 2, pitch = TAU / n, poly = [];
      for (let i = 0; i < n; i++) {
        const c = Math.PI / 2 + i * pitch;
        for (const [R, k] of [[rr, -0.25], [ro, -0.125], [ro, 0.125], [rr, 0.25]]) poly.push(P(R * Math.cos(c + k * pitch), R * Math.sin(c + k * pitch)));
      }
      return polygonShape(poly, f);
    }
    case 'slot': {
      const { length: L, width: w } = s;
      if (![L, w].every(pos)) return fail('number');
      if (!(L > w)) return fail('slotlen');
      const a = L / 2 - w / 2, h = w / 2;
      return { ok: true, loops: [[{ x: -a, y: -h, b: 0 }, { x: a, y: -h, b: 1 }, { x: a, y: h, b: 0 }, { x: -a, y: h, b: 1 }]], width: L, height: w, rounded: false };
    }
    case 'cross': {
      const { size: S, arm: a } = s;
      if (![S, a].every(pos)) return fail('number');
      if (!(a < S)) return fail('crossarm');
      const o = S / 2, i = a / 2;
      return polygonShape([P(i, -o), P(i, -i), P(o, -i), P(o, i), P(i, i), P(i, o), P(-i, o), P(-i, i), P(-o, i), P(-o, -i), P(-i, -i), P(-i, -o)], f);
    }
    case 'ring': {
      if (!pos(s.outer) || !pos(s.inner)) return fail('number');
      if (!(s.inner < s.outer)) return fail('ringinner');
      return { ok: true, loops: [circle(0, 0, s.outer / 2), circle(0, 0, s.inner / 2)], width: s.outer, height: s.outer, rounded: false };
    }
    case 'tag': {
      const { width: w, height: h, cut: c, hole: d, inset: ins } = s;
      if (![w, h].every(pos) || !(Number.isFinite(c) && c >= 0) || !(Number.isFinite(d) && d >= 0) || !(Number.isFinite(ins) && ins >= 0)) return fail('number');
      if (!(c < h / 2) || !(c < w)) return fail('tagcut');
      const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
      const poly = c > 0 ? [P(x0 + c, y0), P(x1, y0), P(x1, y1), P(x0 + c, y1), P(x0, y1 - c), P(x0, y0 + c)] : [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)];
      let hole = [];
      if (d > 0) {
        const hc = { x: x0 + ins, y: 0 };
        if (!(hc.x + d / 2 < x1)) return fail('taghole');
        for (let i = 0; i < poly.length; i++) if (distToSeg(hc, poly[i], poly[(i + 1) % poly.length]) < d / 2 - EPS) return fail('taghole');
        hole = [circle(hc.x, hc.y, d / 2)];
      }
      return polygonShape(poly, f, hole);
    }
    default: return fail('shape');
  }
}

/** A loop sampled into straight pieces for a preview: `per` points on each arc. */
export function sample(loop, per = 24) {
  const out = [], n = loop.length;
  for (let i = 0; i < n; i++) {
    const a = loop[i], b = loop[(i + 1) % n];
    out.push({ x: a.x, y: a.y });
    if (!a.b) continue;
    const dx = b.x - a.x, dy = b.y - a.y, chord = Math.hypot(dx, dy), th = 4 * Math.atan(a.b);
    if (!(chord > 0)) continue;
    const R = chord / (2 * Math.sin(Math.abs(th) / 2)), sg = Math.sign(th), hh = R * Math.cos(th / 2);
    const cx = (a.x + b.x) / 2 - sg * (dy / chord) * hh, cy = (a.y + b.y) / 2 + sg * (dx / chord) * hh, a0 = Math.atan2(a.y - cy, a.x - cx);
    const k = Math.max(2, Math.ceil((per * Math.abs(th)) / Math.PI));
    for (let j = 1; j < k; j++) out.push({ x: cx + R * Math.cos(a0 + (th * j) / k), y: cy + R * Math.sin(a0 + (th * j) / k) });
  }
  return out;
}
