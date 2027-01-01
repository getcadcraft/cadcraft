/* SPDX-License-Identifier: Apache-2.0 */
/**
 * geom.js — 2D geometry for the CadCraft drafting app. No DOM: bin/test-cadcraft.mjs runs it in Node.
 *
 * Every entity breaks down into primitives (`prims(e, blocks)`):
 *   { k: 'L', x1, y1, x2, y2 }          a straight segment
 *   { k: 'A', cx, cy, r, a0, a1 }       an arc, counter-clockwise from a0 to a1 (a1 > a0, sweep ≤ 2π)
 * Snaps, picking, intersections, trim and extend all work on primitives, so a new entity type
 * only has to say what it is made of. Angles are radians; world Y points up.
 */

import { dimGeometry, dimLinePoints } from './dims.js';
import { fcfGeometry, fcfMirror } from './fcf.js';   // MW.1342: feature control frames
import { colorFields } from './book-color.js';   // FX.860: a new object made from another takes its color book name too
import { shadowOf } from './ocs.js';   // MW.280: an object on a tilted plane, as the plan sees it
import { wireBoxPrims } from './acis-plan.js';   // sg-2323: the plan wireframe of solids / meshes kept on a block (their boxes count for bounds and picking)
import { bpParts } from './blockparams.js';   // 0.10 SU.1804: the objects one reference shows
import { leaderGeometry, leaderStyle, leaderExtrasTx, leaderStretchMore } from './leader.js';   // ORS.15: + extra leader lines, block content
import { advance, advanceIn, avgCharOf, bearingsOf, capOf, fontName, inkRise } from './font.js';
import { richOf, heightFactor, hasFormatting, plainOf } from './mtext.js';
import { lineDirs, bidiRuns } from './bidi-text.js';   // ORS.17: right-to-left text
import { viewportOutline } from './vpclip.js';   // ORS.16: a clipped viewport's outline (that file imports nothing)
import { turnGradient } from './hatch-gradient.js';   // ORS.7: a gradient fill's angle turns with its hatch (that file imports only i18n.js)
import { points as splinePoints, valid as splineValid, editFit as splineEditFit, moveCtrl as splineMoveCtrl, polyline as splinePolyline } from './spline.js';

export const TAU = Math.PI * 2;
export const EPS = 1e-9;

export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const angleOf = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
export const polar = (p, ang, d) => ({ x: p.x + Math.cos(ang) * d, y: p.y + Math.sin(ang) * d });
export const normAngle = (a) => { a %= TAU; return a < 0 ? a + TAU : a; };
export const deg = (r) => r * 180 / Math.PI;
export const rad = (d) => d * Math.PI / 180;

/** Is angle `a` on the CCW sweep a0 → a1 (with a small tolerance)? */
export function onSweep(a, a0, a1, tol = 1e-9) {
  const sweep = a1 - a0;
  if (sweep >= TAU - tol) return true;
  const d = normAngle(a - a0);
  return d <= sweep + tol || d >= TAU - tol;
}

// ---------------------------------------------------------------------------
// Bulge segments (polylines)

/** The arc between p and q for bulge b (tan of a quarter of the included angle; + = CCW). */
export function bulgeArc(p, q, b) {
  const theta = 4 * Math.atan(b);
  const c = dist(p, q);
  const r = Math.abs(c / (2 * Math.sin(theta / 2)));
  const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  const h = r * Math.cos(theta / 2);                       // centre distance from the chord (signed by bulge)
  const ux = (q.x - p.x) / c, uy = (q.y - p.y) / c;
  const s = b > 0 ? 1 : -1;
  const cx = mid.x - uy * h * s, cy = mid.y + ux * h * s;
  let a0 = Math.atan2(p.y - cy, p.x - cx), a1 = Math.atan2(q.y - cy, q.x - cx);
  if (b < 0) [a0, a1] = [a1, a0];                          // stored CCW either way
  a0 = normAngle(a0); a1 = normAngle(a1);
  if (a1 <= a0) a1 += TAU;
  return { k: 'A', cx, cy, r, a0, a1, rev: b < 0 };
}

/** Bulge for an arc from its start/end angle sweep (CCW positive). */
export const sweepToBulge = (sweep) => Math.tan(sweep / 4);

// ---------------------------------------------------------------------------
// Affine transforms [a, b, c, d, e, f]: x' = a·x + c·y + e, y' = b·x + d·y + f

export const IDENTITY = [1, 0, 0, 1, 0, 0];
export const mTranslate = (x, y) => [1, 0, 0, 1, x, y];
export const mScale = (sx, sy = sx) => [sx, 0, 0, sy, 0, 0];
export const mRotate = (r) => { const c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, 0, 0]; };
export function mMul(m, n) {
  return [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}
export const mApply = (m, p) => ({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] });
export const mAbout = (p, m) => mMul(mTranslate(p.x, p.y), mMul(m, mTranslate(-p.x, -p.y)));
/** Mirror across the line through p and q. */
export function mMirror(p, q) {
  const a = angleOf(p, q), c = Math.cos(2 * a), s = Math.sin(2 * a);
  return mAbout(p, [c, s, s, -c, 0, 0]);
}
export const mDet = (m) => m[0] * m[3] - m[1] * m[2];
/** Uniform scale factor and rotation of m, or null when it shears/stretches (arcs then become ellipses). */
export function mSimilar(m) {
  const sx = Math.hypot(m[0], m[1]), sy = Math.hypot(m[2], m[3]);
  const dot = m[0] * m[2] + m[1] * m[3];
  if (Math.abs(sx - sy) > 1e-9 * Math.max(sx, sy) || Math.abs(dot) > 1e-9 * sx * sy) return null;
  return { s: sx, rot: Math.atan2(m[1], m[0]), flip: mDet(m) < 0 };
}

// ---------------------------------------------------------------------------
// Entity → primitives

const ELLIPSE_STEPS = 72;

/**
 * Construction lines (0.5 DR.6): `xline` {x, y, dx, dy} runs both ways through (x, y), `ray` {x, y, dx, dy} one way from
 * it; (dx, dy) is a unit direction. They have no bounds (ZOOM Extents and every extents leave them out), are drawn by
 * clipping to what is on screen (clipInfinite), and stand in as one segment FAR long each way wherever geometry needs
 * primitives (intersections, picking, trimming). Trimmed or broken, an xline gives rays and a ray gives lines (subEntity).
 */
export const UNBOUNDED = new Set(['xline', 'ray']);
export const FAR = 1e9;
/** A unit direction (dx, dy), or null for a zero one. */
export function unitDir(dx, dy) { const L = Math.hypot(dx, dy); return L > EPS ? { dx: dx / L, dy: dy / L } : null; }
/**
 * The part of the line p + t·d (t ≥ 0 when `ray`) inside rect {minX, minY, maxX, maxY} → [t0, t1], or null (Liang–Barsky).
 * Screen or world: the caller picks the space.
 */
export function clipInfinite(p, d, rect, ray = false) {
  let t0 = ray ? 0 : -Infinity, t1 = Infinity;
  for (const [q, lo, hi, v] of [[d.x, rect.minX, rect.maxX, p.x], [d.y, rect.minY, rect.maxY, p.y]]) {
    if (Math.abs(q) < 1e-15) { if (v < lo || v > hi) return null; continue; }
    let a = (lo - v) / q, b = (hi - v) / q;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return null;
  }
  return Number.isFinite(t0) && Number.isFinite(t1) ? [t0, t1] : null;
}

/** Primitives of an entity in world coordinates. `blocks` (Map name → {base, entities}) for inserts. */
export function prims(e, blocks = null, depth = 0) {
  if (e.ext) e = shadowOf(e);
  switch (e.type) {
    case 'line': return [{ k: 'L', x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2 }];
    case 'circle': return [{ k: 'A', cx: e.cx, cy: e.cy, r: e.r, a0: 0, a1: TAU, full: true }];
    case 'arc': { const [a0, a1] = arcRange(e.a0, e.a1); return [{ k: 'A', cx: e.cx, cy: e.cy, r: e.r, a0, a1 }]; }
    case 'poly': return polyPrims(e);
    case 'ellipse': return ellipsePrims(e);
    case 'spline': return splinePrims(e);
    case 'point': return [];
    case 'text': { const c = textCorners(e); return c.map((p, i) => ({ k: 'L', x1: p.x, y1: p.y, x2: c[(i + 1) % 4].x, y2: c[(i + 1) % 4].y, box: true })); }
    case 'hatch': return e.loops.flatMap((l) => ringPrims(l));
    case 'insert': {
      const blk = blocks?.get(e.block);
      if (!blk || depth > 16) return [];
      const m = insertMatrix(e, blk);
      const out = [];
      for (const c of (blk.bp ? bpParts(blk, e.bp) : blk.entities)) for (const p of prims(c, blocks, depth + 1)) out.push(...txPrim(p, m));
      if (blk.solids?.length) for (const p of wireBoxPrims(blk.solids)) out.push(...txPrim(p, m));
      // attribute text counts for picking and bounds, not for snaps
      for (const t of attrTexts(e, blk)) for (const p of prims(t)) for (const q of txPrim(p, m)) out.push({ ...q, box: true });
      return out;
    }
    case 'dim': {
      // Arrowheads and the text box count for picking, not for snaps (they are marked `box`).
      const parts = dimParts(e, blocks);
      if (depth > 16) return [];
      const out = [];
      const lines = dimExtTest(e);
      for (const c of parts) { const dext = lines(c); for (const p of prims(c, blocks, depth + 1)) out.push(c.type === 'hatch' || c.type === 'text' ? { ...p, box: true } : dext ? { ...p, dext: true } : p); }
      return out;
    }
    case 'tolerance': {   // MW.1342: the frame's lines snap; its words count for picking and bounds
      const out = [];
      for (const c of fcfGeometry(e)) for (const p of prims(c, blocks, depth + 1)) out.push(c.type === 'text' ? { ...p, box: true } : p);
      return out;
    }
    case 'viewport': {
      const c = e.clip ? viewportOutline(e) : viewportCorners(e), n = c.length;   // ORS.16: its border is its outline
      return c.map((p, i) => ({ k: 'L', x1: p.x, y1: p.y, x2: c[(i + 1) % n].x, y2: c[(i + 1) % n].y }));
    }
    case 'xline': case 'ray': {   // 0.5 DR.6: one long stand-in segment (FAR each way), for intersections, picking and trimming only
      const s = e.type === 'ray' ? 0 : -FAR;
      return [{ k: 'L', x1: e.x + e.dx * s, y1: e.y + e.dy * s, x2: e.x + e.dx * FAR, y2: e.y + e.dy * FAR, inf: true }];
    }
    case 'mleader': {
      // like a dimension: the arrowhead and the text box count for picking, not for snaps
      const out = [];
      for (const c of leaderGeometry(e)) for (const p of prims(c, blocks, depth + 1)) out.push(c.type === 'hatch' || c.type === 'text' ? { ...p, box: true } : p);
      return out;
    }
    default: return [];
  }
}

/** s-3261: is this part of a dimension one of its extension lines? Its own geometry says so (role); an imported dimension
 *  block's line is one when it lies on the line from a measured point to the dimension line. */
function dimExtTest(e) {
  let legs = null;
  return (c) => {
    if (c.type !== 'line') return false;
    if (c.role) return String(c.role).startsWith('ext');
    if (!legs) {
      legs = [];
      if ((e.kind === 'linear' || e.kind === 'aligned') && e.p1 && e.p2 && e.loc) { const { q1, q2 } = dimLinePoints(e); legs.push([e.p1, q1], [e.p2, q2]); }
      else if (e.kind === 'angular' && e.c && e.p1 && e.p2) legs.push([e.c, e.p1], [e.c, e.p2]);
    }
    return legs.some(([a, b]) => {
      const L = dist(a, b);
      if (!(L > EPS)) return false;
      const off = (x, y) => Math.abs((x - a.x) * (b.y - a.y) - (y - a.y) * (b.x - a.x)) / L;
      return Math.max(off(c.x1, c.y1), off(c.x2, c.y2)) <= 1e-6 * Math.max(1, L);
    });
  };
}

/** What a dimension draws: its imported block while it has one, else its own geometry. */
export function dimParts(e, blocks) {
  const blk = e.block && blocks?.get(e.block);
  return blk ? blk.entities : dimGeometry(e);
}

/** Model → paper for a viewport: the model point (cx, cy) lands on the viewport's centre, × s. */
/** Model → paper for a viewport: its view centre (cx, cy) lands on its centre (x, y), at scale s, turned by its twist `tw` (radians, DR.8). */
export function viewportMatrix(vp) {
  if (!vp.tw) return [vp.s, 0, 0, vp.s, vp.x - vp.cx * vp.s, vp.y - vp.cy * vp.s];
  const c = Math.cos(vp.tw) * vp.s, n = Math.sin(vp.tw) * vp.s;
  return [c, n, -n, c, vp.x - (c * vp.cx - n * vp.cy), vp.y - (n * vp.cx + c * vp.cy)];
}

/**
 * A VIEWPORT's view centre is in display coordinates (DCS: the model turned by the twist, about the view target), not in the
 * model's (DXF reference, group 12; ezdxf turns it back the same way). CAD-TWIST-SAVE 2026-10-24: CadCraft wrote and read
 * the model point as is, so a twisted viewport came back right only in CadCraft — BimCraft, AutoCAD and ezdxf showed another
 * area. `vpModelCentre`: the stored centre (+ target) → the model point at the viewport's centre; `vpDcsCentre`: the reverse.
 */
export function vpModelCentre(dc, t, tw) {
  const dx = Number(dc?.x) || 0, dy = Number(dc?.y) || 0, tx = Number(t?.x) || 0, ty = Number(t?.y) || 0;
  if (!tw) return { x: tx + dx, y: ty + dy };
  const c = Math.cos(tw), s = Math.sin(tw);
  return { x: tx + c * dx + s * dy, y: ty - s * dx + c * dy };
}
export function vpDcsCentre(cx, cy, tw) {
  if (!tw) return { x: cx, y: cy };
  const c = Math.cos(tw), s = Math.sin(tw);
  return { x: c * cx - s * cy, y: s * cx + c * cy };
}

/** Corners of a viewport (paper units), counter-clockwise from the lower left. */
export function viewportCorners(e) {
  const hw = e.w / 2, hh = e.h / 2;
  return [{ x: e.x - hw, y: e.y - hh }, { x: e.x + hw, y: e.y - hh }, { x: e.x + hw, y: e.y + hh }, { x: e.x - hw, y: e.y + hh }];
}

export function arcRange(a0, a1) {
  a0 = normAngle(a0); a1 = normAngle(a1);
  if (a1 <= a0 + EPS) a1 += TAU;
  return [a0, a1];
}

export function polyPrims(e) {
  const v = e.pts, n = v.length, out = [];
  const segs = e.closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p = v[i], q = v[(i + 1) % n];
    if (Math.abs(p.b || 0) > 1e-12 && dist(p, q) > EPS) out.push({ ...bulgeArc(p, q, p.b), seg: i });
    else out.push({ k: 'L', x1: p.x, y1: p.y, x2: q.x, y2: q.y, seg: i });
  }
  return out;
}

function ringPrims(flat) {
  const out = [];
  for (let i = 0; i + 3 < flat.length; i += 2) out.push({ k: 'L', x1: flat[i], y1: flat[i + 1], x2: flat[i + 2], y2: flat[i + 3] });
  return out;
}

export function ellipsePoints(e, steps = ELLIPSE_STEPS) {
  const ma = Math.hypot(e.mx, e.my), mi = ma * e.ratio, rot = Math.atan2(e.my, e.mx);
  const [t0, t1] = e.t1 - e.t0 >= TAU - EPS ? [0, TAU] : arcRange(e.t0, e.t1);
  const n = Math.max(8, Math.ceil(steps * (t1 - t0) / TAU));
  const c = Math.cos(rot), s = Math.sin(rot), pts = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + (t1 - t0) * i / n, x = ma * Math.cos(t), y = mi * Math.sin(t);
    pts.push({ x: e.cx + x * c - y * s, y: e.cy + x * s + y * c });
  }
  return pts;
}
/** A spline as short segments along the curve (spline.js: within 0.02 % of its size of the true curve). */
function splinePrims(e) {
  if (!splineValid(e)) return [];
  const p = splinePoints(e), out = [];
  for (let i = 0; i + 1 < p.length; i++) out.push({ k: 'L', x1: p[i].x, y1: p[i].y, x2: p[i + 1].x, y2: p[i + 1].y });
  return out;
}
function ellipsePrims(e) {
  const p = ellipsePoints(e), out = [];
  for (let i = 0; i + 1 < p.length; i++) out.push({ k: 'L', x1: p[i].x, y1: p[i].y, x2: p[i + 1].x, y2: p[i + 1].y });
  return out;
}

export const LINE_SPACING = 5 / 3;  // × text height, baseline to baseline (AutoCAD's MTEXT default)
/** Font size for a text height: CAD text height is the capital height (Helvetica's is 0.718 em). */
export const FONT_EM = 1 / 0.718;
/** Font size for a text height in a named face: its capitals are the height, as AutoCAD sets TrueType text (font.js capOf). */
export const fontEm = (font) => 1 / capOf(font);

/** Width of a line of a text entity's text, in drawing units (Helvetica metrics, see font.js). */
let measureHook = null;
/** SHX text (0.8 D8.7): a measurer (s, e) → width in drawing units, or null to leave the string to the built-in face (shx-text.js). */
export function setTextMeasure(fn) { measureHook = fn; }
export const textWidth = (s, e) => { const w = measureHook ? measureHook(s, e) : null; return w !== null && w !== undefined ? w : (e.font ? advanceIn(e.font, s) : advance(s)) / 1000 * e.h * fontEm(e.font) * (e.wf || 1); };

let faceHook = null;
/**
 * Stroke (SHX) fonts in a text's runs: (e, st) → the face a run is drawn in — { adv(str) → its width in text heights, capitals 1 high }
 * — or null for the canvas' own faces. `st` is the run's style (its \F / \f font) or null for the text's own font (shx-text.js). A run
 * drawn so is marked `shx` in the layout: its width, the line's wrap and the strokes all come from the one font.
 */
export function setRunFace(fn) { faceHook = fn; resetTextLayouts(); }
const faceOf = (e, st) => (faceHook ? faceHook(e, st || null) : null);

let layouts = new WeakMap();
/** Forget every measured text (a font was loaded or removed). */
export function resetTextLayouts() { layouts = new WeakMap(); }
/**
 * Text layout in the text's own frame (insertion point at 0,0, x along the text):
 * lines (wrapped to `ww` when the text has a wrap width, as multi-line text does), each line's
 * width and baseline y, and the box {x, y, w, h}. va: 'baseline' (first line's baseline at 0),
 * 'bottom', 'middle' or 'top' of the box; ha: 'left', 'center' or 'right'. `ls` scales the
 * line spacing. Cached per entity object (entities are replaced, never mutated).
 */
let textDecode = null;
/** ORS.21: (e, rich) → null | { s, rich? }: the text as it reads when its font is an old 8-bit encoding (legacy-text.js); the stored string is not changed. */
export function setTextDecode(fn) { textDecode = fn; resetTextLayouts(); }
export function textLayout(e0) {
  let lay = layouts.get(e0);
  if (lay) return lay;
  let e = e0, rich = richOf(e0);   // inline format codes kept (mtext.js): each line also comes as styled runs
  const shown = textDecode ? textDecode(e0, rich) : null;   // ORS.21
  if (shown) { e = { ...e0, s: shown.s }; rich = shown.rich || null; }
  let lines = String(e.s).split('\n');
  let paras = null;
  if (e.ww > 0) {
    const wOf = rich ? richMeasure(e, rich) : undefined;   // 0.9.1: bigger or wider runs (\H, \W, a run's font) wrap by their own width
    let off = 0;
    paras = [];   // ORS.17: the paragraph each wrapped line came from (its first strong letter gives the line's direction)
    lines = lines.flatMap((l) => { const out = wrapLine(l, e, wOf, off); off += l.length + 1; for (let k = 0; k < out.length; k++) paras.push(l); return out; });
  }
  const rtl = lineDirs(lines, paras);   // ORS.17: null when the text has nothing right-to-left (bidi-text.js)
  const runs = rich ? bidiRuns(richRuns(lines, e, rich), rtl, e) : null;
  const widths = runs ? runs.map((rs) => rs.reduce((a, r) => Math.max(a, r.x + r.w), 0)) : lines.map((l) => textWidth(l, e));   // to the end of the last run (a paragraph indent counts)
  const w = Math.max(...widths, e.h * 0.4);
  const ls = LINE_SPACING * (e.ls || 1);
  // 0.9.1 (Imtaar): a line is as tall as its tallest run (\H), as in AutoCAD, so a line of bigger text no longer runs into the
  // line above it. Text without height codes has every factor 1 and lays out exactly as before.
  const hf = lines.map((_, k) => (runs && runs[k].length ? Math.max(...runs[k].map((r) => r.hf || 1)) : 1));
  // A multi-line text's lines as AutoCAD sets them (measured in AutoCAD 2027): each line has a cell as tall as its tallest glyph — an
  // accented capital is about 1.23 capitals — with the capitals' band in the middle of it, and between two cells a gap of a third of
  // the upper line's height plus a third of the text's own. Lines of plain capitals at one height are 5/3 apart, as before.
  const multi = lines.length > 1 || e.ww > 0 || !!rich;
  const cell = lines.map((line, k) => lineCell(line, runs ? runs[k] : null, e, hf[k], multi));
  const first = e.h * cell[0].a;
  let h = first;
  const drops = hf.map((f, k) => {   // each baseline below the first one
    if (!k) return 0;
    const more = cell[k - 1].d + (hf[k - 1] + 1 - 2 * f) / 3 + (cell[k].a - f);   // 0 for plain lines at the text's own height
    h += e.h * f * ls + (more ? e.h * more * (e.ls || 1) : 0);
    return h - first;
  });
  const foot = e.h * cell[cell.length - 1].d;   // the last cell ends below its baseline when its tallest glyph is taller than a capital
  h += foot;
  let x = e.ha === 'center' ? -w / 2 : e.ha === 'right' ? -w : 0, bw = w;
  const top = e.va === 'top' ? 0 : e.va === 'middle' ? h / 2 : e.va === 'bottom' ? h : first;
  // A paragraph with its own alignment (\pxqc, \pxqr, \pxql): its lines are set in the text's frame — the wrap width, or the widest
  // line — whatever the attachment point says. `dx` is how far each line moves from where the attachment alone would put it.
  // AutoCAD sets a line of a formatted text by its ink: the room the face leaves before the first letter and after the last one is
  // not part of the line ("1" centred sits where its stroke is centred; a left line's first stroke is at the edge). `ends`: that room.
  const pq = rich ? paraAligns(lines, e, rich) : null;
  // A text in a stroke font (SHX): a multi-line text's line is set by its ink at both ends too; a single-line text starts at its point,
  // room and all, and is centred or set right by where its last stroke ends (measured in AutoCAD 2027 on romans.shx and simplex.shx).
  const pf = runs || rtl ? null : faceOf(e, null);
  const ends = runs ? runs.map((rs, k) => (rtl && rtl[k] ? null : lineEnds(rs, e))) : pf ? lines.map((l) => plainEnds(l, pf, e, multi)) : null;
  let dx = null;
  if (pq || (ends && ends.some((b) => b && (b[0] || b[1])))) {
    const F = e.ww > 0 ? e.ww : w, f0 = e.ha === 'center' ? -F / 2 : e.ha === 'right' ? -F : 0;
    const own = (W) => (e.ha === 'center' ? -W / 2 : e.ha === 'right' ? -W : 0);
    dx = widths.map((W, k) => {
      if (!lines[k]) return 0;
      const a = (pq && pq[k]) || (e.ha === 'center' || e.ha === 'right' ? e.ha : 'left'), b = (ends && ends[k]) || [0, 0];
      return (pq && pq[k] ? f0 + (a === 'center' ? (F - W) / 2 : a === 'right' ? F - W : 0) - own(W) : 0) + (a === 'center' ? (b[1] - b[0]) / 2 : a === 'right' ? b[1] : -b[0]);
    });
    const l = widths.map((W, k) => own(W) + dx[k]);
    x = Math.min(...l); bw = Math.max(Math.max(...l.map((v, k) => v + widths[k])) - x, e.h * 0.4);
  }
  lay = { lines, widths, box: { x, y: top - h, w: bw, h }, baselines: drops.map((d) => top - first - d), ...(runs ? { runs } : {}), ...(rtl ? { rtl } : {}), ...(dx ? { dx } : {}) };
  if (e0 && typeof e0 === 'object') layouts.set(e0, lay);
  return lay;
}

