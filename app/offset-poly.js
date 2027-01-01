/* SPDX-License-Identifier: Apache-2.0 */
/**
 * offset-poly.js — OFFSET of a polyline where the plain copy (geom.offsetEntity: every segment moved over, neighbours joined) is not a parallel curve:
 * a shape narrower than twice the distance, a notch or a rounded corner the distance swallows, a corner between a line and an arc. DOM-free.
 *
 *   offsetPolys(e, d, side, gapType, plain)  → the parallel polylines d away from e on the side of the point `side`: one, several (a shape that falls
 *                                              apart at its neck), or none (nothing is that far inside). plain(sidePoint, polyline, gapType) = the plain
 *                                              copy, used as it is whenever it is right; gapType: OFFSETGAPTYPE (0 extend, 1 fillet, 2 chamfer)
 *   sideOf(e, q)                             → 1 when q lies to the left of the polyline's direction, -1 to the right
 *
 * How: move every segment over, join the ones that come apart, cut them all where they cross, drop every piece nearer to the polyline than d, and
 * chain what is left. A corner that is cut off (gapType 2) is worked out as an arc and drawn as its chord, so a neighbour that swallows part of it is met. A polyline that crosses or touches itself has no one side, and with more than LIMIT segments this takes long (the work grows
 * with the square of the count): both get the plain copy, as does one whose pieces do not close.
 */
import { TAU, dist, normAngle, polyPrims, primPoint, primParam, primLength, primBounds, distToPrim, intersect, offsetEntity } from './geom.js';

export const LIMIT = 2000;
const ends = (p) => (p.k === 'A' && p.rev ? [primPoint(p, 1), primPoint(p, 0)] : [primPoint(p, 0), primPoint(p, 1)]);
/** The direction of travel at the start or the end of a primitive (a unit vector). */
function heading(p, atEnd) {
  if (p.k === 'L') { const L = primLength(p); return { x: (p.x2 - p.x1) / L, y: (p.y2 - p.y1) / L }; }
  const a = (atEnd !== !!p.rev) ? p.a1 : p.a0, s = p.rev ? -1 : 1;
  return { x: -Math.sin(a) * s, y: Math.cos(a) * s };
}
const cross = (u, v) => u.x * v.y - u.y * v.x, dot = (u, v) => u.x * v.x + u.y * v.y;
const segmentsOf = (e, tiny) => polyPrims(e).filter((p) => primLength(p) > tiny);
const meet = (a, b, pad) => a.minX <= b.maxX + pad && a.maxX >= b.minX - pad && a.minY <= b.maxY + pad && a.maxY >= b.minY - pad;
const around = (q) => ({ minX: q.x, maxX: q.x, minY: q.y, maxY: q.y });

/** The outline as points close enough to tell which way round it goes. */
function flat(ps) {
  const out = [];
  for (const p of ps) { const n = p.k === 'L' ? 1 : Math.max(4, Math.ceil((p.a1 - p.a0) / TAU * 180)); for (let i = 0; i < n; i++) out.push(primPoint(p, p.rev ? 1 - i / n : i / n)); }
  return out;
}
/** Twice the area the points go round, positive when they go counterclockwise. */
const turning = (f) => { let a = 0; for (let i = 0; i < f.length; i++) a += cross(f[i], f[(i + 1) % f.length]); return a; };
/** Is q inside these primitives, one closed outline? Arcs count as arcs: as chords, a point just inside one would be outside. */
function within(q, ps) {
  let inside = false, y = ends(ps[ps.length - 1])[1].y;
  // one rising or falling piece from y to `to`, at x(q.y): each starts on the y where the last one stopped, so none is missed or counted twice
  const pass = (to, x) => { if ((y > q.y) !== (to > q.y) && q.x < x()) inside = !inside; y = to; };
  for (const p of ps) {
    const to = ends(p)[1].y;
    if (p.k === 'L') { const from = y; pass(to, () => (to === from ? p.x1 : p.x1 + (p.x2 - p.x1) * (q.y - from) / (to - from))); continue; }
    const turns = [];   // where the arc is at its highest or lowest
    for (let k = Math.ceil((p.a0 / Math.PI) - 0.5); (k + 0.5) * Math.PI < p.a1; k++) if ((k + 0.5) * Math.PI > p.a0) turns.push((k + 0.5) * Math.PI);
    const stops = [p.a0, ...turns, p.a1]; if (p.rev) stops.reverse();
    for (let i = 1; i < stops.length; i++) {
      const right = Math.cos((stops[i - 1] + stops[i]) / 2) > 0 ? 1 : -1;
      pass(i === stops.length - 1 ? to : p.cy + p.r * Math.sign(Math.sin(stops[i])), () => p.cx + right * Math.sqrt(Math.max(0, p.r * p.r - (q.y - p.cy) ** 2)));
    }
  }
  return inside;
}
export function sideOf(e, q, ps = polyPrims(e)) {
  if (e.closed) { const a = turning(flat(ps)); if (Math.abs(a) > 0) return within(q, ps) === a > 0 ? 1 : -1; }
  let best = 0, bd = Infinity;
  ps.forEach((p, i) => { const k = distToPrim(p, q); if (k < bd - 1e-12) { bd = k; best = i; } });
  const p = ps[best], near = primPoint(p, primParam(p, q)), [, end] = ends(p), next = ps[best + 1];
  if (next && dist(near, end) < 1e-9 * Math.max(1, bd)) {   // past a corner: outside is the side the path turns away from
    const z = cross(heading(p, true), heading(next, false));
    if (Math.abs(z) > 1e-12) return z > 0 ? -1 : 1;
  }
  if (p.k === 'L') return cross({ x: p.x2 - p.x1, y: p.y2 - p.y1 }, { x: q.x - p.x1, y: q.y - p.y1 }) > 0 ? 1 : -1;
  return (dist(q, { x: p.cx, y: p.cy }) < p.r) === !p.rev ? 1 : -1;
}

