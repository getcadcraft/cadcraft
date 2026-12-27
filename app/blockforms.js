/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — drawing internals; nothing here is read by a person. */
/**
 * blockforms.js — the screen's picture as batches (RunList), and blocks built once and drawn by reference (BlockForms,
 * RefPainter). view.js uses all three; nothing here touches the page except `new Path2D()`.
 *
 * WHY. A reference used to be expanded into the drawing's coordinates object by object, every time the picture was built: a stage
 * of scaffolding (two references of one block, 2 million line segments each) took a second at every open, at every edit of the
 * model and for every viewport that freezes other layers, and every one of its segments was sent to the card on every redraw, also
 * when the whole stage is ten pixels wide.
 *
 * WHAT. walk.js offers each reference to `out.share(info)` (the ORS2.12 hook plots use, plotblocks.js). The screen answers with
 * BlockForms.take: the block's body is walked ONCE, by walk.js itself (the same colour, layer, lineweight, dash and class rules),
 * in the block's own coordinates, into a RunList of its own: a FORM. Each reference of it is then one small record in the picture
 * (`place`): the form, a matrix, a box. A block inside the block stays a reference inside the form. Drawing a reference is
 * `ctx.setTransform(view · reference)` and the form's batches; a reference whose box is off the screen is skipped, and one smaller
 * than REF_DOT_PX is one short stroke in its main colour.
 *
 * THE RULE (what is a form and what is expanded as before):
 *   a form     the reference's matrix (inside its parent) only turns, mirrors, moves and scales evenly; the block has no parametric
 *              parts; its body is lines, fills, points, text and other references; it draws at least MIN_SEGS segments.
 *              One form per (block, the reference's resolved colour, layer, linetype, lineweight, transparency, the viewport's
 *              layer and class overrides, and — for a block that draws dashes — the viewport's dash scale) and per answer of the layers its body asked about (shown or not): two viewports that
 *              freeze different layers share every form whose layers they show alike.
 *   expanded   a reference scaled unevenly; a clipped one (XCLIP); a faded one (REFEDIT, a locked layer); a block with parametric
 *              parts; a body with a gradient, a text mask, a picture, a PDF underlay or a construction line; text drawn as SHX
 *              strokes under a mirror (it stays readable); a small block (drawing it apart would cost more than it saves).
 *   Attributes and kept solids are drawn by walk.js per reference, as before. Text inside a form is put through each reference's
 *   matrix into the picture's own text list (view.js drawTexts draws it as it always did).
 * Lineweights are set in pixels per reference (the stroke width is divided by the reference's scale); dashes are cut in the block's
 * own coordinates by walk.js, as they were, so they scale with the reference as before.
 *
 * DRAW ORDER (ORS.4). A RunList is a list of runs, each drawn fills → lines → text masks → texts; an opaque item that lies over
 * lines or texts already in the run starts a new run. A form is a RunList too, so the order inside a block is kept the same way; a
 * form of several runs placed in a picture takes a run of that picture for each. A reference's fills sit among the picture's fills
 * in the objects' order.
 *   The lines of a run are drawn CHUNK by chunk: a chunk is what one batch was before there were forms, the lines of one look until
 *   PATH_SEGS of them, and the chunks are drawn in the order they were begun (`ord`). So a red line that crossed over a white one
 *   still does. A reference's lines join that order as they would have, expanded: the first chunk of each look in the form joins the
 *   run's open chunk of that look, every later one is a new chunk (a PIECE: the reference, and which of the form's chunks). A run's
 *   `lines` is all of it in order: batches, marks (below) and pieces.
 *
 * HOW LONG A FORM IS KEPT. Per drawing (its `blocks` table), while doc.defsVersion and doc.pictureVersion stay: moving, adding or
 * erasing objects in the model or on a sheet, and turning layers on or off, keep every form (a form remembers which layers its body
 * asked about and is used again only when they answer the same); a changed block, layer colour, linetype, style or setting drops
 * them all.
 *
 * LEVEL OF DETAIL. Most of a heavy block's segments are in objects far smaller than a pixel at the zooms a drawing is looked at (that
 * stage: 290,000 objects of 16 segments each on average, bolts and clamps; on its sheet 97 % of the segments are in objects under one
 * pixel), and the card pays for every segment. So a RunList files each object's lines by the object's size: a chunk's batches are
 * per size class (class c = box diagonal in [t0·2^(c−1), t0·2^c), NC classes, the top one a quarter of the extents and up), and it
 * keeps, per level L, MARKS: one stroke along the box diagonal of each object of a class under L, at most one per run, look and
 * cell of half that size, in the object's chunk. A redraw at a zoom where class L−1 and under are below REF_DOT_PX draws the batches
 * of class L and up in full and the marks of level L instead of the rest (lodLevel). Nothing as large as a pixel is ever
 * simplified; an object under a pixel shows as a stroke under a pixel, where it is and in its place in the order. Fills, texts,
 * points and see-through lines are drawn as before.
 *
 * PRECISION. A Path2D keeps 32-bit numbers, so a form's points are kept from its own centre (`origin`), and a picture knows the
 * widest form it placed (`farR`): view.js builds the picture without forms once the zoom makes that too wide (FAR_PX).
 *
 * FOR THE GRAPHICS CARD (`geo`: view.js asks for it when glpaint.js draws). The same lists, but a batch's `path` is a GeoPath
 * (glgeom.js: the same moveTo / lineTo / arc calls, kept as records) and finish() lays the batches end to end in `pages` and gives
 * each its place `g`. Points are kept in two parts there, so no picture is ever built again for a deep zoom. Every run of a
 * picture also says (`under`) which earlier runs hold a text that something of it lies over: the card's picture of the runs before
 * has to be on the canvas, and those texts drawn, before this run is.
 */
import { nonzeroLoops, txEntity, mApply, blockExtents, validBounds } from './geom.js';
import { shiftFill } from './hatch-gradient.js';
import { patternOf } from './linetypes.js';
import { SOLID_ALPHA } from './view.js';
import { GeoPath, packGeo, BoxIndex, lookId } from './glgeom.js';   // the batches as numbers for the graphics card (glpaint.js)

/** Segments one line batch (Path2D) holds before the next batch of the same look starts. A GPU canvas in Chromium (Edge's WebView2,
 *  Chrome) that strokes one path of a few hundred thousand segments stops drawing what comes after it in that frame: a sheet's own lines,
 *  titles and tables vanished behind its viewport (a site plan with 4,427 solids drawn as wireframes, all in one colour). Small batches are also faster to stroke: that sheet redraws
 *  in about 28 ms with 2,500, 77 ms with 20,000 (Chrome, Windows). */