/** The same for a line of a text without format codes in a stroke font. */
function plainEnds(line, pf, e, multi) {
  const b = pf.ends(line), k = e.h * (e.wf || 1);
  return [multi ? b[0] * k : 0, b[1] * k];
}
/** The room before a line's first ink and after its last, in drawing units: [before, after] (font.js bearingsOf; a blank end has none). */
function lineEnds(rs, e) {
  const of = (r, last) => {
    if (!r || r.tab || r.stack || !r.text) return 0;
    const cs = [...r.text], ch = cs[last ? cs.length - 1 : 0];
    if (!/\S/.test(ch)) return 0;
    if (r.shx) return r.shx.ends(ch)[last ? 1 : 0] * e.h * (e.wf || 1) * r.hf * (r.st?.w || 1);   // a stroke font's own room
    const b = bearingsOf(r.st?.font || e.font, ch, !!r.st?.b);
    return (last ? b.r : b.l) / 1000 * e.h * (e.wf || 1) * r.hf * (r.st?.w || 1) * fontEm(r.st?.font || e.font) + (last ? r.sp || 0 : 0);   // tracking: nothing after the last letter
  };
  return [of(rs[0], false), of(rs[rs.length - 1], true)];
}

/**
 * A line's cell in a multi-line text, in text heights: `a` from its top down to the baseline, `d` from the baseline down to its end.
 * A run whose tallest glyph is r capitals tall (font.js inkRise) at height factor f takes f·(1 + r)/2 above the baseline and f·(r − 1)/2
 * below; a line takes the most of its runs. A run of blanks taller than the line's letters counts 0.74 f above and 0.25 f below
 * (a trailing blank left at another height: its line and the next one move apart in AutoCAD by about that much).
 * A run in a stroke font (SHX) takes what its tallest glyph rises above the baseline — a bracket or an accented capital of simplex.shx is
 * 25/21 of a capital — and nothing below: measured in AutoCAD 2027, a first line with "(" starts 0.19 of a height lower, a second line
 * with one is 0.19 further from the first, and commas in a line move nothing.
 */
function lineCell(line, rs, e, f, multi) {
  if (!multi) return { a: f, d: 0 };
  const pf = rs ? null : faceOf(e, null);
  if (pf) return { a: pf.rise(line), d: 0 };
  if (!rs) { const r = inkRise(e.font, line); return { a: (1 + r) / 2, d: (r - 1) / 2 }; }
  let a = 0, d = 0, tall = 0;
  for (const r of rs) {
    if (r.tab || !/\S/.test(r.text)) continue;
    const k = r.hf || 1, rise = r.stack ? 1 : r.shx ? r.shx.rise(r.text) : inkRise(r.st?.font || e.font, r.text);
    if (r.shx) a = Math.max(a, k * rise); else { a = Math.max(a, k * (1 + rise) / 2); d = Math.max(d, k * (rise - 1) / 2); }
    tall = Math.max(tall, k);
  }
  if (!tall) return { a: f, d: 0 };   // a line of blanks: its own height
  for (const r of rs) {
    const k = r.hf || 1;
    if ((r.tab || !/\S/.test(r.text)) && k > tall) { a = Math.max(a, 0.74 * k); d = Math.max(d, 0.25 * k); }
  }
  return { a, d };
}

/** A paragraph's indents and tab stops are in drawing units, or in text heights once a \px code said so (mtext.js). → the factor. */
const paraUnit = (st, h) => (st?.px ? h : 1);
/** A tab moves the next run to the paragraph's next own stop (\pt3,6: st.pt), and past the last of them to the next stop at a multiple of
 *  4 × the text's own height, AutoCAD's default stops (a table typed with tabs: its columns line up; a tab was one blank before). */
const tabStop = (x, h, st = null) => {
  if (st?.pt) { const k = paraUnit(st, h); for (const t of st.pt) if (t * k > x + 1e-9) return t * k; }
  const step = 4 * h;
  return step > 0 ? (Math.floor(x / step + 1e-9) + 1) * step : x;
};
/** Where a line that starts at plain index i begins: its paragraph's left indent, plus the first-line indent on a paragraph's first line (\pi, \pl). */
function indentAt(s, own, rich, i, h) {
  const p0 = i > 0 ? s.lastIndexOf('\n', i - 1) + 1 : 0, st = rich.segs[own[p0]]?.st;
  if (!st || (!st.pi && !st.pl)) return 0;
  return Math.max(0, (st.pl || 0) + (i === p0 || /^\s*$/.test(s.slice(p0, i)) ? st.pi || 0 : 0)) * paraUnit(st, h);
}
/** Each line's paragraph alignment ('left' | 'center' | 'right' | null = by the attachment point), or null when no paragraph of the text sets one (\pxq…). */
function paraAligns(lines, e, rich) {
  if (!rich.segs.some((g) => g.st?.pq)) return null;
  const own = [];
  rich.segs.forEach((g, gi) => { for (let k = 0; k < g.text.length; k++) own.push(gi); });
  const s = String(e.s);
  let pos = 0;
  return lines.map((line) => {
    const i0 = line ? Math.max(pos, s.indexOf(line, pos)) : pos;
    if (line) pos = i0 + line.length;
    const p0 = i0 > 0 ? s.lastIndexOf('\n', i0 - 1) + 1 : 0;
    return rich.segs[own[p0]]?.st?.pq || null;
  });
}
/** Where line i of a laid-out text starts, in the text's own frame: by its alignment, moved by its paragraph's own (lay.dx). */
export const lineLeft = (lay, i, e, W = lay.widths[i] ?? 0) => (e.ha === 'center' ? -W / 2 : e.ha === 'right' ? -W : 0) + (lay.dx ? lay.dx[i] || 0 : 0);
/** A stacked fraction is set at this fraction of the text height, as the other programs set it by default. */
export const STACK_SCALE = 0.7;
/**
 * The lines of a text with inline format codes as runs: [[{ text, st, x, w, hf, stack? }]] — x the run's start from the line's
 * left edge, w its advance (both in drawing units), hf the height factor (\H), stack { num, den } for a fraction. Each line is
 * a piece of the plain text in order (wrapping only drops the blanks it breaks at), so a character's style is its place.
 */
function richRuns(lines, e, rich) {
  const own = [];   // plain character → the segment it belongs to
  rich.segs.forEach((g, gi) => { for (let k = 0; k < g.text.length; k++) own.push(gi); });
  const s = String(e.s), em = e.h * FONT_EM * (e.wf || 1);
  let pos = 0;
  return lines.map((line) => {
    const i0 = line ? Math.max(pos, s.indexOf(line, pos)) : pos;
    if (line) pos = i0 + line.length;
    const rs = [];
    let x = indentAt(s, own, rich, i0, e.h);   // a paragraph's indent (\pi first line, \pl the others)
    for (let k = 0; k < line.length;) {
      const gi = own[i0 + k], g = rich.segs[gi];
      let n = 1;
      while (k + n < line.length && own[i0 + k + n] === gi) n++;
      const text = line.slice(k, k + n);
      const hf = heightFactor(g?.st, e.h), wfac = g?.st?.w || 1;
      const face = g?.tab ? null : faceOf(e, g?.st), hs = e.h * (e.wf || 1) * hf;   // a stroke font: widths in text heights
      let r;
      if (g?.tab) r = { text, st: g.st, x, w: tabStop(x, e.h, g.st) - x, hf, tab: true };   // to the next tab stop
      else if (g?.stack && n === g.text.length) {
        const sw = face ? STACK_SCALE * hs * Math.max(face.adv(g.stack.num), face.adv(g.stack.den)) : STACK_SCALE * hf * Math.max(advance(g.stack.num), advance(g.stack.den)) / 1000 * em;
        r = { text, st: g.st, x, w: sw, hf, stack: { num: g.stack.num, den: g.stack.den, sep: g.stack.sep } };
        if (face) r.shx = face;
      } else if (face) r = { text, st: g?.st, x, w: face.adv(text) * shxTrack(g?.st) * hs * wfac, hf, shx: face };
      else {
        const unit = em * hf * wfac * fontEm(g?.st?.font || e.font) / FONT_EM / 1000, sp = trackOf(g?.st, e.font);
        r = { text, st: g?.st, x, w: (advanceIn(g?.st?.font || e.font, text, !!g?.st?.b) + sp * [...text].length) * unit, hf };
        if (sp) r.sp = sp * unit;   // \T tracking: this much more after every letter (mtext-draw.js, plot.js)
      }
      rs.push(r); x += r.w; k += n;
    }
    return rs;
  });
}

/**
 * MTEXT tracking (\T1.3): how much further on every letter of the run is set, in 1/1000 em; 0 without the code. AutoCAD keeps the letters
 * as they are and adds (T − 1) average letter widths of the face after each (measured in AutoCAD 2027 on Arial Bold at \T1.3 and \T1.4:
 * 0.144 and 0.19 em a letter, the face's average width being 0.48 em), so the line grows; under 1 the letters close up.
 */
const trackOf = (st, font) => (st?.tr > 0 && st.tr !== 1 ? (st.tr - 1) * avgCharOf(st.font || font, !!st.b) : 0);
/** Tracking in a stroke font, which has no average width of its own: every letter's advance times T (the letters as they are). Not measured in AutoCAD. */
export const shxTrack = (st) => (st?.tr > 0 ? st.tr : 1);

/** A measurer (str, off) → width for a formatted text: `str` sits at `off` in the plain text, each character in its own run's height, width and font. */
function richMeasure(e, rich) {
  const own = [];
  rich.segs.forEach((g, gi) => { for (let k = 0; k < g.text.length; k++) own.push(gi); });
  const em = e.h * FONT_EM * (e.wf || 1), s = String(e.s), fit = wrapFit(e, true);
  return (str, off) => {
    let w = indentAt(s, own, rich, off, e.h);
    for (let k = 0; k < str.length;) {
      const gi = own[off + k], g = rich.segs[gi];
      let n = 1;
      while (k + n < str.length && own[off + k + n] === gi) n++;
      const face = g?.tab ? null : faceOf(e, g?.st);
      if (g?.tab) w = tabStop(w, e.h, g.st);
      else if (face) w += face.adv(str.slice(k, k + n)) * shxTrack(g?.st) * e.h * (e.wf || 1) * heightFactor(g?.st, e.h) * (g?.st?.w || 1) / fit;   // (its own widths: not fitted to Arial's)
      else { const part = str.slice(k, k + n); w += (advanceIn(g?.st?.font || e.font, part, !!g?.st?.b) + trackOf(g?.st, e.font) * [...part].length) / 1000 * em * heightFactor(g?.st, e.h) * (g?.st?.w || 1) * fontEm(g?.st?.font || e.font) / FONT_EM; }
      k += n;
    }
    return w;
  };
}

/** Break one line into lines no wider than the text's wrap width (a word longer than that keeps its own line). */
/**
 * A line wraps where AutoCAD wraps it: when its letters (their widths added, no pair moved together, the blanks at its end left out)
 * are longer than the text's width by more than an eighth of the text's height. Measured on AutoCAD 2027: a line 0.10 of a height over
 * stays whole, lines 0.14 and 0.15 over lose their last word; a text AutoCAD sized to its words has the width of its longest line.
 * The built-in face is counted in Arial's size: AutoCAD sets Arial's capitals (0.7163 of its size) to the text height, ours are
 * Helvetica's 0.718, so our line is 0.24 % short. (There was 3 % of room, then half a per cent: a sheet's notes kept words AutoCAD
 * takes to the next line, 25 lines for its 27.)
 */
const WRAP_ROOM_H = 0.12, ARIAL_FIT = 0.718 / 0.7163;
const wrapFit = (e, rich) => (fontName(e.font) || (!rich && faceOf(e, null)) ? 1 : ARIAL_FIT);   // a stroke font is counted in its own widths
function wrapLine(line, e, wOf = null, off = 0) {
  const ww = e.ww + e.h * WRAP_ROOM_H, k = wrapFit(e, !!wOf);
  wOf ||= (str) => textWidth(str, e);
  if (wOf(line.trimEnd(), off) * k <= ww) return [line];
  const out = [];
  let cur = '', curOff = off, pos = off;   // where `cur` and the next word start in the whole text (a formatted text measures by place)
  for (const word of line.split(/(?<= )/)) {
    if (cur && wOf((cur + word).trimEnd(), curOff) * k > ww) { out.push(cur.trimEnd()); cur = word.trimStart(); curOff = pos + word.length - cur.length; } else cur += word;
    pos += word.length;
  }
  if (cur || !out.length) out.push(cur.trimEnd());
  return out;
}

/** Corners of a text's box in world coordinates. */
export function textCorners(e) {
  const { box } = textLayout(e);
  const m = mMul(mTranslate(e.x, e.y), mRotate(e.rot || 0));
  return [[box.x, box.y], [box.x + box.w, box.y], [box.x + box.w, box.y + box.h], [box.x, box.y + box.h]].map(([x, y]) => mApply(m, { x, y }));
}

export function insertMatrix(e, blk) {
  const b = blk.base || { x: 0, y: 0 };
  return mMul(mTranslate(e.x, e.y), mMul(mRotate(e.rot || 0), mMul(mScale(e.sx ?? 1, e.sy ?? 1), mTranslate(-b.x, -b.y))));
}
export function mInverse(m) {
  const d = mDet(m);
  if (!d) return null;
  const [a, b, c, e, f, g] = m;
  return [e / d, -b / d, -c / d, a / d, (c * g - e * f) / d, (b * f - a * g) / d];
}

/**
 * Is a block's j-th attribute definition hidden by the visibility state the block shows? A dynamic block (dyn-blocks.js)
 * keeps each file object's shown flag in `dyn.shown`, and `dyn.ad` names the file object each attribute definition is.
 */
export function attdefHidden(blk, j) {
  const d = blk && blk.dyn;
  if (!d || !Array.isArray(d.ad) || !Array.isArray(d.shown)) return false;
  const i = d.ad[j];
  return Number.isInteger(i) && d.shown[i] === false;
}

/** An attribute tag as CAD programs keep it: upper case, no spaces. */
export const normTag = (t) => String(t ?? '').trim().toUpperCase().replace(/\s+/g, '_').slice(0, 255);

/**
 * Attributes of a block reference, as text entities in the BLOCK's coordinates (put them through
 * insertMatrix like the block's own entities). Each carries `tag`.
 *   block.attdefs [{ tag, prompt, def, x, y, h, rot, ha, va, wf, invisible, constant, preset, layer, color }]
 *   insert.attrs  { TAG: value }
 *   insert.attloc { TAG: { x, y, h, rot, ha, va, wf, invisible, layer, color } }  (an attribute placed
 *                 off its definition, e.g. moved in another program; also tags the block does not define)
 * A constant definition draws its default; a variable one draws the reference's value, if it has one.
 * Invisible attributes and empty values are left out unless `all`. So are the attributes a dynamic block's visibility state
 * hides (attdefHidden; 0.6.1 FIX-061-DYN-ATTRS): their values stay on the reference, and with `all` they come out marked
 * `hidden` (writers flag them invisible) — switching back to a state that shows them shows their values again.
 */
export function attrTexts(e, blk, all = false) {
  const out = [];
  if (!e.attrs && !blk?.attdefs?.length) return out;
  const vals = e.attrs || {};
  const has = (t) => Object.prototype.hasOwnProperty.call(vals, t);
  const make = (tag, value, d, hidden = false, def = d) => {
    let s = String(value ?? ''), para = null;
    if (def?.ml) {   // MW.1462: a multiline attribute, set like paragraph text (its wrap width and line spacing are the definition's)
      const coded = hasFormatting(s);
      para = { ml: true, ...(coded ? { mt: s } : {}), ...(def.ww > 0 ? { ww: def.ww } : {}), ...(def.ls ? { ls: def.ls } : {}) };
      if (coded) s = plainOf(s);
    }
    if (!d || (!all && (d.invisible || hidden || !s.trim()))) return;
    out.push({ type: 'text', layer: d.layer ?? '0', color: d.color ?? null, ...(d.bookColor ? { bookColor: d.bookColor } : {}), x: +d.x || 0, y: +d.y || 0, h: d.h > 0 ? d.h : 2.5, rot: d.rot || 0, ha: d.ha || 'left', va: d.va || 'baseline', wf: d.wf || 1, s, tag, ...para, ...(d.invisible ? { invisible: true } : {}), ...(hidden ? { hidden: true } : {}) });
  };
  const seen = new Set();
  (blk?.attdefs || []).forEach((d, j) => {
    seen.add(d.tag);
    const hidden = attdefHidden(blk, j);
    if (d.constant) make(d.tag, d.def, d, hidden);
    else if (has(d.tag)) make(d.tag, vals[d.tag], e.attloc?.[d.tag] || d, hidden, d);
  });
  for (const tag of Object.keys(vals)) if (!seen.has(tag) && e.attloc?.[tag]) make(tag, vals[tag], e.attloc[tag]);
  return out;
}

/** A primitive through a transform (arcs become polylines when the transform is not similar). */
export function txPrim(p, m) {
  if (p.k === 'L') { const a = mApply(m, { x: p.x1, y: p.y1 }), b = mApply(m, { x: p.x2, y: p.y2 }); return [{ k: 'L', x1: a.x, y1: a.y, x2: b.x, y2: b.y, ...(p.dext ? { dext: true } : {}) }]; }
  if (p.k === 'B') { const a = mApply(m, { x: p.x1, y: p.y1 }), c1 = mApply(m, { x: p.c1x, y: p.c1y }), c2 = mApply(m, { x: p.c2x, y: p.c2y }), b = mApply(m, { x: p.x2, y: p.y2 }); return [{ k: 'B', x1: a.x, y1: a.y, c1x: c1.x, c1y: c1.y, c2x: c2.x, c2y: c2.y, x2: b.x, y2: b.y }]; }   // FX.1270 (curves.js): a Bezier piece, only when an SVG export asks for curves
  const sim = mSimilar(m);
  if (sim) {
    const c = mApply(m, { x: p.cx, y: p.cy });
    if (p.full) return [{ k: 'A', cx: c.x, cy: c.y, r: p.r * sim.s, a0: 0, a1: TAU, full: true }];
    // A mirror reverses the direction of travel: the image of the old end is the new CCW start.
    const s = mApply(m, primPoint(p, sim.flip ? 1 : 0));
    const a0 = normAngle(Math.atan2(s.y - c.y, s.x - c.x));
    return [{ k: 'A', cx: c.x, cy: c.y, r: p.r * sim.s, a0, a1: a0 + (p.a1 - p.a0) }];
  }
  const out = [], n = Math.max(8, Math.ceil(48 * (p.a1 - p.a0) / TAU));
  let prev = mApply(m, primPoint(p, 0));
  for (let i = 1; i <= n; i++) { const q = mApply(m, primPoint(p, i / n)); out.push({ k: 'L', x1: prev.x, y1: prev.y, x2: q.x, y2: q.y }); prev = q; }
  return out;
}

// ---------------------------------------------------------------------------
// Primitive helpers

export function primPoint(p, t) {
  if (p.k === 'L') return { x: p.x1 + (p.x2 - p.x1) * t, y: p.y1 + (p.y2 - p.y1) * t };
  const a = p.a0 + (p.a1 - p.a0) * t;
  return { x: p.cx + p.r * Math.cos(a), y: p.cy + p.r * Math.sin(a) };
}

/** Parameter of the point on p closest to q (clamped to [0, 1]). */
export function primParam(p, q, clamp = true) {
  if (p.k === 'L') {
    const dx = p.x2 - p.x1, dy = p.y2 - p.y1, L = dx * dx + dy * dy;
    let t = L < EPS * EPS ? 0 : ((q.x - p.x1) * dx + (q.y - p.y1) * dy) / L;
    return clamp ? Math.max(0, Math.min(1, t)) : t;
  }
  const a = Math.atan2(q.y - p.cy, q.x - p.cx), sweep = p.a1 - p.a0;
  let d = normAngle(a - p.a0);
  if (d > sweep + EPS) {   // outside the sweep: nearest end (or extrapolate)
    if (!clamp) return d / sweep;
    const after = d - sweep, before = TAU - d;
    return after < before ? 1 : 0;
  }
  return d / sweep;
}

export function distToPrim(p, q) { return dist(q, primPoint(p, primParam(p, q))); }

export function primLength(p) { return p.k === 'L' ? Math.hypot(p.x2 - p.x1, p.y2 - p.y1) : p.r * (p.a1 - p.a0); }

/** Intersections of two primitives (on both). `ext1`/`ext2`: treat as unbounded (line / full circle). */
export function intersect(p, q, ext1 = false, ext2 = false) {
  let pts;
  if (p.k === 'L' && q.k === 'L') pts = llInter(p, q);
  else if (p.k === 'L') pts = lcInter(p, q);
  else if (q.k === 'L') pts = lcInter(q, p);
  else pts = ccInter(p, q);
  const tol = 1e-7;
  return pts.filter((x) => (ext1 || onPrim(p, x, tol)) && (ext2 || onPrim(q, x, tol)));
}

function onPrim(p, x, tol) {
  if (p.k === 'L') {
    const t = primParam(p, x, false), L = primLength(p);
    return t >= -tol / Math.max(L, EPS) - 1e-9 && t <= 1 + tol / Math.max(L, EPS) + 1e-9;
  }
  return onSweep(Math.atan2(x.y - p.cy, x.x - p.cx), p.a0, p.a1, 1e-7);
}

function llInter(a, b) {
  const d1x = a.x2 - a.x1, d1y = a.y2 - a.y1, d2x = b.x2 - b.x1, d2y = b.y2 - b.y1;
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < 1e-12 * Math.hypot(d1x, d1y) * Math.hypot(d2x, d2y)) return [];
  const t = ((b.x1 - a.x1) * d2y - (b.y1 - a.y1) * d2x) / den;
  return [{ x: a.x1 + d1x * t, y: a.y1 + d1y * t }];
}

/** A line that misses a circle by this much (times its radius, when that is more than 1) still touches it: files keep 6 decimals. */
const TOUCH = 2e-6;
/** Line and circle, from the point of the line nearest the centre: squaring the distances along a construction line's stand-in (2·FAR long)
 *  leaves nothing of a circle of ordinary size, which then cut it once, in the middle, and also when it was far off. */
function lcInter(l, c) {
  const L = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
  if (L < EPS) return [];
  const ux = (l.x2 - l.x1) / L, uy = (l.y2 - l.y1) / L, fx = l.x1 - c.cx, fy = l.y1 - c.cy, along = -(fx * ux + fy * uy);
  const gx = fx + ux * along, gy = fy + uy * along, h = Math.hypot(gx, gy), q = (c.r - h) * (c.r + h);   // (gx, gy): that point, seen from the centre
  const off = 1e-15 * Math.abs(along);   // how far rounding moves it (a construction line starts 1e9 away: 1e-6)
  if (h >= c.r - off) return h - c.r <= off || (-q <= 1e-9 * along * along && h - c.r <= TOUCH * Math.max(1, c.r)) ? [{ x: c.cx + gx, y: c.cy + gy }] : [];   // it only touches
  const s = Math.sqrt(q);
  return [{ x: c.cx + gx - ux * s, y: c.cy + gy - uy * s }, { x: c.cx + gx + ux * s, y: c.cy + gy + uy * s }];
}

