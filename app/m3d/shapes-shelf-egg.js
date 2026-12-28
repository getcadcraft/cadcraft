/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-egg.js (0.16 MW.1719): the egg as a shell, and as two halves that slip, click or screw together, with a
 * flat base, a string hole and a cracked edge. DOM-free, no solid engine: everything is meshed here. Lengths are metres.
 *
 *   eggPlain(sizes)        true when the sizes are the plain solid egg (the shelf keeps its old mesh for that)
 *   eggPlan(sizes)         {problem, ...} the measures of the egg of these sizes; problem = null or {code, size|low|high}
 *   eggSolid(sizes)        {pts, faces, sharp} of the egg that is not plain (the caller has asked eggPlan first)
 *
 * The outline is r(u) = R sqrt(1-u²)(1-0.22u), u = 2z/H - 1. A part is a ring of columns round the z axis; each column is
 * its own outline in (r, z), walked counter-clockwise, in runs that share their ends. Neighbouring columns are zipped run
 * by run, so every edge is shared by two faces. Halves use 96 columns (more for a cracked edge, at its points), the same
 * angles on both halves, so the gaps between them are true.
 */

const TAU = Math.PI * 2;
export const EGG_SIDES = 96;          // columns of a half
export const EGG_WHOLE_SIDES = 48;    // columns of a whole egg: the plain egg's
const MIN_COLLAR_R = 0.002;           // a collar narrower than this is refused
const TURNS = 1.5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const WIDEST_U = (1 - Math.sqrt(1 + 4 * 0.44 * 0.22)) / 0.88;   // where r(u) is widest

export const eggPlain = (p) => !p.make && !p.hollow && !p.base && !p.hole;

/* ---------- the outline ---------- */

const radiusAt = (R, H, z) => { const u = clamp((2 * z) / H - 1, -1, 1); return R * Math.sqrt(Math.max(0, 1 - u * u)) * (1 - 0.22 * u); };
const zOfT = (H, t) => (H * (1 + Math.sin(t))) / 2;

/** The height between z0 and z1 where the outline has radius r (the outline is rising or falling throughout). */
function zWhere(R, H, r, z0, z1) {
  let a = z0, b = z1;
  const up = radiusAt(R, H, b) > radiusAt(R, H, a);
  for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if ((radiusAt(R, H, m) < r) === up) a = m; else b = m; }
  return (a + b) / 2;
}

/**
 * The outline moved inward by the wall `w`: r at height z of the points at distance w from the outline, that is the least of
 * r(q) - sqrt(w² - (z - z(q))²) over the outline points q within w of z. 0 where the cavity has no room.
 */
const inners = new Map();
function innerFn(R, H, w) {
  const key = R + ' ' + H + ' ' + w;
  let f = inners.get(key);
  if (!f) {
    const raw = innerRaw(R, H, w), memo = new Map();
    f = (z) => { let v = memo.get(z); if (v === undefined) memo.set(z, (v = raw(z))); return v; };
    if (inners.size > 8) inners.clear();
    inners.set(key, f);
  }
  return f;
}
function innerRaw(R, H, w) {
  const n = 1440, T = [], Z = [], Rr = [];
  for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + (Math.PI * i) / n; T.push(t); Z.push(zOfT(H, t)); Rr.push(R * Math.cos(t) * (1 - 0.22 * Math.sin(t))); }
  const val = (z, zq, rq) => { const d = z - zq, s = w * w - d * d; return s < 0 ? Infinity : rq - Math.sqrt(s); };
  const atT = (z, t) => val(z, zOfT(H, t), R * Math.cos(t) * (1 - 0.22 * Math.sin(t)));
  return (z) => {
    if (z < w || z > H - w) return 0;
    let best = Infinity, at = -1;
    for (let i = 0; i <= n; i++) { const v = val(z, Z[i], Rr[i]); if (v < best) { best = v; at = i; } }
    // between the samples: golden section on the angle round the best one
    let a = T[Math.max(0, at - 1)], b = T[Math.min(n, at + 1)];
    for (let i = 0; i < 48; i++) {
      const m1 = b - (b - a) * 0.6180339887498949, m2 = a + (b - a) * 0.6180339887498949;
      if (atT(z, m1) < atT(z, m2)) b = m2; else a = m1;
    }
    return Math.max(0, Math.min(best, atT(z, (a + b) / 2)));
  };
}

