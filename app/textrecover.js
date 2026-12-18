/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — character tables and keys; the words a person reads are in textrecover-cmd.js. */
/**
 * textrecover.js — lettering that was broken into loose lines, arcs, polylines and splines, read back as text (TXTRECOVER, MW.868).
 * No DOM, no network, no model: shapes are compared with reference letters made on this computer.
 *
 *   Reference letters ("refs"): { ch, src, paths: [[[x, y]…]…] } in cap-height units, x from the start point of the letter,
 *   y = 0 on the baseline, plus adv (advance) when the source knows it.
 *     makeRef(ch, paths, { src, adv })      → a ref ready to match (null when there is nothing drawn)
 *     recognize(items, refs, opts)          → { words, used, capped, looked }
 *     recognizeSteps(items, refs, opts)     → the same as a generator that yields between pieces of work (the page stays alive)
 *   items: [{ id, paths: [[[x, y]…]…] }] one per drawing object, curves already sampled.
 *   words: [{ text, chars: [{ ch, conf, ids }], x, y, h, rot, wf, ids, conf }]  (x, y = the start of the baseline; rot in radians)
 *
 * How it works: objects that touch are one component; an estimate of the letter height leaves long lines (leaders, dimension
 * lines, frames) out; components close to each other are a line of text; its angle is the one (from the stems, the run of the
 * letters and the four right angles) at which the letters read best; along the line a dynamic program groups neighbouring
 * components into letters. A letter's shape is compared by the distance between the two drawings after both are scaled to the
 * same size; its height and place on the baseline then tell apart o, O and 0, a comma and an apostrophe.
 */

export const MAX_OBJECTS = 4000;      // more are not looked at, and the command says so
export const MAX_DIST = 0.055;        // mean distance (of the letter's size) above which two shapes are not the same letter
const GRID = 48, PAD = 0.1;           // the distance grid: letter size 1, a margin round it
const CELL = (1 + 2 * PAD) / (GRID - 1);
const SURE = 0.022;                   // a distance this small is a certain match

// ---- paths ----

const bboxOf = (paths) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of paths) for (const [x, y] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
};
const inkOf = (paths) => {
  let n = 0;
  for (const p of paths) for (let i = 1; i < p.length; i++) n += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return n;
};
/** About `n` points spread evenly along the paths (every path keeps at least its ends). */
function resample(paths, n) {
  const step = Math.max(inkOf(paths) / n, 1e-12), out = [];
  for (const p of paths) {
    if (p.length === 1) { out.push(p[0]); continue; }
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1], [bx, by] = p[i], m = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
      for (let k = 0; k < m; k++) out.push([ax + (bx - ax) * k / m, ay + (by - ay) * k / m]);
    }
    out.push(p[p.length - 1]);
  }
  return out;
}
/** Points about the middle of their box, the larger side 1. */
function normalize(pts, b) {
  const s = 1 / Math.max(b.w, b.h, 1e-12), mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2;
  const out = new Float64Array(pts.length * 2);
  for (let i = 0; i < pts.length; i++) { out[2 * i] = (pts[i][0] - mx) * s; out[2 * i + 1] = (pts[i][1] - my) * s; }
  return out;
}
/** The distance to the nearest point, on a grid over the normalized square. */
function distanceGrid(q) {
  const g = new Float64Array(GRID * GRID).fill(1e9), nx = new Float64Array(GRID * GRID), ny = new Float64Array(GRID * GRID);
  const at = (i) => -0.5 - PAD + i * CELL;
  const put = (c, x, y, i, j) => {
    const d = Math.hypot(at(i) - x, at(j) - y);
    if (d < g[c]) { g[c] = d; nx[c] = x; ny[c] = y; }
  };
  for (let k = 0; k < q.length; k += 2) {
    const i = Math.max(0, Math.min(GRID - 1, Math.round((q[k] + 0.5 + PAD) / CELL))), j = Math.max(0, Math.min(GRID - 1, Math.round((q[k + 1] + 0.5 + PAD) / CELL)));
    put(j * GRID + i, q[k], q[k + 1], i, j);
  }
  // two sweeps carry each cell's nearest point to its neighbours
  const take = (i, j, a, b) => { if (a < 0 || b < 0 || a >= GRID || b >= GRID) return; const s = b * GRID + a; if (g[s] < 1e9) put(j * GRID + i, nx[s], ny[s], i, j); };
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) { take(i, j, i - 1, j); take(i, j, i - 1, j - 1); take(i, j, i, j - 1); take(i, j, i + 1, j - 1); }
    for (let i = GRID - 1; i >= 0; i--) take(i, j, i + 1, j);
  }
  for (let j = GRID - 1; j >= 0; j--) {
    for (let i = GRID - 1; i >= 0; i--) { take(i, j, i + 1, j); take(i, j, i + 1, j + 1); take(i, j, i, j + 1); take(i, j, i - 1, j + 1); }
    for (let i = 0; i < GRID; i++) take(i, j, i - 1, j);
  }
  return g;
}
const sample = (g, x, y) => {
  let u = (x + 0.5 + PAD) / CELL, v = (y + 0.5 + PAD) / CELL;
  u = u < 0 ? 0 : u > GRID - 1.000001 ? GRID - 1.000001 : u;
  v = v < 0 ? 0 : v > GRID - 1.000001 ? GRID - 1.000001 : v;
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GRID + i;
  return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + GRID] * (1 - a) + g[k + GRID + 1] * a) * b;
};
/** Mean and near-worst distance of the points q to the drawing behind grid g. */
function reach(q, g, limit) {
  let sum = 0;
  const far = [0, 0, 0];   // the three largest: one stray sample does not decide
  const n = q.length / 2;
  for (let k = 0; k < q.length; k += 2) {
    const d = sample(g, q[k], q[k + 1]);
    sum += d;
    if (sum > limit * n) return null;
    if (d > far[2]) { if (d > far[0]) { far[2] = far[1]; far[1] = far[0]; far[0] = d; } else if (d > far[1]) { far[2] = far[1]; far[1] = d; } else far[2] = d; }
  }
  return { mean: sum / n, far: far[2] };
}
/** How different two normalized drawings are (0 = the same), or null when clearly different. */
function difference(a, b, limit = MAX_DIST) {
  const ab = reach(a.q, b.g, limit);
  if (!ab) return null;
  const ba = reach(b.q, a.g, limit);
  if (!ba) return null;
  const mean = (ab.mean + ba.mean) / 2, far = Math.max(ab.far, ba.far);
  const d = 0.65 * mean + 0.35 * far / 2.5;   // a missing bar (F against E) shows in the far distance, not the mean
  return d <= limit ? d : null;
}

