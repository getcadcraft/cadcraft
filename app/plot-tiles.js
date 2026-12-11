/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plot-tiles.js (MW.61): a drawing plotted at full size over several pages. DOM-free; the plot dialog and the tests use it.
 * The grid, the marks and their limits are in plot-tile-grid.js (shared with PartCraft); this file turns a drawing into pages.
 *
 *   tileGrid(area, paper, { overlap, skipEmpty, items })  → { cols, rows, pages, kept, xs, ys, ... }  the page grid
 *   tilePlan(doc, opts)                                  the area at its scale, the grid, whether it is too big
 *   tileSheets(doc, plan)                                one sheet per kept page, in the shape displayList takes
 *   tileMarks(page, grid, opts)                          the view drawn over a page: trim lines, registration marks, labels, ruler, map
 *   tileLists(doc, opts, displayOpts)                    the display lists of every page, marks included
 *
 * Millimetres throughout. "area" is { w, h } of the drawn area at the plot scale; a page shows a box of it. The printable box
 * of a page is the paper less its margins; neighbours overlap by `overlap`. Pages are named from the row letter (A is the top
 * row) and the column number: A1, A2, B1 … The box of a page is cut off at the area's own edge, so the trim lines enclose
 * exactly the drawing. Boxes are anchored at the page's top left.
 */
import { displayList } from './plot.js';
import { makePaper, sOf, UNIT_MM } from './sheets.js';
import { textCorners } from './geom.js';
import { boxFor, tileGrid as gridOf, tileMarks, DEFAULT_OVERLAP } from './plot-tile-grid.js';

export { MAX_PAGES, DEFAULT_OVERLAP, TILE_MARGIN, rowLetter, segmentMeetsBox, boxFor, tileMarks } from './plot-tile-grid.js';

/** The flat shape of a paper: { W, H, ml, mb, mr, mt, pw, ph } in mm. `paper` = a key, or { w, h, unit?, margins? }. */
export function paperBox(paper, portrait = false, margins = null) {
  const p = typeof paper === 'object' && paper ? paper : makePaper(paper || 'iso-a4', portrait);
  const k = p.unit ? UNIT_MM[p.unit] || 1 : 1;
  return boxFor(p.w * k, p.h * k, margins || p.margins || undefined);
}

/** The grid of plot-tile-grid.js; here `paper` may also be a paper key or { w, h, unit?, margins? }. */
export function tileGrid(area, paper, opts) {
  return gridOf(area, paper.pw !== undefined ? paper : paperBox(paper), opts);
}

/** What a display list draws, as segments and boxes in sheet mm (arcs as short chords; text and fills as their boxes). */
export function listItems(list) {
  const items = []; let unknown = false;
  const box = (pts) => { const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y); items.push({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }); };
  for (const v of list.views) {
    if ((v.pictures && v.pictures.length) || v.cloud || (v.refs && v.refs.length)) unknown = true;
    for (const s of v.strokes) for (const q of s.prims) {
      if (q.k === 'L') items.push({ x1: q.x1, y1: q.y1, x2: q.x2, y2: q.y2 });
      else {
        const sweep = Math.min(Math.max(q.a1 - q.a0, 0), 2 * Math.PI) || 2 * Math.PI, n = Math.max(4, Math.ceil(sweep / (Math.PI / 12)));
        let px = q.cx + q.r * Math.cos(q.a0), py = q.cy + q.r * Math.sin(q.a0);
        for (let i = 1; i <= n; i++) { const a = q.a0 + sweep * i / n, x = q.cx + q.r * Math.cos(a), y = q.cy + q.r * Math.sin(a); items.push({ x1: px, y1: py, x2: x, y2: y }); px = x; py = y; }
      }
    }
    for (const f of v.fills) for (const l of f.loops) { const pts = []; for (let i = 0; i + 1 < l.length; i += 2) pts.push({ x: l[i], y: l[i + 1] }); if (pts.length) box(pts); }
    for (const p of v.points) items.push({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
    for (const t of v.texts) box(textCorners(t.e));
  }
  return { items, unknown };
}

/**
 * The plan for a model area at scale 1:n on pages of `paper`. → { s, area { minX…maxY }, mm { w, h }, grid, whole (the display list
 * of the whole area at that scale, in mm from its lower left corner: the preview draws it) }.  n must be a number (not "fit").
 */
export function tilePlan(doc, { area, paper = 'iso-a4', portrait = false, n, margins = null, overlap = DEFAULT_OVERLAP, skipEmpty = false }, displayOpts = {}) {
  if (!(n > 0)) throw new Error('tile: a scale is needed');   // i18n-ignore: developer assertion, not a person's text
  const s = sOf(doc, 'mm', n), pb = paperBox(paper, portrait, margins);
  const mm = { w: (area.maxX - area.minX) * s, h: (area.maxY - area.minY) * s };
  const sheet0 = { w: Math.max(mm.w, 1e-9), h: Math.max(mm.h, 1e-9), views: [{ clip: null, m: [s, 0, 0, s, -area.minX * s, -area.minY * s], entities: doc.model.values() }], name: doc.meta.name || 'Drawing1' };
  const whole = displayList(doc, sheet0, displayOpts);
  const { items, unknown } = listItems(whole);
  const grid = tileGrid(mm, pb, { overlap, skipEmpty, items, unknown });
  return { s, n, area, mm, grid, whole, paper: pb, name: sheet0.name };
}

/** One sheet per kept page, in the shape displayList takes: the model's view matrix moved to the page, clipped to the page's box. */
export function tileSheets(doc, plan) {
  const { s, area, grid, paper: pb } = plan;
  return grid.kept.map((pg) => {
    const b = pg.box, bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    const top = pb.H - pb.mt, left = pb.ml;
    const m = [s, 0, 0, s, left - b.x0 - area.minX * s, top - b.y1 - area.minY * s];
    const clip = [{ x: left, y: top - bh }, { x: left + bw, y: top - bh }, { x: left + bw, y: top }, { x: left, y: top }];
    return { w: pb.W, h: pb.H, views: [{ cloud: false, clip, m, entities: doc.model.values() }], name: pg.label, page: pg };
  });
}

/** Every page as a display list (marks on top), with the names for toPdfPages. → { lists, names, plan } */
export function tileLists(doc, opts, displayOpts = {}, markOpts = {}) {
  const plan = tilePlan(doc, opts, displayOpts);
  if (plan.grid.tooMany) return { lists: [], names: [], plan };
  const sheets = tileSheets(doc, plan);
  const lists = sheets.map((sh, i) => {
    const list = displayList(doc, sh, displayOpts);
    list.views.push(tileMarks(sh.page, plan.grid, { index: i, ...markOpts }));
    return list;
  });
  return { lists, names: sheets.map((s) => s.name), plan };
}