/** The lowest and highest height where the cavity radius is above `rmin`, or null. */
function cavity(rin, R, H, rmin) {
  const mid = (H * (1 + WIDEST_U)) / 2;
  if (!(rin(mid) > rmin)) return null;
  const edge = (out) => { let a = mid, b = out; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (rin(m) > rmin) a = m; else b = m; } return a; };
  return [edge(0), edge(H)];
}

/* ---------- the cracked edge ---------- */

const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };

/** The zigzag as points [angle, offset from the split], the same every time for the same count and depth. */
export function crackLine(teeth, depth) {
  const rand = rng(1719), step = TAU / teeth, out = [];
  for (let i = 0; i < teeth; i++) {
    for (const [at, sign] of [[0, -1], [0.5, 1]]) {
      const a = i * step + at * step + (rand() - 0.5) * 0.25 * step;
      // the first trough is full depth so that the lowest point is the typed one; the others vary
      const k = i === 0 ? 1 : 0.65 + 0.35 * rand();
      out.push([a, (sign * depth * k) / 2]);
    }
  }
  out.sort((x, y) => x[0] - y[0]);
  return out;
}

/** The column angles and the edge's offset at each: {angles, off}. Straight: `sides` even columns, offset 0. */
function columns(sides, crack) {
  if (!crack) return { angles: Array.from({ length: sides }, (_, i) => (TAU * i) / sides), off: Array(sides).fill(0) };
  const angles = [], off = [], widest = TAU / sides;
  for (let i = 0; i < crack.length; i++) {
    const [a0, v0] = crack[i], next = crack[(i + 1) % crack.length], a1 = next[0] + (i + 1 === crack.length ? TAU : 0), v1 = next[1];
    const n = Math.max(1, Math.ceil((a1 - a0) / widest - 1e-9));
    for (let k = 0; k < n; k++) { angles.push(a0 + ((a1 - a0) * k) / n); off.push(v0 + ((v1 - v0) * k) / n); }
  }
  return { angles, off };
}

/* ---------- the plan: every measure, and what is refused ---------- */

