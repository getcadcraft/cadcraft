/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mline-edit.js — the geometry of MLEDIT: where two multilines cross or meet. No DOM.
 *
 * A multiline is a set of ordinary parallel lines / polylines. MLINE marks them with a shared id in extended data
 * (e.xd.CADCRAFT_MLINE = [[1000, id], [1070, number of lines]], one such pair per multiline the object belongs to: a
 * corner joined from two multilines belongs to both), so undo, erase, BREAK, TRIM, save and reload carry it. Objects without a mark
 * (drawings made before) are taken by their shape: the lines parallel to the picked one, on its layer, at the spacing of its
 * neighbors, running the same stretch.
 *
 *   marksOf(e) · withMarks(e, marks) · newMarkId()
 *   runOf(e, pool)                       → ids of the objects of the multiline e belongs to (all its legs that e runs along)
 *   planMledit(kind, first, second, pool) kind: 'CC' 'OC' 'MC' (closed, open, merged cross) 'CT' 'OT' 'MT' (tees; first = stem)
 *                                        'CO' (corner). first / second = { e, point } (the pick). pool = the lines and
 *                                        polylines of the space. → { update: [[id, entity]], remove: [id], add: [entity] }
 *                                        | { error: 'type' | 'arc' | 'same' | 'nocross' | 'closed' }
 */
import { subEntity } from './geom.js';

export const APP = 'CADCRAFT_MLINE';
export const KINDS = ['CC', 'OC', 'MC', 'CT', 'OT', 'MT', 'CO'];
const PARALLEL = 1e-7;   // sine of the angle two segments may differ by and still be parallel

// ---------------------------------------------------------------------------- the mark

export function marksOf(e) {
  const rows = e?.xd?.[APP];
  if (!Array.isArray(rows)) return [];
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    if (!Array.isArray(rows[i]) || rows[i][0] !== 1000 || typeof rows[i][1] !== 'string' || !rows[i][1]) continue;
    const n = Array.isArray(rows[i + 1]) && rows[i + 1][0] === 1070 ? rows[i + 1][1] | 0 : 0;
    if (!out.some((m) => m.id === rows[i][1])) out.push({ id: rows[i][1], n: n > 0 && n <= 8 ? n : 8 });
  }
  return out;
}
export function withMarks(e, marks) {
  const xd = { ...(e.xd || {}) };
  if (marks.length) xd[APP] = marks.flatMap((m) => [[1000, m.id], [1070, m.n]]); else delete xd[APP];
  const out = { ...e };
  if (Object.keys(xd).length) out.xd = xd; else delete out.xd;
  return out;
}
export const newMarkId = () => 'ml' + Math.random().toString(36).slice(2, 12);
const shares = (a, b) => { const ids = marksOf(b).map((m) => m.id); return marksOf(a).some((m) => ids.includes(m.id)); };

// ---------------------------------------------------------------------------- segments and runs

const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const along = (p, u, s) => ({ x: p.x + u.x * s, y: p.y + u.y * s });

const usable = (e) => e && (e.type === 'line' || (e.type === 'poly' && Array.isArray(e.pts) && e.pts.length > 1));
const vertices = (e) => (e.type === 'line' ? [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }] : e.pts);
const segCount = (e) => (e.type === 'line' ? 1 : e.closed ? e.pts.length : e.pts.length - 1);
const hasArc = (e) => e.type === 'poly' && e.pts.some((p, i) => Math.abs(p.b || 0) > 1e-12 && (e.closed || i < e.pts.length - 1));

function segment(e, k) {
  const v = vertices(e), a = v[k], b = v[(k + 1) % v.length];
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  if (!(L > 0)) return null;
  return { e, k, a, b, L, u: { x: (b.x - a.x) / L, y: (b.y - a.y) / L } };
}
const segments = (e) => Array.from({ length: segCount(e) }, (_, k) => segment(e, k)).filter(Boolean);

