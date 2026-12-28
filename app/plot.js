/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plot.js — plotting for the CadCraft drafting app: a sheet → a vector PDF (or a preview on a
 * canvas). No DOM needed for the PDF: bin/test-cadcraft.mjs runs it in Node.
 *
 *   layoutSheet(doc, layout, frame?)              a layout at 1:1 — its viewports show the model. frame (or the sheet's page setup,
 *                                                 pagesetup.js): { area: 'layout'|'extents'|'window', window (sheet units), n (1:n,
 *                                                 null = fit), paper?, margins?, offset? } plots only that part of the sheet
 *   modelSheet(doc, { area, paper, portrait, n }) the model on a paper size, at 1:n or fitted (n = null)
 *   displayList(doc, sheet, { mono, style })      what to draw, in millimetres on the sheet; `style` = a plot style table
 *                                                 (plotstyle.js: each colour's pen sets the printed colour and lineweight),
 *                                                 else `mono` picks the built-in 'monochrome' (default) or 'colour'
 *   await toPdf(list, { pen, title, font })       → { bytes: Uint8Array, report }   (font: false = Helvetica only)
 *   setPdfFont(bytes | async () => bytes | null)  where the embedded font comes from (default: the app's vendor folder)
 *   drawPreview(ctx, list, { pxPerMm, pen })      the same on a canvas
 *   setPlotCloud(() => CloudAttach | null)       FX.297: the point cloud under the drawing is plotted too (a view with `cloud: true`: the model, each viewport)
 *   toSvg(list, { pen, title, font })             → { text, report }   the same as an SVG document (0.7 D7.20)
 *   await toPngBlob(list, { dpi, pen, font })     → { blob, w, h, dpi, capped }   the same as a PNG (browser; pngSize() is the size rule)
 *   await toPictureBlob(list, { kind, dpi, … })   → the same as a PNG, JPG, BMP or TIFF (MW.192, plot-pictures.js)
 *
 * A sheet is { w, h (mm), views: [{ clip: [{x,y}…] | null, m: entity → mm, entities, frozen? (layer names, VP.1) }] }.
 * Lines are true vectors (arcs as Béziers), fills keep their holes (even-odd). Text is Helvetica (one of the 14 fonts
 * every PDF reader has, nothing embedded) while every text fits Windows-1252 (Western European). When one does not —
 * Polish, Czech, Cyrillic, Greek … — the PDF embeds Liberation Sans (pdf-font.js; Helvetica's widths, SIL OFL 1.1),
 * subset to the letters used, with a ToUnicode map so the text stays selectable and searchable (0.6.1 FIX-061-PDF-CHARS).
 * Characters that font has no letter for print as "?" and the report says how many (`missing`; `font` names the font).
 * Layers set not to plot are left out; viewport frames follow their layer.
 */

import { walk, walkSteps, frozenSet, vpLtScale } from './walk.js';
import { runNow, ticker } from './slices.js';
import { adjustKey, colourNeutral } from './picture-adjust.js';
import { adjOfViewport, paintFn, pictureThrough } from './viewport-adjust.js';   // MW.87: a sheet viewport's brightness, contrast, fade, saturation and hue
import { plotBands, plotWindow } from './tiled-picture.js';   // MW.1432
import { findPicture, pdfImage, drawPictures, readyBitmaps, decodeRaster, pngFromPixels, metafileOf, metafileDataUri } from './pictures.js';
import { findPdf, pdfRefs, pdfFrame } from './pdfmodel.js';
import { peekVector, preparePdfs } from './pdfhost.js';
import { emitPdf } from './pdf-emit.js';
import { textLayout, lineLeft, textCorners, viewportCorners, viewportMatrix, mMul, mApply, FONT_EM, fontEm, emptyBounds, growPt, validBounds, primBounds, clipInfinite } from './geom.js';
import { UNIT_MM, makePaper, sOf, nOf, scaleLabel } from './sheets.js';
import { findSetup, paperFor } from './pagesetup.js';
import { fillRichLine, fillPlainLine, runColor, UNDERLINE_DROP, UNDERLINE_HAIR } from './mtext-draw.js';
import { plainVisual, runVisual, hasGlyph, hasRtl } from './bidi-text.js';   // ORS.17: right-to-left text
import { STACK_SCALE } from './geom.js';
import { CP1252, SUBST, charAdvance, advance, familyOf, fontName } from './font.js';
import { applyPen, builtinTable, penStyleOf } from './plotstyle.js';
import { namedDoc, namedEntities } from './stb.js';   // ORS3.2: named plot style tables
import { hatchLines } from './hatch.js';
import { gradientBands, colorAt, paintGradient } from './hatch-gradient.js';   // ORS.7: gradient fills plot as flat bands
import { viewportOutline } from './vpclip.js';   // ORS.16: clipped viewports
import { is3dViewport, normStyle } from './viewport3d.js';   // MW.504: a viewport that shows the 3D solids
import { viewLines, viewPicture, flatPaper } from './viewport3d-draw.js';
import { flatOf, solidsShown } from './viewport3d-flat.js';
import { usesRecord, styledLines, vectorOnly, lookOf, cssOf } from './vstyle-draw.js';   // MW.1373
import { findStyle } from './vstyles.js';
import { readTtf, FontUse, fontObjects, missingGlyphs } from './pdf-font.js';
import { loadStyleFont } from './pdf-textfont.js';   // ORS3.3: the font a text style names
import { escXml as xml } from './util.js';   // shared helpers (0.11 PERF.74; tools/perf/util-copies.mjs)
import { BlockForms, countBlocks, ABORT } from './plotblocks.js';   // ORS2.12: repeated blocks written once
import { BlockMarker, planStruct } from './pdf-blockprops.js';   // MW.834: block attributes as PDF properties
import { frozenKey } from './walk.js';
import { pdfName, cssName, canvasOp } from './vectorfx/blend.js';   // VX.6
import { loopsPathD } from './vectorfx/clipmask.js';
import { txPrim, txEntity, entityBounds, mInverse } from './geom.js';
import { DRAWN_BLENDS } from './picture-blend.js';   // MW.1344
import { PICTURE_KINDS, MAX_PICTURE_BYTES, pictureFileSize, bmpParts, tiffParts, jfifDensity, jpegQuality } from './plot-pictures.js';   // MW.192

/** MW.504: the resolution a shaded 3D viewport is written at (dots per inch), and the most pixels on a side; the help says both. */
export const v3dDpi = 300, V3D_MAX_PX = 4096;
export const PEN_WIDTHS = [0.13, 0.18, 0.25, 0.35, 0.5, 0.7];
const MARGIN = 5;   // mm round a model plot (most printers cannot print to the edge)

// ---------------------------------------------------------------------------
// Sheets

export function layoutSheet(doc, layout, frame) {
  const p = layout.paper, k = UNIT_MM[p.unit];
  const toMm = [k, 0, 0, k, -p.x0 * k, -p.y0 * k];
  const views = [];
  // each viewport walks only the model objects whose box meets the model area it shows (a sheet of four viewports on a drawing with a
  // stage of 4 million scaffolding lines off to the side walked all of it four times: 17.8 million segments, out of memory). Each box is
  // found once for every viewport; an object without one (a construction line, an empty block) is always walked.
  let all = null;
  const boxes = new Map();
  const boxOf = (e) => { let b = boxes.get(e); if (b === undefined) { try { b = entityBounds(e, doc.blocks); } catch { b = null; } boxes.set(e, b); } return b; };
  const seenBy = (vp) => {
    all ??= [...doc.model.values()];
    const inv = mInverse(viewportMatrix(vp)), w = emptyBounds();
    for (const q of viewportOutline(vp)) { const p = mApply(inv, q); growPt(w, p.x, p.y); }
    if (!validBounds(w)) return all;
    const pad = Math.max(w.maxX - w.minX, w.maxY - w.minY) * 0.01;   // a thick line or a dash just outside still shows its edge
    return all.filter((e) => { const b = boxOf(e); return !b || !validBounds(b) || !(b.maxX < w.minX - pad || b.minX > w.maxX + pad || b.maxY < w.minY - pad || b.minY > w.maxY + pad); });
  };
  for (const e of layout.entities.values()) {
    if (e.type !== 'viewport' || e.on === false) continue;   // a viewport turned off plots its frame only (P.7)
    // the layers frozen in this viewport are left out of its view (VP.1)
    const adj = adjOfViewport(e);   // MW.87
    if (is3dViewport(e)) {   // MW.504: the 3D solids through this viewport (no 2D model objects); drawn in displayListSteps
      views.push({ clip: viewportOutline(e).map((q) => mApply(toMm, q)), m: toMm, entities: [], v3d: { vp: e, model: doc.model3d, doc, k: doc.model3d?.k || 0.001, mm: toMm, sc: k }, ...(adj ? { adj } : {}) });
      continue;
    }
    views.push({ cloud: true, clip: viewportOutline(e).map((q) => mApply(toMm, q)) /* ORS.16: its outline */, m: mMul(toMm, viewportMatrix(e)), entities: seenBy(e), frozen: frozenSet(e, !!doc.meta?.floors, vpLtScale(doc, e)), ...(adj ? { adj } : {}) });
  }
  views.push({ clip: null, m: toMm, entities: layout.entities.values() });
  const whole = { w: p.w * k, h: p.h * k, views, name: layout.name };
  const f = frame === undefined ? frameOfSetup(doc, layout) : frame;
  if (!f || !f.area || f.area === 'layout') return whole;
  let area = f.area === 'window' ? f.window : null;
  if (f.area === 'extents') {   // the extents of what is on the sheet (paper space), viewports included
    area = emptyBounds();
    for (const e of layout.entities.values()) { let b = null; try { b = entityBounds(e, doc.blocks); } catch { /* no box */ } if (b && validBounds(b)) { growPt(area, b.minX, b.minY); growPt(area, b.maxX, b.maxY); } }
  }
  if (!area || !validBounds(area) || !(area.maxX > area.minX) || !(area.maxY > area.minY)) return whole;
  // the part, in mm on the sheet, put on the paper: at 1:n (n = 1: the sheet's own size) or fitted, centred or at the offset
  const a = { minX: (area.minX - p.x0) * k, minY: (area.minY - p.y0) * k, maxX: (area.maxX - p.x0) * k, maxY: (area.maxY - p.y0) * k };
  const pp = f.paper || { w: p.w, h: p.h, unit: p.unit }, kp = UNIT_MM[pp.unit] || 1, W = pp.w * kp, H = pp.h * kp;
  const mg = f.margins || { left: MARGIN, bottom: MARGIN, right: MARGIN, top: MARGIN };
  const sFit = Math.min((W - mg.left - mg.right) / (a.maxX - a.minX), (H - mg.bottom - mg.top) / (a.maxY - a.minY));
  const s = f.n ? 1 / f.n : sFit;
  const px = mg.left + (W - mg.left - mg.right) / 2 + (f.offset ? f.offset.x : 0), py = mg.bottom + (H - mg.bottom - mg.top) / 2 + (f.offset ? f.offset.y : 0);
  const T = [s, 0, 0, s, px - (a.minX + a.maxX) / 2 * s, py - (a.minY + a.maxY) / 2 * s];
  const box = { minX: Math.max(mg.left, T[4] + a.minX * s), minY: Math.max(mg.bottom, T[5] + a.minY * s), maxX: Math.min(W - mg.right, T[4] + a.maxX * s), maxY: Math.min(H - mg.top, T[5] + a.maxY * s) };
  const rect = [{ x: box.minX, y: box.minY }, { x: box.maxX, y: box.minY }, { x: box.maxX, y: box.maxY }, { x: box.minX, y: box.maxY }];
  const moved = views.map((v) => ({ ...v, m: mMul(T, v.m), clip: v.clip ? clipToBox(v.clip.map((q) => mApply(T, q)), box) : rect, ...(v.cl ? { cl: v.cl.map((loops) => loops.map((l) => { const o = []; for (let i = 0; i + 1 < l.length; i += 2) { const q = mApply(T, { x: l[i], y: l[i + 1] }); o.push(q.x, q.y); } return o; })) } : {}) })).filter((v) => v.clip.length >= 3);
  return { w: W, h: H, views: moved, name: layout.name, scale: { s, n: 1 / s, label: f.n ? '1:' + fmt(f.n, 4) : (s >= 1 ? fmt(s, 4) + ':1' : '1:' + fmt(1 / s, 4)) + ' (fitted)', fits: s <= sFit * (1 + 1e-9) }, framed: true };
}

/** What part of a sheet its page setup plots (layoutSheet's frame), or null for the whole sheet. */
export function frameOfSetup(doc, layout) {
  const ps = doc.meta?.pageSetups, setup = layout?.pageSetup ? findSetup(ps, layout.pageSetup) : null;
  if (!setup || (setup.area !== 'window' && setup.area !== 'extents')) return null;
  const pp = paperFor(ps, setup);
  return { area: setup.area, window: setup.window || null, n: setup.scale || null, margins: pp.margins, offset: setup.center ? null : { x: setup.ox || 0, y: setup.oy || 0 } };
}

/** A polygon cut to an axis-aligned box (Sutherland–Hodgman; the box is convex). */
function clipToBox(poly, b) {
  let out = poly;
  const edges = [[(q) => q.x >= b.minX, (p, q) => ({ x: b.minX, y: p.y + (q.y - p.y) * (b.minX - p.x) / (q.x - p.x) })],
    [(q) => q.x <= b.maxX, (p, q) => ({ x: b.maxX, y: p.y + (q.y - p.y) * (b.maxX - p.x) / (q.x - p.x) })],
    [(q) => q.y >= b.minY, (p, q) => ({ x: p.x + (q.x - p.x) * (b.minY - p.y) / (q.y - p.y), y: b.minY })],
    [(q) => q.y <= b.maxY, (p, q) => ({ x: p.x + (q.x - p.x) * (b.maxY - p.y) / (q.y - p.y), y: b.maxY })]];
  for (const [inside, cut] of edges) {
    const src = out; out = [];
    for (let i = 0; i < src.length; i++) {
      const p = src[(i + src.length - 1) % src.length], q = src[i];
      if (inside(q)) { if (!inside(p)) out.push(cut(p, q)); out.push(q); } else if (inside(p)) out.push(cut(p, q));
    }
    if (!out.length) break;
  }
  return out;
}

/**
 * The model on paper. `area` is a model window (bounds); `n` the scale 1:n in real units (the
 * model's units against millimetres), or null to fit the printable area. Centred on the sheet.
 */
export function modelSheet(doc, { area, paper = 'iso-a3', portrait = false, n = null, margins = null, offset = null }) {
  const pp = typeof paper === 'object' && paper ? paper : makePaper(paper, portrait), k = UNIT_MM[pp.unit];   // ORS3.1: a paper object (pagesetup.js paperFor), margins (mm per side) and an offset (mm) from a page setup
  const W = pp.w * k, H = pp.h * k;
  const mg = margins || { left: MARGIN, bottom: MARGIN, right: MARGIN, top: MARGIN };
  const aw = Math.max(area.maxX - area.minX, 1e-9), ah = Math.max(area.maxY - area.minY, 1e-9);
  const sFit = Math.min((W - mg.left - mg.right) / aw, (H - mg.bottom - mg.top) / ah);
  const s = n ? sOf(doc, 'mm', n) : sFit;
  const cx = (area.minX + area.maxX) / 2, cy = (area.minY + area.maxY) / 2;
  const px = mg.left + (W - mg.left - mg.right) / 2 + (offset ? offset.x : 0), py = mg.bottom + (H - mg.bottom - mg.top) / 2 + (offset ? offset.y : 0);
  const m = [s, 0, 0, s, px - cx * s, py - cy * s];
  const clip = [{ x: mg.left, y: mg.bottom }, { x: W - mg.right, y: mg.bottom }, { x: W - mg.right, y: H - mg.top }, { x: mg.left, y: H - mg.top }];
  return {
    w: W, h: H, views: [{ cloud: true, clip, m, entities: doc.model.values() }], name: doc.meta.name || 'Drawing1', area,   // area: the model window plotted (plot-geo.js, MW.793)
    scale: { s, n: nOf(doc, 'mm', s), label: n ? scaleLabel(doc, 'mm', s) : (nOf(doc, 'mm', s) >= 1 ? '1:' + fmt(nOf(doc, 'mm', s), 4) : fmt(1 / nOf(doc, 'mm', s), 4) + ':1') + ' (fitted)', fits: s <= sFit * (1 + 1e-9) },
  };
}

// ---------------------------------------------------------------------------
const CAP_CODE = { butt: 0, round: 1, square: 2 }, JOIN_CODE = { miter: 0, round: 1, bevel: 2 };
/** A pen's fill style → [hatch pattern, angle (radians), scale] (hatch.js patterns; metric spacing) */
const FILL_PATTERN = { horizontal: ['LINE', 0, 0.5], vertical: ['LINE', Math.PI / 2, 0.5], 'slant-right': ['ANSI31', 0, 0.5], 'slant-left': ['ANSI31', Math.PI / 2, 0.5], crosshatch: ['NET', 0, 0.5], diamonds: ['NET', Math.PI / 4, 0.5], dots: ['DOTS', 0, 1] };

// Display list: per view, fills, then strokes grouped by colour, then points and text

/** 0.10 FX.297: where a plot finds the point cloud attached to the drawing (cloud-cad.js CloudAttach); cadcraft.js sets it. */
let cloudSource = null;
export function setPlotCloud(fn) { cloudSource = fn; }

export function displayList(doc, sheet, opts = {}) { return runNow(displayListSteps(doc, sheet, opts)); }
/** displayList as steps (slices.js): `await runSliced(displayListSteps(…))` makes the same list without holding the page (the plot dialog's preview). */
export function* displayListSteps(doc, sheet, { mono = true, style, cloud, shareBlocks = false, gradientDpi = 0, cull = 0, curves = false, gradients = false, blockProps = false, shadings = false, shareMin = 2 } = {}) {   // FX.1270: curves = ellipses and splines as Bezier pieces, gradients = a gradient hatch kept as one gradient fill (SVG only)   // cull (mm): the simplified preview leaves out blocks smaller than this on the paper   // gradientDpi > 0: a gradient's flat bands at most a few dots wide at that resolution (DWF)   // ORS2.12: shareBlocks = repeated blocks as shared forms (PDF writers only; see plotblocks.js)
  // the point cloud under the model (FX.297): in a model plot and in each viewport, never in paper space; only the drawing it was attached to
  const pc = cloud === undefined ? cloudSource?.() : cloud;
  const cloudOf = pc && pc.has?.() && pc.visible && pc.doc === doc ? pc : null;
  const table = style || builtinTable(mono ? 'monochrome' : 'colour');
  if (table.named) doc = namedDoc(doc, table);   // ORS3.2 (stb.js): a named table styles the layers here and each object below
  const pens = new Map();   // colour|lineweight → what it prints as (0.6 DC.14)
  const pen = (c, lw = -3) => { const k = c + '|' + lw; let p = pens.get(k); if (!p) pens.set(k, (p = applyPen(table, c, lw))); return p; };
  const ink = (c) => pen(c).color;
  const black = table.name === 'monochrome' && table.builtin;
  const files = new Map();   // picture file → its stored record (pictures.js)
  const blocks = shareBlocks ? new BlockForms(new Map(), { min: shareMin }) : null;   // ORS2.12
  const marker = blockProps ? new BlockMarker(doc) : null;   // MW.834: which block reference is being drawn
  const own = marker ? (o) => (marker.cur ? { ...o, own: marker.cur } : o) : (o) => o;
  const layersUsed = new Set();   // ORS3.3: the drawing layers that have something on this sheet (PDF layers)
  const views = [];
  for (const v of sheet.views) {
    let fills = [], strokes = new Map(), points = [], texts = [], pictures = [], masks = [], refs = [];
    let cur = '0';   // ORS3.3: the layer of the object being drawn (walk.js calls out.layer)
    const ents0 = table.named ? namedEntities(doc, table, v.entities) : v.entities;   // ORS3.2
    const ents = blocks ? [...ents0] : ents0;
    if (blocks) blocks.counts = countBlocks(ents);
    // MW.87: an adjusted viewport changes every colour it prints (the paper's white stays); its blocks are written out, not shared
    const paint = v.adj ? paintFn(v.adj, '#ffffff') : null;
    const tone = paint || ((c) => c), inkv = paint ? (c) => paint(ink(c)) : ink;
    // construction lines (0.5 DR.7) are clipped to what this view prints: its clip, else the sheet (none on an empty sheet)
    const area = v.clip ? v.clip.reduce((b, q) => ({ minX: Math.min(b.minX, q.x), minY: Math.min(b.minY, q.y), maxX: Math.max(b.maxX, q.x), maxY: Math.max(b.maxY, q.y) }), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity })
      : sheet.w > 0 && sheet.h > 0 ? { minX: 0, minY: 0, maxX: sheet.w, maxY: sheet.h } : null;
    // walk.js's 4th argument (track P): alpha = transparency, wipe = a fill in the paper's colour (white)
    const alphaOf = (o) => (o && Number.isFinite(o.alpha) ? Math.max(0, Math.min(1, o.alpha)) : 1);
    // ORS3.3: also grouped by the drawing layer (a record keeps its `layer`, so a PDF can put each layer in its own optional-content group)
    const strokeList = (color, lw, a, cap = null, join = null, miter = 0) => { const k = color + '|' + (lw >= 0 ? lw : -3) + '|' + a + '|' + (cap || '') + '|' + (join || '') + '|' + (miter || '') + '|' + cur; let l = strokes.get(k); if (!l) strokes.set(k, (l = { color, lw: lw >= 0 ? lw : -3, alpha: a, ...(cap ? { cap } : {}), ...(join ? { join } : {}), ...(miter ? { miter } : {}), layer: cur, prims: [] })); if (marker && marker.cur !== (l.runs ? l.runs[l.runs.length - 1][1] : null)) (l.runs ||= []).push([l.prims.length, marker.cur]); return l.prims; };   // MW.834 runs: [first primitive, whose] wherever that changes
    // ORS2.12: the strokes, points and text of a block body, for a shared form; anything else in it makes the block not shareable (plotblocks.js)
    const collector = () => {
      const fs = new Map(), fp = [], ft = [];
      let c2 = '0';
      const sl = (color, lw, a, cap, join, miter) => { const k = color + '|' + lw + '|' + a + '|' + (cap || '') + '|' + (join || '') + '|' + (miter || '') + '|' + c2; let l = fs.get(k); if (!l) fs.set(k, (l = { color, lw, alpha: a, ...(cap ? { cap } : {}), ...(join ? { join } : {}), ...(miter ? { miter } : {}), layer: c2, prims: [] })); return l.prims; };
      const no = () => { throw ABORT; };
      const out = {
        layer(n) { c2 = n; layersUsed.add(n); },
        stroke(color, ps, lw = -3, o) { const p = pen(color, lw); sl(p.color, p.lw, alphaOf(o), o?.cap || p.cap, o?.join || p.join, o?.miter).push(...ps); },   // VX.8: an object's own ends and corners over the pen's
        text(color, e, o) { ft.push({ color: ink(color), ink7: ink('ink'), e, alpha: alphaOf(o), layer: c2 }); },
        point(color, x, y) { fp.push({ color: ink(color), x, y, layer: c2 }); },
        fill: no, gradient: no, mask: no, picture: no, pdf: no, infinite: no, wipeout: no,   // MW.337: a block with a wipeout is walked where it is placed, in the objects' order
      };
      return { out, data: () => ({ strokes: [...fs.values()], points: fp, texts: ft }) };
    };
    // what has been drawn in this view so far, as one view; the lists start again (MW.337 wipeouts split a view where they are)
    // VX.6: blend modes and clipping masks (walk.js out.begin / out.end): what follows is a view of its own, with the mode (`bm`) and the clipping rings (`cl`:
    // a list of ring lists, outer first, in sheet mm: a non-zero fill) it is drawn with; the writers (PDF, SVG, preview) do the rest
    let fx = null; const fxStack = [];
    const fxOf = () => (fx ? { ...(fx.bm ? { bm: fx.bm } : {}), ...(fx.cl ? { cl: fx.cl } : {}) } : {});
    const segment = () => {
      if (!(fills.length || strokes.size || points.length || texts.length || pictures.length || masks.length || refs.length)) return null;
      const seg = { clip: v.clip, pictures, fills, masks, strokes: [...strokes.values()], points, texts, ...(refs.length ? { refs } : {}), ...fxOf() };
      fills = []; strokes = new Map(); points = []; texts = []; pictures = []; masks = []; refs = [];
      return seg;
    };
    yield* walkSteps(doc, ents, {
      layer(n) { cur = n; layersUsed.add(n); },   // ORS3.3
      share: blocks && !paint ? (!marker ? (info) => blocks.place(info, { fk: frozenKey(v.frozen), make: collector }, refs) : function* (info) {   // ORS2.12
        if (marker.attributed(info.name)) return false;   // MW.834: an inner block with attributes needs its own mark, so this one is drawn out
        const n = refs.length, took = yield* blocks.place(info, { fk: frozenKey(v.frozen), make: collector }, refs);
        if (marker.cur && refs.length > n) refs[n].own = marker.cur;
        return took;
      }) : undefined,
      // grouped by colour, lineweight (0.4 C8: mm on paper, -3 = the plot's pen width) and alpha
      stroke(color, ps, lw = -3, o) { const p = pen(color, lw); strokeList(tone(p.color), p.lw, alphaOf(o), o?.cap || p.cap, o?.join || p.join, o?.miter).push(...ps); },   // VX.8: an object's own ends and corners over the pen's
      fill(color, loops, solid, o) {
        const a = alphaOf(o);
        const fs = !o?.wipe && solid ? penStyleOf(table, color).fill : null;   // a pen's fill style (0.7 DC.14): hatch lines instead of ink
        if (fs) {
          const p = pen(color), l2 = strokeList(tone(p.color), p.lw >= 0 && p.lw < 0.3 ? p.lw : 0.13, a, p.cap, p.join);
          const [name, pang, psc] = FILL_PATTERN[fs];
          for (const q of hatchLines({ type: 'hatch', loops, pattern: name, pangle: pang, pscale: psc, piso: true }, null) || []) l2.push(q);
        } else if (solid) fills.push(own({ color: o?.wipe ? '#ffffff' : inkv(color), loops, alpha: o?.wipe ? 1 : a, layer: cur }));
        else {   // a patterned hatch plots as a light tone of its colour, with its outline
          fills.push(own({ color: tone(mix(ink(color), '#ffffff', 0.82)), loops, alpha: a, layer: cur }));
          const p = pen(color);
          const l2 = strokeList(tone(p.color), p.lw, a, p.cap, p.join);
          for (const l of loops) for (let i = 0; i + 3 < l.length; i += 2) l2.push({ k: 'L', x1: l[i], y1: l[i + 1], x2: l[i + 2], y2: l[i + 3] });
        }
      },
      gradient(g, o) {
        if (gradients || (shadings && g.stops.every((x) => x[2] === undefined || x[2] >= 1))) { fills.push(own({ color: inkv(colorAt(g.stops, 0.5)), loops: g.loops, gradient: { kind: g.kind, x0: g.x0, y0: g.y0, x1: g.x1, y1: g.y1, cx: g.cx, cy: g.cy, fx: g.fx, fy: g.fy, r0: g.r0, r1: g.r1, stops: g.stops.map(([t, c, op]) => (op === undefined ? [t, inkv(c)] : [t, inkv(c), op])) }, alpha: alphaOf(o), layer: cur })); return; }   // FX.1270 (SVG); MW.1343: a PDF shading (a stop with its own opacity stays bands)
        for (const b of gradientBands(g, gradientDpi > 0 ? bandsFor(g, gradientDpi) : undefined)) fills.push(own({ color: inkv(b.color), loops: b.loops, alpha: alphaOf(o), layer: cur }));
      },   // ORS.7 (hatch-gradient.js): bands painted in order
      text(color, e, o) { texts.push(own({ color: inkv(color), ink7: inkv('ink'), e, alpha: alphaOf(o), layer: cur, ...(paint ? { paint } : {}) })); },
      // a text's background mask (0.5 WL.8): the paper's white, or its own colour on a colour plot
      mask(color, loop, o) { masks.push(own({ color: o?.wipe || black ? '#ffffff' : inkv(color), loop, layer: cur })); },
      point(color, x, y) { points.push(own({ color: inkv(color), x, y, layer: cur })); },
      // MW.337 (wipeout.js): a wipeout hides what was drawn before it. A view draws fills, then lines, then masks, then text, so what came
      // before is closed as a view of its own (same clip), the wipeout is a view of its own, and what comes after starts a new one
      wipeout(loop) {
        const closed = segment();
        if (closed) views.push(closed);
        views.push({ clip: v.clip, pictures: [], fills: [], masks: [own({ color: '#ffffff', loop, layer: cur })], strokes: [], points: [], texts: [], ...fxOf() });
      },
      begin(spec) {
        const closed = segment();
        if (closed) views.push(closed);
        fxStack.push(fx);
        fx = { bm: spec.bm || fx?.bm || null, cl: spec.clip ? [...(fx?.cl || []), spec.clip.loops] : fx?.cl || null };
      },
      end() {
        const closed = segment();
        if (closed) views.push(closed);
        fx = fxStack.pop() || null;
      },
      infinite(color, e, lw = -3, o) {
        const tt = area && clipInfinite({ x: e.x, y: e.y }, { x: e.dx, y: e.dy }, area, e.type === 'ray');
        const p = pen(color, lw);
        if (tt && tt[1] > tt[0]) strokeList(tone(p.color), p.lw, alphaOf(o), p.cap, p.join).push({ k: 'L', x1: e.x + e.dx * tt[0], y1: e.y + e.dy * tt[0], x2: e.x + e.dx * tt[1], y2: e.y + e.dy * tt[1] });
      },
      picture(p) { const rec = findPicture(doc, p.file); if (rec) { pictures.push(own({ ...(v.adj ? pictureThrough(p, v.adj) : p), layer: cur })); files.set(p.file, rec); } },   // 0.5 WL.13/14: only pictures whose file CadCraft has
      // a PDF underlay (0.7 D7.24) prints as the vectors and text of its page (`await preparePdfs(doc)` reads them first)
      pdf(p) { const rec = findPdf(doc, p.file), vec = rec && peekVector(rec, p.page, p.layers); if (vec) emitPdf(vec, p, this); },
    }, { m: v.m, plot: true, frozen: v.frozen || null, penLt: table.pens && Object.keys(table.pens).length ? (c) => penStyleOf(table, c).lt : null, ltTable: table.ltScale > 0 ? table.ltScale : 1, cull, curves, mark: marker });
    if (v.v3d) {   // MW.504: lines as vector strokes (mm on the sheet), the shaded picture at the plot's resolution, both inside the viewport's clip
      const { vp, model, k, mm, sc: toMm } = v.v3d, style = normStyle(vp.style), has = !!model && !model.empty, solids = has && solidsShown(vp);
      const own = solids && vp.vstyle ? findStyle(v.v3d.doc, vp.vstyle) : null, styled = solids && usesRecord(v.v3d.doc, model, vp);   // MW.1373
      const shaded = own ? !vectorOnly(own) : style === 'shaded' || style === 'shaded-edges';
      if (shaded && solids) {
        const o = viewportOutline(vp), box = { x0: Math.min(...o.map((q) => q.x)), y0: Math.min(...o.map((q) => q.y)), x1: Math.max(...o.map((q) => q.x)), y1: Math.max(...o.map((q) => q.y)) };
        const pic = viewPicture(model, vp, k, { box, pxPerUnit: v3dDpi / 25.4 * toMm, maxPx: V3D_MAX_PX, solids, look: own ? lookOf(v.v3d.doc, model, own) : null }), p0 = mApply(mm, { x: box.x0, y: box.y0 });
        if (pic) {
          const file = '*viewport3d:' + (vp.id ?? '') + ':' + pic.w + 'x' + pic.h, mmW = (box.x1 - box.x0) * toMm, mmH = (box.y1 - box.y0) * toMm;
          files.set(file, { mime: 'image/x-raster', raster: { w: pic.w, h: pic.h, rgb: pic.rgb, alpha: pic.alpha }, bytes: new Uint8Array(0), name: file });
          pictures.push({ file, place: { x: p0.x, y: p0.y, ux: 1, uy: 0, vx: 0, vy: 1, w: mmW, h: mmH }, alpha: 1, layer: cur });
        }
      }
      const p = pen('ink', 0.25), l = strokeList(tone(p.color), p.lw, 1, p.cap, p.join);
      if (styled) {   // MW.1373: each color and weight its own pen; dashes are already cut
        for (const sp of styledLines(v.v3d.doc, model, vp, k)) {
          const q = pen(cssOf(sp.color, 'ink'), sp.lw), list = strokeList(tone(q.color), q.lw, 1, q.cap, q.join);
          for (const s of sp.segs) { const a = mApply(mm, { x: s[0], y: s[1] }), b = mApply(mm, { x: s[2], y: s[3] }); list.push({ k: 'L', x1: a.x, y1: a.y, x2: b.x, y2: b.y }); }
        }
      } else if (style !== 'shaded' && solids) {
        const L = viewLines(model, vp, k, { wire: style === 'wireframe', solids });
        for (const q of [...L.visible, ...L.hidden]) { const a = mApply(mm, { x: q[0], y: q[1] }), b = mApply(mm, { x: q[2], y: q[3] }); l.push({ k: 'L', x1: a.x, y1: a.y, x2: b.x, y2: b.y }); }
      }
      try {   // the flat objects at their elevations (lines, arcs, hatch outlines as lines; text upright at its projected place)
        const F = flatPaper(vp, k, flatOf(v.v3d.doc, vp)), sv = vp.s > 0 ? vp.s : 1;
        for (const q of F.lines) { const a = mApply(mm, { x: q[0], y: q[1] }), b = mApply(mm, { x: q[2], y: q[3] }); l.push({ k: 'L', x1: a.x, y1: a.y, x2: b.x, y2: b.y }); }
        for (const tx of F.texts) { const a = mApply(mm, { x: tx.x, y: tx.y }); texts.push({ color: inkv(tx.color || 'ink'), ink7: inkv('ink'), e: { ...tx.e, x: a.x, y: a.y, h: (Number(tx.e.h) || 2.5) * sv * toMm }, alpha: 1, layer: cur }); }
      } catch { /* a flat object that cannot be shown does not stop the solids */ }
    }
    let cloudDots = null;
    if (cloudOf && v.cloud && v.m) {
      const pts = v.clip && v.clip.length ? v.clip : [{ x: 0, y: 0 }, { x: sheet.w, y: sheet.h }];
      const box = pts.reduce((b, q) => ({ minX: Math.min(b.minX, q.x), minY: Math.min(b.minY, q.y), maxX: Math.max(b.maxX, q.x), maxY: Math.max(b.maxY, q.y) }), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
      box.minX = Math.max(box.minX, 0); box.minY = Math.max(box.minY, 0); box.maxX = Math.min(box.maxX, sheet.w); box.maxY = Math.min(box.maxY, sheet.h);
      cloudDots = cloudOf.plotDots(v.m, box);
    }
    views.push({ ...(cloudDots ? { cloud: cloudDots } : {}), clip: v.clip, pictures, fills, masks, strokes: [...strokes.values()], points, texts, ...(refs.length ? { refs } : {}), ...(v.m ? { toMm: v.m } : {}) });   // toMm: drawing units → mm (a DWF's Units)
  }
  // ORS3.3: the font each text style names (a PDF writes the text in it when it can get the font file), and the layers in use
  const styleFonts = {};
  for (const v of views) for (const t of v.texts) { const s = t.e.style || 'Standard', f = doc.textStyles?.get?.(s)?.font; if (f && !(s in styleFonts)) styleFonts[s] = f; }
  for (const f of blocks?.list || []) for (const t of f.texts) { const s = t.e.style || 'Standard', fn = doc.textStyles?.get?.(s)?.font; if (fn && !(s in styleFonts)) styleFonts[s] = fn; }
  return { w: sheet.w, h: sheet.h, name: sheet.name, views, layers: [...layersUsed].sort(), styleFonts, ...(blocks ? { forms: blocks.list, formStats: blocks.stats } : {}), ...(files.size ? { pictureFiles: files } : {}), ...(marker ? { blockProps: true } : {}) };
}

// ---------------------------------------------------------------------------
// PDF underlays (0.7 D7.24): their pages are read before a plot is built (displayList is synchronous)

/** The PDF pages a drawing's underlays show, whose file CadCraft has: [{ rec, page }] (each once). */
export function pdfUnderlays(doc) {
  const seen = new Set(), out = [];
  for (const { block } of pdfRefs(doc)) {
    const fr = pdfFrame(block), rec = fr && findPdf(doc, fr.pdf.file);
    if (!rec || fr.pdf.off) continue;
    const k = rec.name + '|' + fr.pdf.page + '|' + JSON.stringify(fr.pdf.layers || {});
    if (!seen.has(k)) { seen.add(k); out.push({ rec, page: fr.pdf.page, layers: fr.pdf.layers || {} }); }
  }
  return out;
}
/** Is any underlay page not read yet (so a plot built now would leave it out)? */
export function pdfPending(doc) { return pdfUnderlays(doc).some(({ rec, page, layers }) => !peekVector(rec, page, layers)); }
/** Read every underlay page (cached). → how many could not be read */
export function readPdfUnderlays(doc) { return preparePdfs(doc, pdfUnderlays(doc)); }

// ---------------------------------------------------------------------------
// PDF

/** How many flat bands a gradient needs to show no steps at `dpi`: one band per ~4 dots across its extent on the paper, 16 to 256 (8-bit colour has no finer steps). (DWF export, PR getcadcraft/cadcraft#13 by Jordanalexz.) */
function bandsFor(g, dpi) {
  let lo = Infinity, hi = -Infinity;
  for (const l of g.loops || []) for (let i = 0; i + 1 < l.length; i += 2) { lo = Math.min(lo, l[i], l[i + 1]); hi = Math.max(hi, l[i], l[i + 1]); }
  const mm = hi > lo ? hi - lo : 0;
  return Math.max(16, Math.min(256, Math.round(mm / 25.4 * dpi / 4)));
}

/** PDF bytes for a display list: { bytes, report: { missing, texts, size } }. */
/** A stroke's width on paper (mm): its lineweight, 0 as the thinnest line (0.05 mm), the default as the plot's pen. */
const penFor = (lw, pen) => (lw >= 0 ? Math.max(lw, 0.05) : pen);

export async function toPdf(list, { pen = 0.25, title = list.name, maxDpi = 0, font, layers = true, geo = null } = {}) {   // geo (MW.793): plot-geo.js's viewport dictionary for the page
  list = pdfList(list);
  const images = [], ocg = wantLayers(layers, [list]) ? new Map() : null;   // ORS3.3: ocg = drawing layer → PDF layer (optional content group)
  const fu = await fontFor([list], font);
  const sf = await styleFontsFor([list], font);   // ORS3.3: the fonts the text styles name
  const page = await pageOf(list, pen, { images, maxDpi, use: fu.use, fonts: pageFonts(sf, list), ocg });
  if (geo) page.geo = geo;
  const struct = list.blockProps ? planStruct([page]) : null;   // MW.834
  const embedded = await embedFonts(fu, sf, objectsBefore(1, images, [page], ocg ? ocg.size : 0) + (struct ? struct.count : 0));
  const bytes = assemble([page], title, images, embedded, ocg, struct);
  return { bytes, report: { missing: page.missing, texts: page.texts, size: bytes.length, compressed: page.flate, pictures: page.pictures, picturesDropped: page.picturesDropped, cloud: page.cloud, shrunk: page.shrunk, kept: page.kept, ...fontReport(fu, embedded, sf), ...layerReport(ocg, [page], [list]), ...(list.blockProps ? { blockProps: struct ? struct.blocks : 0 } : {}) } };
}

/**
 * Several sheets in one PDF (0.4 C36, PUBLISH): one page each, at its own paper size, with a bookmark per page.
 * lists = displayList(...) results; names = the bookmarks. → { bytes, report: { pages, missing, texts, size } }
 */
export async function toPdfPages(lists, { pen = 0.25, title = 'Drawing', names = [], maxDpi = 0, font, layers = true, outline = null, links = null } = {}) {   // MW.1343: outline = a bookmark tree, links = per page [{ rect, uri | page, fit }]
  lists = lists.map(pdfList);
  const pages = [], images = [], ocg = wantLayers(layers, lists) ? new Map() : null;
  const fu = await fontFor(lists, font);
  const sf = await styleFontsFor(lists, font);
  for (const l of lists) pages.push(await pageOf(l, pen, { images, maxDpi, use: fu.use, fonts: pageFonts(sf, l), ocg }));
  pages.forEach((p, i) => { p.name = names[i] || lists[i].name || 'Page ' + (i + 1); if (links?.[i]?.length) p.links = links[i]; });
  const marked = lists.some((l) => l.blockProps), struct = marked ? planStruct(pages) : null;   // MW.834
  const embedded = await embedFonts(fu, sf, objectsBefore(pages.length, images, pages, ocg ? ocg.size : 0, outline) + (struct ? struct.count : 0));
  const bytes = assemble(pages, title, images, embedded, ocg, struct, outline);
  const sh = sharedObjects(pages);
  return { bytes, report: { pages: pages.length, bookmarks: outline ? countNodes(outline) : pages.length > 1 ? pages.length : 0, links: pages.reduce((s, p) => s + (p.links?.length || 0), 0), shadings: sh.shadings.length, formsStored: sh.forms.length, pictures: images.filter((im) => !im.band || !im.band.top).length, picturePlacements: pages.reduce((s2, p) => s2 + p.pictures, 0), missing: pages.reduce((s, p) => s + p.missing, 0), texts: pages.reduce((s, p) => s + p.texts, 0), picturesDropped: pages.reduce((s, p) => s + (p.picturesDropped || 0), 0), size: bytes.length, ...fontReport(fu, embedded, sf), ...layerReport(ocg, pages, lists), ...(marked ? { blockProps: struct ? struct.blocks : 0 } : {}) } };
}

/** ORS2.12: a list built with shared blocks is written as it is; one that carries no forms is untouched. */
const pdfList = (l) => l;
/** ORS3.3: PDF layers are written when the sheets use two or more drawing layers (one layer alone has nothing to switch; such a file stays as before). */
const wantLayers = (on, lists) => on !== false && new Set(lists.flatMap((l) => l.layers || [])).size >= (on === 'always' ? 1 : 2);   // FX.1270: 'always' (the .ai export): even one layer is written as a layer
/**
 * ORS2.12: a display list with every shared block drawn out again as plain strokes, points and text (what the canvas preview, the SVG
 * and the geometry check read). A list with no forms comes back as it is.
 */
export function flatList(list) { return runNow(flatListSteps(list)); }
/** flatList as steps (slices.js): a pause every few shared references (the plot dialog's preview). */
export function* flatListSteps(list) {
  if (!list.forms || !list.views.some((v) => v.refs)) return list;
  if (list._flat) return list._flat;
  const tick = ticker(32), views = [];
  for (const v of list.views) {
    if (!v.refs) { views.push(v); continue; }
    const strokes = [...v.strokes], points = [...v.points], texts = [...v.texts];
    for (const r of v.refs) {
      const f = list.forms[r.form];
      for (const g of f.strokes) strokes.push({ ...g, prims: g.prims.flatMap((q) => txPrim(q, r.m)) });
      for (const p of f.points) { const q = mApply(r.m, p); points.push({ ...p, x: q.x, y: q.y }); }
      for (const t of f.texts) texts.push({ ...t, e: txEntity(t.e, r.m) });
      if (tick()) yield;
    }
    const { refs, ...rest } = v;
    views.push({ ...rest, strokes, points, texts });
  }
  const { forms, formStats, ...rest } = list;
  Object.defineProperty(list, '_flat', { value: { ...rest, views }, enumerable: false });
  return list._flat;
}
/** ORS3.3: what the PDF carries as layers and shared blocks, for the plot report. */
function layerReport(ocg, pages, lists) {
  const st = lists.map((l) => l.formStats).filter(Boolean);
  return {
    layers: ocg ? ocg.size : 0, ...(ocg && ocg.size ? { layerNames: [...ocg.keys()] } : {}),
    ...(st.length ? { blocksShared: st.reduce((n, x) => n + x.placed, 0), blockForms: pages.reduce((n, p) => n + (p.forms ? p.forms.length : 0), 0), blocksFlattened: st.reduce((n, x) => n + x.flat, 0), blocksFlattenedWhy: st.reduce((o, x) => { for (const [k, v] of Object.entries(x.why)) o[k] = (o[k] || 0) + v; return o; }, {}) } : {}),
  };
}

/**
 * ORS3.3: the fonts the text styles name. Each distinct font name is asked of pdf-textfont.js (provider, bundled, the browser's own fonts);
 * the ones that come back are subset and embedded, the rest are listed in the report (`fontNotes`) and print as before.
 */
async function styleFontsFor(lists, want) {
  const byName = new Map(), notes = new Map(), names = new Map();
  if (want === false) return { byName, notes, partial: new Set() };
  for (const l of lists) for (const [st, f] of Object.entries(l.styleFonts || {})) { if (!names.has(f)) names.set(f, new Set()); names.get(f).add(st); }
  let k = 3;
  for (const [name, styles] of names) {
    const r = await loadStyleFont(name);
    if (r.font) byName.set(name, { use: new FontUse(r.font), key: 'F' + k++, source: r.source, styles: [...styles] });
    else if (r.code !== 'shx') notes.set(name, { font: name, styles: [...styles], code: r.code });
  }
  return { byName, notes, partial: new Set() };
}
const pageFonts = (sf, list) => (sf.byName.size ? { styleOf: new Map(Object.entries(list.styleFonts || {})), byName: sf.byName, partial: sf.partial } : null);
/** The fallback font and every style font that was used → their PDF objects, numbered from `first` (they are the last objects of the file). */
async function embedFonts(fu, sf, first) {
  const out = [];
  const add = async (key, use, extra) => {
    if (!use || !use.order.length) return;
    const o = await fontObjects(use, first, deflate);
    first += o.objects.length;
    out.push({ key, ...o, ...extra });
  };
  await add('F2', fu.use, {});
  await add('FB', fu.use?.backup, { backup: true });
  for (const [name, e] of sf.byName) await add(e.key, e.use, { file: name, source: e.source, styles: e.styles });
  return out;
}

// ---------------------------------------------------------------------------
// The embedded font (0.6.1 FIX-061-PDF-CHARS; pdf-font.js)

let fontSource = null, fontCache = null, cjkSource = null, cjkCache = null, thaiSource = null, thaiCache = null;
/** Where the embedded font's bytes come from: the bytes, an async loader, or null for the default (the app's import map
 *  `liberation-sans/`, else the vendor folder beside the app). Node (tests, the CLI) passes the bytes: it has no fetch for files. */
export function setPdfFont(src) { fontSource = src; fontCache = null; }
/** The same for the CJK font (D7.16: Chinese, Japanese and Korean text), used only when a drawing's text needs it. */
export function setPdfCjkFont(src) { cjkSource = src; cjkCache = null; }
/** The Thai font (FX.3; assets/vendor/thai-sans: Noto Sans Thai with Latin, OFL-1.1, ~220 KB): fetched the first time a plot has Thai text. */
export function setPdfThaiFont(src) { thaiSource = src; thaiCache = null; }
/** ORS.17: the font for Arabic-script text (assets/vendor/rtl-sans: DejaVu Sans, with Latin, Hebrew, Arabic and the joined Arabic forms, ~760 KB): fetched the first time a plot needs it. */
let rtlSource = null, rtlCache = null;
export function setPdfRtlFont(src) { rtlSource = src; rtlCache = null; }
async function loadRtlFont() {
  if (!rtlCache) rtlCache = (async () => {
    const urls = [new URL('../../../vendor/rtl-sans/current/DejaVuSans.ttf', import.meta.url).href];
    return readTtf(await fetchFont(rtlSource, urls), { name: 'DejaVuSans', family: 'DejaVu Sans' });   // i18n-ignore (a font's name)
  })();
  try { return await rtlCache; } catch (err) { rtlCache = null; throw err; }
}
async function fetchFont(src, urls) {
  let bytes = null;
  if (src instanceof Uint8Array || src instanceof ArrayBuffer) bytes = src;
  else if (typeof src === 'function') bytes = await src();
  else {
    for (const u of urls) {
      if (!/^https?:|^blob:/.test(u) || typeof fetch !== 'function') continue;
      try { const r = await fetch(u); if (r.ok) { bytes = new Uint8Array(await r.arrayBuffer()); break; } } catch { /* the next place */ }
    }
  }
  if (!bytes) throw new Error('the PDF font could not be loaded');   // i18n-ignore (report.fontError, for developers)
  return bytes;
}
/** The plot's default font (Liberation Sans, read by readTtf): what text without a TrueType style font prints in. DWF embeds it. */
export function plotFont() { return loadFont(); }
async function loadFont() {
  if (!fontCache) fontCache = (async () => {
    const urls = [];
    try { urls.push(import.meta.resolve('liberation-sans/LiberationSans-Regular.ttf')); } catch { /* no import map (Node) */ }
    urls.push(new URL('../../../vendor/liberation-sans/current/LiberationSans-Regular.ttf', import.meta.url).href);
    return readTtf(await fetchFont(fontSource, urls));
  })();
  try { return await fontCache; } catch (err) { fontCache = null; throw err; }
}
async function loadThaiFont() {
  if (!thaiCache) thaiCache = (async () => {
    const urls = [new URL('../../../vendor/thai-sans/current/NotoSansThai-VF.ttf', import.meta.url).href];
    return readTtf(await fetchFont(thaiSource, urls), { name: 'NotoSansThai', family: 'Noto Sans Thai' });   // i18n-ignore (a font's name)
  })();
  try { return await thaiCache; } catch (err) { thaiCache = null; throw err; }
}
/** The CJK font (assets/vendor/cjk-sans: Noto Sans SC + KR subset, OFL-1.1, ~10 MB): fetched the first time a plot needs it. */
async function loadCjkFont() {
  if (!cjkCache) cjkCache = (async () => {
    const urls = [new URL('../../../vendor/cjk-sans/current/CadCraftCJKSans-Regular.ttf', import.meta.url).href];
    return readTtf(await fetchFont(cjkSource, urls), { name: 'CadCraftCJKSans', family: 'CadCraft CJK Sans' });   // i18n-ignore (a font's name)
  })();
  try { return await cjkCache; } catch (err) { cjkCache = null; throw err; }
}
/** Does any text of these display lists need more than WinAnsi? Then the font (or why not). → { use, error } */
async function fontFor(lists, want) {
  if (want === false) return { use: null };
  const lines = [];
  for (const l of lists) for (const v of l.views) for (const t of v.texts) for (const line of textLayout(t.e).lines) if (line && winAnsi(line).missing) lines.push(line);
  if (!lines.length) return { use: null };
  let font;
  try { font = await loadFont(); } catch (err) { return { use: null, error: err.message || String(err) }; }
  // Liberation Sans has Latin, Greek and Cyrillic; anything it lacks takes the Thai font (Thai + Latin) or the CJK font (Han, kana, Hangul + Latin).
  // One font prints the whole file: the first of the two that leaves nothing missing, else the one that leaves the fewest.
  const lack = (f) => lines.reduce((n, line) => n + missingGlyphs(f, hasRtl(line) ? plainVisual(line, undefined, hasGlyph(f)) : line), 0);   // ORS.17: counted as it will print (joined forms)
  if (lack(font)) {
    const hasThai = lines.some((line) => /[\u0E00-\u0E7F]/.test(line));
    let best = font, bestLack = lack(font), err = '';
    const hasCjk = lines.some((line) => /[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/.test(line));
    const tries = [];
    const hasArab = lines.some((line) => hasRtl(line));   // ORS.17: Arabic-script text (Hebrew alone prints in Liberation Sans and never gets here)
    if (hasArab) tries.push([loadRtlFont, 'right-to-left']);
    if (hasThai) tries.push([loadThaiFont, 'Thai']);
    if (hasCjk || (!hasThai && !hasArab)) tries.push([loadCjkFont, 'CJK']);   // (a Thai-only or Arabic-only drawing never reads the big CJK font)
    for (const [load, label] of tries) {
      if (!bestLack) break;
      let f;
      try { f = await load(); } catch (e) { err = 'the ' + label + ' font could not be loaded'; continue; }   // i18n-ignore (report.fontError)
      // sg-2172: what counts is what neither this font nor the Liberation backup has
      const n = lines.reduce((s, line) => s + [...(hasRtl(line) ? plainVisual(line, undefined, hasGlyph(f)) : line)].filter((ch) => missingGlyphs(f, ch) && missingGlyphs(font, ch)).length, 0);
      if (n < bestLack) { best = f; bestLack = n; }
    }
    // sg-2172: one fallback font rarely has everything (Noto Sans Thai has no ± or ²). What it lacks is taken letter by letter from Liberation Sans.
    const use = new FontUse(best);
    if (best !== font) use.backup = new FontUse(font);   // embedded only if a letter really comes from it
    if (err && bestLack) return { use, error: err };
    return { use };
  }
  return { use: new FontUse(font) };
}
/** use.encode(text), but a letter the font lacks and the backup font has is printed with the backup (/FB), switching fonts inside the text. */
export function encodeWithBackup(use, text, key = 'F2') {
  const main = use.encode(text), back = use.backup;
  if (!back || !main.missing) return main;
  const runs = [];
  for (const ch of String(text).normalize('NFC')) {
    const b = missingGlyphs(use.font, ch) > 0 && !missingGlyphs(back.font, ch);
    if (runs.length && runs[runs.length - 1].b === b) runs[runs.length - 1].s += ch; else runs.push({ b, s: ch });
  }
  if (!runs.some((r) => r.b)) return main;
  let width = 0, missing = 0;
  const ops = runs.map((r) => {
    const enc = (r.b ? back : use).encode(r.s);
    width += enc.width; missing += enc.missing;
    const show = enc.ops || '<' + enc.hex + '> Tj';
    return r.b ? '/FB 1 Tf ' + show + ' /' + key + ' 1 Tf' : show;   // i18n-ignore: PDF operators
  }).join(' ');
  return { hex: main.hex, width, missing, ops, backup: true };
}
const fontReport = (fu, embedded, sf) => {
  const fb = embedded.find((x) => x.key === 'F2'), styled = embedded.filter((x) => x.key !== 'F2' && x.key !== 'FB'), first = fb || styled[0];
  const notes = [...(sf?.notes.values() || [])];
  for (const n of sf?.partial || []) if (!notes.some((x) => x.font === n)) notes.push({ font: n, styles: sf.byName.get(n).styles, code: 'letters' });
  return {
    ...(first ? { font: first.name, fontGlyphs: first.glyphs - 1, fontBytes: first.size } : { font: 'Helvetica' }),
    ...(fu.error ? { fontError: fu.error } : {}),
    ...(styled.length ? { fonts: styled.map((x) => ({ font: x.file, name: x.name, glyphs: x.glyphs - 1, bytes: x.size, source: x.source, styles: x.styles })) } : {}),
    ...(notes.length ? { fontNotes: notes } : {}),
  };
};

/**
 * MW.834: the block references of a view that have something inside what it prints (its clip, else the page): a block outside a
 * plot window or a tile carries no properties there. By bounding boxes.
 */
function ownersShown(v, list) {
  let x0 = 0, y0 = 0, x1 = list.w, y1 = list.h;
  if (v.clip) {
    const xs = v.clip.map((p) => p.x), ys = v.clip.map((p) => p.y);
    x0 = Math.max(x0, xs.reduce((a, b) => Math.min(a, b), Infinity)); y0 = Math.max(y0, ys.reduce((a, b) => Math.min(a, b), Infinity));
    x1 = Math.min(x1, xs.reduce((a, b) => Math.max(a, b), -Infinity)); y1 = Math.min(y1, ys.reduce((a, b) => Math.max(a, b), -Infinity));
  }
  const shown = new Set();
  const box = (rec, ax, ay, bx, by) => { if (ax <= x1 && bx >= x0 && ay <= y1 && by >= y0) shown.add(rec); };
  const points = (rec, pts) => { let ax = Infinity, ay = Infinity, bx = -Infinity, by = -Infinity; for (const p of pts) { ax = Math.min(ax, p.x); ay = Math.min(ay, p.y); bx = Math.max(bx, p.x); by = Math.max(by, p.y); } box(rec, ax, ay, bx, by); };
  const ring = (rec, l) => { const pts = []; for (let i = 0; i + 1 < l.length; i += 2) pts.push({ x: l[i], y: l[i + 1] }); points(rec, pts); };
  for (const s of v.strokes) {
    let k = 0, rec = null;
    for (let i = 0; s.runs && i < s.prims.length; i++) {
      while (k < s.runs.length && s.runs[k][0] <= i) rec = s.runs[k++][1];
      if (!rec || shown.has(rec)) continue;
      const q = s.prims[i];
      if (q.k === 'L') box(rec, Math.min(q.x1, q.x2), Math.min(q.y1, q.y2), Math.max(q.x1, q.x2), Math.max(q.y1, q.y2));
      else box(rec, q.cx - q.r, q.cy - q.r, q.cx + q.r, q.cy + q.r);
    }
  }
  for (const f of v.fills) if (f.own) for (const l of f.loops) ring(f.own, l);
  for (const m of v.masks || []) if (m.own) ring(m.own, m.loop);
  for (const p of v.points) if (p.own) box(p.own, p.x, p.y, p.x, p.y);
  for (const t of v.texts) if (t.own) points(t.own, [{ x: t.e.x, y: t.e.y }, ...textCorners(t.e)]);
  for (const p of v.pictures || []) if (p.own) { const q = p.place, ax = q.ux * q.w, ay = q.uy * q.w, bx = q.vx * q.h, by = q.vy * q.h; points(p.own, [{ x: q.x, y: q.y }, { x: q.x + ax, y: q.y + ay }, { x: q.x + bx, y: q.y + by }, { x: q.x + ax + bx, y: q.y + ay + by }]); }
  for (const r of v.refs || []) if (r.own) { const [ax, ay, bx, by] = list.forms[r.form].bbox || [0, 0, 0, 0]; points(r.own, [[ax, ay], [bx, ay], [bx, by], [ax, by]].map(([x, y]) => mApply(r.m, { x, y }))); }
  // an outer block shows when an inner one does: its element holds the inner one's
  for (const rec of [...shown]) for (let p = rec.parent; p; p = p.parent) shown.add(p);
  return shown;
}

/**
 * One page's content stream (compressed when the browser can) from a display list. Pictures (0.5 WL.13) go in as image
 * XObjects at their own resolution (`maxDpi` > 0: a cap on paper), under the page's linework, clipped to their frames;
 * `images` collects them for the whole file (a picture used on several pages is stored once).
 */
const sameBytes = (a, b) => a === b || (!!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]));
const sameImage = (a, b) => a.w === b.w && a.h === b.h && a.filter === b.filter && a.colors === b.colors && !a.invert === !b.invert && sameBytes(a.data, b.data) && sameBytes(a.smask?.data, b.smask?.data);

// ---- MW.1432: a large picture in a plot ----

export const TILED_PLOT_DPI = 300;   // where the plot sets no resolution of its own

/** The boxes (page mm) a picture placement is seen through: the sheet, the viewport's clip, the picture's own. */
function seenThrough(list, v, p) {
  const box = (pts) => ({ x0: Math.min(...pts.map((q) => q.x)), y0: Math.min(...pts.map((q) => q.y)), x1: Math.max(...pts.map((q) => q.x)), y1: Math.max(...pts.map((q) => q.y)) });
  const boxes = list.w > 0 && list.h > 0 ? [{ x0: 0, y0: 0, x1: list.w, y1: list.h }] : [];
  if (v.clip?.length >= 3) boxes.push(box(v.clip));
  if (p.clip?.length >= 6) { const pts = []; for (let i = 0; i + 1 < p.clip.length; i += 2) pts.push({ x: p.clip[i], y: p.clip[i + 1] }); boxes.push(box(pts)); }
  return boxes;
}
/** The place (as a picture's `place`) of rows top … top + rows of a window read at outW × outH. */
function piecePlace(q, win, outW, outH, top, rows) {
  const stepX = win.w / outW, stepY = win.h / outH, down = win.y + (top + rows) * stepY;   // the piece's lower edge, file pixels
  return {
    x: q.x + win.x * q.ux + (q.h - down) * q.vx, y: q.y + win.x * q.uy + (q.h - down) * q.vy,
    ux: q.ux * stepX, uy: q.uy * stepX, vx: q.vx * stepY, vy: q.vy * stepY, w: outW, h: rows,
  };
}
const bandRequest = (win, q, dpi, adj, overlap) => ({ win, ask: { dpmm: dpi / 25.4, mmPxX: Math.hypot(q.ux, q.uy), mmPxY: Math.hypot(q.vx, q.vy), adj, overlap } });

/** The PDF images of one placement: [{ k (index in images), place }], [] when none of it is on the page, null when unreadable. */
async function tiledPieces(list, v, p, rec, images, maxDpi, ak) {
  const q = p.place, win = plotWindow(q, seenThrough(list, v, p));
  if (!win) return [];
  const dpi = maxDpi > 0 ? maxDpi : TILED_PLOT_DPI;
  const sig = [win.x, win.y, win.w, win.h, Math.hypot(q.ux, q.uy).toFixed(9), Math.hypot(q.vx, q.vy).toFixed(9), dpi, ak].join(',');
  let got = images.filter((im) => im.rec === rec && im.sig === sig);   // several viewports, pages: stored once
  if (!got.length) {
    try {
      const { ask } = bandRequest(win, q, dpi, p.adj, 1);
      await plotBands(rec, win, ask, async (rgba, top, rows) => {
        const w = rgba.length / 4 / rows, rgb = new Uint8Array(w * rows * 3), alpha = new Uint8Array(w * rows);
        let clear = false;
        for (let i = 0; i < w * rows; i++) { rgb[i * 3] = rgba[i * 4]; rgb[i * 3 + 1] = rgba[i * 4 + 1]; rgb[i * 3 + 2] = rgba[i * 4 + 2]; alpha[i] = rgba[i * 4 + 3]; if (alpha[i] !== 255) clear = true; }
        images.push({ w, h: rows, filter: 'FlateDecode', data: await flate(rgb), colors: 3, ...(clear ? { smask: { data: await flate(alpha) } } : {}), rec, sig, band: { top, rows } });
      });
    } catch { return null; }
    got = images.filter((im) => im.rec === rec && im.sig === sig);
  }
  const outH = got.reduce((n, im) => Math.max(n, im.band.top + im.band.rows), 0);
  return got.map((im) => ({ k: images.indexOf(im), place: piecePlace(q, win, im.w, outH, im.band.top, im.band.rows) }));
}
const flate = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());

/**
 * Before a picture file of a plot (PNG, JPG, BMP, TIFF, SVG) is made: the plotted window of every large picture is read at
 * that resolution, in bands. → the list with those placements carrying `shot` = { cv, place }.
 */
export async function readyPlotPictures(list, dpi = TILED_PLOT_DPI) {
  if (!list.views.some((v) => v.pictures?.some((p) => list.pictureFiles?.get(p.file)?.tiled))) return list;
  const views = [];
  for (const v of list.views) {
    const pictures = [];
    for (const p of v.pictures || []) {
      const rec = list.pictureFiles?.get(p.file);
      if (!rec?.tiled) { pictures.push(p); continue; }
      const win = plotWindow(p.place, seenThrough(list, v, p));
      if (!win) continue;
      const { ask } = bandRequest(win, p.place, dpi, p.adj, 0);
      let cv = null, g = null;
      const size = { w: Math.max(1, Math.round(win.w * Math.min(1, ask.mmPxX * ask.dpmm))), h: Math.max(1, Math.round(win.h * Math.min(1, ask.mmPxY * ask.dpmm))) };
      try {
        cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(size.w, size.h) : Object.assign(document.createElement('canvas'), { width: size.w, height: size.h });
        g = cv.getContext('2d');
        await plotBands(rec, win, ask, (rgba, top, rows) => { g.putImageData(new ImageData(rgba, size.w, rows), 0, top); });
      } catch { pictures.push(p); continue; }
      let svg = null;
      const svgData = () => (svg ||= pngFromPixels(pixelsOf(g, size)));
      pictures.push({ ...p, shot: { cv, place: piecePlace(p.place, win, size.w, size.h, 0, size.h), svgData } });
    }
    views.push({ ...v, pictures });
  }
  return { ...list, views };
}
function pixelsOf(g, { w, h }) {
  const d = g.getImageData(0, 0, w, h).data, rgb = new Uint8Array(w * h * 3), alpha = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { rgb[i * 3] = d[i * 4]; rgb[i * 3 + 1] = d[i * 4 + 1]; rgb[i * 3 + 2] = d[i * 4 + 2]; alpha[i] = d[i * 4 + 3]; }
  return { w, h, rgb, alpha: alpha.every((a) => a === 255) ? null : alpha };
}

async function pageOf(list, pen, { images = [], maxDpi = 0, use = null, fonts = null, ocg = null } = {}) {
  const out = new Ops(use, fonts, ocg);
  if (list.blockProps) out.marks = [];   // MW.834: marked-content id → the block reference it draws
  let missing = 0, nTexts = 0, nPics = 0, shrunk = 0, kept = 0, nCloud = 0, dropped = 0;
  const formsOnPage = new Map();   // ORS2.12: form id → { content, … } built once for this page
  const layerOf = (x) => (x && x.layer !== undefined ? x.layer : null);
  const xobjects = new Map();   // image index → /Im<n>
  out.raw((72 / 25.4).toFixed(9) + ' 0 0 ' + (72 / 25.4).toFixed(9) + ' 0 0 cm');   // everything after this is in mm
  for (const v of list.views) {
    out.raw('q');
    out.reset();
    if (v.clip) { out.poly(v.clip); out.raw('W n'); }
    for (const loops of v.cl || []) { for (const l of loops) { if (l.length < 6) continue; out.raw(num(l[0]) + ' ' + num(l[1]) + ' m'); for (let i = 2; i + 1 < l.length; i += 2) out.raw(num(l[i]) + ' ' + num(l[i + 1]) + ' l'); out.raw('h'); } out.raw('W n'); }   // VX.6: a clipping mask: non-zero rule, so shape and hole rings from normalizeLoops add and cut
    if (v.bm) out.blend(v.bm);
    if (out.marks) out.shown = ownersShown(v, list);
    for (const p of v.pictures || []) {
      const q = p.place, mmW = Math.hypot(q.ux, q.uy) * q.w, mmH = Math.hypot(q.vx, q.vy) * q.h;
      const rec = list.pictureFiles?.get(p.file);
      const key = rec ? rec : null;
      const ak = p.adj && !colourNeutral(p.adj) ? adjustKey(p.adj) : '';   // MW.87
      if (rec?.tiled) {   // MW.1432: only the plotted window, at the paper's dots per inch, in bands
        const pieces = await tiledPieces(list, v, p, rec, images, maxDpi, ak);
        if (pieces === null) { dropped++; continue; }
        if (!pieces.length) continue;
        out.oc(layerOf(p));
        out.own(p.own);
        out.raw('q');
        if (p.clip && p.clip.length >= 6) { out.raw(num(p.clip[0]) + ' ' + num(p.clip[1]) + ' m'); for (let i = 2; i + 1 < p.clip.length; i += 2) out.raw(num(p.clip[i]) + ' ' + num(p.clip[i + 1]) + ' l'); out.raw('h W n'); }
        out.alpha(p.alpha);
        if (DRAWN_BLENDS.includes(p.blend)) out.blend(p.blend);
        for (const piece of pieces) {
          const b = piece.place;
          if (!xobjects.has(piece.k)) xobjects.set(piece.k, '/Im' + piece.k);
          out.raw('q ' + [b.ux * b.w, b.uy * b.w, b.vx * b.h, b.vy * b.h, b.x, b.y].map((x) => x.toFixed(6)).join(' ') + ' cm /Im' + piece.k + ' Do Q');   // i18n-ignore: PDF operators
        }
        out.raw('Q');
        out.alpha(1);
        nPics++;
        continue;
      }
      const is = (im) => im.rec === key && im.maxDpi === maxDpi && (im.ak || '') === ak;
      let k = images.findIndex((im) => is(im) || (im.also || []).some(is));
      if (k < 0) {
        const img = await pdfImage(rec, { maxDpi, mmW, mmH, adj: p.adj });
        if (!img) { if (rec) dropped++; continue; }   // FX.613: a picture the file holds but the PDF cannot take is counted, and the report says so
        if (img.shrunk) shrunk++;
        if (img.kept) kept++;
        k = images.findIndex((im) => sameImage(im, img));   // MW.1343: the same picture from another drawing is stored once
        if (k < 0) k = images.push({ ...img, rec: key, maxDpi, ak }) - 1; else (images[k].also ||= []).push({ rec: key, maxDpi, ak });
      }
      if (!xobjects.has(k)) xobjects.set(k, '/Im' + k);
      out.oc(layerOf(p));   // ORS3.3
      out.own(p.own);
      out.raw('q');
      if (p.clip && p.clip.length >= 6) { out.raw(num(p.clip[0]) + ' ' + num(p.clip[1]) + ' m'); for (let i = 2; i + 1 < p.clip.length; i += 2) out.raw(num(p.clip[i]) + ' ' + num(p.clip[i + 1]) + ' l'); out.raw('h W n'); }
      out.alpha(p.alpha);
      if (DRAWN_BLENDS.includes(p.blend)) out.blend(p.blend);   // MW.1344: a PDF names the same modes; the others plot as normal
      out.raw([q.ux * q.w, q.uy * q.w, q.vx * q.h, q.vy * q.h, q.x, q.y].map((x) => (Number.isFinite(x) ? x.toFixed(6) : '0')).join(' ') + ' cm /Im' + k + ' Do');   // i18n-ignore: PDF operators
      out.raw('Q');
      out.alpha(1);
      nPics++;
    }
    if (v.cloud) {   // FX.297: the point cloud, under the linework: one small square per cell
      out.own(null);
      out.oc(null);
      const w = v.cloud.cell * 1.04;
      out.alpha(1);
      for (const g of v.cloud.groups) {
        out.fillColor(g.color);
        for (let i = 0; i + 1 < g.pts.length; i += 2) out.raw(num(g.pts[i]) + ' ' + num(g.pts[i + 1]) + ' ' + num(w) + ' ' + num(w) + ' re');
        out.raw('f');
      }
      nCloud += v.cloud.n;
    }
    out.raw('1 J 1 j ' + num(pen) + ' w');
    for (const f of v.fills) {
      out.oc(layerOf(f));   // ORS3.3
      out.own(f.own);
      out.alpha(f.alpha);
      if (!f.gradient) out.fillColor(f.color); else out.raw('q');
      for (const l of f.loops) {
        if (l.length < 6) continue;
        out.raw(num(l[0]) + ' ' + num(l[1]) + ' m');
        for (let i = 2; i + 1 < l.length; i += 2) out.raw(num(l[i]) + ' ' + num(l[i + 1]) + ' l');
        out.raw('h');
      }
      if (f.gradient) out.shade(f.gradient); else out.raw('f*');   // MW.1343: clipped to the boundary and its islands (even-odd), then painted by the shading
    }
    let width = pen, cap = 1, join = 1, miter = 10;
    for (const s of v.strokes) {
      const w = penFor(s.lw, pen);
      out.oc(layerOf(s));   // ORS3.3
      if (w !== width) { out.raw(num(w) + ' w'); width = w; }
      out.alpha(s.alpha);
      out.strokeColor(s.color);
      const J = CAP_CODE[s.cap || 'round'], j = JOIN_CODE[s.join || 'round'];
      if (J !== cap || j !== join) { out.raw(J + ' J ' + j + ' j'); cap = J; join = j; }   // a pen's line end and join style (0.7 DC.14)
      if ((s.miter || 10) !== miter) { miter = s.miter || 10; out.raw(num(miter) + ' M'); }   // VX.8: the object's own miter limit
      if (out.marks && s.runs) {   // MW.834: the path is painted in parts, one per block reference; the order stays
        let from = 0, whose = null;
        for (const [to, next] of [...s.runs, [s.prims.length, null]]) {
          if (to > from) { out.own(whose); out.path(s.prims.slice(from, to)); out.raw('S'); }
          from = to; whose = next;
        }
      } else {
        out.own(null);
        out.path(s.prims);
        out.raw('S');
      }
    }
    out.own(null);
    if (cap !== 1 || join !== 1) out.raw('1 J 1 j');
    if (miter !== 10) out.raw('10 M');
    if (width !== pen) out.raw(num(pen) + ' w');
    out.alpha(1);
    for (const r of v.refs || []) {   // ORS2.12: a block's form, placed by its matrix (after the loose strokes, before masks and text)
      const f = list.forms[r.form];
      if (f.empty) continue;
      let b = formsOnPage.get(f.id);
      if (!b) { b = await formOf(f, pen, { use, fonts, ocg }); formsOnPage.set(f.id, b); }
      out.oc(null);
      out.own(r.own);
      out.raw('q ' + r.m.map((x) => (Number.isFinite(x) ? x.toFixed(6) : '0')).join(' ') + ' cm /Fm' + f.id + ' Do Q');   // i18n-ignore: PDF operators
      missing += b.missing; nTexts += f.texts.length;
    }
    for (const mk of v.masks || []) {   // over the linework, under the text (WL.8)
      const l = mk.loop;
      if (l.length < 6) continue;
      out.oc(layerOf(mk));   // ORS3.3
      out.own(mk.own);
      out.fillColor(mk.color);
      out.raw(num(l[0]) + ' ' + num(l[1]) + ' m');
      for (let i = 2; i + 1 < l.length; i += 2) out.raw(num(l[i]) + ' ' + num(l[i + 1]) + ' l');
      out.raw('h f');
    }
    for (const p of v.points) { out.oc(layerOf(p)); out.own(p.own); out.strokeColor(p.color); out.raw(num(p.x) + ' ' + num(p.y) + ' m ' + num(p.x) + ' ' + num(p.y) + ' l S'); }
    for (const t of v.texts) { out.oc(layerOf(t)); out.own(t.own); out.alpha(t.alpha); out.paint = t.paint || null; out.ink7 = t.ink7; missing += out.text(t.e, t.color); nTexts++; }
    out.paint = null;
    out.own(null);
    out.oc(null);
    out.raw('Q');
  }
  const content = new TextEncoder().encode(out.lines.join('\n') + '\n');
  const packed = await deflate(content);
  return { w: list.w, h: list.h, content: packed || content, flate: !!packed, missing, texts: nTexts, alphas: out.alphas, blends: out.blends, xobjects: [...xobjects.keys()], pictures: nPics, picturesDropped: dropped, cloud: nCloud, shrunk, kept, fontKeys: out.fontKeys, ocUsed: out.ocUsed, shadings: out.shadings, forms: [...formsOnPage.entries()].map(([id, b]) => ({ id, ...b })), ...(out.marks && out.marks.length ? { marks: out.marks } : {}) };
}

/**
 * ORS2.12: one block as a Form XObject's content: its strokes, points and text, in paper millimetres at the block's scale. The form
 * inherits the page's graphics state, so line end, join, width, colour and transparency are all set here before first use.
 */
async function formOf(f, pen, { use = null, fonts = null, ocg = null } = {}) {
  const out = new Ops(use, fonts, ocg);
  let missing = 0, width = pen, cap = 1, join = 1;
  out.raw('1 J 1 j ' + num(pen) + ' w');
  for (const s of f.strokes) {
    const w = penFor(s.lw, pen);
    out.oc(s.layer);
    if (w !== width) { out.raw(num(w) + ' w'); width = w; }
    out.alpha(s.alpha);
    out.strokeColor(s.color);
    const J = CAP_CODE[s.cap || 'round'], j = JOIN_CODE[s.join || 'round'];
    if (J !== cap || j !== join) { out.raw(J + ' J ' + j + ' j'); cap = J; join = j; }
    out.path(s.prims);
    out.raw('S');
  }
  for (const p of f.points) { out.oc(p.layer); out.strokeColor(p.color); out.raw(num(p.x) + ' ' + num(p.y) + ' m ' + num(p.x) + ' ' + num(p.y) + ' l S'); }
  for (const t of f.texts) { out.oc(t.layer); out.alpha(t.alpha); out.ink7 = t.ink7; missing += out.text(t.e, t.color); }
  out.oc(null);
  const content = new TextEncoder().encode(out.lines.join('\n') + '\n');
  const packed = await deflate(content);
  return { content: packed || content, flate: !!packed, missing, alphas: out.alphas, fontKeys: out.fontKeys, ocUsed: out.ocUsed, bbox: f.bbox };
}

/** A function over 0..1 through color stops: one exponential piece between two, stitched when there are more. */
function stopFunction(stops) {
  const list = stops.map(([t, c]) => [Math.max(0, Math.min(1, t)), c]);
  if (list[0][0] > 0) list.unshift([0, list[0][1]]);
  if (list[list.length - 1][0] < 1) list.push([1, list[list.length - 1][1]]);
  for (let i = 1; i < list.length - 1; i++) list[i][0] = Math.max(list[i][0], list[i - 1][0] + 1e-6);   // bounds must rise
  const piece = (a, b) => '<< /FunctionType 2 /Domain [0 1] /C0 [' + rgb(a) + '] /C1 [' + rgb(b) + '] /N 1 >>';
  if (list.length === 2) return piece(list[0][1], list[1][1]);
  const parts = list.slice(1).map((x, i) => piece(list[i][1], x[1]));
  return '<< /FunctionType 3 /Domain [0 1] /Functions [' + parts.join(' ') + '] /Bounds [' + list.slice(1, -1).map((x) => x[0].toFixed(6)).join(' ') + '] /Encode [' + parts.map(() => '0 1').join(' ') + '] >>';
}
/** MW.1343: a gradient fill (hatch-gradient.js gradientFill, sheet millimeters) as a PDF shading dictionary: axial (type 2) or radial (type 3). */
export function shadingDict(g) {
  const radial = g.kind !== 'linear';
  const coords = radial ? [g.fx ?? g.cx, g.fy ?? g.cy, g.r0 || 0, g.cx, g.cy, g.r1] : [g.x0, g.y0, g.x1, g.y1];
  return '<< /ShadingType ' + (radial ? 3 : 2) + ' /ColorSpace /DeviceRGB /Coords [' + coords.map(num).join(' ') + '] /Function ' + stopFunction(g.stops) + ' /Extend [true true] >>';
}

class Ops {
  /** Inside a clip: paint the shading and leave the clip (the 'q' was written before the path). */
  shade(g) {
    const d = shadingDict(g);
    let k = this.shadings.indexOf(d);
    if (k < 0) k = this.shadings.push(d) - 1;
    this.raw('W* n /Sh' + k + ' sh');
    this.raw('Q');
  }
  constructor(use = null, fonts = null, ocg = null) {
    this.lines = []; this.alphas = []; this.blends = []; this.use = use; this.fonts = fonts; this.ocg = ocg;
    this.fontKeys = new Set(); this.shadings = []; this.ocUsed = new Set(); this.ocCur = null; this.reset();
    this.marks = null; this.shown = null; this.ownCur = null;   // MW.834
  }
  reset() { this.sc = null; this.fc = null; this.ga = 1; }
  /** VX.6: blend mode for what follows in this q … Q (an ExtGState /GB<n> with /BM, written by assemble()). */
  blend(mode) { const n = pdfName(mode); let k = this.blends.indexOf(n); if (k < 0) { k = this.blends.length; this.blends.push(n); } this.raw('/GB' + k + ' gs'); }
  raw(s) { this.lines.push(s); }
  /** ORS3.3: the optional-content group (PDF layer) the next marks belong to; null closes the open one. One group per drawing layer name. */
  oc(layer) {
    if (!this.ocg) return;
    const n = layer === undefined || layer === null ? null : String(layer);
    if (n === this.ocCur) return;
    this.own(null);   // MW.834: a block's mark is always inside the layer's mark, never across it
    if (this.ocCur !== null) this.lines.push('EMC');
    this.ocCur = n;
    if (n !== null) {
      let i = this.ocg.get(n);
      if (i === undefined) { i = this.ocg.size; this.ocg.set(n, i); }
      this.ocUsed.add(i);
      this.lines.push('/OC /OC' + i + ' BDC');
    }
  }
  /** MW.834: the marked content of one block reference (its own id on the page); null closes the open one. */
  own(rec) {
    if (!this.marks) return;
    const next = rec && this.shown.has(rec) ? rec : null;
    if (next === this.ownCur) return;
    if (this.ownCur) this.lines.push('EMC');
    this.ownCur = next;
    if (next) this.lines.push('/Figure <</MCID ' + (this.marks.push(next) - 1) + '>> BDC');
  }
  /** Transparency (track P): an ExtGState /GA<n> per alpha used on the page (assemble() writes them). */
  alpha(a) {
    a = Number.isFinite(a) ? Math.max(0, Math.min(1, Math.round(a * 1000) / 1000)) : 1;
    if (a === this.ga) return;
    this.ga = a;
    let k = this.alphas.indexOf(a);
    if (k < 0) { k = this.alphas.length; this.alphas.push(a); }
    this.raw('/GA' + k + ' gs');
  }
  strokeColor(hex) { if (this.sc !== hex) { this.sc = hex; this.raw(rgb(hex) + ' RG'); } }
  fillColor(hex) { if (this.fc !== hex) { this.fc = hex; this.raw(rgb(hex) + ' rg'); } }
  poly(pts) { this.raw(num(pts[0].x) + ' ' + num(pts[0].y) + ' m'); for (const p of pts.slice(1)) this.raw(num(p.x) + ' ' + num(p.y) + ' l'); this.raw('h'); }
  path(ps) {
    let lx = Infinity, ly = Infinity;
    for (const q of ps) {
      if (q.k === 'L') {
        if (Math.abs(q.x1 - lx) > 1e-9 || Math.abs(q.y1 - ly) > 1e-9) this.raw(num(q.x1) + ' ' + num(q.y1) + ' m');
        this.raw(num(q.x2) + ' ' + num(q.y2) + ' l'); lx = q.x2; ly = q.y2;
      } else {
        const from = q.rev ? q.a1 : q.a0, to = q.rev ? q.a0 : q.a1;
        const sx = q.cx + q.r * Math.cos(from), sy = q.cy + q.r * Math.sin(from);
        if (Math.abs(sx - lx) > 1e-9 || Math.abs(sy - ly) > 1e-9) this.raw(num(sx) + ' ' + num(sy) + ' m');
        for (const c of arcBeziers(q.cx, q.cy, q.r, from, to)) this.raw(c.map(num).join(' ') + ' c');
        lx = q.cx + q.r * Math.cos(to); ly = q.cy + q.r * Math.sin(to);
      }
    }
  }
  /** One text entity (mm): Helvetica, or the embedded font (/F2) when the drawing needs it. Returns how many characters had to print as "?". */
  text(e, color) {
    const saved = this.use;
    this.use = this.pick(e);   // ORS3.3: the font the text's style names, when the PDF carries it
    try { return this.text1(e, color); } finally { this.use = saved; }
  }
  /** ORS3.3: the embedded font for this text (a FontUse) or null for Helvetica; sets this.curKey. A style's own font is used only when it has every letter of the text. */
  pick(e) {
    const f = this.fonts, ent = f && f.styleOf.get(e.style || 'Standard') && f.byName.get(f.styleOf.get(e.style || 'Standard'));
    if (ent && ent.use) {
      const lay = textLayout(e), font = ent.use.font;
      if (lay.lines.every((line) => !line || missingGlyphs(font, hasRtl(line) ? plainVisual(line, undefined, hasGlyph(font)) : line) === 0)) { this.curKey = ent.key; return ent.use; }
    }
    if (ent && ent.use) this.fonts.partial.add(this.fonts.styleOf.get(e.style || 'Standard'));   // the style's font lacks a letter of this text
    this.curKey = 'F2';
    return this.use;
  }
  fkey() { const k = this.use ? this.curKey : 'F1'; this.fontKeys.add(k); return k; }
  enc(str) { if (!this.use) return winAnsi(str); const r = encodeWithBackup(this.use, str, this.curKey); if (r.backup) this.fontKeys.add('FB'); return r; }
  text1(e, color) {
    const lay = textLayout(e), fs = e.h * FONT_EM, wf = e.wf || 1;
    if (lay.runs) return this.richText(e, color, lay);   // inline format codes (mtext.js, 0.7 D7.17)
    const c = Math.cos(e.rot || 0), s = Math.sin(e.rot || 0);
    let missing = 0;
    this.fillColor(color);
    lay.lines.forEach((line, i) => {
      if (!line) return;
      const enc = this.enc(this.use && lay.rtl ? plainVisual(line, lay.rtl[i], hasGlyph(this.use.font)) : line);   // ORS.17: drawn left to right, joined
      missing += enc.missing;
      this.fkey();
      const hx = lay.rtl ? 1 : faceFit(e.font, lay.widths[i], enc.width / 1000 * fs * wf), wx = wf * hx;
      const w = enc.width / 1000 * fs * wx;
      const lx = e.ha === 'center' ? -w / 2 : e.ha === 'right' ? -w : 0, ly = lay.baselines[i];
      const x = e.x + lx * c - ly * s, y = e.y + lx * s + ly * c;
      const k = e.obl ? fs * Math.tan(e.obl) * wf : 0;   // oblique angle (P.7): x leans by tan(angle) per unit of height, widened like the letters (as on screen)
      // '0 Tr': the render mode is graphics state and outlives ET: after a bold run of a formatted text (richText's '2 Tr') a plain text
      // came out filled and outlined in that run's colour. Written only once a bold run has been (this.boldRan), so a sheet with no bold
      // keeps the bytes it always had.
      this.raw('BT /' + this.fkey() + ' 1 Tf ' + (this.boldRan ? '0 Tr ' : '') + [fs * wx * c, fs * wx * s, k * c - fs * s, k * s + fs * c, x, y].map(num).join(' ') + ' Tm '+ (this.use ? (enc.ops || '<' + enc.hex + '> Tj') : '(' + enc.str + ') Tj') + ' ET');   // i18n-ignore: PDF operators
    });
    return missing;
  }
}

Ops.prototype.richText = function richText(e, color, lay) {
  const base = e.h * FONT_EM, wf = e.wf || 1;
  const c = Math.cos(e.rot || 0), s = Math.sin(e.rot || 0);
  const at = (lx, ly) => ({ x: e.x + lx * c - ly * s, y: e.y + lx * s + ly * c });   // a point in the text's own frame (mm)
  let missing = 0;
  lay.lines.forEach((_, i) => {
    const W = lay.widths[i], x0 = lineLeft(lay, i, e), ly = lay.baselines[i];
    const put = (str, size, lx, ly2, st, col, want = 0, sp = 0) => {   // want: the width the screen gives this piece's letters; sp: more after each letter (\T tracking)
      if (!str) return;
      const enc = this.enc(str);
      missing += enc.missing;
      this.fkey();
      const wx = wf * (want ? faceFit(st?.font || e.font, want, enc.width / 1000 * size * wf) : 1);
      const p = at(lx, ly2), k = size * (Math.tan(e.obl || 0) + (st?.i ? 0.2126 : 0)) * wf;
      this.fillColor(col);
      if (st?.b) { this.strokeColor(col); this.raw(num(size * 0.03) + ' w'); this.boldRan = true; }
      this.raw('BT /' + this.fkey() + ' 1 Tf ' + (st?.b ? '2 Tr ' : '0 Tr ') + (sp ? num(sp / (size * wx)) + ' Tc ' : '') + [size * wx * c, size * wx * s, k * c - size * s, k * s + size * c, p.x, p.y].map(num).join(' ') + ' Tm '+ (this.use ? (enc.ops || '<' + enc.hex + '> Tj') : '(' + enc.str + ') Tj') + (sp ? ' 0 Tc' : '') + ' ET');   // i18n-ignore: PDF operators
    };
    const rule = (lx, ly2, w, col, thick) => {
      const a = at(lx, ly2), b = at(lx + w, ly2);
      this.strokeColor(col);
      this.raw(num(thick) + ' w ' + num(a.x) + ' ' + num(a.y) + ' m ' + num(b.x) + ' ' + num(b.y) + ' l S');
    };
    // ORS.17: a line with right-to-left text: each piece as the string to draw left to right, placed by the PDF font's own widths
    const rtlLine = lay.rtl && this.use && lay.runs[i].some((r) => r.level !== undefined);
    const vis = rtlLine ? lay.runs[i].map((r) => (r.stack ? null : runVisual(r, hasGlyph(this.use.font)))) : null;
    const xs = [];
    if (rtlLine) {
      let x = 0;
      for (let k = 0; k < lay.runs[i].length; k++) { const r = lay.runs[i][k]; xs.push(x); x += r.stack ? r.w : this.enc(vis[k]).width / 1000 * base * r.hf * wf; }
      const shift = lineLeft(lay, i, e, x);
      for (let k = 0; k < xs.length; k++) xs[k] += shift;
    }
    for (let k = 0; k < lay.runs[i].length; k++) {
      const r = lay.runs[i][k];
      if (r.shx && e.shxDone) continue;   // drawn as strokes already (shx-text.js)
      const st = r.st || {}, ink7 = this.ink7 || '#000000', own = runColor(st, null, ink7), col = own === null ? color : own === ink7 || !this.paint ? own : this.paint(own), size = base * r.hf * (r.stack ? STACK_SCALE : 1), lx = rtlLine ? xs[k] : x0 + r.x, thick = Math.max(0.05, e.h * 0.06);
      if (r.stack) {
        const bar = ly + 0.36 * e.h * r.hf, cw = (str) => advance(str) / 1000 * size * wf;
        put(r.stack.num, size, lx + (r.w - cw(r.stack.num)) / 2, bar + 0.12 * e.h * r.hf, st, col);
        put(r.stack.den, size, lx + (r.w - cw(r.stack.den)) / 2, bar - 0.12 * e.h * r.hf - 0.718 * size, st, col);
        if (r.stack.sep !== '^') rule(lx, bar, r.w, col, thick);
      } else {
        put(vis ? vis[k] : r.text, size, lx, ly, st, col, rtlLine ? 0 : (r.w - (r.sp || 0) * [...r.text].length) / (st.w || 1), rtlLine ? 0 : r.sp || 0);
        if (st.u) rule(lx, ly - UNDERLINE_DROP * e.h * r.hf, r.w, col, UNDERLINE_HAIR);
        if (st.o) rule(lx, ly + 1.16 * e.h * r.hf, r.w, col, thick);
        if (st.k) rule(lx, ly + 0.36 * e.h * r.hf, r.w, col, thick);
      }
    }
  });
  return missing;
};

/** How much to widen or narrow a piece of text in a NAMED typeface so it prints as wide as the screen drew it (its layout is
 *  measured in that face). 1 for the drawing's default face, and when the PDF carries the face itself: a PDF that has to use
 *  another one (a browser has no font files to embed) would otherwise run past, or fall short of, what it lines up with. */
function faceFit(font, want, got) {
  if (!fontName(font) || !(want > 0) || !(got > 0)) return 1;
  const k = want / got;
  return Math.abs(k - 1) > 0.005 && k > 0.5 && k < 2 ? k : 1;
}

/** Cubic Béziers for an arc from angle a to b (either direction), ≤ 90° each: [x1 y1 x2 y2 x3 y3]. */
export function arcBeziers(cx, cy, r, a, b) {
  const sweep = b - a, n = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9)), d = sweep / n, k = 4 / 3 * Math.tan(d / 4);
  const out = [];
  for (let i = 0; i < n; i++) {
    const t0 = a + d * i, t1 = t0 + d;
    const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
    out.push([cx + r * (c0 - k * s0), cy + r * (s0 + k * c0), cx + r * (c1 + k * s1), cy + r * (s1 - k * c1), cx + r * c1, cy + r * s1]);
  }
  return out;
}