/** A shape that a plain line, box or ring would make too: on its own it is not taken for lettering. */
function isPlain(paths, b) {
  const size = Math.max(b.w, b.h, 1e-12), tol = 0.04 * size;
  const q = resample(paths, 64);
  if (Math.min(b.w, b.h) < 0.08 * size) return true;   // a straight stroke
  const onBox = q.every(([x, y]) => Math.min(x - b.x0, b.x1 - x, y - b.y0, b.y1 - y) < tol);
  if (onBox) {   // only lines round the box: a rectangle, unless a side is missing (C, U and L are letters)
    const mids = [[(b.x0 + b.x1) / 2, b.y0], [(b.x0 + b.x1) / 2, b.y1], [b.x0, (b.y0 + b.y1) / 2], [b.x1, (b.y0 + b.y1) / 2]];
    if (mids.every(([mx, my]) => q.some(([x, y]) => Math.hypot(x - mx, y - my) < 3 * tol))) return true;
  }
  const mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2;
  const rs = q.map(([x, y]) => Math.hypot((x - mx) / (b.w / 2 || 1), (y - my) / (b.h / 2 || 1)));
  return rs.every((r) => Math.abs(r - 1) < 0.07);   // a circle or ellipse
}

/** One straight stroke at any angle (a long line left over after the letters must not be read as a slash). */
function isStraight(paths) {
  const q = paths.flat();
  let a = q[0], far = 0;
  for (const p of q) { const d = Math.hypot(p[0] - q[0][0], p[1] - q[0][1]); if (d > far) { far = d; a = p; } }
  let b = a; far = 0;
  for (const p of q) { const d = Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > far) { far = d; b = p; } }
  return far > 0 && q.every((p) => Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) <= 0.02 * far * far);
}

/** A reference letter from its paths (cap-height units, baseline 0). */
export function makeRef(ch, paths, { src = 'font', adv = null, rank = 2 } = {}) {
  const clean = paths.filter((p) => p.length);
  if (!clean.length) return null;
  const b = bboxOf(clean);
  if (!(Math.max(b.w, b.h) > 1e-6) || !(inkOf(clean) > 1e-6)) return null;
  const q = normalize(resample(clean, 110), b);
  return { ch, src, rank, q, g: distanceGrid(q), x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, w: b.w, h: b.h, aspect: aspectOf(b), adv: adv ?? b.x1 + Math.max(b.x0, 0), plain: isPlain(clean, b) };
}
const aspectOf = (b) => Math.log((b.w + 0.06 * Math.max(b.w, b.h)) / (b.h + 0.06 * Math.max(b.w, b.h)));

// ---- components: objects that touch ----

