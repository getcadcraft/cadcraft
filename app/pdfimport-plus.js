/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — data fields and names of linetypes and blocks; the words are in pdfunder.js through t(). */
/**
 * pdfimport-plus.js — what PDFIMPORT does beyond lines, arcs, fills and text (MW.376). DOM-free, tested in Node.
 *
 *   dashLinetype(dash, scale, state)      a PDF dash pattern (points) → { lt, lts? } : the nearest standard linetype (by the shape of the
 *                                         pattern: dash to gap), with the object's own linetype scale; or a made one, "PDF-<n>"
 *   lineweightOf(pt)                      a stroke width in points → the nearest standard lineweight (mm), null for a hairline
 *   joinDrawnDashes(entities, opts)       short collinear lines with even gaps (no dash pattern in the PDF) → one line with a linetype
 *   findRepeats(entities, opts)           groups of connected objects equal under move and turn (never mirrored) → blocks "PDF-B<n>"
 *                                         and a reference at each place
 */
import { STANDARD, LINEWEIGHTS } from './linetypes.js';
import { ellipsePoints } from './geom.js';
import { flattenPoly } from './pdfimport-curves.js';

const TAU = 2 * Math.PI;
const norm = (a) => ((a % TAU) + TAU) % TAU;
const NAMES = ['DASHED', 'HIDDEN', 'CENTER', 'PHANTOM', 'DOT', 'DASHDOT', 'BORDER', 'DIVIDE'];
const sum = (a) => a.reduce((s, v) => s + Math.abs(v), 0);

/** A new state for a page's made linetypes: names and patterns, counted. */
export function ltState(taken = new Set()) { return { made: new Map(), taken, n: 0 }; }

/** The pattern a PDF dash array makes, in drawing units, signed as linetypes.js has it ([+dash, −gap, 0 dot, …]). */
export function patternFromDash(dash, scale) {
  let d = dash.slice();
  if (d.length % 2) d = d.concat(d);
  return d.map((v, i) => (i % 2 ? -1 : 1) * Math.abs(v) * scale);
}

/**
 * The linetype for a dash pattern (points; `scale` = drawing units per point). `period(name)` gives a standard linetype's length in the
 * drawing's units (default: its inch definition). → { lt, lts? } with lts the object's own linetype scale; `st.made` collects the made ones.
 */
export function dashLinetype(dash, scale, st, { period = (n) => sum(STANDARD[n]), ltscale = 1 } = {}) {
  const pat = patternFromDash(dash, scale);
  const len = sum(pat);
  if (!(len > 0)) return null;
  const nv = pat.map((v) => Math.abs(v) / len);
  let best = null;
  for (const n of NAMES) {
    const sp = STANDARD[n];
    if (sp.length !== pat.length) continue;
    const sl = sum(sp);
    const err = Math.max(...sp.map((v, i) => Math.abs(Math.abs(v) / sl - nv[i])));
    if (err > 0.06) continue;
    const size = Math.abs(Math.log(len / ltscale / period(n)));
    if (!best || err < best.err - 0.02 || (Math.abs(err - best.err) <= 0.02 && size < best.size)) best = { n, err, size };
  }
  if (best) {
    const k = len / ltscale / period(best.n);
    return { lt: best.n, ...(Math.abs(k - 1) > 0.02 ? { lts: +k.toPrecision(5) } : {}) };
  }
  const key = pat.map((v) => v.toPrecision(4)).join(',');
  let hit = st.made.get(key);
  if (!hit) {
    let n = st.made.size + 1;
    while (st.taken.has('PDF-' + n)) n++;
    const name = 'PDF-' + n;
    st.taken.add(name);
    hit = { name, description: 'PDF dash pattern', pattern: pat.map((v) => +(v / ltscale).toPrecision(6)) };
    st.made.set(key, hit);
  }
  return { lt: hit.name };
}

/** A stroke width in points → the nearest standard lineweight in mm; null for a hairline (the layer's own). */
export function lineweightOf(pt) {
  const mm = pt * 25.4 / 72;
  if (!(mm >= 0.025)) return null;
  let best = LINEWEIGHTS[0];
  for (const w of LINEWEIGHTS) if (Math.abs(w - mm) < Math.abs(best - mm)) best = w;
  return best;
}

