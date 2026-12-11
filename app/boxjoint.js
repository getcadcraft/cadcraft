/* SPDX-License-Identifier: Apache-2.0 */
/**
 * boxjoint.js — the flat panels of a finger-jointed box (MW.241). Pure functions: numbers in, closed rectilinear outlines out.
 * i18n-ignore-file — DOM-free; error codes only, the words a person sees go through t() in boxjoint-cmd.js.
 *
 * Model. The box has outer sizes W (left to right), D (front to back), H (bottom to top) and walls t thick. Along each of its
 * edges, between the t × t corner squares, the t × t strip both panels could use is cut into an odd number n of equal fingers
 * that belong to the two panels in turn. Who has the first and last finger:
 *   bottom and lid: all four of their edges, and the eight corner cubes (so three panels never claim one corner)
 *   front and back: the four upright edges
 * so left and right have the second finger of every edge they touch. An open-top box has no corner cube at the top: there the
 * upright edge runs to the top and front and back take it.
 *
 * Sliding lid: left and right have a slot open at the front, the back has a slot with a bridge one thickness wide at each end,
 * the front stops under the slot, and the lid slides in over it; a rim one thickness high stays above the slot.
 *
 * Kerf: every finished outline is moved outward by half the kerf (a hole inward), so the parts come out of the cut to size.
 * Fit: each boundary between a finger and a gap moves by half the fit value into the finger: slots that much wider, fingers
 * that much narrower. The fit values and the lid's play are our own starting values.
 * All lengths are in one unit; `mm` (millimetres per unit) only converts the fit values and the lid play.
 */
export const KINDS = ['closed', 'open', 'sliding'];
export const FITS = { loose: 0.1, snug: 0, tight: -0.05 };   // mm added to each slot width
export const LID_PLAY = 0.2;                                  // mm: how much higher the slot is than the lid is thick, and the lid narrower than the box

export const defaultSpec = (mm = 1) => ({
  width: 100 / mm, depth: 60 / mm, height: 40 / mm, measure: 'outside', thickness: 3 / mm,
  finger: 8 / mm, kerf: 0, fit: 'snug', kind: 'closed',
});

/** The odd whole number nearest to x, at least 3. */
export const nearestOdd = (x) => Math.max(3, 2 * Math.round((x - 1) / 2) + 1);

/** Outer sizes from the typed ones. */
export function outerSize(s, mm = 1) {
  const t = s.thickness, g = LID_PLAY / mm;
  if (s.measure !== 'inside') return { W: s.width, D: s.depth, H: s.height };
  const extra = s.kind === 'open' ? t : s.kind === 'sliding' ? 3 * t + g : 2 * t;
  return { W: s.width + 2 * t, D: s.depth + 2 * t, H: s.height + extra };
}

// One side of a panel is a list of runs [{ to, d }] from the side's start: up to `to`, the outline lies `d` inside the side's outer line.
/** The finger runs of one edge over [a, b]; `first` = this panel has the first (and so the last) finger. */
function fingers(a, b, n, first, t, delta) {
  const runs = [];
  for (let i = 0; i < n; i++) {
    const mine = (i % 2 === 0) === first;
    // a boundary between two fingers moves into the finger that is this panel's
    const to = i === n - 1 ? b : a + ((b - a) * (i + 1)) / n + (mine ? -delta / 2 : delta / 2);
    runs.push({ to, d: mine ? 0 : t });
  }
  return runs;
}
/** An edge between two corners of a side of length len. */
const edge = (len, t, n, first, delta) => { const r = fingers(t, len - t, n, first, t, delta); r[r.length - 1].to = len; return r; };
const straight = (len) => [{ to: len, d: 0 }];