export const PATH_SEGS = 2500;
const NO_LAYER = 1023;   // PERF.28: a record of no layer's (a kept solid), never left out; layers are numbered below it (view.js LAYER_PARTS_MAX)
/** The box of a stroke (a line, or an arc's circle), into q. */
function strokeBox(p, q) {
  if (p.k === 'L') { q.x0 = Math.min(p.x1, p.x2); q.x1 = Math.max(p.x1, p.x2); q.y0 = Math.min(p.y1, p.y2); q.y1 = Math.max(p.y1, p.y2); }
  else { q.x0 = p.cx - p.r; q.x1 = p.cx + p.r; q.y0 = p.cy - p.r; q.y1 = p.cy + p.r; }
  return q;
}
const ORS_FILL_RUNS = 4000;   // ORS.4: how many in-order fill batches one picture keeps before it merges by look again
const FORM_RUNS = 16;         // how many draw-order runs one form keeps; past it the rest share the last run
/** A block that draws fewer segments than this is expanded as before: a draw call per reference costs more than its lines. */
export const MIN_SEGS = 192;
const SEGS_PER_CALL = 48;   // …and one that draws fewer segments than this per batch (a draw call each, per reference)
/** A reference, or an object's lines, smaller than this on screen (device px, the diagonal of its box) is drawn as one stroke along that
 *  diagonal (and of several such in one half-pixel cell, one). */
export const REF_DOT_PX = 1;
/** PERF.28 (0.15): a picture of this many segments or more is drawn with a wider dot: an object under LOD_HEAVY_DOT px (its box diagonal) is the
 *  one stroke along that diagonal too (a line that short IS its diagonal), so a drawing of 100,000 objects seen whole pays for the strokes
 *  that show, not for every segment. Smaller pictures keep the one-pixel rule (nothing as large as a pixel is simplified). `view.lodDot` sets it by hand. */
export const LOD_HEAVY_SEGS = 60000;
export const LOD_HEAVY_DOT = 3;
export const dotFor = (segs, hand) => (Number.isFinite(hand) && hand > 0 ? hand : segs >= LOD_HEAVY_SEGS ? LOD_HEAVY_DOT : REF_DOT_PX);
/** Size classes of line batches (see LEVEL OF DETAIL above). */
const NC = 18;
/** The level a list with smallest class `t0` is drawn at when one of its units is k device px: 0 = everything in full. */
export const lodLevel = (t0, k, dot = REF_DOT_PX) => (t0 > 0 && k > 0 ? Math.max(0, Math.min(NC - 1, Math.floor(Math.log2(dot / (k * t0))) + 1)) : 0);
const ABORT = Symbol('not a form');
const GN = 64;