function measure(p) {
  const R = p.radius, H = p.height, halves = !!p.make, hollow = halves || !!p.hollow, w = p.wall;
  const q = { R, H, halves, hollow, w, hr: p.hole ? p.holed / 2 : 0, joint: p.joint, cracked: halves && !!p.edge, problem: null };
  const fail = (code, more = {}) => { q.problem = { code, ...more }; return q; };
  if (q.cracked && p.joint === 2) return fail('threadcrack');
  if (hollow && w > R / 3 + 1e-12) return fail('wall', { size: 3 * w });
  if (q.hr && q.hr > R / 4 + 1e-12) return fail('hole', { size: 4 * q.hr });
  q.zBase = p.base ? zWhere(R, H, p.basew * radiusAt(R, H, (H * (1 + WIDEST_U)) / 2), 0, (H * (1 + WIDEST_U)) / 2) : 0;
  if (p.base && radiusAt(R, H, q.zBase) <= q.hr + 0.0005) return fail('basehole');
  if (!hollow) return q;
  q.rin = innerFn(R, H, w);
  const cav = cavity(q.rin, R, H, 0);
  if (!cav) return fail('wall', { size: 3 * w });
  q.zi0 = Math.max(cav[0], p.base ? q.zBase + w : 0);
  q.zi1 = q.hr ? (cavity(q.rin, R, H, q.hr) || [0, 0])[1] : cav[1];
  if (!(q.zi1 > q.zi0 + 0.001)) return fail('smallegg', { size: 0 });
  if (!halves) return q;

  // the joint
  const ratio = p.split > 0 ? p.split : (1 + WIDEST_U) / 2;
  q.split = ratio * H;
  q.amp = q.cracked ? p.toothd : 0;
  q.zLo = q.split - q.amp / 2;
  q.zHi = q.split + q.amp / 2;
  q.c = p.clearance;
  q.pitch = clamp(2 * w, 0.002, 0.006);
  q.depth = q.joint === 2 ? q.pitch / 4 : 0;
  q.bead = q.joint === 1 ? clamp(0.15 * w, 0.0003, 0.0008) : 0;
  q.collarH = q.joint === 2 ? TURNS * q.pitch : clamp(3 * w, 0.002, 0.008);
  q.top = q.zHi + q.collarH;                 // the collar's top
  q.ledge = q.top + q.c;                     // the recess's top
  q.tc = Math.max(w / 2, 0.0008);            // collar thickness
  const skin = Math.max(w / 2, 0.0004);
  let rmin = Infinity;
  for (let i = 0; i <= 64; i++) rmin = Math.min(rmin, radiusAt(R, H, q.zLo + ((q.ledge - q.zLo) * i) / 64));
  // ro: the collar's outer face (the thread's root), leaving a skin of the upper half outside the recess
  q.ro = rmin - q.c - skin - q.bead - q.depth;
  q.rci = q.ro - q.tc;
  q.slits = q.joint === 1 && w > 0.0015 + 1e-12;
  if (!(q.zLo > q.zi0 + 0.0005) || !(q.rin(q.zLo) > q.hr)) return fail('splitrange');
  if (!(q.ledge < q.zi1 - 0.0003) || !(q.rin(q.ledge) > q.hr)) return fail('splitrange');
  if (!(q.rci >= MIN_COLLAR_R) || !(q.rci > q.hr + 0.0002)) return fail('splitrange');
  // where the 45 degree chamfer under an inward collar starts
  const reach = Math.max(0, q.rin(q.zLo) - q.rci);
  q.zCh = q.zLo - reach;
  if (!(q.zCh > q.zi0)) return fail('splitrange');
  return q;
}

/** The smallest height, keeping the proportions, at which the sizes work; 0 when none is found. */
function smallestHeight(p) {
  const at = (f) => measure({ ...p, radius: p.radius * f, height: p.height * f, split: 0 });
  let lo = 1, hi = 1;
  while (at(hi).problem) { lo = hi; hi *= 1.5; if (hi > 4096) return 0; }
  if (hi === 1) return p.height;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (at(m).problem) lo = m; else hi = m; }
  return p.height * hi;
}

export function eggPlan(p) {
  if (eggPlain(p)) return { problem: null };
  const q = measure(p), bad = q.problem;
  if (bad && (bad.code === 'splitrange' || bad.code === 'smallegg')) {
    const auto = bad.code === 'splitrange' && !measure({ ...p, split: 0 }).problem;
    if (auto) {
      const ok = [];
      for (let i = 2; i <= 180; i++) if (!measure({ ...p, split: i / 200 }).problem) ok.push(i / 200);
      if (ok.length) q.problem = { code: 'split', low: Math.ceil(ok[0] * 100), high: Math.floor(ok[ok.length - 1] * 100) };
    } else q.problem = { code: 'small', size: smallestHeight(p) };
  }
  return q;
}

/* ---------- the mesher ---------- */

