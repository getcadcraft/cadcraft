/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-stud.js (0.16 MW.1265): the studded building brick of the Shapes shelf. DOM-free.
 *
 *   studFix(sizes)         the counts a kind fixes: a plate is 1 plate high, a round brick is 1 x 1 studs
 *   studBrickPlan(sizes)   {kind, nx, ny, plates, pitch, L (along x), W (across y), H, wall, fit, studs: [[x, y]],
 *                          tubes: [[x, y]], studR, studH, tubeR, tubeRi, roofZ, inset} in metres
 *   studBrick(sizes)       {pts, faces}: one closed solid, outward, standing on z = 0, centred on x = 0 and y = 0
 *
 * Sizes: kind (0 brick, 1 plate, 2 tile, 3 slope, 4 round), nx studs across (y), ny studs along (x), plates (height),
 * pitch, plateh, studd, studh, swall, fit (all metres), bscale (0, 1, 2 = 1x, 2x, 4x, multiplies every length).
 * The outer body is exactly ny x pitch by nx x pitch by plates x plateh; the studs stand on top of it. The fit thins the
 * walls (from inside) and the tubes (from outside). Studs and tubes have 16 sides; the largest brick (16 x 48) is about
 * 110,000 triangles.
 */

export const STUD_KINDS = ['brickkind', 'platekind', 'tilekind', 'slopekind', 'roundkind'];
export const STUD_SCALES = ['x1', 'x2', 'x4'];
const FACTOR = [1, 2, 4];
const SIDES = 16;   // of a stud or a tube

/** The counts a kind fixes (the other sizes are left as they are). */
export function studFix(s) {
  if (s.kind === 1) s.plates = 1;
  if (s.kind === 4) { s.nx = 1; s.ny = 1; }
  return s;
}

export function studBrickPlan(sizes) {
  const p = studFix({ ...sizes }), k = FACTOR[p.bscale] || 1;
  const { kind, nx, ny, plates } = p;
  const pitch = p.pitch * k, plateh = p.plateh * k, fit = p.fit * k;
  const L = ny * pitch, W = nx * pitch, H = plates * plateh;
  const wall = Math.max(Math.min(p.swall * k - fit, 0.3 * pitch), 0.02 * pitch);
  const roof = Math.min(p.swall * k, 0.5 * H, 0.3 * pitch);
  const studR = Math.min(p.studd * k, 0.9 * pitch) / 2, studH = p.studh * k;
  const tubeR = Math.min((pitch * Math.SQRT2 - p.studd * k - fit) / 2, 0.48 * pitch, pitch - wall - 0.02 * pitch);
  const tubeRi = Math.min(studR, tubeR * 0.8);
  // a slope: the front long side (-y) is cut at 45 degrees above the first plate, leaving at least a stud row (or half of a 1-wide)
  const inset = kind === 3 ? Math.max(0, Math.min(H - plateh, Math.max(W - pitch, W / 2))) : 0;
  let roofZ = H - roof;
  if (inset > 0) roofZ = Math.max(Math.min(roofZ, H - inset + wall - roof * Math.SQRT2), 0.25 * (H - inset));
  const studs = [], tubes = [];
  if (kind !== 2) {
    for (let j = 0; j < nx; j++) {
      const y = -W / 2 + (j + 0.5) * pitch;
      if (inset > 0 && y - studR < -W / 2 + inset + 1e-7) continue;   // only on the flat part
      for (let i = 0; i < ny; i++) studs.push([-L / 2 + (i + 0.5) * pitch, y]);
    }
  }
  if (kind !== 4 && tubeR > 0.1 * pitch) {
    for (let j = 1; j < nx; j++) for (let i = 1; i < ny; i++) tubes.push([-L / 2 + i * pitch, -W / 2 + j * pitch]);
  }
  return { kind, nx, ny, plates, pitch, plateh, L, W, H, wall, roof, fit, studs, tubes, studR, studH, tubeR, tubeRi, roofZ, inset };
}

/* ---------- the mesh ---------- */

function builder() {
  const pts = [], faces = [], seen = new Map();
  const v = (x, y, z) => {
    const k = Math.round(x * 1e9) + ' ' + Math.round(y * 1e9) + ' ' + Math.round(z * 1e9);
    let i = seen.get(k);
    if (i === undefined) { i = pts.length; seen.set(k, i); pts.push([x, y, z]); }
    return i;
  };
  const face = (f, flip = false) => faces.push(flip ? f.slice().reverse() : f);
  return { pts, faces, v, face };
}