const alphaOf = (o) => (o && Number.isFinite(o.alpha) ? Math.max(0, Math.min(1, o.alpha)) : 1);
const emptyBox = () => ({ x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
const okBox = (b) => b.x1 >= b.x0 && b.y1 >= b.y0;
const grow = (a, b) => { if (b.x0 < a.x0) a.x0 = b.x0; if (b.y0 < a.y0) a.y0 = b.y0; if (b.x1 > a.x1) a.x1 = b.x1; if (b.y1 > a.y1) a.y1 = b.y1; };
/** Box b through matrix m → the box of its four corners. */
function boxThrough(b, m) {
  const o = emptyBox();
  for (let i = 0; i < 4; i++) {
    const x = i & 1 ? b.x1 : b.x0, y = i & 2 ? b.y1 : b.y0, X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5];
    if (X < o.x0) o.x0 = X; if (X > o.x1) o.x1 = X; if (Y < o.y0) o.y0 = Y; if (Y > o.y1) o.y1 = Y;
  }
  return o;
}
const cl = (v, n) => (v < 0 ? 0 : v >= n ? n - 1 : v | 0);

/**
 * A picture being built: draw-order runs of batches, in coordinates kept from `origin`. `ext` (bounds of what will come) lays the
 * coarse grid that says whether an opaque item lies over lines already in the run. The methods are walk.js's output (sink()).
 */
export class RunList {
  constructor({ origin = { x: 0, y: 0 }, ext = null, maxRuns = 256, lod = true, geo = false, under = geo, byLayer = false, layerIds = null, ordFrom = 0, groupFrom = 0, keep = false } = {}) {
    this.origin = origin; this.maxRuns = maxRuns;
    // PERF.28 byLayer (layerparts.js): every item says which object's layer it is (`ly`), and lines and fills are kept apart by layer, so the
    // picture can be shown without a layer that goes off. ly: the layer of the object walk.js is drawing (top); inner: layers that
    // cannot be left out that way (a block's content on a layer of its own, a picture); byName: per layer, its number, segments and keys.
    // Only with the card (geo): its records say whose they are, so the batches stay as they are without byLayer (glgeom.js tag, cutLayers).
    this.byLayer = !!byLayer && !!geo; this.ly = null; this.lyOf = null; this.markGroups = groupFrom; this.stood = new Set();
    this.layerIds = layerIds;   // (segments.js: the slices of one picture number their layers, groups and marks' groups as one)
    this.inner = this.byLayer ? new Set() : null; this.byName = this.byLayer ? new Map() : null;
    // byLayer: per group of lines (its `ord`), where each layer first drew into it and how many segments it put there, so a switch can
    // stack the groups that are left as a picture built without the layer would (layerparts.js). walls: groups that start after a hatch's
    // pattern, which stay above it
    this.drew = this.byLayer ? new Map() : null; this.drawn = 0; this.walls = new Set(); this.walled = new Set();
    this.geo = !!geo; this.pages = null;   // geo: batches as records for the card (glgeom.js); pages: where finish() laid them
    this.wantUnder = !!under; this.tix = null;   // under: runs say which earlier texts they lie over; tix: the boxes of the texts so far, by run (BoxIndex)
    this.tboxes = keep ? [] : null;   // keep: the boxes of the texts, and in each run those of what covers, for the slices after (segments.js)
    this.runs = []; this.run = null; this.points = [];
    // Only an opaque item that really lies over something drawn before it in the run splits it: the run keeps a coarse grid (GN × GN over
    // the extents) of the cells its lines and texts touch; a fill or mask whose box touches none of them joins the run (nothing it could
    // cover is in it). So a drawing whose hatches sit apart from the linework drawn before them stays one run.
    this.cells = new Uint8Array(GN * GN);
    this.gx0 = 0; this.gy0 = 0; this.gw = 1; this.gh = 1;
    this.t0 = 0; this.tTop = Infinity;   // level of detail: the smallest and the top size class (0 = none: every batch in the top class)
    if (ext && validBounds(ext)) {
      this.gx0 = ext.minX; this.gy0 = ext.minY; this.gw = Math.max(ext.maxX - ext.minX, 1e-9) / GN; this.gh = Math.max(ext.maxY - ext.minY, 1e-9) / GN;
      const D = Math.hypot(ext.maxX - ext.minX, ext.maxY - ext.minY);
      if (lod && D > 0 && Number.isFinite(D)) { this.tTop = D / 4; this.t0 = this.tTop / 2 ** (NC - 2); }
    }
    this.chunkNow = new Map();  // look → this run's open chunk of it { ord, n }
    this.pathNow = new Map();   // look/class → this run's batch of the look's open chunk
    this.ordSeq = ordFrom; this.lastFill = null; this.fillRuns = 0; this.seq = 0;
    this.box = emptyBox();      // (scratch)
    this.own = emptyBox();      // the box of its own lines and fills (not of the forms placed in it)
    this.segs = 0;              // segments it draws, placed forms included
    this.farR = 0;              // the widest form placed in it: how far a point of one is from that form's origin, in this list's units
    this.placed = 0; this.shx = false;
    this.stack = []; this.fx = { bm: null, cl: null }; this.special = 0;   // VX.6: blend modes and clipping masks (begin / end): the state a new run starts in, and how many runs only exist for it
    this.newRun();
  }

  /** byLayer, walk.js: what follows is drawn for a space's object on this layer (null: for none, a kept solid). */
  top(name) {
    if (name === this.ly) return;
    this.ly = name; this.lyOf = name === null ? null : this.byName.get(name) || null;
    if (name !== null && !this.lyOf) {
      const ids = this.layerIds;
      let id = ids ? ids.get(name) : this.byName.size;
      if (id === undefined) ids.set(name, id = ids.size);
      this.byName.set(name, this.lyOf = { id, segs: 0, keys: new Map() });
    }
  }
  /** byLayer, walk.js: something is drawn on this layer. */
  layer(name) { if (name !== this.ly) this.inner.add(name); }
  /** What a chunk of a look the card leaves to the canvas (`cv`) is kept under: per layer too, as a canvas path can't be cut. */
  keyOf(look) {
    const of = this.lyOf;
    if (!of) return look;
    let k = of.keys.get(look);   // (kept, so an object costs a look-up and no new string)
    if (k === undefined) of.keys.set(look, k = look + '\u0001' + this.ly);
    return k;
  }
  count(n) { this.segs += n; if (this.lyOf) this.lyOf.segs += n; }
  /** byLayer: the layer drawing now writes n segments into the group `ord`. */
  seen(ord, n = 0) {
    if (!this.drew) return;
    const id = this.lyOf ? this.lyOf.id : NO_LAYER;
    let m = this.drew.get(ord);
    if (!m) this.drew.set(ord, m = new Map());
    let s = m.get(id);
    if (!s) m.set(id, s = { at: ++this.drawn, n: 0 });
    s.n += n;
  }
  /** byLayer: what goes into batch p now is this layer's (cutLayers takes it out again by that). */
  tag(p) {
    if (!this.byName || p.cv) return;
    p.path.tag(this.lyOf ? this.lyOf.id : NO_LAYER);
    if (p.ly !== this.ly) p.ly = null;   // of several layers
  }

  /** VX.6: the objects that follow, up to the matching end(), are drawn in blend mode `spec.bm` and / or clipped to `spec.clip.loops` (rings in this list's
   *  coordinates). They go in runs of their own (the draw order stays: the run before and the run after are not merged), past maxRuns too. */
  begin(spec) {
    const f = this.fx;
    this.stack.push(f);
    this.fx = { bm: spec.bm || f.bm, cl: spec.clip ? [...(f.cl || []), spec.clip] : f.cl };
    this.fresh();
  }
  end() { if (!this.stack.length) return; this.fx = this.stack.pop(); this.fresh(); }
  /** A run in the current state: this one when it is still empty, else a new one. */
  fresh() {
    const r = this.run;
    if (r.top === -1 && !r.lines.length && !r.fills.size && !r.texts.length && !r.masks.length && !r.refs.length && !r.over.size) { r.bm = this.fx.bm; r.cl = this.fx.cl; return; }
    this.newRun();
    this.special++;
  }

  newRun() {
    const run = { lines: [], fills: new Map(), masks: [], over: new Map(), mboxes: [], texts: [], refs: [], marks: [], top: -1, fb: emptyBox(), lb: emptyBox(), seq: this.runs.length, under: null, bm: this.fx ? this.fx.bm : null, cl: this.fx ? this.fx.cl : null };
    this.run = run; this.runs.push(run); this.lastFill = null; this.cells.fill(0); this.pathNow.clear(); this.chunkNow.clear(); this.walled.clear();
    return run;
  }
  /** Mark the cells of box b (mark) or say whether any is marked. */
  touch(b, mark) {
    if (!(b.x1 >= b.x0) || !(b.y1 >= b.y0)) return false;
    const cells = this.cells;
    const i0 = cl(Math.floor((b.x0 - this.gx0) / this.gw), GN), i1 = cl(Math.floor((b.x1 - this.gx0) / this.gw), GN), j0 = cl(Math.floor((b.y0 - this.gy0) / this.gh), GN), j1 = cl(Math.floor((b.y1 - this.gy0) / this.gh), GN);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (mark) cells[j * GN + i] = 1; else if (cells[j * GN + i]) return true; }
    return false;
  }
  /** An item of category cat (0 fill, 1 lines, 2 text mask, 3 text) with box b is about to go in: the run it goes in. */
  at(cat, b = null) {
    let run = this.run;
    if ((cat === 0 || cat === 2) && cat < run.top && this.runs.length - this.special < this.maxRuns && (!b || this.touch(b, false))) run = this.newRun();
    if (cat > run.top) run.top = cat;
    if ((cat === 1 || cat === 3) && b) this.touch(b, true);
    if (b && okBox(b)) { if (cat === 0) grow(run.fb, b); else if (cat === 1) grow(run.lb, b); }
    return run;
  }
  /** What a batch is written into: a canvas path, or records for the card. */
  mk(fill, look = 0) { if (!this.geo) return new Path2D(); const p = new GeoPath(fill); p.look = look; return p; }
  /**
   * Something with box b (strokes `ps`, when given) goes into `run`: the earlier runs with a text it lies over join `run.under` (a
   * Set while the list is built). A long object's box touches much it does not cross, so its strokes are asked one by one.
   */
  covers(run, b, ps = null) {
    const t = this.tix;
    if (this.tboxes && okBox(b)) {   // (four numbers a box: every line of a big drawing is one)
      const cov = run.cov ||= [];
      if (!ps || ps.length < 2) cov.push(b.x0, b.y0, b.x1, b.y1);
      else { const q = {}; for (const p of ps) { strokeBox(p, q); cov.push(q.x0, q.y0, q.x1, q.y1); } }
    }
    if (!t || run.seq <= t.minSeq) return;
    if (!ps || ps.length < 2) { run.under = t.hits(b, run.seq, run.under); return; }
    if (t.hit(b, run.seq) < 0) return;
    const q = this.qbox ||= { x0: 0, y0: 0, x1: 0, y1: 0 };
    for (const p of ps) run.under = t.hits(strokeBox(p, q), run.seq, run.under);
  }
  /** The open chunk of a look in this run, with room for n more segments (a new one when it is full: PATH_SEGS). */
  chunkFor(look, n) {
    let vc = this.chunkNow.get(look);
    if (!vc || (vc.n > 0 && vc.n + n > PATH_SEGS)) { vc = { ord: ++this.ordSeq, n: 0 }; this.chunkNow.set(look, vc); if (this.walled.delete(look)) this.walls.add(vc.ord); }
    vc.n += n;
    return vc;
  }
  // one look per colour × lineweight (mm; below 0 = default) × alpha, drawn 1 px wide unless lineweights are shown; a Path2D per
  // chunk of it and size class (`d`: the diagonal of the box of what is about to go in). → the batch
  pathFor(c, lw = -3, o = null, n = 1, d = Infinity) {   // n: the segments about to go in
    const w = Number.isFinite(lw) && lw >= 0 ? lw : -3, a = alphaOf(o), ends = o && (o.cap || o.join) ? '|' + (o.cap || '') + (o.join || '') + (o.miter || '') : '';   // VX.8: an object's own caps and joins make a look of their own
    const cv = ends && this.geo && (o.cap === 'butt' || o.cap === 'square' || o.join === 'miter' || o.join === 'bevel');   // VX.8b: the card draws round ends and corners itself; any other is the canvas's
    const look = cv ? this.keyOf(c + '|' + w + '|' + a + ends) : c + '|' + w + '|' + a + ends;
    const cls = !(d < this.tTop) || a < 1 || !this.t0 ? NC - 1 : d < this.t0 ? 0 : Math.min(NC - 2, (Math.log2(d / this.t0) | 0) + 1), k = look + '/' + cls;
    const vc = this.chunkFor(look, n);
    let p = this.pathNow.get(k);
    if (!p || p.ord !== vc.ord) { p = { path: cv ? new Path2D() : this.mk(false, this.geo ? lookId(c, w, a) : 0), color: c, lw: w, alpha: a, n: 0, cls, look, ly: this.ly, ord: vc.ord, ...(ends ? { cap: o.cap, join: o.join, miter: o.miter } : {}), ...(cv ? { cv: true } : {}) }; this.run.lines.push(p); this.pathNow.set(k, p); }   // VX.8b: with the card, an object's own caps and joins stay a canvas path (`cv`): glpaint.js strokes it on the canvas, in its place in the order
    this.tag(p); this.seen(p.ord, n);
    p.n += n; this.count(n);
    return p;
  }
  /** The mark of an object of batch p (its class under the top one) with box b: on every level above its class, until a level has one in its cell. */
  mark(p, b) {
    const run = this.run, ox = this.origin.x, oy = this.origin.y, id = this.lyOf ? this.lyOf.id : NO_LAYER;
    const cx = (b.x0 + b.x1) / 2 - this.gx0, cy = (b.y0 + b.y1) / 2 - this.gy0;
    for (let L = p.cls + 1; L < NC; L++) {
      const g = this.t0 * 2 ** (L - 2), key = Math.max(0, Math.floor(cx / g)) * 4194304 + Math.max(0, Math.floor(cy / g));
      let lv = run.marks[L];
      if (!lv) lv = run.marks[L] = new Map();
      let m = lv.get(p.look);
      if (!m) { m = { seen: new Map(), groups: null, now: null }; lv.set(p.look, m); }   // seen: cell → the layer whose mark stands there
      const had = m.seen.get(key);
      let aside = -1, group = 0;
      if (had !== undefined) {
        if (had === id || !this.byName) return;
        // another layer's mark stands there: this layer's first is kept aside, for when that one goes
        group = (m.groups ||= new Map()).get(key);
        if (!group) m.groups.set(key, group = ++this.markGroups);   // the cell's kept-aside marks: cutLayers shows the first of them
        const mine = group * 1024 + id;   // (one set for all of them: a set a layer and cell was most of the build's garbage)
        if (this.stood.has(mine)) return;
        this.stood.add(mine);
        aside = m.now.path.n;
      } else {
        m.seen.set(key, id);
        if (!m.now || m.now.ord !== p.ord || m.now.n >= PATH_SEGS) { m.now = { path: this.mk(false, this.geo ? lookId(p.color, p.lw, p.alpha) : 0), color: p.color, lw: p.lw, alpha: p.alpha, n: 0, lvl: L, look: p.look, ly: this.ly, ord: p.ord }; run.lines.push(m.now); }
      }
      this.tag(m.now);
      const short = b.x1 - b.x0 + (b.y1 - b.y0) < g / 8;   // (nearly) a point: a quarter of a cell long (a stroke of no length may not show)
      m.now.path.moveTo(b.x0 - ox, b.y0 - oy); m.now.path.lineTo((short ? b.x0 + g / 4 : b.x1) - ox, b.y1 - oy);
      if (aside < 0) m.now.n++; else m.now.path.setAside(aside, had, group);
    }
  }
  fillFor(c, solid, o = null) {
    // nz: rings that add up (a wide polyline's bands, walk.js polyBands) — filled nonzero, so where they overlap nothing cancels
    const a = alphaOf(o), wipe = !!o?.wipe, nz = !!o?.nz, look = c + (solid ? '' : '~') + '|' + a + (wipe ? '|w' : '') + (nz ? '|nz' : '');
    // ORS.4 (draw order): fills come out in the objects' order — a new batch whenever the look changes (up to ORS_FILL_RUNS batches,
    // then batches of one look merge as before) — so a fill brought to the front really covers the fill behind it
    if (this.lastFill && this.lastFill.k === look) { this.tag(this.lastFill.p); return this.lastFill.p; }
    const fills = this.run.fills;
    let p = this.fillRuns < ORS_FILL_RUNS ? null : fills.get(look);
    if (!p) { p = { path: this.mk(true), color: c, solid, alpha: a, wipe, nz, ly: this.ly }; fills.set(this.fillRuns < ORS_FILL_RUNS ? look + '#' + this.fillRuns++ : look, p); }
    this.tag(p);
    this.lastFill = { k: look, p };
    return p;
  }
  ring(path, l) { const ox = this.origin.x, oy = this.origin.y; path.moveTo(l[0] - ox, l[1] - oy); for (let i = 2; i + 1 < l.length; i += 2) path.lineTo(l[i] - ox, l[i + 1] - oy); }
  boxOfPts(l, b = this.box) {
    b.x0 = b.y0 = Infinity; b.x1 = b.y1 = -Infinity;
    for (let i = 0; i + 1 < l.length; i += 2) { const x = l[i], y = l[i + 1]; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; }
    return b;
  }

  stroke(color, ps, lw, o) {
    const box = this.box;
    box.x0 = box.y0 = Infinity; box.x1 = box.y1 = -Infinity;
    for (const q of ps) {
      if (q.k === 'L') { box.x0 = Math.min(box.x0, q.x1, q.x2); box.x1 = Math.max(box.x1, q.x1, q.x2); box.y0 = Math.min(box.y0, q.y1, q.y2); box.y1 = Math.max(box.y1, q.y1, q.y2); }
      else { box.x0 = Math.min(box.x0, q.cx - q.r); box.x1 = Math.max(box.x1, q.cx + q.r); box.y0 = Math.min(box.y0, q.cy - q.r); box.y1 = Math.max(box.y1, q.cy + q.r); }
    }
    const run = this.at(1, box);
    // a hatch's pattern lines lie over the lines drawn before them: those of the other looks already in the run, where its box meets theirs
    const cover = !!o?.cover && okBox(run.lb) && box.x0 <= run.lb.x1 && box.x1 >= run.lb.x0 && box.y0 <= run.lb.y1 && box.y1 >= run.lb.y0;
    this.covers(run, box, ps);
    if (okBox(box)) grow(this.own, box);
    // A line drawn after a text mask and across its box lies over it, as AutoCAD draws it (a frame drawn round a masked label was hidden
    // by the label's own mask): it goes to the run's `over` lines, stroked after the masks.
    const up = run.mboxes.length > 0 && run.mboxes.some((m) => box.x0 <= m.x1 && box.x1 >= m.x0 && box.y0 <= m.y1 && box.y1 >= m.y0);
    let pb;
    if (up) {
      const w = Number.isFinite(lw) && lw >= 0 ? lw : -3, a = alphaOf(o), look = color + '|' + w + '|' + a;
      pb = run.over.get(look);
      if (!pb) run.over.set(look, pb = { path: this.mk(false, this.geo ? lookId(color, w, a) : 0), color, lw: w, alpha: a, n: 0, look, over: true, ly: this.ly, ord: ++this.ordSeq });
      this.tag(pb); this.seen(pb.ord);
      pb.n += ps.length; this.count(ps.length);
    } else {
      pb = this.pathFor(color, lw, o, ps.length, Math.hypot(box.x1 - box.x0, box.y1 - box.y0));
      if (pb.cls < NC - 1 && okBox(box)) this.mark(pb, box);
      // ...so a line of another look that comes after it starts a new batch, stroked after the pattern, not the open one stroked before it
      // (a table's row lines over a dense near-white hatch went under it: every black line joined the run's first black batch)
      if (cover) for (const k of [...this.chunkNow.keys()]) if (k !== pb.look) { this.chunkNow.delete(k); this.walled.add(k); }
    }
    const p = pb.path, ox = this.origin.x, oy = this.origin.y;
    let lx = Infinity, ly = Infinity;   // (NaN would fail every comparison and skip the first moveTo)
    for (const q of ps) {
      if (q.k === 'L') {
        if (Math.abs(q.x1 - lx) > 1e-12 || Math.abs(q.y1 - ly) > 1e-12) p.moveTo(q.x1 - ox, q.y1 - oy);
        p.lineTo(q.x2 - ox, q.y2 - oy); lx = q.x2; ly = q.y2;
      } else {
        const sx = q.cx + q.r * Math.cos(q.rev ? q.a1 : q.a0), sy = q.cy + q.r * Math.sin(q.rev ? q.a1 : q.a0);
        if (Math.abs(sx - lx) > 1e-9 || Math.abs(sy - ly) > 1e-9) p.moveTo(sx - ox, sy - oy);
        if (q.rev) p.arc(q.cx - ox, q.cy - oy, q.r, q.a1, q.a0, true);
        else p.arc(q.cx - ox, q.cy - oy, q.r, q.a0, q.a1, false);
        const ea = q.rev ? q.a0 : q.a1;
        lx = q.cx + q.r * Math.cos(ea); ly = q.cy + q.r * Math.sin(ea);
      }
    }
  }
  /** sg-2323 (acis-plan.js): a kept solid's or mesh's plan lines, one path per colour × lineweight, no objects made. */
  segs2(color, sg, mm, lw, o) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const a = mm ? mm[0] : 1, b = mm ? mm[1] : 0, c = mm ? mm[2] : 0, d = mm ? mm[3] : 1, e = mm ? mm[4] : 0, f = mm ? mm[5] : 0;
    const ox = this.origin.x, oy = this.origin.y;
    let p = null;
    for (let i = 0; i + 3 < sg.length; i += 4) {
      if (i % (4 * PATH_SEGS) === 0) p = this.pathFor(color, lw, o, Math.min(PATH_SEGS, (sg.length - i) >> 2)).path;
      const ax = a * sg[i] + c * sg[i + 1] + e, ay = b * sg[i] + d * sg[i + 1] + f, bx = a * sg[i + 2] + c * sg[i + 3] + e, by = b * sg[i + 2] + d * sg[i + 3] + f;
      if (ax < x0) x0 = ax; if (bx < x0) x0 = bx; if (ax > x1) x1 = ax; if (bx > x1) x1 = bx;
      if (ay < y0) y0 = ay; if (by < y0) y0 = by; if (ay > y1) y1 = ay; if (by > y1) y1 = by;
      p.moveTo(ax - ox, ay - oy); p.lineTo(bx - ox, by - oy);
    }
    const box = this.box;
    box.x0 = x0; box.y0 = y0; box.x1 = x1; box.y1 = y1;
    this.covers(this.at(1, box), box);
    if (okBox(box)) grow(this.own, box);
  }
  fill(color, loops, solid, o) {
    const fb = emptyBox();
    let n = 0;
    for (const l of loops) { grow(fb, this.boxOfPts(l)); n += l.length >> 1; }
    const run = this.at(0, fb);
    this.covers(run, fb);
    if (okBox(fb)) grow(this.own, fb);
    if (!solid) { this.touch(fb, true); if (okBox(fb)) grow(run.lb, fb); }   // its outline is linework too
    const f = this.fillFor(color, solid, o);
    for (const l of (o?.nz ? loops : nonzeroLoops(loops))) this.ring(f.path, l);   // every fill non-zero (geom.js nonzeroLoops): objects that overlap add up; no closePath: a fill closes each ring itself, and Chromium's closePath cost ~20 µs a ring (1.5 s of a 6 s open)
    if (!solid) { const pb = this.pathFor(color, -3, o, n, Math.hypot(fb.x1 - fb.x0, fb.y1 - fb.y0)); for (const l of loops) this.ring(pb.path, l); if (pb.cls < NC - 1 && okBox(fb)) this.mark(pb, fb); }   // patterned: tone plus outline
    else this.count(n);
  }
  /** ORS.7 (hatch-gradient.js): a fill batch of its own, in the objects' order. */
  gradient(g, o) {
    const gb = emptyBox();
    for (const l of g.loops) grow(gb, this.boxOfPts(l));
    const run = this.at(0, gb);
    this.covers(run, gb);
    if (okBox(gb)) grow(this.own, gb);
    const path = new Path2D(); for (const l of nonzeroLoops(g.loops)) this.ring(path, l);
    run.fills.set('grad#' + run.fills.size + '#' + ++this.seq, { path, grad: shiftFill(g, this.origin.x, this.origin.y), alpha: alphaOf(o), ly: this.ly }); this.lastFill = null;
  }
  text(color, e, o) { this.textAt(color, e, alphaOf(o)); }
  textAt(color, e, alpha) {
    const r = Math.max(1, String(e.s ?? '').length) * (e.h || 1) * 1.2 + (e.ww || 0);
    const b = { x0: e.x - r, y0: e.y - r, x1: e.x + r, y1: e.y + r }, run = this.at(3, b);
    run.texts.push({ e, color, alpha, ly: this.ly });
    if (this.wantUnder) {
      // for `under`, the text's box along its own direction (the square above is as tall as the text is long, and touches much the
      // text is nowhere near): its longest line either way from where it is put (whatever its alignment), its lines above and below
      const s = String(e.s ?? ''), h = e.h || 1, rows = s.split('\n');
      let longest = 1; for (const l of rows) if (l.length > longest) longest = l.length;
      const wrap = e.ww > 0 ? Math.ceil(longest * h / e.ww) : 0;
      const along = Math.min(r, (longest + 2) * h * 1.2 * Math.max(1, e.wf || 1) + (e.ww || 0)), across = Math.min(r, ((rows.length + wrap) * 1.7 + 1) * h);
      const c = Math.abs(Math.cos(e.rot || 0)), sn = Math.abs(Math.sin(e.rot || 0)), bw = c * along + sn * across, bh = sn * along + c * across;
      const box = { x0: e.x - bw, y0: e.y - bh, x1: e.x + bw, y1: e.y + bh };
      (this.tix ||= new BoxIndex(this.gx0, this.gy0, this.gw * GN, this.gh * GN, GN)).add(box, run.seq);
      this.tboxes?.push({ ...box, seq: run.seq });
    }
  }
  point(color, x, y) { this.points.push({ x, y, color, ly: this.ly }); }
  /** WL.8: a text's background, over the lines and under the text. */
  mask(color, loop, o) { const b = { ...this.boxOfPts(loop) }, run = this.at(2, b); this.covers(run, b); run.masks.push({ color, loop, wipe: !!o?.wipe, ly: this.ly }); run.mboxes.push(b); }

  /**
   * A form placed through m (the block's own coordinates → this list's; `s` its scale). Each run of the form goes into a run of this
   * list, in order: its fills among the fills (an item { form, j, m, s, b }), its lines among the lines (pieces { item, a, b, ord,
   * look, n }: the form run's lines[a..b), one chunk of it; the item also in `refs`), its texts and points through m into this
   * list's. `m` of the item takes the form's kept coordinates to this list's kept ones (both origins folded in); `b` is the form
   * run's box there, for culling.
   */
  place(form, m, s) {
    const o = this.origin, fo = form.origin;
    const mr = [m[0], m[1], m[2], m[3], m[0] * fo.x + m[2] * fo.y + m[4] - o.x, m[1] * fo.x + m[3] * fo.y + m[5] - o.y];
    for (let j = 0; j < form.runs.length; j++) {
      const fr = form.runs[j];
      if (j && this.runs.length - this.special < this.maxRuns) this.newRun();   // the order inside the block
      const item = { form, j, m: mr, s, b: fr.box ? boxThrough(fr.box, mr) : null, ly: this.ly };
      if (fr.fb && item.b) { const fbx = boxThrough(fr.fb, m), frun = this.at(0, fbx); this.covers(frun, fbx); frun.fills.set('ref#' + ++this.seq, item); this.lastFill = null; }
      if (fr.lb && item.b) {
        // chunk by chunk, as its lines would have joined this run's batches, expanded: the first chunk of a look goes into the run's
        // open chunk of that look when most of it would have fitted there, every other one is a new chunk; and afterwards the look's
        // open chunk is as full as it would have been (so the lines that follow start their chunks where they did)
        const lbx = boxThrough(fr.lb, m), run = this.at(1, lbx), L = fr.lines, met = new Map();   // look → { c: its open chunk's count before, T: placed so far, ord, old }
        this.covers(run, lbx);
        run.refs.push(item);
        for (let a = 0, b; a < L.length; a = b) {
          const look = L[a].look;
          let n = 0, st = met.get(look), ord;
          for (b = a; b < L.length && L[b].ord === L[a].ord; b++) if (L[b].lvl === undefined) n += L[b].n;
          if (!st) {
            const open = this.chunkNow.get(look), room = open ? PATH_SEGS - open.n : 0;
            ord = open && (n <= room || room >= n / 2) ? open.ord : ++this.ordSeq;
            met.set(look, st = { c: open ? open.n : 0, T: 0, ord, old: open ? open.ord : 0 });
          } else ord = ++this.ordSeq;
          st.T += n; st.ord = ord;
          run.lines.push({ item, a, b, ord, look, n, ly: this.ly }); this.seen(ord, n);
        }
        for (const [look, st] of met) {
          const all = st.c + st.T, over = all > PATH_SEGS;
          const full = over && st.ord === st.old, ord = full ? ++this.ordSeq : st.ord;
          if (full) this.seen(ord);   // (a group's place among the others is where it was opened)
          this.chunkNow.set(look, { ord, n: over ? ((all - 1) % PATH_SEGS) + 1 : all });
        }
      }
      for (const t of fr.texts) this.textAt(t.color, txEntity(t.e, m), t.alpha);
    }
    for (const p of form.points) { const q = mApply(m, p); this.points.push({ x: q.x, y: q.y, color: p.color, ly: this.ly }); }
    this.count(form.segs); this.placed++;
    if (form.farR * s > this.farR) this.farR = form.farR * s;
  }

  /** walk.js's output for this list. */
  sink() {
    return {
      stroke: (c, ps, lw, o) => this.stroke(c, ps, lw, o), segs: (c, sg, mm, lw, o) => this.segs2(c, sg, mm, lw, o), fill: (c, l, s, o) => this.fill(c, l, s, o),
      gradient: (g, o) => this.gradient(g, o), text: (c, e, o) => this.text(c, e, o), point: (c, x, y) => this.point(c, x, y), mask: (c, l, o) => this.mask(c, l, o),
      begin: (spec) => this.begin(spec), end: () => this.end(),
      ...(this.byLayer ? { top: (n) => this.top(n), layer: (n) => this.layer(n) } : {}),
    };
  }
  /**
   * The runs that hold anything, as view.js draws them: { lines, paths, fills, masks, texts, refs, fb, lb }. `lines`: what is stroked,
   * in order — a batch { path, color, lw, alpha, n, cls, look, ord }, a mark batch { …, lvl } (drawn at level lvl only) or a piece
   * { item, a, b, ord, look, n }; `paths`: its batches alone; `refs`: the items placed in it; fb, lb: the boxes of its fills and
   * lines, or null.
   */
  finish() {
    const runs = this.runs.filter((r) => r.lines.length || r.fills.size || r.masks.length || r.over.size || r.texts.length)
      .map((r) => {
        const lines = r.lines.sort((a, b) => a.ord - b.ord);
        return { lines, paths: lines.filter((e) => e.cls !== undefined), fills: [...r.fills.values()], masks: r.masks, over: [...r.over.values()], texts: r.texts, refs: r.refs, fb: okBox(r.fb) ? r.fb : null, lb: okBox(r.lb) ? r.lb : null,
          seq: r.seq, ...(r.cov ? { cov: r.cov } : {}), under: r.under ? [...r.under].sort((a, b) => a - b) : null, ...(r.bm ? { bm: r.bm } : {}), ...(r.cl ? { cl: r.cl } : {}) };   // under: the earlier runs (their seq) with a text that something of this run lies over
      });
    const tail = runs[runs.length - 1];
    if (tail && (tail.bm || tail.cl)) runs.push({ lines: [], paths: [], fills: [], masks: [], over: [], texts: [], refs: [], fb: null, lb: null, seq: tail.seq + 1, under: null });   // VX.6: the last run draws the points and what is screen-fixed: never blended or clipped
    if (this.geo) this.pack(runs);
    return runs;
  }
  /** geo: every batch's records end to end in pages (glgeom.js packGeo), in the order they are drawn; a batch gets its place `g` and gives its own copy up. */
  pack(runs) {
    const items = [], ox = this.origin.x, oy = this.origin.y;
    for (const r of runs) {
      for (const f of r.fills) if (!f.form && !f.grad) items.push(f);
      for (const e of r.lines) if (!e.item && !e.cv) items.push(e);   // (a `cv` batch keeps its canvas path: VX.8b)
      for (const m of r.masks) {   // a text mask: one ring, kept from the origin like the rest
        const p = new GeoPath(true), l = m.loop;
        p.moveTo(l[0] - ox, l[1] - oy); for (let i = 2; i + 1 < l.length; i += 2) p.lineTo(l[i] - ox, l[i + 1] - oy);
        m.path = p; items.push(m);
      }
      for (const e of r.over) items.push(e);
    }
    this.pages = packGeo(items);
    for (const it of items) it.path = null;
  }
}