/** Is the plain copy a parallel curve: no point nearer than d, every arc and line d away from its own (`from`: a line may be longer than that, to a
 *  sharp corner), and no crossing of its own? Bulges rounded to four
 *  decimals turn a smooth corner by a few ten-thousandths, and the plain copy is as far off: that is no fault. */
function isParallel(R, src, boxes, d, tol, from) {
  const ps = polyPrims(R), off = Math.max(tol, d * 3e-4);
  for (const p of ps) {
    if (primLength(p) < tol) return false;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const q = primPoint(p, t);
      if (nearer(q, src, boxes, d - off)) return false;
      if ((p.k === 'A' || !from) && !nearer(q, src, boxes, d + off)) return false;
    }
  }
  if (from && (from.length !== ps.length || from.some((p, i) => p.k === 'L' && ends(ps[i]).some((q) => Math.abs(cross(heading(p), { x: q.x - p.x1, y: q.y - p.y1 })) > d + off)))) return false;
  return !crosses(ps, tol);
}
/** Each pair of primitives whose boxes meet: test(i, j), until it says true. → did it? */
function anyPair(ps, pad, test) {
  const bs = ps.map((p) => primBounds(p)), order = ps.map((_, i) => i).sort((a, b) => bs[a].minX - bs[b].minX);
  for (let i = 0; i < order.length; i++) {
    const a = order[i];
    for (let j = i + 1; j < order.length && bs[order[j]].minX <= bs[a].maxX + pad; j++) if (meet(bs[a], bs[order[j]], pad) && test(a, order[j])) return true;
  }
  return false;
}
/** Do any of these connected primitives meet anywhere but at the ends they share? */
function crosses(ps, tol) {
  return anyPair(ps, tol, (a, b) => {
    const pa = ps[a], pb = ps[b], [a0, a1] = ends(pa), [b0, b1] = ends(pb), joints = [[a1, b0, pa, pb], [b1, a0, pb, pa]].filter(([x, y]) => dist(x, y) < tol);
    // where an arc runs smoothly into its neighbour the computed crossing may lie a little beside the joint
    const r = Math.max(pa.r || 0, pb.r || 0), slack = ([, , p, q]) => (r && Math.abs(cross(heading(p, true), heading(q, false))) < 0.01 ? Math.max(10 * tol, Math.sqrt(r * tol)) : 10 * tol);
    return intersect(pa, pb).some((x) => !joints.some((y) => dist(x, y[0]) < slack(y)));
  });
}
/** Is q nearer than d to any of the primitives? */
function nearer(q, src, boxes, d) {
  const b = around(q);
  for (let i = 0; i < src.length; i++) if (meet(boxes[i], b, d) && distToPrim(src[i], q) < d) return true;
  return false;
}