function builder() {
  const pts = [], faces = [], seen = new Map();
  const v = (a, r, z) => {
    const axis = r <= 1e-12, key = (axis ? 'x' : a + ' ' + r) + ' ' + z;
    let i = seen.get(key);
    if (i === undefined) { i = pts.length; seen.set(key, i); pts.push(axis ? [0, 0, z] : [r * Math.cos(a), r * Math.sin(a), z]); }
    return i;
  };
  const tri = (a, b, c) => { if (a !== b && b !== c && a !== c) faces.push([a, b, c]); };
  const face = (loop) => {
    const f = loop.filter((q, i) => q !== loop[(i + 1) % loop.length]);
    if (f.length >= 3 && new Set(f).size === f.length) faces.push(f);
  };
  return { pts, faces, v, tri, face };
}

/** Flat four-cornered faces are kept; twisted ones become two triangles. */
function quad(b, a, c, d, e) {
  const loop = [a, c, d, e].filter((q, i, l) => q !== l[(i + 1) % 4]);
  if (loop.length < 3 || new Set(loop).size !== loop.length) return;
  if (loop.length === 3) { b.faces.push(loop); return; }
  const [p0, p1, p2, p3] = loop.map((i) => b.pts[i]);
  const s = (x, y) => [x[0] - y[0], x[1] - y[1], x[2] - y[2]];
  const u = s(p1, p0), w = s(p2, p0), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const l = Math.hypot(n[0], n[1], n[2]), o = s(p3, p0);
  if (l > 0 && Math.abs(n[0] * o[0] + n[1] * o[1] + n[2] * o[2]) / l < 1e-10) b.faces.push(loop);
  else { b.tri(loop[0], loop[1], loop[2]); b.tri(loop[0], loop[2], loop[3]); }
}

/**
 * Join column A (angle a0) to column B (angle a1, the next one round). A column is a list of runs; a run is {pts:[[r,z]]}
 * or, along a helix, {pts, u:[...]} where u is the helix coordinate that says which points belong together.
 */
function zip(b, A, a0, B, a1, turn = 0) {
  for (let s = 0; s < A.length; s++) {
    const P = A[s].pts.map(([r, z]) => b.v(a0.key, r, z)), Q = B[s].pts.map(([r, z]) => b.v(a1.key, r, z));
    const uP = A[s].u, uQ = B[s].u && (turn ? B[s].u.map((u) => u - turn) : B[s].u);
    if (!uP) {
      // point by point; a face's order (i, k), (i, k+1), (i+1, k+1), (i+1, k) is outward for a counter-clockwise outline
      for (let i = 0; i + 1 < P.length; i++) quad(b, P[i], Q[i], Q[i + 1], P[i + 1]);
      continue;
    }
    // zip along the helix: run direction is the same in both columns (u rising or falling)
    const dir = uP[uP.length - 1] >= uP[0] ? 1 : -1;
    let i = 0, j = 0;
    while (i + 1 < P.length || j + 1 < Q.length) {
      const stepP = j + 1 >= Q.length || (i + 1 < P.length && dir * (uP[i + 1] - uQ[j + 1]) <= 0);
      if (stepP) { b.tri(P[i], Q[j], P[i + 1]); i++; } else { b.tri(P[i], Q[j], Q[j + 1]); j++; }
    }
  }
}

/* ---------- outlines ---------- */

/** The outer outline from z0 up to z1: the sample rings of `steps` between, the ends exact. */
function outer(R, H, z0, z1, steps) {
  const out = [[radiusAt(R, H, z0), z0]];
  for (let i = 1; i < steps; i++) {
    const t = -Math.PI / 2 + (Math.PI * i) / steps, z = zOfT(H, t);
    if (z > z0 + 1e-7 && z < z1 - 1e-7) out.push([R * Math.cos(t) * (1 - 0.22 * Math.sin(t)), z]);
  }
  out.push([radiusAt(R, H, z1), z1]);
  return out;
}
/** A fixed number of rings from z0 to z1, closer at the ends (for edges that move from column to column). */
function spaced(f, z0, z1, n) {
  return Array.from({ length: n + 1 }, (_, i) => { const z = i === 0 ? z0 : i === n ? z1 : z0 + ((z1 - z0) * (1 - Math.cos((Math.PI * i) / n))) / 2; return [f(z), z]; });
}
const run = (pts) => ({ pts });