const segsOf = (paths) => {
  const s = [];
  for (const p of paths) {
    if (p.length === 1) s.push([p[0][0], p[0][1], p[0][0], p[0][1]]);
    for (let i = 1; i < p.length; i++) s.push([p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]]);
  }
  return s;
};
const pointSeg = (px, py, s) => {
  const dx = s[2] - s[0], dy = s[3] - s[1], L = dx * dx + dy * dy;
  const t = L > 0 ? Math.max(0, Math.min(1, ((px - s[0]) * dx + (py - s[1]) * dy) / L)) : 0;
  return Math.hypot(px - s[0] - t * dx, py - s[1] - t * dy);
};
const side = (ax, ay, bx, by, px, py) => Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax));
const touches = (a, b, tol) => {
  for (const s of a) {
    for (const u of b) {
      if (Math.min(s[0], s[2]) - tol > Math.max(u[0], u[2]) || Math.min(u[0], u[2]) - tol > Math.max(s[0], s[2])
        || Math.min(s[1], s[3]) - tol > Math.max(u[1], u[3]) || Math.min(u[1], u[3]) - tol > Math.max(s[1], s[3])) continue;
      if (side(s[0], s[1], s[2], s[3], u[0], u[1]) * side(s[0], s[1], s[2], s[3], u[2], u[3]) < 0
        && side(u[0], u[1], u[2], u[3], s[0], s[1]) * side(u[0], u[1], u[2], u[3], s[2], s[3]) < 0) return true;
      if (pointSeg(s[0], s[1], u) <= tol || pointSeg(s[2], s[3], u) <= tol || pointSeg(u[0], u[1], s) <= tol || pointSeg(u[2], u[3], s) <= tol) return true;
    }
  }
  return false;
};

/** Pairs of boxes that lie within `gap` of each other, found through a sweep along x. */
function* nearPairs(boxes, gap) {
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[a].x0 - boxes[b].x0);
  for (let i = 0; i < order.length; i++) {
    const a = boxes[order[i]];
    for (let j = i + 1; j < order.length && boxes[order[j]].x0 <= a.x1 + gap; j++) {
      const b = boxes[order[j]];
      if (b.y0 <= a.y1 + gap && a.y0 <= b.y1 + gap) yield [order[i], order[j]];
    }
  }
}
function groupsBy(n, pairs) {
  const up = Array.from({ length: n }, (_, i) => i);
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (const [a, b] of pairs) up[root(a)] = root(b);
  const out = new Map();
  for (let i = 0; i < n; i++) { const r = root(i); if (!out.has(r)) out.set(r, []); out.get(r).push(i); }
  return [...out.values()];
}
function components(objs, tol) {
  const pairs = [];
  for (const [a, b] of nearPairs(objs.map((o) => o.box), tol)) if (touches(objs[a].segs, objs[b].segs, tol)) pairs.push([a, b]);
  return groupsBy(objs.length, pairs).map((ix) => compOf(ix.map((i) => objs[i])));
}
const compOf = (objs) => {
  const paths = objs.flatMap((o) => o.paths);
  return { objs, paths, box: bboxOf(paths) };
};
const percentile = (values, p) => { const s = [...values].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };
const median = (values) => percentile(values, 0.5);

// ---- angle candidates ----

const turn = (paths, c, s) => paths.map((p) => p.map(([x, y]) => [x * c + y * s, -x * s + y * c]));   // by −θ (c, s of θ)
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };

function angleCandidates(comps) {
  // the strokes of a line of letters mostly run with the baseline or square to it
  const BINS = 360, hist = new Float64Array(BINS), seg = [];
  for (const k of comps) for (const o of k.objs) for (const s of o.segs) {
    const len = Math.hypot(s[2] - s[0], s[3] - s[1]);
    if (!(len > 0)) continue;
    const a = ((Math.atan2(s[3] - s[1], s[2] - s[0]) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
    seg.push([a, len]);
    hist[Math.floor(a / (Math.PI / 2) * BINS) % BINS] += len * len;   // long straight strokes, not the chords of curves
  }
  const peaks = [];
  const smooth = (i) => hist[(i + BINS - 1) % BINS] + 2 * hist[i] + hist[(i + 1) % BINS];
  const order = Array.from({ length: BINS }, (_, i) => i).sort((a, b) => smooth(b) - smooth(a));
  for (const i of order) {
    if (peaks.length >= 3 || !(smooth(i) > 0)) break;
    const mid = (i + 0.5) * (Math.PI / 2) / BINS;
    const off = (a) => { let d = a - mid; if (d > Math.PI / 4) d -= Math.PI / 2; if (d < -Math.PI / 4) d += Math.PI / 2; return d; };
    if (peaks.some((p) => Math.abs(off(p)) < 0.05)) continue;
    let w = 0, sum = 0;
    for (const [a, len] of seg) { const d = off(a); if (Math.abs(d) < 0.012) { w += len * len; sum += d * len * len; } }
    peaks.push(mid + (w ? sum / w : 0));
  }
  const out = [];
  const add = (a) => { a = wrap(a); if (!out.some((b) => Math.abs(wrap(a - b)) < 0.012)) out.push(a); };
  add(0);
  for (const p of peaks) for (let q = 0; q < 4; q++) add(p + q * Math.PI / 2);
  if (comps.length > 1) {   // the way the letters run
    const c = comps.map((k) => [(k.box.x0 + k.box.x1) / 2, (k.box.y0 + k.box.y1) / 2]);
    const mx = c.reduce((s, p) => s + p[0], 0) / c.length, my = c.reduce((s, p) => s + p[1], 0) / c.length;
    let xx = 0, yy = 0, xy = 0;
    for (const [x, y] of c) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
    const run = 0.5 * Math.atan2(2 * xy, xx - yy);
    for (const a of [run, run + Math.PI]) if (!out.some((b) => Math.abs(wrap(a - b)) < 0.06)) add(a);   // the stems are more exact
  }
  return out;
}

// ---- reading a line at one angle ----

const UNDER = new Set('gpqyj,;_Qç'.split(''));
const rowsOf = (items, H) => {
  const tall = items.filter((k) => k.box.h > 0.5 * H).sort((a, b) => b.box.h - a.box.h);
  const rows = [];
  for (const k of tall) {
    const cy = (k.box.y0 + k.box.y1) / 2;
    const row = rows.find((r) => cy > r.y0 - 0.15 * H && cy < r.y1 + 0.15 * H);
    if (row) row.items.push(k);
    else rows.push({ y0: k.box.y0, y1: k.box.y1, items: [k] });
  }
  for (const k of items) {
    if (k.box.h > 0.5 * H) continue;
    const cy = (k.box.y0 + k.box.y1) / 2;
    let best = null, bd = 0.55 * H;
    for (const r of rows) { const d = cy < r.y0 ? r.y0 - cy : cy > r.y1 ? cy - r.y1 : 0; if (d < bd) { best = r; bd = d; } }
    if (best) best.items.push(k);
    else rows.push({ y0: k.box.y0 - 0.3 * H, y1: k.box.y1 + 0.3 * H, items: [k], loose: true });
  }
  return rows;
};

/** Every ref the group could be, nearest first: [{ ref, d }]. */
function matches(group, refs) {
  const b = group.box, q = normalize(resample(group.paths, 90), b), shape = { q, g: distanceGrid(q) }, aspect = aspectOf(b);
  const out = [];
  for (const ref of refs) {
    if (Math.abs(ref.aspect - aspect) > 0.34) continue;
    const d = difference(shape, ref);
    if (d !== null) out.push({ ref, d: d + 0.0005 * ref.rank });
  }
  return out.sort((x, y) => x.d - y.d);
}

/** The letters of one row: the best way to cut its components into neighbouring groups that each match a ref. */
function* readRow(row, refs, H) {
  const k = [...row.items].sort((a, b) => a.box.x0 + a.box.x1 - b.box.x0 - b.box.x1);
  const n = k.length, best = new Array(n + 1).fill(0), back = new Array(n + 1).fill(null);
  for (let i = 1; i <= n; i++) {
    best[i] = best[i - 1];
    for (let len = 1; len <= 6 && len <= i; len++) {
      const part = k.slice(i - len, i);
      const x0 = Math.min(...part.map((p) => p.box.x0)), x1 = Math.max(...part.map((p) => p.box.x1));
      const y0 = Math.min(...part.map((p) => p.box.y0)), y1 = Math.max(...part.map((p) => p.box.y1));
      if (len > 1 && (x1 - x0 > 1.6 * H || y1 - y0 > 1.75 * H)) break;
      const group = { objs: part.flatMap((p) => p.objs), paths: part.flatMap((p) => p.paths), box: { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0 } };
      if (!(Math.max(group.box.w, group.box.h) > 0)) continue;
      if (len > 1) {   // two separate boxes or rings of some size side by side (a rectangle and a circle) are not one letter; rings inside each other are (an outlined O)
        const big = Math.max(group.box.w, group.box.h);
        const shapes = part.filter((p) => Math.max(p.box.w, p.box.h) >= 0.25 * big && Math.min(p.box.w, p.box.h) >= 0.25 * Math.max(p.box.w, p.box.h) && isPlain(p.paths, p.box));
        if (shapes.length > 1 && shapes.length === part.length && shapes.some((a, ai) => shapes.some((b, bi) => bi > ai && (a.box.x1 < b.box.x0 || b.box.x1 < a.box.x0 || a.box.y1 < b.box.y0 || b.box.y1 < a.box.y0)))) continue;
      }
      let found = matches(group, refs), use = group;
      let cut = 0;
      if (!found.length && len === 1 && group.objs.length > 1) {   // a leader or a stray line that touches the letter
        const long = [...group.objs].sort((a, b) => b.ink - a.ink).slice(0, 3);
        for (const drop of long) {
          const rest = group.objs.filter((o) => o !== drop), bits = components(rest, 0.03 * H);
          if (bits.length > 3) continue;
          const c = compOf(rest), m = matches(c, refs);
          if (m.length && m[0].d < SURE && !m[0].ref.plain) { found = m; use = c; cut = 1; break; }
        }
      }
      if (!found.length) continue;
      const q = 1 - found[0].d / (MAX_DIST * 1.25);
      const worth = best[i - len] + q * q * inkOf(use.paths) * (cut ? 0.8 : 1) * (found[0].ref.plain ? 0.85 : 1) - 0.1 * H;   // fewer letters where both readings fit: Ä, not .A.
      if (worth > best[i]) { best[i] = worth; back[i] = { len, group: use, found }; }
    }
    yield;
  }
  const letters = [];
  for (let i = n; i > 0;) {
    if (back[i] && best[i] !== best[i - 1]) { letters.push(back[i]); i -= back[i].len; } else i--;
  }
  return letters.reverse();
}

/** The row's cap height and baseline from its letters, then the character of each. */
function settle(letters, H0) {
  // cap height: letters whose near-equal matches all say the same size decide it
  const sizes = [], loose = [];
  for (const l of letters) {
    const near = l.found.filter((m) => m.d <= l.found[0].d + 0.006);
    const est = near.map((m) => Math.max(l.group.box.w, l.group.box.h) / Math.max(m.ref.w, m.ref.h));
    const lo = Math.min(...est), hi = Math.max(...est);
    if (hi / lo < 1.09) sizes.push([median(est), l.group.box.h]); else loose.push(hi);
  }
  const tallSizes = sizes.filter(([, h]) => h > 0.45 * H0).map(([s]) => s);
  const H = median(tallSizes.length ? tallSizes : sizes.length ? sizes.map(([s]) => s) : loose) || H0;
  // baseline: where each letter's likeliest ref would put it; dots, dashes and bars say little when there are full letters
  const full = letters.filter((l) => l.group.box.h > 0.55 * H);
  const base = median((full.length ? full : letters).map((l) => l.group.box.y0 - l.found[0].ref.y0 * H));
  const out = letters.map((l) => {
    const b = l.group.box, size = Math.max(b.w, b.h);
    const scored = l.found.map((m) => {
      const dh = Math.abs(Math.max(m.ref.w, m.ref.h) * H - size) / H, dy = Math.abs((b.y0 - base) / H - m.ref.y0);
      return { m, score: m.d + 0.16 * Math.max(0, dh - 0.02) + 0.09 * Math.max(0, dy - 0.04), dh, dy };
    }).sort((x, y) => x.score - y.score);
    return { ...l, scored };
  });
  return { H, base, letters: out };
}

const isDigit = (c) => c >= '0' && c <= '9';
/** Between letters that look alike, the neighbours decide. */
function pickChars(letters) {
  const first = letters.map((l) => l.scored[0].m.ref.ch);
  return letters.map((l, i) => {
    const top = l.scored[0];
    const alike = l.scored.filter((s) => s.score <= top.score + 0.004);
    let chosen = top;
    if (alike.length > 1) {
      const around = [first[i - 1], first[i + 1], first[i - 2], first[i + 2]].filter((c) => c && !'Il|O0o'.includes(c));
      const digits = around.filter(isDigit).length, upper = around.filter((c) => c !== c.toLowerCase()).length, lower = around.filter((c) => c !== c.toUpperCase()).length;
      const want = digits > upper + lower ? (c) => isDigit(c) : upper >= lower && upper ? (c) => c !== c.toLowerCase() : lower ? (c) => c !== c.toUpperCase() : null;
      if (want) chosen = alike.find((s) => want(s.m.ref.ch)) || top;
    }
    const other = l.scored.find((s) => s.m.ref.ch !== chosen.m.ref.ch);
    let conf = 1 - Math.max(0, chosen.m.d - 0.006) / (MAX_DIST - 0.006);
    if (other && other.score - chosen.score < 0.004) conf = Math.min(conf, 0.55);   // two characters fit about as well
    conf = Math.max(0.05, Math.min(1, conf - Math.max(0, chosen.dh - 0.08) - Math.max(0, chosen.dy - 0.1)));
    return { ...l, ref: chosen.m.ref, conf, fits: chosen.dh < 0.22 && chosen.dy < 0.25 };
  });
}

/** The row's words: letters that follow each other on the baseline; a wide gap is a space, a very wide one a new text. */
function textsOf(letters, H, base) {
  const runs = [];
  let run = null, prev = null;
  for (const l of letters) {
    const b = l.group.box;
    if (prev) {
      const pb = prev.group.box;
      const usual = Math.max(0, (prev.ref.adv - prev.ref.x1 + l.ref.x0)) * H;   // the room the two letters leave by themselves
      const gap = b.x0 - pb.x1 - usual;
      if (gap > 1.6 * H) run = null;
      else if (gap > 0.24 * H) run.chars.push({ ch: ' ', conf: 1, ids: [] });
    }
    if (!run) runs.push(run = { chars: [], letters: [] });
    run.chars.push({ ch: l.ref.ch, conf: l.conf, ids: l.group.objs.map((o) => o.id) });
    run.letters.push(l);
    prev = l;
  }
  return runs.map((r) => {
    const f = r.letters[0], last = r.letters[r.letters.length - 1];
    const x = f.group.box.x0 - f.ref.x0 * H;
    const bases = r.letters.filter((l) => !UNDER.has(l.ref.ch) && l.group.box.h > 0.55 * H).map((l) => l.group.box.y0 - l.ref.y0 * H);
    return { chars: r.chars, letters: r.letters, x, y: bases.length ? median(bases) : base, width: last.group.box.x1 - f.group.box.x0 };
  });
}

/** Read a chain of components at angle θ. → { score, runs: [{ text parts in the turned frame }] , H } */
function* readAt(comps, theta, refs, H0) {
  const c = Math.cos(theta), s = Math.sin(theta);
  const turned = comps.map((k) => { const paths = turn(k.paths, c, s); return { objs: k.objs, paths, box: bboxOf(paths) }; });
  const Hh = percentile(turned.map((k) => k.box.h), 0.75) || H0;
  let score = 0;
  const runs = [];
  for (const row of rowsOf(turned, Hh)) {
    const found = yield* readRow(row, refs, Hh);
    if (!found.length) continue;
    const { H, base, letters } = settle(found, Hh);
    const picked = pickChars(letters).filter((l) => l.fits);
    if (!picked.length) continue;
    for (const run of textsOf(picked, H, base)) {
      // lines, boxes and rings alone are not lettering
      if (run.letters.every((l) => l.ref.src !== 'taught' && (l.ref.plain || isPlain(l.group.paths, l.group.box) || isStraight(l.group.paths)))) continue;
      score += run.letters.reduce((n, l) => n + (1 - l.scored[0].m.d / (MAX_DIST * 1.25)) ** 2 * inkOf(l.group.paths) * (l.ref.plain ? 0.5 : 1) * (l.scored[0].score - l.scored[0].m.d < 0.004 ? 1 : 0.8), 0);
      runs.push({ ...run, H });
    }
  }
  score *= 1 - 0.01 * Math.min(20, Math.max(0, runs.length - 1));   // one text rather than pieces
  if (Math.abs(theta) > Math.PI / 2 + 0.01) score *= 0.995;   // upright rather than upside down when both read alike
  else if (Math.abs(theta) < 0.001) score *= 1.001;
  return { score, runs, theta };
}

/** A run read at θ → the text to place, its angle corrected by a straight fit through its letters' baselines. */
function wordOf(run, theta) {
  let th = theta, x = run.x, y = run.y;
  const pts = run.letters.filter((l) => !UNDER.has(l.ref.ch) && l.group.box.h > 0.55 * run.H)
    .map((l) => [(l.group.box.x0 + l.group.box.x1) / 2, l.group.box.y0 - l.ref.y0 * run.H]);
  if (pts.length >= 3) {
    const mx = pts.reduce((n, p) => n + p[0], 0) / pts.length, my = pts.reduce((n, p) => n + p[1], 0) / pts.length;
    let xx = 0, xy = 0;
    for (const [px, py] of pts) { xx += (px - mx) ** 2; xy += (px - mx) * (py - my); }
    const slope = xx > 0 ? xy / xx : 0;
    if (Math.abs(slope) < 0.03) y = my + slope * (x - mx);   // a hand-drawn line of letters leans a little
    if (Math.abs(slope) > 0.004 && Math.abs(slope) < 0.03 && xx > (4 * run.H) ** 2) th += Math.atan(slope);
  }
  const c = Math.cos(theta), s = Math.sin(theta);
  let rot = wrap(th);
  if (Math.abs(rot) < 2e-4) rot = 0;
  const chars = run.chars;
  const ids = [...new Set(chars.flatMap((k) => k.ids))];
  // the width the letters have in their reference shapes against the width in the drawing
  const f = run.letters[0].ref, l = run.letters[run.letters.length - 1];
  let want = 0;
  for (let i = 0; i < run.letters.length - 1; i++) want += run.letters[i].ref.adv;
  want += chars.filter((k) => k.ch === ' ').length * 0.4 + l.ref.x1 - f.x0;
  return {
    text: chars.map((k) => k.ch).join(''), chars, ids,
    ...(run.letters.some((l) => l.ref.src === 'taught') ? { taught: true } : {}),   // your own letters: no second reader overrules them
    x: x * c - y * s, y: x * s + y * c, h: run.H, rot,
    refWidth: want * run.H, width: run.width,
    conf: Math.min(...chars.map((k) => k.conf)),
  };
}

/** The commonest letter size: the holes of letters (a ring inside one not much larger) do not count. */
function letterSize(comps) {
  const size = (b) => Math.max(b.w, b.h);
  const hole = new Set();
  for (const [i, j] of nearPairs(comps.map((k) => k.box), 0)) {
    const a = comps[i].box, b = comps[j].box, [inner, outer, at] = size(a) < size(b) ? [a, b, i] : [b, a, j];
    if (size(outer) <= 3.5 * size(inner) && inner.x0 >= outer.x0 && inner.x1 <= outer.x1 && inner.y0 >= outer.y0 && inner.y1 <= outer.y1) hole.add(at);
  }
  return percentile(comps.filter((_, i) => !hole.has(i)).map((k) => size(k.box)).filter((v) => v > 0), 0.7);
}

/** The objects that may be lettering: not the long ones, and not the rest of a shape a long one is a side of (both its ends
 *  joined: a leader ends on a letter, the stem of a larger letter or the side of a frame is joined at both). */
function withoutLong(objs, exact, long, tol) {
  const out = new Set(objs.filter((o) => !long(o)));
  for (const comp of exact) {
    const small = comp.objs.filter((o) => !long(o));
    if (small.length === comp.objs.length || !small.length) continue;
    const joined = (x, y) => small.some((o) => o.segs.some((s) => pointSeg(x, y, s) <= tol));
    if (comp.objs.some((o) => long(o) && o.paths.length === 1 && o.paths[0].length === 2 && o.paths[0].every(([x, y]) => joined(x, y)))) for (const o of small) out.delete(o);
  }
  return [...out];
}

/** A closed four-sided figure with square corners (at any angle): a rectangle is never a letter. */
function isRectangle(comp) {
  const segs = comp.objs.flatMap((o) => o.segs);
  if (comp.objs.some((o) => o.paths.some((p) => p.length > 5)) || segs.length !== 4) return false;
  const v = segs.map((g) => [g[2] - g[0], g[3] - g[1]]);
  const L = v.map((x) => Math.hypot(x[0], x[1]));
  if (L.some((l) => !(l > 0))) return false;
  const pts = comp.paths.flat();
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  // sides in two perpendicular, equal-length pairs, and the corners meet: perimeter is that of the sides
  const tol = 0.01 * (diag || 1), shared = (x, y, k) => segs.some((g, j) => j !== k && ((Math.hypot(g[0] - x, g[1] - y) < tol) || (Math.hypot(g[2] - x, g[3] - y) < tol)));
  if (!segs.every((g, k) => shared(g[0], g[1], k) && shared(g[2], g[3], k))) return false;   // every corner joined: closed (E and H are not)
  const par = (i, j) => Math.abs(v[i][0] * v[j][1] - v[i][1] * v[j][0]) / (L[i] * L[j]) < 0.02;
  const perp = (i, j) => Math.abs(v[i][0] * v[j][0] + v[i][1] * v[j][1]) / (L[i] * L[j]) < 0.02;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (!(par(i, j) || perp(i, j))) return false;
  const pairs = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]];
  return pairs.some(([a, b, c, d]) => par(a, b) && par(c, d) && perp(a, c) && Math.abs(L[a] - L[b]) < 0.03 * diag && Math.abs(L[c] - L[d]) < 0.03 * diag) && diag > 0;
}