function num(v) {
  if (!Number.isFinite(v)) return '0';
  const s = (Math.abs(v) < 5e-5 ? 0 : v).toFixed(4);
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
}
function rgb(hex) {
  const h = hex.length === 4 ? hex.slice(1).split('').map((x) => x + x).join('') : hex.slice(1, 7);
  return [0, 2, 4].map((i) => num(parseInt(h.slice(i, i + 2), 16) / 255)).join(' ');
}
function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v * (1 - t) + y[i] * t).toString(16).padStart(2, '0')).join('');
}
const fmt = (n, d) => Number(n.toPrecision(d)).toString();

/** A string as an escaped PDF literal in WinAnsiEncoding, its width, and how many characters had no glyph. */
export function winAnsi(s) {
  let str = '', width = 0, missing = 0;
  for (let ch of s) {
    ch = SUBST[ch] || ch;
    let code = ch.codePointAt(0);
    if (CP1252[ch] !== undefined) code = CP1252[ch];
    else if (code > 0xff || (code >= 0x7f && code < 0xa0) || code < 0x20) { code = 0x3f; missing++; width += 556; }
    if (code === 0x28 || code === 0x29 || code === 0x5c) str += '\\' + String.fromCharCode(code);
    else if (code >= 0x20 && code < 0x7f) str += String.fromCharCode(code);
    else str += '\\' + code.toString(8).padStart(3, '0');
    if (code !== 0x3f || ch === '?') width += charAdvance(ch);
  }
  return { str, width, missing };
}