/* ---------- a whole egg: hollow, or solid with a base or a hole ---------- */

function whole(q, p, b) {
  const { R, H, hr, zBase } = q, n = EGG_WHOLE_SIDES;
  const zTop = hr ? zWhere(R, H, hr, (H * (1 + WIDEST_U)) / 2, H) : H;
  const out = outer(R, H, zBase, zTop, 24);
  if (!hr) out[out.length - 1] = [0, H];
  // a hollow egg's hole is in the top only; a solid one's goes right through
  if (!p.base) out[0] = hr && !q.hollow ? [hr, zWhere(R, H, hr, 0, (H * (1 + WIDEST_U)) / 2)] : [0, 0];
  const bottomZ = out[0][1];
  const runs = [run([[q.hollow ? 0 : hr, bottomZ], out[0]]), run(out)];
  if (q.hollow) {
    const cav = spaced(q.rin, q.zi0, q.zi1, 32).reverse();
    cav[0] = [hr, q.zi1];
    if (!p.base) cav[cav.length - 1] = [0, q.zi0];
    // the top (through the hole or over the axis), down the cavity, back along the axis
    runs.push(run([out[out.length - 1], cav[0]]), run(cav), run([cav[cav.length - 1], [0, q.zi0]]), run([[0, q.zi0], [0, bottomZ]]));
  } else runs.push(run([out[out.length - 1], [hr, zTop]]), run([[hr, zTop], [hr, bottomZ]]));
  const angles = Array.from({ length: n }, (_, i) => (TAU * i) / n);
  for (let k = 0; k < n; k++) zip(b, runs, { key: angles[k] }, runs, { key: angles[(k + 1) % n] });
}

/* ---------- the thread ---------- */

/** The thread's faces at angle `a`, between z0 and z1: {pts, u} going up. `female` is the recess that goes over it. */
function threadRun(q, a, female, z1) {
  const { pitch: P, depth: d, ro, c, split, top } = q, shift = (P * a) / TAU;
  const slope = c * Math.SQRT2;   // a 45 degree flank c away, measured square to it
  const full = (phi) => {
    const t = (3 * P / 8 - Math.abs(phi)) / (P / 4) * d;
    return female ? ro + clamp(t + slope, c, d + c) : ro + clamp(t, 0, d);
  };
  const phiOf = (z) => { const x = (z - split - shift) / P; return (x - Math.round(x)) * P; };
  const taper = (z) => clamp(Math.min((z - split) / (P / 4), (top - z) / (P / 4)), 0, 1);
  const rest = female ? ro + d + c : ro;   // where both ridges have faded away
  const at = (z) => rest + (full(phiOf(z)) - rest) * taper(z);
  // the corners of the profile, in heights from a crest: where the face leaves a flat
  const bends = female
    ? [(3 * P) / 8 - ((c - slope) / d) * (P / 4), (3 * P) / 8 - ((d + c - slope) / d) * (P / 4)]
    : [P / 8, (3 * P) / 8];
  const zs = [split, split + P / 4, top - P / 4, top];
  for (let j = -2; j <= Math.ceil(TURNS) + 2; j++) for (const s of bends) for (const phi of [-s, s]) zs.push(split + shift + j * P + phi);
  if (z1 > top) zs.push(z1);
  const list = [...new Set(zs.map((z) => clamp(z, split, z1)))].sort((x, y) => x - y);
  return { pts: list.map((z) => [at(z), z]), u: list.map((z) => z - shift) };
}

/* ---------- the halves ---------- */