function distToSeg(s, q) {
  const t = Math.max(0, Math.min(s.L, dot(sub(q, s.a), s.u)));
  return Math.hypot(q.x - s.a.x - s.u.x * t, q.y - s.a.y - s.u.y * t);
}

/** The objects that can belong to the same multiline as e. */
function kin(e, pool) {
  if (marksOf(e).length) return pool.filter((o) => usable(o) && (o === e || shares(e, o)));
  return pool.filter((o) => usable(o) && (o === e || (!marksOf(o).length && o.layer === e.layer)));
}

/**
 * The parallel lines that run with the segment `seed`: { origin, u, n, lines: [{ o, segs, lo, hi }] } sorted by o, the offset
 * across the run (along n). Each line may be several collinear pieces (a line broken earlier).
 */
function bundle(seed, family) {
  const u = seed.u, n = { x: -u.y, y: u.x }, origin = seed.a, marked = marksOf(seed.e).length > 0;
  const mag = Math.max(Math.abs(origin.x), Math.abs(origin.y), seed.L);
  const same = mag * 1e-11;
  const found = [];
  for (const e of family) {
    for (const s of segments(e)) {
      if (Math.abs(cross(u, s.u)) > PARALLEL) continue;
      const t0 = dot(sub(s.a, origin), u), t1 = dot(sub(s.b, origin), u);
      found.push({ seg: s, o: (dot(sub(s.a, origin), n) + dot(sub(s.b, origin), n)) / 2, lo: Math.min(t0, t1), hi: Math.max(t0, t1) });
    }
  }
  found.sort((a, b) => a.o - b.o);
  const lines = [];
  for (const f of found) {
    let l = lines[lines.length - 1];
    if (!l || f.o - l.o > same) lines.push((l = { o: f.o, segs: [], lo: Infinity, hi: -Infinity }));
    l.segs.push(f); l.lo = Math.min(l.lo, f.lo); l.hi = Math.max(l.hi, f.hi);
  }
  const home = lines.find((l) => l.segs.some((f) => f.seg.e === seed.e && f.seg.k === seed.k));
  const stretch = (l) => Math.min(l.hi, home.hi) - Math.max(l.lo, home.lo);
  const near = lines.filter((l) => l === home || stretch(l) >= 0.5 * Math.min(l.hi - l.lo, home.hi - home.lo));
  const at = near.indexOf(home);
  let d = Infinity, next = null;
  for (const l of [near[at - 1], near[at + 1]]) if (l && Math.abs(l.o - home.o) < d) { d = Math.abs(l.o - home.o); next = l; }
  const picked = [home];
  // by shape only, lines further apart than half their common length are not one multiline
  const fits = !!next && (marked || d <= 0.5 * stretch(next));
  if (fits) {
    const max = marked ? Math.max(...marksOf(seed.e).map((m) => m.n)) : 8;
    let down = at - 1, up = at + 1;
    while (picked.length < max) {
      const gd = near[down] ? near[down + 1].o - near[down].o : Infinity, gu = near[up] ? near[up].o - near[up - 1].o : Infinity;
      if (Math.min(gd, gu) > d * 1.25) break;
      if (gd <= gu) picked.unshift(near[down--]); else picked.push(near[up++]);
    }
  }
  return { origin, u, n, lines: picked, spacing: fits ? d : 0, len: seed.L, mag };
}

const entitiesOf = (b) => [...new Set(b.lines.flatMap((l) => l.segs.map((f) => f.seg.e)))];

export function runOf(e, pool) {
  if (!usable(e)) return [];
  const family = kin(e, pool), ids = new Set([e.id]);
  for (const s of segments(e)) for (const o of entitiesOf(bundle(s, family))) ids.add(o.id);
  return [...ids];
}

// ---------------------------------------------------------------------------- one crossing