function ccInter(a, b) {
  const d = Math.hypot(b.cx - a.cx, b.cy - a.cy);
  if (d < EPS || d > a.r + b.r + 1e-9 || d < Math.abs(a.r - b.r) - 1e-9) return [];
  const x = (d * d + a.r * a.r - b.r * b.r) / (2 * d);
  const h = Math.sqrt(Math.max(0, a.r * a.r - x * x));
  const ux = (b.cx - a.cx) / d, uy = (b.cy - a.cy) / d;
  const px = a.cx + ux * x, py = a.cy + uy * x;
  if (h < 1e-12) return [{ x: px, y: py }];
  return [{ x: px - uy * h, y: py + ux * h }, { x: px + uy * h, y: py - ux * h }];
}

// ---------------------------------------------------------------------------
// Bounds and picking

export function emptyBounds() { return { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }; }
export function growPt(b, x, y) { if (x < b.minX) b.minX = x; if (y < b.minY) b.minY = y; if (x > b.maxX) b.maxX = x; if (y > b.maxY) b.maxY = y; }
export function validBounds(b) { return b.minX <= b.maxX && b.minY <= b.maxY; }

export function primBounds(p, b = emptyBounds()) {
  if (p.k === 'L') { growPt(b, p.x1, p.y1); growPt(b, p.x2, p.y2); return b; }
  const s = primPoint(p, 0), e = primPoint(p, 1);
  growPt(b, s.x, s.y); growPt(b, e.x, e.y);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2;
    if (onSweep(a, p.a0, p.a1)) growPt(b, p.cx + p.r * Math.cos(a), p.cy + p.r * Math.sin(a));
  }
  return b;
}

export function entityBounds(e, blocks) {
  const b = emptyBounds();
  if (UNBOUNDED.has(e.type)) return b;   // construction lines have no extents (DR.6)
  if (e.type === 'point') { growPt(b, e.x, e.y); return b; }
  if (e.type === 'insert') {
    // 0.11 PERF.9 (perf-finish-11): the same primitives prims() lists for a reference, each grown into the box as it is made, so a block
    // of 100,000 objects is never one array of 100,000 primitives (Plans.dwg: 140 ms and a 300 ms garbage collection in one task)
    const blk = blocks?.get(e.block);
    if (blk) {
      const m = insertMatrix(e, blk);
      for (const c of (blk.bp ? bpParts(blk, e.bp) : blk.entities)) for (const p of prims(c, blocks, 1)) for (const q of txPrim(p, m)) primBounds(q, b);
      if (blk.solids?.length) for (const p of wireBoxPrims(blk.solids)) for (const q of txPrim(p, m)) primBounds(q, b);
      for (const t of attrTexts(e, blk)) for (const p of prims(t)) for (const q of txPrim(p, m)) primBounds(q, b);
    }
    if (!validBounds(b)) growPt(b, e.x, e.y);
    return b;
  }
  for (const p of prims(e, blocks)) primBounds(p, b);
  return b;
}

/** 0.11 PERF.9: entityBounds as a generator that pauses inside a big block reference (view.js cacheSteps); the same box. */
export function* entityBoundsSteps(e, blocks) {
  if (e.type !== 'insert') return entityBounds(e, blocks);
  const b = emptyBounds(), blk = blocks?.get(e.block);
  if (blk) {
    const m = insertMatrix(e, blk);
    // the block's own boxes (blockBox, kept per block object and shared by every reference of it) moved by the reference: no prims.
    // Square to the axes (no turn, or a quarter turn) the moved box is exact; turned any other way, each part's box is moved, a little
    // larger than the part. A stage block of 4.3 million points took 0.75 s here at every open.
    const bb = !blk.bp && similarityScale(m) ? blockBox(blk, blocks, 0) : null;
    if (bb) {
      const square = Math.abs(m[1]) < 1e-12 * Math.abs(m[0]) || Math.abs(m[0]) < 1e-12 * Math.abs(m[1]);
      const corners = (x) => { if (validBounds(x)) for (const [px, py] of [[x.minX, x.minY], [x.maxX, x.minY], [x.maxX, x.maxY], [x.minX, x.maxY]]) { const q = mApply(m, { x: px, y: py }); growPt(b, q.x, q.y); } };
      if (square) corners(bb.ext);
      else {
        for (const x of bb.extBoxes) corners(x);
        if (blk.solids?.length) for (const p of wireBoxPrims(blk.solids)) for (const q of txPrim(p, m)) primBounds(q, b);
      }
      for (const t of attrTexts(e, blk)) for (const p of prims(t)) for (const q of txPrim(p, m)) primBounds(q, b);
      if (!validBounds(b)) growPt(b, e.x, e.y);
      return b;
    }
    let n = 0;
    for (const c of (blk.bp ? bpParts(blk, e.bp) : blk.entities)) { for (const p of prims(c, blocks, 1)) for (const q of txPrim(p, m)) primBounds(q, b); if (++n % 256 === 0) yield; }
    if (blk.solids?.length) for (const p of wireBoxPrims(blk.solids)) for (const q of txPrim(p, m)) primBounds(q, b);
    for (const t of attrTexts(e, blk)) for (const p of prims(t)) for (const q of txPrim(p, m)) primBounds(q, b);
  }
  if (!validBounds(b)) growPt(b, e.x, e.y);
  return b;
}

/** Distance from q to an entity (text and hatch count as hit anywhere inside). */
export function distToEntity(e, q, blocks) {
  if (e.ext) e = shadowOf(e);
  if (e.type === 'point') return dist(e, q);
  if (e.type === 'text' && pointInPoly(q, textCorners(e))) return 0;
  if (e.type === 'hatch' && e.loops.some((l) => pointInFlat(q, l))) return 0;
  if (e.type === 'insert' && e.attrs) {   // a click on an attribute's text picks its reference
    const blk = blocks?.get(e.block);
    if (blk) { const m = insertMatrix(e, blk); if (attrTexts(e, blk).some((t) => pointInPoly(q, textCorners(txEntity(t, m))))) return 0; }
  }
  if (e.type === 'insert') return distInsert(e, q, blocks, Infinity, 0);
  let best = Infinity;
  for (const p of prims(e, blocks)) best = Math.min(best, distToPrim(p, q));
  return best;
}

/**
 * Distance from q to a block reference, the same as the nearest of its prims() but without making them all: q goes into the
 * block's own coordinates and only the parts whose box is nearer than the best distance so far are measured, nearest box first.
 * Picking under the pointer ran prims() on every move: a stage of scaffolding tubes (4.3 million points in one reference) took
 * 1.8 s a move. A reference scaled unevenly, or a block with parametric parts, is measured the old way.
 * (Contributed by Jordanalexz, PR getcadcraft/cadcraft#14.)
 */
function distInsert(e, q, blocks, best, depth) {
  const blk = blocks?.get(e.block);
  if (!blk || depth > 16) return best;
  return distBlock(e, blk, insertMatrix(e, blk), q, blocks, best, depth);
}
/**
 * distBlock through a transform that flattens (a scale of 0 one way: AutoCAD draws such a reference as a line): no way back into
 * the block's coordinates, so each part's box goes out to the world instead (its corners through M) and only parts whose box there
 * is nearer than the best are measured, in the world.
 */
function distFlat(e, blk, box, M, q, blocks, best, depth) {
  const ents = blk.entities, order = [];
  for (let i = 0; i < ents.length; i++) {
    const b = box.boxes[i];
    if (!b || !validBounds(b)) { order.push([0, i]); continue; }
    const w = emptyBounds();
    for (const [x, y] of [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]]) growPt(w, M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]);
    const d = boxDist(w, q);
    if (d < best) order.push([d, i]);
  }
  order.sort((x, y) => x[0] - y[0]);
  for (const [d, i] of order) {
    if (d >= best) break;
    const c = ents[i], nb = c.type === 'insert' ? blocks.get(c.block) : null;
    if (nb && depth < 16) { best = Math.min(best, distBlock(c, nb, mMul(M, insertMatrix(c, nb)), q, blocks, best, depth + 1)); continue; }
    if (c.type === 'insert') continue;
    for (const p of prims(c, blocks, depth + 1)) for (const t of txPrim(p, M)) best = Math.min(best, distToPrim(t, q));
  }
  if (blk.solids?.length) for (const p of wireBoxPrims(blk.solids)) for (const t of txPrim(p, M)) best = Math.min(best, distToPrim(t, q));
  for (const t of attrTexts(e, blk)) for (const p of prims(t)) for (const r of txPrim(p, M)) best = Math.min(best, distToPrim(r, q));
  return best;
}
/** distBlock: a block with more parts than this measures them through a grid of their boxes (boxGrid), not one by one. */
const GRID_MIN = 512;
/**
 * A grid over a block's part boxes (blockBox), kept with them: about 4 parts a cell, each part in every cell its box touches
 * (a part spanning more than a quarter of the grid is 'loose', always measured). Picking in a block of 370,000 parts
 * measured every box on each pointer move (140 ms); the grid measures those near the pointer.
 */
function boxGrid(box) {
  if (box.grid !== undefined) return box.grid;
  const all = box.all, n = box.boxes.length;
  if (!all || !validBounds(all)) return (box.grid = null);
  const W = Math.max(all.maxX - all.minX, 1e-9), H = Math.max(all.maxY - all.minY, 1e-9), side = Math.sqrt((W * H) / Math.max(1, n / 4));
  const nx = Math.max(1, Math.min(2048, Math.ceil(W / side))), ny = Math.max(1, Math.min(2048, Math.ceil(H / side))), cw = W / nx, ch = H / ny;
  const cells = new Array(nx * ny), loose = [];
  for (let k = 0; k < n; k++) {
    const b = box.boxes[k];
    if (!b || !validBounds(b)) { loose.push(k); continue; }
    const i0 = Math.max(0, Math.floor((b.minX - all.minX) / cw)), i1 = Math.min(nx - 1, Math.floor((b.maxX - all.minX) / cw));
    const j0 = Math.max(0, Math.floor((b.minY - all.minY) / ch)), j1 = Math.min(ny - 1, Math.floor((b.maxY - all.minY) / ch));
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > Math.max(16, (nx * ny) / 16)) { loose.push(k); continue; }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) (cells[j * nx + i] ||= []).push(k);
  }
  return (box.grid = { nx, ny, cw, ch, x0: all.minX, y0: all.minY, cells, loose, seen: new Uint32Array(n), stamp: 0 });
}
/** The smallest stretch of m's linear part (its smaller singular value): no distance shrinks by more through m. */
function minStretch(m) {
  const [a, b, c, d] = m, E = (a * a + b * b + c * c + d * d) / 2, det = Math.abs(a * d - b * c);
  return Math.sqrt(Math.max(0, E - Math.sqrt(Math.max(0, E * E - det * det))));
}
/**
 * distInsert for reference e of blk through M (blk's coordinates → world, nested references included): q goes into the block's
 * coordinates, a part's box nearer than the best so far (through M's smallest stretch) is measured, nearest first. Through a
 * similarity a part is measured in the block's coordinates; a reference scaled unevenly (sx ≠ sy, anywhere in the nesting)
 * measures only those parts' prims in the world, instead of all of them (the stage's unevenly scaled trusses: 1 s a move).
 */
function distBlock(e, blk, M, q, blocks, best, depth) {
  const sc = similarityScale(M), smin = sc || minStretch(M), inv = smin > 1e-12 && !blk.bp ? mInverse(M) : null;
  const box = !blk.bp ? blockBox(blk, blocks, 0) : null;
  if (box && !inv) return distFlat(e, blk, box, M, q, blocks, best, depth);
  if (!box) {   // parametric parts: its prims, through what is above it
    const up = depth ? mMul(M, mInverse(insertMatrix(e, blk)) || [1, 0, 0, 1, 0, 0]) : null;
    for (const p of prims(e, blocks, depth)) { if (!up) { best = Math.min(best, distToPrim(p, q)); continue; } for (const t of txPrim(p, up)) best = Math.min(best, distToPrim(t, q)); }
    return best;
  }
  const qb = mApply(inv, q), ents = blk.entities;
  const measure = (i) => {
    const c = ents[i], nb = c.type === 'insert' ? blocks.get(c.block) : null;
    if (nb && depth < 16) { best = Math.min(best, distBlock(c, nb, mMul(M, insertMatrix(c, nb)), q, blocks, best, depth + 1)); return; }
    if (c.type === 'insert') return;
    if (sc) { for (const p of prims(c, blocks, depth + 1)) best = Math.min(best, distToPrim(p, qb) * sc); }
    else for (const p of prims(c, blocks, depth + 1)) for (const t of txPrim(p, M)) best = Math.min(best, distToPrim(t, q));
  };
  const grid = ents.length > GRID_MIN ? boxGrid(box) : null;
  if (grid) {   // a block of many parts: the parts in the grid cells round qb, ring by ring, until a ring is farther than the best so far
    const { nx, ny, cw, ch, x0, y0, cells, loose } = grid, seen = grid.seen, stamp = ++grid.stamp;
    const visit = (i) => { if (seen[i] === stamp) return; seen[i] = stamp; const d = boxDist(box.boxes[i], qb) * smin; if (d < best) measure(i); };
    for (const i of loose) visit(i);
    const ci = Math.max(0, Math.min(nx - 1, Math.floor((qb.x - x0) / cw))), cj = Math.max(0, Math.min(ny - 1, Math.floor((qb.y - y0) / ch)));   // outside: from the nearest cell (no part is nearer qb than its projection on the grid is)
    const outside = Math.hypot(Math.max(x0 - qb.x, 0, qb.x - (x0 + nx * cw)), Math.max(y0 - qb.y, 0, qb.y - (y0 + ny * ch)));
    const maxR = Math.max(ci, nx - 1 - ci, cj, ny - 1 - cj, 0);
    for (let r = 0; r <= maxR; r++) {
      if (Math.max(outside, (r - 1) * Math.min(cw, ch)) * smin >= best) break;
      for (let j = cj - r; j <= cj + r; j++) {
        if (j < 0 || j >= ny) continue;
        const edge = j === cj - r || j === cj + r;
        for (let i = ci - r; i <= ci + r; i += edge || r === 0 ? 1 : 2 * r) { if (i < 0 || i >= nx) continue; const cell = cells[j * nx + i]; if (cell) for (const k of cell) visit(k); }
      }
    }
  } else {
    const order = [];
    for (let i = 0; i < ents.length; i++) { const d = boxDist(box.boxes[i], qb) * smin; if (d < best) order.push([d, i]); }
    order.sort((x, y) => x[0] - y[0]);
    for (const [d, i] of order) { if (d >= best) break; measure(i); }
  }
  if (blk.solids?.length) for (const p of wireBoxPrims(blk.solids)) for (const t of txPrim(p, M)) best = Math.min(best, distToPrim(t, q));
  for (const t of attrTexts(e, blk)) for (const p of prims(t)) for (const r of txPrim(p, M)) best = Math.min(best, distToPrim(r, q));
  return best;
}
/**
 * The prims of e that can come within r of q: for a block reference, only the parts whose box does (the same prims prims()
 * makes for them, in the same order); everything else as prims() has it. Object snaps run on every pointer move and only keep
 * points within the aperture, so the parts farther away never count (the scaffolding stage above: 4.3 million points a move).
 */
export function primsNear(e, blocks, q, r, depth = 0) {
  if (e.type !== 'insert') return prims(e, blocks, depth);
  const blk = blocks?.get(e.block);
  if (!blk || depth > 16) return [];
  const m = insertMatrix(e, blk), sc = similarityScale(m), inv = sc && !blk.bp ? mInverse(m) : null;
  const box = inv ? blockBox(blk, blocks, 0) : null;
  if (!box) return prims(e, blocks, depth);
  const qb = mApply(inv, q), rb = r * Math.SQRT2 / sc, out = [];   // r√2: a snap keeps points in the square of side 2r
  blk.entities.forEach((c, i) => { if (boxDist(box.boxes[i], qb) <= rb) for (const p of primsNear(c, blocks, qb, r / sc, depth + 1)) out.push(...txPrim(p, m)); });
  if (blk.solids?.length) for (const p of wireBoxPrims(blk.solids)) out.push(...txPrim(p, m));
  for (const t of attrTexts(e, blk)) for (const p of prims(t)) for (const r2 of txPrim(p, m)) out.push({ ...r2, box: true });
  return out;
}
/** The scale of a matrix that only turns, mirrors, moves and scales evenly; null for any other. */
function similarityScale(m) {
  const sx = Math.hypot(m[0], m[1]), sy = Math.hypot(m[2], m[3]);
  if (!(sx > 0) || Math.abs(sx - sy) > 1e-9 * sx || Math.abs(m[0] * m[2] + m[1] * m[3]) > 1e-9 * sx * sx) return null;
  return sx;
}
/** The box of each of a block's objects in its own coordinates (blockBox, kept per block), or null (parametric parts, nested too deep). */
export function blockChildBoxes(blk, blocks) { const b = blk && !blk.bp ? blockBox(blk, blocks, 0) : null; return b ? b.boxes : null; }
/** The box of all a block's objects in its own coordinates (blockBox, kept per block), or null (parametric parts, nested too deep). */
export function blockExtents(blk, blocks) { const b = blk ? blockBox(blk, blocks, 0) : null; return b ? b.ext : null; }
const boxDist = (b, p) => (b && validBounds(b) ? Math.hypot(Math.max(b.minX - p.x, 0, p.x - b.maxX), Math.max(b.minY - p.y, 0, p.y - b.maxY)) : Infinity);
/**
 * Per block object: the box of each of its objects (in the block's coordinates) and of all of them, kept while the block and the blocks it
 * uses are the same objects. `boxes` / `all` reach the centres of arcs and circles too (a centre snap is there, off the curve); `extBoxes` /
 * `ext` are the objects' own extents. A polyline's nearly straight arc has its centre kilometres away, so extents never use `all`.
 */
const blockBoxes = new WeakMap();
function blockBox(blk, blocks, depth) {
  if (depth > 16 || blk.bp) return null;
  const hit = blockBoxes.get(blk), gen = blocks?.gen;
  if (hit && hit.ents === blk.entities && hit.n === blk.entities.length && hit.blocks === blocks) {
    if (gen !== undefined && hit.gen === gen) return hit;   // checked since the drawing last changed (doc.js blocks.gen): not again on every pointer move
    if (hit.deps.every(([n, o]) => blocks.get(n) === o && blockBox(o, blocks, depth + 1))) { hit.gen = gen; return hit; }
  }
  const deps = [], boxes = [], all = emptyBounds(), extBoxes = [], ext = emptyBounds();
  let open = false;   // holds a construction line (also in a block inside it): its box does not say how far it reaches
  for (const c of blk.entities) {
    let b, eb;
    if (UNBOUNDED.has(c.type)) open = true;
    if (c.type === 'insert') {
      const nb = blocks.get(c.block);
      if (nb) deps.push([c.block, nb]);
      const inner = nb && !nb.bp ? blockBox(nb, blocks, depth + 1) : null;
      if (nb && (!inner || inner.open)) open = true;
      if (inner) {
        const mm = insertMatrix(c, nb);
        const moved = (ib) => {
          const r = emptyBounds();
          if (validBounds(ib)) for (const [x, y] of [[ib.minX, ib.minY], [ib.maxX, ib.minY], [ib.maxX, ib.maxY], [ib.minX, ib.maxY]]) { const p = mApply(mm, { x, y }); growPt(r, p.x, p.y); }
          for (const t of attrTexts(c, nb)) for (const p of prims(t)) for (const q of txPrim(p, mm)) primBounds(q, r);
          return r;
        };
        b = moved(inner.all);
        eb = moved(inner.ext);
      } else b = eb = entityBounds(c, blocks);
    } else {   // its box, grown to the centres of its arcs and circles (a centre snap is there, off the curve)
      b = eb = entityBounds(c, blocks);
      for (const p of prims(c, blocks, depth + 1)) if (p.k === 'A') { if (b === eb) b = { ...eb }; growPt(b, p.cx, p.cy); }
    }
    boxes.push(b); extBoxes.push(eb);
    if (validBounds(b)) { growPt(all, b.minX, b.minY); growPt(all, b.maxX, b.maxY); }
    if (validBounds(eb)) { growPt(ext, eb.minX, eb.minY); growPt(ext, eb.maxX, eb.maxY); }
  }
  if (blk.solids?.length) for (const p of wireBoxPrims(blk.solids)) { primBounds(p, all); primBounds(p, ext); }
  const out = { ents: blk.entities, n: blk.entities.length, blocks, deps, boxes, all, extBoxes, ext, open, gen: blocks?.gen };
  blockBoxes.set(blk, out);
  return out;
}

export function pointInPoly(q, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    if ((pts[i].y > q.y) !== (pts[j].y > q.y) && q.x < (pts[j].x - pts[i].x) * (q.y - pts[i].y) / (pts[j].y - pts[i].y) + pts[i].x) inside = !inside;
  }
  return inside;
}
function pointInFlat(q, f) {
  const pts = [];
  for (let i = 0; i + 1 < f.length; i += 2) pts.push({ x: f[i], y: f[i + 1] });
  return pointInPoly(q, pts);
}

/** Window (fully inside) or crossing (inside or touching) selection test. */
export function inWindow(e, w, crossing, blocks) {
  if (UNBOUNDED.has(e.type)) return crossing && !!clipInfinite({ x: e.x, y: e.y }, { x: e.dx, y: e.dy }, w, e.type === 'ray');   // never inside a window (DR.6)
  const b = entityBounds(e, blocks);
  if (!validBounds(b)) return false;
  const inside = b.minX >= w.minX && b.maxX <= w.maxX && b.minY >= w.minY && b.maxY <= w.maxY;
  if (inside || !crossing) return inside;
  if (b.maxX < w.minX || b.minX > w.maxX || b.maxY < w.minY || b.minY > w.maxY) return false;
  const edges = [
    { k: 'L', x1: w.minX, y1: w.minY, x2: w.maxX, y2: w.minY }, { k: 'L', x1: w.maxX, y1: w.minY, x2: w.maxX, y2: w.maxY },
    { k: 'L', x1: w.maxX, y1: w.maxY, x2: w.minX, y2: w.maxY }, { k: 'L', x1: w.minX, y1: w.maxY, x2: w.minX, y2: w.minY },
  ];
  const ps = prims(e, blocks);
  for (const p of ps) {
    const s = primPoint(p, 0);
    if (s.x >= w.minX && s.x <= w.maxX && s.y >= w.minY && s.y <= w.maxY) return true;
    for (const ed of edges) if (intersect(p, ed).length) return true;
  }
  if (e.type === 'text') return true;   // the window sits inside its box
  // a hatch only when the window sits inside its area, as a click inside it picks it (distToEntity): a hatch of several apart
  // loops (a street's crossings in one object) has a box mostly empty, and a crossing window anywhere in it took the hatch along
  if (e.type === 'hatch') { const c = { x: (w.minX + w.maxX) / 2, y: (w.minY + w.maxY) / 2 }; return (e.loops || []).some((l) => pointInFlat(c, l)); }
  return false;
}