/**
 * The triangles between two parallel lines of points, each [u, x, y, z] with u rising: the outside is along u x (towards b).
 * A strip made this way has no zero-width triangle, however unevenly the two lines are divided.
 */
function zipper(S, a, b, flip = false) {
  const A = a.map((q) => S.v(q[1], q[2], q[3])), B = b.map((q) => S.v(q[1], q[2], q[3]));
  let i = 0, j = 0;
  while (i + 1 < a.length || j + 1 < b.length) {
    if (i + 1 < a.length && (j + 1 >= b.length || a[i + 1][0] <= b[j + 1][0])) { S.face([A[i], A[i + 1], B[j]], flip); i++; }
    else { S.face([A[i], B[j + 1], B[j]], flip); j++; }
  }
}

const ring = (S, cx, cy, r, z, n = SIDES) => Array.from({ length: n }, (_, m) => S.v(cx + r * Math.cos((2 * Math.PI * m) / n), cy + r * Math.sin((2 * Math.PI * m) / n), z));

/** The rectangle x0..x1, y0..y1 at height z with a round hole (the ring `c` of SIDES points), facing up (or down with flip). */
function holed(S, x0, x1, y0, y1, z, c, flip) {
  const corner = [S.v(x1, y1, z), S.v(x0, y1, z), S.v(x0, y0, z), S.v(x1, y0, z)], q = SIDES / 4;
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < q; i++) S.face([corner[k], c[(k * q + i + 1) % SIDES], c[k * q + i]], flip);
    S.face([corner[k], corner[(k + 1) % 4], c[((k + 1) * q) % SIDES]], flip);
  }
}

/** The wall of a round bar between two rings (outward; inward with flip). */
function band(S, low, high, flip = false) {
  const n = low.length;
  for (let m = 0; m < n; m++) { const o = (m + 1) % n; S.face([low[m], low[o], high[o], high[m]], flip); }
}

function addStud(S, p, x, y, base) {
  const top = ring(S, x, y, p.studR, p.H + p.studH);
  band(S, base, top);
  S.face(top);
}

/** A round brick: a cylinder one stud across, hollow underneath, one stud on top. */
function roundBrick(p) {
  const S = builder(), R = p.pitch / 2, ri = R - p.wall, n = SIDES * 2;
  const low = ring(S, 0, 0, R, 0, n), high = ring(S, 0, 0, R, p.H, n);
  band(S, low, high);
  const stud = ring(S, 0, 0, p.studR, p.H);
  for (let m = 0; m < SIDES; m++) {
    const o = (m + 1) % SIDES;
    S.face([high[2 * m], high[2 * m + 1], stud[m]]);
    S.face([high[2 * m + 1], stud[o], stud[m]]);
    S.face([high[2 * m + 1], high[(2 * m + 2) % n], stud[o]]);
  }
  addStud(S, p, 0, 0, stud);
  const mouth = ring(S, 0, 0, ri, 0, n), ceil = ring(S, 0, 0, ri, p.roofZ, n);
  for (let m = 0; m < n; m++) { const o = (m + 1) % n; S.face([low[m], low[o], mouth[o], mouth[m]], true); }
  band(S, mouth, ceil, true);
  S.face(ceil, true);
  return { pts: S.pts, faces: S.faces, sharp: true };
}