/** Where line i of A crosses line j of B: the point, and its place along each. */
function grid(A, B) {
  const den = cross(A.u, B.u);
  return A.lines.map((la) => B.lines.map((lb) => {
    const pa = along(A.origin, A.n, la.o), pb = along(B.origin, B.n, lb.o);
    const P = along(pa, A.u, cross(sub(pb, pa), B.u) / den);
    return { P, a: dot(sub(P, A.origin), A.u), b: dot(sub(P, B.origin), B.u) };
  }));
}
const span = (v) => [Math.min(...v), Math.max(...v)];

/** The piece of a line that runs right across [s0, s1]. */
function across(line, s0, s1, tol) { return line.segs.find((f) => f.lo <= s0 + tol && f.hi >= s1 - tol) || null; }

/** A cut of the stretch s0..s1 out of a line: { seg, gap: [f0, f1], P0, P1 } in the segment's own direction. */
function gapOp(run, line, c0, c1, tol) {
  const f = across(line, c0.s, c1.s, tol);
  if (!f) return null;
  const s = f.seg, local = (P) => dot(sub(P, s.a), s.u) / s.L;
  const ends = [{ t: local(c0.P), P: c0.P }, { t: local(c1.P), P: c1.P }].sort((a, b) => a.t - b.t);
  return { seg: s, gap: [ends[0].t, ends[1].t], P0: ends[0].P, P1: ends[1].P };
}

/** The line ends at c (a crossing { s, P }) and keeps the side `dir` (+1 = larger s). A short line is lengthened by up to `reach`. */
function endOp(line, c, dir, reach, tol) {
  let best = null, gapBest = Infinity;
  for (const f of line.segs) {
    const near = dir > 0 ? f.lo : -f.hi, far = dir > 0 ? f.hi : -f.lo, at = c.s * dir;
    if (far <= at + tol) continue;
    const gap = Math.max(0, near - at);
    if (gap <= reach + tol && gap < gapBest) { best = f; gapBest = gap; }
  }
  if (!best) return null;
  const s = best.seg;
  if (s.e.type === 'poly' && s.e.closed) return { error: 'closed' };
  const t = dot(sub(c.P, s.a), s.u) / s.L, keep = dir * Math.sign(dot(s.u, sub(best.hiPoint, best.loPoint)));
  if (keep > 0 ? t < -tol / s.L && s.k !== 0 : t > 1 + tol / s.L && s.k !== segCount(s.e) - 1) return null;   // only a free end can be lengthened
  return { seg: s, end: t, keep, P: c.P };
}

/** Which side of the crossing the pick keeps: +1 or -1 along the run. */
function keptSide(run, seg, point, c0, c1) {
  const at = dot(sub(point, run.origin), run.u), mid = (c0 + c1) / 2;
  if (at > c1) return 1;
  if (at < c0) return -1;
  const lo = Math.min(...run.lines.flatMap((l) => l.segs.map((f) => f.lo))), hi = Math.max(...run.lines.flatMap((l) => l.segs.map((f) => f.hi)));
  if (hi - c1 > c0 - lo) return 1;
  if (hi - c1 < c0 - lo) return -1;
  return at >= mid ? 1 : -1;
}

