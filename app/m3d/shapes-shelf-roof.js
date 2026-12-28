/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-roof.js (0.16 MW.1717): the model house roof of the Shapes shelf, in six forms. DOM-free.
 *
 *   ROOF_FORMS                 the forms, by the index stored in the sizes (never reorder: saved models keep the index)
 *   houseRoofPlan(sizes)       {over: [along x, along y], rise, height, ridgeY, pyramid, problem}; `problem` is null or
 *                              'upper' (upper pitch steeper than the lower), 'rim' (seat wider than the plan) or
 *                              'deep' (the seat would break through a slope)
 *   houseRoofSolid(sizes)      {pts, faces}: one closed solid, outward, flat underside at z = 0, centred on x = 0, y = 0
 *   houseRoofPitch(sizes, dz)  the pitch in degrees after the ridge is moved up by dz (the handle at the ridge)
 *
 * The walls run walllength along x and wallwidth along y; the ridge runs along x. The roof is the solid under the lowest
 * of a few planes over the plan (walls plus the overhang on all sides), with the underside flat and, if asked, a recess
 * ("seat") that drops over the top of the walls. Sizes are metres and degrees.
 */

export const ROOF_FORMS = ['gable', 'hip', 'halfhip', 'gambrel', 'mansard', 'shed'];
const GABLE = 0, HIP = 1, HALFHIP = 2, GAMBREL = 3, MANSARD = 4, SHED = 5;
const tan = (deg) => Math.tan((deg * Math.PI) / 180);

/** The measures a form's planes are made from. */
function measures(p) {
  const X = p.walllength / 2 + p.overhang, Y = p.wallwidth / 2 + p.overhang;
  const kp = tan(p.roofpitch), broken = p.form === GAMBREL || p.form === MANSARD;
  const ku = broken ? Math.min(tan(p.upperpitch), kp) : kp, run = broken ? p.breakat * Y : Y;
  const rise = p.form === SHED ? 2 * Y * kp : run * kp + (Y - run) * ku;
  return { X, Y, kp, ku, run, rise };
}

/** The planes z = a + bx x + by y above the eaves (z = 0 there); the roof is under the lowest of them. */
function planes(p, m) {
  const { X, Y, kp, ku, run, rise } = m, list = [];
  if (p.form === SHED) return [{ a: Y * kp, bx: 0, by: kp }];
  // g(d): the height at distance d in from an eave: one line, or two for the broken forms
  const lines = [[0, kp]];
  if (ku !== kp) lines.push([run * (kp - ku), ku]);
  for (const s of [1, -1]) for (const [c, k] of lines) list.push({ a: c + k * Y, bx: 0, by: -k * s });
  if (p.form === HIP || p.form === MANSARD) {
    const sc = Math.max(1, Y / X);   // a plan shorter than it is wide comes to a point: the end slopes reach the same height
    for (const s of [1, -1]) for (const [c, k] of lines) list.push({ a: c + k * sc * X, bx: -k * sc * s, by: 0 });
  }
  if (p.form === HALFHIP) {
    const h = p.hipped, ke = X >= (h * rise) / kp ? kp : (h * rise) / X;
    for (const s of [1, -1]) list.push({ a: rise * (1 - h) + ke * X, bx: -ke * s, by: 0 });
  }
  return list;
}

const lowest = (list, x, y) => Math.min(...list.map((q) => q.a + q.bx * x + q.by * y));

/** The seat: {rx, ry, depth, room} (half sizes, depth, and the least roof height above its corners) or null when off. */
function seatOf(p, m, list) {
  if (!p.seat) return null;
  const rx = (p.walllength + p.seatclear) / 2, ry = (p.wallwidth + p.seatclear) / 2;
  let room = Infinity;
  for (const x of [-rx, rx]) for (const y of [-ry, ry]) room = Math.min(room, p.eaves + lowest(list, x, y));
  return { rx, ry, depth: p.seatdepth, room, rim: m.X - rx };
}

export function houseRoofPlan(p) {
  const m = measures(p), seat = seatOf(p, m, planes(p, m)), broken = p.form === GAMBREL || p.form === MANSARD;
  let problem = null;
  if (broken && p.upperpitch > p.roofpitch + 1e-9) problem = 'upper';
  else if (seat && seat.rim <= 1e-7) problem = 'rim';
  else if (seat && seat.depth >= seat.room - 1e-7) problem = 'deep';
  return {
    over: [2 * m.X, 2 * m.Y], rise: m.rise, height: p.eaves + m.rise, ridgeY: p.form === SHED ? m.Y : 0, seatRoom: seat ? seat.room : null,
    pyramid: (p.form === HIP || p.form === MANSARD) && m.X <= m.Y * (1 + 1e-9), problem,
  };
}

export function houseRoofPitch(p, dz) {
  const m = measures(p), want = m.rise + dz, broken = p.form === GAMBREL || p.form === MANSARD;
  const across = p.form === SHED ? 2 * m.Y : broken ? m.run : m.Y;
  const k = (want - (broken ? (m.Y - m.run) * m.ku : 0)) / across;
  const deg = (Math.atan(Math.max(0, k)) * 180) / Math.PI;
  return broken ? Math.max(deg, p.upperpitch) : deg;
}