/** Recognize, a piece at a time: yields between rows so the caller can let the page breathe; returns the result. */
export function* recognizeSteps(items, refs, { max = MAX_OBJECTS } = {}) {
  const capped = items.length > max;
  let objs = items.slice(0, max).map((it) => {
    const paths = it.paths.filter((p) => p.length && p.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
    if (!paths.length) return null;
    return { id: it.id, paths, box: bboxOf(paths), segs: segsOf(paths), ink: inkOf(paths) };
  }).filter(Boolean);
  const looked = objs.length;
  // work near the origin, so a drawing far from it loses no figures
  const all = bboxOf(objs.flatMap((o) => o.paths));
  const ox = objs.length ? all.x0 : 0, oy = objs.length ? all.y0 : 0;
  objs = objs.map((o) => {
    const paths = o.paths.map((p) => p.map(([x, y]) => [x - ox, y - oy]));
    return { id: o.id, paths, box: bboxOf(paths), segs: segsOf(paths), ink: o.ink };
  });
  const words = [], used = new Set();
  if (!refs.length) return { words, used, capped, looked };
  // letters first at the commonest size, then what is left (a larger heading), three times at most
  for (let pass = 0; pass < 3 && objs.length; pass++) {
    const size = (b) => Math.max(b.w, b.h);
    const exact = components(objs, 1e-6 * size(bboxOf(objs.flatMap((o) => o.paths))));
    const H0 = letterSize(exact);
    if (!(H0 > 0)) break;
    yield;
    for (const k of exact) if (Math.max(k.box.w, k.box.h) >= 0.5 * H0 && Math.min(k.box.w, k.box.h) >= 0.3 * Math.max(k.box.w, k.box.h) && isRectangle(k)) {   // not the stem or dot of an outlined i or l
      const gone = new Set(k.objs); objs = objs.filter((o) => !gone.has(o)); }
    if (!objs.length) break;
    const small = withoutLong(objs, exact, (o) => size(o.box) > 2.1 * H0, 1e-6 * size(bboxOf(objs.flatMap((o) => o.paths))));
    const comps = components(small, 0.006 * H0);   // strokes a little apart are joined letter by letter, along the line
    yield;
    const pairs = [...nearPairs(comps.map((k) => k.box), 1.25 * H0)];
    let got = 0;
    for (const ix of groupsBy(comps.length, pairs)) {
      const chain = ix.map((i) => comps[i]).sort((a, b) => a.box.x0 - b.box.x0 || a.box.y0 - b.box.y0);
      const angles = angleCandidates(chain);
      // the angle is chosen on the first letters of the line, then the whole line is read at it
      const probe = chain.slice(0, 18);
      let best = null;
      for (const th of angles) {
        const r = yield* readAt(probe, th, refs, H0);
        if (r.runs.length && (!best || r.score > best.score)) best = r;
      }
      if (!best) continue;
      if (chain.length > probe.length) best = yield* readAt(chain, best.theta, refs, H0);
      for (const run of best.runs) {
        const w = wordOf(run, best.theta);
        w.x += ox; w.y += oy;
        words.push(w);
        for (const id of w.ids) used.add(id);
        got += w.ids.length;
      }
    }
    if (!got) break;
    objs = objs.filter((o) => !used.has(o.id));
  }
  words.sort((a, b) => b.y - a.y || a.x - b.x);
  return { words, used, capped, looked };
}

export function recognize(items, refs, opts) {
  const g = recognizeSteps(items, refs, opts);
  for (;;) { const r = g.next(); if (r.done) return r.value; }
}

// ---- the lines of lettering, for text recognition (MW.958) ----

/** The angle (of θ and θ + 180°, the one within ±90°) at which the chain's shapes take the least height: lines of text leave room between them. */
function levelAngle(chain) {
  let best = 0, bh = Infinity;
  for (const th of angleCandidates(chain)) {
    if (th > Math.PI / 2 + 1e-9 || th <= -Math.PI / 2 + 1e-9) continue;
    const c = Math.cos(th), s = Math.sin(th);
    const spans = chain.map((k) => { const b = bboxOf(turn(k.paths, c, s)); return [b.y0, b.y1]; }).sort((a, b) => a[0] - b[0]);
    let sum = 0, end = -Infinity;
    for (const [a, b] of spans) { if (b > end) { sum += b - Math.max(a, end); end = b; } }
    sum *= 1 + 0.004 * Math.abs(th);   // level when two angles do as well
    if (sum < bh) { bh = sum; best = th; }
  }
  return best;
}

/**
 * Every row of lettering-like shapes among `items`: → [{ theta, H, ids, parts: [{ ids, paths, box }], origin }], parts turned
 * level (origin subtracted first, then turned by −theta), left to right. `known` = angle per object id (from words already
 * matched), used in place of the estimate.
 */
export function textLines(items, { max = MAX_OBJECTS, known = null } = {}) {
  let objs = items.slice(0, max).map((it) => {
    const paths = it.paths.filter((p) => p.length && p.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
    return paths.length ? { id: it.id, paths, box: bboxOf(paths) } : null;
  }).filter(Boolean);
  if (!objs.length) return [];
  const all = bboxOf(objs.flatMap((o) => o.paths)), ox = all.x0, oy = all.y0;
  objs = objs.map((o) => {
    const paths = o.paths.map((p) => p.map(([x, y]) => [x - ox, y - oy]));
    return { id: o.id, paths, box: bboxOf(paths), segs: segsOf(paths), ink: inkOf(paths) };
  });
  const lines = [];
  const size = (b) => Math.max(b.w, b.h);
  for (let pass = 0; pass < 3 && objs.length; pass++) {
    const tiny = 1e-6 * size(bboxOf(objs.flatMap((o) => o.paths)));
    const exact = components(objs, tiny);
    const H0 = letterSize(exact);
    if (!(H0 > 0)) break;
    for (const k of exact) if (size(k.box) >= 0.5 * H0 && Math.min(k.box.w, k.box.h) >= 0.3 * size(k.box) && isRectangle(k)) {
      const gone = new Set(k.objs); objs = objs.filter((o) => !gone.has(o));
    }
    if (!objs.length) break;
    const small = withoutLong(objs, exact, (o) => size(o.box) > 2.1 * H0, tiny);
    const comps = components(small, 0.006 * H0), used = new Set();
    for (const ix of groupsBy(comps.length, [...nearPairs(comps.map((k) => k.box), 1.25 * H0)])) {
      const chain = ix.map((i) => comps[i]);
      const hint = known && chain.flatMap((k) => k.objs).map((o) => known.get(o.id)).find((a) => a !== undefined);
      const theta = hint ?? levelAngle(chain), c = Math.cos(theta), s = Math.sin(theta);
      const turned = chain.map((k) => { const paths = turn(k.paths, c, s); return { objs: k.objs, paths, box: bboxOf(paths) }; });
      const H = percentile(turned.map((k) => k.box.h), 0.75) || H0;
      for (const row of rowsOf(turned, H)) {
        const parts = [...row.items].sort((a, b) => a.box.x0 - b.box.x0);
        let run = [], right = -Infinity;
        const flush = () => {
          if (run.length) {
            const ids = run.flatMap((k) => k.objs.map((o) => o.id));
            lines.push({ theta, H, ids, origin: [ox, oy], parts: run.map((k) => ({ ids: k.objs.map((o) => o.id), paths: k.paths, box: k.box })) });
            for (const id of ids) used.add(id);
          }
          run = [];
        };
        for (const k of parts) { if (k.box.x0 - right > 1.8 * H) flush(); run.push(k); right = Math.max(right, k.box.x1); }
        flush();
      }
    }
    if (!used.size) break;
    objs = objs.filter((o) => !used.has(o.id));
  }
  return lines;
}

/** How many small closed outlines of `items` stand together in lines, as letters drawn as outlines do (0 = it does not look like lettering). */
export function letteringCount(items, { max = MAX_OBJECTS } = {}) {
  const lines = textLines(items, { max });
  let n = 0;
  for (const l of lines) {
    // letters stand side by side: several shapes in a row, of about the line's height
    const tall = l.parts.filter((p) => p.box.h > 0.55 * l.H && p.box.h < 1.6 * l.H && p.box.w < 1.8 * l.H);
    if (tall.length >= 4) n += l.ids.length;
  }
  return n >= 12 ? n : 0;
}