const copies = new WeakMap();   // polyline → { crossing, its last answers }: the pointer asks for the same ones at every move, and Both for two
const fresh = (list) => list.map(({ frame, curve, ...x }) => ({ ...x, pts: x.pts.map((p) => ({ ...p })) }));   // PEDIT's corners behind a fit curve are not this copy's
export function offsetPolys(e, d, side, gapType, plain) {
  const box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const p of polyPrims(e)) { const b = primBounds(p); box.minX = Math.min(box.minX, b.minX); box.minY = Math.min(box.minY, b.minY); box.maxX = Math.max(box.maxX, b.maxX); box.maxY = Math.max(box.maxY, b.maxY); }
  const size = Math.max(box.maxX - box.minX, box.maxY - box.minY), far = Math.max(...Object.values(box).map(Math.abs));
  if (!(size > 0) || !(d > 0)) return [];
  if (far < size * 1000) return near0(e, d, side, gapType, plain, Math.max(size * 3e-9, far * 1e-14));
  // far from 0,0 (map coordinates) the sums lose digits: work beside the polyline
  const o = { x: Math.round(box.minX), y: Math.round(box.minY) }, shift = (x, s) => ({ ...x, pts: x.pts.map((p) => ({ ...p, x: p.x + s * o.x, y: p.y + s * o.y })) });
  let local = locals.get(e);
  if (!local) locals.set(e, local = shift(e, -1));
  return near0(local, d, { x: side.x - o.x, y: side.y - o.y }, gapType, plain, Math.max(size * 3e-9, far * 1e-14)).map((x) => shift(x, 1));
}
const locals = new WeakMap();   // polyline far from 0,0 → the same beside it
function near0(e, d, side, gapType, plain, tol) {
  const all = polyPrims(e), one = () => { const r = plain(side, e, gapType); return r ? fresh([r]) : []; };
  if (all.length > LIMIT) return one();
  const src = segmentsOf(e, tol);
  if (!src.length) return [];
  let had = copies.get(e);
  if (!had) copies.set(e, had = { crossing: crosses(src, tol * 10), made: new Map() });
  if (had.crossing) return one();
  const sgn = sideOf(e, side, src), key = [d, sgn, gapType].join();
  if (had.made.has(key)) return fresh(had.made.get(key));
  const boxes = src.map((p) => primBounds(p)), p0 = src[0], m = primPoint(p0, 0.5), u = p0.k === 'L' ? heading(p0) : (() => { const r = { x: m.x - p0.cx, y: m.y - p0.cy }, s = (p0.rev ? -1 : 1) / p0.r; return { x: -r.y * s, y: r.x * s }; })();
  const h = Math.max(1e-4 * Math.min(d, primLength(p0)), tol);
  const at = { x: m.x - u.y * sgn * h, y: m.y + u.x * sgn * h }, R = plain(at, e, gapType), rounded = gapType === 2 ? plain(at, e, 1) : R;
  const ahead = () => { const r = polyPrims(offsetEntity(e, d, at)); return all.every((p, i) => p.k !== 'L' || (r[i].x2 - r[i].x1) * (p.x2 - p.x1) + (r[i].y2 - r[i].y1) * (p.y2 - p.y1) >= 0); };   // a segment that runs backwards is one the distance swallowed
  const made = (R && ahead() && isParallel(rounded, src, boxes, d, tol * 10, gapType === 0 ? all : null) ? null : parallels(e, src, boxes, d, sgn, gapType, tol)) || (R ? [R] : []);
  if (had.made.size > 3) had.made.clear();
  had.made.set(key, made);
  return fresh(made);
}

/** The pieces still on whose point `at` is nearer than `near` to q: found by squares that size. */
function lookup(parts, at, near) {
  const cells = new Map(), cell = (q) => [Math.floor(q.x / near), Math.floor(q.y / near)];
  for (const x of parts) { const k = cell(x[at]).join(); if (cells.has(k)) cells.get(k).push(x); else cells.set(k, [x]); }
  return (q) => { const [i, j] = cell(q), out = []; for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) for (const x of cells.get(u + ',' + v) || []) if (x.on && dist(x[at], q) < near) out.push(x); return out; };
}