/** The bead (or its groove): a half round standing `bead` out of radius `r`, round the height zc. */
const beadRing = (r, zc, bead) => Array.from({ length: 9 }, (_, i) => { const f = -Math.PI / 2 + (Math.PI * i) / 8; return [i % 8 ? r + bead * Math.cos(f) : r, zc + bead * Math.sin(f)]; });
/** The groove `c` away from that bead all round, meeting the wall at r + c: a circle of bead + c (drawn just outside it). */
const grooveRing = (r, zc, bead, c) => {
  const big = (bead + c) / Math.cos(Math.PI / 32), end = Math.acos(Math.min(1, c / big));
  return Array.from({ length: 17 }, (_, i) => { const f = -end + (2 * end * i) / 16; return [i % 16 ? r + big * Math.cos(f) : r + c, zc + big * Math.sin(f)]; });
};

function halfParts(q, p) {
  const { R, H, hr, zBase, ro, rci, c, top, ledge, zLo, zCh, joint } = q;
  const turn = joint === 2 ? q.pitch : 0;
  const crack = q.cracked ? crackLine(Math.round(p.teeth), q.amp) : null;
  const { angles, off } = columns(EGG_SIDES, crack);
  const zc = q.zHi + q.collarH * 0.6;

  // lower half: axis, base, outer up to the edge, rim in to the collar, up it, over, down inside, chamfer, cavity
  const lower = (k, _n, slit = false) => {
    const zs = q.split + off[k], bz = p.base ? zBase : 0;
    const out = q.cracked ? [...outer(R, H, bz, zLo, 48), ...[1, 2, 3, 4].map((i) => { const z = zLo + ((zs - zLo) * i) / 4; return [radiusAt(R, H, z), z]; })] : outer(R, H, bz, zs, 48);
    if (!p.base) out[0] = [0, 0];
    const A = [ro, zs], B = [rci, zs], edge = out[out.length - 1];
    const runs = [run([[0, bz], out[0]]), run(out)];
    if (joint === 2) {
      const male = threadRun(q, angles[k], false, top);
      runs.push(run([edge, male.pts[0]]), male, run([male.pts[male.pts.length - 1], [rci, top]]), run([[rci, top], [rci, zLo]]));
    } else {
      const face = joint === 1 ? [A, ...beadRing(ro, zc, q.bead), [ro, top]] : [A, [ro, top]];
      runs.push(run([edge, A]));
      if (slit) runs.push(run([A, B]), run([B, [rci, zLo]]));
      else runs.push(run(face), run([[ro, top], [rci, top]]), run([[rci, top], B]), run([B, [rci, zLo]]));
    }
    const cav = spaced(q.rin, q.zi0, zCh, 32).reverse();
    cav[cav.length - 1] = [p.base ? cav[cav.length - 1][0] : 0, q.zi0];
    runs.push(run([[rci, zLo], cav[0]]), run(cav), run([cav[cav.length - 1], [0, q.zi0]]), run([[0, q.zi0], [0, bz]]));
    return runs;
  };

  // upper half: rim at the edge (the gap of a crack above it), outer up, top, cavity down to the recess, the recess down
  const flat = p.base ? Math.max(q.hr ? 2 * hr + 0.002 : 0, 0.003) / 2 : 0;
  const zTop = p.base ? zWhere(R, H, flat, (H * (1 + WIDEST_U)) / 2, H) : hr ? zWhere(R, H, hr, (H * (1 + WIDEST_U)) / 2, H) : H;
  const upper = (k) => {
    const zs = q.split + off[k] + (q.cracked ? c : 0);
    const out = q.cracked
      ? [...[0, 1, 2, 3].map((i) => { const z = zs + ((q.zHi + c - zs) * i) / 4; return [radiusAt(R, H, z), z]; }), ...outer(R, H, q.zHi + c, zTop, 48)]
      : outer(R, H, zs, zTop, 48);
    if (!p.base && !hr) out[out.length - 1] = [0, H];
    const last = out[out.length - 1], runs = [run(out)];
    const cav = spaced(q.rin, ledge, q.zi1, 32).reverse();
    cav[0] = [hr, q.zi1];
    runs.push(run([last, [hr, last[1]]]), run([[hr, last[1]], cav[0]]), run(cav));
    // the recess, going down from its ledge to the rim
    if (joint === 2) {
      const f = threadRun(q, angles[k], true, ledge);
      const down = { pts: f.pts.slice().reverse(), u: f.u.slice().reverse() };
      runs.push(run([cav[cav.length - 1], down.pts[0]]), down);
    } else if (joint === 1) {
      const groove = grooveRing(ro, zc, q.bead, c).reverse();
      runs.push(run([cav[cav.length - 1], [ro + c, ledge]]), run([[ro + c, ledge], groove[0]]), run(groove), run([groove[groove.length - 1], [ro + c, zs]]));
    } else runs.push(run([cav[cav.length - 1], [ro + c, ledge]]), run([[ro + c, ledge], [ro + c, zs]]));
    const inner = runs[runs.length - 1].pts;
    runs.push(run([inner[inner.length - 1], out[0]]));
    return runs;
  };
  return { angles, lower, upper, turn };
}