/** The cuts and the joins for this kind at the crossing of bundles A and B → { ops, joins } | { error }. */
function solve(kind, A, B, pickA, pickB, G) {
  const m = A.lines.length, k = B.lines.length, ops = [], joins = [];
  const spacing = Math.max(A.spacing, B.spacing), tol = Math.max(spacing * 1e-6, Math.max(A.mag, B.mag) * 1e-11);
  const ai = [...Array(m).keys()], bj = [...Array(k).keys()];
  const aRange = (i) => span(bj.map((j) => G[i][j].a)), bRange = (j) => span(ai.map((i) => G[i][j].b));
  const aBand = span(G.flat().map((c) => c.a)), bBand = span(G.flat().map((c) => c.b));
  const reach = (aBand[1] - aBand[0]) + (bBand[1] - bBand[0]) + spacing;
  const onA = (i, j) => ({ s: G[i][j].a, P: G[i][j].P }), onB = (j, i) => ({ s: G[i][j].b, P: G[i][j].P });
  const jOf = (i, s) => bj.find((j) => G[i][j].a === s), iOf = (j, s) => ai.find((i) => G[i][j].b === s);
  const outer = (n) => (n > 1 ? [0, n - 1] : [0]);

  /** Cut line i of A over the B lines; line j of B over the A lines. */
  const gapA = (i) => { const r = aRange(i); const op = gapOp(A, A.lines[i], onA(i, jOf(i, r[0])), onA(i, jOf(i, r[1])), tol); if (op) ops.push(op); return op; };
  const gapB = (j) => { const r = bRange(j); const op = gapOp(B, B.lines[j], onB(j, iOf(j, r[0])), onB(j, iOf(j, r[1])), tol); if (op) ops.push(op); return op; };
  const passes = (run, lines, range) => lines.every((l, i) => across(l, ...range(i), tol));

  if (kind === 'CC' || kind === 'OC' || kind === 'MC') {
    if (!passes(A, A.lines, aRange) || !passes(B, B.lines, bRange)) return { error: 'nocross' };
    // a multiline of one line has no width: what crosses it is split where they meet
    for (const i of ai) { if ((kind !== 'MC' || outer(m).includes(i)) && !gapA(i)) return { error: 'nocross' }; }
    if (kind !== 'CC') for (const j of outer(k)) if (!gapB(j)) return { error: 'nocross' };
    if (kind === 'MC' && m > 1 && k > 1) for (const i of outer(m)) for (const j of outer(k)) joins.push(G[i][j].P);
    return ops.length ? { ops, joins } : { error: 'nocross' };
  }

  const da = keptSide(A, null, pickA, ...aBand);
  const nearB = (i) => { const r = aRange(i); return da > 0 ? r[1] : r[0]; };
  const endA = (i, j) => {
    const op = endOp(A.lines[i], onA(i, j), da, reach, tol);
    if (!op) return { error: 'nocross' };
    if (op.error) return op;
    ops.push(op); return null;
  };

  if (kind === 'CO') {
    const db = keptSide(B, null, pickB, ...bBand);
    // outside in: the line furthest from the other run's kept side first
    const order = (run, other, dir) => run.lines.map((l, i) => i).sort((x, y) => (run.lines[x].o - run.lines[y].o) * dot(run.n, other.u) * dir);
    const oa = order(A, B, db), ob = order(B, A, da), pairs = Math.min(m, k);
    for (let r = 0; r < m; r++) { const bad = endA(oa[r], ob[Math.min(r, k - 1)]); if (bad) return bad; }
    for (let r = 0; r < k; r++) {
      const j = ob[r], i = oa[Math.min(r, m - 1)];
      const op = endOp(B.lines[j], onB(j, i), db, reach, tol);
      if (!op) return { error: 'nocross' };
      if (op.error) return op;
      ops.push(op);
    }
    for (let r = 0; r < pairs; r++) joins.push(G[oa[r]][ob[r]].P);
    return { ops, joins };
  }

  // tees: the stem (A) ends at the second run (B), which passes
  if (!passes(B, B.lines, bRange)) return { error: 'nocross' };
  const jn = jOf(0, nearB(0));
  const inner = bj.filter((j) => j > 0 && j < k - 1).sort((x, y) => (G[0][y].a - G[0][x].a) * da);   // nearest the kept side first
  for (const i of ai) {
    const mergedInner = kind === 'MT' && i > 0 && i < m - 1 && inner.length;
    const bad = endA(i, mergedInner ? inner[0] : jn);
    if (bad) return bad;
  }
  if (kind !== 'CT' && m > 1) {
    if (!gapB(jn)) return { error: 'nocross' };
    if (kind === 'MT') for (const i of outer(m)) joins.push(G[i][jn].P);
  }
  return { ops, joins };
}