const same = (a, b) => a.layer === b.layer && a.color === b.color && a.lw === b.lw && a.lt === b.lt && a.lts === b.lts;

/**
 * Lines drawn as many short pieces on one straight run, with even dashes and even gaps, become one line with a linetype. Strict: the same
 * layer, colour and lineweight, the same direction, on one line, at least four pieces, dashes within 12 % of each other (the end ones may
 * be shorter), gaps within 12 % of each other. → { entities, joined, linetypes? }  (the new list; `joined` = pieces folded away)
 */
export function joinDrawnDashes(entities, { scale = 1, st, period, ltscale = 1 } = {}) {
  const lines = [];
  entities.forEach((e, i) => { if (e.type === 'line' && e.lt === undefined && Math.hypot(e.x2 - e.x1, e.y2 - e.y1) > 0) lines.push(i); });
  const used = new Set(), out = [];
  const tol = 0.02 * scale;
  const buckets = new Map();
  for (const i of lines) {
    const e = entities[i];
    let a = norm(Math.atan2(e.y2 - e.y1, e.x2 - e.x1));
    if (a >= Math.PI - 1e-9) a -= Math.PI;
    const k = [e.layer, e.color, e.lw, Math.round(a / 0.002)].join('|');
    (buckets.get(k) || buckets.set(k, []).get(k)).push(i);
  }
  let joined = 0;
  for (const idxs of buckets.values()) {
    if (idxs.length < 4) continue;
    const e0 = entities[idxs[0]];
    const ang = Math.atan2(e0.y2 - e0.y1, e0.x2 - e0.x1), ux = Math.cos(ang), uy = Math.sin(ang);
    // pieces on one line (perpendicular offset), sorted along it
    const rows = [];
    for (const i of idxs) {
      const e = entities[i];
      if (Math.abs(Math.atan2(e.y2 - e.y1, e.x2 - e.x1) - ang) > 0.01 && Math.abs(Math.abs(Math.atan2(e.y2 - e.y1, e.x2 - e.x1) - ang) - Math.PI) > 0.01) continue;
      const t1 = e.x1 * ux + e.y1 * uy, t2 = e.x2 * ux + e.y2 * uy, off = -e.x1 * uy + e.y1 * ux;
      rows.push({ i, a: Math.min(t1, t2), b: Math.max(t1, t2), off, lo: t1 <= t2 });
    }
    rows.sort((p, q) => p.off - q.off || p.a - q.a);
    let s = 0;
    while (s < rows.length) {
      let t = s + 1;
      while (t < rows.length && Math.abs(rows[t].off - rows[s].off) <= tol) t++;
      const run = rows.slice(s, t).sort((p, q) => p.a - q.a);
      s = t;
      // split the run where the gaps stop being even
      let from = 0;
      while (from < run.length) {
        let to = from + 1;
        const dashes = [run[from].b - run[from].a], gaps = [];
        while (to < run.length) {
          const g = run[to].a - run[to - 1].b;
          const d = run[to].b - run[to].a;
          if (g <= tol * 0.5) break;   // overlapping or touching: not a dash line
          const gs = gaps.concat(g), ds = dashes.concat(d);
          const gm = gs.reduce((x, y) => x + y, 0) / gs.length;
          if (gs.some((v) => Math.abs(v - gm) > 0.12 * gm + tol)) break;
          const body = ds.slice(1, -1);
          if (body.length) {
            const dm = body.reduce((x, y) => x + y, 0) / body.length;
            if (body.some((v) => Math.abs(v - dm) > 0.12 * dm + tol) || ds[0] > dm * 1.12 + tol || ds[ds.length - 1] > dm * 1.12 + tol) break;
          }
          gaps.push(g); dashes.push(d); to++;
        }
        const n = to - from;
        if (n >= 4) {
          const gm = gaps.reduce((x, y) => x + y, 0) / gaps.length;
          const body = dashes.slice(1, -1), dm = body.reduce((x, y) => x + y, 0) / body.length;
          const ok = gm / dm >= 0.05 && gm / dm <= 4 && dashes[0] <= dm * 1.12 + tol && dashes[dashes.length - 1] <= dm * 1.12 + tol;
          if (ok) {
            const first = run[from], last = run[to - 1], e = entities[first.i];
            const lt = dashLinetype([dm / scale, gm / scale], scale, st, { period, ltscale });
            const x = (t) => ({ x: ux * t - uy * first.off, y: uy * t + ux * first.off });
            const p1 = x(first.a), p2 = x(last.b);
            const j = { ...e, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, lt: lt.lt, ...(lt.lts ? { lts: lt.lts } : {}) };
            for (let k = from; k < to; k++) used.add(run[k].i);
            used.delete(first.i);
            entities[first.i] = j;
            out.push(first.i);
            joined += n - 1;
          }
        }
        from = Math.max(to, from + 1);
      }
    }
  }
  return { entities: entities.filter((_, i) => !used.has(i)), joined };
}