/** The slit's two walls in the lower half: the collar's section at column k. */
function slitWall(b, angle, runs, flip) {
  // runs 3 (the outer face with its bead), 4 (top), 5 (inner face): from A round to B
  const loop = [...runs[3].pts, ...runs[4].pts.slice(1), ...runs[5].pts.slice(1)].map(([r, z]) => b.v(angle, r, z));
  b.face(flip ? loop.reverse() : loop);
}

function halves(q, p, b) {
  const part = halfParts(q, p), { angles } = part, n = angles.length;
  const parts = [];
  // lower
  {
    const m = builder();
    const slitAt = q.slits ? new Set([0, 1, 2].map((i) => Math.round((i * n) / 3 + n / 12) % n)) : new Set();
    const cache = [], full = (k) => cache[k] || (cache[k] = part.lower(k));
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n, a = { key: angles[k] }, z = { key: angles[j] };
      if (slitAt.has(k)) {
        const P = part.lower(k, false, true), Q = part.lower(j, false, true);
        // the cut face B to rci, zLo is run 4 in the slit outline and run 6 in the full one
        zip(m, P, a, Q, z);
        slitWall(m, angles[k], full(k), true);
        slitWall(m, angles[j], full(j), false);
      } else zip(m, full(k), a, full(j), z, j ? 0 : part.turn);
    }
    parts.push(m);
  }
  // upper
  {
    const m = builder();
    const cache = [], at = (k) => cache[k] || (cache[k] = part.upper(k));
    for (let k = 0; k < n; k++) { const j = (k + 1) % n; zip(m, at(k), { key: angles[k] }, at(j), { key: angles[j] }, j ? 0 : part.turn); }
    parts.push(m);
  }
  // side by side, open side up: the upper one turned over about the x axis (turned, not mirrored)
  const gap = Math.max(0.003, 0.2 * q.R);
  const wide = q.R * 1.03;
  parts.forEach((m, i) => {
    const pts = i ? m.pts.map(([x, y, z]) => [x, -y, -z]) : m.pts;
    let low = Infinity;
    for (const pt of pts) low = Math.min(low, pt[2]);
    const dx = (i ? 1 : -1) * (wide + gap / 2), from = b.pts.length;
    for (const [x, y, z] of pts) b.pts.push([x + dx, y, z - low]);
    for (const f of m.faces) b.faces.push(f.map((v) => v + from));
  });
}

export function eggSolid(p) {
  const q = measure(p), b = builder();
  if (q.halves) halves(q, p, b);
  else {
    whole(q, p, b);
    let low = Infinity;   // on the ground: the flat base, or the lower mouth of a hole
    for (const pt of b.pts) low = Math.min(low, pt[2]);
    for (const pt of b.pts) pt[2] -= low;
  }
  return { pts: b.pts, faces: b.faces, sharp: true };
}
