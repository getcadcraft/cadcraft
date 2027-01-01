/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view.js — draws a Doc on two stacked canvases: `base` (the drawing, cached as one Path2D per
 * colour × lineweight and rebuilt only when the drawing changes) and `over` (crosshair, snap marker, rubber
 * band, selection, grips, selection window — redrawn on every pointer move).
 *
 *   const v = new View(baseCanvas, overCanvas, doc);
 *   v.fit();  v.zoomAt(sx, sy, 1.2);  v.panBy(dx, dy);  v.toWorld(sx, sy);  v.toScreen(x, y)
 *   v.pick(world, px) → id | null    v.pickAll(world, px) → [ids] nearest first    v.pickWindow(rect, crossing) → [ids]
 *   v.snap(world, { kinds, base }) → { x, y, kind } | null
 *   v.state = { cursor, snap, preview[], selection:Set, hover, grips[], hotGrip, box, lasso: { pts, mode }, crosshair, track: { rays, acquired, label } }
 *   (preview entities with `ghost: true` draw greyed and dashed: what TRIM / EXTEND will remove or add)
 *
 * In a layout the coordinates are paper units: the sheet is drawn on a desk tone, each viewport
 * shows the model (its cached paths, re-used through a transform and a clip), and the layout's
 * own entities go on top. Each space keeps its own zoom and pan. A sheet looks as AutoCAD shows a layout (SHEET_LOOK,
 * measured on AutoCAD 2027): white paper with a dark edge and a soft shadow on a grey desk, colour 7 black — in the
 * viewports too — whatever the theme; `setSheetBg('')` gives the theme's own sheet back (Settings, drawaids-ui.js).
 *
 * `v.lwDisplay` (status bar LWT, LWDISPLAY; off by default, a drawing brings its own) draws lineweights by lwdisplay.js
 * `lwPixels`: AutoCAD's fixed pixel steps in the model, widened or narrowed by `v.lwScale` (the display scale, percent); paper
 * widths on a sheet (viewports included), which the scale leaves alone; off, every line is 1 px.
 *
 * Colours follow the page theme (html[data-space] paper/model) for the model's background only: ACI 7 is the ink colour (white on a
 * dark screen, black on paper); every other colour is drawn as it is, whatever the background, as AutoCAD draws them.
 */

import { iconPlace, gripPoints, ICON_L } from './ucsicon.js';
import { snapCandidates } from './snapcycle.js';   // MW.1108
import { t } from './i18n.js';
import { limitsOf } from './limits.js';
import { normalizeBg, adaptPalette } from './bgpalette.js';   // PLAN2D.7: the model background colour
import { gridOf, MIN_PX } from './gridspec.js';   // 0.10.1: the drawing's own grid spacing and major interval   // 0.8 D8.2: the grid stays inside the drawing limits
import {
  entityBounds, entityBoundsSteps, validBounds, emptyBounds, growPt, distToEntity, inWindow, snapPoints, prims, primsNear, nonzeroLoops,
  textLayout, ellipsePoints, intersect, grips as entityGrips, viewportCorners, viewportMatrix, dimParts, FONT_EM, fontEm, TAU,
  UNBOUNDED, clipInfinite, insertMatrix, mApply, pointInPoly, mMul, txPrim, blockChildBoxes, attrTexts,
  centreCue,
} from './geom.js';
import { solidSnaps } from './dims-solid.js';   // MW.1528
import { resolveColor, aciHex } from './doc.js';
import { namedDoc, namedEntities } from './stb.js';   // MW.849
import { placeText, NO_KERNING } from './mtext-draw.js';
import { familyOf, setFontMeasure, setInkMeasure } from './font.js';
import { resolveLw } from './linetypes.js';
import { frameMode, flatten } from './wipeout.js';   // MW.337
import { walkSteps, frozenSet, frozenKey, vpLtScale, polyWide, polyBands } from './walk.js';
import { restMode, restAlpha, insideKey } from './inside-rest.js';   // MW.90: what the rest looks like while you work inside
import { leaderGeometry } from './leader.js';
import { fcfGeometry } from './fcf.js';   // MW.1342
import { lwPixels, lwWidest } from './lwdisplay.js';
import { paneRects, paneAt, paneCount, clampSplit } from './panes.js';
import { drawPictures, paintsMetafiles } from './pictures.js';
import { adjOfViewport, paintFn, pictureThrough } from './viewport-adjust.js';   // MW.87
import { adjustKey } from './picture-adjust.js';
import { wireOf, planBoxOf, loadReader, readerReady, onReader, wireBoxPrims } from './acis-plan.js';   // sg-2323: plan wireframe of kept solids / meshes
import { dynGrips } from './dyngrips.js';
import { handleColor } from './handlecolor.js';   // 0.15 VX.3: grips and outline in the layer color
import { highlightColors, haloStrokes, selectionStrokes, hoverFill, selectionFill, fillHatches, gripUnder } from './highlight.js';   // Settings › Highlight
import { shiftFill, paintGradient } from './hatch-gradient.js';   // ORS.7: gradient fills
import { viewportOutline } from './vpclip.js';   // ORS.16: clipped viewports
import { docUsesFx, maskedOut, selectionClips } from './fx-cad.js';   // VX.6: blend modes and clipping masks
import { is3dViewport } from './viewport3d.js';   // MW.504: a viewport that shows the 3D solids
import { paint3d } from './viewport3d-screen.js';
import { BoxGrid } from './pointer-perf.js';
import { fillDist, isFilled } from './fillmode.js';   // ORS2.6
import { hatchLines, hatchFamilies } from './hatch.js';
import { runNow, runSliced, ticker } from './slices.js';   // 0.11 PERF.9: the picture built in slices (prepareCache)
import { affineMul as mul } from './geom-vec.js';   // shared helpers (0.11 PERF.74; tools/perf/util-copies.mjs)
import { RunList, BlockForms, RefPainter, lodLevel, dotFor, joinParts } from './blockforms.js';   // the picture's batches; blocks built once and drawn by reference
import { GlPaint, safeGraphics, setSafeGraphics, graphicsChoice } from './glpaint.js';
if (typeof window !== 'undefined') window.ccSetSafeGraphics = setSafeGraphics;   // FX.982: About's "Safe graphics" switch   // the picture's lines and fills drawn by the graphics card (WebGL2), where there is one

const SNAP_PRIORITY = { end: 0, int: 0, mid: 1, cen: 1, gcen: 1, quad: 2, node: 0, ins: 1, perp: 2, tan: 2, near: 9, origin: 0 };
/** Cursor sizes (Settings → Cursor): crosshair arm, pick box side and pick tolerance, in screen px. `full` (0.8 D8.14,
 *  AutoCAD's CURSORSIZE 100): the crosshair runs edge to edge across the pane, also while nothing is running, to check what lines up. */
/** A pattern hatch's lines are picked this near the pointer (px), AutoCAD's default PICKBOX: a hatch's lines are a few pixels apart,
 *  and the pick box of other objects (CURSOR_SIZES pick, 6 px) reached a line from most points between them. */
export const HATCH_PICK_PX = 3;
export const CURSOR_SIZES = { small: { arm: 20, box: 7, pick: 5 }, medium: { arm: 40, box: 9, pick: 6 }, large: { arm: 90, box: 13, pick: 8 }, full: { arm: 0, box: 9, pick: 6, full: true } };
/** Drawing text: a Helvetica-metric face, the same one plotted PDFs use. */
export const DRAWING_FONT = 'Helvetica, Arial, "Liberation Sans", sans-serif';
/** Other typefaces (0.9 FX.92): the width of a string in one, measured on a canvas at 1000 px so the answer is 1/1000 em. */
let measureCtx = null;
setFontMeasure((family, str, bold = false) => {
  try {
    measureCtx ??= (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas')).getContext('2d');
    measureCtx.font = (bold ? 'bold ' : '') + '1000px ' + family;
    measureCtx.fontKerning = NO_KERNING;   // as the text is drawn (mtext-draw.js)
    return measureCtx.measureText(str).width;
  } catch { return null; }
});
/** A string's ink (1/1000 em) in a face, or in the drawing's own (family null): how far it rises above the baseline (an accented capital is
 *  taller than a capital: font.js inkRise) and the room before its first ink and after its last (font.js bearingsOf). */
setInkMeasure((family, str, bold = false) => {
  try {
    measureCtx ??= (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas')).getContext('2d');
    measureCtx.font = (bold ? 'bold ' : '') + '1000px ' + (family || DRAWING_FONT);
    measureCtx.textAlign = 'left'; measureCtx.direction = 'ltr'; measureCtx.fontKerning = NO_KERNING;
    const m = measureCtx.measureText(str);
    return Number.isFinite(m.actualBoundingBoxAscent) ? { top: m.actualBoundingBoxAscent, l: -m.actualBoundingBoxLeft, r: m.width - m.actualBoundingBoxRight } : null;
  } catch { return null; }
});
/** The History compare's mark colours (history-ui.js's legend uses the same ones, cadcraft.css). */
export const COMPARE_COLORS = { added: '#1a9850', removed: '#d73027', changed: '#e08a00' };

/** FX.157: a cache's paths are 32-bit. Distance from its origin to the view centre, in CSS px, past which a point may be off by a quarter
 *  pixel (6e-8 × 4e6 ≈ 0.24 px). Past it the whole cache is built again around the view, which takes seconds in a big drawing (a 2.6 km
 *  site plan with 4,427 solids: 3.7 s); 1.6e5 (0.01 px) made that happen on every zoom past street level there.
 *  (Contributed by Jordanalexz, PR getcadcraft/cadcraft#14.) */
export const FAR_PX = 4e6;
/** Distance from q to an entity, as geom.js distToEntity, but an OLE object shown as its picture (ole.js) is hit anywhere on the picture:
 *  the picture is the object, and what is inside it (a table's cells) cannot be picked apart. */
function distToObject(e, q, blocks, doc = null, lineTol = Infinity) {
  if (e.type === 'poly' && e.wipeout === true && e.pts?.length >= 3 && frameMode(doc) === 0 && pointInPoly(q, flatten(e.pts, true))) return 0;   // MW.337: with its frame hidden a wipeout is picked by clicking inside it
  if (e.type === 'poly' && polyWide(e)) return Math.min(distToEntity(e, q, blocks), wideDist(e, q));
  // a pattern hatch: its lines are hit within lineTol (HATCH_PICK_PX, as AutoCAD's pick box), nearer than the pick box of other objects
  if (e.type === 'hatch' && !e.wipe && !isFilled(e)) { const d = patternDist(e, q, doc); if (d !== null) return d <= lineTol ? d : Infinity; }
  if (e.type === 'insert') {
    const blk = blocks?.get(e.block), fr = blk?.entities?.[0];
    if (fr && fr.ole && fr.pic && fr.pts?.length >= 3) { const m = insertMatrix(e, blk); if (pointInPoly(q, fr.pts.map((p) => mApply(m, p)))) return 0; }
  }
  return distToEntity(e, q, blocks);
}
/** Half the widest width of a polyline with widths (global `w`, segments' `sw` / `ew`), else 0: how far its band reaches past its line. */
export function wideHalf(e) {
  if (e?.type !== 'poly' || !polyWide(e)) return 0;
  let w = Number.isFinite(e.w) && e.w > 0 ? e.w : 0;
  for (const p of e.pts || []) w = Math.max(w, p.sw > 0 ? p.sw : 0, p.ew > 0 ? p.ew : 0);
  return w / 2;
}
const bandCache = new WeakMap();   // entity → its bands' rings (entities are replaced, never changed, when edited)
/** Distance from q to the band a polyline with widths is drawn as (0 inside it), as walk.js polyBands draws it: a click anywhere on a thick
 *  polyline picks it, not only near its centre line. */
function wideDist(e, q) {
  let loops = bandCache.get(e);
  if (!loops) { try { loops = polyBands(e)?.loops || []; } catch { loops = []; } bandCache.set(e, loops); }
  let best = Infinity;
  for (const r of loops) {
    const n = r.length / 2;
    if (n < 3) continue;
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1];
      if ((yi > q.y) !== (yj > q.y) && q.x < ((xj - xi) * (q.y - yi)) / (yj - yi) + xi) inside = !inside;
      const dx = xi - xj, dy = yi - yj, L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, ((q.x - xj) * dx + (q.y - yj) * dy) / L)) : 0;
      best = Math.min(best, Math.hypot(q.x - (xj + t * dx), q.y - (yj + t * dy)));
    }
    if (inside) return 0;
  }
  return best;
}
/** Distance from q to a pattern hatch as drawn: its boundary and its pattern's lines, not the gaps between them (as AutoCAD: a click
 *  between the lines of a pattern hatch does not pick it; a solid or gradient one is picked anywhere inside). Lines too dense to draw
 *  (shown as a tone) are measured from the pattern itself (familyDist); a pattern that clips to no line inside is its boundary only.
 *  null for an unknown pattern: then anywhere inside picks it, as before. */