export function studBrick(sizes) {
  const p = studBrickPlan(sizes);
  if (p.kind === 4) return roundBrick(p);
  const S = builder(), { L, W, H, pitch, nx, ny, inset } = p;
  const x0 = -L / 2, x1 = L / 2, y0 = -W / 2, y1 = W / 2, yf = y0 + inset, z0 = H - inset;
  const xs = Array.from({ length: ny + 1 }, (_, i) => (i === ny ? x1 : x0 + i * pitch));
  const rows = Array.from({ length: nx + 1 }, (_, j) => (j === nx ? y1 : y0 + j * pitch));
  const ys = inset > 0 ? [yf, ...rows.filter((y) => y > yf + 1e-7)] : rows;

  // the top, stud by stud
  const studded = new Set(p.studs.map(([x, y]) => Math.round((x - x0) / pitch - 0.5) + ' ' + Math.round((y - y0) / pitch - 0.5)));
  for (let j = 0; j + 1 < ys.length; j++) {
    const row = Math.floor(((ys[j] + ys[j + 1]) / 2 - y0) / pitch);
    for (let i = 0; i < ny; i++) {
      if (studded.has(i + ' ' + row)) {
        const cx = x0 + (i + 0.5) * pitch, cy = y0 + (row + 0.5) * pitch, base = ring(S, cx, cy, p.studR, H);
        holed(S, xs[i], xs[i + 1], ys[j], ys[j + 1], H, base, false);
        addStud(S, p, cx, cy, base);
      } else S.face([S.v(xs[i], ys[j], H), S.v(xs[i + 1], ys[j], H), S.v(xs[i + 1], ys[j + 1], H), S.v(xs[i], ys[j + 1], H)]);
    }
  }

  // the outside walls, each walked so that u x up points out
  const front = (z) => [[x0, x0, y0, z], [x1, x1, y0, z]];
  const sideR = (list, z) => list.map((y) => [y, x1, y, z]);
  const sideL = (list, z) => list.map((y) => [-y, x0, y, z]).reverse();
  const back = (z) => [[-x1, x1, y1, z], [-x0, x0, y1, z]], backTop = xs.map((x) => [-x, x, y1, H]).reverse();
  if (inset > 0) { zipper(S, back(0), back(z0)); zipper(S, back(z0), backTop); } else zipper(S, back(0), backTop);
  if (inset > 0) {
    zipper(S, front(0), front(z0));
    zipper(S, front(z0), xs.map((x) => [x, x, yf, H]));
    zipper(S, sideR([y0, y1], 0), sideR([y0, y1], z0));
    zipper(S, sideR([y0, y1], z0), sideR(ys, H));
    zipper(S, sideL([y0, y1], 0), sideL([y0, y1], z0));
    zipper(S, sideL([y0, y1], z0), sideL(ys, H));
  } else {
    zipper(S, front(0), xs.map((x) => [x, x, y0, H]));
    zipper(S, sideR([y0, y1], 0), sideR(ys, H));
    zipper(S, sideL([y0, y1], 0), sideL(ys, H));
  }

  // underneath: the rim, the cavity's walls, its ceiling and the tubes
  const t = p.wall, ix0 = x0 + t, ix1 = x1 - t, iy0 = y0 + t, iy1 = y1 - t, zc = p.roofZ, hasTubes = p.tubes.length > 0;
  const cuts = (a, b, o, n) => [a, ...(hasTubes ? Array.from({ length: Math.max(0, n - 2) }, (_, i) => o + (i + 1.5) * pitch) : []), b];
  const cx = cuts(ix0, ix1, x0, ny), cy = cuts(iy0, iy1, y0, nx);
  // each side of the cavity as points with u rising counter-clockwise round it
  const sides = (z) => [
    cx.map((x) => [x, x, iy0, z]),
    cy.map((y) => [y, ix1, y, z]),
    cx.map((x) => [-x, x, iy1, z]).reverse(),
    cy.map((y) => [-y, ix0, y, z]).reverse(),
  ];
  const outer = [
    [[x0, x0, y0, 0], [x1, x1, y0, 0]],
    [[y0, x1, y0, 0], [y1, x1, y1, 0]],
    [[-x1, x1, y1, 0], [-x0, x0, y1, 0]],
    [[-y1, x0, y1, 0], [-y0, x0, y0, 0]],
  ];
  const low = sides(0), high = sides(zc);
  for (let s = 0; s < 4; s++) {
    zipper(S, outer[s], low[s], true);
    zipper(S, low[s], high[s], true);
  }
  for (let j = 0; j + 1 < cy.length; j++) {
    for (let i = 0; i + 1 < cx.length; i++) {
      if (!hasTubes) { S.face([S.v(cx[i], cy[j], zc), S.v(cx[i + 1], cy[j], zc), S.v(cx[i + 1], cy[j + 1], zc), S.v(cx[i], cy[j + 1], zc)], true); continue; }
      const [tx, ty] = p.tubes[j * (ny - 1) + i];
      const oTop = ring(S, tx, ty, p.tubeR, zc), oLow = ring(S, tx, ty, p.tubeR, 0), iTop = ring(S, tx, ty, p.tubeRi, zc), iLow = ring(S, tx, ty, p.tubeRi, 0);
      holed(S, cx[i], cx[i + 1], cy[j], cy[j + 1], zc, oTop, true);
      band(S, oLow, oTop);
      band(S, iLow, iTop, true);
      for (let m = 0; m < SIDES; m++) { const o = (m + 1) % SIDES; S.face([oLow[m], oLow[o], iLow[o], iLow[m]], true); }
      S.face(iTop, true);
    }
  }
  return { pts: S.pts, faces: S.faces, sharp: true };
}

