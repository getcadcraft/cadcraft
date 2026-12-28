/* SPDX-License-Identifier: Apache-2.0 */
/**
 * walk.js — what a set of entities draws as, for any output (the screen in view.js, paper in
 * plot.js). No DOM. Blocks and dimensions are expanded, colours resolved (by layer, by block),
 * hidden layers skipped, and everything put through an optional transform `m`:
 *
 *   walk(doc, entities, out, { m, plot })
 *     out.stroke(color, prims, lw, o) lines and arcs (geom.js primitives), already transformed and cut into the dashes of
 *                                     their linetype (0.4 C8, linetypes.js); lw = the lineweight in mm (-3 = default)
 *     out.fill(color, loops, solid, o) hatches: loops of [x, y, x, y, …] (a pattern hatch.js knows comes as strokes)
 *     out.text(color, e, o)           a text entity, already transformed (its `obl`, the oblique angle, passes through)
 *
 * `o` (0.4 part 2, track P; absent = opaque) = { alpha, wipe }: alpha 0–1 = 1 − transparency/100 (the object's `tr`;
 * ByLayer = its layer's `tr`, ByBlock = the reference's); `wipe: true` on a solid fill = paint it in the background
 * colour (a dimension's text background, DIMTFILL 1; white on a plot). A polyline with widths (`w`, `pts[i].sw/ew`)
 * comes as filled bands, with no centre line for those segments — one band per dash when its linetype has a pattern, as
 * AutoCAD draws a wide dashed polyline; a hatch's background colour (`bg`) as a solid fill under it. The shapes of a
 * complex linetype (linetypes.js) come as strokes, its texts as text.
 *     out.point(color, x, y)
 *     out.viewport(e)                 a layout viewport (its border also comes as a stroke)
 *     out.wipeout(loop)               a wipeout (0.14 MW.337, wipeout.js): its polygon [x, y, …], painted in the background colour (the paper's
 *                                     white on a plot) over everything drawn before it; without out.wipeout it comes as a solid fill with wipe
 *     out.mask(color, loop, { wipe })   a text's background mask (0.5 WL.8), just before its text: a solid ring to paint
 *                                     over the linework below it (wipe = the background colour); without out.mask it comes
 *                                     as a solid fill
 *     out.infinite(color, e, lw, o)   an xline / ray (0.5 DR.7) after the transform ({ type, x, y, dx, dy }), for the output
 *                                     to clip; without out.infinite it comes as a stroke of its ±FAR stand-in (geom.js)
 *     out.picture(p)                  a picture (0.5 WL.14, pictures.js): { file, place: {x, y, ux, uy, vx, vy, w, h},
 *                                     clip: [x, y, …] (its frame), alpha } after the transform; its frame also comes as a
 *                                     stroke, and the file's name as text only while the file is not loaded
 *     out.pdf(p)                      a PDF underlay (0.7 D7.24, pdfunder.js): { file, page, m: [a b c d e f] (the page's points →
 *                                     drawing), w, h, clip: [x, y, …] (its frame), alpha, mono, contrast, layers: { id: bool } }
 *
 *     out.segs(color, segs, m, lw, o) (optional, sg-2323) the plan wireframe of a solid or mesh the drawing keeps (acis-plan.js): a flat
 *                                     Float64Array [x1, y1, x2, y2, …] in the object's own coordinates, `m` the placement (null = none);
 *                                     without out.segs it comes as strokes of lines
 *   walk(…, { solids }) = kept items (doc.solids: the model space's) drawn after the entities; a block's own `solids` are drawn with
 *                                     every reference of it, by the same colour, layer and ByBlock rules as its objects
 *
 * `penLt(color)` (0.7 DC.14, plot.js): the linetype a plot style table's pen gives that colour, or null; `ltTable`: the table's scale
 * for the dashes of non-ISO linetypes.
 * `screen: true` (view.js): a wide polyline's bands also come with their edges as hairline strokes (lineweight 0), as AutoCAD shows
 * them on screen, so one thinner than a pixel is still a full line; a plot draws the bands alone.
 * `plot: true` also skips layers set not to plot. `frozen` (0.5 VP.1) = a Set of upper-case layer names frozen in the
 * viewport being drawn (a viewport's `frz`; `frozenSet(vp)`): skipped like a frozen layer. `frozen.lts` (vpLtScale): the
 * model's dashes cut that much longer, so a viewport shows them at their size on paper (PSLTSCALE). Colours are 'ink' or '#rrggbb'.
 * A block reference's attributes (geom.attrTexts) come out as text after its block; invisible
 * attributes are never drawn.
 */

import { adjustOf, colourNeutral } from './picture-adjust.js';
import { shadowOf } from './ocs.js';   // MW.280: an object on a tilted plane is drawn as its plan shadow
import { ellipseBeziers, splineBeziers } from './curves.js';   // FX.1270
import { prims, txPrim, txEntity, insertMatrix, ellipsePoints, mMul, mApply, dimParts, attrTexts, textLayout, TAU, entityBounds, emptyBounds, growPt, validBounds } from './geom.js';
import { resolveColor } from './doc.js';
import { bpParts } from './blockparams.js';   // 0.10 SU.1804

let shxHook = null;
/** (doc, te, color) → null, or what of a text is drawn in SHX fonts: { parts: [{ color (null: the text's), prims }], rest: the text for
 *  the canvas to draw what is left of it (its runs in a typeface) or null } (shx-text.js). */
export function setShxHook(fn) { shxHook = fn; }
import { hatchLines } from './hatch.js';
import { gradOf, gradientFill } from './hatch-gradient.js';   // ORS.7: gradient fills
import { leaderGeometry } from './leader.js';
import { fcfGeometry } from './fcf.js';   // MW.1342
import { resolveLt, resolveLw, patternOf, dashPrims, dashSpans, piece, pointOn, shapesOf, shapeMarks } from './linetypes.js';
import { findPicture, picturesOf, paintsMetafiles } from './pictures.js';
import { olePicture, fromB64 } from './ole.js';
import { findPdf } from './pdfmodel.js';
import { isIsoLinetype } from './plotstyle.js';
import { clipOut, clipPoly } from './xclip.js';
import { floorView } from './floors.js';   // 0.9 PLAN2D.3: stacked floors
import { classView } from './classes.js';   // 0.8 SU.912 (sx-classes): ByClass styles, hidden classes, viewport class overrides
import { annoView, annoVpKey } from './anno-scale-cad.js';   // ORS.26: annotative objects at several scales (a viewport shows the size for its scale)
import { outlineOf } from './fillmode.js';   // ORS2.6
import { frameMode, frameShows, flatten, loopOf } from './wipeout.js';   // MW.337
import { constructionLook } from './bconstruct.js';   // ORS2.9
import { wireOf } from './acis-plan.js';   // sg-2323: the plan wireframe of kept solids, surfaces and meshes
import { runNow, ticker } from './slices.js';   // 0.11 PERF.9: walkSteps, the walk in slices
import { blendOf, cleanMode, BLEND_APP, BY_BLOCK } from './vectorfx/blend.js';   // VX.6: blend modes
import { planMasks, CLIP_APP } from './vectorfx/clipmask.js';   // VX.6: clipping masks
import { strokeOf as strokeData, STROKE_APP } from './vectorfx/stroke.js';   // VX.8: an object's own caps, joins and dashes
import { clipLoopsOf } from './clip-geom.js';

/** How strongly what is outside REFEDIT's working set is drawn (0.6 DF.5). */
export const REF_FADE = 0.3;
const COMPOSITE = new Set(['insert', 'dim', 'mleader', 'tolerance']);   // objects that draw other objects (walkSteps' parts())