function patternDist(e, q, doc) {
  let lines, fams = null;
  try { lines = hatchLines(e, doc); if (!lines) fams = hatchFamilies(e, doc); } catch { return null; }
  if (!lines && !fams?.length) return null;
  const toSeg = (x1, y1, x2, y2) => {
    const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((q.x - x1) * dx + (q.y - y1) * dy) / L)) : 0;
    return Math.hypot(q.x - (x1 + t * dx), q.y - (y1 + t * dy));
  };
  let best = Infinity;
  for (const l of e.loops || []) {
    const n = Math.floor(l.length / 2);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; best = Math.min(best, toSeg(l[2 * i], l[2 * i + 1], l[2 * j], l[2 * j + 1])); }
  }
  if (!lines) return inLoops(e.loops, q) ? Math.min(best, familyDist(fams, q)) : best;
  for (const p of lines) {
    if (Math.min(p.x1, p.x2) - best > q.x || Math.max(p.x1, p.x2) + best < q.x || Math.min(p.y1, p.y2) - best > q.y || Math.max(p.y1, p.y2) + best < q.y) continue;
    best = Math.min(best, toSeg(p.x1, p.y1, p.x2, p.y2));
  }
  return best;
}
/** Is q inside the loops (flat [x, y, …] rings), even-odd as a hatch is filled? */
function inLoops(loops, q) {
  let inside = false;
  for (const r of loops || []) {
    const n = Math.floor(r.length / 2);
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1];
      if ((yi > q.y) !== (yj > q.y) && q.x < ((xj - xi) * (q.y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}
/** Distance from q to the nearest line of the pattern's families (hatch.js clipFamilies: line k through O + k (dx u + dy n), dashes
 *  repeating from its origin), unclipped: for a hatch too dense to draw, so a gap between its lines is still a miss when zoomed in. */
function familyDist(fams, q) {
  let best = Infinity;
  for (const f of fams) {
    const a = f.angle * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, dy = f.dy;
    const period = (f.dashes || []).reduce((s, d) => s + Math.abs(d), 0);
    const kc = Math.abs(dy) > 1e-12 ? Math.round(((q.x - f.x) * nx + (q.y - f.y) * ny) / dy) : 0;
    for (let k = kc - 1; k <= kc + 1; k++) {
      if (k !== kc && !(Math.abs(dy) > 1e-12)) continue;
      const ox = f.x + k * (f.dx * ux + dy * nx), oy = f.y + k * (f.dx * uy + dy * ny);
      const across = Math.abs((q.x - ox) * nx + (q.y - oy) * ny);
      if (!f.dashes?.length || !(period > 1e-12)) { best = Math.min(best, across); continue; }
      const t = (q.x - ox) * ux + (q.y - oy) * uy, w = t - Math.floor(t / period) * period;
      let along = Infinity, p = 0;
      for (const d of f.dashes) {
        const len = Math.abs(d);
        if (d >= 0) for (const s of [p - period, p, p + period]) along = Math.min(along, w < s ? s - w : w > s + len ? w - s - len : 0);
        p += len;
      }
      best = Math.min(best, Math.hypot(across, along));
    }
  }
  return best;
}
const farFrom = (o, f) => !!f && Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.k) && Math.hypot(f.x - o.x, f.y - o.y) * f.k > FAR_PX;
/** The same for the blocks a picture draws by reference (blockforms.js): a form's points are kept from the form's own centre, so at a zoom
 *  where its widest one (`farR`, drawing units) is wider than FAR_PX the picture is built without forms (`flatFor` = that width), around
 *  the view as above; with forms again once the zoom is back under half of that and nothing has asked for the other for a while. */
const FLAT_HOLD_MS = 500;
function wrongKind(c, f) {
  if (!f || !Number.isFinite(f.k)) return false;
  if (!c.flatFor) return c.farR * f.k > FAR_PX;
  const now = performance.now();
  if (c.flatFor * f.k >= FAR_PX / 2) { c.flatAt = now; return false; }
  return now - (c.flatAt || 0) > FLAT_HOLD_MS;
}
/** Is picture c the one to draw for a view centred on f? `geo`: the graphics card draws (glpaint.js) — its pictures keep every point in
 *  full (glgeom.js), so one is right at any zoom and is never built again around the view. */
const fits = (c, f, geo) => !!c.geo === geo && (geo || (!farFrom(c.origin, f) && !wrongKind(c, f)));

/** Drawings with at least this many objects find what is under the pointer through a grid (nearEntities). */
const GRID_FROM = 400;

/** A solid fill (SOLID hatch, wide polyline, 2D solid) covers what is under it in its own colour, as AutoCAD draws it and as the plot
 *  prints it: a hatch in 250,250,250 is that white on the dark background, not a grey (it was drawn 85 % opaque before the draw order). */
export const SOLID_ALPHA = 1;
/** A sheet as AutoCAD shows a layout (measured on AutoCAD 2027, default colours): the paper white, colour 7 black, the desk round it
 *  138,138,138, the paper's edge near black, and a soft shadow round it (the desk 8 % darker at the edge, gone 8 px out). */
export const SHEET_LOOK = Object.freeze({ paper: '#ffffff', ink: '#000000', desk: '#8a8a8a', edge: '#141414', shadow: 'rgba(0,0,0,0.16)', blur: 10 });
const ORS_FILL_RUNS = 4000;   // ORS.4: how many in-order fill batches one cache keeps before it merges by look again
const MOVE_SHOT_MS = 50;   // 0.11 PERF.17 / PERF.28: a full redraw slower than this → pans and wheel zooms move the last picture until they rest
const MOVE_REST_MS = 160;
/** The most segments a hover or selection outline is drawn with (strokeOutline): past it a huge block's small parts become marks. */
const OUTLINE_MAX = 30000;
/** Past OUTLINE_MAX at every step, a block whose own big parts are that many (a city's streets: 90,000 visible segments) is outlined
 *  up to this many (traced once per stop into its own canvas: 15–30 ms), and past it as its box (strokeOutline). */
const OUTLINE_HARD = 250000;
const GL_MOVE_MS = 24;   // the card draws the lines (glpaint.js): a full redraw slower than this → a zoom shows the lines live and the texts and pictures as they last were, until it rests
const BACKDROP_IDLE_MS = 220;
const SHOT_REFRESH_MS = 150;   // a moved picture scaled past 1.6× either way is drawn in full again mid-gesture when a full redraw costs less than this   // the view this long at rest → the pictures under the moved one are made (buildBackdrop), one per pause   // …and this long after the last move the drawing is drawn in full again
/* PERF.28: a big space is cached in SEGMENTS (segSteps), so an edit rebuilds only the segments it touched. 0.13 had this; it was lost when the
 * build body was rewritten around RunList before the change was committed. tools/cadcraft-test/test-cache-segments.mjs fails if it goes again. */
const SEG_FROM = 8192;   // a space with this many objects or more is cached in segments
const SEG_MAX = 64;      // …at most about this many segments in a very big drawing (the segments grow instead)
const SEG_SIZE = 2048;   // …of this many object ids each (neighbours in the draw order that share an id range)
const LAYOUT_PROBE = { type: 'text', x: 0, y: 0, h: 1, rot: 0, s: 'x', ha: 'left', va: 'baseline', wf: 1 };   // its layout is made again when a font is loaded (geom.js resetTextLayouts)
const ORS_RUNS_MAX = 256;   // ORS.4: how many draw-order runs one cache keeps (each is fills, lines, masks, texts); past it the rest share the last run (measured cad-11: 2,000 runs made a zoomed-in redraw of 100,000 objects 2 to 4 times slower)
/** traceLocal: each block object's primitives, in its block's coordinates. */
const localPrims = new WeakMap();

export class View {
  constructor(base, over, doc) {
    this.base = base; this.over = over; this.doc = doc;
    this.bctx = base.getContext('2d'); this.octx = over.getContext('2d');
    this.cx = 0; this.cy = 0; this.zoom = 1;
    // RENDERSTATS: the last redraws (kind, ms) and the page's long tasks, for a report from inside the app
    this.frameLog = []; this.longTasks = []; this.longFrames = [];
    // …and which scripts a long frame ran (Long Animation Frames: the function, its file and what started it)
    try { if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')) new PerformanceObserver((l) => { for (const e of l.getEntries()) { if (e.duration < 150) continue; const sc = [...(e.scripts || [])].sort((a, b) => b.duration - a.duration).slice(0, 3).map((x) => t('view.long-frame-script', { who: `${x.invoker || x.invokerType || '?'}${x.sourceFunctionName ? ' ' + x.sourceFunctionName : ''}`, file: String(x.sourceURL || '').split('/').pop(), pos: x.sourceCharPosition ?? '', ms: Math.round(x.duration) })); this.longFrames.push([Math.round(e.startTime), Math.round(e.duration), Math.round(e.renderStart ? e.renderStart - e.startTime : 0), sc]); if (this.longFrames.length > 60) this.longFrames.shift(); } }).observe({ type: 'long-animation-frame', buffered: true }); } catch { /* no LoAF here */ }
    try { if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('longtask')) new PerformanceObserver((l) => { for (const e of l.getEntries()) { this.longTasks.push([Math.round(e.startTime), Math.round(e.duration)]); if (this.longTasks.length > 200) this.longTasks.shift(); } }).observe({ type: 'longtask' }); } catch { /* no long tasks here */ }
    this.tw = 0;                  // the view's turn (radians, DR.8: PLAN / UCSFOLLOW): the world turned by −tw on screen
    this.w = 1; this.h = 1; this.dpr = 1;
    // split screen (panes.js): the canvases are W × H; the active pane is the w × h rectangle at x0, y0, and every
    // coordinate the view hands out (toScreen, toWorld, T) is local to it. panes = null (one pane) or
    // { layout, fx, fy, active, list: [{ space, cx, cy, zoom, rect, doc? }] }
    this.W = 1; this.H = 1; this.x0 = 0; this.y0 = 0;
    this.panes = null; this.hoverPane = 0;
    this.insideSet = {}; this.insideNow = null;   // MW.90: insideRest / insideFade (inside-rest.js); the entered viewport while renderEntered runs
    this.paneShots = new WeakMap();   // pane → { canvas, key, doc, space }: its last picture while it is not active
    onReader(() => {   // sg-2323: the reader of kept solids arrived: redraw them (a new picture version), and fit again if a fit was made without them
      const d = this.doc; if (!d?.solids?.length && ![...(d?.blocks?.values?.() || [])].some((b) => b.solids?.length)) return;
      d.pictureVersion = (d.pictureVersion || 0) + 1;
      if (this._wantRefit) { this._wantRefit = false; this.fit(); } else this.invalidate(true);
    });
    this.paneDoc = (p) => p.doc || this.doc;   // the drawing a pane shows (Q.3: cadcraft.js may hand another open one)
    this.caches = new WeakMap();  // entity Map → { version, origin, paths, fills, texts, points, viewports, bounds }
    this.views = new WeakMap();   // entity Map → { cx, cy, zoom } (each space keeps its own view)
    this.grid = true;
    this.lwDisplay = false;       // status bar LWT / LWDISPLAY (cadcraft.js)
    this.lwScale = 100;           // lineweight display scale, percent: the Model tab's screen only (Settings; lwdisplay.js)
    this.cursorSize = 'medium';   // CURSOR_SIZES key (cadcraft.js, from Settings)
    this.handleLayer = true;   // 0.15 VX.3: grips and outline in the layer's color (Settings > Global, cc-settings-global handlesLayer; cadcraft.js)
    this.systemCursor = false;    // the light pointer (cadcraft.js, pointer-perf.js): the system's crosshair instead of a drawn one
    this.state = { cursor: null, snap: null, preview: [], selection: new Set(), hover: null, grips: [], hotGrip: null, box: null, crosshair: true };
    this.raf = 0; this.dirtyBase = true;
    this.shownSpace = doc.space;
    this.theme();
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => { this.theme(); this.invalidate(true); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['data-space'] });
    }
    new ResizeObserver(() => this.resize()).observe(base.parentElement);
    doc.on((kind) => {
      if (kind === 'load' && this.entered) { this.entered = null; this.onEnteredLost?.(); }   // a new drawing: no viewport is entered (VP.4)
      if (kind === 'space' && this.entered && !this.switching && !this.doc.inModel) { this.entered = null; this.onEnteredLost?.(); }   // a sheet opened another way
      if (kind === 'space' || kind === 'load') this.spaceChanged(kind === 'load');
      else if (this.entered && kind === 'change') this.syncEntered();
      this.invalidate(true);
    });
    this.resize();
  }

  theme() {
    const cs = getComputedStyle(document.documentElement);
    const t = (n, d) => cs.getPropertyValue(n).trim() || d;
    // PLAN2D.7 part 5: a model-space background of the person's choice (bgpalette.js). The theme's own set stays for sheets (layouts).
    const mk = (c) => { c.isDark = luminance(c.bg) < 0.4; c.desk = mix(c.bg, c.ink, c.isDark ? 0.12 : 0.1); return c; };
    const base = mk({
      bg: t('--sheet', '#f3f6f8'), ink: t('--ink', '#17202b'), ink2: t('--ink-2', '#34404e'), grid: t('--grid', '#d5dde5'),
      bad: t('--danger', '#b00020'), action: t('--action', '#1e48c8'), select: t('--select', ''), snap: t('--layer-orange', '#a84a00'), cross: t('--layer-green', '#17703a'),
      font: t('--font', 'system-ui, sans-serif'),
    });
    const own = normalizeBg(this.modelBg);
    this._modelPal = own ? mk(adaptPalette(base, own)) : base;
    // a sheet: AutoCAD's white paper (SHEET_LOOK) unless the person chose the theme's own sheet ('') or another paper colour
    const paper = this.sheetBg === undefined ? SHEET_LOOK.paper : normalizeBg(this.sheetBg);
    this._sheetPal = !paper ? base : paper === SHEET_LOOK.paper
      ? Object.assign(mk(adaptPalette(base, paper)), { ink: SHEET_LOOK.ink, desk: SHEET_LOOK.desk, edge: SHEET_LOOK.edge, shadow: SHEET_LOOK.shadow })
      : mk(adaptPalette(base, paper));
    // MW.849: Show plot styles draws on white paper, so black pens are seen, in the model and on a sheet
    this._plotPals = {
      model: mk(adaptPalette(base, '#ffffff')),
      sheet: Object.assign(mk(adaptPalette(base, SHEET_LOOK.paper)), { ink: SHEET_LOOK.ink, desk: SHEET_LOOK.desk, edge: SHEET_LOOK.edge, shadow: SHEET_LOOK.shadow }),
    };
    this.caches = new WeakMap();
  }
  /** MW.849: the sheet being drawn or worked on (null = the model). */
  curLay() { return this.spaceLayout !== undefined ? this.spaceLayout : this.entered ? this.enteredViewport()?.lay : this.doc?.layout; }
  /** MW.849 (plotshow.js): is Show plot styles on for that tab, and what the pane of `space` draws with (for picture keys). */
  plotShown(lay = this.curLay()) { return !!this.plotShow?.shown(this.doc, lay); }
  plotKey(lay = this.curLay()) { if (!this.plotShown(lay)) return ''; const t2 = this.plotShow.table(this.doc, lay); return 'ps:' + t2.name + ':' + (this.doc.version || 0); }
  /** MW.849: lineweights show with LWT, and with plot styles (they are part of what prints). */
  get lwShown() { return this.lwDisplay || !!this.penMap; }
  penLw(lw, color) { return this.penMap ? this.penMap.lw(lw, color) : lw; }
  /** The display scale the drawing is stroked at (percent). A picture with plot styles shows what plots, so it keeps the standard widths. */
  get lwScaleShown() { return this.penMap ? 100 : this.lwScale; }
  /** The screen's picture with lineweights at the standard scale, for the preview picture Save embeds (the scale is this viewer's, not the
   *  drawing's). null = the canvas on screen already is that. */
  standardLwShot() {
    if (!this.lwShown || (this.lwScaleShown ?? 100) === 100) return null;
    const was = this.lwScale;
    this.lwScale = 100;
    try { return this.renderShotAt(this.cx, this.cy, this.zoom)?.canvas || null; } finally { this.lwScale = was; }
  }
  /** TRIM / EXTEND ghosts: the width of the background stroke that fades the line under them, wider where the display scale widened it. */
  ghostBlankWidth(ghosts) {
    if (!this.lwShown || !(this.lwScaleShown > 100) || this.entered || this.paperPxPerMm() > 0) return 4;
    return ghosts.reduce((w, e) => Math.max(w, lwPixels(this.penLw(resolveLw(this.doc, e), resolveColor(this.doc, e)), 0, this.lwScaleShown) + 2), 4);
  }
  /** The colours in use: the person's model background in the model (PLAN2D.7), the sheet's on a sheet — the space being drawn
   *  (split screen: each pane its own), else the open one; a viewport entered from a sheet is still that sheet. */
  get colors() {
    const lay = this.curLay();
    if (this._plotPals && this.plotShown(lay)) return this._plotPals[lay ? 'sheet' : 'model'];
    return lay ? this._sheetPal : this._modelPal;
  }
  set colors(v) { this._modelPal = this._sheetPal = v; }   // a stand-in View in the Node tests sets its own colours
  get dark() { return this._dark !== undefined ? this._dark : this.colors.isDark; }
  set dark(v) { this._dark = v; }
  /** Settings › Model background: '' follows the theme, else a colour (#rrggbb). */
  setModelBg(hex) { this.modelBg = normalizeBg(hex); this.theme(); this.invalidate(true); }
  /** Settings › Sheet paper: undefined or 'white' = as AutoCAD shows a layout (SHEET_LOOK), '' = the theme's own sheet, else a colour. */
  setSheetBg(hex) { this.sheetBg = hex === undefined || hex === null ? undefined : normalizeBg(hex); this.theme(); this.invalidate(true); }

  /**
   * The colour a drawing colour is painted in. As AutoCAD: every colour as it is, on any background (a dark blue stays dark on the
   * dark model, a yellow stays yellow on white paper); only colour 7 ('ink') follows the background, white on dark and black on light.
   */
  ink(c) {
    if (this.penMap) c = this.penMap.color(c);   // MW.849: the colour the plot style prints it in
    const A = this.vpAdj;   // MW.87: inside an adjusted viewport every colour goes through its function (each worked out once)
    if (A) {
      let v = A.seen.get(c);
      if (v === undefined) { v = A.paint(c === 'ink' ? this.colors.ink : c); A.seen.set(c, v); }
      return v;
    }
    return c === 'ink' ? this.colors.ink : c;
  }

  /** MW.87 (viewport-adjust.js): what ink() runs through inside a viewport with these adjustments; kept with the palette. */
  vpPaintOf(adj) {
    const pal = this.colors, all = pal.vp || (pal.vp = new Map()), key = adjustKey(adj) + '|' + pal.bg;
    let A = all.get(key);
    if (!A) { if (all.size > 64) all.clear(); all.set(key, (A = { adj, paint: paintFn(adj, pal.bg), seen: new Map() })); }
    return A;
  }

  resize() {
    const r = this.base.parentElement.getBoundingClientRect();
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
    this.dpr = window.devicePixelRatio || 1;
    for (const c of [this.base, this.over]) { c.width = Math.round(this.W * this.dpr); c.height = Math.round(this.H * this.dpr); }
    this.layoutPanes();
    this.invalidate(true);
  }

  /** The open space changed: keep the old view, restore (or fit) the new one. */
  spaceChanged(loaded) {
    if (this.switching) { this.shownSpace = this.doc.space; return; }   // activating a pane sets its own view
    if (this.panes) {
      if (loaded) { for (const p of this.panes.list) { p.space = this.doc.model; p.doc = null; } }
      else this.panes.list[this.panes.active].space = this.doc.space;
    }
    if (!loaded && this.shownSpace) this.views.set(this.shownSpace, this.vs);
    this.shownSpace = this.doc.space;
    const v = !loaded && this.views.get(this.doc.space);
    if (v) Object.assign(this, { tw: 0, ...v }); else {
      this.tw = loaded || !this.doc.inModel ? 0 : this.tw;
      if (loaded && this.holdFit) return;   // 0.11 PERF.9: a sliced open (open-ui.js) fits once its picture is built, not inside doc.load
      if (loaded && this.panes) this.fitPanes(); else this.fit();
    }
  }

  // ---- split screen (panes.js) ----
  /** Split into a layout ('single' | '2v' | '2h' | '3r' | '3l' | '4'): every new pane starts on the active pane's view. */
  setPanes(layout, { fx = 0.5, fy = 0.5, list = null, active = 0 } = {}) {
    const n = paneCount(layout);
    if (n < 2) {
      if (!this.panes) return;
      this.syncPane();
      const keep = this.panes.list[this.panes.active];
      this.panes = null;
      this.loadPane(keep);
      this.layoutPanes();
      this.invalidate(true);
      return;
    }
    this.syncPane();
    const cur = this.panes ? this.panes.list[this.panes.active] : { space: this.doc.space, ...this.vs, doc: null };
    const old = this.panes ? this.panes.list : [];
    const panes = [];
    for (let i = 0; i < n; i++) panes.push({ ...(list?.[i] || old[i] || cur), rect: null });
    this.panes = { layout, fx: clampSplit(fx), fy: clampSplit(fy), active: Math.min(Math.max(0, active | 0), n - 1), list: panes };
    this.loadPane(panes[this.panes.active]);
    this.layoutPanes();
    this.invalidate(true);
  }
  /**
   * Linked views (Q.5, LINKVIEWS): every pane showing the same kind of space as the active one (the model, or a sheet)
   * takes its centre and zoom, so pan and zoom move together — two revisions tiled side by side stay lined up.
   */
  setLinked(on) {
    this.linked = !!on;
    this.invalidate(true);
  }
  followLinked() {
    if (!this.panes) return;
    this.syncMirror();
    if (!this.linked) return;
    const act = this.panes.list[this.panes.active];
    const isModel = (p) => p.space === this.paneDoc(p).model;
    for (const p of this.panes.list) if (p !== act && isModel(p) === isModel(act)) { p.cx = act.cx; p.cy = act.cy; p.zoom = act.zoom; }
  }
  /** MW.230: the read-only pane of Compare with a file (`p.cmp` = the other drawing) shows the same sheet or model as this one. */
  syncMirror() {
    for (const p of this.panes.list) {
      if (!p.cmp) continue;
      const lay = this.doc.layout ? p.cmp.layouts.find((l) => l.name === this.doc.layout.name) || null : null;
      if (p.cmp.layout !== lay) p.cmp.setSpace(lay);
      p.space = p.cmp.space;
    }
  }
  /** MW.230: canvas px to take off x so a point over that read-only pane acts on the same spot of the active pane. */
  mirrorShift(x, y) {
    const p = this.panes?.list[this.paneAt(x, y)];
    return p?.cmp ? p.rect.x - this.x0 : 0;
  }
  /** Move a divider ('fx' | 'fy', 0–1). */
  setSplit(key, f) {
    if (!this.panes) return;
    this.syncPane();
    this.panes[key] = clampSplit(f);
    this.layoutPanes();
    this.invalidate(true);
  }
  /** The pane rectangles for the canvases' size; the active pane's rectangle becomes x0, y0, w, h (centre and zoom kept). */
  layoutPanes() {
    if (!this.panes) { this.x0 = 0; this.y0 = 0; this.w = this.W; this.h = this.H; this.onPanes?.(); return; }
    const rects = paneRects(this.panes.layout, this.panes.fx, this.panes.fy, this.W, this.H);
    this.panes.list.forEach((p, i) => { p.rect = rects[i]; });
    const r = rects[this.panes.active];
    this.x0 = r.x; this.y0 = r.y; this.w = r.w; this.h = r.h;
    this.onPanes?.();   // cadcraft.js: the dividers follow
  }
  /** The active pane's live view back into its record. */
  syncPane() {
    if (!this.panes) return;
    const p = this.panes.list[this.panes.active];
    p.cx = this.cx; p.cy = this.cy; p.zoom = this.zoom; p.tw = this.tw; p.space = this.doc.space;
  }
  loadPane(p) {
    this.cx = p.cx; this.cy = p.cy; this.zoom = p.zoom; this.tw = p.tw || 0;
    if (p.rect) { this.x0 = p.rect.x; this.y0 = p.rect.y; this.w = p.rect.w; this.h = p.rect.h; }
  }
  /** The pane under a point of the canvases (CSS px from their top left), or -1. */
  paneAt(x, y) { return this.panes ? paneAt(this.panes.list.map((p) => p.rect), x, y) : 0; }
  /** Make pane i the active one: its view, and its space opens (doc.setSpace). Returns false when it already was. */
  activatePane(i, { sync = true } = {}) {
    if (!this.panes || i === this.panes.active || !this.panes.list[i] || this.panes.list[i].cmp) return false;   // MW.230: the other file's pane is read-only
    if (sync) this.syncPane();   // (not after doctabs.js swapped the drawing: it synced before)
    this.panes.active = i;
    const p = this.panes.list[i];
    this.loadPane(p);
    const lay = this.doc.layouts.find((l) => l.entities === p.space) || null;
    if (!lay && p.space !== this.doc.model) p.space = this.doc.model;   // its sheet was deleted
    this.switching = true;
    try { this.doc.setSpace(lay); } finally { this.switching = false; }
    this.invalidate(true);
    return true;
  }
  /** Fit pane p to its own drawing (tiling several open drawings, Q.3). */
  fitPaneTo(p) {
    const keep = { ...this.vs, w: this.w, h: this.h, doc: this.doc };
    this.doc = this.paneDoc(p); this.w = p.rect.w; this.h = p.rect.h; this.tw = p.tw || 0;
    try { this.fit(); p.cx = this.cx; p.cy = this.cy; p.zoom = this.zoom; } finally { Object.assign(this, keep); }
    if (p === this.panes?.list[this.panes.active]) this.loadPane(p);
  }
  /** doctabs.js is about to trade the drawing in this.doc for another: remember this one's view. */
  beforeSwap() {
    if (this.entered) this.onLeaveRequest?.();   // another drawing: leave the entered viewport first (VP.4)
    this.syncPane();
    this.views.set(this.doc.space, this.vs);
    this.switching = true;
  }
  /** … and has: show the new drawing as it was last seen (or whole), unless a pane brings its own view (`keepView`). */
  afterSwap({ keepView = false } = {}) {
    this.switching = false;
    this.shownSpace = this.doc.space;
    if (!keepView) {
      const v = this.views.get(this.doc.space);
      if (v) Object.assign(this, { tw: 0, ...v }); else { this.tw = 0; this.fit(); }
      if (this.panes) Object.assign(this.panes.list[this.panes.active], { ...this.vs, space: this.doc.space });
    }
    this.invalidate(true);
  }

  /** Draw `fn` into pane p: its rectangle clipped, its view and drawing in place, then everything put back. */
  inPane(ctx, p, fn) {
    const keep = { ...this.vs, x0: this.x0, y0: this.y0, w: this.w, h: this.h, doc: this.doc };
    const active = p === this.panes.list[this.panes.active];
    if (!active) { this.cx = p.cx; this.cy = p.cy; this.zoom = p.zoom; this.tw = p.tw || 0; this.doc = this.paneDoc(p); }
    this.x0 = p.rect.x; this.y0 = p.rect.y; this.w = p.rect.w; this.h = p.rect.h;
    const d = this.dpr;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath(); ctx.rect(Math.round(d * p.rect.x), Math.round(d * p.rect.y), Math.round(d * p.rect.w), Math.round(d * p.rect.h)); ctx.clip();
    try { fn(); } finally { ctx.restore(); Object.assign(this, keep); }
  }
  /** What the panes show, for saving (the file's VPORT table): view heights instead of zooms, sheets by name. */
  paneState() {
    if (!this.panes) return null;
    if (this.panes.list.some((p) => p.cmp)) return this.cmpSaved || null;   // MW.230: a compare's second pane is not saved with the drawing
    this.syncPane();
    return {
      layout: this.panes.layout, fx: this.panes.fx, fy: this.panes.fy, active: this.panes.active,
      list: this.panes.list.map((p, i) => {
        const ev = i === this.panes.active && this.entered ? this.enteredViewport() : null;   // a viewport entered (VP.4): its sheet
        if (ev) { const P = this.paperView(); return { cx: P.cx, cy: P.cy, h: (p.rect?.h || this.h) / P.zoom, ...(P.tw ? { tw: P.tw } : {}), sheet: ev.lay.name }; }
        const lay = this.doc.layouts.find((l) => l.entities === p.space);
        return { cx: p.cx, cy: p.cy, h: (p.rect?.h || this.h) / p.zoom, ...(p.tw ? { tw: p.tw } : {}), ...(lay ? { sheet: lay.name } : {}) };
      }),
    };
  }
  /** Back from paneState (or a file's, through panes.cleanPanes): missing panes copy the view on screen. */
  restorePanes(st) {
    if (!st) { this.setPanes('single'); return; }
    const n = paneCount(st.layout);
    const rects = paneRects(st.layout, st.fx, st.fy, this.W, this.H);
    const list = [];
    for (let i = 0; i < n; i++) {
      const q = st.list[i];
      const lay = q?.sheet ? this.doc.layouts.find((l) => l.name === q.sheet) : null;
      list.push(q ? { space: lay ? lay.entities : this.doc.model, cx: q.cx, cy: q.cy, zoom: rects[i].h / q.h, tw: Number.isFinite(q.tw) ? q.tw : 0, doc: null } : { space: this.doc.model, ...this.vs, doc: null });
    }
    this.panes = null;   // replaced whole: nothing of the old panes to keep
    this.setPanes(st.layout, { fx: st.fx, fy: st.fy, list, active: st.active });
    const lay = this.doc.layouts.find((l) => l.entities === this.panes.list[this.panes.active].space) || null;
    this.switching = true;
    try { this.doc.setSpace(lay); } finally { this.switching = false; }
  }

  // ---- a viewport entered (0.5 VP.4: MSPACE, double-click inside it) ----
  // The doc's open space is the model, so every command, pick and snap works on the model as usual, in model units; the
  // view's cx / cy / zoom are model values. What is drawn is the sheet, at the paper view the sheet had (`entered.P`),
  // with this viewport showing the model through the matrix that makes both agree (enteredMatrix), clipped to its frame.
  // Not locked: pan and zoom change the viewport's own view (the sheet stays put on screen) — cadcraft.js writes it into
  // the viewport as one undo step before the next command and on leaving (pendingViewport). Locked: the viewport's
  // view is fixed and pan / zoom move the sheet instead (the paper view follows the model view).
  /** Enter viewport `vp` of the open sheet (doc.space is the sheet). Leaves the doc on the model. */
  enterViewport(vp) {
    const lay = this.doc.layout;
    if (!lay || !vp || vp.type !== 'viewport' || !(vp.s > 0)) return false;
    this.entered = { map: lay.entities, id: vp.id, P: this.vs, base: { cx: vp.cx, cy: vp.cy, s: vp.s, tw: vp.tw || 0 } };
    this.views.set(lay.entities, this.vs);
    this.switching = true;
    try { this.doc.setSpace(null); } finally { this.switching = false; }
    this.shownSpace = this.doc.space;
    this.modelFromViewport(vp);
    this.invalidate(true);
    return true;
  }
  /** Back to the sheet (the doc opens it again), at the paper view the entered viewport was drawn in. */
  leaveViewport() {
    const en = this.entered;
    if (!en) return false;
    const P = this.paperView();
    this.entered = null;
    const lay = this.doc.layouts.find((l) => l.entities === en.map) || null;
    this.switching = true;
    try { this.doc.setSpace(lay); } finally { this.switching = false; }
    this.shownSpace = this.doc.space;
    if (lay) Object.assign(this, { cx: P.cx, cy: P.cy, zoom: P.zoom, tw: P.tw || 0 });
    this.invalidate(true);
    return true;
  }
  /** The entered viewport as the doc has it now, and its sheet (null when either is gone). */
  enteredViewport() {
    const en = this.entered;
    if (!en) return null;
    const lay = this.doc.layouts.find((l) => l.entities === en.map);
    const vp = lay && en.map.get(en.id);
    return vp && vp.type === 'viewport' ? { lay, vp } : null;
  }
  /** The model view that shows viewport vp (its centre, scale and twist) at the stored paper view: T_model = T_paper · M. */
  modelFromViewport(vp) {
    Object.assign(this, viewOf(mul(affineOf(this.entered.P, this.w, this.h), viewportMatrix(vp)), this.w, this.h));
    this.entered.base = { cx: vp.cx, cy: vp.cy, s: vp.s, tw: vp.tw || 0 };
  }
  /** MW.1762: the model view that shows what viewport vp shows: its centre, its extent (as large as the window takes it) and its turn. */
  viewOfViewport(vp) {
    const P = { cx: vp.x, cy: vp.y, zoom: Math.min(this.w / vp.w, this.h / vp.h), tw: 0 };
    return viewOf(mul(affineOf(P, this.w, this.h), viewportMatrix(vp)), this.w, this.h);
  }
  /** The sheet's view while a viewport is entered: fixed (not locked) or following the model view (locked). */
  paperView() {
    const en = this.entered, ev = this.enteredViewport();
    if (!en || !ev) return en ? en.P : this.vs;
    if (!ev.vp.locked) return en.P;
    return viewOf(mul(this.T, inverse(viewportMatrix(ev.vp))), this.w, this.h);
  }
  /** Model → paper for the entered viewport as it shows now. */
  enteredMatrix() {
    const ev = this.enteredViewport();
    if (!ev) return null;
    if (ev.vp.locked) return viewportMatrix(ev.vp);
    return mul(inverse(affineOf(this.entered.P, this.w, this.h)), this.T);
  }
  /** The view the entered (not locked) viewport has on screen when it differs from the doc's: { lay, vp, cx, cy, s }, else null. */
  pendingViewport() {
    const ev = this.enteredViewport();
    if (!ev || ev.vp.locked) return null;
    const M = this.enteredMatrix(), s = Math.hypot(M[0], M[1]), tw = normTurn(Math.atan2(M[1], M[0]));
    const c = ap(inverse(M), ev.vp.x, ev.vp.y);
    const same = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
    if (same(c.x, ev.vp.cx) && same(c.y, ev.vp.cy) && same(s, ev.vp.s) && same(tw, normTurn(ev.vp.tw || 0))) return null;
    return { ...ev, cx: c.x, cy: c.y, s, ...(tw || ev.vp.tw ? { tw } : {}) };
  }
  /** After an edit: the viewport changed under us (undo, Properties) → show it as it is now; it is gone → `onEnteredLost`. */
  syncEntered() {
    if (!this.entered) return;
    const ev = this.enteredViewport();
    if (!ev || !this.doc.inModel) { this.onEnteredLost?.(); return; }
    const b = this.entered.base, vp = ev.vp;
    if (b.cx !== vp.cx || b.cy !== vp.cy || b.s !== vp.s || b.tw !== (vp.tw || 0)) {
      if (vp.locked) { const P = this.paperView(); this.entered.P = P; }
      this.modelFromViewport(vp);
    }
  }
  /** The entered viewport's frame on screen (CSS px, local to the pane): [{x, y}] × 4. */
  enteredFrame() {
    const ev = this.enteredViewport();
    if (!ev) return null;
    const A = affineOf(this.paperView(), this.w, this.h);
    return viewportOutline(ev.vp).map((q) => ap(A, q.x, q.y));   // ORS.16: the outline of a clipped one
  }
  /** Is screen point (local CSS px) inside the entered viewport's frame? */
  insideEntered(sx, sy) {
    const f = this.enteredFrame();
    if (!f) return false;
    return sx >= Math.min(f[0].x, f[2].x) && sx <= Math.max(f[0].x, f[2].x) && sy >= Math.min(f[0].y, f[2].y) && sy <= Math.max(f[0].y, f[2].y);
  }
  /** Layers frozen in the entered viewport (upper case), or null: they are neither drawn nor picked there. */
  enteredFrozen() { return this.entered ? this.vpFrozen(this.enteredViewport()?.vp) : null; }
  /** How a viewport shows the model (walk.js frozenSet): its frozen layers and overrides, and its dashes at their size on paper (PSLTSCALE). */
  vpFrozen(vp) { return frozenSet(vp, !!this.doc.meta?.floors, vpLtScale(this.doc, vp)); }
  /** Draw the sheet with the entered viewport (renderBase, in the active pane). */
  renderEntered(ctx) {
    const ev = this.enteredViewport();
    if (!ev) { this.renderSpace(ctx, this.doc.space); return; }
    const keep = this.vs;
    const P = this.paperView();
    this.vpOverride = { id: ev.vp.id, M: this.enteredMatrix() };
    this.insideNow = { map: ev.lay.entities, id: ev.vp.id };   // MW.90
    Object.assign(this, { cx: P.cx, cy: P.cy, zoom: P.zoom, tw: P.tw || 0 });
    try { this.renderSpace(ctx, ev.lay.entities); } finally { Object.assign(this, keep); this.vpOverride = null; this.insideNow = null; }
  }

  // ---- coordinates ----
  toScreen(x, y) {
    if (!this.tw) return { x: (x - this.cx) * this.zoom + this.w / 2, y: this.h / 2 - (y - this.cy) * this.zoom };
    const c = Math.cos(this.tw), s = Math.sin(this.tw), dx = x - this.cx, dy = y - this.cy;
    return { x: this.w / 2 + this.zoom * (c * dx + s * dy), y: this.h / 2 - this.zoom * (-s * dx + c * dy) };
  }
  toWorld(sx, sy) {
    const u = (sx - this.w / 2) / this.zoom, v = (this.h / 2 - sy) / this.zoom;
    if (!this.tw) return { x: u + this.cx, y: v + this.cy };
    const c = Math.cos(this.tw), s = Math.sin(this.tw);
    return { x: this.cx + c * u - s * v, y: this.cy + s * u + c * v };
  }
  /** A vector in the view's own axes (x right, y up on screen, world units) → world. */
  unturn(u, v) { if (!this.tw) return { x: u, y: v }; const c = Math.cos(this.tw), s = Math.sin(this.tw); return { x: c * u - s * v, y: s * u + c * v }; }
  /** World bounds in the view's own axes: { cx, cy, w, h } (the centre in those axes, about the world origin). */
  turnedBox(b) {
    if (!this.tw) return { cx: (b.minX + b.maxX) / 2, cy: (b.minY + b.maxY) / 2, w: b.maxX - b.minX, h: b.maxY - b.minY };
    const c = Math.cos(this.tw), s = Math.sin(this.tw), us = [], vs = [];
    for (const [x, y] of [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]]) { us.push(c * x + s * y); vs.push(-s * x + c * y); }
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    return { cx: (u0 + u1) / 2, cy: (v0 + v1) / 2, w: u1 - u0, h: v1 - v0 };
  }
  get pixel() { return 1 / this.zoom; }
  /** The view as data: { cx, cy, zoom, tw }. */
  get vs() { return { cx: this.cx, cy: this.cy, zoom: this.zoom, tw: this.tw || 0 }; }
  /** World (or paper) → CSS pixels as an affine [a, b, c, d, e, f]. */
  get T() { return affineOf(this, this.w, this.h); }

  zoomAt(sx, sy, f) {
    const before = this.toWorld(sx, sy);
    this.zoom = Math.min(1e9, Math.max(1e-9, this.zoom * f));
    const after = this.toWorld(sx, sy);
    this.cx += before.x - after.x; this.cy += before.y - after.y;
    this.moved();
  }
  panBy(dx, dy) { const d = this.unturn(dx / this.zoom, -dy / this.zoom); this.cx -= d.x; this.cy -= d.y; this.moved(); }
  /** 0.11 PERF.17 / PERF.28 (perf-finish-11): the view only moved (a pan, a wheel zoom): a big drawing may show its last picture moved (moveShot). */
  moved() { this._inMove = true; try { this.invalidate(true); } finally { this._inMove = false; } this._movePending = true; }

  extents() {
    const b = emptyBounds();
    const bounds = this.ensureCache().bounds;
    for (const e of this.doc.entities.values()) {
      if (!this.doc.visible(e)) continue;
      const eb = bounds.get(e.id);
      if (eb && validBounds(eb)) { growPt(b, eb.minX, eb.minY); growPt(b, eb.maxX, eb.maxY); }
    }
    if (this.doc.solids?.length && this.doc.space === this.doc.model) {   // sg-2323: the kept solids and meshes seen from above (visible layers only; none until the reader is loaded, which refits)
      if (!readerReady() && this.doc.solids.some((s) => s.acis)) { this._wantRefit = true; loadReader(); }
      const vis = this.doc.solids.filter((s) => { const l = this.doc.layers.get(s.layer); return !l || (l.on && !l.frozen); });
      const sb = planBoxOf(vis);
      if (sb) { growPt(b, sb.minX, sb.minY); growPt(b, sb.maxX, sb.maxY); }
    }
    const lay = this.doc.layout;
    if (lay) { const p = lay.paper; growPt(b, p.x0, p.y0); growPt(b, p.x0 + p.w, p.y0 + p.h); }
    return b;
  }
  /** ZOOM All (D8.2): the drawing and the drawing limits together; without limits it is the same as ZOOM Extents. */
  extentsAndLimits() {
    const b = this.extents(), lim = this.doc.inModel && this.spaceLayout == null ? limitsOf(this.doc.meta) : null;
    if (lim?.set) { growPt(b, lim.x0, lim.y0); growPt(b, lim.x1, lim.y1); }
    return b;
  }
  fit(b = this.extents(), margin = 0.9) {
    if (this.entered && this.fitEntered(b, margin)) return;
    if (!validBounds(b)) { this.cx = 0; this.cy = 0; this.zoom = Math.min(this.w, this.h) / 120; this.invalidate(true); return; }
    const r = this.turnedBox(b), c = this.unturn(r.cx, r.cy);   // a turned view (DR.8) fits b as it lies on screen
    this.cx = c.x; this.cy = c.y;
    this.zoom = Math.min(this.w / Math.max(r.w, 1e-6), this.h / Math.max(r.h, 1e-6)) * margin;
    this.invalidate(true);
  }
  /**
   * fit() while a viewport is entered (VP.4): not locked, `b` (model) fills the viewport's frame and the sheet stays put;
   * locked, the viewport keeps its view and the whole sheet fits the screen. → false when nothing is entered.
   */
  fitEntered(b, margin) {
    const ev = this.enteredViewport();
    if (!ev) return false;
    const vp = ev.vp;
    if (vp.locked) {
      const p = ev.lay.paper, z = Math.min(this.w / Math.max(p.w, 1e-9), this.h / Math.max(p.h, 1e-9)) * margin;
      this.entered.P = { cx: p.x0 + p.w / 2, cy: p.y0 + p.h / 2, zoom: z, tw: 0 };
      this.modelFromViewport(vp);
      this.invalidate(true);
      return true;
    }
    if (!validBounds(b)) return true;
    // the frame on screen, and b in the view's own (turned) axes: fill the frame with it, the sheet stays put
    const f = this.enteredFrame(), xs = f.map((q) => q.x), ys = f.map((q) => q.y);
    const fw = Math.max(...xs) - Math.min(...xs), fh = Math.max(...ys) - Math.min(...ys);
    const fx = (Math.max(...xs) + Math.min(...xs)) / 2, fy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const r = this.turnedBox(b);
    this.zoom = Math.min(fw / Math.max(r.w, 1e-6), fh / Math.max(r.h, 1e-6)) * margin;
    const c = this.unturn(r.cx, r.cy);   // b's centre in world
    const k = this.unturn((fx - this.w / 2) / this.zoom, -(fy - this.h / 2) / this.zoom);
    this.cx = c.x - k.x; this.cy = c.y - k.y;
    this.invalidate(true);
    return true;
  }
  /** Fit the box the points make in the view's own axes (ZOOM Window in a turned view: what was dragged on screen). */
  fitPoints(pts, margin = 0.9) {
    if (!this.tw) { const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y); this.fit({ minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) }, margin); return; }
    const c = Math.cos(this.tw), s = Math.sin(this.tw), us = pts.map((p) => c * p.x + s * p.y), vs = pts.map((p) => -s * p.x + c * p.y);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), m = this.unturn((u0 + u1) / 2, (v0 + v1) / 2);
    this.cx = m.x; this.cy = m.y;
    this.zoom = Math.min(this.w / Math.max(u1 - u0, 1e-6), this.h / Math.max(v1 - v0, 1e-6)) * margin;
    this.invalidate(true);
  }
  /**
   * Turn the view (DR.8: PLAN, UCS with UCSFOLLOW): the world turned by −tw on screen, about the middle of the pane, which
   * keeps showing the same point. Not an edit. → true when it changed.
   */
  turnTo(tw) {
    const t = normTurn(Number.isFinite(tw) ? tw : 0);
    if (Math.abs(t - this.tw) < 1e-12) return false;
    this.tw = t;   // inside a viewport, its twist follows (pendingViewport writes it like a pan or zoom)
    this.invalidate(true);
    return true;
  }
  /** Every pane to the whole drawing (after opening a file in split screen). */
  fitPanes() {
    if (!this.panes) { this.fit(); return; }
    this.syncPane();
    const b = this.extents(), keep = { w: this.w, h: this.h };
    for (const p of this.panes.list) {
      this.w = p.rect.w; this.h = p.rect.h;
      this.fit(b);
      p.cx = this.cx; p.cy = this.cy; p.zoom = this.zoom;
    }
    Object.assign(this, keep);
    this.loadPane(this.panes.list[this.panes.active]);
    this.invalidate(true);
  }
  /** The view as it is (for zoom previous), and back. */
  snapshot() { return this.vs; }
  restore(s) { this.cx = s.cx; this.cy = s.cy; this.zoom = s.zoom; if (Number.isFinite(s.tw)) this.tw = s.tw; this.invalidate(true); }
  /** What is on screen, in world units: center, width, height. */
  viewRect() { return { cx: this.cx, cy: this.cy, w: this.w / this.zoom, h: this.h / this.zoom }; }

  // ---- picking ----
  boundsOf(e) { return this.ensureCache().bounds.get(e.id) || entityBounds(e, this.doc.blocks); }

  /** Crosshair arm and pick box (screen px) for the cursor size setting; the pick tolerance follows the box. */
  cursorSpec() {
    // Settings › General › Full-screen crosshair (app-crosshair.js, every app) wins over this app's own size (0.8 D8.14)
    const c = (typeof document !== 'undefined' && document.documentElement.dataset.ccCrosshair === 'full' && CURSOR_SIZES.full) || CURSOR_SIZES[this.cursorSize] || CURSOR_SIZES.medium;
    return this.coarse ? { ...c, pick: Math.max(c.pick, 12), box: Math.max(c.box, 13) } : c;   // a finger (S.8): a bigger pick box
  }

  /** An object hidden from picking and snapping: its layer is frozen in the entered viewport (VP.4). */
  hiddenHere(e, frz) { return !!frz && (frz.has(String(e.layer).toUpperCase()) || !!(frz.hid && e.key && frz.hid.has(e.key))); }   // MW.306: + the objects hidden in this viewport (vphide.js)

  /** MW.306 (vphide.js): the nearest object the entered viewport hides, within px of p: what VPSHOW picks among. */
  pickHidden(p, px = this.cursorSpec().pick) {
    const ev = this.enteredViewport(), hid = ev && this.vpFrozen(ev.vp)?.hid;
    if (!hid) return null;
    const tol = px / this.zoom;
    let best = null, bd = tol;
    for (const e of this.doc.entities.values()) {
      if (!e.key || !hid.has(e.key)) continue;
      const d = distToObject(e, p, this.doc.blocks, this.doc);
      if (d <= bd) { bd = d; best = e.id; }
    }
    return best;
  }

  /**
   * The objects whose box may come within r of p, in drawing order (0.9.1, pointer-perf.js): every object on a small
   * drawing, as before; on a big one the few in the grid cells around p, so a pointer move does not walk 25,000 objects.
   * Rays and construction lines are always among them. pick, pickAll and snap still test each one exactly.
   */
  nearEntities(p, r) {
    const cache = this.ensureCache(), ents = this.doc.entities;
    if (cache.bounds.size < GRID_FROM || !Number.isFinite(r)) return ents.values();
    if (!cache.grid) cache.grid = new BoxGrid(cache.bounds, { always: (id) => { const e = ents.get(id); return !e || UNBOUNDED.has(e.type); } });
    const out = [];
    for (const id of cache.grid.near(p.x, p.y, r)) { const e = ents.get(id); if (e) out.push(e); }
    return out;
  }

  /** FX.812: an add-on can say "a click anywhere inside this insert's box picks it" (symbols are mostly empty space). fn(entity, doc) → bool. → remove() */
  addInsidePicker(fn) { (this.insidePickers || (this.insidePickers = new Set())).add(fn); return () => this.insidePickers.delete(fn); }
  insideHit(e, p, b) {
    if (e.type !== 'insert' || !this.insidePickers || !this.insidePickers.size) return false;
    if (p.x < b.minX || p.x > b.maxX || p.y < b.minY || p.y > b.maxY) return false;
    for (const f of this.insidePickers) { try { if (f(e, this.doc)) return true; } catch { /* an add-on's mistake never breaks picking */ } }
    return false;
  }
  /** How near a pattern hatch's lines a click must be to pick it (world units): AutoCAD's pick box (HATCH_PICK_PX), not the wider one
   *  of other objects, so the gaps between lines a few pixels apart are not a hit; a finger (S.8) keeps its own. */
  hatchTol(tol) { return this.coarse ? tol : Math.min(tol, HATCH_PICK_PX / this.zoom); }
  pick(p, px = this.cursorSpec().pick, strict = false) {   // ORS.28: strict = never an object on a locked layer
    const tol = px / this.zoom, frz = this.enteredFrozen(), htol = this.hatchTol(tol);
    let best = null, bd = tol;
    const bounds = this.ensureCache().bounds;
    for (const e of this.nearEntities(p, tol)) {
      if (!this.orsPickable(e, strict) || this.hiddenHere(e, frz)) continue;
      const b = bounds.get(e.id);
      if (!b || (!UNBOUNDED.has(e.type) && (p.x < b.minX - tol || p.x > b.maxX + tol || p.y < b.minY - tol || p.y > b.maxY + tol))) continue;
      if (e.xd && maskedOut(this.doc, this.doc.entities, e, p)) continue;   // VX.6: only the visible part of a clipped object is hit
      let d = fillDist(this.doc, e, p, this.doc.blocks, (x, q, bl) => distToObject(x, q, bl, this.doc, htol));   // ORS2.6: with FILL off a filled hatch is hit on its outline
      if (d > tol && this.insideHit(e, p, b)) d = tol * 0.99;   // FX.812: a click inside a symbol picks it, but a line nearer the click still wins
      if (d <= bd) { bd = d; best = e.id; }
    }
    return best;
  }
  /** Every editable object within the pick box of p, nearest first (Tab cycles through them). */
  pickAll(p, px = this.cursorSpec().pick, strict = false) {   // ORS.28
    const tol = px / this.zoom, hits = [], frz = this.enteredFrozen(), htol = this.hatchTol(tol);
    const bounds = this.ensureCache().bounds;
    for (const e of this.nearEntities(p, tol)) {
      if (!this.orsPickable(e, strict) || this.hiddenHere(e, frz)) continue;
      const b = bounds.get(e.id);
      if (!b || (!UNBOUNDED.has(e.type) && (p.x < b.minX - tol || p.x > b.maxX + tol || p.y < b.minY - tol || p.y > b.maxY + tol))) continue;
      if (e.xd && maskedOut(this.doc, this.doc.entities, e, p)) continue;   // VX.6
      let d = fillDist(this.doc, e, p, this.doc.blocks, (x, q, bl) => distToObject(x, q, bl, this.doc, htol));   // ORS2.6
      if (d > tol && this.insideHit(e, p, b)) d = tol * 0.99;   // FX.812
      if (d <= tol) hits.push([d, e.id]);
    }
    return hits.sort((a, b) => a[0] - b[0]).map((h) => h[1]);
  }

  pickWindow(w, crossing, strict = false) {   // ORS.28
    const out = [], frz = this.enteredFrozen();
    const bounds = this.ensureCache().bounds;
    // PERF.81: on a big drawing only the objects in the grid cells under the window (a square around it) are tested
    const half = Math.max(w.maxX - w.minX, w.maxY - w.minY) / 2;
    for (const e of this.nearEntities({ x: (w.minX + w.maxX) / 2, y: (w.minY + w.maxY) / 2 }, half)) {
      if (!this.orsPickable(e, strict) || this.hiddenHere(e, frz)) continue;
      const b = bounds.get(e.id);
      if (!b || (!UNBOUNDED.has(e.type) && (b.maxX < w.minX || b.minX > w.maxX || b.maxY < w.minY || b.minY > w.maxY))) continue;
      if (inWindow(e, w, crossing, this.doc.blocks)) out.push(e.id);
    }
    return out;
  }

  /**
   * MW.849: the pointer resting on the outline of a circle, arc, ellipse or closed polyline brings up its centre (state.cue), which
   * stays while the pointer goes to it; another outline replaces it. from: what the point is measured from (a new one drops it).
   */
  hoverCue(p, { kinds, px = 10, from = '' }) {
    let cue = this.state.cue;
    if (cue && (cue.from !== from || !kinds.has(cue.kind) || this.doc.get(cue.id) !== cue.e)) cue = null;
    if (kinds.has('cen') || kinds.has('gcen')) {
      const r = px / this.zoom, frz = this.enteredFrozen(), bounds = this.ensureCache().bounds;
      let best = null, seen = 0;
      for (const e of this.nearEntities(p, r)) {
        if (!this.doc.visible(e) || this.hiddenHere(e, frz) || this.refHidden(e)) continue;
        const b = bounds.get(e.id);
        if (!b || p.x < b.minX - r || p.x > b.maxX + r || p.y < b.minY - r || p.y > b.maxY + r) continue;
        const c = centreCue(e, p, r, kinds, this.doc.blocks);
        if (c && (!best || c.d < best.d)) best = { ...c, id: e.id, e, from };
        if (++seen > 400) break;
      }
      if (best) cue = best;
    }
    this.state.cue = cue;
  }

  /** The best object snap within the aperture (px) of p. */
  snap(p, { kinds, base = null, px = 10, defer = false, all = false }) {
    if (!kinds || !kinds.size) return all ? [] : null;
    const r = px / this.zoom;
    const bounds = this.ensureCache().bounds;
    const nearby = [], frz = this.enteredFrozen();
    for (const e of this.nearEntities(p, r)) {
      if (!this.doc.visible(e) || this.hiddenHere(e, frz) || this.refHidden(e)) continue;
      const b = bounds.get(e.id);
      if (!b || (UNBOUNDED.has(e.type) ? distToEntity(e, p, null) > r : (p.x < b.minX - r || p.x > b.maxX + r || p.y < b.minY - r || p.y > b.maxY + r))) continue;
      nearby.push(e);
      if (nearby.length > 400) break;
    }
    let best = null;
    const list = all ? [] : null;   // MW.1108: every acceptable candidate (Tab steps through them); built only when asked
    const consider = (c) => {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d > r) return;
      const pr = c.pr ?? SNAP_PRIORITY[c.kind] ?? 5;
      if (list) { list.push({ ...c, d, pr }); return; }
      if (!best || pr < best.pr || (pr === best.pr && d < best.d)) best = { ...c, d, pr };
    };
    const osopt = this.osOptions?.() ?? 4;   // s-3261: OSOPTIONS
    for (const e of nearby) for (const c of (osopt & 1 && e.type === 'hatch' ? [] : snapPoints(e, p, r, kinds, this.doc.blocks, base, defer, !(osopt & 4)))) { if (e.xd && maskedOut(this.doc, this.doc.entities, e, c)) continue; consider(c); }   // VX.6: only the visible part of a clipped object snaps
    if (kinds.has('int') && nearby.length > 1) {
      const ps = nearby.slice(0, 60).map((e) => primsNear(e, this.doc.blocks, p, r).filter((q) => !q.box && nearPrim(q, p, r)));
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        for (const a of ps[i]) for (const b of ps[j]) for (const x of intersect(a, b)) consider({ kind: 'int', x: x.x, y: x.y });
      }
    }
    if (kinds.has('origin')) { const o = this.ucsOrigin(); consider({ kind: 'origin', x: o.x, y: o.y }); }   // MW.1762: the UCS origin in the model, 0,0 on a sheet; there need be no object there
    const cue = this.state?.cue;
    if (cue && kinds.has(cue.kind)) consider({ kind: cue.kind, x: cue.x, y: cue.y });   // MW.849: the shown centre (an arc's can lie outside its box)
    if (this.doc.space === this.doc.model) for (const c of solidSnaps(this.doc, p, r, kinds)) consider(c);   // MW.1528: corners, middles and round-edge centres of 3D solids, seen in plan
    if (this.snapUnder) for (const c of this.snapUnder(p, r, kinds) || []) consider(c);   // a PDF underlay's own lines (0.7 D7.24)
    if (this.snapWalls) for (const c of this.snapWalls(p, r, kinds, base, nearby) || []) consider(c);   // a plan wall's centre line (0.10.1, #1973: walls-snap.js)
    if (kinds.has('node') && this.snapExtra) { const c = this.snapExtra(p, r); if (c) consider(c); }   // a point cloud's points (SG.1)
    if (list) return snapCandidates(list, r);
    return best;
  }

  // ---- rendering ----
  /** MW.1481: the frame that first draws a changed drawing is a line of Help > Activity log; pointer moves and zooms are not. */
  renderLogged() {
    const L = globalThis.ccAboutLog, v = this.doc.version, changed = this.loggedDoc === this.doc && this.loggedVersion !== v;
    this.loggedDoc = this.doc; this.loggedVersion = v;
    const s = changed ? L?.step?.(L.word('shell.actlog.step.redraw'), L.word('shell.actlog.step.objects', { n: this.doc.model.size })) : null;
    this.render();
    s?.end();
  }

  invalidate(base = false) {
    if (base) { this.dirtyBase = true; if (!this._inMove) this._otherBase = true; }
    if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.beforeFrame?.(); this.renderLogged(); if (this._afterFrame) this.runAfterFrame(); });   // beforeFrame: cadcraft.js applies a pointer move it kept for this frame
  }
  /** VX.4: fn(view) once after each drawn frame (any pan, zoom, resize, space or pane change makes one); → a function that removes it. A throwing fn is logged. */
  onAfterFrame(fn) { (this._afterFrame ||= new Set()).add(fn); return () => this._afterFrame.delete(fn); }
  runAfterFrame() { for (const fn of [...this._afterFrame]) { try { fn(this); } catch (err) { console.error(err); } } }

  /**
   * REGEN / REGENALL (0.7 CAD-REGEN): throw the drawn pictures away and rebuild them from the drawing. `all` = every space
   * of every open drawing and every pane; else the open space (and, on a sheet, the model its viewports show).
   * → how many spaces were rebuilt.
   */
  regen(all = false) {
    const LOG = globalThis.ccAboutLog; LOG?.step?.(LOG.word('shell.actlog.step.redraw'), LOG.word('shell.actlog.step.objects', { n: this.doc.model.size }))?.end();   // MW.1481
    let n = 1;
    if (all) {
      n = 1 + this.doc.layouts.length;
      this.caches = new WeakMap(); this.frzCaches = new WeakMap(); this.paneShots = new WeakMap();
      this.forms?.drop();
    } else {
      this.forms?.drop(this.doc);
      this.caches.delete(this.doc.space);
      this.frzCaches?.delete(this.doc.space);
      if (this.doc.layout) { this.caches.delete(this.doc.model); this.frzCaches?.delete(this.doc.model); n = 2; }
      this.paneShots = new WeakMap();
    }
    this.invalidate(true);
    return n;
  }

  /** CSS px per paper mm on the open sheet (viewports included), 0 in the model. */
  paperPxPerMm() {
    const lay = this.spaceLayout !== undefined ? this.spaceLayout : this.doc.layout;   // the space being drawn (split screen)
    if (!lay) return 0;
    return Math.hypot(this.T[0], this.T[1]) / (lay.paper?.unit === 'in' ? 25.4 : 1);
  }

  /** MW.24 LAYWALK: show only these layers (Set of names) in the model view, whatever the layer table says; null = as the drawing has it. A view override: no undo step, never plotted or saved. */
  setPeek(names) {
    this.peek = names && names.size ? new Set([...names].map((n) => String(n).toUpperCase())) : (names ? new Set() : null);
    this._peekSet = null;
    this.invalidate(true);
  }
  peekSet() {
    if (!this.peek) return null;
    if (!this._peekSet) { const s = new Set(); s.peek = this.peek; this._peekSet = s; }
    return this._peekSet;
  }

  /** What the view is centred on, for cacheOf (FX.157). */
  focus() { return { x: this.cx, y: this.cy, k: this.zoom }; }

  /**
   * The graphics card's painter (glpaint.js), or null: the canvas draws, as before. `view.gl = false` turns it off; there is none
   * without WebGL2 (and float render targets), while its context is lost, and after it failed once (glFailed).
   */
  glPainter() {
    if (this.gl === false || this.glFailed) { this.reportDrawing(); return null; }
    if (this._gl === undefined) {
      this._gl = GlPaint.make({ onChange: () => this.invalidate(true) });
      // FX.982: "safe graphics" turned on or off in About: ask again, draw again
      if (!this._safeWatch && typeof window !== 'undefined') { this._safeWatch = true; window.addEventListener('cc-safe-graphics', () => { this._gl = undefined; this.glFailed = false; this.glWhy = ''; this.invalidate(true); }); }
    }
    this.reportDrawing();
    return this._gl && this._gl.ok ? this._gl : null;
  }
  /** FX.982: how this view draws, in one word: 'card' (WebGL2), 'canvas' (plain canvas, no WebGL2 here), 'canvas-safe' (the person's safe-graphics setting or `view.gl = false`),
   *  'canvas-software' (a software renderer was refused), 'canvas-failed' (the card failed or was lost). */
  drawMethod() {
    if (this._gl && this._gl.ok && !this.glFailed && this.gl !== false) return 'card';
    if (this.gl === false || safeGraphics()) return 'canvas-safe';
    if (this.glFailed || (this._gl && !this._gl.ok)) return 'canvas-failed';
    return /software/i.test(GlPaint.why || '') ? 'canvas-software' : 'canvas';
  }
  /** FX.982: tell the page (window.ccDrawingMethod, read by About) and Studio's start-up log (one line per window, the first time a method is known and again when it changes). */
  reportDrawing() {
    if (typeof window === 'undefined' || this._gl === undefined) return;
    const m = this.drawMethod();
    if (window.ccDrawingMethod === m) return;
    window.ccDrawingMethod = m;
    try { const r = window.cadcraftDesktop?.startLog?.mark?.('drawing: ' + m); if (r && typeof r.catch === 'function') r.catch(() => {}); } catch { /* the log is optional */ }
    try { window.dispatchEvent(new CustomEvent('cc-drawing-method', { detail: { method: m } })); } catch { /* no events */ }
  }
  /** For Settings: the kept choice, how this view draws now, and whether the card in use is only a software one. */
  drawState() {
    this.glPainter();
    const method = this.drawMethod();
    return { choice: graphicsChoice(), method, software: method === 'card' && !!this._gl?.software };
  }
  /** MW.960: the font a text without one of its own is drawn in (the card's letters). */
  get textFamily() { return DRAWING_FONT; }
  glOn() { return !!this.glPainter() && !docUsesFx(this.doc); }   // VX.6: the card draws neither blend modes nor clipping masks: a drawing that uses one is drawn by the canvas
  /** RENDERSTATS: whether the card draws, and if not why. */
  glWhyNot() { return this.gl === false ? t('view.gl-off') : this.glFailed ? t('view.gl-failed', { why: this.glWhy || '?' }) : this._gl === null ? t('view.gl-refused', { why: GlPaint.why || '?' }) : this._gl && !this._gl.ok ? t('view.gl-lost') : ''; }
  /** For reports and tests: the card, and what it drew since the last call. */
  glInfo() { return this._gl ? this._gl.info() : null; }
  glStats() { const st = this._gl?.stats; if (!st) return null; const o = { ...st }; for (const k in st) st[k] = 0; return o; }

  /** ORS.5 / ORS.28: what the picture depends on besides the drawing's version: the session's hidden objects (objhide.js) and the locked-layer fade (lockedlayers.js). */
  orsKey(map = null) { const re = this.doc.refEdit, now = this.insideNow; return ':' + (this.doc.orsHiddenVersion || 0) + ':' + (this.orsLockFade || 0) + (this.doc.clipEdit ? ':ce' + this.doc.clipEdit : '') + (re && (!map || map === re.map) ? ':r' + insideKey(this.insideSet, 'ref') : '') + (now && (!map || map === now.map) ? ':v' + insideKey(this.insideSet, 'vp') : ''); }   // MW.90: the rest while inside counts too — only for the space it pales (insideOpts): the model's picture inside an entered viewport is the same one a pick reads, not built again on every redraw and every pointer move
  /** MW.90: the options walkSteps takes for how the rest of `map` looks while a block is edited in place or a sheet viewport is entered (never for plots). */
  insideOpts(map) {
    const S = this.insideSet, o = {}, re = this.doc.refEdit, now = this.insideNow;
    if (re && map === re.map) { const m = restMode(S, 'ref'); if (m === 'hide') o.refHide = true; else o.refAlpha = m === 'show' ? 1 : restAlpha(S); }
    if (now && map === now.map) { const m = restMode(S, 'vp'); if (m !== 'show') o.rest = { hide: m === 'hide', alpha: restAlpha(S), keep: now.id }; }
    return o;
  }
  /** MW.90: with Hide, what REFEDIT leaves outside its working set is not snapped to either. */
  refHidden(e) { return !!this.doc.refEdit && restMode(this.insideSet, 'ref') === 'hide' && this.doc.refFaded(e); }
  /** ORS.28: may a click reach this object? What can be edited; and, when the setting allows it and no command is asking (`strict`), objects held back by a locked layer alone. */
  orsPickable(e, strict = false) { return this.doc.editable(e) || ((strict === 'locked' || (!strict && !!this.orsPickLocked)) && this.doc.lockedOnly(e)); }   // 'locked': a command that asks for one (LAYULK)

  /** The cache of the open space. */
  ensureCache() { return this.cacheOf(this.doc.space); }

  /**
   * `frozen` (VP.1): a Set of upper-case layer names left out — the model as one viewport shows it, cached per set.
   * `focus` (0.9.1 FX.157): { x, y, k } the point the view is centred on and its CSS px per unit. A canvas Path2D keeps every point as a
   * 32-bit float and the transform that draws it is one too, so a point's distance from the cache origin, times the zoom, is the
   * size in pixels of what is lost: at a UTM coordinate with a stray object at 0,0 the origin lands millions of units from where you
   * look and an edge moves tens of pixels as you zoom. Past FAR_PX the cache is built again around the focus.
   */
  cacheOf(map, frozen = null, focus = null) {
    const v = this.cacheKey(map);   // ORS.5 / ORS.28: hidden objects and the locked-layer fade count too; pictures attached without an undo step (WL.14, cad-files) count too
    const fk = frozenKey(frozen), geo = this.glOn();
    let byKey = null;
    if (fk) {
      if (!this.frzCaches) this.frzCaches = new WeakMap();
      byKey = this.frzCaches.get(map);
      if (!byKey || byKey.version !== v) { byKey = { version: v, caches: new Map() }; this.frzCaches.set(map, byKey); }
      const h = byKey.caches.get(fk);
      if (h && fits(h, focus, geo)) return h;
    }
    const hit = fk ? null : this.caches.get(map);
    if (hit && hit.version === v && fits(hit, focus, geo)) return hit;
    // 0.11 PERF.9: a sliced build of this very picture is under way (prepareCache): finish it now rather than build it twice
    const pc = this.pendingCache;
    if (pc && pc.map === map && pc.v === v && pc.fk === fk && pc.geo === geo && (geo || !farFrom(pc.focus, focus))) { this.pendingCache = null; return runNow(pc.gen) || this.cacheOf(map, frozen, focus); }
    return runNow(this.cacheSteps(map, frozen, focus, v, fk, byKey));
  }

  /** What a space's picture depends on: its objects (the model's own version: a sheet-only step keeps it), pictures, hidden and faded objects. */
  cacheKey(map) {
    const tb = this.namedTable();   // MW.849: a named table styles layers and objects, so the picture itself is made with it
    return (map === this.doc.model ? 'm' + this.doc.modelVersion : this.doc.version) + ':' + (this.doc.pictureVersion || 0) + this.orsKey(map) + (tb ? ':stb:' + tb.name + ':' + this.doc.version : '');   // ORS.5 / ORS.28; WL.14
  }
  /**
   * 0.11 PERF.9 / PERF.30 (perf-finish-11): build the open space's picture in slices of about `budget` ms (slices.js) before it is first
   * drawn, so opening a big drawing never holds the page in one task for the cache (Plans.dwg: 0.85 to 1.7 s). The same steps as cacheOf
   * (the same picture); a cacheOf that asks for it meanwhile finishes it at once. → the cache.
   */
  async prepareCache(map = this.doc.space, { budget = 40 } = {}) {
    const v = this.cacheKey(map), focus = this.focus(), geo = this.glOn();
    const hit = this.caches.get(map);
    if (hit && hit.version === v && fits(hit, focus, geo)) return hit;
    const pc = { map, v, fk: '', focus, geo, gen: this.cacheSteps(map, null, focus, v, '', null) };
    this.pendingCache = pc;
    try { await runSliced(pc.gen, { budget }); } finally { if (this.pendingCache === pc) this.pendingCache = null; this.invalidate(true); }
    return this.caches.get(map);
  }

  /** MW.849: the named (STB) table the tab shown with plot styles prints with, else null (a colour table needs no rebuild). */
  namedTable() { if (!this.plotShown()) return null; const tb = this.plotShow.table(this.doc, this.curLay()).table; return tb?.named ? tb : null; }

  *cacheSteps(map, frozen, focus, v, fk, byKey, flatFor = 0) {
    // PERF.28: a big space is cached in segments. Not: a viewport's frozen set, a picture without forms (flatFor), a named plot style table
    // (styles by layer), or a drawing with blend modes or clipping masks (a mask's members are planned over the whole list)
    if (!frozen && !fk && !flatFor && map.size >= (this.segFrom ?? SEG_FROM) && !this.namedTable() && !docUsesFx(this.doc)) return yield* this.segSteps(map, focus, v);
    const tick = ticker(32);
    const t0 = performance.now(), geo = this.glOn();   // geo: batches as numbers for the graphics card (glgeom.js), not canvas paths
    const bounds = new Map();
    const ext = emptyBounds();
    for (const e of map.values()) {
      const b = this.pickBox(e, e.type === 'insert' ? yield* entityBoundsSteps(e, this.doc.blocks) : entityBounds(e, this.doc.blocks));   // 0.11 PERF.9: a big reference pauses too
      bounds.set(e.id, b);
      if (validBounds(b) && this.doc.visible(e)) { growPt(ext, b.minX, b.minY); growPt(ext, b.maxX, b.maxY); }
      if (tick()) yield;
    }
    const origin = this.cacheOrigin(ext, focus, geo);
    const part = yield* this.buildPart(map.values(), { map, origin, ext, geo, frozen, flatFor, solids: map === this.doc.model && this.doc.solids?.length ? this.doc.solids : null });
    if (part.forms && !geo && focus && Number.isFinite(focus.k) && part.farR * focus.k > FAR_PX) return yield* this.cacheSteps(map, frozen, focus, v, fk, byKey, part.farR);   // a form too wide for this zoom: without forms
    const cache = this.cacheFrom(part.runs, [part], { version: v, origin, bounds, geo, t0: part.t0, ms: performance.now() - t0 });
    Object.assign(cache, { flatFor, flatAt: flatFor ? performance.now() : 0, forms: part.forms ? part.forms.stats : null });
    if (fk) {   // the frozen-set store may have been replaced meanwhile (a sliced build): put it where cacheOf looks now
      let bk = this.frzCaches?.get(map);
      if (!bk || bk.version !== v) { bk = byKey && byKey.version === v ? byKey : { version: v, caches: new Map() }; this.frzCaches.set(map, bk); }
      bk.caches.set(fk, cache);
    } else this.caches.set(map, cache);
    return cache;
  }

  /** An object's box as picking, culling and fitting use it, from its geometry's box `b`. */
  pickBox(e, b) {
    const wh = wideHalf(e);   // a polyline with widths reaches past its line: picked, culled and fitted by its band
    if (wh > 0 && validBounds(b)) b = { minX: b.minX - wh, minY: b.minY - wh, maxX: b.maxX + wh, maxY: b.maxY + wh };
    return b;
  }
  /** Where a picture's points are kept from: the extents' centre, or (canvas) around the view when that is too far from it. */
  cacheOrigin(ext, focus, geo) {
    const origin = validBounds(ext) ? { x: (ext.minX + ext.maxX) / 2, y: (ext.minY + ext.maxY) / 2 } : { x: 0, y: 0 };
    return !geo && farFrom(origin, focus) ? { x: focus.x, y: focus.y } : origin;
  }
  /** A cache from its runs and the parts they came from (one: the whole list; more: segSteps). */
  cacheFrom(runs, parts, rest) {
    const flat = (k) => runs.length === 1 ? runs[0][k] : runs.flatMap((r) => r[k]);   // the whole picture's batches, in order (tests, perf reports)
    const cat = (k) => parts.length === 1 ? parts[0][k] : parts.flatMap((p) => p[k] || []);
    return { ...rest, runs, paths: flat('paths'), fills: flat('fills'), texts: flat('texts'), masks: flat('masks'), over: flat('over'), points: cat('points'), viewports: cat('viewports'), rays: cat('rays'), pictures: cat('pictures'), pdfs: cat('pdfs'),
      placed: parts.reduce((n, p) => n + p.placed, 0), farR: parts.reduce((n, p) => Math.max(n, p.farR), 0), segs: parts.reduce((n, p) => n + p.segs, 0), pages: parts.length === 1 ? parts[0].pages : parts.flatMap((p) => p.pages || []) };
  }

  /**
   * The picture of a list of objects (draw order = the list's order), drawn from `origin`, its draw-order grid and size classes laid over
   * `ext`: the runs, points, viewports, pictures, PDF pages and construction lines. The whole space is one part (cacheSteps); a big one is a
   * part for each segment of its objects (segSteps, `track`). A part is plain data and is used as it is while its objects stay.
   */
  *buildPart(ents, { map, origin, ext, geo, frozen = null, flatFor = 0, solids = null, forms = null, track = false }) {
    const viewports = [], pictures = [], pdfs = [];
    // construction lines (DR.6) never go into the cached paths: drawCache clips each one to the screen every time
    const stb = this.namedTable(), doc = stb ? namedDoc(this.doc, stb) : this.doc;   // MW.849: the plot's own styling (stb.js)
    const rays = [];
    let rest = [];
    for (const e of ents) {
      if (!UNBOUNDED.has(e.type)) { rest.push(e); continue; }
      if (!this.doc.visible(e) || (frozen && frozen.has(String(e.layer).toUpperCase()))) continue;
      rays.push({ e, color: resolveColor(doc, e), lw: resolveLw(doc, e) });
    }
    if (stb) rest = [...namedEntities(this.doc, stb, rest)];
    yield;
    // ORS.4 (true draw order, cad-11): the picture is a list of runs, each drawn fills → lines → text masks → texts (blockforms.js RunList:
    // one Path2D per colour × lineweight × alpha, kept from `origin`; an opaque item that lies over lines or texts already in the run starts
    // a new run; after ORS_RUNS_MAX runs the rest share the last one). walk.js may pass a 4th argument { alpha (0–1: transparency), wipe (a
    // fill in the background colour) } (P.5, P.6).
    const list = new RunList({ origin, ext, maxRuns: this.runsMax ?? ORS_RUNS_MAX, lod: this.lod !== false, geo, track });
    // a block is built once and each reference of it is one record in the picture (blockforms.js); `flatFor`: not at this zoom (wrongKind)
    const share = forms || (flatFor || stb ? null : this.formSession(frozen, geo));
    const sink = {
      ...list.sink(),
      viewport(e) { viewports.push(e); },
      picture(p) { pictures.push(p); },   // WL.14 (cad-files' pictures.js): drawn under the linework
      pdf(p) { pdfs.push(p); },   // 0.7 D7.24 (pdfunder.js): a PDF page under the linework, drawn by view.pdfPaint
    };
    if (share) sink.share = (info) => share.take(info, list);
    // 0.11 PERF.9: the walk as a generator (walkSteps): it pauses between objects and inside big block references; the same picture
    yield* walkSteps(doc, rest, sink, { screen: true, frozen, lockFade: this.orsLockFade || 0, solids, ...(frozen ? {} : this.insideOpts(map)) });   // sg-2323: + the kept solids and meshes of model space   // ORS.28   // MW.90: + how the rest looks while you work inside
    const runs = list.finish();
    return { runs, points: list.points, viewports, rays, pictures, pdfs, placed: list.placed, farR: list.farR, t0: list.t0, segs: list.segs, pages: list.pages, own: list.own, forms: share };
  }
  /** One build's taker of block references drawn by reference (blockforms.js), or null. */
  formSession(frozen, geo) {
    return this.blockForms !== false && (geo || typeof Path2D !== 'undefined') ? (this.forms ||= new BlockForms()).session(this.doc, frozen, { lod: this.lod !== false, geo }) : null;
  }

  /**
   * PERF.28: the picture of a big space in SEGMENTS. The objects, in draw order, are cut into runs of neighbours that share an id range
   * (SEG_SIZE ids); each segment is one part (buildPart). A change the drawing logged as objects added, changed or removed
   * (doc.changedSince) rebuilds only the segments whose id ranges it touched; every other segment, the origin and the boxes of its objects
   * stay. Anything else (layers, blocks, styles, draw order, pictures, fonts, a version nobody logged, the view far from the origin) builds
   * all again. joinParts makes the parts' runs into those of a whole-drawing build. `force`: build everything.
   */
  *segSteps(map, focus, v, force = false) {
    const tick = ticker(32), t0 = performance.now(), doc = this.doc, geo = this.glOn();
    const probe = textLayout(LAYOUT_PROBE);
    if (probe !== this._probe) { this._probe = probe; this._fonts = (this._fonts || 0) + 1; }
    const rest = [doc.pictureVersion || 0, this.orsKey(map), doc.defsVersion, geo, this.lod !== false, this.blockForms !== false, this.runsMax ?? ORS_RUNS_MAX, this._fonts].join('|');
    const old = this.caches.get(map);
    let dirty = null;
    if (!force && old && old.seg && old.rest === rest && (geo || !farFrom(old.origin, focus))) dirty = doc.changedSince(old.docVersion, map);
    const full = !dirty;
    // segments of SEG_SIZE ids, or fewer and bigger ones (about SEG_MAX) in a very big drawing
    const size = !full ? old.segSize : Math.max(SEG_SIZE, Math.ceil((doc.nextId || map.size) / SEG_MAX));
    const bucketOf = (id) => (typeof id === 'number' ? Math.floor(id / size) : -1);
    let origin, gridExt, bounds;
    if (full) {
      bounds = new Map();
      const ext = emptyBounds();
      for (const e of map.values()) {
        const b = this.pickBox(e, e.type === 'insert' ? yield* entityBoundsSteps(e, doc.blocks) : entityBounds(e, doc.blocks));
        bounds.set(e.id, b);
        if (validBounds(b) && doc.visible(e)) { growPt(ext, b.minX, b.minY); growPt(ext, b.maxX, b.maxY); }
        if (tick()) yield;
      }
      origin = this.cacheOrigin(ext, focus, geo);
      gridExt = ext;
    } else { origin = old.origin; gridExt = old.gridExt; bounds = old.bounds; }
    const dirtyB = new Set();
    let structural = false;   // objects were added or erased: the boxes are put in the drawing's order again at the end
    if (!full) {
      for (const id of dirty) dirtyB.add(bucketOf(id));
      for (const part of old.seg.values()) if (part.bucket !== undefined && dirtyB.has(part.bucket)) for (const id of part.ids) if (!map.has(id)) { bounds.delete(id); structural = true; }   // erased: its box goes (the others are set again in place below)
    }
    const groups = [], seen = new Map();
    let cur = null;
    for (const e of map.values()) {
      const b = bucketOf(e.id);
      if (!cur || cur.bucket !== b) { const k = seen.get(b) || 0; seen.set(b, k + 1); cur = { key: b + '#' + k, bucket: b, n: 0, ents: full || dirtyB.has(b) ? [] : null }; groups.push(cur); }
      cur.n++;
      if (cur.ents) cur.ents.push(e);
      if (tick()) yield;
    }
    if (!full && groups.length > 2 * SEG_MAX) return yield* this.segSteps(map, focus, v, true);   // the drawing has grown far past its segments: cut it again
    const forms = this.formSession(null, geo);
    const parts = [], seg = new Map();
    let rebuilt = 0;   // segments built this time (the rest were kept)
    const make = function* (view, ents, solids) {
      const part = yield* view.buildPart(ents, { map, origin, ext: gridExt, geo, solids, forms, track: true });
      // what of its lines and fills can be culled on the canvas (drawRun): the box of its own batches
      const o = part.own, box = o.x1 >= o.x0 && o.y1 >= o.y0 ? o : null;
      if (box) for (const r of part.runs) for (const list of [r.paths, r.fills, r.over, r.lines]) for (const p of list) if (!p.item && !p.form && !p.cap && !p.join) p.win = box;
      return part;
    };
    for (const g of groups) {
      let part = g.ents ? null : old.seg.get(g.key);
      if (!g.ents && (!part || part.n !== g.n)) return yield* this.segSteps(map, focus, v, true);   // the log and the drawing disagree: build everything
      if (!part) {
        if (!full) for (const e of g.ents) { if (!bounds.has(e.id)) structural = true; bounds.set(e.id, this.pickBox(e, e.type === 'insert' ? yield* entityBoundsSteps(e, doc.blocks) : entityBounds(e, doc.blocks))); }
        part = yield* make(this, g.ents, null);
        part.n = g.n; part.bucket = g.bucket; part.ids = g.ents.map((e) => e.id);
        g.ents = null; rebuilt++;
      }
      parts.push(part); seg.set(g.key, part);
    }
    if (map === doc.model && doc.solids?.length) {   // the kept solids and meshes of model space: drawn after the objects, built again only with everything
      const sp = (!full && old.seg.get('solids')) || (yield* make(this, [], doc.solids));
      parts.push(sp); seg.set('solids', sp);
    }
    if (structural) { const nb = new Map(); for (const e of map.values()) nb.set(e.id, bounds.get(e.id)); bounds = nb; }
    const farR = parts.reduce((n, p) => Math.max(n, p.farR), 0);
    if (forms && !geo && focus && Number.isFinite(focus.k) && farR * focus.k > FAR_PX) return yield* this.cacheSteps(map, null, focus, v, '', null, farR);
    const runs = joinParts(parts.map((p) => p.runs), this.runsMax ?? ORS_RUNS_MAX);
    const cache = this.cacheFrom(runs, parts, { version: v, docVersion: doc.version, rest, seg, segSize: size, gridExt, origin, bounds, geo, t0: parts.find((p) => p.t0)?.t0 || 0, ms: performance.now() - t0, segments: parts.length, rebuilt,
      flatFor: 0, flatAt: 0, forms: forms ? forms.stats : null });
    this.caches.set(map, cache);
    return cache;
  }

  render() {
    if (this.dirtyBase) {
      // 0.11 PERF.17 / PERF.28: while the view only moves, a drawing whose full redraw is slow (MOVE_SHOT_MS) shows its last full picture
      // moved and scaled, and is drawn in full once the movement rests (MOVE_REST_MS). A drawing that draws fast is drawn in full every frame.
      const onlyMoved = this._movePending && !this._otherBase;
      this._movePending = false; this._otherBase = false;
      // …and a long zoom draws in full again on the way once the picture is scaled well past what it was made at, if that is cheap enough
      const far = onlyMoved && this.moveShot && (this.zoom / this.moveShot.zoom > 1.6 || this.moveShot.zoom / this.zoom > 1.6) && Math.max(this.lastBaseMs || 0, this.drawMs || 0) < SHOT_REFRESH_MS;
      if (onlyMoved) this.movedAt = performance.now();   // strokeOutline: the view is moving
      const tf = performance.now();
      if (onlyMoved && this.glMoveFits(far)) { this.renderGlMove(); this.logFrame('gl-move', tf); }
      else if (onlyMoved && !far && this.moveShotFits()) { this.drawMoveShot(); this.logFrame('shot', tf); }
      else {
        clearTimeout(this._restTimer); this._restTimer = 0;
        const t0 = performance.now(), gl = this.glOn() ? this._gl : null, was = this.lastFull;
        const up0 = gl?.stats ? [gl.stats.uploads, gl.stats.upMs] : null, heap0 = performance.memory?.usedJSHeapSize || 0;   // RENDERSTATS: what a slow one spent
        gl?.begin();
        try { this.renderBase(); } finally { gl?.end(); }
        this.lastBaseMs = performance.now() - t0;
        this.takeMoveShot();
        this.scheduleBackdrop();
        const full = this.lastFull = gl && !this.panes && !this.entered ? { key: this.moveKey(), doc: this.doc, space: this.doc.space, cx: this.cx, cy: this.cy, zoom: this.zoom, at: this.toScreen(this.cx, this.cy) } : null;
        if (full) full.cardText = gl.text ? gl.text.stats.card > gl.text.stats.canvas : false;   // MW.960
        // what a full redraw costs is mostly the card's (1,000,000 objects: 10 ms of script, 700 ms to the next frame): measure to the next frame
        // …and on the card, a redraw at another zoom that is slow with nothing new sent to it is the canvas's texts at their new size: two running, and it is said of this picture (glMoveFits) until one is fast again
        const zoomed = !!full && !!was && was.key === full.key && was.zoom !== full.zoom && !gl.uploaded;
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => {
          this.drawMs = Math.max(this.lastBaseMs, performance.now() - t0);
          this.logFrame(gl ? 'full-gl' : 'full-canvas', t0, this.drawMs, { script: Math.round(this.lastBaseMs), up: up0 && gl?.stats ? [gl.stats.uploads - up0[0], Math.round(gl.stats.upMs - up0[1])] : null, heap: heap0 ? Math.round(((performance.memory?.usedJSHeapSize || 0) - heap0) / 1048576) : null });
          if (zoomed) { this.slowRuns = this.drawMs > GL_MOVE_MS ? (this.slowRuns || 0) + 1 : 0; this.slowKey = this.slowRuns >= 2 ? full.key : null; }
        });
      }
      this.dirtyBase = false;
    }
    const to = performance.now();
    this.renderOver();
    const om = performance.now() - to; if (om > 30) this.logFrame('overlay', to, om);   // RENDERSTATS: hover and selection outlines, grips, snaps
  }

  /** RENDERSTATS: one redraw — its kind and ms (script; a full redraw to the next frame). */
  logFrame(kind, t0, ms = performance.now() - t0, part = null) { this.frameLog.push([Math.round(t0), kind, Math.round(ms), part]); if (this.frameLog.length > 300) this.frameLog.shift(); }

  /** What the last full picture depends on besides where the view is (a moved picture is shown only while all of it is the same). */
  moveKey() {
    return [this.doc.version, this.doc.pictureVersion || 0, this.orsKey(), this.tw || 0, this.base.width, this.base.height, this.dpr, this.w, this.h, this.x0, this.y0, this.grid, this.lwDisplay, this.lwScale, this.ucs,
      this.colors?.bg, this.colors?.ink, this.colors?.desk, this.underlayKey?.() ?? '', frozenKey(this.peekSet()), this.plotKey()].join('|');   // (MW.24: + the layers a layer walk shows)
  }
  /**
   * A zoom under way on a picture the card draws (glpaint.js), whose full redraw is slow (GL_MOVE_MS: the canvas's texts and metafile
   * pictures at every new size): may the lines be drawn live, sharp in every frame, with the texts and pictures of the last full redraw
   * moved and scaled over and under them? The full redraw follows when the movement rests. `view.glMove = false` turns it off.
   */
  glMoveFits(far = false) {
    const f = this.lastFull;
    if (!f || this.glMove === false || this.noMoveShot || this.panes || this.entered || f.doc !== this.doc || f.space !== this.doc.space || !(this.zoom / f.zoom < 4096 && f.zoom / this.zoom < 4096)) return false;
    if (!this.glOn() || f.key === this.glSlowKey || f.key !== this.moveKey()) return false;
    if (f.cardText) return false;   // MW.960: the texts are the card's, so a full redraw is the fast way (the canvas layers would draw them all again)
    return (this.zoom !== f.zoom && f.key === this.slowKey) || (!far && this.moveShotFits());   // …or wherever the whole last picture would be shown moved (a slow redraw)
  }
  renderGlMove() {
    const f = this.lastFull;
    let l = { under: null, over: null };
    this.penMap = this.plotShow?.pens(this.doc, this.doc.layout) || null;   // MW.849
    try { l = this._gl.layers(this, this.base); } catch (err) { console.warn('glpaint: no texts while zooming —', err?.message || err); this.glMove = false; }   // (this frame: the lines alone; then as before)
    this.penMap = null;
    this.glPart = 'lines';
    this.glShots = { under: l.under && { ...f, canvas: l.under }, over: l.over && { ...f, canvas: l.over } };
    const t0 = performance.now();
    try { this.renderBase(); } finally { this.glPart = undefined; this.glShots = null; }
    this.glMoves = (this.glMoves || 0) + 1;
    // lines the card itself is slow at (three such frames running): the whole last picture moved, as before
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => { this.glSlow = performance.now() - t0 > MOVE_SHOT_MS ? (this.glSlow || 0) + 1 : 0; if (this.glSlow >= 3) this.glSlowKey = f.key; });
    clearTimeout(this._restTimer);
    this._restTimer = setTimeout(() => { this._restTimer = 0; this._otherBase = true; this.invalidate(true); }, MOVE_REST_MS);
  }
  /** A zoom under way (renderGlMove): the last full redraw's pictures ('under') or texts ('over'), where they are now. */
  drawGlShot(ctx, which) {
    const m = this.glShots?.[which];
    if (!m) return;
    ctx.imageSmoothingEnabled = true;
    this.drawShot(ctx, m);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  takeMoveShot() {
    const ok = Math.max(this.lastBaseMs || 0, this.drawMs || 0) > MOVE_SHOT_MS && !this.panes && !this.entered && typeof document !== 'undefined' && !this.noMoveShot;
    if (!ok) { this.moveShot = null; return; }
    let c = this.moveShot?.canvas;
    if (!c) c = document.createElement('canvas');
    if (c.width !== this.base.width || c.height !== this.base.height) { c.width = this.base.width; c.height = this.base.height; }
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.drawImage(this.base, 0, 0);
    this.moveShot = { canvas: c, key: this.moveKey(), doc: this.doc, space: this.doc.space, cx: this.cx, cy: this.cy, zoom: this.zoom, at: this.toScreen(this.cx, this.cy) };
  }
  moveShotFits() {
    const m = this.moveShot;
    return !!m && m.doc === this.doc && m.space === this.doc.space && !this.panes && !this.entered && m.key === this.moveKey() && this.zoom / m.zoom < 64 && m.zoom / this.zoom < 64;
  }
  /**
   * The last full picture, moved and scaled to where the view is now; the full redraw follows when the movement rests. Under it the
   * backdrops (the whole space, four times the view around it: buildBackdrop) fill what the moved picture no longer covers, so a
   * zoom out on a big drawing no longer shows an empty sheet around a shrinking picture until it rests.
   */
  drawMoveShot() {
    const m = this.moveShot, ctx = this.bctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.doc.layout ? this.colors.desk : this.colors.bg;
    ctx.fillRect(0, 0, this.base.width, this.base.height);
    ctx.imageSmoothingEnabled = true;
    const key = m.key;
    for (const b of this.backdrops || []) if (b.key === key && b.doc === this.doc && b.space === this.doc.space) this.drawShot(ctx, b);
    this.drawShot(ctx, m);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.movedShots = (this.movedShots || 0) + 1;
    clearTimeout(this._restTimer);
    this._restTimer = setTimeout(() => { this._restTimer = 0; this._otherBase = true; this.invalidate(true); }, MOVE_REST_MS);
  }

  /** A picture taken at view (cx, cy, zoom), moved and scaled to where the view is now: a screen point q of it lands at p + k (q − at). */
  drawShot(ctx, m) {
    const d = this.dpr, k = this.zoom / m.zoom, p = this.toScreen(m.cx, m.cy);
    ctx.setTransform(k, 0, 0, k, d * (p.x - k * m.at.x + this.x0 * (1 - k)), d * (p.y - k * m.at.y + this.y0 * (1 - k)));
    ctx.drawImage(m.canvas, 0, 0);
  }
  scheduleBackdrop() {
    clearTimeout(this._bdTimer); this._bdTimer = 0;
    if (this.moveShot && typeof setTimeout === 'function') this._bdTimer = setTimeout(() => this.buildBackdrop(), BACKDROP_IDLE_MS);
  }
  /**
   * While the view rests, one picture under the moved one (drawMoveShot) is made per pause, each a full redraw into a canvas of its own:
   * the whole space (made again only when the drawing changes) and four times the view around where it is (again once the view has
   * left it). Only for drawings slow enough to move a picture at all (takeMoveShot); none on split screen, in a viewport or a turned view.
   */
  buildBackdrop() {
    this._bdTimer = 0;
    if (!this.moveShot || this._restTimer || this.dirtyBase || this.panes || this.entered || this.tw || typeof document === 'undefined') return;
    const key = this.moveKey(), doc = this.doc, space = doc.space;
    this.backdrops = (this.backdrops || []).filter((b) => b.key === key && b.doc === doc && b.space === space);
    const halfW = this.w / 2, halfH = this.h / 2;
    const covers = (b) => Math.abs(this.cx - b.cx) + halfW / this.zoom <= halfW / b.zoom && Math.abs(this.cy - b.cy) + halfH / this.zoom <= halfH / b.zoom;
    let want = null, allZ = 0;
    const all = this.backdrops.find((b) => b.kind === 'all'), e = all ? null : this.extents();
    const allWant = e && validBounds(e) ? { kind: 'all', cx: (e.minX + e.maxX) / 2, cy: (e.minY + e.maxY) / 2, zoom: Math.min(this.w / Math.max(e.maxX - e.minX, 1e-9), this.h / Math.max(e.maxY - e.minY, 1e-9)) * 0.95 } : null;
    allZ = all ? all.zoom : allWant ? allWant.zoom : 0;
    const near = this.backdrops.find((b) => b.kind === 'near');   // the nearer one first: what a zoom out shows first
    if ((!near || !covers(near) || near.zoom > this.zoom / 2 || near.zoom < this.zoom / 8) && this.zoom / 4 > allZ * 1.5) want = { kind: 'near', cx: this.cx, cy: this.cy, zoom: this.zoom / 4 };
    else if (allWant && allWant.zoom < this.zoom * 0.75) want = allWant;
    if (!want) return;
    const shot = this.renderShotAt(want.cx, want.cy, want.zoom);
    if (!shot) return;
    this.backdrops = this.backdrops.filter((b) => b.kind !== want.kind);
    this.backdrops.push({ ...shot, kind: want.kind, key, doc, space });
    this.backdrops.sort((a, b) => (a.kind === 'all' ? -1 : 1) - (b.kind === 'all' ? -1 : 1));   // the whole space first, under the rest
    this.scheduleBackdrop();   // the next one at the next pause
  }
  /** A full redraw at another view into a canvas of its own, the screen's size; the view and its canvas are put back. */
  renderShotAt(cx, cy, zoom) {
    const c = document.createElement('canvas');
    c.width = this.base.width; c.height = this.base.height;
    const g = c.getContext('2d');
    if (!g) return null;
    const saved = { base: this.base, bctx: this.bctx, cx: this.cx, cy: this.cy, zoom: this.zoom };
    let at;
    this.base = c; this.bctx = g; this.cx = cx; this.cy = cy; this.zoom = zoom;
    try { this.renderBase(); at = this.toScreen(cx, cy); } catch { return null; } finally { Object.assign(this, saved); }
    return { canvas: c, cx, cy, zoom, at };
  }

  renderBase() {
    const ctx = this.bctx;
    if (!this.panes) { if (this.entered) this.renderEntered(ctx); else this.renderSpace(ctx, this.doc.space); return; }
    // split screen: the gaps between panes in the desk tone, then every pane in its own clip
    this.syncPane();
    this.followLinked();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.colors.desk;
    ctx.fillRect(0, 0, this.base.width, this.base.height);
    // a pane that is not active and has not changed is copied back from its last picture (Q.2: panning one pane on the
    // biggest drawing redraws one pane, not four)
    const act = this.panes.list[this.panes.active], d = this.dpr;
    for (const p of this.panes.list) {
      const r = p.rect, sx = Math.round(d * r.x), sy = Math.round(d * r.y), sw = Math.max(1, Math.round(d * r.w)), sh = Math.max(1, Math.round(d * r.h));
      const pu = this.paneDoc(p).ucs;
      const key = p === act ? null : [this.paneDoc(p).version, p.cx, p.cy, p.zoom, p.tw || 0, pu ? pu.x + ',' + pu.y + ',' + pu.ang : '', sx, sy, sw, sh, this.grid, this.lwDisplay, this.lwScale, this.ucs, this.colors.bg, this.colors.ink, this.underlayKey?.() ?? '', this.orsKey(), this.plotKey(this.doc.layouts.find((l) => l.entities === p.space) || null)].join('|');   // ORS.5 / ORS.28
      const shot = this.paneShots.get(p);
      if (key && shot && shot.key === key && this.paneDoc(p) === shot.doc && p.space === shot.space) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(shot.canvas, sx, sy);
        continue;
      }
      this.inPane(ctx, p, () => (p === act && this.entered ? this.renderEntered(ctx) : this.renderSpace(ctx, p.space)));
      if (key && typeof document !== 'undefined') {
        const c = shot?.canvas || document.createElement('canvas');
        if (c.width !== sw || c.height !== sh) { c.width = sw; c.height = sh; }
        const cc = c.getContext('2d');
        cc.clearRect(0, 0, sw, sh);
        cc.drawImage(this.base, sx, sy, sw, sh, 0, 0, sw, sh);
        this.paneShots.set(p, { canvas: c, key, doc: this.paneDoc(p), space: p.space });
      }
    }
  }

  /** Fill the active pane (device pixels). */
  fillPane(ctx, color) {
    const d = this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(d * this.x0), Math.floor(d * this.y0), Math.ceil(d * this.w) + 1, Math.ceil(d * this.h) + 1);
  }

  /** One space (the model or a sheet's entities) into the active pane. */
  renderSpace(ctx, space) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const lay = this.doc.layouts.find((l) => l.entities === space) || null;
    this.spaceLayout = lay;
    this.penMap = this.plotShow?.pens(this.doc, lay) || null;   // MW.849: viewports too take the sheet's table, as a plot does
    try { this.drawSpace(ctx, space, lay); if (this.glShots) this.drawGlShot(ctx, 'over'); } finally { this.spaceLayout = undefined; this.penMap = null; }
  }
  drawSpace(ctx, space, lay) {
    if (!lay) {
      this.fillPane(ctx, this.colors.bg);
      if (this.grid) this.drawGrid(ctx);
      this.underlay?.(ctx, this.T, this);   // a point cloud under the drawing (0.5 SG.1, cloud-cad.js)
      if (this.glShots) this.drawGlShot(ctx, 'under');
      if (this.pendingCache?.map !== space) this.drawCache(ctx, this.cacheOf(space, space === this.doc.model ? this.peekSet() : null, this.focus()), this.T);   // MW.24: a layer walk shows the model through its own set   // 0.11 PERF.9: while its picture is being built in slices, the background only
      if (this.originMark) this.drawOriginMark(ctx);   // PLAN2D.7 part 4: a marker at the drawing's 0,0 (Settings, off by default)
      if (this.ucs !== false) this.drawUcs(ctx);   // Settings › CadCraft › Corner indicator: axis icon (default)
      return;
    }
    // a layout: the sheet on the desk, the model through each viewport, then the sheet's own lines
    const d = this.dpr, p = lay.paper, col = this.colors;
    this.fillPane(ctx, col.desk);
    const a = this.toScreen(p.x0, p.y0 + p.h), b = this.toScreen(p.x0 + p.w, p.y0);
    ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0);
    ctx.fillStyle = col.bg;
    // the paper's soft shadow (SHEET_LOOK), only while an edge of the paper is in the pane
    const m = SHEET_LOOK.blur + 2, edgeSeen = a.x > -m || a.y > -m || b.x < this.w + m || b.y < this.h + m;
    if (col.shadow && edgeSeen) { ctx.save(); ctx.shadowColor = col.shadow; ctx.shadowBlur = SHEET_LOOK.blur * d; ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); ctx.restore(); }
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.strokeStyle = col.edge || col.ink2; ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(a.x) + 0.5, Math.round(a.y) + 0.5, Math.round(b.x - a.x), Math.round(b.y - a.y));
    if (this.glShots) this.drawGlShot(ctx, 'under');
    const cache = this.cacheOf(space, null, this.focus());
    if (cache.viewports.length) {
      for (const vp of cache.viewports) {
        if (vp.on === false) continue;   // a viewport turned off (P.7) shows its frame only
        const is3 = is3dViewport(vp), model = is3 ? null : this.cacheOf(this.doc.model, this.vpFrozen(vp), { x: vp.cx, y: vp.cy, k: this.zoom * (vp.s || 1) });   // without the layers frozen in this viewport (VP.1)
        const M = this.vpOverride?.id === vp.id ? this.vpOverride.M : viewportMatrix(vp);   // the entered one as it shows now (VP.4)
        const c = viewportOutline(vp).map((q) => this.toScreen(q.x, q.y));   // ORS.16: clipped to its outline
        ctx.save();
        ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0);
        ctx.beginPath(); ctx.moveTo(c[0].x, c[0].y); for (const q of c.slice(1)) ctx.lineTo(q.x, q.y); ctx.closePath();
        ctx.clip();
        this.underlay?.(ctx, mul(this.T, M), this);   // the point cloud through the viewport too (SG.1)
        const adj = adjOfViewport(vp);   // MW.87: brightness, contrast, fade, saturation, hue of this viewport (inside it too: what is seen is what plots)
        this.vpAdj = adj ? this.vpPaintOf(adj) : null;
        const cb = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
        for (const q of c) { cb.x0 = Math.min(cb.x0, q.x); cb.y0 = Math.min(cb.y0, q.y); cb.x1 = Math.max(cb.x1, q.x); cb.y1 = Math.max(cb.y1, q.y); }
        try { if (is3) paint3d(ctx, this, vp); else this.drawCache(ctx, model, mul(this.T, M), cb); } finally { this.vpAdj = null; }   // MW.504: a 3D view draws the solids
        if (this.insideNow && this.insideNow.map === space && vp.id !== this.insideNow.id && restMode(this.insideSet, 'vp') === 'fade') {   // MW.90: another viewport's content, paled with the rest: the paper colour over it
          ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0);   // (drawCache leaves its own transform; the box below is in CSS px of the pane)
          ctx.globalAlpha = 1 - restAlpha(this.insideSet); ctx.fillStyle = this.colors.bg;
          const xs = c.map((q) => q.x), ys = c.map((q) => q.y); ctx.fillRect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
        }
        ctx.restore();
      }
    }
    this.drawCache(ctx, cache, this.T);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** Stroke and fill a cache through T (world → CSS px). */
  drawCache(ctx, cache, T, clip = null) {   // clip { x0, y0, x1, y1 } (CSS px in the pane): nothing outside it shows (a viewport's box)
    if (cache.geo) {   // a picture kept for the graphics card: glpaint.js draws it (the same runs, in the same order)
      let ok = false;
      try { ok = !!this._gl?.ok && this._gl.drawCache(this, ctx, cache, T, clip); } catch (err) { console.warn('glpaint: failed, the canvas draws from now on —', err?.message || err); this.glFailed = true; this.glWhy = String(err?.message || err); }
      if (!ok) {   // the card is gone: the pictures are built for the canvas and drawn in the next frame (asked for once this redraw is over: it forgets what was asked during it)
        if (this._gl?.ok) { this.glFailed = true; this.glWhy = t('view.gl-no-draw'); }   // …or it would not draw onto this canvas: it is not asked again
        this.caches = new WeakMap(); this.frzCaches = new WeakMap();
        queueMicrotask(() => this.invalidate(true));
      }
      return;
    }
    const d = this.dpr, o = cache.origin, k = Math.hypot(T[0], T[1]);
    const adj = this.vpAdj?.adj || null;   // MW.87
    if (cache.pdfs?.length && this.pdfPaint) this.pdfPaint(ctx, cache.pdfs, T, { dpr: d, ox: this.x0, oy: this.y0, zoom: k, adj, onReady: () => this.invalidate(true) });
    if (cache.pictures?.length) drawPictures(ctx, adj ? cache.pictures.map((p) => pictureThrough(p, adj)) : cache.pictures, T, { doc: this.doc, dpr: d, ox: this.x0, oy: this.y0, onReady: () => this.invalidate(true) });
    ctx.setTransform(d * T[0], d * T[1], d * T[2], d * T[3], d * (T[0] * o.x + T[2] * o.y + T[4] + this.x0), d * (T[1] * o.x + T[3] * o.y + T[5] + this.y0));
    const base = [d * T[0], d * T[1], d * T[2], d * T[3], d * (T[0] * o.x + T[2] * o.y + T[4] + this.x0), d * (T[1] * o.x + T[3] * o.y + T[5] + this.y0)];
    const layers = cache.runs ? (cache.runs.length ? cache.runs : [{ paths: [], fills: [], masks: [], over: [], texts: [] }]) : [cache];
    const refs = cache.placed ? this.refPainter(ctx, clip) : null;   // the blocks drawn by reference (blockforms.js)
    const lod = this.lod !== false && cache.t0 ? lodLevel(cache.t0, d * k, dotFor(cache.segs, this.lodDot)) : 0;   // objects under a pixel at this zoom: their marks, not their lines (blockforms.js)
    // PERF.28: a segmented picture strokes and fills only the batches of segments that reach into the pane (the card culls its own: glgeom.js seenRanges)
    this._win = cache.seg ? this.worldWindow(T, k, Math.max(64, 2 * (this.lwShown ? lwWidest(this.paperPxPerMm(), this.lwScaleShown) : 1))) : null;
    let clips = null;   // VX.6: the clipping masks the canvas is inside of (a save() each), outer first
    for (let i = 0; i < layers.length; i++) {
      if (i) ctx.setTransform(...base);
      const run = layers[i], want = run.cl || null;
      if (clips || want) clips = this.clipsTo(ctx, clips || [], want || [], base, o);
      if (run.bm) ctx.globalCompositeOperation = run.bm;
      this.drawRun(ctx, run, T, k, d, i === layers.length - 1 ? cache : null, base, refs, lod);
      if (run.bm) ctx.globalCompositeOperation = 'source-over';
    }
    if (clips) this.clipsTo(ctx, clips, [], base, o);
    this._win = null;
  }
  /** The part of the world the pane shows through T (CSS px per world unit, any turn), grown by `pad` px on every side: { minX, minY, maxX, maxY }. */
  worldWindow(T, k, pad = 64) {
    const det = T[0] * T[3] - T[1] * T[2];
    if (!Number.isFinite(det) || Math.abs(det) < 1e-300) return null;
    const win = emptyBounds(), w = this.w + 2 * pad, h = this.h + 2 * pad;
    for (const [sx, sy] of [[-pad, -pad], [w - pad, -pad], [w - pad, h - pad], [-pad, h - pad]]) {
      const dx = sx - T[4], dy = sy - T[5];
      growPt(win, (T[3] * dx - T[2] * dy) / det, (-T[1] * dx + T[0] * dy) / det);
    }
    return validBounds(win) ? win : null;
  }
  /** Is a batch of a segmented picture wholly outside the pane? (`win`: the box of its segment's lines and fills.) */
  offPane(p) { const b = p.win, w = this._win; return !!b && !!w && (b.x1 < w.minX || b.x0 > w.maxX || b.y1 < w.minY || b.y0 > w.maxY); }
  /** VX.6: from the clips on the canvas (`cur`) to the ones a run wants: restore what no longer applies, clip to the new ones (rings in the cache's coordinates). → the clips now on */
  clipsTo(ctx, cur, want, base, o) {
    let n = 0;
    while (n < cur.length && n < want.length && cur[n] === want[n]) n++;
    for (let i = cur.length; i > n; i--) ctx.restore();
    const now = cur.slice(0, n);
    for (let i = n; i < want.length; i++) {
      const c = want[i];
      ctx.save();
      ctx.setTransform(...base);
      const path = new Path2D();
      for (const l of c.loops) { path.moveTo(l[0] - o.x, l[1] - o.y); for (let j = 2; j + 1 < l.length; j += 2) path.lineTo(l[j] - o.x, l[j + 1] - o.y); path.closePath(); }
      ctx.clip(path, 'nonzero');
      now.push(c);
    }
    return now.length || want.length ? now : null;
  }

  /** What draws a picture's block references on ctx (blockforms.js): colours and lineweights as the view shows them, nothing outside the
   *  pane (and `clip`, CSS px in the pane) drawn. */
  refPainter(ctx, clip = null) {
    const d = this.dpr, lwOn = this.lwShown, ppm = lwOn ? this.paperPxPerMm() : 0, m = (lwOn ? lwWidest(ppm, this.lwScaleShown) : 1) + 2;   // the widest stroke
    const x0 = Math.max(0, clip ? clip.x0 : 0) - m, y0 = Math.max(0, clip ? clip.y0 : 0) - m, x1 = Math.min(this.w, clip ? clip.x1 : this.w) + m, y1 = Math.min(this.h, clip ? clip.y1 : this.h) + m;
    return new RefPainter(ctx, { ink: (c) => this.ink(c), bg: this.colors.bg, lw: lwOn ? (w, c) => lwPixels(this.penLw(w, c), ppm, this.lwScaleShown) : () => 1, d, lod: this.lod !== false,
      clip: { x0: d * (x0 + this.x0), y0: d * (y0 + this.y0), x1: d * (x1 + this.x0), y1: d * (y1 + this.y0) } });
  }

  /** One draw-order run (ORS.4): its fills, its lines, its text masks, its texts; the last run also draws the points and construction lines
   *  (screen-fixed marks, over everything as before). */
  drawRun(ctx, cache, T, k, d, last, base = null, refs = null, lod = 0) {
    const own = cache;
    ctx.lineWidth = 1 / k;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const f of cache.fills) {
      if (f.form) { refs.fills(f, base); ctx.setTransform(...base); continue; }   // a block's fills, where the reference is in the objects' order
      if (this.offPane(f)) continue;
      if (f.grad) { paintGradient(ctx, f.path, this.vpAdj || this.penMap ? { ...f.grad, stops: f.grad.stops.map(([at, c, op]) => (op === undefined ? [at, this.ink(c)] : [at, this.ink(c), op])) } : f.grad, f.alpha ?? 1); continue; }   // ORS.7 (MW.87: an adjusted viewport's stops)
      ctx.fillStyle = f.wipe ? this.colors.bg : this.ink(f.color);
      ctx.globalAlpha = (f.wipe || f.solid ? SOLID_ALPHA : 0.18) * (f.alpha ?? 1);
      ctx.fill(f.path, 'nonzero');
    }
    ctx.globalAlpha = 1;
    // the lines, chunk by chunk in the order they were begun (blockforms.js): a batch, the marks that stand for the objects under a pixel
    // at this zoom (level `lod`), or a piece of a block drawn by reference, through its own matrix
    for (const p of cache.lines || cache.paths) {
      if (p.item) { refs.piece(p, base, d * k); ctx.setTransform(...base); continue; }
      if (p.lvl !== undefined ? p.lvl !== lod : p.cls < lod) continue;
      if (this.offPane(p)) continue;
      ctx.globalAlpha = p.alpha ?? 1;
      ctx.strokeStyle = this.ink(p.color);
      ctx.lineWidth = this.lwShown ? lwPixels(this.penLw(p.lw, p.color), this.paperPxPerMm(), this.lwScaleShown) / k : 1 / k;
      if (p.cap || p.join) { ctx.lineCap = p.cap || 'round'; ctx.lineJoin = p.join || 'round'; ctx.miterLimit = p.miter || 10; ctx.stroke(p.path); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.miterLimit = 10; }   // VX.8: an object's own ends and corners (api.strokes)
      else ctx.stroke(p.path);
    }
    if (refs && cache.refs?.length) refs.flush();   // the references too small to draw
    ctx.globalAlpha = 1;
    if (cache.masks?.length) {   // text background masks (WL.8): over the lines, under the text
      ctx.setTransform(d * T[0], d * T[1], d * T[2], d * T[3], d * (T[4] + this.x0), d * (T[5] + this.y0));
      for (const m of cache.masks) {
        ctx.fillStyle = m.wipe || this.penMap?.mono ? this.colors.bg : this.ink(m.color);
        ctx.beginPath(); ctx.moveTo(m.loop[0], m.loop[1]); for (let i = 2; i + 1 < m.loop.length; i += 2) ctx.lineTo(m.loop[i], m.loop[i + 1]); ctx.closePath(); ctx.fill();
      }
      if (cache.over?.length) {   // the lines drawn after a mask and across it: over it
        ctx.setTransform(...base);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (const p of cache.over) {
          if (this.offPane(p)) continue;
          ctx.globalAlpha = p.alpha ?? 1;
          ctx.strokeStyle = this.ink(p.color);
          ctx.lineWidth = this.lwShown ? lwPixels(this.penLw(p.lw, p.color), this.paperPxPerMm(), this.lwScaleShown) / k : 1 / k;
          ctx.stroke(p.path);
        }
        ctx.globalAlpha = 1;
      }
    }
    if (!last) { this.drawTexts(ctx, cache.texts, T); return; }
    // points: a small cross, fixed on screen
    ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0);
    cache = last;
    // construction lines (DR.6): each clipped to the pane (a viewport's clip is already on the canvas)
    for (const r of cache.rays || []) {
      const w = this.lwShown ? lwPixels(this.penLw(r.lw, r.color), this.paperPxPerMm(), this.lwScaleShown) : 1;
      const s = this.screenRay(r.e, T, 4 + w / 2);   // past the pane by half the stroke, so a wide one has no notch at the edge
      if (!s) continue;
      ctx.strokeStyle = this.ink(r.color);
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(s[0].x, s[0].y); ctx.lineTo(s[1].x, s[1].y); ctx.stroke();
    }
    ctx.lineWidth = 1;
    // one stroke per stretch of points of one colour, not one per point (the 7,600 points in the blocks of a stage)
    let crosses = null, of = null;
    for (const p of cache.points) {
      const s = ap(T, p.x, p.y);
      if (s.x < -5 || s.y < -5 || s.x > this.w + 5 || s.y > this.h + 5) continue;
      if (p.color !== of) { if (crosses) { ctx.strokeStyle = this.ink(of); ctx.stroke(crosses); } crosses = new Path2D(); of = p.color; }
      crosses.moveTo(s.x - 3, s.y); crosses.lineTo(s.x + 3, s.y); crosses.moveTo(s.x, s.y - 3); crosses.lineTo(s.x, s.y + 3);
    }
    if (crosses) { ctx.strokeStyle = this.ink(of); ctx.stroke(crosses); }
    this.drawTexts(ctx, own.texts, T);
  }

  drawTexts(ctx, texts, T = this.T) {
    const d = this.dpr, k = Math.hypot(T[0], T[1]);
    for (const { e, color, alpha } of texts) {
      const hpx = e.h * k;
      if (hpx < 1.5) continue;
      const s = ap(T, e.x, e.y);
      const reach = (String(e.s).length + 2) * hpx * 1.5;
      if (s.x < -reach || s.y < -reach || s.x > this.w + reach || s.y > this.h + reach) continue;
      const lay = textLayout(e);
      ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0);
      ctx.globalAlpha = alpha ?? 1;
      placeText(ctx, e, lay, { scale: k, turn: Math.atan2(T[1], T[0]), x: s.x, y: s.y, color, fill: this.ink(color), family: DRAWING_FONT, paint: (c) => this.ink(c) });
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** The angle of the UCS X axis in the space being drawn (the model; sheets have none). */
  ucsAngle() { const u = this.doc.inModel && this.spaceLayout == null ? this.doc.ucs : null; return u ? u.ang : 0; }
  ucsOrigin() { const u = this.doc.inModel && this.spaceLayout == null ? this.doc.ucs : null; return u ? { x: u.x, y: u.y } : { x: 0, y: 0 }; }

  /** The distance between grid lines at this zoom: the drawing's own (GRID, gridspec.js) or an automatic one. Grid snap goes by it, also while the grid is hidden and on a sheet, which shows none. */
  get gridStep() {
    const own = gridOf(this.doc.meta);
    if (own.set) return own.step;
    const target = 14 / this.zoom, p10 = Math.pow(10, Math.floor(Math.log10(target)));
    return [1, 2, 5, 10].map((k) => k * p10).find((s) => s >= target);
  }

  drawGrid(ctx) {
    // spacing: a power of ten (×1, ×2, ×5) at least 14 px apart; lines along the UCS axes (DR.8)
    const own = gridOf(this.doc.meta), step = this.gridStep;   // GRID: spacing and every-Nth-line of the drawing's own
    const major = step * (own.set ? own.major : 5);
    const tooDense = own.set && step * this.zoom < MIN_PX;   // the grid's own spacing at this zoom: lines closer than a few pixels are not drawn
    const a = this.ucsAngle(), o = this.ucsOrigin(), ca = Math.cos(a), sa = Math.sin(a);
    const G = mul(this.T, [ca, sa, -sa, ca, o.x, o.y]);   // UCS → screen
    const Gi = inverse(G);
    const cs = [[0, 0], [this.w, 0], [this.w, this.h], [0, this.h]].map(([x, y]) => ap(Gi, x, y));
    const u0 = Math.min(...cs.map((q) => q.x)), u1 = Math.max(...cs.map((q) => q.x)), v0 = Math.min(...cs.map((q) => q.y)), v1 = Math.max(...cs.map((q) => q.y));
    const square = Math.abs(G[1]) < 1e-9 * Math.abs(G[0]) && Math.abs(G[2]) < 1e-9 * Math.abs(G[3]);   // screen-aligned: crisp pixels
    const d = this.dpr;
    ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0);
    ctx.lineWidth = 1;
    const lim = this.doc.inModel && this.spaceLayout == null ? limitsOf(this.doc.meta) : null;
    const gridClip = !!(lim?.set && lim.on);   // FX: the grid is held inside the limits only while they are ON; OFF shows the full grid (the outline stays, dashed)
    if (gridClip) {   // D8.2: with drawing limits ON the grid fills them and nothing else
      ctx.save();
      ctx.beginPath();
      [[lim.x0, lim.y0], [lim.x1, lim.y0], [lim.x1, lim.y1], [lim.x0, lim.y1]].forEach(([x, y], i) => { const q = ap(this.T, x, y); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
      ctx.closePath();
      ctx.clip();
    }
    if (this.isoGrid?.(ctx, step, major)) { /* ORS.10: drawn isometric (isodraft.js drawIsoGrid) */ } else
    for (const [s, alpha] of tooDense ? [[major, 1]] : own.set && own.major === 1 ? [[step, 1]] : [[step, 0.45], [major, 1]]) {
      if (s * this.zoom < MIN_PX && own.set) continue;
      if ((u1 - u0) / s > 4000 || (v1 - v0) / s > 4000) continue;
      ctx.strokeStyle = this.colors.grid;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (let u = Math.ceil(u0 / s) * s; u <= u1; u += s) {
        const p = ap(G, u, v0), q = ap(G, u, v1);
        if (square) { const sx = Math.round(p.x) + 0.5; ctx.moveTo(sx, 0); ctx.lineTo(sx, this.h); } else { ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); }
      }
      for (let v = Math.ceil(v0 / s) * s; v <= v1; v += s) {
        const p = ap(G, u0, v), q = ap(G, u1, v);
        if (square) { const sy = Math.round(p.y) + 0.5; ctx.moveTo(0, sy); ctx.lineTo(this.w, sy); } else { ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); }
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (gridClip) ctx.restore();
    if (lim?.set) {
      // the limits' outline (0.8 D8.2 gap closed, cad_PART_3): a line round the rectangle, on while the limits are on, a dashed one while they only show
      ctx.save();
      ctx.strokeStyle = this.colors.ink2; ctx.lineWidth = 1; ctx.globalAlpha = lim.on ? 0.9 : 0.5;
      ctx.setLineDash(lim.on ? [] : [6, 4]);
      ctx.beginPath();
      [[lim.x0, lim.y0], [lim.x1, lim.y0], [lim.x1, lim.y1], [lim.x0, lim.y1]].forEach(([x, y], i) => { const q = ap(this.T, x, y); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
      ctx.closePath(); ctx.stroke();
      ctx.restore();
    }
  }

  /** PLAN2D.7 part 4: a small circle with a cross at the world origin (0,0), in the ink colour, kept the same size on screen. */
  drawOriginMark(ctx) {
    const d = this.dpr, o = this.toScreen(0, 0);
    if (!(o.x > -20 && o.y > -20 && o.x < this.w + 20 && o.y < this.h + 20)) return;
    ctx.save();
    ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0);
    ctx.strokeStyle = this.colors.action; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.arc(o.x, o.y, 6, 0, TAU); ctx.moveTo(o.x - 11, o.y); ctx.lineTo(o.x + 11, o.y); ctx.moveTo(o.x, o.y - 11); ctx.lineTo(o.x, o.y + 11); ctx.stroke();
    ctx.restore();
  }

  /** Where the UCS icon sits now (ucsicon.js: the corner, or the UCS origin when UCSICON Origin is on and the icon fits). `u`: a system being dragged to. */
  ucsIconPlace(u) {
    const cur = u === undefined ? (this.doc.inModel && this.spaceLayout == null ? this.doc.ucs : null) : u;
    return iconPlace({ w: this.w, h: this.h, tw: this.tw || 0, toScreen: (x, y) => this.toScreen(x, y) }, cur, this.iconOpts, { cube: false });
  }
  drawUcs(ctx) {
    // the axes of the UCS as they lie on screen (DR.8: it turns with the view); a small square marks the world UCS.
    // While the icon is selected the overlay draws it (with its grips), so the picture leaves it out.
    if (this.state.ucsIcon) return;
    this.paintUcsIcon(ctx, this.ucsIconPlace(), !this.doc.ucs || !this.doc.inModel);
  }
  /** UCSMAN's preview: the axes of system `u` ({x, y, ang} | null for the world) at its origin, in the action colour, a constant size on screen. */
  paintUcsAxes(ctx, u) {
    const d = this.dpr, o = this.toScreen(u ? u.x : 0, u ? u.y : 0), phi = (u ? u.ang : 0) - (this.tw || 0), L = 48;
    const ux = Math.cos(phi), uy = -Math.sin(phi), vx = -Math.sin(phi), vy = -Math.cos(phi);
    ctx.save();
    ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0);
    ctx.setLineDash([]); ctx.strokeStyle = this.colors.action; ctx.fillStyle = this.colors.action; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + ux * L, o.y + uy * L); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + vx * L, o.y + vy * L); ctx.stroke();
    ctx.beginPath(); ctx.arc(o.x, o.y, 3.5, 0, TAU); ctx.fill();
    ctx.font = '700 12px ' + this.colors.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('X', o.x + ux * (L + 10), o.y + uy * (L + 10)); ctx.fillText('Y', o.x + vx * (L + 10), o.y + vy * (L + 10));
    ctx.restore();
  }
  /** The icon at `pl` (ucsicon.js iconPlace): `sel` draws it in the action colour with its three grips (square at the origin, round at the arms' ends). */
  paintUcsIcon(ctx, pl, world, sel = false, hot = null, grip = 5) {
    const d = this.dpr, L = ICON_L, { x, y, ux, uy, vx, vy } = pl;
    ctx.save();
    ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0);
    ctx.setLineDash([]);
    ctx.strokeStyle = sel ? this.colors.action : this.colors.ink2; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = sel ? 2.25 : 1.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ux * L, y + uy * L); ctx.moveTo(x, y); ctx.lineTo(x + vx * L, y + vy * L); ctx.stroke();
    if (world) { ctx.lineWidth = 1; ctx.strokeRect(x - 3.5, y - 3.5, 7, 7); }
    ctx.font = '600 11px ' + this.colors.font;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('X', x + ux * (L + 8), y + uy * (L + 8)); ctx.fillText('Y', x + vx * (L + 8), y + vy * (L + 8));
    if (sel) {
      const g = gripPoints(pl);
      ctx.lineWidth = 1.25;
      for (const k of ['origin', 'x', 'y']) {
        const q = g[k], h = hot === k;
        ctx.beginPath();
        if (k === 'origin') ctx.rect(q.x - grip, q.y - grip, grip * 2, grip * 2); else ctx.arc(q.x, q.y, grip, 0, TAU);
        ctx.fillStyle = h ? this.colors.action : this.colors.bg; ctx.fill(); ctx.strokeStyle = this.colors.action; ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Stroke an entity (with block expansion) in screen space on the overlay. */
  /** A construction line (xline / ray) through T (world → pane CSS px) clipped to the pane, as two screen points, or null. */
  screenRay(e, T = this.T, pad = 4) {
    const p = ap(T, e.x, e.y), dv = { x: T[0] * e.dx + T[2] * e.dy, y: T[1] * e.dx + T[3] * e.dy };
    const c = clipInfinite(p, dv, { minX: -pad, minY: -pad, maxX: this.w + pad, maxY: this.h + pad }, e.type === 'ray');
    return c ? [{ x: p.x + dv.x * c[0], y: p.y + dv.y * c[0] }, { x: p.x + dv.x * c[1], y: p.y + dv.y * c[1] }] : null;
  }

  /** A command's hatch preview (HATCH and its panel): the pattern's lines, or the fill for a solid one or one too dense to draw,
   *  in the hatch's colour, as it will be drawn; so a change of pattern, scale or colour shows before the hatch is made. */
  drawPreviewHatches(ctx, hs) {
    ctx.save();
    ctx.setLineDash([]);
    for (const e of hs) {
      let col;
      try { col = this.ink(resolveColor(this.doc, e)); } catch { col = this.colors.ink; }
      let lines = null;
      if (!e.solid) { try { lines = hatchLines(e, this.doc); } catch { lines = null; } }
      ctx.beginPath();
      if (lines) {
        for (const q of lines) if (q.k === 'L') { const a = this.toScreen(q.x1, q.y1), b = this.toScreen(q.x2, q.y2); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
        ctx.strokeStyle = col; ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.stroke();
      } else {
        for (const l of e.loops) for (let i = 0; i + 1 < l.length; i += 2) { const q = this.toScreen(l[i], l[i + 1]); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }
        ctx.fillStyle = col; ctx.globalAlpha = e.solid ? 0.75 : 0.35; ctx.fill('evenodd');
      }
    }
    ctx.restore();
  }

  traceEntity(ctx, e) {
    if (UNBOUNDED.has(e.type)) { const s = this.screenRay(e); if (s) { ctx.moveTo(s[0].x, s[0].y); ctx.lineTo(s[1].x, s[1].y); } return; }
    if (e.type === 'insert') {   // an OLE object shown as its picture (ole.js): its frame; the parts of its metafile are not what is on screen
      const blk = this.doc.blocks.get(e.block), fr = blk?.entities?.[0];
      if (fr?.ole && fr.pic && blk.entities[1]?.mfp && paintsMetafiles()) { const m = insertMatrix(e, blk); e = { type: 'poly', closed: true, pts: fr.pts.map((p) => ({ ...mApply(m, p), b: 0 })) }; }
    }
    if (e.type === 'insert' && !this.tw && this.traceInsert(ctx, e)) return;
    const ps = e.type === 'ellipse' ? ellipseAsPrims(e) : prims(e, this.doc.blocks);
    for (const q of ps) {
      if (q.k === 'L') { const a = this.toScreen(q.x1, q.y1), b = this.toScreen(q.x2, q.y2); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      else { const c = this.toScreen(q.cx, q.cy), s = this.toScreen(q.cx + q.r * Math.cos(q.a0), q.cy + q.r * Math.sin(q.a0)); ctx.moveTo(s.x, s.y); ctx.arc(c.x, c.y, q.r * this.zoom, -q.a0 + this.tw, -q.a1 + this.tw, true); }
    }
    if (e.type === 'point') { const s = this.toScreen(e.x, e.y); ctx.moveTo(s.x - 4, s.y - 4); ctx.lineTo(s.x + 4, s.y + 4); ctx.moveTo(s.x - 4, s.y + 4); ctx.lineTo(s.x + 4, s.y - 4); }
  }

  /**
   * A block reference's outline (hover, selection) as traceEntity draws it, walked through its nested blocks: what is off the pane is
   * skipped and what is under a pixel is a dot, so a reference of millions of segments (a stage) costs what shows. Each object's
   * primitives are kept in its block's coordinates. false: not a block this can walk (parametric parts): traceEntity does it.
   */
  traceInsert(ctx, e) {
    const blocks = this.doc.blocks, blk = blocks.get(e.block);
    if (!blk || blk.bp || !blockChildBoxes(blk, blocks)) return false;
    const z = this.zoom, S = [z, 0, 0, -z, this.w / 2 - this.cx * z, this.h / 2 + this.cy * z];   // world → pane px (no view turn)
    const W = this.w + 8, H = this.h + 8, minPx = this.traceMinPx || 1.5;
    if (minPx === Infinity) {   // past OUTLINE_HARD (strokeOutline): the reference's box, one rectangle
      const b = entityBounds(e, blocks);
      if (validBounds(b)) {
        const p = [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY], [b.minX, b.minY]].map(([x, y]) => [S[0] * x + S[2] * y + S[4], S[1] * x + S[3] * y + S[5]]);
        ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
      }
      return true;
    }
    const walk = (blk, M, depth) => {   // M: block → pane px
      const boxes = blockChildBoxes(blk, blocks), ents = blk.entities;
      for (let i = 0; i < ents.length; i++) {
        const c = ents[i], b = boxes?.[i];
        if (b && validBounds(b)) {
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          for (const [bx, by] of [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]]) {
            const x = M[0] * bx + M[2] * by + M[4], y = M[1] * bx + M[3] * by + M[5];
            if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          }
          if (x1 < -8 || y1 < -8 || x0 > W || y0 > H) continue;   // off the pane
          if (x1 - x0 < minPx && y1 - y0 < minPx) {   // under a pixel: a dot; under minPx (a huge block, outlineFits): its box
            if (x1 - x0 < 3 && y1 - y0 < 3) { const x = (x0 + x1) / 2, y = (y0 + y1) / 2; ctx.moveTo(x - 0.5, y); ctx.lineTo(x + 0.5, y); }
            else { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, y0); }
            continue;
          }
        }
        const nb = c.type === 'insert' ? blocks.get(c.block) : null;
        if (nb && !nb.bp && depth < 16 && blockChildBoxes(nb, blocks)) {
          const m = mMul(M, insertMatrix(c, nb));
          walk(nb, m, depth + 1);
          for (const t of attrTexts(c, nb)) this.traceLocal(ctx, t, m);
        } else this.traceLocal(ctx, c, M);
      }
      if (blk.solids?.length) for (const p of wireBoxPrims(blk.solids)) this.tracePrim(ctx, p, M);
    };
    const M = mMul(S, insertMatrix(e, blk));
    walk(blk, M, 0);
    for (const t of attrTexts(e, blk)) this.traceLocal(ctx, t, M);
    return true;
  }
  /**
   * Stroke the outline of `ents` (hover, selection), traced once for a view and kept (a Path2D in pane px): a pointer move with
   * the view still draws it again without tracing. While the view moves it is the kept outline moved and scaled to where the view
   * is, and it is traced again once the view rests (MOVE_REST_MS), so a big block is traced once per stop, not on every frame.
   */
  /** VX.6: save the canvas and clip it to the masks of a set (each mask's rings, drawing units → this pane's pixels; the clips intersect). The caller restores. */
  clipToMasks(ctx, masks) {
    ctx.save();
    for (const loops of masks) {
      const path = new Path2D();
      for (const l of loops) { const s0 = this.toScreen(l[0], l[1]); path.moveTo(s0.x, s0.y); for (let j = 2; j + 1 < l.length; j += 2) { const s = this.toScreen(l[j], l[j + 1]); path.lineTo(s.x, s.y); } path.closePath(); }
      ctx.clip(path, 'nonzero');
    }
  }
  strokeOutline(ctx, slot, ents, lw, fill = 0) {
    const trace = (g) => { g.lineWidth = lw; g.beginPath(); for (const e of ents) this.traceEntity(g, e); g.stroke(); fillHatches(g, ents, (x, y) => this.toScreen(x, y), fill); };
    if (typeof document === 'undefined' || typeof ctx.getTransform !== 'function' || !ents.length) { trace(ctx); return; }
    const M = ctx.getTransform(), K = (this.outlines ||= {}), c = K[slot];
    const ids = ents.map((e) => e.id).join(','), look = [ctx.strokeStyle, lw, fill, ctx.getLineDash().join(' '), ctx.canvas.width, ctx.canvas.height, M.a, M.d, M.e, M.f].join('|');
    const same = !!c && c.ids === ids && c.look === look && c.ver === this.doc.version && c.doc === this.doc && c.space === this.doc.space && c.tw === this.tw && c.w === this.w && c.h === this.h;
    const show = (P, cv = c.canvas) => { ctx.save(); ctx.setTransform(P); ctx.drawImage(cv, 0, 0); ctx.restore(); };
    if (same && c.cx === this.cx && c.cy === this.cy && c.zoom === this.zoom) { show(new DOMMatrix()); return; }
    if (same && performance.now() - (this.movedAt || 0) < MOVE_REST_MS - 10) {   // moving: the kept outline, moved and scaled (pane px → device px: M)
      const k = this.zoom / c.zoom, A = new DOMMatrix([k, 0, 0, k, this.w / 2 - (c.w / 2) * k + (c.cx - this.cx) * this.zoom, this.h / 2 - (c.h / 2) * k - (c.cy - this.cy) * this.zoom]);
      show(M.multiply(A).multiply(M.inverse()));
      clearTimeout(this._outlineTimer); this._outlineTimer = setTimeout(() => this.invalidate(), MOVE_REST_MS);   // traced again where the view rests
      return;
    }
    // a huge block outlined in full is hundreds of thousands of segments: parts smaller than minPx become marks, so it stays under OUTLINE_MAX
    let px = Infinity;
    // A block whose big parts alone pass that (a city's streets) takes the same steps again up to OUTLINE_HARD, and past it is drawn as its
    // box (px Infinity: traceInsert). Never each of its parts as its own box: that drew every street as a band across the drawing.
    const STEPS = [1.5, 4, 12, 40];
    for (const max of [OUTLINE_MAX, OUTLINE_HARD]) { const t = STEPS.find((x) => this.outlineFits(ents, x, max)); if (t) { px = t; break; } }
    const cv = c?.canvas || document.createElement('canvas');
    if (cv.width !== ctx.canvas.width || cv.height !== ctx.canvas.height) { cv.width = ctx.canvas.width; cv.height = ctx.canvas.height; }
    const g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(M);
    g.strokeStyle = ctx.strokeStyle; g.setLineDash(ctx.getLineDash()); g.lineJoin = ctx.lineJoin; g.lineCap = ctx.lineCap; g.globalAlpha = 1;
    this.traceMinPx = px; try { trace(g); } finally { this.traceMinPx = 0; }
    K[slot] = { canvas: cv, ids, look, ver: this.doc.version, doc: this.doc, space: this.doc.space, tw: this.tw, w: this.w, h: this.h, cx: this.cx, cy: this.cy, zoom: this.zoom };
    // drawn once into its own canvas and shown from there: a big path stroked on every frame is sent to the card again every frame (WebView2: 170 ms a frame)
    show(new DOMMatrix(), cv);
  }
  /** Would the outline of `ents` with parts under minPx as marks stay under `max` segments? (Counts, stopping at the limit.) */
  outlineFits(ents, minPx, max = OUTLINE_MAX) {
    let n = 0; const STOP = {}, over = () => { if (++n > max) throw STOP; };
    const g = { moveTo: over, lineTo: over, arc: () => { n += 8; over(); } };
    this.traceMinPx = minPx;
    try { for (const e of ents) this.traceEntity(g, e); return true; } catch (err) { if (err === STOP) return false; throw err; } finally { this.traceMinPx = 0; }
  }

  /** One object of a block, its primitives kept (in the block's coordinates), through M (block → pane px). */
  traceLocal(ctx, c, M) {
    let ps = localPrims.get(c);
    if (!ps || ps.blocks !== this.doc.blocks) { ps = c.type === 'ellipse' ? ellipseAsPrims(c) : prims(c, this.doc.blocks); ps.blocks = this.doc.blocks; localPrims.set(c, ps); }
    for (const q of ps) this.tracePrim(ctx, q, M);
  }
  tracePrim(ctx, q, M) {
    if (q.k === 'L') { ctx.moveTo(M[0] * q.x1 + M[2] * q.y1 + M[4], M[1] * q.x1 + M[3] * q.y1 + M[5]); ctx.lineTo(M[0] * q.x2 + M[2] * q.y2 + M[4], M[1] * q.x2 + M[3] * q.y2 + M[5]); return; }
    for (const r of txPrim(q, M)) {   // M flips y: the arc's angles come out of txPrim in pane px, drawn as they are
      if (r.k === 'L') { ctx.moveTo(r.x1, r.y1); ctx.lineTo(r.x2, r.y2); }
      else { ctx.moveTo(r.cx + r.r * Math.cos(r.a0), r.cy + r.r * Math.sin(r.a0)); ctx.arc(r.cx, r.cy, r.r, r.a0, r.a1, false); }
    }
  }

  /** The History compare's colours on the drawing: removed (red), added (green), changed (orange: the old shape dashed, the new solid). */
  drawCompareMarks(ctx, d) {
    const m = this.compareMarks.get(this.doc.layout ? this.doc.layout.name : '');
    if (!m) return;
    ctx.save();
    const trace = (list, color, dash, w) => {
      if (!list.length) return;
      ctx.beginPath();
      for (const q of list) {
        if (q.k === 'L') { const a = this.toScreen(q.x1, q.y1), b = this.toScreen(q.x2, q.y2); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
        else { const c = this.toScreen(q.cx, q.cy), s = this.toScreen(q.cx + q.r * Math.cos(q.a0), q.cy + q.r * Math.sin(q.a0)); ctx.moveTo(s.x, s.y); ctx.arc(c.x, c.y, q.r * this.zoom, -q.a0 + this.tw, -q.a1 + this.tw, true); }
      }
      ctx.strokeStyle = this.colors.bg; ctx.lineWidth = w + 2; ctx.setLineDash([]); ctx.globalAlpha = 0.55; ctx.stroke();   // a light edge so it reads on any drawing
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash); ctx.globalAlpha = 1; ctx.stroke();
    };
    trace(m.oldChanged, COMPARE_COLORS.changed, [6, 4], 2);
    trace(m.removed, COMPARE_COLORS.removed, [], 2.5);
    trace(m.added, COMPARE_COLORS.added, [], 2.5);
    trace(m.newChanged, COMPARE_COLORS.changed, [], 2.5);
    if (m.lit) trace(m.lit, '#ffc400', [], 4);   // MW.449: the finding the review list went to
    ctx.restore();
    ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0);
  }

  renderOver() {
    const ctx = this.octx;
    this.over.classList.toggle('cc-xhair-on', !this.systemCursor && !!(this.state.cursor && this.state.crosshair && (!this.panes || this.hoverPane === this.panes.active)));   // FX.35 (cadcraft.css)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.over.width, this.over.height);
    if (!this.panes) { this.overPane(ctx, true); return; }
    // split screen: the other panes show the selection and the rubber band; the active one everything, and a frame
    this.syncPane();
    const act = this.panes.list[this.panes.active];
    for (const p of this.panes.list) if (p !== act) this.inPane(ctx, p, () => {
      if (p.cmp) { if (this.compareMarks) { ctx.setTransform(this.dpr, 0, 0, this.dpr, this.dpr * this.x0, this.dpr * this.y0); this.drawCompareMarks(ctx, this.dpr); } }   // MW.230: the same marks beside
      else if (p.space === this.doc.space && this.paneDoc(p) === this.doc) this.overPane(ctx, false);
    });
    this.inPane(ctx, act, () => this.overPane(ctx, true));
    const d = this.dpr;
    ctx.save();
    ctx.setTransform(d, 0, 0, d, 0, 0);
    for (const p of this.panes.list) {
      const r = p.rect, on = p === act;
      ctx.strokeStyle = on ? this.colors.action : this.colors.grid; ctx.lineWidth = on ? 2 : 1;
      ctx.strokeRect(r.x + (on ? 1 : 0.5), r.y + (on ? 1 : 0.5), r.w - (on ? 2 : 1), r.h - (on ? 2 : 1));
    }
    ctx.restore();
  }

  /** The overlay of the active pane (`full`), or only the selection and the rubber band (another pane on the same space). */
  overPane(ctx, full) {
    const d = this.dpr, st = this.state;
    ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // a viewport entered (VP.4): its frame drawn heavy, and everything below clipped to it
    const frame = full && this.entered ? this.enteredFrame() : null;
    if (frame) {
      ctx.save();
      ctx.strokeStyle = this.colors.action; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(frame[0].x, frame[0].y); for (const q of frame.slice(1)) ctx.lineTo(q.x, q.y); ctx.closePath(); ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.moveTo(frame[0].x, frame[0].y); for (const q of frame.slice(1)) ctx.lineTo(q.x, q.y); ctx.closePath(); ctx.clip();
    }
    try { this.overInside(ctx, full, st, d); } finally { if (frame) ctx.restore(); }
  }
  overInside(ctx, full, st, d) {

    // constraints: bars and dimensional constraints (gview.js, set by params-panel.js)
    if (full && this.compareMarks) this.drawCompareMarks(ctx, d);   // what the History compare found (history-ui.js, 0.7 D7.31)
    if (full && st.ucsPreview && this.doc.inModel && this.spaceLayout == null) { this.paintUcsAxes(ctx, st.ucsPreview); ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0); }   // UCSMAN: the axes of the row pointed at (a transient, never an object)
    if (full && st.ucsIcon && this.ucs !== false && this.doc.inModel && this.spaceLayout == null) { const ic = st.ucsIcon; this.paintUcsIcon(ctx, this.ucsIconPlace(ic.preview), !(ic.preview === undefined ? this.doc.ucs : ic.preview), true, ic.hot, this.coarse ? 9 : 5); ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0); }   // the selected UCS icon with its grips (ucsicon-ui.js)
    if (full && this.extraOverlay) { try { this.extraOverlay(ctx, this); } catch (err) { console.error(err); } ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0); ctx.globalAlpha = 1; ctx.setLineDash([]); }

    // hover and selection, in the person's look when they chose one (highlight.js); Windows high contrast keeps the theme's
    const H = this.highlight && !(typeof matchMedia === 'function' && matchMedia('(forced-colors: active)').matches) ? this.highlight : null;
    const HC = highlightColors(H, this.colors);
    // hover
    if (full && st.hover && !st.selection.has(st.hover) && !st.preview.some((e) => e.ghost)) {   // TRIM / EXTEND show the piece, not the object
      const e = this.doc.get(st.hover);
      if (e) {
        ctx.strokeStyle = HC.hover;
        const hc = selectionClips(this.doc, [e]).clipped[0] || null;   // VX.6: a clipped object's outline shows only inside its mask
        if (hc) this.clipToMasks(ctx, hc.masks);
        for (const q of haloStrokes(H, 'hover')) { ctx.globalAlpha = q.alpha; this.strokeOutline(ctx, q.slot + (hc ? ':m' : ''), [e], q.lw, q.slot === 'hover' ? hoverFill(H) : 0); }
        if (hc) ctx.restore();
        ctx.globalAlpha = 1;
      }
    }
    // selection: dashed in the action colour, with grips
    if (st.selection.size) {
      const sel = [];
      for (const id of st.selection) { const e = this.doc.get(id); if (e && sel.push(e) >= 5000) break; }
      const byLayer = this.handleLayer !== false;
      const layerPaint = byLayer ? (name) => { const l = this.doc.layers.get(name); return l ? handleColor(this.ink(typeof l.color === 'string' ? l.color : aciHex(l.color)), this.colors.bg, HC.sel) : HC.sel; } : null;
      // VX.6: the members of a clipping mask are outlined (and filled) only inside the mask, as they are drawn; each set under its own clip
      const split = selectionClips(this.doc, sel), tagged = [[split.plain, '', null], ...split.clipped.map((g) => [g.ents, ':m' + g.key, g.masks])];
      for (const [part, tag, masks] of tagged) {
        if (!part.length) continue;
        const groups = layerPaint ? (() => { const m = new Map(); for (const e of part) { const k = e.layer ?? '0'; (m.get(k) || m.set(k, []).get(k)).push(e); } return m; })() : null;
        if (masks) this.clipToMasks(ctx, masks);
        ctx.strokeStyle = HC.sel; ctx.setLineDash([]);
        if (groups) {
          for (const [name, list] of groups) { ctx.strokeStyle = layerPaint(name); for (const q of selectionStrokes(H)) { ctx.globalAlpha = q.alpha; this.strokeOutline(ctx, q.slot + ':' + name + tag, list, q.lw); } }
          ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
          for (const [name, list] of groups) { ctx.strokeStyle = layerPaint(name); this.strokeOutline(ctx, 'sel:' + name + tag, list, 2, selectionFill(H)); }
        } else {
          for (const q of selectionStrokes(H)) { ctx.globalAlpha = q.alpha; this.strokeOutline(ctx, q.slot + tag, part, q.lw); }
          ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
          this.strokeOutline(ctx, 'sel' + tag, part, 2, selectionFill(H));
        }
        ctx.setLineDash([]);
        if (masks) ctx.restore();
      }
      if (full && st.grips.length) {
        const gh = this.coarse ? 7 : 4;   // grips for a finger (S.8) are bigger
        // the grip the pointer is over gets its own colour, when one is chosen and a click would take it (not while a command asks for a point or objects)
        const under = H?.gripHot && !st.hotGrip && st.cursor && st.cursorMode !== 'point' && st.cursorMode !== 'select' ? gripUnder(st.grips, st.cursor, (x, y) => this.toScreen(x, y), this.coarse ? 13 : 6) : null;
        for (const g of st.grips) {
          const s = this.toScreen(g.x, g.y);
          const hot = st.hotGrip && st.hotGrip.id === g.id && st.hotGrip.key === g.key;
          const layerGrip = byLayer && !hot && g !== under ? layerPaint(this.doc.get(g.id)?.layer ?? '0') : null;   // 0.15 VX.3
          const own = hot ? HC.gripPick : g === under ? HC.gripHot : layerGrip !== HC.sel ? layerGrip : null;
          if (g.shape) { this.drawDynGrip(ctx, g, s, gh, own || H?.grip || this.colors.cross); continue; }
          if (g.bar !== undefined) {   // MW.191: a polyline side's middle grip: a bar lying along the side
            const q = this.toScreen(g.x + Math.cos(g.bar) / this.zoom, g.y + Math.sin(g.bar) / this.zoom);
            ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(q.y - s.y, q.x - s.x));
            ctx.fillStyle = own || HC.grip;
            ctx.fillRect(-1.7 * gh, -0.65 * gh, 3.4 * gh, 1.3 * gh);
            ctx.strokeStyle = this.colors.bg; ctx.lineWidth = 1; ctx.strokeRect(-1.7 * gh - 0.5, -0.65 * gh - 0.5, 3.4 * gh + 1, 1.3 * gh + 1);
            ctx.restore(); continue;
          }
          ctx.fillStyle = own || HC.grip;
          ctx.fillRect(s.x - gh, s.y - gh, 2 * gh, 2 * gh);
          ctx.strokeStyle = this.colors.bg; ctx.lineWidth = 1; ctx.strokeRect(s.x - gh - 0.5, s.y - gh - 0.5, 2 * gh + 1, 2 * gh + 1);
        }
      }
    }
    // rubber band
    // what a TRIM / EXTEND will remove or add (preview entities marked `ghost`): greyed and dashed, a little wider
    const ghosts = st.preview.filter((e) => e.ghost);
    if (ghosts.length) {
      ctx.save();
      ctx.beginPath();
      for (const e of ghosts) this.traceEntity(ctx, e);
      ctx.strokeStyle = this.colors.bg; ctx.lineWidth = this.ghostBlankWidth(ghosts); ctx.stroke();   // blank out the solid line under it, so the piece reads as fading
      ctx.strokeStyle = this.colors.ink2; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.stroke();
      ctx.restore();
    }
    if (st.preview.length > ghosts.length) {
      { const hs = st.preview.filter((e) => !e.ghost && e.type === 'hatch' && e.loops?.length); if (hs.length) this.drawPreviewHatches(ctx, hs); }   // HATCH: the pattern on the area, not only its outline
      const list = st.preview.filter((e) => !e.ghost).flatMap((e) => (e.type === 'dim' ? dimParts(e, this.doc.blocks) : e.type === 'mleader' ? leaderGeometry(e) : e.type === 'tolerance' ? fcfGeometry(e) : [e]));
      ctx.strokeStyle = this.colors.ink; ctx.fillStyle = this.colors.ink; ctx.lineWidth = 1; ctx.setLineDash([]);
      ctx.beginPath();
      for (const e of list) if (e.type !== 'text' && !e.pcolor && !e.refused) this.traceEntity(ctx, e);
      ctx.stroke();
      if (list.some((e) => e.refused)) {   // MW.530: a drag the constraints refuse: the held geometry in the refusal colour
        ctx.strokeStyle = this.colors.bad || '#b00020'; ctx.beginPath();
        for (const e of list) if (e.refused && e.type !== 'text') this.traceEntity(ctx, e);
        ctx.stroke();
      }
      const own = new Map();   // MW.411: a LISP routine's grdraw / grvecs lines with a colour of their own (`pcolor`), one stroke per colour
      for (const e of list) if (e.pcolor && e.type !== 'text') { if (!own.has(e.pcolor)) own.set(e.pcolor, []); own.get(e.pcolor).push(e); }
      for (const [col, es] of own) { ctx.strokeStyle = col; ctx.beginPath(); for (const e of es) this.traceEntity(ctx, e); ctx.stroke(); }
      const texts = list.filter((e) => e.type === 'text').map((e) => ({ e, color: 'ink' }));
      if (texts.length) { this.drawTexts(ctx, texts); ctx.setTransform(d, 0, 0, d, d * this.x0, d * this.y0); }
    }
    if (!full) return;
    // selection window
    if (st.box) {
      const a = this.toScreen(st.box.a.x, st.box.a.y), b = this.toScreen(st.box.b.x, st.box.b.y);
      const crossing = b.x < a.x;
      const col = crossing ? this.colors.cross : this.colors.action;
      ctx.fillStyle = col; ctx.globalAlpha = 0.1;
      ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      ctx.globalAlpha = 1; ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.setLineDash(crossing ? [5, 4] : []);
      ctx.strokeRect(Math.min(a.x, b.x) + 0.5, Math.min(a.y, b.y) + 0.5, Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      ctx.setLineDash([]);
    }
    // lasso (lasso.js) or a TRIM path: window = solid outline, crossing = dashed, both filled; fence = a dashed path
    if (st.lasso && st.lasso.pts.length > 1) {
      const L = st.lasso, sp = L.pts.map((q) => this.toScreen(q.x, q.y));
      const col = L.mode === 'crossing' ? this.colors.cross : L.mode === 'fence' ? this.colors.snap : this.colors.action;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(sp[0].x, sp[0].y); for (const q of sp.slice(1)) ctx.lineTo(q.x, q.y);
      if (L.mode === 'window' || L.mode === 'crossing') { ctx.closePath(); ctx.fillStyle = col; ctx.globalAlpha = 0.1; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.strokeStyle = col; ctx.lineWidth = L.mode === 'fence' ? 1.5 : 1;
      ctx.setLineDash(L.mode === 'window' ? [] : [5, 4]);
      ctx.stroke();
      ctx.restore();
    }
    // crosshair and pick box (split screen: only while the pointer is over the active pane)
    // systemCursor (0.9.1, the light pointer): the computer's own crosshair pointer stands in, nothing is drawn here
    if (st.cursor && st.crosshair && !this.systemCursor && (!this.panes || this.hoverPane === this.panes.active)) {
      const s = this.toScreen(st.cursor.x, st.cursor.y);
      const cs = this.cursorSpec(), L = cs.full ? Math.hypot(this.w, this.h) : st.cursorMode === 'select' ? 0 : cs.arm, h = cs.box / 2;
      ctx.save();
      if (cs.full) { ctx.beginPath(); ctx.rect(0, 0, this.w, this.h); ctx.clip(); }   // edge to edge of this pane only
      ctx.strokeStyle = this.colors.ink; ctx.lineWidth = 1; ctx.globalAlpha = 0.85;
      ctx.beginPath();
      const phi = this.ucsAngle() - this.tw;   // the crosshair follows the UCS (DR.8)
      if (L && Math.abs(Math.sin(2 * phi)) < 1e-9) { ctx.moveTo(s.x - L, s.y + 0.5); ctx.lineTo(s.x + L, s.y + 0.5); ctx.moveTo(s.x + 0.5, s.y - L); ctx.lineTo(s.x + 0.5, s.y + L); }
      else if (L) { const ux = Math.cos(phi) * L, uy = -Math.sin(phi) * L; ctx.moveTo(s.x - ux, s.y - uy); ctx.lineTo(s.x + ux, s.y + uy); ctx.moveTo(s.x + uy, s.y - ux); ctx.lineTo(s.x - uy, s.y + ux); }
      if (st.cursorMode !== 'point') ctx.rect(s.x - h, s.y - h, cs.box, cs.box);
      ctx.stroke();
      ctx.restore();
    }
    // tracking (tracking.js): dotted rays, acquired points, the label by the cursor
    if (st.track) this.drawTrack(ctx, st.track, st.cursor);
    // MW.849: the centre brought up by the outline under the pointer, thinner than a snap and with no label
    const cue = st.cue;
    if (cue && !(st.snap && st.snap.x === cue.x && st.snap.y === cue.y)) this.drawSnap(ctx, { kind: cue.kind, x: cue.x, y: cue.y, cue: true });
    // snap marker
    if (st.snap) this.drawSnap(ctx, st.snap);
  }

  /** A dynamic block's grip (DB.5), in AutoCAD's shapes: visibility a down triangle, linear an arrow along it, flip a double arrow. */
  drawDynGrip(ctx, g, s, gh, color) {
    const r = gh + 2, dir = (ux, uy) => { const a = Math.atan2(uy, ux) - this.tw, L = 1; return { x: Math.cos(a) * L, y: -Math.sin(a) * L }; };
    ctx.save();
    ctx.fillStyle = color; ctx.strokeStyle = this.colors.bg; ctx.lineWidth = 1;
    ctx.beginPath();
    if (g.shape === 'vis') { ctx.moveTo(s.x - r, s.y - r * 0.6); ctx.lineTo(s.x + r, s.y - r * 0.6); ctx.lineTo(s.x, s.y + r * 0.9); ctx.closePath(); }
    else if (g.shape === 'arrow') { const d = dir(g.ux, g.uy); ctx.moveTo(s.x + d.x * r * 1.2, s.y + d.y * r * 1.2); ctx.lineTo(s.x - d.y * r * 0.8 - d.x * r * 0.6, s.y + d.x * r * 0.8 - d.y * r * 0.6); ctx.lineTo(s.x + d.y * r * 0.8 - d.x * r * 0.6, s.y - d.x * r * 0.8 - d.y * r * 0.6); ctx.closePath(); }
    else if (g.shape === 'flip') { const d = dir(g.ux, g.uy), n = { x: -d.y, y: d.x }; for (const k of [1, -1]) { ctx.moveTo(s.x + n.x * r * k * 1.2, s.y + n.y * r * k * 1.2); ctx.lineTo(s.x + d.x * r * 0.7 + n.x * r * k * 0.2, s.y + d.y * r * 0.7 + n.y * r * k * 0.2); ctx.lineTo(s.x - d.x * r * 0.7 + n.x * r * k * 0.2, s.y - d.y * r * 0.7 + n.y * r * k * 0.2); ctx.closePath(); } }
    else { ctx.arc(s.x, s.y, r * 0.8, 0, TAU); }
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  drawTrack(ctx, tr, cursor) {
    ctx.save();
    ctx.strokeStyle = this.colors.snap; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
    const far = Math.hypot(this.w, this.h) * 2;
    ctx.beginPath();
    for (const r of tr.rays || []) {
      const a = this.toScreen(r.from.x, r.from.y);
      ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + Math.cos(r.ang - this.tw) * far, a.y - Math.sin(r.ang - this.tw) * far);
    }
    ctx.stroke();
    ctx.setLineDash([]); ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const p of tr.acquired || []) { const s = this.toScreen(p.x, p.y); ctx.moveTo(s.x - 4, s.y); ctx.lineTo(s.x + 4, s.y); ctx.moveTo(s.x, s.y - 4); ctx.lineTo(s.x, s.y + 4); }
    ctx.stroke();
    if (tr.label && cursor) {
      const s = this.toScreen(cursor.x, cursor.y);
      ctx.font = '600 12px ' + this.colors.font;
      const w = ctx.measureText(tr.label).width + 10;
      const x = s.x + 14 + w > this.w - 4 ? s.x - 14 - w : s.x + 14, y = s.y - 30 < 4 ? s.y + 12 : s.y - 30;   // stay on screen
      ctx.fillStyle = this.colors.bg; ctx.globalAlpha = 0.92; ctx.fillRect(x, y, w, 18); ctx.globalAlpha = 1;
      ctx.strokeStyle = this.colors.snap; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 17);
      ctx.fillStyle = this.colors.ink; ctx.fillText(tr.label, x + 5, y + 13);
    }
    ctx.restore();
  }

  drawSnap(ctx, sn) {
    const s = this.toScreen(sn.x, sn.y), r = 6;
    if (sn.axis) {   // 0.10.1 (#1973): the snap is on a wall's centre line, which is not drawn: show it dashed while the marker is on it
      const a = this.toScreen(sn.axis.a.x, sn.axis.a.y), b = this.toScreen(sn.axis.b.x, sn.axis.b.y);
      ctx.save(); ctx.strokeStyle = this.colors.snap; ctx.lineWidth = 1; ctx.setLineDash([8, 4, 2, 4]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
    }
    ctx.strokeStyle = this.colors.snap; ctx.lineWidth = 2;
    ctx.beginPath();
    switch (sn.kind) {
      case 'end': ctx.rect(s.x - r, s.y - r, 2 * r, 2 * r); break;
      case 'mid': ctx.moveTo(s.x, s.y - r); ctx.lineTo(s.x + r, s.y + r * 0.8); ctx.lineTo(s.x - r, s.y + r * 0.8); ctx.closePath(); break;
      case 'cen': ctx.arc(s.x, s.y, r, 0, TAU); break;
      case 'gcen': ctx.arc(s.x, s.y, r, 0, TAU); ctx.moveTo(s.x - r / 2, s.y); ctx.lineTo(s.x + r / 2, s.y); ctx.moveTo(s.x, s.y - r / 2); ctx.lineTo(s.x, s.y + r / 2); break;   // MW.849
      case 'quad': ctx.moveTo(s.x, s.y - r); ctx.lineTo(s.x + r, s.y); ctx.lineTo(s.x, s.y + r); ctx.lineTo(s.x - r, s.y); ctx.closePath(); break;
      case 'int': ctx.moveTo(s.x - r, s.y - r); ctx.lineTo(s.x + r, s.y + r); ctx.moveTo(s.x + r, s.y - r); ctx.lineTo(s.x - r, s.y + r); break;
      case 'perp': ctx.moveTo(s.x - r, s.y - r); ctx.lineTo(s.x - r, s.y + r); ctx.lineTo(s.x + r, s.y + r); ctx.moveTo(s.x - r, s.y); ctx.lineTo(s.x, s.y); ctx.lineTo(s.x, s.y + r); break;
      case 'node': ctx.arc(s.x, s.y, r, 0, TAU); ctx.moveTo(s.x - r, s.y - r); ctx.lineTo(s.x + r, s.y + r); ctx.moveTo(s.x + r, s.y - r); ctx.lineTo(s.x - r, s.y + r); break;
      case 'ins': ctx.rect(s.x - r, s.y - r, r, r); ctx.rect(s.x, s.y, r, r); break;
      case 'tan': ctx.arc(s.x, s.y, r * 0.8, 0, TAU); ctx.moveTo(s.x - r, s.y - r * 0.8); ctx.lineTo(s.x + r, s.y - r * 0.8); break;   // DR.3
      case 'origin': ctx.moveTo(s.x, s.y - 1.6 * r); ctx.lineTo(s.x, s.y); ctx.lineTo(s.x + 1.6 * r, s.y); ctx.moveTo(s.x + r * 0.6, s.y); ctx.arc(s.x, s.y, r * 0.6, 0, TAU); break;   // MW.1762: two axis stubs and a ring
      case 'guide': ctx.rect(s.x - r, s.y - r / 2, 2 * r, r); break;   // VX.1 (rulers-cad.js): on a guide line
      case 'gint': ctx.rect(s.x - r, s.y - r, 2 * r, 2 * r); ctx.moveTo(s.x - r, s.y); ctx.lineTo(s.x + r, s.y); ctx.moveTo(s.x, s.y - r); ctx.lineTo(s.x, s.y + r); break;   // VX.1: where two guides cross
      case 'near': ctx.moveTo(s.x - r, s.y - r); ctx.lineTo(s.x + r, s.y + r); ctx.lineTo(s.x - r, s.y + r); ctx.lineTo(s.x + r, s.y - r); ctx.closePath(); break;
      default: ctx.rect(s.x - r, s.y - r, 2 * r, 2 * r);
    }
    if (sn.cue) ctx.lineWidth = 1.25;
    ctx.stroke();
    if (sn.cue) return;
    const label = sn.label || (sn.defer ? t('snap.deferred', { name: SNAP_LABELS[sn.kind] }) : SNAP_LABELS[sn.kind]);   // sn.label: a point cloud's, already in the page's language   // i18n-ignore (the names as in SNAP_LABELS)
    if (label) {
      ctx.font = '600 12px ' + this.colors.font;
      const w = ctx.measureText(label).width + 10;
      ctx.fillStyle = this.colors.snap;
      ctx.fillRect(s.x + 12, s.y + 10, w, 18);
      ctx.fillStyle = this.dark ? '#1d232b' : '#ffffff';
      ctx.fillText(label, s.x + 17, s.y + 23);
    }
  }

  gripsFor(ids) {
    const out = [];
    for (const id of ids) {
      const e = this.doc.get(id);
      if (!e || !this.doc.editable(e)) continue;
      for (const g of entityGrips(e)) out.push({ ...g, id });
      if (e.type === 'insert') for (const g of dynGrips(this.doc, e)) out.push({ ...g, id });   // a dynamic block's own grips (DB.5)
      if (out.length > 2000) break;
    }
    return out;
  }
}

