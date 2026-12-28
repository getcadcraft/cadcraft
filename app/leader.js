/* SPDX-License-Identifier: Apache-2.0 */
/**
 * leader.js — multileaders (MLEADER; 0.4 C32; owner: cad-draw). No DOM: bin/test-cadcraft.mjs runs it in Node.
 *
 * A multileader is ONE entity that draws itself, like a dimension:
 *   { type: 'mleader', pts: [{x, y}, …],   the leader line: pts[0] is the arrowhead's tip, the last point the landing's start
 *     dir: 1 | -1,                         the landing (and the text) go right (1) or left (-1) from the last point
 *     s, h, ww?, ls?,                      the text: words, height, wrap width, line spacing (as paragraph text)
 *     st: { asz, dogleg, gap },            arrow size, landing length, gap between the landing and the text
 *     more?: [[{x, y}, …], …],             1.0 ORS.15: more leader lines; each runs from its own arrowhead tip (first point) through
 *                                          its bends to the same landing start (the last point of pts, which they do not repeat)
 *     blk?: { name, sx, dx, dy, attrs? } } 1.0 ORS.15: a block instead of text: the block `name` at scale sx, its insertion point
 *                                          dx (along the landing's direction) and dy from the landing's end; attrs = its
 *                                          attribute values
 *     mls?, ov?, tst?, legacy?             MW.1204: the named style (mleaderstyle.js), the keys changed by hand, the text style, and
 *                                          legacy = made by LEADER (no landing, no style; the note sits at the last point)
 * leaderGeometry(e) → the plain entities it draws: the leader (an open polyline with its landing), the arrowhead (a solid
 * hatch) and the text (left- or right-aligned on the landing, its first line centred on it) — on layer 0, colour by
 * block, so they take the multileader's own (walk.js expands it the way it expands a dimension).
 */

import { leaderFrame, fcfGeometry } from './fcf.js';   // MW.1342: a leader that carries a feature control frame (`tol`)

export const MLEADER_DEFAULTS = Object.freeze({ asz: 2.5, dogleg: 2.5, gap: 1 });

/** The style with every size, and the text height (falls back to the arrow size). */
export const leaderStyle = (e) => ({ ...MLEADER_DEFAULTS, ...(e.st || {}) });

/** Where the landing ends and the text starts. */
export function landing(e) {
  const st = leaderStyle(e), last = e.pts[e.pts.length - 1], dir = e.dir === -1 ? -1 : 1;
  const end = { x: last.x + dir * st.dogleg, y: last.y };
  return { start: last, end, text: { x: end.x + dir * st.gap, y: end.y } };
}

/** ORS.15: MLEADER's Block option asks through these (mleader-edit-cmd.js sets them when it loads; commands.js cannot import it). */
export const mleaderHooks = { ask: null, blockFor: null };

/** Every leader line of a multileader as its own point list, each ending at the landing's start (index 0 = pts itself). */
export function leaderLines(e) {
  const last = e.pts[e.pts.length - 1];
  const more = Array.isArray(e.more) ? e.more.filter((l) => Array.isArray(l) && l.length) : [];
  return [e.pts, ...more.map((l) => [...l, last])];
}

/** Where a multileader's block content is inserted (its `blk`), or null. */
export function blockPlace(e) {
  const b = e.blk;
  if (!b || typeof b.name !== 'string' || !b.name) return null;
  const L = landing(e), dir = e.dir === -1 ? -1 : 1, sx = b.sx > 0 ? b.sx : 1;
  return { x: L.end.x + dir * (Number.isFinite(b.dx) ? b.dx : 0), y: L.end.y + (Number.isFinite(b.dy) ? b.dy : 0), sx };
}