// ---------------------------------------------------------------------------- cutting the objects

const setEnd = (e, last, P) => {
  if (e.type === 'line') return last ? { ...e, x2: P.x, y2: P.y } : { ...e, x1: P.x, y1: P.y };
  const pts = e.pts.slice(), i = last ? pts.length - 1 : 0;
  pts[i] = { ...pts[i], x: P.x, y: P.y };
  return { ...e, pts };
};

/** The pieces left of an object after one cut; the cut ends land exactly on the crossing points. */
function cut(op) {
  const { seg } = op, e = seg.e, n = segCount(e);
  if (op.gap) {
    const p = seg.k + op.gap[0], q = seg.k + op.gap[1];
    if (e.type === 'poly' && e.closed) {
      const open = { ...e, closed: false, pts: [...e.pts, ...e.pts, { ...e.pts[0] }] };
      let piece = subEntity(open, q, p + n);
      if (!piece) return [];
      piece = setEnd(setEnd(piece, false, op.P1), true, op.P0);
      return [piece];
    }
    const out = [];
    const head = p > 1e-9 ? subEntity(e, 0, p) : null, tail = q < n - 1e-9 ? subEntity(e, q, n) : null;
    if (head) out.push(setEnd(head, true, op.P0));
    if (tail) out.push(setEnd(tail, false, op.P1));
    return out;
  }
  const p = seg.k + op.end;
  if (op.keep > 0) {
    if (p <= 1e-9) return [p < 0 || seg.k === 0 ? setEnd(e, false, op.P) : subEntity(e, 0, n)];
    const piece = subEntity(e, p, n);
    return piece ? [setEnd(piece, false, op.P)] : [];
  }
  if (p >= n - 1e-9) return [setEnd(e, true, op.P)];
  const piece = subEntity(e, 0, p);
  return piece ? [setEnd(piece, true, op.P)] : [];
}

const LOOK = ['layer', 'color', 'lt', 'ltype', 'linetype', 'lts', 'ltscale', 'lw', 'lineweight', 'w', 'width', 'thickness', 'z', 'transparency', 'alpha', 'plotStyle'];
const look = (e) => JSON.stringify([LOOK.map((k) => e[k] ?? null), Object.entries(e.xd || {}).filter(([k]) => k !== APP).sort()]);

/** Two open pieces meeting at P as one polyline, or null when their properties differ. */
function join(a, b, P) {
  if (look(a) !== look(b)) return null;
  const atP = (p) => Math.hypot(p.x - P.x, p.y - P.y) <= 1e-9 * Math.max(1, Math.abs(P.x), Math.abs(P.y));
  const run = (e, endAtP) => {
    const v = vertices(e).map((p) => ({ x: p.x, y: p.y, b: 0 }));
    if (atP(v[v.length - 1])) return endAtP ? v : v.reverse();
    if (atP(v[0])) return endAtP ? v.reverse() : v;
    return null;
  };
  const x = run(a, true), y = run(b, false);
  if (!x || !y) return null;
  const marks = marksOf(a);
  for (const m of marksOf(b)) if (!marks.some((o) => o.id === m.id)) marks.push(m);
  const out = { ...a, type: 'poly', closed: false, pts: [...x, ...y.slice(1)] };
  delete out.x1; delete out.y1; delete out.x2; delete out.y2;
  return withMarks(out, marks);
}

// ---------------------------------------------------------------------------- the whole thing