/** A finished RunList as a form: its runs with what a placement and a redraw need (box, main look, segment count). */
function makeForm(list, name) {
  const runs = list.finish(), o = list.origin;
  for (const r of runs) {
    const b = emptyBox();
    if (r.fb) grow(b, r.fb);
    if (r.lb) grow(b, r.lb);
    r.box = okBox(b) ? { x0: b.x0 - o.x, y0: b.y0 - o.y, x1: b.x1 - o.x, y1: b.y1 - o.y } : null;
    // the look a reference too small to draw is shown in: that of most of its lines, else of its first fill
    let look = null, n = 0, most = 0;
    for (const p of r.paths) { n += p.n; if (p.n > most) { most = p.n; look = p; } }
    for (const it of r.refs) { const c = it.form.runs[it.j]; n += c.n; if (c.n > most && c.look) { most = c.n; look = c.look; } }
    const f = r.fills.find((x) => !x.form && !x.grad) || null;
    r.n = n;
    r.look = look ? { color: look.color, lw: look.lw, alpha: look.alpha } : f ? { color: f.color, lw: -3, alpha: f.alpha } : null;
  }
  const own = list.own;
  const ownR = okBox(own) ? Math.max(Math.hypot(own.x0 - o.x, own.y0 - o.y), Math.hypot(own.x1 - o.x, own.y0 - o.y), Math.hypot(own.x0 - o.x, own.y1 - o.y), Math.hypot(own.x1 - o.x, own.y1 - o.y)) : 0;
  return { name, origin: o, runs, points: list.points, segs: list.segs, farR: Math.max(ownR, list.farR), shx: list.shx, placed: list.placed, t0: list.t0, pages: list.pages };
}