// ---------------------------------------------------------------------------------------------------- repeated shapes

const keyPts = (e) => (e.type === 'line' ? [[e.x1, e.y1], [e.x2, e.y2]]
  : e.type === 'circle' ? [[e.cx, e.cy]]
  : e.type === 'arc' ? [[e.cx, e.cy], [e.cx + e.r * Math.cos(e.a0), e.cy + e.r * Math.sin(e.a0)], [e.cx + e.r * Math.cos(e.a1), e.cy + e.r * Math.sin(e.a1)]]
  : e.pts.map((p) => [p.x, p.y]));
const ends = (e) => (e.type === 'line' ? [[e.x1, e.y1], [e.x2, e.y2]]
  : e.type === 'arc' ? [[e.cx + e.r * Math.cos(e.a0), e.cy + e.r * Math.sin(e.a0)], [e.cx + e.r * Math.cos(e.a1), e.cy + e.r * Math.sin(e.a1)]]
  : e.type === 'poly' ? [[e.pts[0].x, e.pts[0].y], [e.pts[e.pts.length - 1].x, e.pts[e.pts.length - 1].y]] : []);
const props = (e) => [e.layer, e.color, e.lw, e.lt, e.lts].join('|');
const REPEATABLE = new Set(['line', 'arc', 'circle', 'poly']);

/** Does entity `a`, moved by (turn θ about cA, then to cB), equal entity `b`? */
function eqEnt(a, b, cA, cB, th, tol) {
  if (a.type !== b.type || props(a) !== props(b)) return false;
  const c = Math.cos(th), s = Math.sin(th);
  const T = (x, y) => [cB[0] + c * (x - cA[0]) - s * (y - cA[1]), cB[1] + s * (x - cA[0]) + c * (y - cA[1])];
  const close = (p, x, y) => Math.abs(p[0] - x) <= tol && Math.abs(p[1] - y) <= tol;
  if (a.type === 'line') { const p = T(a.x1, a.y1), q = T(a.x2, a.y2); return (close(p, b.x1, b.y1) && close(q, b.x2, b.y2)) || (close(p, b.x2, b.y2) && close(q, b.x1, b.y1)); }
  if (a.type === 'circle') return close(T(a.cx, a.cy), b.cx, b.cy) && Math.abs(a.r - b.r) <= tol;
  if (a.type === 'arc') {
    if (!close(T(a.cx, a.cy), b.cx, b.cy) || Math.abs(a.r - b.r) > tol) return false;
    const ang = tol / Math.max(a.r, 1e-12) + 1e-9, d = (x, y) => { const v = Math.abs(norm(x - y)); return Math.min(v, TAU - v); };
    return d(a.a0 + th, b.a0) <= ang && d(a.a1 + th, b.a1) <= ang;
  }
  if (a.pts.length !== b.pts.length || !!a.closed !== !!b.closed) return false;
  const P = a.pts.map((p) => T(p.x, p.y)), n = P.length;
  const wrap = (k) => ((k % n) + n) % n, ang = 1e-3;
  // the same points, and each piece between them bent the same way (read backwards, a bulge changes its sign)
  const run = (shift, dir) => { for (let i = 0; i < n; i++) { const q = b.pts[wrap(shift + dir * i)]; if (!close(P[i], q.x, q.y)) return false; if ((a.closed || i < n - 1) && Math.abs((a.pts[i].b || 0) - dir * (b.pts[wrap(shift + dir * i - (dir < 0 ? 1 : 0))].b || 0)) > ang) return false; } return true; };
  if (!a.closed) return run(0, 1) || run(n - 1, -1);
  for (let sh = 0; sh < n; sh++) if (run(sh, 1) || run(sh, -1)) return true;
  return false;
}