async function deflate(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate');   // zlib format, which is what /FlateDecode reads
    const stream = new Blob([bytes]).stream().pipeThrough(cs);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch { return null; }
}

/** MW.1343: the objects the pages share: one form per identical block picture, one shading per identical gradient. */
function sharedObjects(pages) {
  const forms = [], formAt = new Map(), shadings = [], shadingAt = new Map();
  const pageForms = pages.map((p) => (p.forms || []).map((f) => {
    const key = [f.flate, f.bbox, [...(f.fontKeys || [])], f.alphas, [...(f.ocUsed || [])], f.content.join(',')].join('|');
    let k = formAt.get(key);
    if (k === undefined) formAt.set(key, (k = forms.push(f) - 1));
    return k;
  }));
  const pageShadings = pages.map((p) => (p.shadings || []).map((d) => {
    let k = shadingAt.get(d);
    if (k === undefined) shadingAt.set(d, (k = shadings.push(d) - 1));
    return k;
  }));
  return { forms, pageForms, shadings, pageShadings };
}
const countNodes = (list) => (list || []).reduce((n, x) => n + 1 + countNodes(x.children), 0);

/** The object number after the pages, bookmarks and pictures of a file with n pages (the embedded font's objects start there). */
function objectsBefore(n, images, pages = [], nOcg = 0, outline = null) {
  let k = 6 + 2 * n + (!outline && n > 1 ? n : 0);
  const shared = sharedObjects(pages);
  k += shared.shadings.length + countNodes(outline) + pages.reduce((s, p) => s + (p.links?.length || 0), 0);
  for (const im of images) k += im.smask ? 2 : 1;
  k += shared.forms.length;   // ORS2.12: the shared blocks
  return k + nOcg;   // ORS3.3: the layers
}