/**
 * In a formatted text, `\C256;` is the layer's colour whatever the text's own is (AutoCAD: an orange label in a ByBlock text drew white
 * here, the text's colour). The code is swapped for the layer's colour before the text goes out, so every output draws it. One copy per
 * text and layer colour: entities are replaced, never mutated, so the copy's layout stays cached (geom.js textLayout).
 */
const BYLAYER_CODE = /\\C256;/g;
const byLayerCopies = new WeakMap();
export function byLayerRuns(doc, e, parentLayer = null) {
  if (!e.mt || !e.mt.includes('\\C256;')) return e;
  const c = doc.layers.get(e.layer === '0' && parentLayer ? parentLayer : e.layer)?.color ?? 7;
  const hex = typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? parseInt(c.slice(1), 16) : null;
  const code = hex !== null ? '\\c' + (((hex & 255) << 16) | (hex & 0xff00) | (hex >> 16)) + ';' : '\\C' + (Number.isInteger(c) && c > 0 && c < 256 ? c : 7) + ';';
  const hit = byLayerCopies.get(e);
  if (hit && hit.code === code) return hit.te;
  const te = { ...e, mt: e.mt.replace(BYLAYER_CODE, code) };
  byLayerCopies.set(e, { code, te });
  return te;
}

/** 0.11 PERF.9 (perf-finish-11): walk() runs walkSteps() at once. walkSteps is the same walk as a generator: it yields now and then (also
 *  inside a block reference with many objects), so view.js can build a big drawing's picture in slices (slices.js); the output is the same. */