/** A turn that carries group A onto group B (their key points' centres are cA and cB), or null. Mirror images are not matched. */
function matchGroup(A, B, tol) {
  if (A.ents.length !== B.ents.length) return null;
  const ra = A.far, cands = B.kp.filter((p) => Math.abs(Math.hypot(p[0] - B.c[0], p[1] - B.c[1]) - ra.d) <= tol * 2);
  if (ra.d <= tol * 2) return null;
  const a0 = Math.atan2(ra.p[1] - A.c[1], ra.p[0] - A.c[0]);
  for (const p of cands) {
    const th = Math.atan2(p[1] - B.c[1], p[0] - B.c[0]) - a0;
    const left = B.ents.slice();
    let all = true;
    for (const a of A.ents) {
      const k = left.findIndex((b) => eqEnt(a, b, A.c, B.c, th, tol));
      if (k < 0) { all = false; break; }
      left.splice(k, 1);
    }
    if (all) return norm(th);
  }
  return null;
}

/**
 * Connected objects (lines, arcs, circles, polylines that share end points) whose shapes are equal under move and turn become one block
 * "PDF-B<n>" and a reference at each place. A shape needs at least two objects made of at least three pieces (a polyline counts for each of its segments), and at least `minPlaces` places. Mirror images are
 * different shapes. → { entities, blocks: [{ name, base, entities }], refs, skipped } ; skipped = 'limit' when the page has too many
 * objects (more than `maxObjects`) to search.
 */
export function findRepeats(entities, { tol = 0.01, minObjects = 2, minPieces = 3, minPlaces = 3, maxObjects = 60000, maxGroup = 80, taken = new Set(), layerOf = null } = {}) {
  const idx = [];
  entities.forEach((e, i) => { if (REPEATABLE.has(e.type)) idx.push(i); });
  if (idx.length > maxObjects) return { entities, blocks: [], refs: 0, skipped: 'limit' };
  // union by shared end points
  const parent = idx.map((_, i) => i);
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const cell = new Map(), q = (v) => Math.round(v / (tol * 2));
  idx.forEach((i, n) => {
    for (const p of ends(entities[i])) {
      const cx = q(p[0]), cy = q(p[1]);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        for (const m of cell.get(cx + dx + ',' + (cy + dy)) || []) {
          if (Math.abs(m.p[0] - p[0]) <= tol && Math.abs(m.p[1] - p[1]) <= tol) { const a = find(n), b = find(m.n); if (a !== b) parent[a] = b; }
        }
      }
      const k = cx + ',' + cy;
      (cell.get(k) || cell.set(k, []).get(k)).push({ p, n });
    }
  });
  const groups = new Map();
  idx.forEach((i, n) => { const r = find(n); (groups.get(r) || groups.set(r, []).get(r)).push(i); });
  const gs = [];
  for (const members of groups.values()) {
    if (members.length < minObjects || members.length > maxGroup) continue;
    const ents = members.map((i) => entities[i]);
    if (ents.reduce((n, e) => n + (e.type === 'poly' ? e.pts.length - (e.closed ? 0 : 1) : 1), 0) < minPieces) continue;   // a polyline counts for each of its pieces
    const kp = ents.flatMap(keyPts);
    const c = [kp.reduce((s, p) => s + p[0], 0) / kp.length, kp.reduce((s, p) => s + p[1], 0) / kp.length];
    let far = { d: -1, p: kp[0] };
    for (const p of kp) { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d > far.d) far = { d, p }; }
    const key = ents.length + '|' + ents.map((e) => e.type + props(e)).sort().join(';');
    gs.push({ members, ents, kp, c, far, key });
  }
  const classes = [];
  for (const g of gs) {
    let placed = false;
    for (const cl of classes) {
      if (cl.rep.key !== g.key) continue;
      const th = matchGroup(cl.rep, g, tol);
      if (th !== null) { cl.places.push({ g, th }); placed = true; break; }
    }
    if (!placed) classes.push({ rep: g, places: [{ g, th: 0 }] });
  }
  const blocks = [], drop = new Set(), adds = [];
  let n = 0;
  for (const cl of classes) {
    if (cl.places.length < minPlaces) continue;
    while (taken.has('PDF-B' + (n + 1))) n++;
    const name = 'PDF-B' + (++n);
    taken.add(name);
    const c0 = cl.rep.c;
    const move = (e) => (e.type === 'line' ? { ...e, x1: e.x1 - c0[0], y1: e.y1 - c0[1], x2: e.x2 - c0[0], y2: e.y2 - c0[1] }
      : e.type === 'poly' ? { ...e, pts: e.pts.map((p) => ({ ...p, x: p.x - c0[0], y: p.y - c0[1] })) } : { ...e, cx: e.cx - c0[0], cy: e.cy - c0[1] });
    blocks.push({ name, base: { x: 0, y: 0 }, entities: cl.rep.ents.map(move) });
    const layer = layerOf ? layerOf(cl.rep.ents[0]) : cl.rep.ents[0].layer;
    for (const pl of cl.places) {
      for (const i of pl.g.members) drop.add(i);
      adds.push({ type: 'insert', layer, color: null, block: name, x: pl.g.c[0], y: pl.g.c[1], sx: 1, sy: 1, rot: pl.th });
    }
  }
  if (!blocks.length) return { entities, blocks, refs: 0, skipped: null };
  return { entities: entities.filter((_, i) => !drop.has(i)).concat(adds), blocks, refs: adds.length, skipped: null };
}