/** The outline (anticlockwise, from the lower left) of a U × V panel from its four sides, each given in the direction of travel. */
function outline(U, V, sides) {
  const lens = [U, V, U, V];
  const at = [(s, d) => [s, d], (s, d) => [U - d, s], (s, d) => [U - s, V - d], (s, d) => [d, V - s]];
  const pts = [];
  for (let i = 0; i < 4; i++) {
    const runs = sides[i], prev = sides[(i + 3) % 4], next = sides[(i + 1) % 4];
    // the corner points: as far along as the neighbouring side lies inside, as deep as this side does there
    let s = prev[prev.length - 1].d, d = runs[0].d;
    pts.push(at[i](s, d));
    for (let k = 1; k < runs.length; k++) {
      if (runs[k].d === d) continue;
      s = runs[k - 1].to;
      pts.push(at[i](s, d));
      d = runs[k].d;
      pts.push(at[i](s, d));
    }
    pts.push(at[i](lens[i] - next[0].d, d));
  }
  return tidy(pts);
}

/** Without repeated points and points in the middle of a straight run. */
export function tidy(pts, eps = 1e-9) {
  const same = (a, b) => Math.abs(a[0] - b[0]) <= eps && Math.abs(a[1] - b[1]) <= eps;
  let p = pts.filter((q, i) => !same(q, pts[(i + pts.length - 1) % pts.length]));
  p = p.filter((q, i) => {
    const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length];
    return !((Math.abs(a[0] - q[0]) <= eps && Math.abs(q[0] - b[0]) <= eps) || (Math.abs(a[1] - q[1]) <= eps && Math.abs(q[1] - b[1]) <= eps));
  });
  return p;
}

export const signedArea = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;

