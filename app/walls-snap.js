/* SPDX-License-Identifier: Apache-2.0 */
/**
 * walls-snap.js — object snap on a plan wall's centre line (0.10.1, suggestion #1973: a dimension from the centre of one wall to
 * the centre of another). No DOM: tools/cadcraft-test/walls-plan.mjs runs it in Node.
 *
 * A wall is a block reference whose block holds only its faces, so object snap found the faces and nothing on the axis. The axis is
 * the wall's own record (plan2d/walls.js model: a → b), so it is offered here without drawing anything: the ends and the middle of
 * the centre line, the foot of a perpendicular from the base point, the nearest point on it, and where it crosses another wall's
 * centre line or a drawn straight line (0.12, #1973), each under the object snap kind that is switched on (Endpoint, Midpoint,
 * Perpendicular, Nearest, Intersection). view.js snap() asks through view.snapWalls (set in cadcraft.js) and
 * draws the centre line dashed while the marker is on it (the candidate's `axis`).
 *
 *   wallAxisSnaps(walls, q, r, kinds, base, label, segs) → [{ kind, x, y, label, axis: { a, b }, wall: id }]
 *     segs: straight pieces of other objects near the pointer ([{ a, b }]), for intersections
 *     walls: wall models (world coordinates) · q: the pointer · r: the aperture in drawing units · kinds: Set of snap kinds
 *     base: the rubber-band base point or null · label(kind) → the marker's words ("Wall center: midpoint")
 *   wallsAtPoint(walls, p, reach) → [{ w, off, s, L, n }] every wall whose body holds p (within reach), nearest axis first
 *   crossingWall(cands, e, skipId) → the candidate a dimension along the unit vector e can move (not running along it), or null
 */

const lenOf = (w) => Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
const distTo = (a, b, p) => {
  const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy, t = L2 > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2)) : 0;
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
};

/** Where two segments cross or touch (ends included), or null (parallel ones never do). */
function cross(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, den = rx * sy - ry * sx;
  if (Math.abs(den) <= 1e-12 * Math.hypot(rx, ry) * Math.hypot(sx, sy)) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den, v = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  return t >= -1e-9 && t <= 1 + 1e-9 && v >= -1e-9 && v <= 1 + 1e-9 ? { x: a.x + rx * t, y: a.y + ry * t } : null;
}

export function wallAxisSnaps(walls, q, r, kinds, base = null, label = (k) => k, segs = []) {
  const out = [];
  if (!kinds || !kinds.size) return out;
  for (const w of walls) {
    if (!w || !w.a || !w.b) continue;
    const L = lenOf(w);
    if (!(L > 1e-12)) continue;
    const u = { x: (w.b.x - w.a.x) / L, y: (w.b.y - w.a.y) / L };
    const axis = { a: { x: w.a.x, y: w.a.y }, b: { x: w.b.x, y: w.b.y } };
    const add = (kind, p) => { if (kinds.has(kind) && Math.hypot(p.x - q.x, p.y - q.y) <= r) out.push({ kind, x: p.x, y: p.y, label: label(kind), axis, wall: w.id }); };
    add('end', w.a); add('end', w.b);
    add('mid', { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 });
    if (base && kinds.has('perp')) {
      const s = (base.x - w.a.x) * u.x + (base.y - w.a.y) * u.y;
      if (s >= 0 && s <= L) add('perp', { x: w.a.x + u.x * s, y: w.a.y + u.y * s });
    }
    if (kinds.has('near')) {
      const s = Math.min(L, Math.max(0, (q.x - w.a.x) * u.x + (q.y - w.a.y) * u.y));
      add('near', { x: w.a.x + u.x * s, y: w.a.y + u.y * s });
    }
  }
  if (kinds.has('int')) {
    // only centre lines that pass the pointer within reach can cross inside it
    const close = walls.filter((w) => w && w.a && w.b && lenOf(w) > 1e-12 && distTo(w.a, w.b, q) <= r);
    const others = segs.filter((s) => distTo(s.a, s.b, q) <= r).slice(0, 200);
    close.forEach((w, i) => {
      const axis = { a: { x: w.a.x, y: w.a.y }, b: { x: w.b.x, y: w.b.y } };
      for (const o of [...close.slice(i + 1), ...others]) {
        const p = cross(w.a, w.b, o.a, o.b);
        if (p && Math.hypot(p.x - q.x, p.y - q.y) <= r) out.push({ kind: 'int', x: p.x, y: p.y, label: label('int'), axis, wall: w.id });
      }
    });
  }
  return out;
}

export function wallsAtPoint(walls, p, reach = 0) {
  const out = [];
  for (const w of walls) {
    const L = lenOf(w);
    if (!(L > 1e-12)) continue;
    const u = { x: (w.b.x - w.a.x) / L, y: (w.b.y - w.a.y) / L };
    const s = (p.x - w.a.x) * u.x + (p.y - w.a.y) * u.y, off = Math.abs(-(p.x - w.a.x) * u.y + (p.y - w.a.y) * u.x);
    if (s < -reach || s > L + reach || off > w.t / 2 + reach) continue;
    out.push({ w, off, s, L, n: { x: -u.y, y: u.x } });
  }
  return out.sort((p1, p2) => p1.off - p2.off);
}

/** Of the walls at a dimension's point: the nearest one that does not run along the dimension (|normal · e| ≥ 0.05, the same limit as lib/walls dimensionMove). */
export function crossingWall(cands, e, skipId = null) {
  for (const c of cands) {
    if (skipId !== null && c.w.id === skipId) continue;
    if (Math.abs(c.n.x * e.x + c.n.y * e.y) >= 0.05) return c;
  }
  return null;
}
