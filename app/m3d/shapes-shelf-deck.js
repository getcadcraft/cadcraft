/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-deck.js: the grated deck of the Shapes shelf (0.15 MW.865). DOM-free, no imports.
 *
 * A deck of bars in a frame (or the same bars raised on a solid plate), with railings and toe plates on chosen edges and a
 * ladder opening. Everything is a box along the axes, and the boxes are joined into one closed solid: the space is cut into
 * cells at every box face, and the faces between a filled and an empty cell are the surface. So the result is one piece with
 * no inner faces, and every edge is shared by exactly two faces.
 *
 *   DECK_MAX_BARS            the most bars a deck gets; a smaller bar and gap than that keeps the count and widens the gaps
 *   deckPlan(p)              {bars, gap (between bars, as built), capped, frame (as built), span (inside the frame)}
 *   deckBoxes(p)             the boxes [x0, x1, y0, y1, z0, z1] before joining, corner of the deck at 0, 0, 0
 *   deckSolid(p)             {pts, faces}, centred on x = 0, y = 0, standing on z = 0
 *   deckThin(p)              the parts thinner than the smallest printable size p.minprint: [{part: 'bar'|'rail', size}]
 *                            (posts are as thick as the rails, toe plates as thick as the bars)
 *
 * Sizes (p, as clamped by shapes-shelf.js): length (x), width (y), thickness, frame, bar, gap, bars (0 along the length,
 * 1 across), deckstyle (0 open grating, 1 relief on a plate), rail{front,back,left,right} (0/1), railh, spacing, railsize,
 * toe{front,back,left,right} (0/1), toeh, ladder (0 none, 1 front, 2 back, 3 left, 4 right), ladderw, minprint.
 * Front is the edge at -y, back +y, left -x, right +x.
 */

export const DECK_MAX_BARS = 400;
const MAX_POSTS = 100;      // on one run of railing
const SNAP = 1e-6;          // faces closer than this (a thousandth of a millimetre) are one
export const DECK_EDGES = ['front', 'back', 'left', 'right'];

export function deckPlan(p) {
  const frame = Math.min(p.frame, 0.45 * Math.min(p.length, p.width));
  const span = (p.bars ? p.length : p.width) - 2 * frame;
  const fit = Math.max(0, Math.floor((span - p.gap) / (p.bar + p.gap) + 1e-9));
  const bars = Math.min(DECK_MAX_BARS, fit);
  return { bars, gap: (span - bars * p.bar) / (bars + 1), capped: fit > DECK_MAX_BARS, frame, span };
}

/** The runs of an edge `len` long: the whole edge, or the two sides of the ladder opening. */
function runs(p, edge, len, post) {
  if (p.ladder !== DECK_EDGES.indexOf(edge) + 1) return [[0, len]];
  const clear = Math.min(p.ladderw, len - 2 * post);   // a post stays on each side
  return clear > 0 ? [[0, (len - clear) / 2], [(len + clear) / 2, len]] : [[0, len]];
}

export function deckBoxes(p) {
  const L = p.length, W = p.width, t = p.thickness, out = [];
  const { bars, gap, frame: f } = deckPlan(p);
  out.push([0, L, 0, f, 0, t], [0, L, W - f, W, 0, t], [0, f, f, W - f, 0, t], [L - f, L, f, W - f, 0, t]);
  if (p.deckstyle) out.push([0, L, 0, W, 0, t / 2]);
  for (let i = 0; i < bars; i++) {
    const a = f + gap + i * (p.bar + gap);
    out.push(p.bars ? [a, a + p.bar, f, W - f, 0, t] : [f, L - f, a, a + p.bar, 0, t]);
  }
  for (const edge of DECK_EDGES) {
    const rail = p['rail' + edge], toe = p['toe' + edge];
    if (!rail && !toe) continue;
    const alongX = edge === 'front' || edge === 'back', len = alongX ? L : W, deep = alongX ? W : L;
    // u runs along the edge, v from the edge inwards
    const box = (u0, u1, v, z0, z1) => {
      const [v0, v1] = edge === 'back' || edge === 'right' ? [deep - v, deep] : [0, v];
      out.push(alongX ? [u0, u1, v0, v1, z0, z1] : [v0, v1, u0, u1, z0, z1]);
    };
    const s = Math.min(p.railsize, len / 3, deep / 3);
    for (const [a, b] of runs(p, edge, len, s)) {
      if (toe) box(a, b, Math.min(p.bar, deep / 4), t, t + p.toeh);
      if (!rail) continue;
      const first = a + s / 2, last = b - s / 2, travel = Math.max(0, last - first);
      const n = travel > SNAP ? Math.min(MAX_POSTS, Math.ceil(travel / p.spacing - 1e-9)) : 0;
      for (let i = 0; i <= n; i++) {
        const c = n ? first + (travel * i) / n : first;
        box(c - s / 2, c + s / 2, s, t, t + p.railh);
      }
      box(a, b, s, t + Math.max(0, p.railh - s), t + p.railh);                          // the top rail
      if (p.railh > 2.5 * s) box(a, b, s, t + (p.railh - s) / 2, t + (p.railh + s) / 2);   // the middle rail
    }
  }
  return out;
}