/** What a viewport changes besides which layers show (walk.js frozenSet): its layer and class overrides. */
const ctxOf = (f) => (!f ? '' : (f.ovr ? '\u0001' + JSON.stringify([...f.ovr].sort((a, b) => (a[0] < b[0] ? -1 : 1))) : '') + (f.vpc ? '\u0002' + JSON.stringify(f.vpc) : '') + (f.hid ? '\u0007' + [...f.hid].sort().join(',') : ''));

/**
 * Does a reference draw dashes? Then a viewport that cuts the model's dashes to their size on paper (PSLTSCALE, walk.js vpLtScale:
 * the set's `lts`) needs a form of its own for it; every other block keeps one form for all viewports. Asked per block (and the
 * blocks inside it) once per store: an object's own linetype, or its layer's, has a pattern.
 */
function drawsDashes(S, info) {
  const doc = S.doc, st = S.store;
  if (!st.pats) { st.pats = new Map(); st.layerPat = new Map([...doc.layers.values()].map((l) => [l.name, !!patternOf(doc, l.linetype)])); st.blockPat = new Map(); }
  const pat = (n) => { let r = st.pats.get(n); if (r === undefined) st.pats.set(n, (r = !!patternOf(doc, n))); return r; };
  const body = (name, depth) => {
    let r = st.blockPat.get(name);
    if (r !== undefined) return r;
    st.blockPat.set(name, false);   // a block that holds itself
    r = false;
    for (const e of doc.blocks.get(name)?.entities || []) {
      if (e.lt === undefined || e.lt === null ? st.layerPat.get(e.layer) === true : pat(e.lt)) { r = true; break; }
      if (e.type === 'insert' && depth < 16 && body(e.block, depth + 1)) { r = true; break; }
    }
    st.blockPat.set(name, r);
    return r;
  };
  return pat(info.inner.lt) || st.layerPat.get(info.layer) === true || body(info.name, 0);
}