// ---------------------------------------------------------------------------------------------------- center lines and line hatches (MW.376, resume)

/**
 * Pieces of one straight run drawn long, short, long, short … with even gaps (a center line drawn as separate pieces) become ONE line with
 * a linetype (CENTER when the pattern fits). Strict: the same layer, colour and lineweight, one direction and one line, the first piece is a
 * long one, long pieces within 12 % of each other, short pieces within 12 % of each other and under 60 % of a long one, gaps within 12 %
 * of each other, at least four pieces (the last may be a short or a long one). Run after joinDrawnDashes: what that joined has a linetype.
 * → { entities, joined }
 */
export function joinCenterDashes(entities, { scale = 1, st, period, ltscale = 1 } = {}) {
  const tol = 0.02 * scale, buckets = new Map();
  entities.forEach((e, i) => {
    if (e.type !== 'line' || e.lt !== undefined || !(Math.hypot(e.x2 - e.x1, e.y2 - e.y1) > 0)) return;
    let a = norm(Math.atan2(e.y2 - e.y1, e.x2 - e.x1));
    if (a >= Math.PI - 1e-9) a -= Math.PI;
    const k = [e.layer, e.color, e.lw, Math.round(a / 0.002)].join('|');
    (buckets.get(k) || buckets.set(k, []).get(k)).push(i);
  });
  const used = new Set();
  let joined = 0;
  const within = (v, m) => Math.abs(v - m) <= 0.12 * m + tol;
  for (const idxs of buckets.values()) {
    if (idxs.length < 4) continue;
    const e0 = entities[idxs[0]], ang = Math.atan2(e0.y2 - e0.y1, e0.x2 - e0.x1), ux = Math.cos(ang), uy = Math.sin(ang);
    const rows = [];
    for (const i of idxs) {
      const e = entities[i], an = Math.atan2(e.y2 - e.y1, e.x2 - e.x1);
      const dA = Math.abs(an - ang);
      if (dA > 0.01 && Math.abs(dA - Math.PI) > 0.01) continue;
      const t1 = e.x1 * ux + e.y1 * uy, t2 = e.x2 * ux + e.y2 * uy;
      rows.push({ i, a: Math.min(t1, t2), b: Math.max(t1, t2), off: -e.x1 * uy + e.y1 * ux });
    }
    rows.sort((p, q) => p.off - q.off || p.a - q.a);
    let s = 0;
    while (s < rows.length) {
      let t = s + 1;
      while (t < rows.length && Math.abs(rows[t].off - rows[s].off) <= tol) t++;
      const run = rows.slice(s, t).sort((p, q) => p.a - q.a);
      s = t;
      for (let from = 0; from < run.length;) {
        // grow while the gaps stay even and the pieces alternate long, short
        const len = (r) => r.b - r.a;
        let to = from + 1;
        const gaps = [];
        const L = [len(run[from])], S = [];
        while (to < run.length) {
          const g = run[to].a - run[to - 1].b, d = len(run[to]), isLong = (to - from) % 2 === 0;
          if (g <= tol * 0.5) break;
          const gs = gaps.concat(g), gm = gs.reduce((x, y) => x + y, 0) / gs.length;
          if (gs.some((v) => Math.abs(v - gm) > 0.12 * gm + tol)) break;
          const Ln = isLong ? L.concat(d) : L, Sn = isLong ? S : S.concat(d);
          const lm = Ln.reduce((x, y) => x + y, 0) / Ln.length;
          if (Ln.some((v, k) => k < Ln.length - (isLong ? 1 : 0) ? !within(v, lm) : v > lm * 1.12 + tol) || Sn.some((v) => v > lm * 0.6)) break;
          if (Sn.length > 1) { const sm = Sn.reduce((x, y) => x + y, 0) / Sn.length; if (Sn.slice(0, -1).some((v) => !within(v, sm)) || Sn[Sn.length - 1] > sm * 1.12 + tol) break; }
          gaps.push(g); (isLong ? L : S).push(d); to++;
        }
        const n = to - from;
        const lm = L.reduce((x, y) => x + y, 0) / L.length;
        const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
        if (n >= 4 && S.length >= 1 && L.length >= 2 && S.every((v) => v <= lm * 0.6) && L.slice(0, 2).every((v) => within(v, lm))) {
          const first = run[from], last = run[to - 1], e = entities[first.i];
          const sm = mean(S);
          const lt = dashLinetype([lm / scale, mean(gaps) / scale, sm / scale, mean(gaps) / scale], scale, st, { period, ltscale });
          if (lt) {
            const x = (tt) => ({ x: ux * tt - uy * first.off, y: uy * tt + ux * first.off });
            const p1 = x(first.a), p2 = x(last.b);
            entities[first.i] = { ...e, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, lt: lt.lt, ...(lt.lts ? { lts: lt.lts } : {}) };
            for (let k = from + 1; k < to; k++) used.add(run[k].i);
            joined += n - 1;
          }
        }
        from = Math.max(to, from + 1);
      }
    }
  }
  return { entities: entities.filter((_, i) => !used.has(i)), joined };
}