/** Boxes joined into one closed surface of quads. */
export function unionBoxes(boxes) {
  const axis = (a) => {
    const all = boxes.flatMap((b) => [b[2 * a], b[2 * a + 1]]).sort((x, y) => x - y), at = [];
    for (const v of all) if (!at.length || v - at[at.length - 1] > SNAP) at.push(v);
    return at;
  };
  const C = [axis(0), axis(1), axis(2)];
  const index = (a, v) => {   // the last coordinate not above v (with the snap)
    let lo = 0, hi = C[a].length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (C[a][m] <= v + SNAP / 2) lo = m; else hi = m - 1; }
    return lo;
  };
  const n = C.map((c) => c.length - 1), S = [1, n[0], n[0] * n[1]], full = new Uint8Array(n[0] * n[1] * n[2]);
  for (const b of boxes) {
    const x0 = index(0, b[0]), x1 = index(0, b[1]), y0 = index(1, b[2]), y1 = index(1, b[3]), z0 = index(2, b[4]), z1 = index(2, b[5]);
    for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) full.fill(1, x0 + S[1] * y + S[2] * z, x1 + S[1] * y + S[2] * z);
  }
  // two filled cells that only meet along a line would give an edge with four faces: fill the smaller empty neighbour
  const size = (a, i) => C[a][i + 1] - C[a][i];
  for (let changed = true; changed;) {
    changed = false;
    for (let a = 0; a < 3; a++) {
      const u = (a + 1) % 3, v = (a + 2) % 3;
      for (let k = 0; k < n[a]; k++) for (let j = 1; j < n[v]; j++) for (let i = 1; i < n[u]; i++) {
        const c11 = k * S[a] + i * S[u] + j * S[v], c00 = c11 - S[u] - S[v], c10 = c11 - S[v], c01 = c11 - S[u];
        if (full[c00] !== full[c11] || full[c10] !== full[c01] || full[c00] === full[c10]) continue;
        const pair = full[c00] ? [[c10, i, j - 1], [c01, i - 1, j]] : [[c00, i - 1, j - 1], [c11, i, j]];
        const area = ([, x, y]) => size(u, x) * size(v, y);
        full[area(pair[0]) <= area(pair[1]) ? pair[0][0] : pair[1][0]] = 1;
        changed = true;
      }
    }
  }
  const pts = [], faces = [], seen = new Map(), W = C[0].length, H = C[1].length;
  const point = (g) => {
    const key = g[0] + W * (g[1] + H * g[2]);
    let id = seen.get(key);
    if (id === undefined) { id = pts.length; seen.set(key, id); pts.push([C[0][g[0]], C[1][g[1]], C[2][g[2]]]); }
    return id;
  };
  const at = [0, 0, 0];
  for (at[2] = 0; at[2] < n[2]; at[2]++) for (at[1] = 0; at[1] < n[1]; at[1]++) for (at[0] = 0; at[0] < n[0]; at[0]++) {
    const c = at[0] + S[1] * at[1] + S[2] * at[2];
    if (!full[c]) continue;
    for (let a = 0; a < 3; a++) {
      const u = (a + 1) % 3, v = (a + 2) % 3;
      for (const up of [0, 1]) {
        if ((up ? at[a] + 1 < n[a] : at[a] > 0) && full[c + (up ? S[a] : -S[a])]) continue;
        const quad = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([du, dv]) => { const g = at.slice(); g[a] += up; g[u] += du; g[v] += dv; return point(g); });
        faces.push(up ? quad : quad.reverse());
      }
    }
  }
  return { pts, faces };
}

export function deckSolid(p) {
  const s = unionBoxes(deckBoxes(p));
  return { pts: s.pts.map(([x, y, z]) => [x - p.length / 2, y - p.width / 2, z]), faces: s.faces };
}

export function deckThin(p) {
  const out = [], low = p.minprint - 1e-12;
  if (p.bar < low && (deckPlan(p).bars || DECK_EDGES.some((e) => p['toe' + e]))) out.push({ part: 'bar', size: p.bar });
  if (p.railsize < low && DECK_EDGES.some((e) => p['rail' + e])) out.push({ part: 'rail', size: p.railsize });
  return out;
}