/** The forms of the drawings a view shows. */
export class BlockForms {
  constructor() { this.byBlocks = new WeakMap(); }   // a drawing's `blocks` table (it moves with the drawing in doc.swapContent) → { key, forms }
  store(doc) {
    const key = (Number.isFinite(doc.defsVersion) ? doc.defsVersion : 'v' + doc.version) + ':' + (doc.pictureVersion || 0);
    let s = this.byBlocks.get(doc.blocks);
    if (!s || s.key !== key) { s = { key, forms: new Map() }; this.byBlocks.set(doc.blocks, s); }
    return s;
  }
  drop(doc = null) { if (doc) this.byBlocks.delete(doc.blocks); else this.byBlocks = new WeakMap(); }
  /** One build of a picture of `doc` as a viewport with `frozen` shows it → { take(info, list): walk.js's `share` for a RunList, stats }.
   *  `lod` false: forms without size classes and marks; `why(reason, block name)`: told of every reference not placed (diagnostics). */
  session(doc, frozen = null, { lod = true, why = null, geo = false } = {}) {   // geo: forms for the card (records, not canvas paths)
    const S = { doc, store: this.store(doc), ctx: ctxOf(frozen) + (lod ? '' : '\u0003') + (geo ? '\u0007' : ''), lts: frozen && frozen.lts > 0 ? frozen.lts : 0, lod, geo: !!geo, building: new Set(), stats: { placed: 0, built: 0, kept: 0, flat: 0 }, why };
    return { stats: S.stats, take: (info, list) => this.take(S, info, list) };
  }
  /** → true when the reference was placed as a form (a generator: a body not yet built is walked here, in slices). */
  *take(S, info, list) {
    const blk = S.doc.blocks.get(info.name), m = info.m;
    if (!blk || blk.bp || info.bp || !m) { S.why?.('bp', info.name); return false; }
    const sx = Math.hypot(m[0], m[1]), sy = Math.hypot(m[2], m[3]);
    if (!(sx > 0) || !Number.isFinite(sx) || Math.abs(sx - sy) > 1e-9 * sx || Math.abs(m[0] * m[2] + m[1] * m[3]) > 1e-9 * sx * sx) { S.why?.('scale', info.name); return false; }
    const key = info.name + '\u0000' + info.color + '\u0000' + info.layer + '\u0000' + info.inner.lt + '\u0000' + info.inner.lw + '\u0000' + info.inner.tr + '\u0000' + S.ctx + (S.lts && drawsDashes(S, info) ? '\u0006' + S.lts : '');
    let vars = S.store.forms.get(key), v = null;
    if (vars) for (const c of vars) { let same = true; for (const [name, r] of c.vis) if (info.shown(name) !== r) { same = false; break; } if (same) { v = c; break; } }
    if (v) { info.asked?.(v.vis); if (v.form) S.stats.kept++; }
    else {
      if (S.building.has(key)) return false;   // a block that holds itself
      S.building.add(key);
      try { v = yield* this.build(S, info, blk); } finally { S.building.delete(key); }
      if (!vars) S.store.forms.set(key, vars = []);
      vars.push(v);
      if (v.form) S.stats.built++;
    }
    if (!v.form || (v.form.shx && m[0] * m[3] - m[1] * m[2] < 0)) { S.stats.flat++; S.why?.(v.form ? 'mirror' : v.why, info.name); return false; }
    list.place(v.form, m, sx);
    if (list.byLayer) for (const name of v.vis.keys()) list.layer(name);   // PERF.28: the layers its body asked about are drawn inside it
    S.stats.placed++;
    return true;
  }
  *build(S, info, blk) {
    const ext = blockExtents(blk, S.doc.blocks), ok = ext && validBounds(ext);
    const list = new RunList({ origin: ok ? { x: (ext.minX + ext.maxX) / 2, y: (ext.minY + ext.maxY) / 2 } : { x: 0, y: 0 }, ext: ok ? ext : null, maxRuns: FORM_RUNS, lod: S.lod, geo: S.geo, under: false });   // (a form's texts go into the picture's runs: place())
    const vis = new Map(), no = () => { throw ABORT; };
    const sink = {
      stroke: (c, ps, lw, o) => list.stroke(c, ps, lw, o), fill: (c, l, s, o) => list.fill(c, l, s, o), text: (c, e, o) => list.text(c, e, o), point: (c, x, y) => list.point(c, x, y),
      glyphs: () => { list.shx = true; }, share: (i2) => this.take(S, i2, list),
      gradient: no, mask: no, picture: no, pdf: no, viewport: no, infinite: no,
    };
    try { yield* info.run(sink, null, vis); } catch (err) { if (err !== ABORT) throw err; return { vis, form: null, why: 'content' }; }
    const form = makeForm(list, info.name);
    // worth a draw call of its own per batch and reference? (a symbol of a few lines and many small hatches is not: expanded, its
    // lines and fills join the picture's batches)
    let calls = 0;
    for (const r of form.runs) calls += new Set(r.paths.map((b) => b.ord)).size + r.fills.length;   // (its chunks: what one batch was)
    return form.segs >= MIN_SEGS && form.segs >= SEGS_PER_CALL * calls ? { vis, form } : { vis, form: null, why: 'small' };
  }
}