/** pages [{ w, h (mm), content, flate, name?, xobjects? }] (+ the images they use, + the embedded font's objects) → a PDF
 *  1.4 file; with more than one page, a bookmark per page. */
function assemble(pages, title, images = [], embedded = [], ocg = null, struct = null, outline = null) {
  const enc = new TextEncoder();
  const parts = [], offsets = [];
  let size = 0;
  const push = (b) => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); size += u.length; };
  const obj = (n, body) => { offsets[n] = size; push(n + ' 0 obj\n'); for (const b of [].concat(body)) push(b); push('\nendobj\n'); };
  const pt = (mm) => num(mm * 72 / 25.4);
  const now = new Date(), pad = (x) => String(x).padStart(2, '0');
  const date = 'D:' + now.getUTCFullYear() + pad(now.getUTCMonth() + 1) + pad(now.getUTCDate()) + pad(now.getUTCHours()) + pad(now.getUTCMinutes()) + pad(now.getUTCSeconds()) + 'Z';
  // titles and bookmarks: PDFDocEncoding = Latin-1 above 0xA0, so plain Latin text as before; anything else as UTF-16BE
  const pdfText = (s) => {
    s = String(s || '');
    if (/^[\x20-\x7e\xa0-\xff]*$/.test(s)) return '(' + winAnsi(s).str + ')';
    let h = 'FEFF';
    for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
    return '<' + h + '>';
  };

  push(pages.some((p) => p.geo) ? '%PDF-1.7\n' : struct ? '%PDF-1.6\n' : ocg && ocg.size ? '%PDF-1.5\n' : '%PDF-1.4\n');   // optional content (layers) is PDF 1.5; user properties 1.6; a geographic measure 1.7
  push(Uint8Array.from([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));   // a binary comment: "this file has 8-bit data"

  // 1 catalog, 2 pages, 3 font, 4 info, 5 outlines (more than one page), then per page: the page and its content
  const n = pages.length, outlines = !outline && n > 1, first = 6, pageNo = (i) => first + 2 * i, itemNo = (i) => first + 2 * n + i;
  // pictures (0.5 WL.13): after everything else, each image followed by its soft mask when it has one
  const imgBase = outlines ? itemNo(n) : pageNo(n), imgNo = [];
  { let k = imgBase; for (const im of images) { imgNo.push(k); k += im.smask ? 2 : 1; } }
  const imgNoOf = (k) => imgNo[k];
  // shared blocks (ORS2.12): a form object per block per page; layers (ORS3.3): an optional-content group per drawing layer name
  let nextNo = images.length ? imgNo[imgNo.length - 1] + (images[images.length - 1].smask ? 2 : 1) : imgBase;
  const shared = sharedObjects(pages);
  const sharedForm = shared.forms.map(() => nextNo++), formNo = shared.pageForms.map((l) => l.map((k) => sharedForm[k]));
  const shadeNo = shared.shadings.map(() => nextNo++);
  const ocgNames = ocg ? [...ocg.keys()] : [], ocgBase = nextNo, ocgNo = (i) => ocgBase + i;
  nextNo += ocgNames.length;
  const tree = struct ? struct.objects(nextNo, (i) => pageNo(i) + ' 0 R') : null;   // MW.834: the structure tree, after the layers
  if (tree) nextNo += struct.count;
  const linkNo = pages.map((p) => (p.links || []).map(() => nextNo++));
  // a bookmark tree: every node gets its object number, then its neighbors are known
  const nodes = [];
  const number = (list, parent) => list.map((x, i, all) => { const node = { ...x, no: nextNo++, parent }; nodes.push(node); node.kids = number(x.children || [], node.no); return node; }).map((node, i, all) => Object.assign(node, { prev: all[i - 1]?.no, next: all[i + 1]?.no }));
  const roots = outline ? number(outline, 5) : [];
  const ocgRefs = ocgNames.map((_, i) => ocgNo(i) + ' 0 R').join(' ');
  const fontRes = (keys) => '/Font << /F1 3 0 R' + embedded.filter((x) => keys && keys.has(x.key)).map((x) => ' /' + x.key + ' ' + x.objects[0].n + ' 0 R').join('') + ' >>';
  const propRes = (used) => (used && used.size ? ' /Properties << ' + [...used].sort((a, b) => a - b).map((i) => '/OC' + i + ' ' + ocgNo(i) + ' 0 R').join(' ') + ' >>' : '');
  const gsRes = (alphas, blends) => ((alphas || []).length || (blends || []).length ? ' /ExtGState << ' + (alphas || []).map((a, k) => '/GA' + k + ' << /Type /ExtGState /CA ' + num(a) + ' /ca ' + num(a) + ' >>').concat((blends || []).map((b, k) => '/GB' + k + ' << /Type /ExtGState /BM /' + b + ' >>')).join(' ') + ' >>' : '');
  obj(1, '<< /Type /Catalog /Pages 2 0 R' + (outlines || roots.length ? ' /Outlines 5 0 R /PageMode /UseOutlines' : '') + (ocgNames.length ? ' /OCProperties << /OCGs [' + ocgRefs + '] /D << /Order [' + ocgRefs + '] /ON [' + ocgRefs + '] >> >>' : '') + (tree ? ' /MarkInfo << /Marked true /UserProperties true >> /StructTreeRoot ' + tree.root + ' 0 R' : '') + ' >>');
  obj(2, '<< /Type /Pages /Kids [' + pages.map((_, i) => pageNo(i) + ' 0 R').join(' ') + '] /Count ' + n + ' >>');
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Title ' + pdfText(title) + ' /Producer (CadCraft) /Creator (CadCraft) /CreationDate (' + date + ') >>');
  obj(5, outlines ? '<< /Type /Outlines /First ' + itemNo(0) + ' 0 R /Last ' + itemNo(n - 1) + ' 0 R /Count ' + n + ' >>'
    : roots.length ? '<< /Type /Outlines /First ' + roots[0].no + ' 0 R /Last ' + roots[roots.length - 1].no + ' 0 R /Count ' + nodes.length + ' >>' : '<< >>');
  // MW.1343: where a bookmark or a link goes: the page, fitted whole or to a box (mm on the sheet)
  const dest = (page, fit) => '[' + pageNo(page) + ' 0 R ' + (fit ? '/FitR ' + fit.map(pt).join(' ') : '/Fit') + ']';
  const uriText = (u) => '(' + [...new TextEncoder().encode(u)].map((b) => (b === 0x28 || b === 0x29 || b === 0x5c ? '\\' + String.fromCharCode(b) : b > 0x20 && b < 0x7f ? String.fromCharCode(b) : '%' + b.toString(16).padStart(2, '0').toUpperCase())).join('') + ')';
  pages.forEach((p, i) => {
    const gs = gsRes(p.alphas, p.blends);
    const xos = [...(p.xobjects || []).map((k) => '/Im' + k + ' ' + imgNoOf(k) + ' 0 R'), ...(p.forms || []).map((f, j) => '/Fm' + f.id + ' ' + formNo[i][j] + ' 0 R')];
    const xo = xos.length ? ' /XObject << ' + xos.join(' ') + ' >>' : '';
    const shs = (shared.pageShadings[i] || []).map((k, j) => '/Sh' + j + ' ' + shadeNo[k] + ' 0 R');
    const sh = shs.length ? ' /Shading << ' + shs.join(' ') + ' >>' : '';
    const annots = linkNo[i].length ? ' /Annots [' + linkNo[i].map((x) => x + ' 0 R').join(' ') + ']' : '';
    obj(pageNo(i), '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pt(p.w) + ' ' + pt(p.h) + '] /Resources << ' + fontRes(p.fontKeys) + gs + xo + sh + propRes(p.ocUsed) + ' >>' + annots + ' /Contents ' + (pageNo(i) + 1) + ' 0 R' + (p.geo ? ' /VP [' + p.geo + ']' : '') + (tree && p.marks ? ' /StructParents ' + i : '') + ' >>');
    obj(pageNo(i) + 1, ['<< /Length ' + p.content.length + (p.flate ? ' /Filter /FlateDecode' : '') + ' >>\nstream\n', p.content, '\nendstream']);
  });
  if (outlines) pages.forEach((p, i) => obj(itemNo(i), '<< /Title ' + pdfText(p.name) + ' /Parent 5 0 R' + (i ? ' /Prev ' + itemNo(i - 1) + ' 0 R' : '') + (i < n - 1 ? ' /Next ' + itemNo(i + 1) + ' 0 R' : '') + ' /Dest [' + pageNo(i) + ' 0 R /Fit] >>'));
  images.forEach((im, i) => {
    const no = imgNo[i];
    obj(no, ['<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /' + (im.colors === 1 ? 'DeviceGray' : im.colors === 4 ? 'DeviceCMYK' : 'DeviceRGB') + (im.invert ? ' /Decode [1 0 1 0 1 0 1 0]' : '') + ' /BitsPerComponent 8 /Filter /' + im.filter
      + (im.smask ? ' /SMask ' + (no + 1) + ' 0 R' : '') + ' /Length ' + im.data.length + ' >>\nstream\n', im.data, '\nendstream']);
    if (im.smask) obj(no + 1, ['<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ' + im.smask.data.length + ' >>\nstream\n', im.smask.data, '\nendstream']);
  });
  // ORS2.12: each shared block's form (its own resources: the fonts, transparency and layers it uses)
  shared.forms.forEach((f, j) => {
    obj(sharedForm[j], ['<< /Type /XObject /Subtype /Form /BBox [' + (f.bbox || [-1e6, -1e6, 1e6, 1e6]).map(num).join(' ') + '] /Resources << ' + fontRes(f.fontKeys) + gsRes(f.alphas) + propRes(f.ocUsed) + ' >> /Length ' + f.content.length + (f.flate ? ' /Filter /FlateDecode' : '') + ' >>\nstream\n', f.content, '\nendstream']);
  });
  shared.shadings.forEach((d, i) => obj(shadeNo[i], d));
  // ORS3.3: the layers: one optional-content group per drawing layer
  ocgNames.forEach((name, i) => obj(ocgNo(i), '<< /Type /OCG /Name ' + pdfText(name) + ' >>'));
  if (tree) for (const o of tree.list) obj(o.n, o.body);
  pages.forEach((p, i) => (p.links || []).forEach((l, j) => {
    const rect = '[' + [l.rect[0], l.rect[1], l.rect[2], l.rect[3]].map(pt).join(' ') + ']';
    obj(linkNo[i][j], '<< /Type /Annot /Subtype /Link /Rect ' + rect + ' /Border [0 0 0] ' + (l.uri !== undefined ? '/A << /S /URI /URI ' + uriText(l.uri) + ' >>' : '/Dest ' + dest(l.page, l.fit)) + ' >>');
  }));
  for (const x of nodes) {
    const kids = x.kids.length ? ' /First ' + x.kids[0].no + ' 0 R /Last ' + x.kids[x.kids.length - 1].no + ' 0 R /Count ' + countNodes(x.children) : '';
    obj(x.no, '<< /Title ' + pdfText(x.title) + ' /Parent ' + x.parent + ' 0 R' + (x.prev ? ' /Prev ' + x.prev + ' 0 R' : '') + (x.next ? ' /Next ' + x.next + ' 0 R' : '') + kids + ' /Dest ' + dest(x.page, x.fit) + ' >>');
  }
  let total = nextNo;
  for (const emb of embedded) {
    if (emb.objects[0].n !== total) throw new Error('plot: the font objects are numbered from ' + emb.objects[0].n + ', not ' + total);   // i18n-ignore (a bug check)
    for (const o of emb.objects) obj(o.n, o.parts);
    total += emb.objects.length;
  }
  const xref = size;
  push('xref\n0 ' + total + '\n0000000000 65535 f \n' + offsets.slice(1, total).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
  push('trailer\n<< /Size ' + total + ' /Root 1 0 R /Info 4 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

// ---------------------------------------------------------------------------
// Canvas preview (the same display list; `font` is the drawing font stack)

export function drawPreview(ctx, list, opts = {}) { runNow(drawPreviewSteps(ctx, list, opts)); }
/** drawPreview as steps (slices.js): the plot dialog draws its preview in slices, so a full sheet does not hold the page. */
export function* drawPreviewSteps(ctx, list, { pxPerMm, pen = 0.25, font = 'Helvetica, Arial, sans-serif', ox = 0, oy = 0, onReady } = {}) {
  const tick = ticker(64);
  list = yield* flatListSteps(list);   // ORS2.12: shared blocks drawn out
  const T = [pxPerMm, 0, 0, -pxPerMm, ox, oy + list.h * pxPerMm];
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox, oy, list.w * pxPerMm, list.h * pxPerMm);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const v of list.views) {
    ctx.save();
    ctx.setTransform(...T);
    if (v.clip) { ctx.beginPath(); v.clip.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.clip(); }
    for (const loops of v.cl || []) { ctx.beginPath(); for (const l of loops) { if (l.length < 6) continue; ctx.moveTo(l[0], l[1]); for (let i = 2; i + 1 < l.length; i += 2) ctx.lineTo(l[i], l[i + 1]); ctx.closePath(); } ctx.clip('nonzero'); }   // VX.6
    if (v.bm) ctx.globalCompositeOperation = canvasOp(v.bm);
    if (v.pictures?.length) { drawPictures(ctx, v.pictures, T, { files: list.pictureFiles, onReady }); ctx.setTransform(...T); }   // under the linework, as in the PDF (`onReady`: one has just decoded, draw again)
    if (v.cloud) {   // FX.297: the point cloud under the linework
      const w = v.cloud.cell * 1.04;
      ctx.globalAlpha = 1;
      for (const g of v.cloud.groups) {
        ctx.fillStyle = g.color; ctx.beginPath();
        for (let i = 0; i + 1 < g.pts.length; i += 2) ctx.rect(g.pts[i], g.pts[i + 1], w, w);
        ctx.fill();
      }
    }
    ctx.lineWidth = Math.max(pen, 0.6 / pxPerMm);
    for (const f of v.fills) {
      ctx.globalAlpha = f.alpha ?? 1;
      ctx.fillStyle = f.color; ctx.beginPath();
      for (const l of f.loops) { ctx.moveTo(l[0], l[1]); for (let i = 2; i + 1 < l.length; i += 2) ctx.lineTo(l[i], l[i + 1]); ctx.closePath(); }
      if (f.gradient) { ctx.save(); ctx.clip('evenodd'); const all = new Path2D(); all.rect(-1e6, -1e6, 2e6, 2e6); paintGradient(ctx, all, f.gradient, f.alpha ?? 1); ctx.restore(); } else ctx.fill('evenodd');
      if (tick()) yield;
    }
    for (const s of v.strokes) {
      ctx.lineWidth = Math.max(penFor(s.lw, pen), 0.6 / pxPerMm);
      ctx.globalAlpha = s.alpha ?? 1;
      ctx.strokeStyle = s.color; ctx.lineCap = s.cap || 'round'; ctx.lineJoin = s.join || 'round'; ctx.miterLimit = s.miter || 10; ctx.beginPath();
      let n = 0;
      for (const q of s.prims) {
        if (q.k === 'L') { ctx.moveTo(q.x1, q.y1); ctx.lineTo(q.x2, q.y2); }
        else { const a = q.rev ? q.a1 : q.a0, b = q.rev ? q.a0 : q.a1; ctx.moveTo(q.cx + q.r * Math.cos(a), q.cy + q.r * Math.sin(a)); ctx.arc(q.cx, q.cy, q.r, a, b, !!q.rev); }
        if (++n % 8192 === 0) { ctx.stroke(); yield; ctx.beginPath(); }   // a big batch stroked in parts, a pause between them
      }
      ctx.stroke();
      yield;
    }
    ctx.globalAlpha = 1;
    for (const mk of v.masks || []) {   // text background masks (WL.8): over the lines, under the text
      const l = mk.loop;
      ctx.fillStyle = mk.color; ctx.beginPath(); ctx.moveTo(l[0], l[1]); for (let i = 2; i + 1 < l.length; i += 2) ctx.lineTo(l[i], l[i + 1]); ctx.closePath(); ctx.fill();
    }
    for (const t of v.texts) {
      const e = t.e, lay = textLayout(e), fs = e.h * fontEm(e.font) * pxPerMm;
      if (fs < 0.6) continue;
      const p = { x: T[0] * e.x + T[4], y: T[3] * e.y + T[5] };
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.translate(p.x, p.y); ctx.rotate(-(e.rot || 0)); if (e.wf && e.wf !== 1) ctx.scale(e.wf, 1);
      if (e.obl) ctx.transform(1, 0, -Math.tan(e.obl), 1, 0, 0);
      ctx.globalAlpha = t.alpha ?? 1;
      ctx.fillStyle = t.color; ctx.font = fs.toFixed(2) + 'px ' + (familyOf(e.font, font) || font);
      ctx.textAlign = e.ha === 'center' ? 'center' : e.ha === 'right' ? 'right' : 'left'; ctx.textBaseline = 'alphabetic';
      if (lay.runs) lay.lines.forEach((_, i) => fillRichLine(ctx, lay, i, e, { scale: pxPerMm, family: font, color: t.color, ink: t.ink7 || '#000000', ...(t.paint ? { paint: (c) => (c === t.color || c === t.ink7 ? c : t.paint(c)) } : {}) }));   // inline format codes (mtext.js)
      else lay.lines.forEach((line, i) => fillPlainLine(ctx, line, 0, -lay.baselines[i] * pxPerMm, lay.rtl, i));   // ORS.17
      ctx.setTransform(...T);
      if (tick()) yield;
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// SVG and PNG (0.7 D7.20): the same display list as the PDF and the preview, pictures included; a picture that cannot be
// put in is counted as left out.

function base64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
/** A picture's file as an SVG carries it (a data URI): PNG, JPEG and GIF as they are; BMP and TIFF as a PNG. → text | null */
function svgImageData(rec) {
  if (rec.mime === 'image/png' || rec.mime === 'image/jpeg' || rec.mime === 'image/gif') return 'data:' + rec.mime + ';base64,' + base64(rec.bytes);
  if (metafileOf(rec)) return metafileDataUri(rec);   // an OLE object's metafile: painted, as a PNG
  const img = decodeRaster(rec);
  return img ? 'data:image/png;base64,' + base64(pngFromPixels(img)) : null;
}

const svgOpacity = (a) => (Number.isFinite(a) && a < 1 ? ` opacity="${num(Math.max(0, a))}"` : '');

/** A stroke group's path data (mm, y up: the page flips it once). Arcs go in pieces of at most 90°, as the PDF's Béziers do. */
function svgPath(prims) {
  let d = '', lx = Infinity, ly = Infinity;
  const to = (x, y) => { lx = x; ly = y; };
  for (const q of prims) {
    if (q.k === 'L') {
      if (Math.abs(q.x1 - lx) > 1e-9 || Math.abs(q.y1 - ly) > 1e-9) d += `M${num(q.x1)} ${num(q.y1)}`;
      d += `L${num(q.x2)} ${num(q.y2)}`; to(q.x2, q.y2);
    } else if (q.k === 'B') {   // FX.1270: a Bezier piece of an ellipse or a spline (curves.js), kept as a real SVG curve
      if (Math.abs(q.x1 - lx) > 1e-9 || Math.abs(q.y1 - ly) > 1e-9) d += `M${num(q.x1)} ${num(q.y1)}`;
      d += `C${num(q.c1x)} ${num(q.c1y)} ${num(q.c2x)} ${num(q.c2y)} ${num(q.x2)} ${num(q.y2)}`; to(q.x2, q.y2);
    } else {
      const from = q.rev ? q.a1 : q.a0, end = q.rev ? q.a0 : q.a1, sweep = end - from;
      const n = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9)), step = sweep / n, flag = sweep >= 0 ? 1 : 0;
      const sx = q.cx + q.r * Math.cos(from), sy = q.cy + q.r * Math.sin(from);
      if (Math.abs(sx - lx) > 1e-9 || Math.abs(sy - ly) > 1e-9) d += `M${num(sx)} ${num(sy)}`;
      for (let i = 1; i <= n; i++) {
        const t = from + step * i, x = q.cx + q.r * Math.cos(t), y = q.cy + q.r * Math.sin(t);
        d += `A${num(q.r)} ${num(q.r)} 0 0 ${flag} ${num(x)} ${num(y)}`; to(x, y);
      }
    }
  }
  return d;
}
const svgLoops = (loops) => loops.filter((l) => l.length >= 6).map((l) => { let d = `M${num(l[0])} ${num(l[1])}`; for (let i = 2; i + 1 < l.length; i += 2) d += `L${num(l[i])} ${num(l[i + 1])}`; return d + 'Z'; }).join('');

/**
 * One sheet as an SVG document (millimetres: width/height in mm, viewBox in the same units). Lines and arcs are paths,
 * fills keep their holes, text is `<text>` in the drawing font (the viewer's own font for letters it lacks).
 * → { text, report: { texts, pictures, shown } } (`pictures`: how many were left out; `shown`: how many are in the file).
 */
export function toSvg(list, { pen = 0.25, title = list.name, font = 'Helvetica, Arial, sans-serif', byLayer = false, layerIds = false } = {}) {   // FX.1270 layerIds: each layer's group also gets an id and a label (SVG editors list them as layers)
  list = flatList(list);   // ORS2.12
  const out = [];
  let lays = null;   // MW.49 byLayer: each view's elements gathered per drawing layer, then written as <g data-layer="…"> (default off: the file is the same as ever)
  let fxAttr = '';   // VX.6: the clip-path / mix-blend-mode attributes of the view being written
  const put = (layer, s) => { if (fxAttr) s = s.replace(/^<(\w+)/, '<$1' + fxAttr); if (!lays) { out.push(s); return; } let a = lays.get(layer); if (!a) lays.set(layer, (a = [])); a.push(s); };
  let texts = 0, pictures = 0, shown = 0;
  const imageIds = new Map();   // picture file → the id of its one <image> in <defs>, or null
  out.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  out.push(`<svg xmlns="http://www.w3.org/2000/svg"${layerIds ? ' xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"' : ''} width="${num(list.w)}mm" height="${num(list.h)}mm" viewBox="0 0 ${num(list.w)} ${num(list.h)}">`);
  const usedIds = new Set(), gradIds = [];
  out.push(`<title>${xml(title || '')}</title>`);
  out.push(`<rect width="${num(list.w)}" height="${num(list.h)}" fill="#ffffff"/>`);
  list.views.forEach((v, vi) => {
    const clip = v.clip && v.clip.length >= 3;
    if (clip) out.push(`<clipPath id="v${vi}"><path d="M${v.clip.map((p) => num(p.x) + ' ' + num(p.y)).join('L')}Z"/></clipPath>`);
    out.push(`<g transform="matrix(1 0 0 -1 0 ${num(list.h)})"${clip ? ` clip-path="url(#v${vi})"` : ''}>`);
    lays = byLayer ? new Map() : null;
    // VX.6: a clipping mask is a <clipPath> (a mask inside a mask: the inner one clips with the outer one's id, so they intersect) put on each element; a blend mode is
    // `mix-blend-mode` on each element too, not on a group (a group with a clip is isolated and would blend with nothing)
    fxAttr = '';
    if (v.cl || v.bm) {
      let prev = '';
      (v.cl || []).forEach((loops, ci) => {
        const id = `m${vi}c${ci}`;
        out.push(`<clipPath id="${id}"${prev ? ` clip-path="url(#${prev})"` : ''}><path d="${loopsPathD(loops, num)}" clip-rule="nonzero"/></clipPath>`);
        prev = id;
      });
      fxAttr = (prev ? ` clip-path="url(#${prev})"` : '') + (v.bm ? ` style="mix-blend-mode:${cssName(v.bm)}"` : '');
    }
    (v.pictures || []).forEach((p, pi) => {   // under the linework, clipped to the frame
      if (byLayer) { pictures++; return; }   // the web page leaves pictures out and counts them
      const rec = list.pictureFiles?.get(p.file), key = p.shot || rec;   // MW.1432: a large picture's plotted window is an image of its own
      if (key && !imageIds.has(key)) {
        const data = p.shot ? 'data:image/png;base64,' + base64(p.shot.svgData()) : svgImageData(rec), id = data ? 'img' + imageIds.size : null;
        imageIds.set(key, id);
        if (id) out.push(`<defs><image id="${id}" width="1" height="1" preserveAspectRatio="none" href="${data}"/></defs>`);
      }
      const id = key && imageIds.get(key);
      if (!id) { pictures++; return; }
      shown++;
      const q = p.shot?.place || p.place, ax = q.ux * q.w, ay = q.uy * q.w, bx = q.vx * q.h, by = q.vy * q.h;
      const cut = p.clip && p.clip.length >= 6;
      if (cut) out.push(`<clipPath id="v${vi}p${pi}"><path d="${svgLoops([p.clip])}"/></clipPath>`);
      // the image is a unit square with its top row at 0: onto the picture's top-left corner, across and down
      const pic = `<g${cut ? ` clip-path="url(#v${vi}p${pi})"` : ''}${svgOpacity(p.alpha)}${DRAWN_BLENDS.includes(p.blend) ? ` style="mix-blend-mode:${p.blend}"` : ''}><use href="#${id}" transform="matrix(${[ax, ay, -bx, -by, q.x + bx, q.y + by].map((x) => +x.toFixed(6)).join(' ')})"/></g>`;
      out.push(fxAttr ? `<g${fxAttr}>${pic}</g>` : pic);   // VX.6: a picture inside a mask / blend mode
    });
    if (v.cloud) {   // FX.297: the point cloud: one path of small squares per colour
      const w = num(v.cloud.cell * 1.04);
      for (const g of v.cloud.groups) { const d = []; for (let i = 0; i + 1 < g.pts.length; i += 2) d.push(`M${num(g.pts[i])} ${num(g.pts[i + 1])}h${w}v${w}h-${w}z`); out.push(`<path d="${d.join('')}" fill="${g.color}"/>`); }
    }
    for (const f of v.fills) {
      const d = svgLoops(f.loops);
      if (!d) continue;
      let paint = f.color;
      if (f.gradient) {   // FX.1270: a gradient hatch stays one gradient fill (sheet millimeters, y up like the paths: the group's flip applies to both)
        const gr = f.gradient, id = 'grad' + gradIds.length, stops = gr.stops.map(([t, c, op]) => `<stop offset="${num(t)}" stop-color="${c}"${op !== undefined && op < 1 ? ` stop-opacity="${num(op)}"` : ''}/>`).join('');   // VX.4: stops keep their opacity and a radial its focus
        gradIds.push(id);
        out.push(gr.kind === 'linear'
          ? `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${num(gr.x0)}" y1="${num(gr.y0)}" x2="${num(gr.x1)}" y2="${num(gr.y1)}">${stops}</linearGradient></defs>`
          : `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${num(gr.cx)}" cy="${num(gr.cy)}" r="${num(gr.r1)}"${gr.fx !== undefined ? ` fx="${num(gr.fx)}" fy="${num(gr.fy)}"` : ''}${gr.r0 > 0 ? ` fr="${num(gr.r0)}"` : ''}>${stops}</radialGradient></defs>`);
        paint = `url(#${id})`;
      }
      put(f.layer, `<path d="${d}" fill="${paint}" fill-rule="evenodd"${svgOpacity(f.alpha).replace('opacity', 'fill-opacity')}/>`);
    }
    for (const s of v.strokes) {
      const d = svgPath(s.prims);
      if (d) put(s.layer, `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${num(penFor(s.lw, pen))}" stroke-linecap="${s.cap || 'round'}" stroke-linejoin="${s.join || 'round'}"${s.miter ? ` stroke-miterlimit="${num(s.miter)}"` : ''}${svgOpacity(s.alpha).replace('opacity', 'stroke-opacity')}/>`);
    }
    for (const mk of v.masks || []) { const d = svgLoops([mk.loop]); if (d) put(mk.layer, `<path d="${d}" fill="${mk.color}"/>`); }
    for (const p of v.points) put(p.layer, `<path d="M${num(p.x)} ${num(p.y)}L${num(p.x)} ${num(p.y)}" fill="none" stroke="${p.color}" stroke-width="${num(pen)}" stroke-linecap="round"/>`);
    for (const t of v.texts) {
      const e = t.e, lay = textLayout(e), fs = e.h * FONT_EM, wf = e.wf || 1;
      const anchor = e.ha === 'center' ? 'middle' : e.ha === 'right' ? 'end' : 'start';
      // y is up in this group: flip back so the letters stand, then rotate (counter-clockwise), widen and lean
      const tf = `translate(${num(e.x)} ${num(e.y)}) rotate(${num((e.rot || 0) * 180 / Math.PI)}) scale(${num(wf)} -1)` + (e.obl ? ` skewX(${num(-e.obl * 180 / Math.PI)})` : '');
      lay.lines.forEach((line, i) => {
        if (!line) return;
        texts++;
        const rl = !!(lay.rtl && lay.rtl[i]);   // ORS.17: a right-to-left line; start and end swap sides with the direction
        put(t.layer, `<text transform="${tf}" x="0" y="${num(-lay.baselines[i])}" font-family="${xml(font)}" font-size="${num(fs)}" text-anchor="${rl ? (anchor === 'start' ? 'end' : anchor === 'end' ? 'start' : anchor) : anchor}"${rl ? ' direction="rtl"' : ''} fill="${t.color}"${svgOpacity(t.alpha)} xml:space="preserve">${xml(line)}</text>`);
      });
    }
    if (lays) {
      for (const [name, items] of lays) {
        let ids = '';
        if (layerIds) {   // an id an SVG editor can use as the layer's name (letters, digits and _; others as _xNN_), a label with the real name, once per id
          let id = String(name).replace(/[^A-Za-z0-9_.-]/g, (ch) => '_x' + ch.codePointAt(0).toString(16).toUpperCase() + '_'); if (!/^[A-Za-z_]/.test(id)) id = '_' + id;
          let uid = id, n = 2; while (usedIds.has(uid)) uid = id + '_' + n++;
          usedIds.add(uid);
          ids = ` id="${xml(uid)}" inkscape:groupmode="layer" inkscape:label="${xml(name)}"`;
        }
        out.push(`<g${ids} data-layer="${xml(name)}">`, ...items, '</g>');
      }
      lays = null;
    }
    fxAttr = '';
    out.push('</g>');
  });
  out.push('</svg>');
  return { text: out.join('\n') + '\n', report: { texts, pictures, shown } };
}

// Paper names the way printers list them → [short, long] mm (either way round matches a sheet).
const NAMED_PAPERS = {
  letter: [215.9, 279.4], legal: [215.9, 355.6], tabloid: [279.4, 431.8], ledger: [279.4, 431.8], '11x17': [279.4, 431.8],
  ansic: [431.8, 558.8], ansid: [558.8, 863.6], ansie: [863.6, 1117.6], archc: [457.2, 609.6], archd: [609.6, 914.4], arche: [914.4, 1219.2],
};
/** Size in mm of a printer's paper name ("A3", "Letter", "ARCH D", "24 x 36 in", "420 x 297 mm"), or null when it names none we know. */
export function paperNameMm(name) {
  const n = String(name).trim(), key = n.toLowerCase().replace(/[^a-z0-9]/g, '');
  const iso = /^a(\d)(?![0-9])/i.exec(n);
  if (iso && +iso[1] <= 6) { const k = +iso[1]; let w = 841, h = 1189; for (let i = 0; i < k; i++) { [w, h] = [Math.floor(h / 2), w]; } return [Math.min(w, h), Math.max(w, h)]; }
  for (const [k, v] of Object.entries(NAMED_PAPERS)) if (key === k || key.startsWith(k)) return v;
  const m = /(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(mm|cm|in|inch|")?/i.exec(n);
  if (m) {
    const u = (m[3] || '').toLowerCase(), k = u === 'mm' ? 1 : u === 'cm' ? 10 : (u === 'in' || u === 'inch' || u === '"') ? 25.4 : null;
    if (k) { const a = +m[1] * k, b = +m[2] * k; return [Math.min(a, b), Math.max(a, b)]; }
  }
  return null;
}
/** The printer paper that is the sheet's size (within 2 mm, either way round), or '' → the printer's own paper. */
export function matchPaper(names, w, h) {
  const a = Math.min(w, h), b = Math.max(w, h);
  return names.find((nm) => { const d = paperNameMm(nm); return d && Math.abs(d[0] - a) <= 2 && Math.abs(d[1] - b) <= 2; }) || '';
}

/** Pixels for a sheet at `dpi`, held under a side and a total the browser's canvas can make (`capped`: the dpi was lowered). */
export function pngSize(w, h, dpi, { maxSide = 16000, maxPixels = 100e6 } = {}) {
  let d = Math.max(36, Math.min(1200, +dpi || 300));
  const px = (k) => [Math.max(1, Math.round(w / 25.4 * k)), Math.max(1, Math.round(h / 25.4 * k))];
  let [pw, ph] = px(d), capped = false;
  while ((Math.max(pw, ph) > maxSide || pw * ph > maxPixels) && d > 36) { d = Math.floor(d * 0.9); [pw, ph] = px(d); capped = true; }
  return { w: pw, h: ph, dpi: d, capped };
}

/** The sheet drawn on a canvas at the size pngSize() allows: what every picture file of a plot is made from. */
async function sheetCanvas(list, size, pen, font) {
  const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(size.w, size.h) : Object.assign(document.createElement('canvas'), { width: size.w, height: size.h });
  const ctx = cv.getContext('2d');
  await readyBitmaps([...(list.pictureFiles?.values() || [])].filter((r) => !r.tiled));   // decoded first: the sheet is drawn once
  list = await readyPlotPictures(list, size.dpi);   // MW.1432: large pictures: the plotted window at this resolution
  drawPreview(ctx, list, { pxPerMm: size.dpi / 25.4, pen, font });
  return { cv, ctx };
}
const canvasBlob = (cv, type, quality) => (cv.convertToBlob ? cv.convertToBlob({ type, quality }) : new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error(type))), type, quality)));