/**
 * A page's line pattern (pdf-vector.js: families of lines in page points) as a hatch over `loops` (drawing units). `m` maps page points to the
 * drawing. 45° lines → ANSI31, another angle → LINE turned, two equal sets across each other → ANSI37 or NET. → the hatch's pattern fields, or
 * null when no pattern of the drawing holds it (other crossings, unequal spacings) or it is too dense to draw (`maxLines` across the outline).
 */
export function hatchFromPattern(pattern, m, loops, { maxLines = 2000 } = {}) {
  const fam = pattern?.families;
  if (!fam || !fam.length || fam.length > 2) return null;
  const det = Math.abs(m[0] * m[3] - m[1] * m[2]);
  const sets = fam.map((f) => {
    const vx = m[0] * f.dx + m[2] * f.dy, vy = m[1] * f.dx + m[3] * f.dy, len = Math.hypot(vx, vy);
    let a = norm(Math.atan2(vy, vx)) % Math.PI; if (a > Math.PI - 1e-6) a = 0;
    return { a, d: f.gap * det / len, x: m[0] * f.ox + m[2] * f.oy + m[4], y: m[1] * f.ox + m[3] * f.oy + m[5] };
  });
  const xs = loops.flatMap((l) => l.filter((_, i) => !(i % 2))), ys = loops.flatMap((l) => l.filter((_, i) => i % 2));
  const diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  if (!sets.every((s) => s.d > 0 && Number.isFinite(s.x) && Number.isFinite(s.y) && diag / s.d <= maxLines)) return null;
  const [p, q] = sets;
  let name, pangle, d = p.d, ox = p.x, oy = p.y;
  if (!q) {
    const d45 = Math.abs(p.a - Math.PI / 4) < 0.02;
    name = d45 ? 'ANSI31' : 'LINE'; pangle = d45 ? 0 : p.a;
  } else {
    const across = Math.abs(((p.a - q.a) % Math.PI + Math.PI) % Math.PI - Math.PI / 2) < 0.02;
    if (!across || Math.abs(p.d - q.d) > 0.04 * p.d) return null;
    const diagonal = Math.abs(((p.a % (Math.PI / 2)) - Math.PI / 4)) < 0.02;
    name = diagonal ? 'ANSI37' : 'NET'; pangle = diagonal ? 0 : p.a; d = (p.d + q.d) / 2;
    // the origin where a line of each set cross
    const c1 = Math.cos(p.a), s1 = Math.sin(p.a), c2 = Math.cos(q.a), s2 = Math.sin(q.a), den = c1 * s2 - s1 * c2;
    const t = ((q.x - p.x) * s2 - (q.y - p.y) * c2) / den;
    ox = p.x + t * c1; oy = p.y + t * s1;
  }
  return { solid: false, pattern: name, pscale: +(d / 3.175).toPrecision(6), pangle, piso: true, ox, oy };
}