export function walk(doc, entities, out, opts = {}) { runNow(walkSteps(doc, entities, out, opts)); }
export function* walkSteps(doc, entities, out, { m = null, plot = false, frozen = null, penLt = null, ltTable = 1, lockFade = 0, solids = null, mark = null, screen = false, refAlpha = REF_FADE, refHide = false, rest = null, cull = 0, noAcis = false, curves = false } = {}) {   // FX.1270: curves = an ellipse and a spline with a continuous linetype go out as Bezier pieces ({ k: 'B' }, curves.js) instead of short lines: only an SVG export asks   // MW.90: refAlpha / refHide = how REFEDIT draws what is outside its working set, rest = { hide, alpha, keep } the rest of a sheet while a viewport is entered (view.js only; plots never pass them)   // ORS.28: lockFade 0–0.9 = how much objects on locked layers fade (view.js passes it; plots never do)
  // per-viewport layer overrides (VP.3, frozenSet(vp).ovr): the layers as that viewport shows them
  const ovr = frozen && frozen.ovr;
  if (ovr && ovr.size) {
    const layers = new Map();
    for (const [k, l] of doc.layers) {
      const o = ovr.get(String(k).toUpperCase());
      layers.set(k, o ? { ...l, ...(o.color !== undefined ? { color: o.color } : {}), ...(o.lt ? { linetype: o.lt } : {}), ...(Number.isFinite(o.lw) ? { lineweight: o.lw } : {}), ...(Number.isFinite(o.tr) ? { tr: o.tr } : {}) } : l);
    }
    doc = Object.assign(Object.create(Object.getPrototypeOf(doc)), doc, { layers });
  }
  let sharer = null;   // the output that may take a block by reference (out.share): the walk's own, or a form's collector while its body is walked
  // `seen` (blockforms.js): while the body of a shared block is walked, every layer asked about → shown or not: what its form depends on
  let seen = null;
  const peek = frozen && frozen.peek;   // MW.24 LAYWALK: a Set of upper-case names that are the only ones drawn, whatever the layer table says (view only)
  const shown = (name) => {
    let r = false;
    if (peek) r = peek.has(String(name).toUpperCase());
    else if (!(frozen && frozen.size && frozen.has(String(name).toUpperCase()))) { const l = doc.layers.get(name); r = !l || (l.on && !l.frozen && (!plot || l.plot !== false)); }
    if (seen) seen.set(name, r);
    return r;
  };
  const asked = (map) => { if (seen) for (const [k, v] of map) seen.set(k, v); };   // a form taken as it is: the layers it was built on count for the form around it
  const P = (mm, x, y) => (mm ? mApply(mm, { x, y }) : { x, y });
  const ltscale = doc.meta?.ltscale > 0 ? doc.meta.ltscale : 1;
  const fillOff = doc.meta?.fillmode === 0;   // ORS2.6 (fillmode.js): solid and gradient fills as outlines, wide polylines as edges
  const vpLts = frozen && frozen.lts > 0 ? frozen.lts : 1;   // PSLTSCALE (vpLtScale): dashes at their size on paper in this viewport
  const patterns = new Map(), shapeSets = new Map();
  const pattern = (name) => { if (!patterns.has(name)) patterns.set(name, patternOf(doc, name)); return patterns.get(name); };
  // a complex linetype's shapes and texts: { list, at (the pattern elements that carry one) } | null
  const shapes = (name) => {
    if (!shapeSets.has(name)) { const list = shapesOf(doc, name); shapeSets.set(name, list ? { list, at: new Set(list.map((q) => q.el)) } : null); }
    return shapeSets.get(name);
  };
  // an object's linetype → { pat, sc, sh, dash (what dashPrims and polyBands take), marks }: a plot style table's pen may name another
  // linetype for this colour (penLt, 0.7 DC.14) and scale the dashes of non-ISO ones (ltTable)
  const ltOf = (e, color, ctx) => {
    // VX.8 (api.strokes): an object's own dash, in drawing units, from the line's start (+ its offset); it replaces the linetype and is not scaled by LTSCALE
    if (e.xd && e.xd[STROKE_APP]) { const sd = strokeData(e); if (sd && sd.pat) return { pat: sd.pat, sc: 1, sh: null, marks: null, dash: { each: false, phase: sd.offset || 0 } }; }
    const ltName = (penLt && penLt(color)) || resolveLt(doc, e, ctx.lt, ctx.layer);
    const pat = pattern(ltName);
    if (!pat) return null;
    const sc = ltscale * vpLts * (e.lts > 0 ? e.lts : 1) * (ltTable !== 1 && !isIsoLinetype(ltName) ? ltTable : 1);
    const sh = shapes(ltName), marks = sh ? [] : null;
    // a polyline without linetype generation (lgen false, PLINEGEN off in the file) starts its pattern again at each vertex
    return { pat, sc, sh, marks, dash: { each: e.type === 'poly' && e.lgen === false, ...(sh ? { at: sh.at, marks } : {}) } };
  };
  const place = (ps, mm) => (mm ? ps.flatMap((q) => txPrim(q, mm)) : ps);
  // the shapes and texts of a complex linetype at the marks its dashes left (in the object's own coordinates)
  const shapesOut = (e, lt, color, lw, mm, o) => {
    if (!lt.marks || !lt.marks.length) return;
    const got = shapeMarks(lt.sh.list, lt.marks, lt.sc);
    if (got.prims.length) out.stroke(color, place(got.prims, mm), lw, o);
    for (const q of got.texts) {
      const st = q.style ? doc.textStyles?.get?.(q.style) : null;
      let te = { type: 'text', layer: e.layer, x: q.x, y: q.y, h: (st && st.h > 0 ? st.h : 1) * q.k, rot: q.rot, s: q.s, ha: 'left', va: 'baseline', wf: st && st.wf > 0 ? st.wf : 1, ...(q.style ? { style: q.style } : {}) };
      if (q.up && Math.cos(te.rot) < -1e-9) {   // kept upright: turned half round about its own middle
        const b = textLayout(te).box, cx = b.x + b.w / 2, cy = b.y + b.h / 2, c = Math.cos(te.rot), s = Math.sin(te.rot);
        te = { ...te, x: te.x + 2 * (cx * c - cy * s), y: te.y + 2 * (cx * s + cy * c), rot: te.rot + Math.PI };
      }
      if (mm) te = txEntity(te, mm);
      const sp = shxHook ? shxHook(doc, te) : null;
      if (sp && sp.length) { out.glyphs?.(); out.stroke(color, sp, lw, o); } else out.text(color, te, o);
    }
  };
  // lines in the object's own coordinates, dashed by its linetype there (so a scaled block scales its dashes), then placed
  const strokeOf = (e, ps, color, lw, mm, ctx, o) => {
    const lt = ltOf(e, color, ctx);
    if (!lt) { out.stroke(color, place(ps, mm), lw, o); return; }
    out.stroke(color, place(dashPrims(ps, lt.pat, lt.sc, lt.dash), mm), lw, o);
    shapesOut(e, lt, color, lw, mm, o);
  };
  const txLoops = (loops, mm) => (mm ? loops.map((l) => { const o = []; for (let i = 0; i + 1 < l.length; i += 2) { const p = mApply(mm, { x: l[i], y: l[i + 1] }); o.push(p.x, p.y); } return o; }) : loops);
  // transparency (P.5): the object's, else its layer's (ByLayer), else the reference's (ByBlock) → an alpha, or undefined
  const trOf = (e, blkTr, parentLayer) => {
    const v = e.tr;
    if (v === 'ByBlock') return blkTr;
    if (Number.isFinite(v)) return v;
    const l = doc.layers.get(e.layer === '0' && parentLayer ? parentLayer : e.layer);
    return Number.isFinite(l?.tr) ? l.tr : undefined;
  };
  const optsOf = (tr) => (Number.isFinite(tr) && tr > 0 ? { alpha: Math.max(0, Math.min(1, 1 - tr / 100)) } : undefined);
  // VX.8: the object's own line ends and corners ride on `o` (cap, join, miter); an output that does not know them draws as before
  const strokeOpts = (e, o) => { if (!e.xd || !e.xd[STROKE_APP]) return o; const sd = strokeData(e); return sd && (sd.cap || sd.join) ? { ...(o || {}), ...(sd.cap ? { cap: sd.cap } : {}), ...(sd.join ? { join: sd.join } : {}), ...(sd.miter ? { miter: sd.miter } : {}) } : o; };

  const cv = classView(doc, frozen && frozen.vpc);   // 0.8 SU.912: null when the drawing has no classes or overrides
  // emit(e, …): what one object draws. A reference, dimension or multileader is a generator (its parts may be many: it yields between
  // them, 0.11 PERF.9); every other object is drawn by a plain call. `e` has been through the class view already (pass()).
  const tick = ticker(32);
  const pass = (e) => { if (e && e.ext) e = shadowOf(e); if (e && e.constr) e = constructionLook(e); return cv ? cv(e) : e; };   // 0.8 SU.912: object → class → layer (classes.js); null = not drawn. ORS2.9: construction geometry in the block editor: grey and dashed
  // VX.6 blend modes: an object's mode (CADCRAFT_BLEND), else its layer's (layer.bm), else the reference's (ByBlock). An output that can blend
  // (out.begin) gets begin({ bm }) … end() around the object, so it is composited in draw order; no mode anywhere = this costs one property test
  const layerBm = (() => { for (const l of doc.layers.values()) if (l.bm) return true; return false; })();
  let curBm = null;   // the mode the output is drawing in now
  const bmOf = (e, blk, parentLayer) => {
    const own = e.xd && e.xd[BLEND_APP] ? blendOf(e) : null;
    if (own === BY_BLOCK) return blk.bm || null;
    if (own) return own;
    if (layerBm) { const l = doc.layers.get(e.layer === '0' && parentLayer ? parentLayer : e.layer); return cleanMode(l && l.bm); }
    return null;
  };
  const emit = function* (e, byBlock, parentLayer, mm, depth, blk = {}) {
    if (depth > 16 || !e) return;
    const bm = e.xd || layerBm ? bmOf(e, blk, parentLayer) : null;
    if (bm && bm !== curBm && out.begin) {
      const sink = out, was = curBm;
      curBm = bm; sink.begin({ bm });
      try { if (COMPOSITE.has(e.type)) yield* parts(e, byBlock, parentLayer, mm, depth, blk); else one(e, byBlock, parentLayer, mm, blk); }
      finally { sink.end(); curBm = was; }
      return;
    }
    if (COMPOSITE.has(e.type)) yield* parts(e, byBlock, parentLayer, mm, depth, blk); else one(e, byBlock, parentLayer, mm, blk);
  };
  // does a block's content use a blend mode or a clipping mask (then a reference of it is walked where it is placed, not shared as a form)?
  const fxBlocks = new Map();
  const usesFx = (ents, d = 0) => {
    if (layerBm) return true;
    let v = fxBlocks.get(ents);
    if (v !== undefined) return v;
    v = false; fxBlocks.set(ents, false);
    for (const c of ents) {
      if (c.xd && (c.xd[BLEND_APP] || c.xd[CLIP_APP] || c.xd[STROKE_APP])) { v = true; break; }
      if (c.type === 'insert' && d < 16) { const b = doc.blocks.get(c.block); if (b && b.entities && usesFx(b.entities, d + 1)) { v = true; break; } }
    }
    fxBlocks.set(ents, v);
    return v;
  };
  const hasClips = (list) => { for (const c of list) if (c.xd && c.xd[CLIP_APP]) return true; return false; };
  // sg-2323: kept solids, surfaces and meshes (acis-plan.js) as plan lines, with the layer / colour / ByBlock rules of any object
  const solidOut = function* (items, mm, byBlock, parentLayer, blk) {
    for (const it of items) {
      if (!shown(it.layer === '0' && parentLayer ? parentLayer : it.layer)) continue;
      if (noAcis && it.acis && !it.planOnly) continue;   // the 3D tab draws a block's solids shaded, not as plan lines (ws3d.js)
      const w = wireOf(it);
      if (!w || !w.n) continue;
      out.layer?.(it.layer === '0' && parentLayer ? parentLayer : it.layer);
      const color = resolveColor(doc, it, byBlock, parentLayer), lw = resolveLw(doc, it, blk.lw, parentLayer), o = optsOf(trOf(it, blk.tr, parentLayer));
      if (out.segs) out.segs(color, w.segs, mm, lw, o);
      else {
        const s = w.segs, ps = [];
        for (let i = 0; i + 3 < s.length; i += 4) {
          const a = P(mm, s[i], s[i + 1]), b = P(mm, s[i + 2], s[i + 3]);
          ps.push({ k: 'L', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
        }
        out.stroke(color, ps, lw, o);
      }
      if (tick()) yield;
    }
  };
  const parts = function* (e, byBlock, parentLayer, mm, depth, blk) {
    const color = resolveColor(doc, e, byBlock, parentLayer);
    const lw = resolveLw(doc, e, blk.lw, parentLayer);
    const tr = trOf(e, blk.tr, parentLayer);
    {
      {
        let parts, m2 = mm, ents0 = null, att0 = null, bsol = null;   // ORS2.12: the block body and its attributes, for out.share
        if (e.type === 'insert') {
          const blk = doc.blocks.get(e.block);
          if (!blk) return;
          // the block, then its attributes (visible ones with a value; same layer and colour rules)
          bsol = blk.solids?.length ? blk.solids : null;   // sg-2323
          const ents = blk.bp ? bpParts(blk, e.bp) : blk.entities;   // 0.10 SU.1804: several visibility parameters
          parts = blk.attdefs?.length || e.attrs ? [...ents, ...attrTexts(e, blk)] : ents;
          ents0 = ents; att0 = parts === ents ? [] : parts.slice(ents.length);
          const im = insertMatrix(e, blk);
          m2 = mm ? mMul(mm, im) : im;
          // a big drawing's simplified preview (plot-ui.js): a block smaller than `cull` (output units, mm on the paper) is left out
          if (cull > 0 && !(e.rows > 1 || e.cols > 1) && tooSmall(doc, blk, m2, cull)) return;
        } else parts = e.type === 'tolerance' ? fcfGeometry(e) : e.type === 'mleader' ? leaderGeometry(e) : dimParts(e, doc.blocks);   // a multileader draws itself, like a dimension
        const layer = e.layer === '0' && parentLayer ? parentLayer : e.layer;
        const inner = { lt: resolveLt(doc, e, blk.lt, parentLayer), lw, tr, bm: curBm };   // what ByBlock means inside
        if (mark) mark.enter(e, e.type === 'insert' ? doc.blocks.get(e.block) : null, layer);   // MW.834 (pdf-blockprops.js): whose drawing this is
        // a clipped reference (XCLIP, 0.5 WL.16): its contents pass through an output that keeps what is inside the clip
        const cp = e.type === 'insert' ? clipPoly(e) : null, outer = out;
        if (cp) out = clipOut(out, cp.map((q) => mApply(m2, q)));
        // ORS2.12 (plotblocks.js): an output that writes a block once and places it by reference takes the body; the attributes stay ours
        // The screen's block forms (blockforms.js) work the same way, and go further: `share` may be a generator (a big body is walked in
        // slices; its result is the answer), the collector it hands to `run` may share too (a block inside the block stays a reference),
        // and `run`'s third argument collects the layers the body asked about (`shown` asks about one; `asked` adds a kept form's).
        if (ents0 && !cp && out.share && out === sharer && !usesFx(ents0)) {
          const run = function* (sub, mm0, ask = null) {
            const o2 = out, s2 = sharer, a2 = seen;
            out = sub; sharer = sub.share ? sub : null; if (ask) seen = ask;
            try { for (const c of ents0) { if (!shown(c.layer === '0' ? layer : c.layer)) continue; yield* emit(pass(c), color, layer, mm0, depth + 1, inner); if (tick()) yield; } }
            finally { out = o2; sharer = s2; seen = a2; if (ask && a2) for (const [k, v] of ask) a2.set(k, v); }
          };
          const took = out.share({ name: e.block, body: ents0, bp: e.bp, m: m2, color, layer, inner, shown, asked, run });
          if (took && typeof took.next === 'function' ? yield* took : took) parts = att0;
        }
        try {
          const part = function* (c) {
            if (!shown(c.layer === '0' ? layer : c.layer)) return;
            yield* emit(depth + 1 > 16 ? null : pass(c), color, layer, m2, depth + 1, e.type === 'insert' ? inner : { lt: 'Continuous', lw, tr });   // dimension and leader lines stay solid
            if (tick()) yield;
          };
          if (e.type === 'insert' && out.begin && hasClips(parts)) yield* planned(parts, part, m2, out);   // VX.6: clipping masks inside the block
          else for (const c of parts) yield* part(c);
          if (bsol) yield* solidOut(bsol, m2, color, layer, inner);   // sg-2323: solids and meshes kept in the block, through this reference's placement
        } finally { out = outer; if (mark) mark.leave(); }
        return;
      }
    }
  };
  const one = (e, byBlock, parentLayer, mm, blk) => {
    if (e.mfp && paintsMetafiles() && findPicture(doc, e.mfp)) return;   // a part of an OLE object's metafile: the object's picture shows the whole of it (ole.js oleParts)
    out.layer?.(e.layer === '0' && parentLayer ? parentLayer : e.layer);   // ORS3.3: the layer this object plots on (PDF layers)
    const color = resolveColor(doc, e, byBlock, parentLayer);
    const lw = resolveLw(doc, e, blk.lw, parentLayer);
    const ctx = { lt: blk.lt, layer: parentLayer };
    const tr = trOf(e, blk.tr, parentLayer), o = strokeOpts(e, optsOf(tr));
    switch (e.type) {
      case 'text':
        if (e.picName && findPicture(doc, e.picKey || e.s) && !findPicture(doc, e.picKey || e.s).failed) return;   // a picture's name (an OLE preview's title) stands in for it only until it is there
        if (e.pdfName && findPdf(doc, e.s.replace(/ \(\d+\)$/, ''))) return;   // …and an underlay's
        {
          const own = byLayerRuns(doc, e, parentLayer), te = mm ? txEntity(own, mm) : own;
          if (e.bgm) {   // a background mask (0.5 WL.8): before the text; out.mask draws it over the linework under it
            const win = e.bgm.color === 'bg', loop = maskLoop(te, e.bgm.scale);
            const mc = win ? 'ink' : resolveColor(doc, { ...e, color: e.bgm.color }, byBlock, parentLayer);
            if (out.mask) out.mask(mc, loop, { wipe: win }); else out.fill(mc, [loop], true, win ? { wipe: true } : undefined);
          }
          const sp = shxHook ? shxHook(doc, te, color) : null;   // 0.8 D8.7: text in a loaded SHX font is drawn as strokes, run by run
          if (sp) {
            out.glyphs?.();
            for (const part of sp.parts) if (part.prims.length) out.stroke(part.color ?? color, part.prims, lw, o);
            if (sp.rest) out.text(color, sp.rest, o);   // its runs in a typeface
          } else out.text(color, te, o);   // glyphs: these strokes are letters (a block form under a mirror cannot be shared: text stays readable)
        }
        return;
      case 'point': { const p = P(mm, e.x, e.y); out.point(color, p.x, p.y); return; }
      case 'hatch': {
        if (fillOff && !e.wipe && (e.solid || e.xd?.CADCRAFT_GRAD) && !hatchLines(e, doc)) {   // ORS2.6: FILL off: the outline of the fill
          const ol = outlineOf(txLoops(e.loops, mm));
          if (ol.length) out.stroke(color, ol, lw, o);
          return;
        }
        if (out.gradient && e.xd?.CADCRAFT_GRAD) { const gr = gradOf(e), gf = gr && gradientFill(e.loops, gr, mm); if (gf) { out.gradient(gf, o); return; } }   // ORS.7: an output that paints gradients gets one (others: the solid fill below)
        if (e.bg !== undefined && e.bg !== null && !e.solid && !fillOff) out.fill(resolveColor(doc, { ...e, color: e.bg }, byBlock, parentLayer), txLoops(e.loops, mm), true, o);   // background colour under the pattern
        const lines = hatchLines(e, doc);   // a known pattern draws its lines (hatch.js); others show as a tone, as before
        if (lines) { out.stroke(color, mm ? lines.flatMap((q) => txPrim(q, mm)) : lines, lw, { ...(o || {}), cover: true }); return; }   // cover: lines of other colours drawn after it go over it (blockforms.js)
        out.fill(color, txLoops(e.loops, mm), !!e.solid, e.wipe && e.solid && e.color === 'bg' ? { ...(o || {}), wipe: true } : o);   // DIMTFILL 1: the background; 2: its own colour
        return;
      }
      case 'ellipse': {
        if (curves) { const bz = ellipseBeziers(e); if (bz && !ltOf(e, color, ctx)) { out.stroke(color, place(bz, mm), lw, o); return; } }   // FX.1270
        const pts = ellipsePoints(e, 96);
        const ps = [];
        for (let i = 0; i + 1 < pts.length; i++) ps.push({ k: 'L', x1: pts[i].x, y1: pts[i].y, x2: pts[i + 1].x, y2: pts[i + 1].y });
        strokeOf(e, ps, color, lw, mm, ctx, o);
        return;
      }
      case 'poly': {
        if (e.wipeout === true && e.pts?.length >= 3) {   // MW.337 (wipeout.js): the polygon hides what is drawn before it, then its frame when the setting shows it
          const loop = txLoops([loopOf(flatten(e.pts, true))], mm)[0];
          if (out.wipeout) out.wipeout(loop); else out.fill(color, [loop], true, { wipe: true });
          if (frameShows(frameMode(doc), !!plot)) strokeOf(e, prims({ ...e, closed: true, pts: flatten(e.pts, true).map((p) => ({ x: p.x, y: p.y, b: 0 })) }, null), color, lw, mm, ctx, o);
          return;
        }
        if (e.pic?.hidden) { if (!plot) strokeOf(e, prims(e, null), color, lw, mm, ctx, { ...(o || {}), alpha: (o?.alpha ?? 1) * 0.35 }); return; }   // MW.1344: a hidden layer picture: never plotted; a faint frame on screen, so it can be picked and shown again
        if (e.pic && e.ole && !findPicture(doc, e.pic.file)) { const p = olePicture(fromB64(e.ole.data)); if (p) picturesOf(doc).set(p.key, p); }   // an OLE object pasted from another drawing brings its own preview
        if (e.pic && out.picture && !(e.ole && /\.[ew]mf$/.test(e.pic.file) && !paintsMetafiles())) out.picture(pictureOut(e, mm, o));   // (a metafile picture only where a page can paint it: else its entities are drawn)
        if (e.pdf && out.pdf && !e.pdf.off) out.pdf(pdfOut(e, mm, o));
        if (!polyWide(e)) { strokeOf(e, prims(e, null), color, lw, mm, ctx, o); return; }
        // a wide polyline with a dashed linetype: one band per dash (the pattern laid along the polyline's own line), as AutoCAD draws it
        const lt = ltOf(e, color, ctx);
        const b = polyBands(e, lt ? { pattern: lt.pat, scale: lt.sc, ...lt.dash } : null);
        // 0.6.1 FIX-061-PLINE-VIEW: each band and corner its own ring, all turning the same way after the transform, filled
        // so that overlaps add up (nz) — one even-odd fill of them all left holes at every corner and crossing
        if (fillOff && b.loops.length) {   // ORS2.6: FILL off: the edges of each band and corner, not the fill
          for (const l of txLoops(b.loops, mm)) { const ol = outlineOf([l]); if (ol.length) out.stroke(color, ol, lw, o); }
        } else if (b.loops.length) {
          const nz = { ...(o || {}), nz: true }, tl = txLoops(b.loops, mm);
          for (const l of tl) out.fill(color, [clockwise(l)], true, nz);
          // on screen AutoCAD also draws each band's edge as a hairline (measured on AutoCAD 2027: a band 18.2 px wide covers 19.3):
          // a width under a pixel still shows as a full line instead of fading away; a lineweight never applies to it
          if (screen) for (const l of tl) { const ol = outlineOf([l]); if (ol.length) out.stroke(color, ol, 0, o); }
        }
        if (b.plain.length) out.stroke(color, place(b.plain, mm), lw, o);   // the segments without width: already cut into their dashes
        if (lt) shapesOut(e, lt, color, lw, mm, o);
        return;
      }
      case 'xline': case 'ray':   // construction lines (0.5 DR.7): an output that clips them gets them whole
        if (out.infinite) {
          const p = P(mm, e.x, e.y), d = mm ? { x: mm[0] * e.dx + mm[2] * e.dy, y: mm[1] * e.dx + mm[3] * e.dy } : { x: e.dx, y: e.dy };
          out.infinite(color, { type: e.type, x: p.x, y: p.y, dx: d.x, dy: d.y }, lw, o);
          return;
        }
        strokeOf(e, prims(e, null), color, lw, mm, ctx, o); return;
      case 'spline': {
        if (curves) { const bz = splineBeziers(e); if (bz && !ltOf(e, color, ctx)) { out.stroke(color, place(bz, mm), lw, o); return; } }   // FX.1270
        strokeOf(e, prims(e, null), color, lw, mm, ctx, o);
        return;
      }
      default: strokeOf(e, prims(e, null), color, lw, mm, ctx, o);
    }
  };

  // REFEDIT (0.6 DF.5): the reference being edited is not drawn, everything outside the working set is drawn faded
  const re = doc.refEdit || null;   // only the edited space's own objects are touched (re.map.get(e.id) === e below)
  const plain = out;
  sharer = plain;
  // MW.90: one faded sink for each strength (REFEDIT's, the other floors', the rest of a sheet while a viewport is entered)
  const fadedBy = (k) => { const fade = (o) => ({ ...(o || {}), alpha: (o?.alpha ?? 1) * k }); return { ...plain, stroke: (c, p, lw, o) => plain.stroke(c, p, lw, fade(o)), fill: (c, l, s, o) => plain.fill(c, l, s, o?.wipe ? o : fade(o)), text: (c, e, o) => plain.text(c, e, fade(o)),
    ...(plain.segs ? { segs: (c, sg, mm, lw, o) => plain.segs(c, sg, mm, lw, fade(o)) } : {}),
    ...(plain.infinite ? { infinite: (c, e, lw, o) => plain.infinite(c, e, lw, fade(o)) } : {}), ...(plain.pdf ? { pdf: (p) => plain.pdf({ ...p, alpha: (p.alpha ?? 1) * k }) } : {}), ...(plain.picture ? { picture: (p) => plain.picture({ ...p, alpha: (p.alpha ?? 1) * k }) } : {}) }; };
  const fv = floorView(doc, frozen);   // 0.9 PLAN2D.3: other floors faded, floors turned off skipped
  const refK = refAlpha > 0 && refAlpha <= 1 ? refAlpha : REF_FADE;
  const faded = re ? fadedBy(refK) : fv ? fadedBy(REF_FADE) : plain, fadedFloor = fv ? (refK === REF_FADE || !re ? faded : fadedBy(REF_FADE)) : plain;
  const restOut = rest && !rest.hide ? fadedBy(rest.alpha > 0 && rest.alpha < 1 ? rest.alpha : REF_FADE) : null;
  // ORS.5 (objhide.js): objects hidden for the session are not drawn. ORS.28 (lockedlayers.js): objects on locked layers draw faded.
  const orsHid = doc.orsHidden && doc.orsHidden.size ? doc.orsHidden : null;
  const hidKeys = frozen && frozen.hid && frozen.hid.size ? frozen.hid : null;   // MW.306 (vphide.js)
  const lk = lockFade > 0 && lockFade < 1 && !plot ? 1 - lockFade : 0, lfade = (o) => ({ ...(o || {}), alpha: (o?.alpha ?? 1) * lk });
  const lockOut = lk ? { ...plain, stroke: (c, p, lw, o) => plain.stroke(c, p, lw, lfade(o)), fill: (c, l, s, o) => plain.fill(c, l, s, o?.wipe ? o : lfade(o)), text: (c, e, o) => plain.text(c, e, lfade(o)),
    ...(plain.segs ? { segs: (c, sg, mm, lw, o) => plain.segs(c, sg, mm, lw, lfade(o)) } : {}),
    ...(plain.infinite ? { infinite: (c, e, lw, o) => plain.infinite(c, e, lw, lfade(o)) } : {}), ...(plain.pdf ? { pdf: (p) => plain.pdf({ ...p, alpha: (p.alpha ?? 1) * lk }) } : {}), ...(plain.picture ? { picture: (p) => plain.picture({ ...p, alpha: (p.alpha ?? 1) * lk }) } : {}) } : null;
  const av = annoView(doc, frozen);   // ORS.26: null unless a drawing uses annotation scale lists
  const drawTop = function* (e) {
    if (orsHid && orsHid.has(e.id)) return;   // ORS.5
    if (hidKeys && e.key && hidKeys.has(e.key)) return;   // MW.306: hidden in this viewport only
    if (re && re.map.get(e.id) === e) { if (e.id === re.ref) return; if (refHide && !re.ids.has(e.id)) return; out = re.ids.has(e.id) ? plain : faded; } else out = plain;   // MW.90: refHide skips what is outside the working set
    if (rest && e.id !== rest.keep) { if (rest.hide) return; out = restOut; }   // MW.90: the rest of the sheet while a viewport is entered (its own frame stays)
    if (av && e.ann) { e = av(e); if (!e) return; }   // ORS.26: the size for this viewport's scale, or not shown there
    if (lockOut && out === plain && doc.layers.get(e.layer)?.locked) out = lockOut;   // ORS.28
    if (fv && e.type !== 'viewport') { const f = fv(e); if (f === 2) return; if (f === 1) out = fadedFloor; }
    if (ghost && out === plain) out = ghost;   // VX.6: the contents of a mask being edited, shown faintly outside its shape
    if (e.type === 'viewport') {
      // the view shows whatever its layer; the border follows the layer like anything else
      out.viewport?.(e);
      out.layer?.(e.layer);   // ORS3.3
      if (shown(e.layer)) out.stroke(resolveColor(doc, e), mm2(prims(e, null), m), resolveLw(doc, e), optsOf(trOf(e, undefined, null)));
      return;
    }
    if (shown(e.layer)) { yield* emit(pass(e), null, null, m, 0); if (tick()) yield; }
  };
  // VX.6 clipping masks (lib/vectorfx/clipmask.js): the members of a mask are drawn together where the mask's first shape is in the
  // order, between out.begin({ clip }) and out.end(); inside, in their own order; a mask inside a mask nests (the clips intersect). The shape
  // itself is not drawn unless the mask shows it. An output with no begin() draws everything unclipped (the plot and screen outputs have it).
  let ghost = null;
  const planned = function* (list, draw, mm, sink) {
    const plan = planMasks(list);
    if (!plan) { for (const c of list) yield* draw(c); return; }
    const done = new Set(), items = new Map();
    for (const c of list) { const lv = plan.level(c); if (lv) { let a = items.get(lv.id); if (!a) items.set(lv.id, (a = [])); a.push(c); } }
    const group = function* (M, active, flat) {
      if (!flat) done.add(M.id);
      const loops = flat ? [] : clipLoopsOf(M.shapes), mine = items.get(M.id) || [], next = new Set(active); next.add(M.id);
      if (M.show && !flat) for (const s of M.shapes) yield* draw(s);
      if (!flat && !plot && doc.clipEdit === M.id && sink.begin) {   // edit contents: everything faintly, unclipped, under the clipped picture
        const g0 = ghost; ghost = fadedBy(0.3);
        try { for (const c of mine) yield* item(c, next, true); } finally { ghost = g0; }
      }
      if (!flat && loops.length) {
        sink.begin({ clip: { loops: txLoops(loops, mm) } });
        try { for (const c of mine) yield* item(c, next, false); } finally { sink.end(); }
      } else for (const c of mine) yield* item(c, next, flat);
    };
    const item = function* (c, active, flat) {
      const sh = plan.shapeOf(c);
      if (sh.length) { for (const M of sh) if (M.first === c && (flat || !done.has(M.id))) yield* group(M, active, flat); return; }
      const extra = flat ? [] : plan.chain(c).filter((x) => !active.has(x.id));   // in masks the walk is not inside of (unrelated ones): clipped by those as well
      const opened = [];
      try {
        for (const x of extra) { const lp = clipLoopsOf(x.shapes); if (lp.length && sink.begin) { sink.begin({ clip: { loops: txLoops(lp, mm) } }); opened.push(x); } }
        yield* draw(c);
      } finally { for (let i = opened.length; i--;) sink.end(); }
    };
    for (const c of list) { if (plan.level(c)) continue; yield* item(c, new Set(), false); }
  };
  const all = Array.isArray(entities) ? entities : [...entities];
  if (plain.begin && hasClips(all)) yield* planned(all, drawTop, m, plain);
  else for (const e of all) yield* drawTop(e);
  if (solids && solids.length) { out = plain; yield* solidOut(solids, m, null, null, {}); }   // sg-2323: the space's own kept solids and meshes
}

/**
 * A text's background mask (WL.8) as a ring [x, y, …]: the text's box — its wrap width when it has one — grown by
 * (scale − 1) × the text height on every side, as the other program's "border offset factor" (1.5 = half a height).
 */
export function maskLoop(e, scale = 1.5) {
  const lay = textLayout(e), b = lay.box, m = Math.max(0, (Number.isFinite(scale) ? scale : 1.5) - 1) * e.h;
  let x0 = b.x, x1 = b.x + b.w;
  if (e.ww > 0 && e.ww > b.w) {   // the paragraph's own width, placed as its alignment places it
    x0 = e.ha === 'center' ? -e.ww / 2 : e.ha === 'right' ? -e.ww : 0; x1 = x0 + e.ww;   // from the insertion point: a paragraph with its own alignment (\pxqc) keeps the same frame
  }
  const c = Math.cos(e.rot || 0), s = Math.sin(e.rot || 0), P = (x, y) => [e.x + x * c - y * s, e.y + x * s + y * c];
  const pts = [P(x0 - m, b.y - m), P(x1 + m, b.y - m), P(x1 + m, b.y + b.h + m), P(x0 - m, b.y + b.h + m)];
  return [...pts.flat(), ...pts[0]];
}

/** An underlay's frame → what out.pdf gets: where the page's points land in the drawing, its clip and its settings. */
function pdfOut(e, mm, o) {
  const p = e.pdf, m = mm ? [...mm] : [1, 0, 0, 1, 0, 0];
  const clip = [];
  for (const q of e.pts) { const r = mm ? mApply(mm, q) : q; clip.push(r.x, r.y); }
  return {
    file: p.file, page: p.page, m, w: p.w, h: p.h, clip, clipped: !!p.clipped, mono: !!p.mono, contrast: Number.isFinite(p.contrast) ? p.contrast : 50,
    layers: p.layers && typeof p.layers === 'object' ? p.layers : {},
    alpha: (o?.alpha ?? 1) * (1 - (Number.isFinite(p.fade) ? Math.max(0, Math.min(80, p.fade)) / 100 : 0)),
  };
}

/** A picture's frame → what out.picture gets: the picture's placement and its frame, through the transform. */
function pictureOut(e, mm, o) {
  const p = e.pic, at = mm ? mApply(mm, { x: p.x, y: p.y }) : { x: p.x, y: p.y };
  const vec = (x, y) => (mm ? { x: mm[0] * x + mm[2] * y, y: mm[1] * x + mm[3] * y } : { x, y });
  const u = vec(p.ux, p.uy), v = vec(p.vx, p.vy);
  const clip = [];
  for (const q of e.pts) { const r = mm ? mApply(mm, q) : q; clip.push(r.x, r.y); }
  return { file: p.file, place: { x: at.x, y: at.y, ux: u.x, uy: u.y, vx: v.x, vy: v.y, w: p.w, h: p.h }, clip, alpha: (o?.alpha ?? 1) * (1 - (Number.isFinite(p.fade) ? Math.max(0, Math.min(100, p.fade)) / 100 : 0)),
    ...(p.blend && p.blend !== 'normal' ? { blend: p.blend } : {}),   // MW.1344: a layer picture's blend mode
    ...(colourNeutral(p) ? {} : { adj: adjustOf(p) }) };   // MW.87: brightness, contrast, saturation, hue (fade is in alpha)
}

/**
 * How a viewport shows the model's layers (VP.1, VP.3) → a Set of upper-case names of the layers frozen in it (`vp.frz`),
 * carrying `.ovr` = Map(upper-case layer name → { color, lt, lw, tr }) when it overrides layers (`vp.lov`); or null when
 * it shows every layer as the drawing has it. `lts` (vpLtScale(doc, vp), PSLTSCALE): the set's `.lts`, how much longer the
 * model's dashes are cut for this viewport.
 */
export function frozenSet(vp, hasFloors = false, lts = 0) {
  const f = vp && Array.isArray(vp.frz) ? vp.frz.filter((n) => typeof n === 'string' && n) : [];
  const lov = vp && vp.lov && typeof vp.lov === 'object' ? Object.entries(vp.lov).filter(([k, v]) => k && v && typeof v === 'object') : [];
  const vpc = vp && vp.vpc && typeof vp.vpc === 'object' && Object.keys(vp.vpc).length ? vp.vpc : null;   // 0.8 SU.912 viewport class overrides (vpclass.js)
  const flr = vp && typeof vp.flr === 'string' && vp.flr ? vp.flr : null;   // 0.9 PLAN2D.3: the one floor this viewport shows
  const an = annoVpKey(vp);   // ORS.26: null unless a drawing uses annotation scale lists
  const hid = vp && Array.isArray(vp.hid) && vp.hid.length ? vp.hid : null;   // MW.306 (vphide.js): keys of the objects hidden in this viewport only
  const ls = lts > 0 && Number.isFinite(lts) && Math.abs(lts - 1) > 1e-9 ? lts : 0;
  if (!f.length && !lov.length && !vpc && !flr && !hasFloors && !an && !ls && !hid) return null;
  const set = new Set(f.map((n) => n.toUpperCase()));
  if (ls) set.lts = ls;
  if (flr) set.flr = flr;
  if (lov.length) set.ovr = new Map(lov.map(([k, v]) => [k.toUpperCase(), v]));
  if (vpc) set.vpc = vpc;
  if (an) set.anno = an;   // ORS.26
  if (hid) set.hid = new Set(hid);   // MW.306
  return set;
}

/** The key a cache of the model as one viewport shows it is kept under ('' = every layer as the drawing has it). */
export function frozenKey(set) {
  if (!set) return '';
  const o = set.ovr ? '\u0001' + JSON.stringify([...set.ovr].sort((a, b) => (a[0] < b[0] ? -1 : 1))) : '';
  return (set.peek ? '\u0006' + [...set.peek].sort().join('\n') + '\u0006' : '') + [...set].sort().join('\n') + o + (set.vpc ? '\u0002' + JSON.stringify(set.vpc) : '') + (set.flr ? '\u0003' + set.flr : '') + (set.anno ? '\u0005' + set.anno.id + ':' + set.anno.s : '') + (set.lts ? '\u0006' + set.lts : '') + (set.hid ? '\u0007' + set.hid.size + ':' + [...set.hid].sort().join(',') : '') + (!set.size && !set.ovr && !set.vpc && !set.flr && !set.anno && !set.lts && !set.peek && !set.hid ? '\u0004' : '');   // 0.8 SU.912
}

/**
 * PSLTSCALE: how much longer the model's dashes are cut for a viewport so that they come out at their size on paper (1 / the
 * viewport's scale), as AutoCAD draws a sheet; 0 = as the model has them. Only in a drawing whose file says so
 * (doc.meta.psltscale 1), and only when the model draws a pattern at all: a viewport with a scale of its own keeps a picture of
 * its own (frozenKey), which is not worth building for nothing.
 */
const patternUse = new WeakMap();   // doc → { v, any }
export function vpLtScale(doc, vp) {
  if (!doc || doc.meta?.psltscale !== 1 || !vp || !(vp.s > 0)) return 0;
  const lts = +(1 / vp.s).toPrecision(6);   // (six digits: viewports of one scale share one picture)
  if (Math.abs(lts - 1) < 1e-5) return 0;
  const lov = vp.lov && typeof vp.lov === 'object' ? Object.values(vp.lov).some((o) => o && o.lt && patternOf(doc, o.lt)) : false;
  if (!lov) {
    const v = doc.modelVersion ?? doc.version;
    let hit = patternUse.get(doc);
    if (!hit || hit.v !== v) {
      const pats = new Map(), pat = (n) => { let r = pats.get(n); if (r === undefined) pats.set(n, (r = !!patternOf(doc, n))); return r; };
      const layers = new Map([...doc.layers.values()].map((l) => [l.name, pat(l.linetype)]));
      const uses = (e) => (e.lt === undefined || e.lt === null ? layers.get(e.layer) === true : pat(e.lt));
      let any = false;
      for (const e of doc.model.values()) if (uses(e)) { any = true; break; }
      if (!any) for (const b of doc.blocks.values()) { for (const e of b.entities || []) if (uses(e)) { any = true; break; } if (any) break; }
      patternUse.set(doc, (hit = { v, any }));
    }
    if (!hit.any) return 0;
  }
  return lts;
}

const mm2 = (ps, m) => (m ? ps.flatMap((q) => txPrim(q, m)) : ps);

/** Has this polyline any width (a global one, or a segment's)? */
export const polyWide = (e) => (Number.isFinite(e.w) && e.w > 0) || (e.pts || []).some((p) => p.sw > 0 || p.ew > 0);

/**
 * A polyline's widths (P.7: global `w`, per segment `pts[i].sw` / `ew`) → { loops (one filled band per wide segment, as
 * [x, y, …] rings), plain (prims of the segments without width) }, or null when it has no width at all. Arcs (bulges) are
 * followed in steps of at most 10°, the width changing evenly along each segment, as AutoCAD draws them.
 * `dash` = { pattern, scale, each, at, marks } (linetypes.js dashSpans): the polyline's linetype. Its pattern is laid along the
 * polyline's own line (segment by segment when `each`, PLINEGEN off) and every dash is a band of its own, cut square across,
 * with the width the segment has there; the segments without width come out as their dashes; `marks` come back as
 * { el, x, y, a } (the places of a complex linetype's shapes).
 */
export function polyBands(e, dash = null) {
  const pts = e.pts || [];
  const g = Number.isFinite(e.w) && e.w > 0 ? e.w : 0;
  if (!g && !pts.some((p) => p.sw > 0 || p.ew > 0)) return null;
  const n = pts.length, segs = e.closed ? n : n - 1;
  const loops = [], plain = [];
  // every segment: its primitive, widths and length (0 = a repeated vertex: no band, no corner, no part in the pattern)
  const S = [];
  for (let i = 0; i < segs; i++) {
    const a = pts[i], q = pts[(i + 1) % n];
    const ws = Number.isFinite(a.sw) ? a.sw : g, we = Number.isFinite(a.ew) ? a.ew : g;
    const p = prims({ type: 'poly', closed: false, pts: [{ x: a.x, y: a.y, b: a.b || 0 }, { x: q.x, y: q.y }] }, null)[0] || null;
    const sg = { p, ws, we, wide: ws > 0 || we > 0, len: 0, sweep: 0, ccw: (a.b || 0) > 0, nx: 0, ny: 0 };
    if (p && p.k === 'L') {
      const L = Math.hypot(p.x2 - p.x1, p.y2 - p.y1);
      if (L > 1e-12) { sg.len = L; sg.nx = -(p.y2 - p.y1) / L; sg.ny = (p.x2 - p.x1) / L; }
    } else if (p) {   // an A primitive runs counter-clockwise from a0 to a1; the polyline may run either way
      sg.sweep = (p.a1 - p.a0 + TAU) % TAU || TAU;
      sg.len = p.r * sg.sweep > 1e-12 ? p.r * sg.sweep : 0;
      // a wide arc: AutoCAD measures its dashes along the outer edge, not the centre line (measured on AutoCAD 2027: an arc of
      // radius 8.91 and width 0.5 shows a DASHED period of 3.645 on its centre line, 3.75 × 8.91 / 9.16)
      if (sg.len && sg.wide) sg.dlen = (p.r + (ws + we) / 4) * sg.sweep;
    }
    S.push(sg);
  }
  // the point at fraction t of a segment with its unit normal (left side)
  const at = (sg, t) => {
    const p = sg.p;
    if (p.k === 'L') return [p.x1 + (p.x2 - p.x1) * t, p.y1 + (p.y2 - p.y1) * t, sg.nx, sg.ny, t];
    const ang = sg.ccw ? p.a0 + sg.sweep * t : p.a1 - sg.sweep * t, cx = Math.cos(ang), cy = Math.sin(ang);
    return [p.cx + p.r * cx, p.cy + p.r * cy, sg.ccw ? -cx : cx, sg.ccw ? -cy : cy, t];
  };
  // the dashes of the linetype: per segment, the parts [f0, f1] that are drawn (null = no pattern: every segment whole)
  let parts = null;
  if (dash && dash.pattern) {
    const sp = dashSpans(S.map((sg) => sg.dlen || sg.len), dash.pattern, dash.scale, dash);
    if (sp) {
      parts = S.map(() => []);
      for (const d of sp) parts[d.i].push([d.f0, d.f1]);
      if (dash.marks) for (const m of dash.marks) Object.assign(m, pointOn(S[m.i].p, m.f));
    }
  }
  const WHOLE = [[0, 1]];
  const ends = [];   // per wide segment drawn: its index and both ends { x, y, tx, ty (travel direction), h (half width; 0 = no dash reaches that end) }
  for (let i = 0; i < segs; i++) {
    const sg = S[i], p = sg.p;
    if (!sg.wide) {
      if (!p) continue;
      if (!parts) plain.push(p); else for (const [f0, f1] of parts[i]) plain.push(f0 <= 0 && f1 >= 1 ? p : piece(p, f0, f1));
      continue;
    }
    if (!p || !sg.len) continue;   // a repeated vertex: no band (and no corner) there
    const list = parts ? parts[i] : WHOLE;
    for (const [f0, f1] of list) {
      // points along the dash with their normals
      const along = [];
      if (p.k === 'L') along.push(at(sg, f0), at(sg, f1));
      else {
        const k = Math.max(f0 <= 0 && f1 >= 1 ? 2 : 1, Math.ceil(sg.sweep * (f1 - f0) / (Math.PI / 18)));
        for (let j = 0; j <= k; j++) along.push(at(sg, f0 + (f1 - f0) * j / k));
      }
      const left = [], right = [];
      for (const [x, y, nx, ny, t] of along) {
        const h = (sg.ws + (sg.we - sg.ws) * t) / 2;
        left.push(x + nx * h, y + ny * h);
        right.unshift(x - nx * h, y - ny * h);
      }
      const ring = [...left, ...right];
      ring.push(ring[0], ring[1]);
      loops.push(ring);
    }
    // the travel direction at each end is the left normal turned a quarter clockwise
    const f = at(sg, 0), l = at(sg, 1);
    const from0 = list.length > 0 && list[0][0] <= 1e-9, to1 = list.length > 0 && list[list.length - 1][1] >= 1 - 1e-9;
    ends.push({ i, start: { x: f[0], y: f[1], tx: f[3], ty: -f[2], h: from0 ? sg.ws / 2 : 0 }, end: { x: l[0], y: l[1], tx: l[3], ty: -l[2], h: to1 ? sg.we / 2 : 0 } });
  }
  // 0.6.1 corners: where one wide segment meets the next, the gap on the outside is filled out to where the two outer edges
  // meet (a mitre, as other programs draw wide polylines), or cut straight across when that is too far out (a sharp turn).
  // Between dashes: only where a dash ends at the vertex and the next segment begins with one.
  for (let k = 0; k < ends.length; k++) {
    const A = ends[k], B = ends[k + 1] || (e.closed && ends.length > 1 ? ends[0] : null);
    if (!B || B === A || !(A.end.h > 0) || !(B.start.h > 0)) continue;
    const a = A.end, b = B.start;
    // the next wide segment starts where this one ends (repeated vertices between them are skipped above)
    if (Math.hypot(a.x - b.x, a.y - b.y) > 1e-9 * Math.max(1, Math.abs(a.x), Math.abs(a.y), a.h)) continue;
    const cross = a.tx * b.ty - a.ty * b.tx, dot = a.tx * b.tx + a.ty * b.ty;
    if (Math.abs(cross) < 1e-9 && dot > 0) continue;   // straight on
    const side = cross > 0 ? -1 : 1;   // a left turn opens the gap on the right
    const P1 = { x: a.x - side * a.ty * a.h, y: a.y + side * a.tx * a.h }, P2 = { x: b.x - side * b.ty * b.h, y: b.y + side * b.tx * b.h };
    let X = null;
    if (Math.abs(cross) > 1e-9) {   // P1 + s·ta = P2 + u·tb
      const s = ((P2.x - P1.x) * b.ty - (P2.y - P1.y) * b.tx) / cross;
      const c = { x: P1.x + s * a.tx, y: P1.y + s * a.ty };
      if (s >= 0 && Math.hypot(c.x - a.x, c.y - a.y) <= 10 * Math.max(a.h, b.h)) X = c;
    }
    const wedge = X ? [a.x, a.y, P1.x, P1.y, X.x, X.y, P2.x, P2.y] : [a.x, a.y, P1.x, P1.y, P2.x, P2.y];
    wedge.push(wedge[0], wedge[1]);
    loops.push(wedge);
  }
  return { loops, plain };
}

/** A ring [x, y, …] turned clockwise (negative area), so rings filled together add up instead of cancelling. */
export function clockwise(l) {
  let a = 0;
  for (let i = 0; i + 3 < l.length; i += 2) a += l[i] * l[i + 3] - l[i + 2] * l[i + 1];
  if (a <= 0) return l;
  const out = [];
  for (let i = l.length - 2; i >= 0; i -= 2) out.push(l[i], l[i + 1]);
  return out;
}

// ---- the simplified preview (cull): each block's box in its own coordinates, kept while the block does not change
const BLOCK_BOX = new WeakMap();
function blockBox(doc, blk, depth = 0) {
  let b = BLOCK_BOX.get(blk);
  if (b !== undefined) return b;
  b = emptyBounds();
  for (const c of blk.entities || []) {
    if (c.type === 'insert') {   // a block inside the block: its (kept) box, by its four corners
      const nb = doc.blocks.get(c.block), bb = nb && depth < 16 ? blockBox(doc, nb, depth + 1) : null;
      if (bb) { const im = insertMatrix(c, nb); for (const [x, y] of [[bb.minX, bb.minY], [bb.maxX, bb.minY], [bb.maxX, bb.maxY], [bb.minX, bb.maxY]]) { const q = mApply(im, { x, y }); growPt(b, q.x, q.y); } }
      else growPt(b, c.x, c.y);
      continue;
    }
    let eb = null;
    try { eb = entityBounds(c, doc.blocks); } catch { /* no box */ }
    if (eb && validBounds(eb)) { growPt(b, eb.minX, eb.minY); growPt(b, eb.maxX, eb.maxY); }
  }
  b = validBounds(b) ? b : null;
  BLOCK_BOX.set(blk, b);
  return b;
}
/** Does the block, placed by matrix m, fit in a square of side `cull`? (no box: no, it is drawn) */
function tooSmall(doc, blk, m, cull) {
  const bb = blockBox(doc, blk);
  if (!bb) return false;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of [[bb.minX, bb.minY], [bb.maxX, bb.minY], [bb.maxX, bb.maxY], [bb.minX, bb.maxY]]) {
    const q = mApply(m, { x, y });
    if (q.x < x0) x0 = q.x; if (q.x > x1) x1 = q.x; if (q.y < y0) y0 = q.y; if (q.y > y1) y1 = q.y;
  }
  return x1 - x0 < cull && y1 - y0 < cull;
}