/** Objects a fence (an open run of points) crosses or touches. */
export function fenceHits(entities, pts, blocks) {
  const segs = [];
  for (let i = 0; i + 1 < pts.length; i++) if (dist(pts[i], pts[i + 1]) > EPS) segs.push({ k: 'L', x1: pts[i].x, y1: pts[i].y, x2: pts[i + 1].x, y2: pts[i + 1].y });
  if (!segs.length) return [];
  const fb = emptyBounds();
  for (const s of segs) primBounds(s, fb);
  const out = [];
  for (const e of entities) {
    if (e.type === 'point') { if (segs.some((s) => distToPrim(s, e) <= 1e-9)) out.push(e.id); continue; }
    if (UNBOUNDED.has(e.type)) { if (prims(e).some((p) => segs.some((s) => intersect(p, s).length))) out.push(e.id); continue; }
    const b = entityBounds(e, blocks);
    if (!validBounds(b) || b.maxX < fb.minX || b.minX > fb.maxX || b.maxY < fb.minY || b.minY > fb.maxY) continue;
    if (prims(e, blocks).some((p) => segs.some((s) => intersect(p, s).length))) out.push(e.id);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Object snaps

export const SNAP_KINDS = ['end', 'mid', 'cen', 'gcen', 'quad', 'int', 'perp', 'tan', 'near', 'node', 'ins', 'origin'];

/**
 * MW.849: the geometric centre (area centroid) of a closed polyline, arc segments included; null for an open one or one that
 * encloses no area. Summed about the first vertex, so a drawing far from 0,0 loses no digits. Kept per vertex list.
 */
const CENTRES = new WeakMap();
export function geometricCentre(e) {
  if (e?.ext) e = shadowOf(e);
  if (e?.type !== 'poly' || !e.closed || e.pts.length < 2) return null;
  let c = CENTRES.get(e.pts);
  if (c === undefined) CENTRES.set(e.pts, (c = centreOfRing(e.pts)));
  return c;
}
function centreOfRing(v) {
  const n = v.length, ox = v[0].x, oy = v[0].y;
  let area = 0, mx = 0, my = 0, around = 0;   // signed area and its first moments (counter-clockwise positive)
  for (let i = 0; i < n; i++) {
    const p = v[i], q = v[(i + 1) % n];
    const px = p.x - ox, py = p.y - oy, qx = q.x - ox, qy = q.y - oy;
    const cross = px * qy - qx * py;
    area += cross / 2; mx += (px + qx) * cross / 6; my += (py + qy) * cross / 6;
    const b = p.b || 0, chord = Math.hypot(qx - px, qy - py);
    around += chord;
    if (Math.abs(b) <= 1e-12 || !(chord > EPS)) continue;
    // the circular segment between the chord and the arc; a positive bulge lies to the right of p → q and adds area
    const rx = (qy - py) / chord, ry = -(qx - px) / chord, midx = (px + qx) / 2, midy = (py + qy) / 2;
    let a, x, y;
    if (Math.abs(b) < 1e-3) {   // a very flat arc: a parabola to within b² (the circle's own formulas would cancel)
      const h = b * chord / 2;
      a = (2 / 3) * chord * h; x = midx + 0.4 * h * rx; y = midy + 0.4 * h * ry;
    } else {
      const th = 4 * Math.atan(Math.abs(b)), r = chord / (2 * Math.abs(Math.sin(th / 2))), k = th - Math.sin(th);
      const ux = b > 0 ? rx : -rx, uy = b > 0 ? ry : -ry;   // from the arc's centre towards its middle
      const sag = Math.abs(b) * chord / 2;
      const cx = midx + ux * (sag - r), cy = midy + uy * (sag - r), d = 4 * r * Math.sin(th / 2) ** 3 / (3 * k);
      a = Math.sign(b) * r * r * k / 2; x = cx + d * ux; y = cy + d * uy;
    }
    area += a; mx += a * x; my += a * y;
  }
  if (!(Math.abs(area) > 1e-12 * around * around)) return null;
  return { x: ox + mx / area, y: oy + my / area };
}

/**
 * MW.849: the centre a pointer resting on this object's outline brings up → { kind: 'gcen' | 'cen', x, y, d } | null.
 * A closed polyline gives its geometric centre; a circle, arc or ellipse (also an arc of a polyline or a block) its centre.
 */
export function centreCue(e, q, r, kinds, blocks) {
  if (e.ext) e = shadowOf(e);
  if (e.type === 'text' || e.type === 'point' || UNBOUNDED.has(e.type)) return null;
  const whole = e.type === 'ellipse' && kinds.has('cen');
  const area = kinds.has('gcen') && e.type === 'poly' && !!e.closed;
  if (!whole && !area && !(kinds.has('cen') && (e.type === 'circle' || e.type === 'arc' || e.type === 'poly' || e.type === 'insert'))) return null;
  let d = Infinity, arc = null, arcD = Infinity;
  for (const p of primsNear(e, blocks, q, r)) {
    if (p.box) continue;
    const n = primPoint(p, primParam(p, q)), dn = dist(n, q);
    if (dn < d) d = dn;
    if (p.k === 'A' && dn < arcD) { arcD = dn; arc = p; }
  }
  if (!(d <= r)) return null;
  if (area) { const c = geometricCentre(e); if (c) return { kind: 'gcen', x: c.x, y: c.y, d }; }
  if (whole) return { kind: 'cen', x: e.cx, y: e.cy, d };
  return kinds.has('cen') && arc && arcD <= r ? { kind: 'cen', x: arc.cx, y: arc.cy, d: arcD } : null;
}

/**
 * Tangents (0.5 DR.3). tangentFrom(p, c) → the points on circle c ({ cx, cy, r }) where a line from p touches it (none when p
 * is inside). commonTangents(c1, c2) → [[a, b]…] the lines touching both (outer pair first, then the inner pair).
 * resolveTangent(t, other) → the touch point of a deferred tangent t ({ c, near }) once the other end is known: a point,
 * or another deferred tangent (then [a, b]); the candidate nearest each pick wins.
 */
export function tangentFrom(p, c) {
  const dx = p.x - c.cx, dy = p.y - c.cy, d = Math.hypot(dx, dy);
  if (d < c.r - EPS) return [];
  if (d <= c.r + EPS) return [{ x: p.x, y: p.y }];
  const a = Math.atan2(dy, dx), b = Math.acos(c.r / d);
  return [a + b, a - b].map((t) => ({ x: c.cx + c.r * Math.cos(t), y: c.cy + c.r * Math.sin(t) }));
}
export function commonTangents(c1, c2) {
  const dx = c2.cx - c1.cx, dy = c2.cy - c1.cy, d = Math.hypot(dx, dy);
  if (d < EPS) return [];
  const out = [], base = Math.atan2(dy, dx);
  for (const sgn of [1, -1]) {   // 1: outer (same side), −1: inner (crossing between)
    const k = (c1.r - sgn * c2.r) / d;
    if (Math.abs(k) > 1 + 1e-12) continue;
    const g = Math.acos(Math.max(-1, Math.min(1, k)));
    for (const t of [base + g, base - g]) {
      const n = { x: Math.cos(t), y: Math.sin(t) };
      out.push([{ x: c1.cx + c1.r * n.x, y: c1.cy + c1.r * n.y }, { x: c2.cx + sgn * c2.r * n.x, y: c2.cy + sgn * c2.r * n.y }]);
    }
  }
  return out;
}
export function resolveTangent(t, other) {
  if (other && other.tan) {
    const pairs = commonTangents(t.c, other.tan.c);
    if (!pairs.length) return null;
    let best = null, bd = Infinity;
    for (const [a, b] of pairs) { const sc = dist(a, t.near) + dist(b, other.tan.near); if (sc < bd) { bd = sc; best = [a, b]; } }
    return best;
  }
  const cands = tangentFrom(other, t.c);
  if (!cands.length) return null;
  return cands.reduce((m, q) => (dist(q, t.near) < dist(m, t.near) ? q : m));
}

/**
 * Deferred perpendicular (0.14 MW.200). A deferred perpendicular is { c, near }: c the picked piece of an object (a straight
 * piece { k: 'L', x1, y1, x2, y2 } or a round one { k: 'A', cx, cy, r }), near where it was picked.
 * resolveDeferred(first, other) answers a line whose first end is a deferred snap, `first` being { tan } or { per }, once the
 * other end is known (a point, which may itself carry .tan or .per) → the first end { x, y }, or [first, second] when both
 * ends were deferred, or null / { no: 'parallel' } when no line fits. The foot of a perpendicular may lie on the extension of
 * the piece picked (past a segment's end, or off an arc's sweep): the line is still square to it.
 */
const footOnLine = (p, c) => {
  const dx = c.x2 - c.x1, dy = c.y2 - c.y1, l2 = dx * dx + dy * dy;
  if (!(l2 > 0)) return null;
  const t = ((p.x - c.x1) * dx + (p.y - c.y1) * dy) / l2;
  return { x: c.x1 + t * dx, y: c.y1 + t * dy };
};
/** The two ends of the circle's diameter along the direction (ux, uy). */
const diameterEnds = (c, ux, uy) => {
  const l = Math.hypot(ux, uy);
  if (!(l > EPS)) return [];
  const x = (ux / l) * c.r, y = (uy / l) * c.r;
  return [{ x: c.cx + x, y: c.cy + y }, { x: c.cx - x, y: c.cy - y }];
};
const nearestTo = (list, q) => (list.length ? list.reduce((m, p) => (dist(p, q) < dist(m, q) ? p : m)) : null);
/** The foot of the perpendicular from point p on the deferred piece (a round one: of its two feet, the one nearer the pick). */
export function perpFoot(per, p) {
  const c = per.c;
  if (c.k === 'L') return footOnLine(p, c);
  return nearestTo(diameterEnds(c, p.x - c.cx, p.y - c.cy), per.near);
}
/** The line square to both deferred pieces → [on a, on b], null, or { no: 'parallel' } for two lines that are not parallel. */
function perpPair(a, b) {
  const A = a.c, B = b.c;
  if (A.k === 'L' && B.k === 'L') {
    const ux = A.x2 - A.x1, uy = A.y2 - A.y1, vx = B.x2 - B.x1, vy = B.y2 - B.y1;
    if (Math.abs(ux * vy - uy * vx) > 1e-9 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) return { no: 'parallel' };
    const p = footOnLine(a.near, A), q = p && footOnLine(p, B);
    return q && dist(p, q) > EPS ? [p, q] : null;
  }
  if (A.k === 'L') {   // square to a line and to a circle: through the center
    const f = footOnLine({ x: B.cx, y: B.cy }, A);
    const q = nearestTo(diameterEnds(B, -(A.y2 - A.y1), A.x2 - A.x1), b.near);
    return f && q && dist(f, q) > EPS ? [f, q] : null;
  }
  if (B.k === 'L') { const r = perpPair(b, a); return r && [r[1], r[0]]; }
  const dx = B.cx - A.cx, dy = B.cy - A.cy, p = nearestTo(diameterEnds(A, dx, dy), a.near), q = nearestTo(diameterEnds(B, dx, dy), b.near);   // two circles: along the line of centers
  return p && q && dist(p, q) > EPS ? [p, q] : null;
}
/** A line touching the tangent's circle and square to the perpendicular's piece → [touch point, foot], or null. */
function tanPerp(tan, per) {
  const T = tan.c, P = per.c;
  if (P.k === 'L') {   // the line runs along P's normal, so it touches where the radius runs along P
    const touches = diameterEnds(T, P.x2 - P.x1, P.y2 - P.y1).map((q) => [q, footOnLine(q, P)]).filter(([q, f]) => f && dist(q, f) > EPS);
    return touches.length ? touches.reduce((m, x) => (dist(x[0], tan.near) < dist(m[0], tan.near) ? x : m)) : null;
  }
  const pc = { x: P.cx, y: P.cy };   // square to a circle: through its center
  const touch = nearestTo(tangentFrom(pc, T), tan.near);
  if (!touch) return null;
  const foot = nearestTo(diameterEnds(P, touch.x - pc.x, touch.y - pc.y), per.near);
  return foot && dist(touch, foot) > EPS ? [touch, foot] : null;
}
export function resolveDeferred(first, other) {
  if (first.tan) {
    if (other?.per) return tanPerp(first.tan, other.per);
    return resolveTangent(first.tan, other);
  }
  if (other?.per) return perpPair(first.per, other.per);
  if (other?.tan) { const r = tanPerp(other.tan, first.per); return r && [r[1], r[0]]; }
  const f = perpFoot(first.per, other);
  return f && dist(f, other) > EPS ? f : null;
}

/** Snap candidates of one entity near q (within r world units). defer: the prompt takes a deferred perpendicular (no base point). */
export function snapPoints(e, q, r, kinds, blocks, base, defer = false, extEnds = false) {
  const out = [];
  const add = (kind, p) => { if (kinds.has(kind) && Math.abs(p.x - q.x) <= r && Math.abs(p.y - q.y) <= r) out.push({ kind, x: p.x, y: p.y }); };
  if (e.type === 'point') { add('node', e); return out; }
  if (e.type === 'text') { add('ins', e); return out; }
  if (e.type === 'insert') add('ins', e);
  if (e.type === 'ellipse' && kinds.has('cen')) { const s = e.ext ? shadowOf(e) : e; add('cen', { x: s.cx, y: s.cy }); }   // MW.849
  if (kinds.has('gcen') && e.type === 'poly' && e.closed) { const c = geometricCentre(e); if (c) add('gcen', c); }   // MW.849
  if (UNBOUNDED.has(e.type)) {   // no end or mid: only nearest and perpendicular here (intersections come from view.snap)
    const p = prims(e)[0];
    if (base && kinds.has('perp')) { const t = primParam(p, base, false); if (t >= 0 && t <= 1) add('perp', primPoint(p, t)); }
    if (defer && !base && kinds.has('perp')) deferPerp(out, p, q, r, e);
    if (kinds.has('near')) { const n = primPoint(p, primParam(p, q)); if (dist(n, q) <= r) out.push({ kind: 'near', x: n.x, y: n.y }); }
    return out;
  }
  const ps = primsNear(e, blocks, q, r);   // a block reference: only its parts near q (every point added below is within r of q)
  for (const p of ps) {
    if (p.box) continue;
    if (p.k === 'L') {
      if (!p.dext || extEnds) {   // s-3261: the ends of a dimension's extension line are not geometry of the part (OSOPTIONS)
        add('end', { x: p.x1, y: p.y1 }); add('end', { x: p.x2, y: p.y2 });
        add('mid', { x: (p.x1 + p.x2) / 2, y: (p.y1 + p.y2) / 2 });
      }
    } else {
      add('cen', { x: p.cx, y: p.cy });
      if (!p.full) { add('end', primPoint(p, 0)); add('end', primPoint(p, 1)); add('mid', primPoint(p, 0.5)); }
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; if (onSweep(a, p.a0, p.a1)) add('quad', { x: p.cx + p.r * Math.cos(a), y: p.cy + p.r * Math.sin(a) }); }
    }
    if (base && kinds.has('perp')) {
      if (p.k === 'L') { const t = primParam(p, base, false); if (t >= 0 && t <= 1) add('perp', primPoint(p, t)); }
      else { const a = Math.atan2(base.y - p.cy, base.x - p.cx); if (onSweep(a, p.a0, p.a1)) add('perp', { x: p.cx + p.r * Math.cos(a), y: p.cy + p.r * Math.sin(a) }); }
    }
    if (defer && !base && kinds.has('perp') && (e.type === 'line' || e.type === 'arc' || e.type === 'circle' || e.type === 'poly' || e.type === 'insert')) deferPerp(out, p, q, r);   // ellipses and splines: not built
    if (kinds.has('tan') && p.k === 'A') {   // DR.3: from the base point, the touch points on the arc; no base yet: deferred
      const c = { cx: p.cx, cy: p.cy, r: p.r };
      if (base) { for (const q of tangentFrom(base, c)) if (onSweep(Math.atan2(q.y - p.cy, q.x - p.cx), p.a0, p.a1)) add('tan', q); }
      else {
        const a = Math.atan2(q.y - p.cy, q.x - p.cx), n = { x: p.cx + p.r * Math.cos(a), y: p.cy + p.r * Math.sin(a) };
        if (onSweep(a, p.a0, p.a1) && Math.abs(Math.hypot(q.x - p.cx, q.y - p.cy) - p.r) <= r) out.push({ kind: 'tan', x: n.x, y: n.y, defer: c });
      }
    }
    if (kinds.has('near')) { const n = primPoint(p, primParam(p, q)); if (dist(n, q) <= r) out.push({ kind: 'near', x: n.x, y: n.y }); }
  }
  return out;
}

/** MW.200: the pointer on a piece with nothing to measure from yet: a deferred perpendicular at the nearest point of it. A real
 *  point (end, midpoint, intersection …) under the pointer wins over it (pr). line: a construction line or ray itself (its prim is
 *  a very long stand-in segment: the foot is worked from its own point and direction instead). */
function deferPerp(out, p, q, r, line = null) {
  const n = primPoint(p, primParam(p, q));
  if (!(dist(n, q) <= r)) return;
  const piece = line ? { k: 'L', x1: line.x, y1: line.y, x2: line.x + line.dx, y2: line.y + line.dy }
    : p.k === 'A' ? { k: 'A', cx: p.cx, cy: p.cy, r: p.r } : { k: 'L', x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2 };
  out.push({ kind: 'perp', x: n.x, y: n.y, defer: piece, pr: 8 });
}

// ---------------------------------------------------------------------------
// Transforms of entities (move, rotate, scale, mirror, grips)

/** A new entity: e put through the affine m (similar transforms only, except inserts and text). */
export function txEntity(e, m) {
  if (e.ext) e = shadowOf(e);   // MW.280: moved, turned or scaled on a 2D tab, an object on a tilted plane becomes its plan shadow
  const P = (x, y) => mApply(m, { x, y });
  const sim = mSimilar(m) || { s: Math.sqrt(Math.abs(mDet(m))), rot: Math.atan2(m[1], m[0]), flip: mDet(m) < 0 };
  switch (e.type) {
    case 'line': { const a = P(e.x1, e.y1), b = P(e.x2, e.y2); return { ...e, x1: a.x, y1: a.y, x2: b.x, y2: b.y }; }
    case 'point': { const a = P(e.x, e.y); return { ...e, x: a.x, y: a.y }; }
    case 'circle': { const c = P(e.cx, e.cy); return { ...e, cx: c.x, cy: c.y, r: e.r * sim.s }; }
    case 'arc': {
      const c = P(e.cx, e.cy);
      const s = P(e.cx + e.r * Math.cos(e.a0), e.cy + e.r * Math.sin(e.a0)), t = P(e.cx + e.r * Math.cos(e.a1), e.cy + e.r * Math.sin(e.a1));
      let a0 = Math.atan2(s.y - c.y, s.x - c.x), a1 = Math.atan2(t.y - c.y, t.x - c.x);
      if (sim.flip) [a0, a1] = [a1, a0];
      return { ...e, cx: c.x, cy: c.y, r: e.r * sim.s, a0: normAngle(a0), a1: normAngle(a1) };
    }
    case 'poly': {   // its widths come along, and grow with a scale; so do the corners a fit or spline curve was made from (PEDIT's Decurve)
      const wide = (o) => Object.fromEntries(['w', 'sw', 'ew'].filter((k) => typeof o[k] === 'number').map((k) => [k, o[k] * sim.s]));
      const moved = (list) => list.map((p) => ({ ...P(p.x, p.y), b: sim.flip ? -(p.b || 0) : (p.b || 0), ...wide(p) }));
      return { ...e, ...wide(e), pts: moved(e.pts), ...(e.frame ? { frame: moved(e.frame) } : {}) };
    }
    case 'ellipse': {
      const c = P(e.cx, e.cy), a = P(e.cx + e.mx, e.cy + e.my);
      let t0 = e.t0, t1 = e.t1;
      if (sim.flip && t1 - t0 < TAU - EPS) [t0, t1] = [TAU - t1, TAU - t0];
      return { ...e, cx: c.x, cy: c.y, mx: a.x - c.x, my: a.y - c.y, t0, t1 };
    }
    case 'spline': {
      const Q = (p) => P(p.x, p.y);
      const dir = (d) => (d ? { x: m[0] * d.x + m[2] * d.y, y: m[1] * d.x + m[3] * d.y } : d);   // a direction: the matrix without its move
      const out = { ...e, ctrl: e.ctrl.map(Q), ...(e.fit ? { fit: e.fit.map(Q) } : {}) };
      if (e.st) out.st = dir(e.st);
      if (e.et) out.et = dir(e.et);
      return out;
    }
    case 'text': {
      const a = P(e.x, e.y);
      let rot = (e.rot || 0) + sim.rot;
      if (sim.flip) {
        // Mirrored text is placed mirrored but stays readable (MIRRTEXT 0): reflect the
        // direction across the mirror line, then turn it round if it would read right to left.
        rot = Math.atan2(m[1], m[0]) - (e.rot || 0);
        if (Math.cos(rot) < -1e-9) rot += Math.PI;
      }
      return { ...e, x: a.x, y: a.y, h: e.h * sim.s, rot: normAngle(rot), ...(e.ww ? { ww: e.ww * sim.s } : {}) };
    }
    case 'tolerance': {   // MW.1342: moved like text; scaled, its style's sizes grow; mirrored it stays readable
      const a = sim.flip ? fcfMirror(e, P) : { ...P(e.x, e.y), rot: (e.rot || 0) + sim.rot };
      const st = Math.abs(sim.s - 1) > 1e-12 ? { ...(e.st || {}), scale: (e.st?.scale || 1) * sim.s } : e.st;
      return { ...e, x: a.x, y: a.y, rot: normAngle(a.rot), ...(st ? { st } : {}) };
    }
    case 'insert': {
      const a = P(e.x, e.y);
      // a mirror m = R(α)·diag(1, −1) turns R(r)·S(sx, sy) into R(α − r)·S(sx, −sy) = R(α + π − r)·S(−sx, sy) (X scale negative,
      // as AutoCAD keeps it); a plain rotation adds. (Fixed 2026-10-13, session addons: a mirror used to add α, landing 180° off.)
      const rot = sim.flip ? sim.rot + Math.PI - (e.rot || 0) : (e.rot || 0) + sim.rot;
      return { ...e, x: a.x, y: a.y, rot: normAngle(rot), sx: (e.sx ?? 1) * sim.s * (sim.flip ? -1 : 1), sy: (e.sy ?? 1) * sim.s };
    }
    case 'hatch': {
      const out = { ...e, loops: e.loops.map((l) => { const o = []; for (let i = 0; i + 1 < l.length; i += 2) { const p = P(l[i], l[i + 1]); o.push(p.x, p.y); } return o; }) };
      if (e.xd?.CADCRAFT_GRAD) return turnGradient(out, sim.rot, sim.flip);   // ORS.7
      if (!e.solid) {   // the pattern goes with the hatch (0.9 PLAN2D.1): its origin always; a built-in pattern's angle and scale on a turn or scale, not a mirror
        const o = P(e.ox || 0, e.oy || 0);
        if (o.x) out.ox = o.x; else delete out.ox;
        if (o.y) out.oy = o.y; else delete out.oy;
        if (!e.patlines?.length && !sim.flip) {
          if (Math.abs(sim.rot) > 1e-12) out.pangle = normAngle((e.pangle || 0) + sim.rot);
          if (Math.abs(sim.s - 1) > 1e-12) out.pscale = (e.pscale > 0 ? e.pscale : 1) * sim.s;
        }
      }
      return out;
    }
    case 'dim': {
      const out = { ...e };
      delete out.block;                     // its imported geometry no longer fits: draw it again
      for (const k of ['p1', 'p2', 'c', 'loc', 'tp']) if (e[k]) out[k] = P(e[k].x, e[k].y);   // tp: text put by hand (dimtext-grip.js)
      if (e.kind === 'linear' || e.kind === 'ordinate') { const u = { x: m[0] * Math.cos(e.rot || 0) + m[2] * Math.sin(e.rot || 0), y: m[1] * Math.cos(e.rot || 0) + m[3] * Math.sin(e.rot || 0) }; out.rot = normAngle(Math.atan2(u.y, u.x)); }   // ORS.6: an ordinate dimension's datum axes turn with it
      return out;
    }
    case 'viewport': {
      const c = P(e.x, e.y);
      return { ...e, x: c.x, y: c.y, w: e.w * sim.s, h: e.h * sim.s, s: e.s * sim.s };
    }
    case 'xline': case 'ray': {
      const a = P(e.x, e.y), u = unitDir(m[0] * e.dx + m[2] * e.dy, m[1] * e.dx + m[3] * e.dy) || { dx: e.dx, dy: e.dy };
      return { ...e, x: a.x, y: a.y, dx: u.dx, dy: u.dy };
    }
    case 'mleader': {
      const pts = e.pts.map((p) => P(p.x, p.y)), last = e.pts[e.pts.length - 1];
      // the landing keeps pointing the way it pointed (a mirror can turn it round); the text stays level
      const far = P(last.x + (e.dir === -1 ? -1 : 1), last.y), q = pts[pts.length - 1];
      const st = leaderStyle(e), k = sim.s;
      return { ...e, pts, dir: far.x >= q.x ? 1 : -1, h: (e.h || st.asz) * k, ...(e.ww ? { ww: e.ww * k } : {}), st: { ...st, asz: st.asz * k, dogleg: st.dogleg * k, gap: st.gap * k }, ...leaderExtrasTx(e, P, k) };   // ORS.15: its other leader lines and block content come too
    }
    default: return { ...e };
  }
}

/** Add-on objects' grips (0.4 part 2 A.4, addons/objects.js): { grips(e) → list | null, gripMove(e, key, to) → e | null }. */
export const gripHooks = new Set();
/** A plain polyline's side and end grips: pline-grips.js fills this in when it loads (0.14 MW.191); without it, vertex grips only. */
export const polyGrip = { grips: null, move: null };

/** Grip points of an entity: [{ x, y, key }]. Moving a grip = gripMove(e, key, dx, dy). */
export function grips(e) {
  for (const h of gripHooks) { const r = h.grips(e); if (r) return r; }
  switch (e.type) {
    case 'line': return [{ x: e.x1, y: e.y1, key: 'p1' }, { x: (e.x1 + e.x2) / 2, y: (e.y1 + e.y2) / 2, key: 'mid' }, { x: e.x2, y: e.y2, key: 'p2' }];
    case 'circle': return [{ x: e.cx, y: e.cy, key: 'c' }, ...[0, 1, 2, 3].map((k) => ({ x: e.cx + e.r * Math.cos(k * Math.PI / 2), y: e.cy + e.r * Math.sin(k * Math.PI / 2), key: 'r' }))];
    case 'arc': return [{ x: e.cx, y: e.cy, key: 'c' }, { ...polar({ x: e.cx, y: e.cy }, e.a0, e.r), key: 'a0' }, { ...polar({ x: e.cx, y: e.cy }, e.a1, e.r), key: 'a1' }];
    case 'poly': return polyGrip.grips ? polyGrip.grips(e) : e.pts.map((p, i) => ({ x: p.x, y: p.y, key: 'v' + i }));
    case 'ellipse': return [{ x: e.cx, y: e.cy, key: 'c' }];
    case 'spline': return e.fit ? e.fit.map((p, i) => ({ x: p.x, y: p.y, key: 'f' + i })) : e.ctrl.slice(0, e.periodic ? e.ctrl.length - e.degree : e.ctrl.length).map((p, i) => ({ x: p.x, y: p.y, key: 'c' + i }));
    case 'text': case 'point': case 'insert': case 'xline': case 'ray': case 'tolerance': return [{ x: e.x, y: e.y, key: 'p' }];
    case 'dim': return ['p1', 'p2', 'c', 'loc'].filter((k) => e[k] && !(k === 'p2' && (e.kind === 'radius' || e.kind === 'diameter'))).map((k) => ({ x: e[k].x, y: e[k].y, key: k }));
    case 'viewport': return [{ x: e.x, y: e.y, key: 'c' }, ...viewportCorners(e).map((p, i) => ({ ...p, key: 'k' + i }))];
    case 'mleader': return e.pts.map((p, i) => ({ x: p.x, y: p.y, key: 'v' + i }));
    default: return [];
  }
}

export function gripMove(e, key, to) {
  for (const h of gripHooks) { const r = h.gripMove(e, key, to); if (r) return r; }
  switch (e.type) {
    case 'line':
      if (key === 'p1') return { ...e, x1: to.x, y1: to.y };
      if (key === 'p2') return { ...e, x2: to.x, y2: to.y };
      { const dx = to.x - (e.x1 + e.x2) / 2, dy = to.y - (e.y1 + e.y2) / 2; return { ...e, x1: e.x1 + dx, y1: e.y1 + dy, x2: e.x2 + dx, y2: e.y2 + dy }; }
    case 'circle': return key === 'c' ? { ...e, cx: to.x, cy: to.y } : { ...e, r: Math.max(dist({ x: e.cx, y: e.cy }, to), EPS) };
    case 'arc':
      if (key === 'c') return { ...e, cx: to.x, cy: to.y };
      return { ...e, [key]: normAngle(Math.atan2(to.y - e.cy, to.x - e.cx)) };
    case 'poly': { if (key[0] === 'm') return polyGrip.move ? polyGrip.move(e, key, to) : e; const i = +key.slice(1); return { ...e, pts: e.pts.map((p, j) => (j === i ? { ...p, x: to.x, y: to.y } : p)) }; }
    case 'ellipse': return { ...e, cx: to.x, cy: to.y };
    case 'spline': return key[0] === 'f' ? splineEditFit(e, +key.slice(1), to) : splineMoveCtrl(e, +key.slice(1), to);
    case 'text': case 'point': case 'insert': case 'xline': case 'ray': case 'tolerance': return { ...e, x: to.x, y: to.y };
    case 'dim': {
      const out = { ...e };
      delete out.block;
      if (key === 'c' && (e.kind === 'radius' || e.kind === 'diameter')) {
        const dx = to.x - e.c.x, dy = to.y - e.c.y, mv = (p) => ({ x: p.x + dx, y: p.y + dy });
        return { ...out, c: mv(e.c), p1: mv(e.p1), loc: mv(e.loc) };
      }
      out[key] = { x: to.x, y: to.y };
      return out;
    }
    case 'mleader': {
      // the tip and the bends move alone; the landing's start takes the landing and the text along
      const i = +key.slice(1);
      return { ...e, pts: e.pts.map((p, j) => (j === i ? { x: to.x, y: to.y } : p)) };
    }
    case 'viewport': {
      if (key === 'c') return { ...e, x: to.x, y: to.y };
      // a corner: the opposite corner stays, and so does the view on the sheet
      const k = +key.slice(1), c = viewportCorners(e), o = c[(k + 2) % 4];
      const w = Math.max(Math.abs(to.x - o.x), EPS), h = Math.max(Math.abs(to.y - o.y), EPS);
      const x = (to.x + o.x) / 2, y = (to.y + o.y) / 2;
      const tc = Math.cos(-(e.tw || 0)), tn = Math.sin(-(e.tw || 0)), dx = (x - e.x) / e.s, dy = (y - e.y) / e.s;   // the move on paper, back into a twisted view
      return { ...e, x, y, w, h, cx: e.cx + tc * dx - tn * dy, cy: e.cy + tn * dx + tc * dy };
    }
    default: return e;
  }
}

// ---------------------------------------------------------------------------
// Offset

/** An entity offset by d toward the side of `side` (a point), or null. */
export function offsetEntity(e, d, side) {
  switch (e.type) {
    case 'line': {
      const L = Math.hypot(e.x2 - e.x1, e.y2 - e.y1); if (L < EPS) return null;
      let nx = -(e.y2 - e.y1) / L, ny = (e.x2 - e.x1) / L;
      if ((side.x - e.x1) * nx + (side.y - e.y1) * ny < 0) { nx = -nx; ny = -ny; }
      return { ...e, x1: e.x1 + nx * d, y1: e.y1 + ny * d, x2: e.x2 + nx * d, y2: e.y2 + ny * d };
    }
    case 'circle': case 'arc': {
      const out = dist({ x: e.cx, y: e.cy }, side) > e.r;
      const r = e.r + (out ? d : -d);
      return r > EPS ? { ...e, r } : null;
    }
    case 'poly': return offsetPoly(e, d, side);
    case 'xline': case 'ray': {
      let nx = -e.dy, ny = e.dx;
      if ((side.x - e.x) * nx + (side.y - e.y) * ny < 0) { nx = -nx; ny = -ny; }
      return { ...e, x: e.x + nx * d, y: e.y + ny * d };
    }
    default: return null;
  }
}

function offsetPoly(e, d, side) {
  // Signed offset: decide the side from the nearest segment, then offset every segment the same way.
  const ps = polyPrims(e);
  if (!ps.length) return null;
  let near = ps[0], nd = Infinity;
  for (const p of ps) { const x = distToPrim(p, side); if (x < nd) { nd = x; near = p; } }
  const leftOf = (p, q) => {
    if (p.k === 'L') return (p.x2 - p.x1) * (q.y - p.y1) - (p.y2 - p.y1) * (q.x - p.x1) > 0;
    const outside = dist({ x: p.cx, y: p.cy }, q) > p.r;
    return p.rev ? outside : !outside;      // CCW arc: left = inside
  };
  const sgn = leftOf(near, side) ? 1 : -1;  // +1 = offset to the left of travel
  const off = ps.map((p) => {
    if (p.k === 'L') {
      const L = Math.hypot(p.x2 - p.x1, p.y2 - p.y1) || 1, nx = -(p.y2 - p.y1) / L * d * sgn, ny = (p.x2 - p.x1) / L * d * sgn;
      return { ...p, x1: p.x1 + nx, y1: p.y1 + ny, x2: p.x2 + nx, y2: p.y2 + ny };
    }
    const toLeftInside = !p.rev;            // travelling CCW, the left side is the centre
    const r = p.r + (sgn > 0 === toLeftInside ? -d : d);
    return r > EPS ? { ...p, r } : null;
  });
  if (off.some((p) => !p)) return null;
  const start = (p) => (p.k === 'L' ? { x: p.x1, y: p.y1 } : primPoint(p, p.rev ? 1 : 0));
  const end = (p) => (p.k === 'L' ? { x: p.x2, y: p.y2 } : primPoint(p, p.rev ? 0 : 1));
  const n = off.length, pts = [];
  for (let i = 0; i < n; i++) {
    const p = off[i];
    let s = start(p);
    if (i > 0 || e.closed) {
      const prev = off[(i - 1 + n) % n];
      if (prev.k === 'L' && p.k === 'L') { const x = intersect(prev, p, true, true)[0]; if (x) s = x; }
    }
    pts.push({ x: s.x, y: s.y, b: e.pts[i].b || 0 });
  }
  if (!e.closed) { const last = end(off[n - 1]); pts.push({ x: last.x, y: last.y, b: 0 }); }
  return { ...uncurved(e), pts };
}

// ---------------------------------------------------------------------------
// Trim and extend

/** How far off a prim intersect() still takes a point as on it. */
const primSlack = (p) => (p.k === 'L' ? 1e-7 + 1e-9 * primLength(p) : TOUCH * Math.max(1, p.r));
const boxesMeet = (a, b, pad = 0) => a.maxX >= b.minX - pad && a.minX <= b.maxX + pad && a.maxY >= b.minY - pad && a.minY <= b.maxY + pad;
/** The box of a box moved by m. */
function movedBox(b, m) {
  const out = emptyBounds();
  for (const [x, y] of [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]]) { const q = mApply(m, { x, y }); growPt(out, q.x, q.y); }
  return out;
}