/* ---------- 0.16 MW.1718: the brick's studs, stud holes and hollow underside as pieces of their own ---------- */

/** The recipes that carry a stud fit. */
export const STUD_IDS = ['studBrick', 'studHoles', 'studUnder', 'studsOnly'];
/** How far a piece reaches below z = 0, so that a cut leaves no skin and a union has no faces that merely touch. */
export const SUNK = 0.0002;

/**
 * The plan of a piece: the brick's own, one plate high. `sizes` holds every size of a brick (the caller fills what the
 * piece does not show). `depth` is that of the holes or of the hollow (sizes.hollow; 0 = as under a plate).
 */
export function piecePlan(sizes) {
  const p = studBrickPlan({ ...sizes, kind: 0, plates: 1 }), k = FACTOR[sizes.bscale] || 1;
  return {
    ...p,
    holeR: Math.min(p.studR + p.fit / 2, 0.49 * p.pitch), holeH: p.studH + p.fit,
    depth: sizes.hollow > 0 ? sizes.hollow * k : p.roofZ,
  };
}

/** A closed round bar from z0 to z1. */
function cylinder(S, x, y, r, z0, z1) {
  const low = ring(S, x, y, r, z0), high = ring(S, x, y, r, z1);
  S.face(low, true);
  band(S, low, high);
  S.face(high);
}

const rods = (p, r, z1) => {
  const S = builder();
  for (const [x, y] of p.studs) cylinder(S, x, y, r, -SUNK, z1);
  return { pts: S.pts, faces: S.faces, sharp: true };
};
/** Cutter: a hole for every stud, wider than the stud and deeper than it is high by the fit. */
export function studHoles(sizes) { const p = piecePlan(sizes); return rods(p, p.holeR, p.holeH); }
/** The studs alone, as the brick makes them. */
export function studsOnly(sizes) { const p = piecePlan(sizes); return rods(p, p.studR, p.studH); }

/**
 * Cutter: the hollow under a brick as a body. The cavity block has a round hole where each tube is to stand, and the core
 * of each tube is a shell of its own inside that hole; taking the whole from a solid leaves the tubes standing.
 */
export function studUnder(sizes) {
  const p = piecePlan(sizes), S = builder(), { L, W, pitch, nx, ny, wall, depth } = p;
  const ix0 = -L / 2 + wall, ix1 = L / 2 - wall, iy0 = -W / 2 + wall, iy1 = W / 2 - wall, hasTubes = p.tubes.length > 0;
  const cuts = (a, b, o, n) => [a, ...(hasTubes ? Array.from({ length: Math.max(0, n - 2) }, (_, i) => o + (i + 1.5) * pitch) : []), b];
  const cx = cuts(ix0, ix1, -L / 2, ny), cy = cuts(iy0, iy1, -W / 2, nx);
  const sides = (z) => [
    cx.map((x) => [x, x, iy0, z]),
    cy.map((y) => [y, ix1, y, z]),
    cx.map((x) => [-x, x, iy1, z]).reverse(),
    cy.map((y) => [-y, ix0, y, z]).reverse(),
  ];
  const low = sides(-SUNK), high = sides(depth);
  for (let s = 0; s < 4; s++) zipper(S, low[s], high[s]);
  for (let j = 0; j + 1 < cy.length; j++) {
    for (let i = 0; i + 1 < cx.length; i++) {
      const rect = (z) => [S.v(cx[i], cy[j], z), S.v(cx[i + 1], cy[j], z), S.v(cx[i + 1], cy[j + 1], z), S.v(cx[i], cy[j + 1], z)];
      if (!hasTubes) { S.face(rect(depth)); S.face(rect(-SUNK), true); continue; }
      const [tx, ty] = p.tubes[j * (ny - 1) + i];
      const top = ring(S, tx, ty, p.tubeR, depth), foot = ring(S, tx, ty, p.tubeR, -SUNK);
      holed(S, cx[i], cx[i + 1], cy[j], cy[j + 1], depth, top, false);
      holed(S, cx[i], cx[i + 1], cy[j], cy[j + 1], -SUNK, foot, true);
      band(S, foot, top, true);
      cylinder(S, tx, ty, p.tubeRi, -SUNK, depth);
    }
  }
  return { pts: S.pts, faces: S.faces, sharp: true };
}