export function planMledit(kind, first, second, pool) {
  if (!KINDS.includes(kind)) return { error: 'type' };
  if (!usable(first.e) || !usable(second.e)) return { error: 'type' };
  const famA = kin(first.e, pool), famB = kin(second.e, pool);
  const As = segments(first.e).map((s) => bundle(s, famA)), Bs = segments(second.e).map((s) => bundle(s, famB));
  const has = (b, e) => entitiesOf(b).includes(e);
  const tries = [];
  let same = false;
  for (const A of As) for (const B of Bs) {
    if (Math.abs(cross(A.u, B.u)) <= 1e-6) { if (has(A, second.e)) same = true; continue; }
    const G = grid(A, B);
    const c = G.flat().reduce((s, g) => ({ x: s.x + g.P.x / (G.length * G[0].length), y: s.y + g.P.y / (G.length * G[0].length) }), { x: 0, y: 0 });
    const d = Math.hypot(c.x - first.point.x, c.y - first.point.y) + Math.hypot(c.x - second.point.x, c.y - second.point.y);
    tries.push({ A, B, G, d });
  }
  if (first.e === second.e) return { error: 'same' };
  if ([first.e, second.e, ...[...As, ...Bs].flatMap(entitiesOf)].some(hasArc)) return { error: 'arc' };   // before anything is said about where they meet
  if (!tries.length) return { error: same ? 'same' : 'nocross' };
  for (const b of [...As, ...Bs]) for (const l of b.lines) for (const f of l.segs) {
    const s = f.seg, forward = dot(s.u, b.u) > 0;
    f.loPoint = forward ? s.a : s.b; f.hiPoint = forward ? s.b : s.a;
  }
  tries.sort((a, b) => a.d - b.d);
  let found = null, why = null;
  for (const c of tries) {
    // the two runs must be two sets of lines
    if (entitiesOf(c.A).some((e) => e === second.e) && entitiesOf(c.B).some((e) => e === first.e)) { why ||= 'same'; continue; }
    const r = solve(kind, c.A, c.B, first.point, second.point, c.G);
    if (r.error) { why ||= r.error; continue; }
    found = { ...r, A: c.A, B: c.B };
    break;
  }
  if (!found) return { error: why || 'nocross' };

  // one cut per object
  const cuts = new Map();
  for (const op of found.ops) {
    const id = op.seg.e.id;
    if (cuts.has(id)) return { error: 'nocross' };
    cuts.set(id, op);
  }
  // runs found by their shape get a mark, on every one of their objects, when any of them changes
  const marks = new Map();   // id → marks
  for (const run of [found.A, found.B]) {
    const ents = entitiesOf(run);
    if (ents.length < 2 || !ents.some((e) => cuts.has(e.id)) || ents.some((e) => marksOf(e).length)) continue;
    const m = { id: newMarkId(), n: run.lines.length };
    for (const e of ents) marks.set(e.id, [m]);
  }
  const marked = (e, from) => (marks.has(from) ? withMarks(e, marks.get(from)) : e);
  let pieces = [];
  for (const [id, op] of cuts) for (const e of cut(op)) pieces.push({ from: id, e: marked(e, id) });
  for (const P of found.joins) {
    const at = (x) => vertices(x.e).some((p, i, v) => (i === 0 || i === v.length - 1) && Math.hypot(p.x - P.x, p.y - P.y) <= 1e-9 * Math.max(1, Math.abs(P.x), Math.abs(P.y)));
    const two = pieces.filter(at);
    if (two.length !== 2 || two[0].from === two[1].from) continue;
    const e = join(two[0].e, two[1].e, P);
    if (e) pieces = pieces.map((p) => (p === two[0] ? { from: p.from, e } : p)).filter((p) => p !== two[1]);
  }
  const update = [], remove = [], add = [], used = new Set();
  for (const p of pieces) {
    const x = { ...p.e }; delete x.id;
    if (!used.has(p.from)) { used.add(p.from); update.push([p.from, { ...x, id: p.from }]); } else add.push(x);
  }
  for (const id of cuts.keys()) if (!used.has(id)) remove.push(id);
  for (const [id, ms] of marks) if (!cuts.has(id)) update.push([id, withMarks(pool.find((e) => e.id === id), ms)]);
  return { update, remove, add };
}