/**
 * Which boxes these prims can cross: { parts: [{ p, b, d }], meets(box, r) }. A straight prim is tested itself, not by its box, so a long
 * diagonal does not reach the whole square round it. Of a long polyline, runs of neighbouring segments are tested by their boxes. What is in
 * the box counts a little past it too (primSlack: a long line that stops 1e-6 short, as a file rounds it, still cuts); r: its radius, an arc's
 * can be far larger than its box.
 */
function reachOf(list) {
  const all = emptyBounds();
  let slack = 0;
  const parts = list.map((p) => { const b = primBounds(p), d = primSlack(p); growPt(all, b.minX, b.minY); growPt(all, b.maxX, b.maxY); if (d > slack) slack = d; return { p, b, d }; });
  const on = ({ p, b, d }, box, pad) => {
    if (!boxesMeet(b, box, d + pad)) return false;
    if (p.k !== 'L') return true;
    const r = clipInfinite({ x: p.x1, y: p.y1 }, { x: p.x2 - p.x1, y: p.y2 - p.y1 }, { minX: box.minX - d - pad, minY: box.minY - d - pad, maxX: box.maxX + d + pad, maxY: box.maxY + d + pad });
    return primLength(p) < EPS || (!!r && r[0] <= 1 + 1e-6 && r[1] >= -1e-6);
  };
  const per = Math.ceil(parts.length / 32), groups = [];
  for (let i = 0; per > 1 && i < parts.length; i += per) { const g = emptyBounds(); for (const { b } of parts.slice(i, i + per)) { growPt(g, b.minX, b.minY); growPt(g, b.maxX, b.maxY); } groups.push(g); }
  const meets = (box, r = 0) => {
    const pad = TOUCH * Math.max(1, r, box.maxX - box.minX, box.maxY - box.minY);
    return boxesMeet(all, box, slack + pad) && (per > 1 ? groups.some((g) => boxesMeet(g, box, slack + pad)) : parts.some((q) => on(q, box, pad)));
  };
  return { parts, meets };
}

/** Can e reach past its box? A construction line, or a block reference that holds one. */
export function endless(e, blocks) {
  if (e.type !== 'insert') return UNBOUNDED.has(e.type);
  const blk = blocks?.get(e.block);
  return !!blk && (blockBox(blk, blocks, 0)?.open ?? true);
}
/**
 * The prims of e that can reach what `meets` tests for: of a block reference only the parts whose box does (the same prims prims() makes for
 * them, in the same order); everything else as prims() has it. TRIM and EXTEND look for cutting edges while the pointer moves, and a plan
 * placed as one block can hold a hundred thousand objects of which the line under the pointer crosses ten.
 */
function primsReached(e, blocks, meets, depth = 0) {
  if (e.type !== 'insert') return prims(e, blocks, depth);
  if (e.ext) e = shadowOf(e);
  const blk = blocks?.get(e.block), box = blk && depth <= 16 ? blockBox(blk, blocks, 0) : null;
  if (!box) return prims(e, blocks, depth);
  const m = insertMatrix(e, blk), grow = Math.hypot(m[0], m[1], m[2], m[3]), inner = (b, r = 0) => meets(movedBox(b, m), r * grow), out = [];
  blk.entities.forEach((c, i) => {
    const b = box.extBoxes[i];
    if (endless(c, blocks) || !validBounds(b) || inner(b, c.r)) for (const p of primsReached(c, blocks, inner, depth + 1)) out.push(...txPrim(p, m));
  });
  if (blk.solids?.length) for (const p of wireBoxPrims(blk.solids)) out.push(...txPrim(p, m));
  for (const t of attrTexts(e, blk)) for (const p of prims(t)) for (const q of txPrim(p, m)) out.push({ ...q, box: true });
  return out;
}

/** Can an object with this box hold a cutting edge of e (trimSplit)? A test for the objects round it, before their geometry is looked at. */
export function trimReach(e) { return reachOf(e.type === 'poly' ? polyPrims(e) : prims(e)).meets; }

/** Parameter along the whole entity: poly → segment index + local t; circle/arc → fraction of sweep. */
function entityParams(e, cutters, blocks, edgeExtend = false) {
  const own = e.type === 'poly' ? polyPrims(e) : prims(e);
  const ts = [], reach = reachOf(own);
  for (const c of cutters) {
    // EDGEMODE 1: a cutting line or arc counts as the whole line or circle it lies on
    const whole = edgeExtend && (c.type === 'line' || c.type === 'arc');
    for (const q of whole ? prims(c, blocks) : primsReached(c, blocks, reach.meets)) {
      const qb = whole ? null : primBounds(q), qd = whole ? 0 : primSlack(q);
      reach.parts.forEach(({ p, b, d }, i) => {
        if (qb && !boxesMeet(b, qb, d + qd)) return;
        for (const x of intersect(p, q, false, whole)) {
          let t = primParam(p, x);
          if (p.rev) t = 1 - t;
          ts.push((e.type === 'poly' ? i : 0) + t);
        }
      });
    }
  }
  if (UNBOUNDED.has(e.type)) {   // a stand-in segment 2·FAR long: rounding t would move a cut by metres; keep it exact
    const u = ts.sort((a, b) => a - b).filter((t, i, l) => !i || t - l[i - 1] > 1e-15);
    return { own, ts: u };
  }
  return { own, ts: [...new Set(ts.map((t) => Math.round(t * 1e9) / 1e9))].sort((a, b) => a - b) };
}

function pickParam(e, own, q) {
  let best = 0, bd = Infinity;
  own.forEach((p, i) => { const d = distToPrim(p, q); if (d < bd) { bd = d; let t = primParam(p, q); if (p.rev) t = 1 - t; best = (e.type === 'poly' ? i : 0) + t; } });
  return best;
}

/** Trim e at the cutting edges around the picked point: returns the pieces that stay ([] = all gone, null = nothing to cut). */
export function trimEntity(e, cutters, pick, blocks) {
  if (!['line', 'arc', 'circle', 'poly', 'xline', 'ray'].includes(e.type)) return null;
  const { own, ts } = entityParams(e, cutters.filter((c) => c !== e), blocks);
  const tp = pickParam(e, own, pick);
  if (e.type === 'circle') {
    if (ts.length < 2) return null;
    const angs = ts.map((t) => t * TAU), ap = tp * TAU;
    let lo = angs[angs.length - 1] - TAU, hi = angs[0];
    for (let i = 0; i + 1 < angs.length; i++) if (ap >= angs[i] && ap <= angs[i + 1]) { lo = angs[i]; hi = angs[i + 1]; }
    if (ap > angs[angs.length - 1]) { lo = angs[angs.length - 1]; hi = angs[0] + TAU; }
    return [{ ...e, type: 'arc', a0: normAngle(hi), a1: normAngle(lo) }];
  }
  const maxT = e.type === 'poly' ? (e.closed ? e.pts.length : e.pts.length - 1) : 1;
  const tiny = UNBOUNDED.has(e.type) ? 1e-15 : 1e-9;   // t along a construction line's 2·FAR stand-in
  const inner = ts.filter((t) => t > tiny && t < maxT - tiny);
  if (e.type === 'poly' && e.closed) return trimClosedPoly(e, ts, tp);
  if (!inner.length) return null;
  let lo = 0, hi = maxT;
  for (const t of inner) { if (t < tp) lo = t; else if (t > tp) { hi = t; break; } }
  const keep = [];
  if (lo > tiny) keep.push(subEntity(e, 0, lo));
  if (hi < maxT - tiny) keep.push(subEntity(e, hi, maxT));
  return keep.filter(Boolean);
}

function trimClosedPoly(e, ts, tp) {
  const n = e.pts.length;
  if (ts.length < 2) return null;
  let lo = ts[ts.length - 1] - n, hi = ts[0];
  for (let i = 0; i + 1 < ts.length; i++) if (tp >= ts[i] && tp <= ts[i + 1]) { lo = ts[i]; hi = ts[i + 1]; }
  if (tp > ts[ts.length - 1]) { lo = ts[ts.length - 1]; hi = ts[0] + n; }
  // keep hi → lo + n, walking forward round the ring
  const open = { ...e, closed: false, pts: [...e.pts, ...e.pts, { ...e.pts[0] }] };
  return [subEntity(open, hi, lo + n)].filter(Boolean);
}

/** The widths a polyline was drawn with (sw / ew on the vertex a segment starts from) as the drawing keeps them: none, one `w` for all, or each segment's own. */
export function segmentWidths(pts, closed) {
  const segs = closed ? pts : pts.slice(0, -1);
  if (!segs.some((p) => p.sw > 0 || p.ew > 0)) return { pts: pts.map(({ sw, ew, ...p }) => p) };
  const w = segs[0].sw;
  if (segs.every((p) => p.sw === w && p.ew === w)) return { pts: pts.map(({ sw, ew, ...p }) => p), w };
  return { pts: pts.map((p) => ({ ...p, sw: p.sw || 0, ew: p.ew || 0 })) };
}
/** The widths of the part ta…tb (0…1) of polyline e's segment that starts at vertex p. null = the segments have no widths of their own. */
const partWidths = (e, p, ta = 0, tb = 1) => {
  if (!e.pts.some((v) => v.sw !== undefined || v.ew !== undefined)) return null;
  const a = p.sw ?? e.w ?? 0, b = p.ew ?? e.w ?? 0;
  return { sw: ta ? a + (b - a) * ta : a, ew: tb === 1 ? b : a + (b - a) * tb };
};
/** Polyline e's end segment i made longer or shorter at one end, f times what it was: a taper goes on at the same rate, down to nothing. `pts` is changed. */
const taperOn = (e, pts, i, atStart, f) => {
  const was = partWidths(e, e.pts[i]);
  if (!was || was.sw === was.ew || !Number.isFinite(f)) return;
  if (atStart) pts[i] = { ...pts[i], sw: Math.max(0, was.ew + (was.sw - was.ew) * f), ew: was.ew };
  else { const end = Math.max(0, was.sw + (was.ew - was.sw) * f); pts[i] = { ...pts[i], sw: was.sw, ew: end }; pts[i + 1] = { ...pts[i + 1], sw: end, ew: end }; }
};

/** A fit or spline curve (PEDIT) whose shape was changed: an ordinary polyline from now on, since its old corners no longer describe it. */
const uncurved = (e) => { if (!e.frame) return e; const { frame, curve, ...rest } = e; return rest; };
/** The piece of a line / arc / open poly between parameters t0 < t1. */
export function subEntity(e, t0, t1) {
  if (t1 - t0 < (UNBOUNDED.has(e.type) ? 1e-15 : 1e-9)) return null;
  if (UNBOUNDED.has(e.type)) {
    // along prims' stand-in segment: an end at 0 (xline) or 1 is still infinite; a cut end is a real point
    const p = prims(e)[0], at = (t) => primPoint(p, t);
    const open0 = e.type === 'xline' && t0 <= 1e-12, open1 = t1 >= 1 - 1e-12;
    if (open0 && open1) return { ...e };
    if (open1) { const a = at(t0); return { ...e, type: 'ray', x: a.x, y: a.y }; }
    if (open0) { const b = at(t1); return { ...e, type: 'ray', x: b.x, y: b.y, dx: -e.dx, dy: -e.dy }; }
    const a = at(t0), b = at(t1), out = { ...e, type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y };
    delete out.x; delete out.y; delete out.dx; delete out.dy;
    return out;
  }
  if (e.type === 'line') {
    const p = { x: e.x1 + (e.x2 - e.x1) * t0, y: e.y1 + (e.y2 - e.y1) * t0 }, q = { x: e.x1 + (e.x2 - e.x1) * t1, y: e.y1 + (e.y2 - e.y1) * t1 };
    return { ...e, x1: p.x, y1: p.y, x2: q.x, y2: q.y };
  }
  if (e.type === 'arc') {
    const [a0, a1] = arcRange(e.a0, e.a1), s = a1 - a0;
    return { ...e, a0: normAngle(a0 + s * t0), a1: normAngle(a0 + s * t1) };
  }
  // open poly
  const i0 = Math.floor(t0), i1 = Math.min(Math.ceil(t1) - 1, e.pts.length - 2);
  const pts = [];
  const at = (i, t) => {
    const p = e.pts[i], q = e.pts[i + 1], b = p.b || 0;
    if (Math.abs(b) < 1e-12) return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
    const a = bulgeArc(p, q, b), u = a.rev ? 1 - t : t;
    return primPoint(a, u);
  };
  const partBulge = (i, ta, tb) => { const b = e.pts[i].b || 0; return Math.abs(b) < 1e-12 ? 0 : Math.tan(Math.atan(b) * (tb - ta)); };
  for (let i = i0; i <= i1; i++) {
    const ta = i === i0 ? t0 - i : 0, tb = i === i1 ? t1 - i : 1;
    const from = e.pts[i], wide = from.sw !== undefined || from.ew !== undefined ? partWidths(e, from, ta, tb) : null;
    pts.push({ ...at(i, ta), b: partBulge(i, ta, tb), ...wide });
    if (i === i1) pts.push({ ...at(i, tb), b: 0, ...(wide ? { sw: wide.ew, ew: wide.ew } : {}) });
  }
  return { ...uncurved(e), closed: false, pts };
}

/**
 * TRIM in pieces (0.4 T.1–T.3): e split at its cutting edges, so a pick, a freehand path, a fence or a crossing window can
 * name which pieces go. → { e, own, pieces: [{ t0, t1 }], maxT, closed } in entityParams' parameter (poly: segment index +
 * local t; circle: fraction of a turn, counter-clockwise from 0°), or null for objects TRIM does not cut. Pieces cover e
 * in order; a closed object's last piece runs past maxT round to the first cut. No cut = one piece, the whole object
 * (AutoCAD's Quick mode then erases it). `edgeExtend`: cutting lines and arcs extended (EDGEMODE 1).
 */