/** MW.1204: a curved leader (LEADER's Spline format): a Catmull-Rom curve through every point, 8 steps a span, ends fixed. */
export function smooth(pts, steps = 8) {
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 1; k <= steps; k++) {
      const u = k / steps, u2 = u * u, u3 = u2 * u;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      out.push(k === steps ? p2 : { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  return out;
}

export function leaderGeometry(e) {
  if (!e.pts || e.pts.length < 2) return [];
  const st = leaderStyle(e), dir = e.dir === -1 ? -1 : 1;
  const L = landing(e);
  const base = { layer: '0', color: 0 };
  const out = [];
  leaderLines(e).forEach((line, i) => {
    if (line.length < 2) return;
    // the first line carries the landing; the others join it where the landing starts
    out.push({ ...base, type: 'poly', closed: false, pts: [...(e.curve ? smooth(line) : line), ...(i === 0 && st.dogleg > 0 ? [L.end] : [])].map((p) => ({ x: p.x, y: p.y, b: 0 })) });
    // arrowhead: a solid triangle at the tip, pointing back along the first segment
    const tip = line[0], nxt = line[1], dx = tip.x - nxt.x, dy = tip.y - nxt.y, len = Math.hypot(dx, dy);
    if (len > 1e-12 && st.asz > 0 && st.arrow !== 'NONE') {
      const ux = dx / len, uy = dy / len, a = st.asz, w = a / 6;   // AutoCAD's closed filled arrow: length a, half width a/6
      const bx = tip.x - ux * a, by = tip.y - uy * a;
      if (st.arrow === 'DOT' || st.arrow === 'DOTSMALL') {   // MW.1204: a filled dot centred on the tip (small: half the size)
        const r = st.arrow === 'DOT' ? a / 2 : a / 4, ring = [];
        for (let i = 0; i < 16; i++) ring.push(tip.x + r * Math.cos(i * Math.PI / 8), tip.y + r * Math.sin(i * Math.PI / 8));
        out.push({ ...base, type: 'hatch', solid: true, loops: [ring] });
      } else if (st.arrow === 'OPEN' || st.arrow === 'OPEN30' || st.arrow === 'OPEN90') {   // two lines back from the tip
        const hw = st.arrow === 'OPEN90' ? a : st.arrow === 'OPEN30' ? a * Math.tan(Math.PI / 12) : a / 3;
        out.push({ ...base, type: 'poly', closed: false, pts: [{ x: bx - uy * hw, y: by + ux * hw, b: 0 }, { x: tip.x, y: tip.y, b: 0 }, { x: bx + uy * hw, y: by - ux * hw, b: 0 }] });
      } else out.push({ ...base, type: 'hatch', solid: true, loops: [[tip.x, tip.y, bx - uy * w, by + ux * w, bx + uy * w, by - ux * w]] });
    }
  });
  const bp = blockPlace(e);
  if (e.tol?.s) {   // MW.1342: a feature control frame at the leader's end
    out.push(...fcfGeometry(leaderFrame(e, L.end)));
  } else if (bp) {   // ORS.15: block content (walk.js and geom.js expand the reference like any other)
    out.push({ ...base, type: 'insert', block: e.blk.name, x: bp.x, y: bp.y, sx: bp.sx, sy: bp.sx, rot: 0, ...(e.blk.attrs && Object.keys(e.blk.attrs).length ? { attrs: e.blk.attrs } : {}) });
  } else if (String(e.s ?? '').trim()) {
    const h = e.h > 0 ? e.h : st.asz;
    // the first line's middle on the landing: hang the text from its top, half a capital height above
    out.push({ ...base, type: 'text', x: L.text.x, y: L.text.y + h / 2, h, rot: 0, s: String(e.s), ha: dir === 1 ? 'left' : 'right', va: 'top', wf: 1, ...(e.tst ? { style: e.tst } : {}), ...(e.ww > 0 ? { ww: e.ww } : {}), ...(e.ls && e.ls !== 1 ? { ls: e.ls } : {}) });
  }
  return out;
}

/** ORS.15, for geom.js txEntity: the extra leader lines and the block content through a transform (P maps a point, k = its scale). */
export function leaderExtrasTx(e, P, k) {
  const o = {};
  if (Array.isArray(e.more)) o.more = e.more.map((l) => l.map((p) => P(p.x, p.y)));
  if (e.tol) o.tol = { ...e.tol, st: { ...(e.tol.st || {}), scale: (e.tol.st?.scale || 1) * k } };
  if (e.blk) o.blk = { ...e.blk, sx: (e.blk.sx > 0 ? e.blk.sx : 1) * k, dx: (e.blk.dx || 0) * k, dy: (e.blk.dy || 0) * k };
  return o;
}
/** ORS.15, for geom.js stretchEntity: a multileader with extra leader lines, its points inside the window moved. */
export function leaderStretchMore(e, inside, mv) {
  const hit = e.pts.map((p) => inside(p)), hm = e.more.map((l) => l.map((p) => inside(p)));
  if (!hit.some(Boolean) && !hm.some((l) => l.some(Boolean))) return null;
  return { ...e, pts: e.pts.map((p, i) => (hit[i] ? mv(p) : p)), more: e.more.map((l, i) => l.map((p, j) => (hm[i][j] ? mv(p) : p))) };
}
/** ORS.15: grips of the extra leader lines (key 'm<line>_<point>'); geom.js gripHooks calls these for multileaders that have any. */
export const leaderGripHook = {
  grips(e) {
    if (e?.type !== 'mleader' || !Array.isArray(e.more) || !e.more.length) return null;
    return [...e.pts.map((p, i) => ({ x: p.x, y: p.y, key: 'v' + i })), ...e.more.flatMap((l, i) => l.map((p, j) => ({ x: p.x, y: p.y, key: 'm' + i + '_' + j })))];
  },
  gripMove(e, key, to) {
    if (e?.type !== 'mleader' || !/^m\d+_\d+$/.test(key) || !Array.isArray(e.more)) return null;
    const [i, j] = key.slice(1).split('_').map(Number);
    return { ...e, more: e.more.map((l, a) => (a === i ? l.map((p, b) => (b === j ? { x: to.x, y: to.y } : p)) : l)) };
  },
};