/** The part of a convex polygon where f(x, y) <= 0. */
function clip(poly, f, eps) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a[0], a[1]), fb = f(b[0], b[1]);
    if (fa <= eps) out.push(a);
    if ((fa < -eps && fb > eps) || (fa > eps && fb < -eps)) { const u = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
  }
  return out;
}

export function houseRoofSolid(p) {
  const m = measures(p), { X, Y } = m, t = p.eaves;
  const scale = Math.max(X, Y), tol = scale * 1e-7;
  // planes that are the same plane (equal pitches) are taken once
  const list = [];
  for (const q of planes(p, m)) if (!list.some((o) => Math.abs(o.a - q.a) < tol && Math.abs(o.bx - q.bx) < 1e-9 && Math.abs(o.by - q.by) < 1e-9)) list.push(q);

  // the cell of the plan each plane is the lowest on, its corners welded
  const verts = [];
  const weld = (x, y) => {
    for (const [a, c] of [[x, X], [-x, X]]) if (Math.abs(a - c) < tol) x = Math.sign(x) * c;
    for (const [a, c] of [[y, Y], [-y, Y]]) if (Math.abs(a - c) < tol) y = Math.sign(y) * c;
    let i = verts.findIndex((v) => Math.hypot(v[0] - x, v[1] - y) < tol * 4);
    if (i < 0) { i = verts.length; verts.push([x, y]); }
    return i;
  };
  const cells = [];
  for (const q of list) {
    let poly = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]];
    for (const o of list) if (o !== q && poly.length) poly = clip(poly, (x, y) => q.a - o.a + (q.bx - o.bx) * x + (q.by - o.by) * y, tol * 1e-3);
    const ids = [];
    for (const [x, y] of poly) { const i = weld(x, y); if (ids[ids.length - 1] !== i) ids.push(i); }
    while (ids.length > 1 && ids[0] === ids[ids.length - 1]) ids.pop();
    let area = 0;
    ids.forEach((i, k) => { const a = verts[i], b = verts[ids[(k + 1) % ids.length]]; area += a[0] * b[1] - b[0] * a[1]; });
    if (ids.length >= 3 && area > scale * tol) cells.push(ids);
  }
  // a corner of one cell that lies on an edge of another becomes a corner of that one too
  const onEdge = (a, b) => {
    const A = verts[a], B = verts[b], dx = B[0] - A[0], dy = B[1] - A[1], len2 = dx * dx + dy * dy, hits = [];
    const used = new Set(cells.flat());
    for (const i of used) {
      if (i === a || i === b) continue;
      const u = ((verts[i][0] - A[0]) * dx + (verts[i][1] - A[1]) * dy) / len2;
      if (u <= 0 || u >= 1) continue;
      if (Math.abs((verts[i][0] - A[0]) * dy - (verts[i][1] - A[1]) * dx) / Math.sqrt(len2) < tol * 4) hits.push([u, i]);
    }
    return hits.sort((x, y) => x[0] - y[0]).map((h) => h[1]);
  };
  const tops = cells.map((ids) => ids.flatMap((i, k) => [i, ...onEdge(i, ids[(k + 1) % ids.length])]));

  const pts = [], faces = [], topAt = new Map();
  const top = (i) => {
    if (!topAt.has(i)) { const [x, y] = verts[i]; topAt.set(i, pts.length); pts.push([x, y, t + Math.max(0, lowest(list, x, y))]); }
    return topAt.get(i);
  };
  for (const ids of tops) faces.push(ids.map(top));

  // the four sides: from the two bottom corners up to the roof line, along its corners
  const base = pts.length;
  pts.push([-X, -Y, 0], [X, -Y, 0], [X, Y, 0], [-X, Y, 0]);
  const used = [...new Set(tops.flat())];
  const side = (from, to, on, key) => faces.push([base + from, base + to, ...used.filter(on).sort((a, b) => key(a) - key(b)).map(top)]);
  side(0, 1, (i) => verts[i][1] === -Y, (i) => -verts[i][0]);
  side(1, 2, (i) => verts[i][0] === X, (i) => -verts[i][1]);
  side(2, 3, (i) => verts[i][1] === Y, (i) => verts[i][0]);
  side(3, 0, (i) => verts[i][0] === -X, (i) => verts[i][1]);

  // the underside, with the seat cut into it when there is room
  const seat = seatOf(p, m, list);
  const depth = seat && seat.rim > 1e-7 ? Math.min(seat.depth, seat.room * 0.9) : 0;
  if (depth > 0) {
    const { rx, ry } = seat, i0 = pts.length;
    pts.push([-rx, -ry, 0], [rx, -ry, 0], [rx, ry, 0], [-rx, ry, 0]);
    const i1 = pts.length;
    pts.push([-rx, -ry, depth], [rx, -ry, depth], [rx, ry, depth], [-rx, ry, depth]);
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      faces.push([base + k, i0 + k, i0 + j, base + j]);
      faces.push([i0 + j, i0 + k, i1 + k, i1 + j]);
    }
    faces.push([i1, i1 + 3, i1 + 2, i1 + 1]);
  } else faces.push([base, base + 3, base + 2, base + 1]);
  return { pts, faces };
}