export function trimSplit(e, cutters, blocks, { edgeExtend = false } = {}) {
  if (!e || !['line', 'arc', 'circle', 'poly', 'xline', 'ray'].includes(e.type)) return null;
  if (e.type === 'poly' && e.pts.length < 2) return null;
  const { own, ts } = entityParams(e, cutters.filter((c) => c !== e && (c.id === undefined || c.id !== e.id)), blocks, edgeExtend);
  const closed = e.type === 'circle' || (e.type === 'poly' && !!e.closed);
  const maxT = e.type === 'poly' ? (e.closed ? e.pts.length : e.pts.length - 1) : 1;
  const pieces = [];
  if (closed) {
    const cuts = [...new Set(ts.map((t) => { const u = ((t % maxT) + maxT) % maxT; return Math.abs(u - maxT) < 1e-9 ? 0 : u; }))].sort((a, b) => a - b);
    if (cuts.length < 2) pieces.push({ t0: 0, t1: maxT, whole: true });
    else {
      for (let i = 0; i + 1 < cuts.length; i++) if (cuts[i + 1] - cuts[i] > 1e-9) pieces.push({ t0: cuts[i], t1: cuts[i + 1] });
      pieces.push({ t0: cuts[cuts.length - 1], t1: cuts[0] + maxT });
    }
  } else {
    const tiny = UNBOUNDED.has(e.type) ? 1e-15 : 1e-9;   // t along a construction line's 2·FAR stand-in
    const inner = ts.filter((t) => t > tiny && t < maxT - tiny);
    const at = [0, ...inner, maxT];
    for (let i = 0; i + 1 < at.length; i++) if (at[i + 1] - at[i] > tiny) pieces.push({ t0: at[i], t1: at[i + 1] });
  }
  return { e, own, pieces, maxT, closed };
}

/** The index of the piece of a trimSplit that holds the point nearest q. */
export function pieceAt(split, q) {
  const { e, own, pieces, maxT, closed } = split;
  let t = pickParam(e, own, q);
  if (closed && pieces.length > 1 && t < pieces[0].t0) t += maxT;
  let best = 0, bd = Infinity;
  pieces.forEach((pc, i) => { const d = t < pc.t0 ? pc.t0 - t : t > pc.t1 ? t - pc.t1 : 0; if (d < bd) { bd = d; best = i; } });
  return best;
}

/** One piece of a trimSplit as an object of its own (a line, an arc or an open polyline; the whole object when uncut). */
export function pieceEntity(split, i) {
  const { e, pieces } = split, pc = pieces[i];
  if (!pc) return null;
  if (pc.whole) return { ...e };
  return spanEntity(split, pc.t0, pc.t1);
}

function spanEntity(split, t0, t1) {
  const { e, maxT } = split;
  if (e.type === 'circle') return { ...e, type: 'arc', a0: normAngle(t0 * TAU), a1: normAngle(t1 * TAU) };
  if (e.type === 'poly' && e.closed) {
    const open = { ...e, closed: false, pts: [...e.pts, ...e.pts, { ...e.pts[0] }] };
    return subEntity(open, t0, t1 > t0 ? t1 : t1 + maxT);
  }
  return subEntity(e, t0, t1);
}

/**
 * What stays of a trimSplit when the pieces in `gone` (a Set of indexes) are removed: the kept runs joined back into one
 * object each ([] = nothing left), or null when nothing is removed.
 */
export function trimResult(split, gone) {
  const { pieces, closed } = split;
  if (!pieces.some((_, i) => gone.has(i))) return null;
  const runs = [];
  if (closed) {
    if (pieces.length === 1) return [];
    const n = pieces.length, start = pieces.findIndex((_, i) => gone.has(i));
    let run = null;
    for (let k = 1; k <= n; k++) {
      const i = (start + k) % n, pc = pieces[i];
      if (gone.has(i)) { if (run) runs.push(run); run = null; continue; }
      const t0 = run ? run.t0 : pc.t0;
      let t1 = pc.t1;
      while (t1 < t0 - 1e-12) t1 += split.maxT;   // the run carries on past the start round the loop
      run = { t0, t1 };
    }
    if (run) runs.push(run);
  } else {
    let run = null;
    pieces.forEach((pc, i) => {
      if (gone.has(i)) { if (run) runs.push(run); run = null; return; }
      run = run ? { t0: run.t0, t1: pc.t1 } : { t0: pc.t0, t1: pc.t1 };
    });
    if (run) runs.push(run);
  }
  return runs.map((r) => spanEntity(split, r.t0, r.t1)).filter(Boolean);
}

/** Points where an open run of points (a freehand path or a fence) crosses e. */
export function pathCrossings(e, pts, blocks) {
  const out = [];
  const own = e.type === 'poly' ? polyPrims(e) : prims(e, blocks);
  for (let i = 0; i + 1 < pts.length; i++) {
    if (dist(pts[i], pts[i + 1]) <= EPS) continue;
    const s = { k: 'L', x1: pts[i].x, y1: pts[i].y, x2: pts[i + 1].x, y2: pts[i + 1].y };
    for (const p of own) for (const x of intersect(p, s)) out.push(x);
  }
  return out;
}

/** The part an EXTEND adds (old → new), for the preview: a line, an arc or the moved end segment of a polyline. */
export function extensionPart(old, nu) {
  if (!old || !nu) return null;
  if (old.type === 'line') {
    const s = dist({ x: old.x1, y: old.y1 }, { x: nu.x1, y: nu.y1 }) > EPS;
    return s ? { type: 'line', x1: old.x1, y1: old.y1, x2: nu.x1, y2: nu.y1 } : { type: 'line', x1: old.x2, y1: old.y2, x2: nu.x2, y2: nu.y2 };
  }
  if (old.type === 'arc') {
    if (Math.abs(normAngle(old.a0 - nu.a0)) > 1e-12 && Math.abs(normAngle(old.a0 - nu.a0) - TAU) > 1e-12) return { ...old, a0: nu.a0, a1: old.a0 };
    return { ...old, a0: old.a1, a1: nu.a1 };
  }
  if (old.type === 'poly') {
    const n = old.pts.length;
    const i = dist(old.pts[0], nu.pts[0]) > EPS ? 0 : n - 1;
    return { type: 'line', x1: old.pts[i].x, y1: old.pts[i].y, x2: nu.pts[i].x, y2: nu.pts[i].y };
  }
  return null;
}

/** Does EXTEND move the start of e (its end otherwise)? The end nearest `pick`. */
export function extendsStart(e, pick) {
  if (e.type === 'arc') { const [a0, a1] = arcRange(e.a0, e.a1), c = { x: e.cx, y: e.cy }; return dist(pick, polar(c, a0, e.r)) < dist(pick, polar(c, a1, e.r)); }
  const [a, b] = e.type === 'poly' ? [e.pts[0], e.pts[e.pts.length - 1]] : [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }];
  return dist(pick, a) < dist(pick, b);
}
/** Where the end of e nearest `pick` can grow to: a ray from the end of a line or of a polyline's last straight segment, an arc's whole circle; null = EXTEND does not move it. */
function extendPath(e, pick) {
  const ray = (a, b) => { const L = dist(a, b); return L < EPS ? null : { k: 'L', x1: b.x, y1: b.y, x2: b.x + (b.x - a.x) / L * FAR, y2: b.y + (b.y - a.y) / L * FAR }; };
  if (e.type === 'line') { const a = { x: e.x1, y: e.y1 }, b = { x: e.x2, y: e.y2 }; return extendsStart(e, pick) ? ray(b, a) : ray(a, b); }
  if (e.type === 'arc') return { k: 'A', cx: e.cx, cy: e.cy, r: e.r, a0: 0, a1: TAU, full: true };
  if (e.type === 'poly' && !e.closed && e.pts.length >= 2) { const n = e.pts.length; return extendsStart(e, pick) ? ray(e.pts[1], e.pts[0]) : ray(e.pts[n - 2], e.pts[n - 1]); }
  return null;
}
/** Can an object with this box be a boundary for EXTEND at the end of e nearest `pick`? */
export function extendReach(e, pick) { const p = extendPath(e, pick); return p ? reachOf([p]).meets : () => false; }

/** Extend the end of e nearest `pick` to the closest boundary. Returns the new entity or null. */
export function extendEntity(e, boundaries, pick, blocks, { edgeExtend = false } = {}) {
  const meets = extendReach(e, pick);
  // EDGEMODE 1: a boundary line or arc counts as the whole line or circle it lies on
  const bps = e.type === 'poly' ? [] : boundaries.filter((b) => b !== e && (b.id === undefined || b.id !== e.id)).flatMap((b) => {   // a polyline: its last segment asks for itself
    const ext = edgeExtend && (b.type === 'line' || b.type === 'arc');
    return (ext ? prims(b, blocks) : primsReached(b, blocks, meets)).map((q) => ({ q, ext }));
  });
  if (e.type === 'line') {
    const atStart = extendsStart(e, pick);
    const from = atStart ? { x: e.x2, y: e.y2 } : { x: e.x1, y: e.y1 }, to = atStart ? { x: e.x1, y: e.y1 } : { x: e.x2, y: e.y2 };
    const L = dist(from, to); if (L < EPS) return null;
    const ray = { k: 'L', x1: from.x, y1: from.y, x2: to.x, y2: to.y };
    let best = null;
    for (const { q, ext } of bps) for (const x of intersect(ray, q, true, ext)) {
      const t = primParam(ray, x, false);
      if (t > 1 + 1e-9 && (!best || t < best.t)) best = { t, x };
    }
    if (!best) return null;
    return atStart ? { ...e, x1: best.x.x, y1: best.x.y } : { ...e, x2: best.x.x, y2: best.x.y };
  }
  if (e.type === 'arc') {
    const [a0, a1] = arcRange(e.a0, e.a1);
    const c = { x: e.cx, y: e.cy };
    const atStart = extendsStart(e, pick);
    const full = { k: 'A', cx: e.cx, cy: e.cy, r: e.r, a0: 0, a1: TAU, full: true };
    let best = null;
    for (const { q, ext } of bps) for (const x of intersect(full, q, true, ext)) {
      const a = normAngle(Math.atan2(x.y - e.cy, x.x - e.cx));
      const gap = atStart ? normAngle(a0 - a) : normAngle(a - a1);
      if (gap > 1e-9 && gap < TAU - (a1 - a0) && (!best || gap < best.gap)) best = { gap, a };
    }
    if (!best) return null;
    return atStart ? { ...e, a0: best.a } : { ...e, a1: best.a };
  }
  if (e.type === 'poly' && !e.closed && e.pts.length >= 2) {
    const n = e.pts.length;
    const atStart = extendsStart(e, pick);
    const [p, q] = atStart ? [e.pts[1], e.pts[0]] : [e.pts[n - 2], e.pts[n - 1]];
    if (Math.abs((atStart ? e.pts[0].b : e.pts[n - 2].b) || 0) > 1e-12) return null;   // arc ends: not yet
    const tmp = extendEntity({ type: 'line', x1: p.x, y1: p.y, x2: q.x, y2: q.y }, boundaries, q, blocks, { edgeExtend });
    if (!tmp) return null;
    const pts = e.pts.map((v) => ({ ...v }));
    if (atStart) { pts[0].x = tmp.x2; pts[0].y = tmp.y2; } else { pts[n - 1].x = tmp.x2; pts[n - 1].y = tmp.y2; }
    taperOn(e, pts, atStart ? 0 : n - 2, atStart, dist(p, { x: tmp.x2, y: tmp.y2 }) / dist(p, q));
    return { ...uncurved(e), pts };
  }
  return null;
}

/** Fillet two lines with radius r (0 = sharp corner). picks say which side of each line to keep. */
export function filletLines(a, b, r, pickA, pickB) {
  const la = { k: 'L', x1: a.x1, y1: a.y1, x2: a.x2, y2: a.y2 }, lb = { k: 'L', x1: b.x1, y1: b.y1, x2: b.x2, y2: b.y2 };
  const x = intersect(la, lb, true, true)[0];
  if (!x) return null;
  // direction from the corner toward the kept part of each line
  const keepDir = (l, pick) => {
    const ends = [{ x: l.x1, y: l.y1 }, { x: l.x2, y: l.y2 }];
    const far = ends.sort((u, v) => dist(v, x) - dist(u, x))[0];
    const tp = primParam({ k: 'L', x1: x.x, y1: x.y, x2: far.x, y2: far.y }, pick, false);
    const target = tp >= 0 ? far : ends[1];
    const d = dist(x, target) || 1;
    return { ux: (target.x - x.x) / d, uy: (target.y - x.y) / d, far: target };
  };
  const da = keepDir(la, pickA), db = keepDir(lb, pickB);
  if (r <= EPS) {
    return { a: { ...a, x1: x.x, y1: x.y, x2: da.far.x, y2: da.far.y }, b: { ...b, x1: x.x, y1: x.y, x2: db.far.x, y2: db.far.y }, arc: null };
  }
  const half = Math.acos(Math.max(-1, Math.min(1, da.ux * db.ux + da.uy * db.uy))) / 2;
  if (half < 1e-6 || half > Math.PI / 2 - 1e-6) return null;
  const t = r / Math.tan(half);
  const pa = { x: x.x + da.ux * t, y: x.y + da.uy * t }, pb = { x: x.x + db.ux * t, y: x.y + db.uy * t };
  const bx = da.ux + db.ux, by = da.uy + db.uy, bl = Math.hypot(bx, by);
  const c = { x: x.x + bx / bl * (r / Math.sin(half)), y: x.y + by / bl * (r / Math.sin(half)) };
  let a0 = Math.atan2(pa.y - c.y, pa.x - c.x), a1 = Math.atan2(pb.y - c.y, pb.x - c.x);
  if (normAngle(a1 - a0) > Math.PI) [a0, a1] = [a1, a0];
  return {
    a: { ...a, x1: pa.x, y1: pa.y, x2: da.far.x, y2: da.far.y },
    b: { ...b, x1: pb.x, y1: pb.y, x2: db.far.x, y2: db.far.y },
    arc: { type: 'arc', layer: a.layer, ...colorFields(a), cx: c.x, cy: c.y, r, a0: normAngle(a0), a1: normAngle(a1) },
  };
}

// ---------------------------------------------------------------------------
// Revision clouds (REVCLOUD)

/** An object's outline as points (arcs and curves in short pieces): { pts, closed } | null. */
export function pathOf(e) {
  if (e.type === 'circle') { const n = 96, pts = []; for (let i = 0; i < n; i++) pts.push(polar({ x: e.cx, y: e.cy }, (i / n) * TAU, e.r)); return { pts, closed: true }; }
  if (e.type === 'ellipse') { const pts = ellipsePoints(e, 144); const closed = e.t1 - e.t0 >= TAU - 1e-9; if (closed) pts.pop(); return { pts, closed }; }
  if (e.type === 'spline' && splineValid(e)) { const pts = splinePolyline(e, 24); return { pts, closed: !!e.closed }; }
  if (e.type === 'line') return { pts: [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }], closed: false };
  if (e.type === 'arc') { const p = prims(e)[0], n = Math.max(8, Math.ceil((p.a1 - p.a0) / (TAU / 96))), pts = []; for (let i = 0; i <= n; i++) pts.push(primPoint(p, i / n)); return { pts, closed: false }; }
  if (e.type === 'poly' && e.pts.length >= 2) {
    const pts = [];
    for (const p of polyPrims(e)) {
      if (p.k === 'L') { pts.push({ x: p.x1, y: p.y1 }); continue; }
      const n = Math.max(4, Math.ceil((p.a1 - p.a0) / (TAU / 96)));
      for (let i = 0; i < n; i++) pts.push(primPoint(p, p.rev ? 1 - i / n : i / n));
    }
    if (!e.closed) pts.push({ x: e.pts[e.pts.length - 1].x, y: e.pts[e.pts.length - 1].y });
    return { pts, closed: !!e.closed };
  }
  return null;
}

/** Points spaced evenly along a path (about `step` apart; corners need not be kept). */
export function resamplePath(pts, closed, step) {
  const ring = closed ? [...pts, pts[0]] : pts;
  const lens = [];
  let L = 0;
  for (let i = 0; i + 1 < ring.length; i++) { const d = dist(ring[i], ring[i + 1]); lens.push(d); L += d; }
  if (!(L > EPS) || !(step > EPS)) return pts.slice();
  const n = Math.max(closed ? 3 : 1, Math.round(L / step));
  const out = [];
  let seg = 0, acc = 0;
  for (let k = 0; k <= n; k++) {
    if (closed && k === n) break;
    const target = (L * k) / n;
    while (seg < lens.length - 1 && acc + lens[seg] < target - 1e-12) { acc += lens[seg]; seg++; }
    const t = lens[seg] > 0 ? (target - acc) / lens[seg] : 0;
    out.push({ x: ring[seg].x + (ring[seg + 1].x - ring[seg].x) * t, y: ring[seg].y + (ring[seg + 1].y - ring[seg].y) * t });
  }
  return out;
}

/** The arc shape of a revision cloud: bulge of each scallop (an included angle of 120°, as AutoCAD's look). */
export const CLOUD_BULGE = Math.tan(TAU / 3 / 4);

/**
 * A revision cloud along a path: a polyline of arcs about `arcLen` long that bulge outward (inward with `reverse`).
 * → poly entity fields { type: 'poly', closed, pts }.
 */
export function revcloud(pts, closed, arcLen, reverse = false) {
  const q = resamplePath(pts, closed, arcLen);
  let a = 0;
  for (let i = 0; i < q.length; i++) { const u = q[i], v = q[(i + 1) % q.length]; a += u.x * v.y - v.x * u.y; }
  // travelling counter-clockwise the outside is on the right, where a positive bulge goes
  const sign = (closed ? (a >= 0 ? 1 : -1) : 1) * (reverse ? -1 : 1);
  return { type: 'poly', closed, pts: q.map((p, i) => ({ x: p.x, y: p.y, b: closed || i < q.length - 1 ? sign * CLOUD_BULGE : 0 })) };
}

// ---------------------------------------------------------------------------
// BREAK and LENGTHEN

/** Where q is along e: line/arc → 0…1, polyline → segment index + 0…1 (in the vertex order). */
export function paramOn(e, q) {
  const own = e.type === 'poly' ? polyPrims(e) : prims(e);
  let best = 0, bd = Infinity;
  own.forEach((p, i) => {
    const d = distToPrim(p, q);
    if (d < bd) { bd = d; let t = primParam(p, q); if (p.rev) t = 1 - t; best = (e.type === 'poly' ? i : 0) + t; }
  });
  return best;
}

/**
 * BREAK: e without the part between p1 and p2 (both put onto it). p2 the same as p1 splits it there.
 * → [pieces] | { error: 'type' | 'circle' }. A circle loses the part counter-clockwise from p1 to p2; a closed
 * polyline the part from p1 to p2 in its own direction.
 */
export function breakEntity(e, p1, p2) {
  const same = dist(p1, p2) <= EPS * Math.max(1, Math.hypot(p1.x, p1.y));
  if (e.type === 'circle') {
    if (same) return { error: 'circle' };
    const a1 = Math.atan2(p1.y - e.cy, p1.x - e.cx), a2 = Math.atan2(p2.y - e.cy, p2.x - e.cx);
    return [{ ...e, type: 'arc', a0: normAngle(a2), a1: normAngle(a1) }];
  }
  if (!['line', 'arc', 'poly', 'xline', 'ray'].includes(e.type)) return { error: 'type' };
  let t1 = paramOn(e, p1), t2 = same ? t1 : paramOn(e, p2);
  if (e.type === 'poly' && e.closed) {
    const n = e.pts.length;
    const open = { ...e, closed: false, pts: [...e.pts, ...e.pts, { ...e.pts[0] }] };
    if (same) return [subEntity(open, t1, t1 + n)].filter(Boolean);
    if (t2 < t1) t2 += n;
    return [subEntity(open, t2, t1 + n)].filter(Boolean);
  }
  if (t2 < t1) [t1, t2] = [t2, t1];
  const maxT = e.type === 'poly' ? e.pts.length - 1 : 1;
  const tiny = UNBOUNDED.has(e.type) ? 1e-15 : 1e-9;
  const out = [];
  if (t1 > tiny || e.type === 'xline') out.push(subEntity(e, 0, t1));
  if (t2 < maxT - tiny) out.push(subEntity(e, t2, maxT));
  return out.filter(Boolean);
}

/** Length of a line, arc or open polyline (null for others). */
export function curveLength(e) {
  if (e.type === 'line') return Math.hypot(e.x2 - e.x1, e.y2 - e.y1);
  if (e.type === 'arc') return e.r * (normAngle(e.a1 - e.a0) || TAU);
  if (e.type === 'poly') return polyPrims(e).reduce((s, p) => s + primLength(p), 0);
  if (e.type === 'spline') return prims(e).reduce((s, p) => s + primLength(p), 0);
  return null;
}

/**
 * LENGTHEN: e with the end nearest `pick` moved so the object gets longer or shorter by `delta` (drawing units), or,
 * for an arc, its included angle by `dAngle` (radians). → entity | { error: 'type' | 'short' | 'full' }.
 * A polyline changes its end segment (a straight one along its direction, an arc one round its center).
 */
export function lengthenEntity(e, pick, { delta = 0, dAngle = null } = {}) {
  if (e.type === 'line') {
    const L = Math.hypot(e.x2 - e.x1, e.y2 - e.y1), nl = L + delta;
    if (!(nl > EPS)) return { error: 'short' };
    const atStart = dist(pick, { x: e.x1, y: e.y1 }) < dist(pick, { x: e.x2, y: e.y2 });
    const ux = (e.x2 - e.x1) / L, uy = (e.y2 - e.y1) / L;
    return atStart ? { ...e, x1: e.x2 - ux * nl, y1: e.y2 - uy * nl } : { ...e, x2: e.x1 + ux * nl, y2: e.y1 + uy * nl };
  }
  if (e.type === 'arc') {
    const sw = normAngle(e.a1 - e.a0) || TAU, ns = sw + (dAngle ?? delta / e.r);
    if (!(ns > 1e-9)) return { error: 'short' };
    if (ns >= TAU - 1e-9) return { error: 'full' };
    const c = { x: e.cx, y: e.cy };
    const atStart = dist(pick, polar(c, e.a0, e.r)) < dist(pick, polar(c, e.a1, e.r));
    return atStart ? { ...e, a0: normAngle(e.a1 - ns) } : { ...e, a1: normAngle(e.a0 + ns) };
  }
  if (e.type === 'poly' && !e.closed && e.pts.length >= 2) {
    const n = e.pts.length, pts = e.pts.map((p) => ({ ...p }));
    const atStart = dist(pick, pts[0]) < dist(pick, pts[n - 1]);
    const i = atStart ? 0 : n - 2;   // the end segment
    const P = pts[i], Q = pts[i + 1], b = P.b || 0;
    if (Math.abs(b) < 1e-12) {
      const L = dist(P, Q), nl = L + delta;
      if (!(nl > EPS)) return { error: 'short' };
      const ux = (Q.x - P.x) / L, uy = (Q.y - P.y) / L;
      if (atStart) { pts[0].x = Q.x - ux * nl; pts[0].y = Q.y - uy * nl; } else { pts[n - 1].x = P.x + ux * nl; pts[n - 1].y = P.y + uy * nl; }
      return { ...uncurved(e), pts };
    }
    const a = bulgeArc(P, Q, b), sw = a.a1 - a.a0, ns = sw + (dAngle ?? delta / a.r);
    if (!(ns > 1e-9)) return { error: 'short' };
    if (ns >= TAU - 1e-9) return { error: 'full' };
    // travel P → Q: counter-clockwise when b > 0; the far end of the segment moves, the near one stays
    const c = { x: a.cx, y: a.cy }, dir = b > 0 ? 1 : -1;
    if (atStart) {   // P moves: back from Q against the travel
      const aq = Math.atan2(Q.y - c.y, Q.x - c.x), np = polar(c, aq - dir * ns, a.r);
      pts[0].x = np.x; pts[0].y = np.y;
    } else {
      const ap = Math.atan2(P.y - c.y, P.x - c.x), nq = polar(c, ap + dir * ns, a.r);
      pts[n - 1].x = nq.x; pts[n - 1].y = nq.y;
    }
    pts[i].b = dir * Math.tan(ns / 4);
    return { ...uncurved(e), pts };
  }
  return { error: 'type' };
}