/** The sheet as a PNG (browser: canvas): { blob, w, h, dpi, capped, pictures (left out) }. White paper, no transparency. */
export async function toPngBlob(list, { dpi = 300, pen = 0.25, font = 'Helvetica, Arial, sans-serif' } = {}) {
  const size = pngSize(list.w, list.h, dpi);
  const { cv } = await sheetCanvas(list, size, pen, font);
  const blob = await canvasBlob(cv, 'image/png');
  return { blob, w: size.w, h: size.h, dpi: size.dpi, capped: size.capped, pictures: 0 };
}

/** MW.192: the sheet as a 'png' | 'jpg' | 'bmp' | 'tiff' picture, the same result as toPngBlob. A BMP or TIFF too large to
 *  build throws an error with code 'too_big' (and `bytes`) before anything is drawn. */
export async function toPictureBlob(list, { kind = 'png', dpi = 300, quality = 90, pen = 0.25, font = 'Helvetica, Arial, sans-serif' } = {}) {
  if (kind === 'png' || !PICTURE_KINDS[kind]) return toPngBlob(list, { dpi, pen, font });
  const size = pngSize(list.w, list.h, dpi), bytes = pictureFileSize(kind, size.w, size.h);
  if (bytes > MAX_PICTURE_BYTES) throw Object.assign(new Error('too_big'), { code: 'too_big', bytes });
  const { cv, ctx } = await sheetCanvas(list, size, pen, font);
  let blob;
  if (kind === 'jpg') {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'destination-over';   // white behind: JPEG has no see-through
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size.w, size.h); ctx.restore();
    const jpg = await canvasBlob(cv, 'image/jpeg', jpegQuality(quality) / 100);
    blob = new Blob([jfifDensity(new Uint8Array(await jpg.arrayBuffer()), size.dpi)], { type: 'image/jpeg' });
  } else {
    const write = kind === 'bmp' ? bmpParts : tiffParts;
    blob = new Blob(write(size.w, size.h, size.dpi, (y, n) => ctx.getImageData(0, y, size.w, n).data), { type: PICTURE_KINDS[kind].mime });
  }
  return { blob, w: size.w, h: size.h, dpi: size.dpi, capped: size.capped, pictures: 0 };
}

/** The model area a plot covers when asked for its extents. */
export function extentsOf(doc) {
  const b = emptyBounds();
  const list = displayList(doc, { w: 0, h: 0, views: [{ clip: null, m: null, entities: doc.model.values() }] });
  for (const s of list.views[0].strokes) for (const q of s.prims) primBounds(q, b);
  for (const f of list.views[0].fills) for (const l of f.loops) for (let i = 0; i + 1 < l.length; i += 2) growPt(b, l[i], l[i + 1]);
  for (const t of list.views[0].texts) for (const p of textCorners(t.e)) growPt(b, p.x, p.y);
  for (const p of list.views[0].points) growPt(b, p.x, p.y);
  const pc = cloudSource?.();   // FX.297: "Everything" includes the point cloud attached to this drawing
  const cb = pc && pc.has?.() && pc.visible && pc.doc === doc ? pc.bbox() : null;
  if (cb) { growPt(b, cb.minX, cb.minY); growPt(b, cb.maxX, cb.maxY); }
  return validBounds(b) ? b : null;
}