/** A rectilinear loop moved `h` to the right of its direction of travel (outward for an anticlockwise one). */
export function offsetLoop(p, h) {
  if (!h) return p.map((q) => [q[0], q[1]]);
  const unit = (a, b) => [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
  return p.map((q, i) => {
    const u = unit(p[(i + p.length - 1) % p.length], q), v = unit(q, p[(i + 1) % p.length]);
    return [q[0] + h * (u[1] + v[1]), q[1] - h * (u[0] + v[0])];
  });
}

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Why a recipe is refused, or null. */
function refusal(s, W, D, H, g) {
  const { thickness: t, finger: f, kerf: k } = s;
  if (![s.width, s.depth, s.height, t, f].every((v) => Number.isFinite(v) && v > 0) || !(Number.isFinite(k) && k >= 0)
    || !KINDS.includes(s.kind) || !(s.fit in FITS)) return { error: 'number' };
  if (f < k) return { error: 'finger-kerf' };
  if (f < t / 2) return { error: 'finger-thin', min: t / 2 };
  const small = Math.min(W, D, H);
  if (t > small / 4 + 1e-9) return { error: 'thick', max: small / 4, side: small };
  const spans = [['width', W - 2 * t], ['depth', D - 2 * t]];
  spans.push(['height', s.kind === 'open' ? H - t : s.kind === 'sliding' ? H - 4 * t - g : H - 2 * t]);
  for (const [axis, span] of spans) if (span < 3 * f - 1e-9) return { error: 'side-short', axis, span, max: span / 3 };
  if (s.kind === 'sliding' && W - 4 * t - g < t) return { error: 'lid-narrow' };
  return null;
}

/**
 * The panels of a box → { ok: true, panels: [{ id, w, h, outline, holes }], outer: { W, D, H }, fingers: { width, depth, height } }
 * (each outline anticlockwise with its lower left at 0,0; fingers = { n, f }), or { ok: false, error, … }.
 */
export function boxPanels(s, mm = 1) {
  const { W, D, H } = outerSize(s, mm), g = LID_PLAY / mm;
  const bad = refusal(s, W, D, H, g);
  if (bad) return { ok: false, ...bad };
  const { thickness: t, finger, kerf, kind } = s, delta = FITS[s.fit] / mm;
  const fit = (span) => { const n = nearestOdd(span / finger); return { n, f: span / n }; };
  const zs0 = H - 2 * t - g, zs1 = H - t;            // sliding lid: the slot's lower and upper edge
  const open = kind === 'open', sliding = kind === 'sliding';
  const nx = fit(W - 2 * t), ny = fit(D - 2 * t);
  const nz = fit(open ? H - t : sliding ? zs0 - 2 * t : H - 2 * t);
  const nzFront = sliding ? fit(zs0 - t) : nz;

  const flat = (len, n) => edge(len, t, n, true, delta);     // bottom and lid have the first finger
  const rail = (len, n) => edge(len, t, n, false, delta);    // so a wall does not
  /** An upright side of a wall from z = 0 up to `top`, listed going up; `mine` = front or back. */
  const upright = (top, mine) => {
    if (open) return fingers(t, H, nz.n, mine, t, delta);
    return edge(top, t, nz.n, mine, delta);
  };
  const down = (runs, len) => runs.map((r, i) => ({ to: len - (i ? runs[i - 1].to : 0), d: r.d })).reverse();

  const panels = [];
  const add = (id, U, V, sides, holes = []) => panels.push({ id, loop: outline(U, V, sides), holes });
  const plate = (id) => add(id, W, D, [flat(W, nx.n), flat(D, ny.n), flat(W, nx.n), flat(D, ny.n)]);
  /** A wall that is not part of a sliding-lid box: front/back (mine) or left/right. */
  const wall = (id, len, n, mine) => {
    const up = upright(H, mine);
    add(id, len, H, [rail(len, n), up, open ? straight(len) : rail(len, n), down(up, H)]);
  };

  plate('bottom');
  if (kind === 'closed') plate('top');
  if (!sliding) {
    wall('front', W, nx.n, true);
    wall('back', W, nx.n, true);
    wall('left', D, ny.n, false);
    wall('right', D, ny.n, false);
  } else {
    // the front stops under the slot
    const front = fingers(t, zs0, nzFront.n, true, t, delta);
    add('front', W, zs0, [rail(W, nx.n), front, straight(W), down(front, zs0)]);
    // the back: fingers up to one thickness under the slot, above that the upright edge is the side panel's
    const backUp = fingers(t, zs0 - t, nz.n, true, t, delta);
    const last = backUp[backUp.length - 1];
    last.to -= delta / 2;
    backUp.push({ to: H, d: t });
    add('back', W, H, [rail(W, nx.n), backUp, straight(W), down(backUp, H)], [rect(2 * t, zs0, W - 2 * t, zs1)]);
    // left and right: the front edge has the slot, the back edge is whole from one thickness under it
    for (const id of ['left', 'right']) {
      const rear = fingers(t, zs0 - t, nz.n, false, t, delta);
      rear[rear.length - 1].to += delta / 2;
      rear.push({ to: H, d: 0 });
      const fore = fingers(t, zs0, nzFront.n, false, t, delta);
      fore.push({ to: zs1, d: D - t }, { to: H, d: 0 });
      add(id, D, H, [rail(D, ny.n), rear, straight(D), down(fore, H)]);
    }
    const x0 = g / 2, x1 = W - g / 2, a = 2 * t + g / 2, b = W - 2 * t - g / 2;
    panels.push({ id: 'lid', loop: [[x0, 0], [x1, 0], [x1, D - t], [b, D - t], [b, D], [a, D], [a, D - t], [x0, D - t]], holes: [] });
  }

  const out = panels.map(({ id, loop, holes }) => {
    const o = offsetLoop(loop, kerf / 2);
    const minX = Math.min(...o.map((q) => q[0])), minY = Math.min(...o.map((q) => q[1]));
    const home = (p) => p.map((q) => [q[0] - minX, q[1] - minY]);
    const outlineAt0 = home(o);
    return {
      id,
      outline: outlineAt0,
      holes: holes.map((h) => home(offsetLoop(h, -kerf / 2))),
      w: Math.max(...outlineAt0.map((q) => q[0])),
      h: Math.max(...outlineAt0.map((q) => q[1])),
    };
  });
  return { ok: true, panels: out, outer: { W, D, H }, fingers: { width: nx, depth: ny, height: nz, ...(sliding ? { heightFront: nzFront } : {}) } };
}

/** The panels side by side from the left, `gap` apart, bottoms on one line: [{ …panel, x }]. */
export function layoutRow(panels, gap) {
  let x = 0;
  return panels.map((p) => { const q = { ...p, x }; x += p.w + gap; return q; });
}