// ---------------------------------------------------------------------------
// JOIN: collinear lines into one line, arcs of one circle into one arc, pieces touching end to end into polylines

/** A piece as polyline vertices from its start to its end: [{x, y, b}] (the last vertex's bulge is unused). */
function pieceVerts(e) {
  if (e.type === 'line') return [{ x: e.x1, y: e.y1, b: 0 }, { x: e.x2, y: e.y2, b: 0 }];
  if (e.type === 'arc') { const c = { x: e.cx, y: e.cy }, sw = normAngle(e.a1 - e.a0) || TAU; return [{ ...polar(c, e.a0, e.r), b: Math.tan(sw / 4) }, { ...polar(c, e.a1, e.r), b: 0 }]; }
  if (e.type === 'poly' && !e.closed && e.pts.length >= 2) return e.pts.map((p) => ({ x: p.x, y: p.y, b: p.b || 0, sw: p.sw ?? e.w ?? 0, ew: p.ew ?? e.w ?? 0 }));
  return null;
}
/** What a joined polyline takes from its first piece besides layer and color: linetype and its scale, lineweight, transparency, thickness, and from a polyline its height. */
const looks = (e) => Object.fromEntries(['lt', 'lts', 'lw', 'tr', 'th', ...(e.type === 'poly' ? ['z', 'lgen'] : [])].filter((k) => e[k] !== undefined && e[k] !== null).map((k) => [k, e[k]]));
/** The same run of vertices travelled the other way. */
function reverseVerts(v) {
  const n = v.length, out = [];
  for (let i = n - 1; i >= 0; i--) out.push({ x: v[i].x, y: v[i].y, b: i > 0 ? -(v[i - 1].b || 0) : 0, sw: v[Math.max(i - 1, 0)].ew, ew: v[Math.max(i - 1, 0)].sw });
  return out;
}

/**
 * Join objects. → { results: [{ from: [ids], to: entity }], left: [ids] } — `to` replaces the objects in `from`.
 * Lines on one line join into one line (gaps closed); arcs on one circle into one arc, or a circle when they close it;
 * otherwise lines, arcs and open polylines that meet end to end (within tol) become polylines, closed when the chain
 * closes. What joins with nothing is left.
 */
export function joinEntities(ents, tol = null) {
  const list = ents.filter((e) => ['line', 'arc', 'poly'].includes(e.type) && !(e.type === 'poly' && e.closed));
  const left = ents.filter((e) => !list.includes(e)).map((e) => e.id);
  if (list.length < 2) return { results: [], left: ents.map((e) => e.id) };
  const b = emptyBounds();
  for (const e of list) for (const p of prims(e)) primBounds(p, b);
  const T = tol ?? Math.max(b.maxX - b.minX, b.maxY - b.minY, 1) * 1e-9;
  // all lines on one line → one line from the extremes
  if (list.every((e) => e.type === 'line')) {
    const a = list[0], u = { x: a.x2 - a.x1, y: a.y2 - a.y1 }, L = Math.hypot(u.x, u.y);
    if (L > EPS) {
      const on = (x, y) => Math.abs((x - a.x1) * u.y - (y - a.y1) * u.x) / L <= T * 1e3;
      if (list.every((e) => on(e.x1, e.y1) && on(e.x2, e.y2))) {
        const all = list.flatMap((e) => [((e.x1 - a.x1) * u.x + (e.y1 - a.y1) * u.y) / (L * L), ((e.x2 - a.x1) * u.x + (e.y2 - a.y1) * u.y) / (L * L)]);
        const t0 = Math.min(...all), t1 = Math.max(...all);
        return { results: [{ from: list.map((e) => e.id), to: { ...a, x1: a.x1 + u.x * t0, y1: a.y1 + u.y * t0, x2: a.x1 + u.x * t1, y2: a.y1 + u.y * t1 } }], left };
      }
    }
  }
  // all arcs on one circle → one arc counter-clockwise from the first, or the circle
  if (list.every((e) => e.type === 'arc')) {
    const a = list[0];
    if (list.every((e) => Math.hypot(e.cx - a.cx, e.cy - a.cy) <= T * 1e3 && Math.abs(e.r - a.r) <= T * 1e3)) {
      // merge the arcs' spans round the circle; the largest empty gap stays open, smaller gaps are filled (as AutoCAD)
      const spans = list.map((e) => arcRange(e.a0, e.a1)).sort((p, q) => p[0] - q[0]);
      const merged = [];
      for (const [s0, s1] of spans) { const m = merged[merged.length - 1]; if (m && s0 <= m[1] + 1e-9) m[1] = Math.max(m[1], s1); else merged.push([s0, s1]); }
      const last = merged[merged.length - 1];
      if (merged.length > 1 && last[1] - TAU >= merged[0][0] - 1e-9) { merged[0] = [last[0] - TAU, Math.max(merged[0][1], last[1] - TAU)]; merged.pop(); }
      const whole = merged.length === 1 && merged[0][1] - merged[0][0] >= TAU - 1e-9;
      if (whole) return { results: [{ from: list.map((e) => e.id), to: { type: 'circle', layer: a.layer, ...colorFields(a), ...looks(a), cx: a.cx, cy: a.cy, r: a.r } }], left };
      let best = null;
      merged.forEach((m, k) => {
        const nx = merged[(k + 1) % merged.length], gap = (k + 1 < merged.length ? nx[0] : nx[0] + TAU) - m[1];
        if (!best || gap > best.gap) best = { gap, a0: nx[0], a1: m[1] };
      });
      return { results: [{ from: list.map((e) => e.id), to: { ...a, a0: normAngle(best.a0), a1: normAngle(best.a1) } }], left };
    }
  }
  // chains of pieces meeting end to end
  const pieces = list.map((e) => ({ e, v: pieceVerts(e) })).filter((p) => p.v);
  const near = (p, q) => Math.abs(p.x - q.x) <= T * 1e3 && Math.abs(p.y - q.y) <= T * 1e3;
  const used = new Set(), results = [];
  for (const start of pieces) {
    if (used.has(start)) continue;
    used.add(start);
    let chain = start.v.map((p) => ({ ...p })), from = [start.e.id];
    for (let grew = true; grew;) {
      grew = false;
      for (const p of pieces) {
        if (used.has(p)) continue;
        const head = chain[0], tail = chain[chain.length - 1], ps = p.v[0], pe = p.v[p.v.length - 1];
        let add = null, atEnd = true;
        if (near(tail, ps)) add = p.v; else if (near(tail, pe)) add = reverseVerts(p.v);
        else if (near(head, pe)) { add = p.v; atEnd = false; } else if (near(head, ps)) { add = reverseVerts(p.v); atEnd = false; }
        if (!add) continue;
        used.add(p); from.push(p.e.id); grew = true;
        if (atEnd) { chain[chain.length - 1].b = 0; chain = [...chain.slice(0, -1), ...add.map((q) => ({ ...q }))]; }
        else chain = [...add.slice(0, -1).map((q) => ({ ...q })), ...chain];
      }
    }
    if (from.length < 2) { left.push(start.e.id); continue; }
    const closed = chain.length > 2 && near(chain[0], chain[chain.length - 1]);
    if (closed) chain.pop();
    const src = start.e;
    results.push({ from, to: { type: 'poly', layer: src.layer, ...colorFields(src), ...looks(src), closed, ...segmentWidths(chain.map((q) => ({ x: q.x, y: q.y, b: q.b || 0, sw: q.sw || 0, ew: q.ew || 0 })), closed) } });
  }
  return { results, left };
}

// ---------------------------------------------------------------------------
// Stretch (STRETCH): the points inside the windows move, the rest stay

/** The bulge that keeps an arc's height (sagitta) when its chord changes from c0 to c1, as AutoCAD stretches arcs. */
function keepSagitta(b, c0, c1) {
  if (!(Math.abs(b) > 1e-12) || !(c1 > EPS)) return b;
  return (b * c0 / 2) * 2 / c1;   // sagitta h = b·c/2 → new bulge = 2h / c1
}

/**
 * e stretched by (dx, dy): what `inside(point)` says is in the window moves. → a new entity, or null when nothing in it
 * moves. Lines and polylines move their ends / vertices (arc segments keep their height); dimensions their points;
 * circles, ellipses, text, points and block references move whole when their center or insertion point is inside.
 */
export function stretchEntity(e, inside, dx, dy) {
  const mv = (p) => ({ x: p.x + dx, y: p.y + dy });
  switch (e.type) {
    case 'xline': case 'ray': return inside(e) ? { ...e, ...mv(e) } : null;   // its point in the window: the whole line moves (DR.6)
    case 'line': {
      const a = inside({ x: e.x1, y: e.y1 }), b = inside({ x: e.x2, y: e.y2 });
      if (!a && !b) return null;
      return { ...e, ...(a ? { x1: e.x1 + dx, y1: e.y1 + dy } : {}), ...(b ? { x2: e.x2 + dx, y2: e.y2 + dy } : {}) };
    }
    case 'poly': {
      const n = e.pts.length, hit = e.pts.map((p) => inside(p));
      if (!hit.some(Boolean)) return null;
      const pts = e.pts.map((p, i) => (hit[i] ? { ...p, ...mv(p) } : { ...p }));
      const segs = e.closed ? n : n - 1;
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % n;
        if (hit[i] !== hit[j] && Math.abs(e.pts[i].b || 0) > 1e-12) pts[i].b = keepSagitta(e.pts[i].b, dist(e.pts[i], e.pts[j]), dist(pts[i], pts[j]));
      }
      return { ...e, pts, ...(e.frame ? { frame: e.frame.map((p) => (hit.every(Boolean) || inside(p) ? { ...p, ...mv(p) } : p)) } : {}) };
    }
    case 'arc': {
      const c = { x: e.cx, y: e.cy }, s = polar(c, e.a0, e.r), t = polar(c, e.a1, e.r);
      const a = inside(s), b = inside(t);
      if (!a && !b) return inside(c) ? txEntity(e, mTranslate(dx, dy)) : null;
      if (a && b) return txEntity(e, mTranslate(dx, dy));
      const sweep = normAngle(e.a1 - e.a0) || TAU;
      const b0 = Math.tan(sweep / 4), s1 = a ? mv(s) : s, t1 = b ? mv(t) : t;
      const nb = keepSagitta(b0, dist(s, t), dist(s1, t1));
      if (dist(s1, t1) <= EPS) return null;
      const g = bulgeArc(s1, t1, nb);
      return { ...e, cx: g.cx, cy: g.cy, r: g.r, a0: normAngle(g.a0), a1: normAngle(g.a1) };
    }
    case 'circle': case 'ellipse': return inside({ x: e.cx, y: e.cy }) ? txEntity(e, mTranslate(dx, dy)) : null;
    case 'text': case 'point': case 'insert': case 'tolerance': return inside({ x: e.x, y: e.y }) ? txEntity(e, mTranslate(dx, dy)) : null;
    case 'mleader': {
      if (Array.isArray(e.more) && e.more.length) return leaderStretchMore(e, inside, mv);   // ORS.15: several leader lines
      const hit = e.pts.map((p) => inside(p));
      return hit.some(Boolean) ? { ...e, pts: e.pts.map((p, i) => (hit[i] ? mv(p) : p)) } : null;
    }
    case 'dim': {
      const keys = ['p1', 'p2', 'c', 'loc', 'tp'].filter((k) => e[k] && inside(e[k]));   // tp: text put by hand (dimtext-grip.js)
      if (!keys.length) return null;
      const out = { ...e };
      delete out.block;   // drawn again from its new points
      for (const k of keys) out[k] = mv(e[k]);
      return out;
    }
    case 'hatch': {
      let any = false;
      const loops = e.loops.map((l) => { const o = l.slice(); for (let i = 0; i + 1 < l.length; i += 2) if (inside({ x: l[i], y: l[i + 1] })) { o[i] += dx; o[i + 1] += dy; any = true; } return o; });
      return any ? { ...e, loops } : null;
    }
    default: return null;
  }
}

// ---------------------------------------------------------------------------
// Area and perimeter (AREA, MEASUREGEOM)

/** Signed area of a closed run of points (counter-clockwise positive) and its perimeter, closing segment included. */
export function polygonMeasure(pts) {
  let a = 0, p = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const u = pts[i], v = pts[(i + 1) % n];
    a += u.x * v.y - v.x * u.y;
    p += dist(u, v);
  }
  return { area: a / 2, perimeter: pts.length >= 2 ? p : 0 };
}

/** Signed area enclosed by a polyline (closed or not: an open one is closed by a straight line, as AutoCAD's AREA does). */
function polyMeasure(e) {
  const v = e.pts, n = v.length;
  let a = 0, len = 0;
  for (let i = 0; i < n; i++) {
    const u = v[i], w = v[(i + 1) % n];
    a += u.x * w.y - w.x * u.y;
    const last = i === n - 1;
    const b = last && !e.closed ? 0 : (u.b || 0);
    const c = dist(u, w);
    if (Math.abs(b) > 1e-12 && c > EPS) {
      const th = 4 * Math.atan(Math.abs(b)), r = c / (2 * Math.sin(th / 2));
      a += Math.sign(b) * r * r * (th - Math.sin(th));            // ×2, like the shoelace terms
      if (!last || e.closed) len += r * th;
    } else if (!last || e.closed) len += c;
  }
  return { area: Math.abs(a / 2), length: len };
}

/**
 * Area and perimeter of an object: { area, perimeter, kind } where kind is 'circle' (perimeter = circumference),
 * 'closed' or 'open' (an open polyline: area as if closed, perimeter = its length). null = it has no area.
 */
export function entityArea(e) {
  switch (e.type) {
    case 'circle': return { area: Math.PI * e.r * e.r, perimeter: TAU * e.r, kind: 'circle' };
    case 'ellipse': {
      const a = Math.hypot(e.mx, e.my), b = a * e.ratio;
      if (e.t1 - e.t0 >= TAU - EPS || Math.abs(normAngle(e.t1 - e.t0)) < EPS) {
        const h = ((a - b) / (a + b)) ** 2;
        return { area: Math.PI * a * b, perimeter: Math.PI * (a + b) * (1 + 3 * h / (10 + Math.sqrt(4 - 3 * h))), kind: 'closed' };
      }
      const pts = ellipsePoints(e, 720), m = polygonMeasure(pts);
      let len = 0;
      for (let i = 0; i + 1 < pts.length; i++) len += dist(pts[i], pts[i + 1]);
      return { area: Math.abs(m.area), perimeter: len, kind: 'open' };
    }
    case 'poly': {
      if (e.pts.length < 2) return null;
      const m = polyMeasure(e);
      return { area: m.area, perimeter: m.length, kind: e.closed ? 'closed' : 'open' };
    }
    case 'hatch': {
      // even-odd: a loop inside an odd number of others is a hole
      const rings = e.loops.map((l) => { const pts = []; for (let i = 0; i + 1 < l.length; i += 2) pts.push({ x: l[i], y: l[i + 1] }); return pts; }).filter((r) => r.length >= 3);
      if (!rings.length) return null;
      let area = 0, perimeter = 0;
      rings.forEach((r, i) => {
        const m = polygonMeasure(r);
        const depth = rings.filter((o, j) => j !== i && pointInPoly(r[0], o)).length;
        area += (depth % 2 ? -1 : 1) * Math.abs(m.area);
        perimeter += m.perimeter;
      });
      return { area: Math.abs(area), perimeter, kind: 'closed' };
    }
    default: return null;
  }
}

// ---------------------------------------------------------------------------
// Corners: FILLET and CHAMFER on two objects, on two segments of one polyline, or on every corner of a polyline.
// Results are { ok: true, edits: [entity with id], add: [new entities] } or { ok: false, error } where error is
// 'type' (not a line/arc/circle/polyline; chamfer: not a straight piece), 'same', 'parallel', 'collinear',
// 'large' (radius / distance does not fit), 'none' (nothing of that size fits, or they never meet),
// 'middle' (a cut would land in the middle of a polyline), 'angle' (chamfer angle does not close the corner).

const unit = (dx, dy) => { const l = Math.hypot(dx, dy); return l > 0 ? { x: dx / l, y: dy / l } : null; };
const dot = (a, b) => a.x * b.x + a.y * b.y;

/** What a pick on e is, for a corner: { e, seg, prim, pick }. seg = the polyline segment nearest the pick. */
export function cornerTarget(e, pick) {
  if (!e || !pick) return null;
  if (e.type === 'line') return dist({ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }) > EPS ? { e, seg: null, prim: prims(e)[0], pick } : null;
  if (e.type === 'arc' || e.type === 'circle') return e.r > EPS ? { e, seg: null, prim: prims(e)[0], pick } : null;
  if (e.type === 'poly') {
    let best = null, bd = Infinity;
    for (const p of polyPrims(e)) { if (primLength(p) <= EPS) continue; const d = distToPrim(p, pick); if (d < bd) { bd = d; best = p; } }
    return best ? { e, seg: best.seg, prim: best, pick } : null;
  }
  return null;
}

/**
 * Move one end of a target's piece to T, keeping the part that runs from T in the direction `keep`
 * (a unit vector for straight pieces; 'ccw' | 'cw' for arcs). A circle is never cut. → { e } | { error }.
 */
function cutTarget(t, T, keep, e = t.e) {
  if (e.type === 'circle') return { e };
  const p = t.prim;
  let end;                                  // which end of the primitive T replaces: 'start' (x1 / a0) or 'end'
  if (p.k === 'L') {
    const ds = (p.x1 - T.x) * keep.x + (p.y1 - T.y) * keep.y, de = (p.x2 - T.x) * keep.x + (p.y2 - T.y) * keep.y;
    if (Math.max(ds, de) <= 1e-9 * Math.max(1, primLength(p))) return { error: 'large' };
    end = de >= ds ? 'start' : 'end';
  } else {
    const a = Math.atan2(T.y - p.cy, T.x - p.cx);
    end = keep === 'ccw' ? 'start' : 'end';
    if (onSweep(a, p.a0, p.a1, 1e-9)) {
      if ((end === 'start' ? normAngle(p.a1 - a) : normAngle(a - p.a0)) < 1e-9) return { error: 'large' };
    } else {
      const toStart = normAngle(p.a0 - a), toEnd = normAngle(a - p.a1);   // an extension grows the nearer end
      if (end === 'start' ? toStart > toEnd : toEnd > toStart) return { error: 'large' };
    }
  }
  if (e.type === 'line') return { e: end === 'start' ? { ...e, x1: T.x, y1: T.y } : { ...e, x2: T.x, y2: T.y } };
  if (e.type === 'arc') { const a = normAngle(Math.atan2(T.y - e.cy, T.x - e.cx)); return { e: end === 'start' ? { ...e, a0: a } : { ...e, a1: a } }; }
  if (e.type !== 'poly') return { error: 'type' };
  // a polyline segment i runs from vertex i (P) to vertex i+1 (Q); a reversed arc primitive starts at Q
  const n = e.pts.length, i = t.seg, segs = e.closed ? n : n - 1;
  const atStart = p.k === 'L' || !p.rev ? end === 'start' : end === 'end';   // T replaces P (else Q)
  if (e.closed || (atStart ? i !== 0 : i !== segs - 1)) return { error: 'middle' };
  const pts = e.pts.map((v) => ({ ...v }));
  const k = atStart ? i : i + 1;
  pts[k] = { ...pts[k], x: T.x, y: T.y };
  if (p.k === 'A') {
    const a = Math.atan2(T.y - p.cy, T.x - p.cx);
    const a0 = end === 'start' ? a : p.a0, a1 = end === 'end' ? a : p.a1;
    pts[i].b = Math.tan(normAngle(a1 - a0) / 4) * (p.rev ? -1 : 1);
    taperOn(e, pts, i, atStart, normAngle(a1 - a0) / (normAngle(p.a1 - p.a0) || TAU));
  } else taperOn(e, pts, i, atStart, dist(pts[i], pts[i + 1]) / dist(e.pts[i], e.pts[i + 1]));
  return { e: { ...uncurved(e), pts } };
}

/** Corner of two straight pieces at x, along the unit rays ua and ub: fillet points for radius r. */
function llFillet(x, ua, ub, r) {
  const half = Math.acos(Math.max(-1, Math.min(1, dot(ua, ub)))) / 2;
  if (half < 1e-9 || half > Math.PI / 2 - 1e-9) return null;
  const t = r / Math.tan(half);
  const bis = unit(ua.x + ub.x, ua.y + ub.y);
  return { t, a: polar(x, Math.atan2(ua.y, ua.x), t), b: polar(x, Math.atan2(ub.y, ub.x), t), c: { x: x.x + bis.x * r / Math.sin(half), y: x.y + bis.y * r / Math.sin(half) } };
}

/** The arc of circle c (radius r) between a and b, the short way round. */
function cornerArc(c, r, a, b, like) {
  let a0 = Math.atan2(a.y - c.y, a.x - c.x), a1 = Math.atan2(b.y - c.y, b.x - c.x);
  if (normAngle(a1 - a0) > Math.PI) [a0, a1] = [a1, a0];
  return { type: 'arc', ...like, cx: c.x, cy: c.y, r, a0: normAngle(a0), a1: normAngle(a1) };
}

/** The ray from corner x along a straight piece toward the part its pick keeps: { u, reach }. */
function keepRay(p, x, pick) {
  const ends = [{ x: p.x1, y: p.y1 }, { x: p.x2, y: p.y2 }].sort((u, v) => dist(v, x) - dist(u, x));
  const far = ends[0], u0 = unit(far.x - x.x, far.y - x.y);
  if (!u0) return null;
  if ((pick.x - x.x) * u0.x + (pick.y - x.y) * u0.y >= 0 || dist(ends[1], x) <= EPS) return { u: u0, reach: dist(far, x) };
  return { u: unit(ends[1].x - x.x, ends[1].y - x.y), reach: dist(ends[1], x) };
}

const straight = (p) => p.k === 'L';
const lineDir = (p) => unit(p.x2 - p.x1, p.y2 - p.y1);

/** Two targets on one polyline: the vertex between adjacent segments, or null. */
function sharedVertex(A, B) {
  const n = A.e.pts.length, segs = A.e.closed ? n : n - 1, i = A.seg, j = B.seg;
  if (segs < 2) return null;
  if ((i + 1) % n === j && (A.e.closed || i + 1 < n - 1)) return { k: j, inSeg: i, outSeg: j };
  if ((j + 1) % n === i && (A.e.closed || j + 1 < n - 1)) return { k: i, inSeg: j, outSeg: i };
  return null;
}

/** Replace vertex k of a polyline by the corner points a (bulge b toward the next) and b. */
function spliceCorner(e, k, a, bulge, b) {
  const pts = e.pts.map((v) => ({ ...v })), n = pts.length, i = (k - 1 + n) % n, p = e.pts[i], x = e.pts[k], q = e.pts[(k + 1) % n];
  const into = partWidths(e, p, 0, dist(p, a) / (dist(p, x) || 1)), on = partWidths(e, x, dist(x, b) / (dist(x, q) || 1));   // the corner piece goes from the width where one segment now ends to the one where the other begins
  Object.assign(pts[i], into);
  pts.splice(k, 1, { x: a.x, y: a.y, b: bulge, ...(into ? { sw: into.ew, ew: on.sw } : {}) }, { x: b.x, y: b.y, b: pts[k].b || 0, ...on });
  return { ...uncurved(e), pts: dedupe(pts, e.closed) };
}

/** Drop vertices on top of the one before (zero-length segments a corner can leave). */
function dedupe(pts, closed) {
  const out = [];
  for (const v of pts) {
    const last = out[out.length - 1];
    if (last && dist(last, v) <= 1e-9) { last.b = v.b || 0; for (const k of ['sw', 'ew']) if (v[k] === undefined) delete last[k]; else last[k] = v[k]; continue; }
    out.push(v);
  }
  if (closed && out.length > 1 && dist(out[0], out[out.length - 1]) <= 1e-9) out.pop();
  return out;
}

