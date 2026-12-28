/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — plot internals; nothing here is read by a person. */
/**
 * plotblocks.js — write a block definition once and place each insert by reference (0.12 ORS2.12). DOM-free; plot.js uses it.
 *
 * walk.js offers each insert to `out.share(info)` (see the ORS2.12 line in walk.js `parts`). A plot's output answers true when it
 * placed the insert by reference; false means "flatten it as before". Nothing else in walk.js changes: the body is walked by
 * walk.js itself (same colour, layer, lineweight, dash and class rules), into a collector, in the block's own coordinates
 * scaled by the insert's uniform scale k (so a form's coordinates are paper millimetres at that scale and its line widths are
 * the real widths: no width arithmetic at placement).
 *
 * THE RULE (what is shared and what is flattened):
 *   shared     an insert whose block is placed at least `min` times (top-level inserts of that view), whose total matrix is a
 *              similarity (uniform scale, any rotation, mirror), and whose body is only strokes, points and text.
 *              One form per (block, visibility state, the insert's resolved colour, layer, lineweight, linetype, transparency,
 *              scale k, view's frozen layers). Inserts that agree on all of that share one form object; the placement is a
 *              rigid matrix. Attributes are drawn flat by walk.js (they differ per insert).
 *   flattened  non-uniform scale (a line width would scale unevenly); a body with a fill, hatch, gradient, text mask, picture,
 *              PDF underlay, or construction line (painting order against the loose linework would change); a body with text
 *              under a mirror (text stays readable when mirrored, a form would mirror its glyphs); a clipped insert; an insert
 *              inside another insert (it becomes part of the outer form's picture); a faded reference-edit or locked-layer draw.
 *   Differences in colour, layer, lineweight, linetype or transparency never flatten: they make another form.
 * Painting order: the forms of a view are painted after its loose strokes and before its masks, points and text.
 */
import { mSimilar, textCorners } from './geom.js';

export const ABORT = Symbol('not shareable');

/** Top-level inserts per block name in a list of entities. */
export function countBlocks(entities) {
  const n = new Map();
  for (const e of entities) if (e && e.type === 'insert' && e.block) n.set(e.block, (n.get(e.block) || 0) + 1);
  return n;
}

export class BlockForms {
  /** counts = countBlocks(...) of everything the list will draw; min = fewest placements that earn a form. */
  constructor(counts, { min = 2 } = {}) {
    this.counts = counts; this.min = min;
    this.list = [];                   // the forms, by id
    this.byKey = new Map();
    this.bad = new Set();             // block|state|view keys whose body cannot be a form
    this.stats = { placed: 0, forms: 0, flat: 0, why: {} };
  }
  flat(why, name) { if ((this.counts.get(name) || 0) < 2) return false; this.stats.flat++; this.stats.why[why] = (this.stats.why[why] || 0) + 1; return false; }   // (a block placed once had nothing to share: PUBLISH makes forms of those too, MW.1343, and says nothing when it cannot)
  /**
   * info = walk.js's share argument { name, body, bp, m, color, layer, inner, run }; view = { fk (frozen key), make() → collector };
   * refs = the view's reference list. → true when placed. A generator (walk.js runs it with yield*): a big block's body is walked in
   * slices without holding the page (a block of 100,000 objects held the plot preview for 8 s).
   */
  *place(info, view, refs) {
    if ((this.counts.get(info.name) || 0) < this.min) return false;
    const sim = mSimilar(info.m);
    if (!sim || !(sim.s > 1e-12) || !Number.isFinite(sim.s)) return this.flat('scale', info.name);
    const base = info.name + '|' + (info.bp ? JSON.stringify(info.bp) : '') + '|' + view.fk;
    if (this.bad.has(base)) return this.flat('content', info.name);
    const k = sim.s;
    const key = base + '|' + info.color + '|' + info.layer + '|' + info.inner.lt + '|' + info.inner.lw + '|' + info.inner.tr + '|' + k.toPrecision(8);
    let f = this.byKey.get(key);
    if (!f) {
      const col = view.make();
      try { yield* info.run(col.out, [k, 0, 0, k, 0, 0]); } catch (err) { if (err !== ABORT) throw err; this.bad.add(base); return this.flat('content', info.name); }
      const d = col.data();
      f = { id: this.list.length, name: info.name, k, uses: 0, ...d };
      this.list.push(f); this.byKey.set(key, f); this.stats.forms++;
      if (!f.strokes.length && !f.points.length && !f.texts.length) f.empty = true;
      f.bbox = boundsOf(f);
    }
    if (f.texts.length && sim.flip) return this.flat('mirror', info.name);
    const m = info.m;
    refs.push({ form: f.id, m: [m[0] / k, m[1] / k, m[2] / k, m[3] / k, m[4], m[5]] });
    f.uses++; this.stats.placed++;
    return true;
  }
}

/** A form's extent [x0, y0, x1, y1] in its own (paper millimetre) coordinates, with a margin for line width. A readers clips to this box, so it must hold everything. */
function boundsOf(f) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const at = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  for (const g of f.strokes) for (const q of g.prims) { if (q.k === 'L') { at(q.x1, q.y1); at(q.x2, q.y2); } else { at(q.cx - q.r, q.cy - q.r); at(q.cx + q.r, q.cy + q.r); } }
  for (const p of f.points) at(p.x, p.y);
  for (const t of f.texts) { at(t.e.x, t.e.y); for (const c of textCorners(t.e)) at(c.x, c.y); const r = t.e.h * 2; at(t.e.x - r, t.e.y - r); at(t.e.x + r, t.e.y + r); }
  if (!(x0 <= x1)) return [0, 0, 1, 1];
  const m = 2 + 0.5 * Math.max(0, ...f.strokes.map((g) => g.lw));
  return [x0 - m, y0 - m, x1 + m, y1 + m];
}