/** → the parallel polylines, or null when the pieces do not close */
function parallels(e, src, boxes, d, sgn, gapType, tol) {
  const n = src.length;
  // a segment moved over to the side `to`; an arc the distance swallows is gone
  const over = (to) => (p) => {
    if (p.k === 'L') { const u = heading(p), x = -u.y * d * to, y = u.x * d * to; return { k: 'L', x1: p.x1 + x, y1: p.y1 + y, x2: p.x2 + x, y2: p.y2 + y }; }
    const r = p.r + (to > 0 === !p.rev ? -d : d);
    return r > tol ? { ...p, r } : null;
  };
  const moved = src.map(over(sgn));
  const raw = [], wedges = [];
  const put = (p, far = false) => { if (p) raw.push({ p, far }); };
  moved.forEach((p, i) => {
    put(p);
    const j = (i + 1) % n;
    if (j === 0 && !e.closed) return;
    const u = heading(src[i], true), v = heading(src[j], false), z = cross(u, v), [, V] = ends(src[i]), at = (w) => ({ x: V.x - w.y * d * sgn, y: V.y + w.x * d * sgn }), a = at(u), b = at(v);
    if (dist(a, b) < tol || (sgn * z > 0) || (Math.abs(z) < 1e-12 && dot(u, v) > 0)) return;   // they meet, or cross: the cutting sees to it
    const straight = p?.k === 'L' && moved[j]?.k === 'L';
    const X = straight && gapType === 0 && Math.abs(z) > 1e-9 ? intersect(p, moved[j], true, true)[0] : null;
    if (X) { put({ k: 'L', x1: a.x, y1: a.y, x2: X.x, y2: X.y }, true); put({ k: 'L', x1: X.x, y1: X.y, x2: b.x, y2: b.y }, true); wedges.push([V, a, X, b]); } else { const s = Math.atan2(a.y - V.y, a.x - V.x), t = Math.atan2(b.y - V.y, b.x - V.x), rev = sgn > 0; const a0 = normAngle(rev ? t : s); let a1 = normAngle(rev ? s : t); if (a1 <= a0) a1 += TAU; put({ k: 'A', cx: V.x, cy: V.y, r: d, a0, a1, rev, chord: straight && gapType === 2 }); }
  });
  // cut them where they cross or touch; an open polyline can also come near its own other side, or its ends
  const cuts = raw.map(() => [0, 1]);
  const cut = (i, q) => { const t = primParam(raw[i].p, q); if (dist(primPoint(raw[i].p, t), q) < tol * 10) cuts[i].push(t); };
  anyPair(raw.map(({ p }) => p), tol, (i, j) => { for (const q of [...intersect(raw[i].p, raw[j].p), ...ends(raw[i].p), ...ends(raw[j].p)]) { cut(i, q); cut(j, q); } });
  if (!e.closed) {
    const round = (q) => ({ k: 'A', cx: q.x, cy: q.y, r: d, a0: 0, a1: TAU }), n0 = raw.length;
    const edges = [...src.map(over(-sgn)).filter(Boolean), round(ends(src[0])[0]), ...src.map((p) => round(ends(p)[1]))];
    anyPair([...raw.map(({ p }) => p), ...edges], tol, (i, j) => { const [p, q] = i < j ? [i, j] : [j, i]; if (p < n0 && q >= n0) for (const x of intersect(raw[p].p, edges[q - n0])) cut(p, x); });
  }
  const inWedge = (q) => wedges.some((w) => { let s = 0; for (let i = 0; i < 4; i++) { const a = w[i], b = w[(i + 1) % 4], L = dist(a, b); if (L < tol) continue; const k = cross({ x: b.x - a.x, y: b.y - a.y }, { x: q.x - a.x, y: q.y - a.y }) / L; if (Math.abs(k) < tol * 10 || (s && Math.sign(k) !== s)) return false; s = Math.sign(k); } return s !== 0; });
  const sliver = tol * 20, near = sliver * 3;   // a piece shorter than sliver is a cut found twice; ends nearer than near are one point
  const inner = e.closed && turning(flat(src)) > 0 === sgn > 0, beyond = (q) => e.closed && within(q, src) !== inner;   // an extended corner long enough to come out on the other side
  let parts = [];
  raw.forEach(({ p, far }, i) => {
    const L = primLength(p), ts = [0];
    for (const t of cuts[i].sort((a, b) => a - b)) if ((t - ts[ts.length - 1]) * L > sliver) ts.push(t);
    if (ts.length > 1 && (1 - ts[ts.length - 1]) * L <= sliver) ts[ts.length - 1] = 1;
    for (let k = 0; k + 1 < ts.length; k++) {
      const mid = primPoint(p, (ts[k] + ts[k + 1]) / 2);
      if (nearer(mid, src, boxes, d - tol * 10) || inWedge(mid) || (far && beyond(mid))) continue;
      const q = p.k === 'L' ? { k: 'L', x1: p.x1 + (p.x2 - p.x1) * ts[k], y1: p.y1 + (p.y2 - p.y1) * ts[k], x2: p.x1 + (p.x2 - p.x1) * ts[k + 1], y2: p.y1 + (p.y2 - p.y1) * ts[k + 1] } : { ...p, a0: p.a0 + (p.a1 - p.a0) * ts[k], a1: p.a0 + (p.a1 - p.a0) * ts[k + 1] };
      const [s, t] = ends(q); parts.push({ q, s, t, mid, on: true });
    }
  });
  const starting = lookup(parts, 's', near), ending = lookup(parts, 't', near), middle = lookup(parts, 'mid', near);
  // two sides that fall on each other (a shape exactly twice d wide) leave nothing; the same piece made by two corners counts once
  for (const a of parts) {
    for (const b of a.on ? middle(a.mid) : []) {
      if (b === a || !a.on) continue;
      if (dist(a.s, b.t) < near && dist(a.t, b.s) < near) a.on = b.on = false; else if (dist(a.s, b.s) < near && dist(a.t, b.t) < near) b.on = false;
    }
  }
  // where two pieces cross almost along each other a short stub goes past the crossing: a piece that leads nowhere is no outline
  const others = (list, x) => list.some((y) => y !== x), left = () => parts.reduce((s, x) => s + (x.on ? primLength(x.q) : 0), 0), before = left();
  for (let again = true; again;) {
    again = false;
    for (const x of parts) {
      if (!x.on || dist(x.s, x.t) < near) continue;
      const into = others(ending(x.s), x), on = others(starting(x.t), x);
      if (into && on) continue;
      if (!e.closed && !(primLength(x.q) < d * 0.01 && ((into && others(starting(x.s), x)) || (on && others(ending(x.t), x))))) continue;
      x.on = false; again = true;
    }
  }
  parts = parts.filter((x) => x.on);
  if (!parts.length && before > d) return null;   // there was an outline, and its pieces did not meet
  // chain: from each end to the piece that starts there, the sharpest turn to the side of the copy first
  const chains = [], turnTo = (a, b) => { const u = heading(a.q, true), v = heading(b.q, false); return sgn * Math.atan2(cross(u, v), dot(u, v)); };
  for (const first of [...parts.filter((x) => !others(ending(x.s), x)), ...parts]) {
    if (!first.on) continue;
    first.on = false;
    const chain = [first];
    let closed = false;
    for (;;) {
      const last = chain[chain.length - 1];
      if (chain.length > 1 && dist(last.t, first.s) < near) { closed = true; break; }
      const next = starting(last.t).sort((a, b) => turnTo(last, b) - turnTo(last, a))[0];
      if (!next) { closed = dist(last.t, first.s) < near && primLength(last.q) > near; break; }
      next.on = false; chain.push(next);
    }
    if (closed || chain.length > 1 || primLength(first.q) >= near) chains.push({ chain, closed });
  }
  if (e.closed && chains.some((x) => !x.closed)) return null;
  const made = [];
  for (const { chain, closed } of chains) {
    const qs = [];
    for (const { q } of chain) { const l = qs[qs.length - 1]; if (l && joined(l, q, near)) grow(l, q); else qs.push({ ...q }); }
    if (closed && qs.length > 1 && joined(qs[qs.length - 1], qs[0], near)) { const l = qs.pop(); grow(l, qs[0]); qs[0] = l; }
    const pts = qs.map((q) => { const [s] = ends(q); return { x: s.x, y: s.y, b: q.k === 'L' || q.chord ? 0 : Math.tan((q.a1 - q.a0) / 4) * (q.rev ? -1 : 1) }; });
    const length = qs.reduce((s, q) => s + primLength(q), 0);
    if (closed) { const f = flat(qs); if (f.length < 3 || Math.abs(turning(f)) / 2 < length * near) continue; } else { if (length < near) continue; const [, t] = ends(qs[qs.length - 1]); pts.push({ x: t.x, y: t.y, b: 0 }); }
    made.push({ ...e, closed, pts });
  }
  return made;
}
/** Does q go straight on from l (the same line, or the same circle)? */
function joined(l, q, near) {
  if (l.k !== q.k || l.rev !== q.rev) return false;
  if (l.k === 'L') return Math.abs(cross(heading(l), heading(q))) < 1e-9 && dot(heading(l), heading(q)) > 0;
  return dist({ x: l.cx, y: l.cy }, { x: q.cx, y: q.cy }) < near && Math.abs(l.r - q.r) < near && (l.a1 - l.a0) + (q.a1 - q.a0) < TAU - 1e-6;
}
function grow(l, q) { if (l.k === 'L') { l.x2 = q.x2; l.y2 = q.y2; } else if (l.rev) l.a0 = l.a1 - (l.a1 - l.a0) - (q.a1 - q.a0); else l.a1 += q.a1 - q.a0; }