const distSeg = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const u = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - (ax + u * dx), py - (ay + u * dy));
};

/**
 * A closed outline whose inside holds evenly spaced parallel lines that end on the outline (what a line pattern looks like once a PDF is
 * read) becomes a HATCH: the nearest standard pattern (ANSI31 at 45°, else LINE turned; NET or ANSI37 for two sets across each other), the
 * spacing as its scale, the angle, and the outline as its boundary. The outline stays; the lines are folded into the hatch. Strict: the same
 * layer, colour, lineweight, at least `minLines` lines, equal spacing within 4 %, every end on the outline, spacing under a third of the
 * outline's short side. → { entities, hatches, skipped }
 */
export function hatchFromLines(entities, { tol = 0.05, minLines = 4 } = {}) {
  const outlines = [];
  entities.forEach((e, i) => {
    if (e.type === 'ellipse' && e.t1 - e.t0 >= TAU - 1e-9) { outlines.push({ i, e, q: ellipsePoints(e, 180).slice(0, -1) }); return; }
    if (e.type !== 'poly' || e.pts.length < 2) return;
    const bent = e.pts.some((v) => v.b);
    if (bent) { if (e.closed) outlines.push({ i, e, q: flattenPoly(e.pts, true) }); return; }
    if (e.pts.length < 3) return;
    const p = e.pts, closed = e.closed || (Math.hypot(p[0].x - p[p.length - 1].x, p[0].y - p[p.length - 1].y) <= tol && p.length >= 4);
    if (!closed) return;
    const q = e.closed ? p : p.slice(0, -1);
    outlines.push({ i, e, q });
  });
  if (!outlines.length) return { entities, hatches: 0, skipped: 0 };
  const lines = [];
  entities.forEach((e, i) => { if (e.type === 'line' && e.lt === undefined && Math.hypot(e.x2 - e.x1, e.y2 - e.y1) > 4 * tol) lines.push(i); });
  const used = new Set(), adds = [];
  let skipped = 0;
  const onOutline = (q, x, y) => { for (let k = 0; k < q.length; k++) { const a = q[k], b = q[(k + 1) % q.length]; if (distSeg(x, y, a.x, a.y, b.x, b.y) <= tol) return true; } return false; };
  for (const o of outlines) {
    const xs = o.q.map((p) => p.x), ys = o.q.map((p) => p.y);
    const x0 = Math.min(...xs) - tol, x1 = Math.max(...xs) + tol, y0 = Math.min(...ys) - tol, y1 = Math.max(...ys) + tol;
    const short = Math.min(x1 - x0, y1 - y0) - 2 * tol;
    const mine = lines.filter((i) => {
      if (used.has(i)) return false;
      const e = entities[i];
      if (Math.min(e.x1, e.x2) < x0 || Math.max(e.x1, e.x2) > x1 || Math.min(e.y1, e.y2) < y0 || Math.max(e.y1, e.y2) > y1) return false;
      return onOutline(o.q, e.x1, e.y1) && onOutline(o.q, e.x2, e.y2);
    });
    if (mine.length < minLines) continue;
    // the pattern's lines share one layer, colour and weight (the outline may differ)
    const byKey = new Map();
    for (const i of mine) { const e = entities[i], k = [e.layer, e.color, e.lw].join('|'); (byKey.get(k) || byKey.set(k, []).get(k)).push(i); }
    for (const grp of byKey.values()) {
    if (grp.length < minLines) continue;
    // families by direction
    const fam = new Map();
    for (const i of grp) {
      const e = entities[i];
      let a = norm(Math.atan2(e.y2 - e.y1, e.x2 - e.x1)); if (a >= Math.PI - 1e-9) a -= Math.PI;
      const k = Math.round(a / 0.004);
      (fam.get(k) || fam.set(k, []).get(k)).push(i);
    }
    const sets = [];
    for (const idx of fam.values()) {
      const e0 = entities[idx[0]], ang = Math.atan2(e0.y2 - e0.y1, e0.x2 - e0.x1), ux = Math.cos(ang), uy = Math.sin(ang);
      const offs = [...new Set(idx.map((i) => Math.round((-entities[i].x1 * uy + entities[i].y1 * ux) / (tol * 0.5))))].map((v) => v * tol * 0.5).sort((p, q) => p - q);
      const merged = offs.filter((v, k) => !k || v - offs[k - 1] > tol);
      if (merged.length < minLines) { continue; }
      const gaps = merged.slice(1).map((v, k) => v - merged[k]), gm = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      if (gaps.some((g) => Math.abs(g - gm) > 0.04 * gm + tol) || gm > short / 3) continue;
      sets.push({ idx, ang: norm(ang) % Math.PI, d: gm, ux, uy, o0: merged[0] });
    }
    if (!sets.length) continue;
    let pick = sets, pattern, pangle, d = sets[0].d, base = sets[0];
    if (sets.length >= 2) {
      const a = sets[0], b = sets[1], dA = Math.abs(((a.ang - b.ang) % Math.PI + Math.PI) % Math.PI - Math.PI / 2);
      if (dA < 0.02 && Math.abs(a.d - b.d) <= 0.04 * a.d) pick = [a, b];
      else pick = [sets[0]];
    } else pick = [sets[0]];
    if (pick.length === 2) {
      const a = pick[0], b = pick[1];
      const diag = Math.abs(((a.ang - Math.PI / 4) % (Math.PI / 2) + Math.PI / 2) % (Math.PI / 2)) < 0.02;
      pattern = diag ? 'ANSI37' : 'NET'; pangle = diag ? 0 : a.ang; d = (a.d + b.d) / 2; base = a;
    } else {
      const a = pick[0];
      const d45 = Math.abs(a.ang - Math.PI / 4) < 0.02;
      pattern = d45 ? 'ANSI31' : 'LINE'; pangle = d45 ? 0 : a.ang; d = a.d; base = a;
    }
    // the pattern's line passes through the origin: the first line of the first set
    const first = entities[base.idx[0]];
    const offs0 = base.o0;
    const ox = -base.uy * offs0, oy = base.ux * offs0;
    void first;
    for (const s of pick) for (const i of s.idx) used.add(i);
    const g0 = entities[grp[0]];
    adds.push({ type: 'hatch', layer: g0.layer, color: g0.color, loops: [o.q.flatMap((p) => [p.x, p.y])], solid: false, pattern, pscale: +(d / 3.175).toPrecision(6), pangle, piso: true, ox, oy });
    break;   // one pattern per outline
    }
  }
  if (!adds.length) return { entities, hatches: 0, skipped };
  return { entities: entities.filter((_, i) => !used.has(i)).concat(adds), hatches: adds.length, skipped };
}