export const SNAP_LABELS = { end: 'Endpoint', mid: 'Midpoint', cen: 'Center', quad: 'Quadrant', int: 'Intersection', perp: 'Perpendicular', tan: 'Tangent', near: 'Nearest', node: 'Node', ins: 'Insertion', get gcen() { return t('snap.gcen'); }, get origin() { return t('snap.origin'); } };

function nearPrim(q, p, r) {
  if (q.k === 'L') return Math.min(q.x1, q.x2) - r <= p.x && Math.max(q.x1, q.x2) + r >= p.x && Math.min(q.y1, q.y2) - r <= p.y && Math.max(q.y1, q.y2) + r >= p.y;
  return Math.abs(Math.hypot(p.x - q.cx, p.y - q.cy) - q.r) <= r;
}

function ellipseAsPrims(e) {
  const pts = ellipsePoints(e, 96), out = [];
  for (let i = 0; i + 1 < pts.length; i++) out.push({ k: 'L', x1: pts[i].x, y1: pts[i].y, x2: pts[i + 1].x, y2: pts[i + 1].y });
  return out;
}

const ap = (m, x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
/** A view { cx, cy, zoom, tw } → its world → CSS px affine for a w × h pane (DR.8: turned by −tw on screen). */
export function affineOf(v, w, h) {
  const z = v.zoom, c = Math.cos(v.tw || 0), s = Math.sin(v.tw || 0);
  return [z * c, z * s, z * s, -z * c, w / 2 - z * (c * v.cx + s * v.cy), h / 2 + z * (-s * v.cx + c * v.cy)];
}
/** … and back: an affine of that shape (a similarity with y flipped) → { cx, cy, zoom, tw }. */
export function viewOf(A, w, h) {
  const zoom = Math.hypot(A[0], A[1]), tw = normTurn(Math.atan2(A[1], A[0]));
  const c = ap(inverse(A), w / 2, h / 2);
  return { cx: c.x, cy: c.y, zoom, tw };
}
function inverse(m) {
  const det = m[0] * m[3] - m[1] * m[2];
  return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
}
/** An angle in (−π, π], with the tiny ones (float noise) as 0. */
function normTurn(a) { let r = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(r) < 1e-12) r = 0; return r; }
function parseColor(c) {
  c = String(c).trim();
  if (c.startsWith('#')) {
    const h = c.length === 4 ? c.slice(1).split('').map((x) => x + x).join('') : c.slice(1, 7);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) return m[1].split(/[ ,]+/).slice(0, 3).map((x) => parseFloat(x) / 255);
  return [0.5, 0.5, 0.5];
}
function luminance(c) {
  const [r, g, b] = parseColor(c).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function mix(a, b, t) {
  const x = parseColor(a), y = parseColor(b);
  return '#' + x.map((v, i) => Math.round((v * (1 - t) + y[i] * t) * 255).toString(16).padStart(2, '0')).join('');
}