/** The vertex corner of two adjacent straight segments of one polyline: { x, ua, ub, la, lb, turn }. */
function vertexCorner(e, k, inSeg, outSeg) {
  const n = e.pts.length, v = e.pts[k], pin = e.pts[inSeg], pout = e.pts[(outSeg + 1) % n];
  const ua = unit(pin.x - v.x, pin.y - v.y), ub = unit(pout.x - v.x, pout.y - v.y);
  if (!ua || !ub) return null;
  return { x: { x: v.x, y: v.y }, ua, ub, la: dist(pin, v), lb: dist(pout, v), turn: Math.sign(-ua.x * ub.y + ua.y * ub.x) };
}

const layerOf = (a, b, current) => (a.layer === b.layer && (a.color ?? null) === (b.color ?? null) ? { layer: a.layer, ...colorFields(a) } : { layer: current?.layer ?? a.layer, ...colorFields(current) });

/**
 * FILLET between two picked targets with radius r. `trim` false leaves the objects as they are.
 * Lines that are parallel get a half circle across the gap, at the end of the first line nearest its pick.
 */
export function filletPair(A, B, r, { trim = true, current = null } = {}) {
  if (!A || !B) return { ok: false, error: 'type' };
  const like = layerOf(A.e, B.e, current);
  if (A.e === B.e || (A.e.id != null && A.e.id === B.e.id)) {
    if (A.e.type !== 'poly' || A.seg === B.seg) return { ok: false, error: 'same' };
    const sv = sharedVertex(A, B);
    if (!sv) return cutBoth(A, B, null, null, { same: true });
    if (!straight(polyPrims(A.e)[sv.inSeg]) || !straight(polyPrims(A.e)[sv.outSeg])) return { ok: false, error: 'type' };
    const vc = vertexCorner(A.e, sv.k, sv.inSeg, sv.outSeg);
    if (!vc) return { ok: false, error: 'none' };
    if (r <= EPS) return { ok: true, edits: [], add: [] };      // already a sharp corner
    const f = llFillet(vc.x, vc.ua, vc.ub, r);
    if (!f) return { ok: false, error: 'collinear' };
    if (f.t > vc.la + 1e-9 || f.t > vc.lb + 1e-9) return { ok: false, error: 'large' };
    const sweep = Math.PI - 2 * Math.acos(Math.max(-1, Math.min(1, dot(vc.ua, vc.ub)))) / 2;
    return { ok: true, edits: [spliceCorner(A.e, sv.k, f.a, Math.tan(sweep / 4) * vc.turn, f.b)], add: [] };
  }
  const pa = A.prim, pb = B.prim;
  if (straight(pa) && straight(pb)) {
    const x = intersect(pa, pb, true, true)[0];
    if (!x) {
      // parallel lines: a half circle across the gap
      const ua = lineDir(pa), ub = lineDir(pb);
      const E = [{ x: pa.x1, y: pa.y1 }, { x: pa.x2, y: pa.y2 }].sort((u, v) => dist(u, A.pick) - dist(v, A.pick))[0];
      const s = (E.x - pb.x1) * ub.x + (E.y - pb.y1) * ub.y, F = { x: pb.x1 + ub.x * s, y: pb.y1 + ub.y * s };
      const gap = dist(E, F);
      if (gap <= 1e-9 * Math.max(1, primLength(pa))) return { ok: false, error: 'collinear' };
      const other = dist(E, { x: pa.x1, y: pa.y1 }) < dist(E, { x: pa.x2, y: pa.y2 }) ? { x: pa.x2, y: pa.y2 } : { x: pa.x1, y: pa.y1 };
      const k = unit(other.x - E.x, other.y - E.y) || ua;
      const M = { x: (E.x + F.x) / 2, y: (E.y + F.y) / 2 }, rr = gap / 2;
      const aE = Math.atan2(E.y - M.y, E.x - M.x), aF = Math.atan2(F.y - M.y, F.x - M.x);
      const ccwFromE = (E.x - M.x) * -k.y - (E.y - M.y) * -k.x > 0;   // turning CCW from E reaches the outward side first
      const arc = { type: 'arc', ...like, cx: M.x, cy: M.y, r: rr, a0: normAngle(ccwFromE ? aE : aF), a1: normAngle(ccwFromE ? aF : aE) };
      return { ...cutBoth(A, B, [E, k], [F, k], { trim, add: [arc] }), semicircle: true };
    }
    const ra = keepRay(pa, x, A.pick), rb = keepRay(pb, x, B.pick);
    if (!ra || !rb) return { ok: false, error: 'none' };
    if (r <= EPS) return cutBoth(A, B, [x, ra.u], [x, rb.u], { trim, add: [] });
    const f = llFillet(x, ra.u, rb.u, r);
    if (!f) return { ok: false, error: 'collinear' };
    if (f.t >= ra.reach - 1e-9 || f.t >= rb.reach - 1e-9) return { ok: false, error: 'large' };
    return cutBoth(A, B, [f.a, ra.u], [f.b, rb.u], { trim, add: [cornerArc(f.c, r, f.a, f.b, like)] });
  }
  // a line, arc or circle with an arc or circle
  const full = (p) => ({ k: 'A', cx: p.cx, cy: p.cy, r: p.r, a0: 0, a1: TAU, full: true });
  const inf = (p) => (straight(p) ? p : full(p));
  if (r <= EPS) {
    let best = null;
    for (const x of intersect(inf(pa), inf(pb), true, true)) { const s = dist(x, A.pick) + dist(x, B.pick); if (!best || s < best.s) best = { s, x }; }
    if (!best) return { ok: false, error: 'none' };
    return cutBoth(A, B, [best.x, sharpKeep(pa, best.x, A.pick)], [best.x, sharpKeep(pb, best.x, B.pick)], { trim, add: [] });
  }
  const offsets = (p) => {
    if (straight(p)) {
      const u = lineDir(p), n = { x: -u.y * r, y: u.x * r };
      return [1, -1].map((s) => ({ k: 'L', x1: p.x1 + n.x * s, y1: p.y1 + n.y * s, x2: p.x2 + n.x * s, y2: p.y2 + n.y * s }));
    }
    return [p.r + r, p.r - r].filter((R) => R > EPS).map((R) => ({ ...full(p), r: R }));
  };
  const touch = (p, c) => {
    if (straight(p)) { const t = primParam(p, c, false); return primPoint(p, t); }
    const u = unit(c.x - p.cx, c.y - p.cy);
    return u ? { x: p.cx + u.x * p.r, y: p.cy + u.y * p.r } : null;
  };
  let best = null;
  for (const oa of offsets(pa)) for (const ob of offsets(pb)) for (const c of intersect(oa, ob, true, true)) {
    const ta = touch(pa, c), tb = touch(pb, c);
    if (!ta || !tb || dist(ta, tb) <= 1e-9) continue;
    const s = dist(ta, A.pick) + dist(tb, B.pick);
    if (!best || s < best.s) best = { s, c, ta, tb };
  }
  if (!best) return { ok: false, error: 'none' };
  const away = (p, at, to) => {   // the original runs away from the fillet arc at its tangent point
    if (straight(p)) { const u = lineDir(p), s = dot(u, { x: to.x - at.x, y: to.y - at.y }); return s > 0 ? { x: -u.x, y: -u.y } : u; }
    const a = Math.atan2(at.y - p.cy, at.x - p.cx);
    return (to.x - at.x) * -Math.sin(a) + (to.y - at.y) * Math.cos(a) > 0 ? 'cw' : 'ccw';
  };
  return cutBoth(A, B, [best.ta, away(pa, best.ta, best.tb)], [best.tb, away(pb, best.tb, best.ta)], { trim, add: [cornerArc(best.c, r, best.ta, best.tb, like)] });
}

/** For a sharp corner on a curve: which way from x the picked part lies. */
function sharpKeep(p, x, pick) {
  if (straight(p)) { const u = lineDir(p); return dot(u, { x: pick.x - x.x, y: pick.y - x.y }) >= 0 ? u : { x: -u.x, y: -u.y }; }
  const a = Math.atan2(x.y - p.cy, x.x - p.cx), ap = Math.atan2(pick.y - p.cy, pick.x - p.cx);
  if (onSweep(a, p.a0, p.a1, 1e-9) && !p.full) return normAngle(ap - p.a0) <= normAngle(a - p.a0) ? 'cw' : 'ccw';
  if (p.full) return normAngle(ap - a) <= Math.PI ? 'ccw' : 'cw';
  return normAngle(p.a0 - a) <= normAngle(a - p.a1) ? 'ccw' : 'cw';   // off the arc: keep all of it
}

/** Cut both targets ([point, keep] each; null = leave it) and collect the edits. Two cuts on one polyline chain. */
function cutBoth(A, B, ca, cb, { trim = true, add = [], same = false } = {}) {
  if (same && (!ca || !cb)) return { ok: false, error: 'middle' };
  if (!trim) return { ok: true, edits: [], add };
  const ra = ca ? cutTarget(A, ca[0], ca[1]) : { e: A.e };
  if (ra.error) return { ok: false, error: ra.error };
  const rb = cb ? cutTarget(B, cb[0], cb[1], same ? ra.e : B.e) : { e: B.e };
  if (rb.error) return { ok: false, error: rb.error };
  const edits = same ? [rb.e] : [ra.e, rb.e].filter((e, i) => e !== [A.e, B.e][i]);
  return { ok: true, edits, add };
}

/** The chamfer cut on each side of a corner: { da, db } from distances, or from a length and an angle. */
function chamferCuts(spec, ua, ub) {
  if (spec.method === 'A') {
    const theta = Math.acos(Math.max(-1, Math.min(1, dot(ua, ub)))), al = spec.ang || 0;
    if (!(spec.len > EPS)) return { da: 0, db: 0 };
    if (!(al > 1e-9) || theta + al >= Math.PI - 1e-9) return null;
    return { da: spec.len, db: spec.len * Math.sin(al) / Math.sin(theta + al) };
  }
  return { da: Math.max(0, spec.d1 || 0), db: Math.max(0, spec.d2 ?? spec.d1 ?? 0) };
}

/**
 * CHAMFER between two picked straight pieces. spec { method: 'D' | 'A', d1, d2, len, ang (radians) }:
 * d1 is cut from the first piece, d2 from the second; or len from the first at ang to it.
 */
export function chamferPair(A, B, spec, { trim = true, current = null } = {}) {
  if (!A || !B) return { ok: false, error: 'type' };
  if (!straight(A.prim) || !straight(B.prim)) return { ok: false, error: 'type' };
  const like = layerOf(A.e, B.e, current);
  if (A.e === B.e || (A.e.id != null && A.e.id === B.e.id)) {
    if (A.e.type !== 'poly' || A.seg === B.seg) return { ok: false, error: 'same' };
    const sv = sharedVertex(A, B);
    if (!sv) return { ok: false, error: 'middle' };
    // the first pick's segment takes the first distance
    const vc = vertexCorner(A.e, sv.k, sv.inSeg, sv.outSeg);
    if (!vc) return { ok: false, error: 'none' };
    const firstIn = A.seg === sv.inSeg;
    const cuts = chamferCuts(spec, firstIn ? vc.ua : vc.ub, firstIn ? vc.ub : vc.ua);
    if (!cuts) return { ok: false, error: 'angle' };
    const dIn = firstIn ? cuts.da : cuts.db, dOut = firstIn ? cuts.db : cuts.da;
    if (Math.abs(dot(vc.ua, vc.ub)) > 1 - 1e-12) return { ok: false, error: 'collinear' };
    if (dIn > vc.la + 1e-9 || dOut > vc.lb + 1e-9) return { ok: false, error: 'large' };
    if (dIn <= EPS && dOut <= EPS) return { ok: true, edits: [], add: [] };
    return { ok: true, edits: [spliceCorner(A.e, sv.k, polar(vc.x, Math.atan2(vc.ua.y, vc.ua.x), dIn), 0, polar(vc.x, Math.atan2(vc.ub.y, vc.ub.x), dOut))], add: [] };
  }
  const x = intersect(A.prim, B.prim, true, true)[0];
  if (!x) return { ok: false, error: 'parallel' };
  const ra = keepRay(A.prim, x, A.pick), rb = keepRay(B.prim, x, B.pick);
  if (!ra || !rb) return { ok: false, error: 'none' };
  if (Math.abs(dot(ra.u, rb.u)) > 1 - 1e-12) return { ok: false, error: 'collinear' };
  const cuts = chamferCuts(spec, ra.u, rb.u);
  if (!cuts) return { ok: false, error: 'angle' };
  if (cuts.da > ra.reach + 1e-9 || cuts.db > rb.reach + 1e-9) return { ok: false, error: 'large' };
  const pa = polar(x, Math.atan2(ra.u.y, ra.u.x), cuts.da), pb = polar(x, Math.atan2(rb.u.y, rb.u.x), cuts.db);
  const add = dist(pa, pb) > EPS ? [{ type: 'line', ...like, x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y }] : [];
  return cutBoth(A, B, [pa, ra.u], [pb, rb.u], { trim, add });
}

/** Undo the fillet arcs a polyline already has (an arc segment tangent to the straight segments on both sides). */
function unfilletPoly(e) {
  const v = e.pts, n = v.length, closed = e.closed;
  if (n < 4) return { e, n: 0 };
  const dir = (p, q) => Math.atan2(q.y - p.y, q.x - p.x);
  const same = (a, b) => { const d = normAngle(a - b); return d < 1e-6 || d > TAU - 1e-6; };
  const drop = new Set(), at = new Map();
  for (let k = 0; k < n; k++) {
    const b = v[k].b || 0;
    if (Math.abs(b) < 1e-12) continue;
    const pk = (k - 1 + n) % n, k1 = (k + 1) % n, k2 = (k + 2) % n;
    if (!closed && (k < 1 || k + 2 > n - 1)) continue;
    if (Math.abs(v[pk].b || 0) > 1e-12 || Math.abs(v[k1].b || 0) > 1e-12 || drop.has(k) || drop.has(k1) || at.has(k1)) continue;
    const chord = dir(v[k], v[k1]), th = 4 * Math.atan(b);
    if (!same(dir(v[pk], v[k]), chord - th / 2) || !same(dir(v[k1], v[k2]), chord + th / 2)) continue;
    const x = intersect({ k: 'L', x1: v[pk].x, y1: v[pk].y, x2: v[k].x, y2: v[k].y }, { k: 'L', x1: v[k1].x, y1: v[k1].y, x2: v[k2].x, y2: v[k2].y }, true, true)[0];
    if (!x) continue;
    at.set(k, x); drop.add(k1);
  }
  if (!at.size) return { e, n: 0 };
  const pts = [];
  v.forEach((p, k) => {
    if (drop.has(k)) return;
    // the segment that starts here, as it was, and how far it now reaches past its two ends: a taper goes on to the corner
    const x = at.get(k), s = x ? (k + 1) % n : k, z = (s + 1) % n, to = at.get(z), L = dist(v[s], v[z]) || 1;
    const w = x || to ? partWidths(e, v[s], x ? -dist(x, v[s]) / L : 0, to ? 1 + dist(v[z], to) / L : 1) : null;
    pts.push({ ...(x ? { x: x.x, y: x.y, b: 0 } : p), ...(w ? { sw: Math.max(0, w.sw), ew: Math.max(0, w.ew) } : {}) });
  });
  return { e: { ...e, pts }, n: at.size };
}

/**
 * Every corner of a polyline where two straight segments meet: kind 'fillet' (spec = radius; old fillet arcs
 * are taken out first, so a new radius replaces them) or 'chamfer' (spec as chamferPair; the incoming segment
 * takes the first distance). → { e, done, short, arcs } — short = corners whose segments were too short.
 */
export function polyCorners(e, kind, spec) {
  let src = e, removed = 0;
  if (kind === 'fillet') ({ e: src, n: removed } = unfilletPoly(e));
  const v = src.pts, n = v.length, closed = src.closed;
  const segs = closed ? n : n - 1;
  const isLine = (i) => Math.abs(v[i].b || 0) < 1e-12;
  const used = new Array(Math.max(segs, 0)).fill(0);
  const segLen = (i) => dist(v[i], v[(i + 1) % n]);
  const repl = new Map();
  let short = 0, arcs = 0;
  for (let k = closed ? 0 : 1; k < (closed ? n : n - 1); k++) {
    const i = (k - 1 + n) % n;
    if (!isLine(i) || !isLine(k)) { arcs++; continue; }
    const vc = vertexCorner(src, k, i, k);
    if (!vc || Math.abs(dot(vc.ua, vc.ub)) > 1 - 1e-12) continue;   // no corner there
    let a, b, bulge = 0;
    if (kind === 'fillet') {
      if (!(spec > EPS)) continue;
      const f = llFillet(vc.x, vc.ua, vc.ub, spec);
      if (!f) continue;
      a = f.a; b = f.b;
      const sweep = Math.PI - Math.acos(Math.max(-1, Math.min(1, dot(vc.ua, vc.ub))));
      bulge = Math.tan(sweep / 4) * vc.turn;
    } else {
      const cuts = chamferCuts(spec, vc.ua, vc.ub);
      if (!cuts) { short++; continue; }
      if (cuts.da <= EPS && cuts.db <= EPS) continue;
      a = polar(vc.x, Math.atan2(vc.ua.y, vc.ua.x), cuts.da); b = polar(vc.x, Math.atan2(vc.ub.y, vc.ub.x), cuts.db);
    }
    const ta = dist(vc.x, a), tb = dist(vc.x, b);
    if (ta > segLen(i) - used[i] + 1e-9 || tb > segLen(k) - used[k] + 1e-9) { short++; continue; }
    used[i] += ta; used[k] += tb;
    repl.set(k, { a, b, bulge });
  }
  if (!repl.size) return { e: removed ? src : e, done: 0, short, arcs, removed };
  const pts = [];
  v.forEach((p, k) => {
    // the widths where a corner piece begins (on the segment before) and where this segment begins and ends now
    const r = repl.get(k), nx = repl.get((k + 1) % n), pr = v[(k - 1 + n) % n], part = (u, z, at) => dist(u, at) / (dist(u, z) || 1);
    const own = partWidths(src, p, r ? part(p, v[(k + 1) % n], r.b) : 0, nx ? part(p, v[(k + 1) % n], nx.a) : 1);
    if (r) pts.push({ x: r.a.x, y: r.a.y, b: r.bulge, ...(own ? { sw: partWidths(src, pr, 0, part(pr, p, r.a)).ew, ew: own.sw } : {}) }, { x: r.b.x, y: r.b.y, b: p.b || 0, ...own });
    else pts.push({ ...p, ...own });
  });
  return { e: { ...uncurved(src), pts: dedupe(pts, closed) }, done: repl.size, short, arcs, removed };
}

/** Explode: a polyline into lines/arcs, an insert into its (transformed) block entities. */
export function explodeEntity(e, blocks) {
  const named = e.bookColor ? { bookColor: e.bookColor } : {};   // FX.860: the color book name goes with the color
  if (e.type === 'poly') {
    return polyPrims(e).map((p) => (p.k === 'L'
      ? { type: 'line', layer: e.layer, color: e.color ?? null, ...named, x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2 }
      : { type: 'arc', layer: e.layer, color: e.color ?? null, ...named, cx: p.cx, cy: p.cy, r: p.r, a0: normAngle(p.a0), a1: normAngle(p.a1) }));
  }
  if (e.type === 'spline') {   // a polyline along the curve (precision 10 per knot span)
    if (!splineValid(e)) return null;
    const pts = splinePolyline(e, 10);
    return pts.length >= 2 ? [{ type: 'poly', layer: e.layer, color: e.color ?? null, ...named, closed: !!e.closed, pts: pts.map((q) => ({ x: q.x, y: q.y, b: 0 })) }] : null;
  }
  if (e.type === 'mleader') return leaderGeometry(e).map((c) => ({ ...c, layer: e.layer, color: e.color ?? null, ...named }));
  if (e.type === 'tolerance') return fcfGeometry(e).map((c) => ({ ...c, layer: e.layer, ...(c.color === 0 ? { color: e.color ?? null, ...named } : { color: c.color }) }));   // MW.1342: lines, arcs, circles and text
  if (e.type === 'insert' || e.type === 'dim') {
    let parts, m = IDENTITY;
    if (e.type === 'insert') {
      const blk = blocks?.get(e.block);
      if (!blk) return null;
      // its visible attributes become plain text with their values
      parts = [...(blk.bp ? bpParts(blk, e.bp) : blk.entities), ...attrTexts(e, blk).map((t) => { const c = { ...t }; delete c.tag; delete c.invisible; return c; })];
      m = insertMatrix(e, blk);
    } else parts = dimParts(e, blocks);
    return parts.map((c) => {
      const t = m === IDENTITY ? { ...c } : txEntity(c, m);
      if (t.layer === '0') t.layer = e.layer;
      if (t.color === 0) { t.color = e.color ?? null; Object.assign(t, named); }
      delete t.id;
      return t;
    });
  }
  return null;
}

const loopArea2 = (l) => { let a = 0; for (let i = 0, n = l.length; i < n; i += 2) { const j = (i + 2) % n; a += l[i] * l[j + 1] - l[j] * l[i + 1]; } return a; };
function loopInside(l, x, y) {
  let c = false;
  for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2) if ((l[i + 1] > y) !== (l[j + 1] > y) && x < (l[j] - l[i]) * (y - l[i + 1]) / (l[j + 1] - l[i + 1]) + l[i]) c = !c;
  return c;
}
/**
 * A fill's loops (flat x,y arrays) turned so that the non-zero rule fills what the even-odd rule fills for this one object:
 * outer loops counter-clockwise, a loop inside one other clockwise, and so on by depth. Fills of several objects can then share
 * one path filled non-zero: where two objects overlap the area stays filled (even-odd cancelled it: SOLIDs that overlap to make
 * one arrow showed holes and seams), while each hatch keeps its own holes.
 * (Contributed by Jordanalexz, PR getcadcraft/cadcraft#14.)
 */
export function nonzeroLoops(loops) {
  const ls = loops.filter((l) => l.length >= 6);
  if (ls.length < 2) return ls.map((l) => (loopArea2(l) < 0 ? reverseLoop(l) : l));
  const box = ls.map((l) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < l.length; i += 2) { a = Math.min(a, l[i]); b = Math.min(b, l[i + 1]); c = Math.max(c, l[i]); d = Math.max(d, l[i + 1]); } return [a, b, c, d]; });
  return ls.map((l, i) => {
    const x = l[0], y = l[1];
    let depth = 0;
    for (let j = 0; j < ls.length; j++) if (j !== i && x >= box[j][0] && x <= box[j][2] && y >= box[j][1] && y <= box[j][3] && loopInside(ls[j], x, y)) depth++;
    const ccw = loopArea2(l) > 0;
    return ccw === (depth % 2 === 0) ? l : reverseLoop(l);
  });
}
function reverseLoop(l) { const r = new Array(l.length); for (let i = 0, n = l.length; i < n; i += 2) { r[n - 2 - i] = l[i]; r[n - 1 - i] = l[i + 1]; } return r; }

/**
 * The outline of a SOLID / TRACE from its four corners as the file lists them ([x, y] each; the 4th may be missing). The
 * format draws them 1, 2, 4, 3; some files hold them in outline order (1, 2, 3, 4) instead, and AutoCAD shows those as the
 * quadrilateral too: a site plan's escape-route dashes and arrows (945 of 1,816 solids) came out as bow ties. So the order
 * that does not cross itself is taken, 1, 2, 4, 3 when both don't.
 */
export function solidOutline(p) {
  const [a, b, c, d] = p;
  if (!c || !d || (d[0] === c[0] && d[1] === c[1])) return [a, b, c || d].filter(Boolean);
  const std = [a, b, d, c];
  const crosses = (q) => segX(q[0], q[1], q[2], q[3]) || segX(q[1], q[2], q[3], q[0]);
  return crosses(std) && !crosses([a, b, c, d]) ? [a, b, c, d] : std;
}
function segX(p, q, r, s) {
  const o = (u, v, w) => Math.sign((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]));
  return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0;
}