/**
 * Draws placed forms on a canvas. `o` = { ink(colour) → CSS colour, bg, lw(mm) → the stroke's width in CSS px, d (device px per
 * CSS px), clip { x0, y0, x1, y1 } (device px: what is outside is not drawn), dot (REF_DOT_PX), lod (false: all in full) }. The caller sets lineJoin / lineCap
 * and puts its own transform back afterwards.
 */
export class RefPainter {
  constructor(ctx, o) {
    this.ctx = ctx; this.ink = o.ink; this.bg = o.bg; this.lw = o.lw; this.d = o.d;
    this.cx0 = o.clip.x0; this.cy0 = o.clip.y0; this.cx1 = o.clip.x1; this.cy1 = o.clip.y1;
    const dot = o.lod === false ? 0 : o.dot ?? REF_DOT_PX;   // device px
    this.dot = dot;
    this.dot2 = dot * dot;
    this.dots = new Map();   // look → { path (device px), look, at }: the references too small to draw, one stroke each (and per half pixel)
    this.drawn = 0; this.culled = 0; this.small = 0;
    this.B = [0, 0, 0, 0];
  }
  /** The item's box on the canvas (into this.B) → 0 off the canvas, 1 too small to draw, 2 to draw. */
  see(it, P) {
    const b = it.b, B = this.B;
    let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
    for (let i = 0; i < 4; i++) {
      const x = i & 1 ? b.x1 : b.x0, y = i & 2 ? b.y1 : b.y0, X = P[0] * x + P[2] * y + P[4], Y = P[1] * x + P[3] * y + P[5];
      if (X < X0) X0 = X; if (X > X1) X1 = X; if (Y < Y0) Y0 = Y; if (Y > Y1) Y1 = Y;
    }
    if (!(X1 >= this.cx0 && X0 <= this.cx1 && Y1 >= this.cy0 && Y0 <= this.cy1)) { this.culled++; return 0; }
    B[0] = X0; B[1] = Y0; B[2] = X1; B[3] = Y1;
    const w = X1 - X0, h = Y1 - Y0;
    if (w * w + h * h < this.dot2) { this.small++; return 1; }
    return 2;
  }
  /** The fills of a placed form: `it` an item of a run's fills, P the matrix of the list it is in (its kept coordinates → device px). */
  fills(it, P) {
    const fr = it.form.runs[it.j], ctx = this.ctx, see = this.see(it, P);
    if (see < 2) {
      if (see === 1 && !fr.lb && fr.look) {   // only fills, too small: its box in its colour (one with lines gets its stroke in lines())
        const B = this.B;
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = SOLID_ALPHA * fr.look.alpha; ctx.fillStyle = this.ink(fr.look.color);
        ctx.fillRect(B[0], B[1], Math.max(B[2] - B[0], this.d), Math.max(B[3] - B[1], this.d));
      }
      return;
    }
    const m = it.m, M = [P[0] * m[0] + P[2] * m[1], P[1] * m[0] + P[3] * m[1], P[0] * m[2] + P[2] * m[3], P[1] * m[2] + P[3] * m[3], P[0] * m[4] + P[2] * m[5] + P[4], P[1] * m[4] + P[3] * m[5] + P[5]];
    let set = false;
    for (const f of fr.fills) {
      if (f.form) { this.fills(f, M); set = false; continue; }
      if (!set) { ctx.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]); set = true; }
      ctx.fillStyle = f.wipe ? this.bg : this.ink(f.color);
      ctx.globalAlpha = (f.wipe || f.solid ? SOLID_ALPHA : 0.18) * (f.alpha ?? 1);
      ctx.fill(f.path, 'nonzero');
    }
  }
  /** A piece of a placed form's lines (an entry of a run's `lines`); P as for fills, k = device px per unit of the list it is in. */
  piece(pc, P, k) {
    const it = pc.item, fr = it.form.runs[it.j], ctx = this.ctx, see = this.see(it, P);
    if (see < 2) { if (see === 1 && fr.look) this.addDot(fr.look); return; }
    const m = it.m, M = [P[0] * m[0] + P[2] * m[1], P[1] * m[0] + P[3] * m[1], P[0] * m[2] + P[2] * m[3], P[1] * m[2] + P[3] * m[3], P[0] * m[4] + P[2] * m[5] + P[4], P[1] * m[4] + P[3] * m[5] + P[5]];
    const kk = k * it.s, L = this.dot ? lodLevel(it.form.t0, kk, this.dot) : 0, lines = fr.lines;
    let set = false;
    for (let i = pc.a; i < pc.b; i++) {
      const e = lines[i];
      if (e.item) { this.piece(e, M, kk); set = false; continue; }
      const mark = e.lvl !== undefined;
      if (mark ? e.lvl !== L : e.cls < L) continue;   // under a pixel at this zoom: its marks stand for it
      if (!set) { ctx.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]); set = true; }
      ctx.globalAlpha = e.alpha ?? 1;
      ctx.strokeStyle = this.ink(e.color);
      ctx.lineWidth = this.lw(e.lw, e.color) * this.d / kk;   // in pixels, whatever the reference's scale
      ctx.stroke(e.path);
      this.drawn++;
    }
  }
  addDot(look) {
    const key = look.color + '|' + look.lw + '|' + look.alpha, B = this.B;
    let e = this.dots.get(key);
    if (!e) { e = { path: new Path2D(), look, at: new Set() }; this.dots.set(key, e); }
    const cell = Math.round(B[0] * 2) * 131072 + Math.round(B[1] * 2);
    if (e.at.has(cell)) return;
    e.at.add(cell);
    e.path.moveTo(B[0], B[1]); e.path.lineTo(B[2] - B[0] + (B[3] - B[1]) < 0.25 ? B[0] + 0.25 : B[2], B[3]);   // (never of no length)
  }
  /** The strokes of the references too small to draw, gathered since the last call. */
  flush() {
    if (!this.dots.size) return;
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const { path, look } of this.dots.values()) {
      ctx.globalAlpha = look.alpha ?? 1;
      ctx.strokeStyle = this.ink(look.color);
      ctx.lineWidth = this.lw(look.lw, look.color) * this.d;
      ctx.stroke(path);
    }
    this.dots.clear();
  }
}
