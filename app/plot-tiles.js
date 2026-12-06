/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plot-tiles.js (MW.61): a drawing plotted at full size over several pages. DOM-free; the plot dialog and the tests use it.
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

export const MAX_PAGES = 200;
export const DEFAULT_OVERLAP = 10;
export const TILE_MARGIN = 10;   // mm: room for the labels, the marks and the ruler outside the trim box
const EPS = 1e-9;
const RULER_MM = 100;

/** Row letters: 0 → A … 25 → Z, 26 → AA. */
export function rowLetter(r) { let s = ''; for (let n = r; n >= 0; n = Math.floor(n / 26) - 1) s = String.fromCharCode(65 + (n % 26)) + s; return s; }

/** Does the segment (x1,y1)-(x2,y2) meet the box (inclusive)? Liang–Barsky. */
export function segmentMeetsBox(x1, y1, x2, y2, b) {
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dy = y2 - y1;
  for (const [p, q] of [[-dx, x1 - b.x0 + EPS], [dx, b.x1 - x1 + EPS], [-dy, y1 - b.y0 + EPS], [dy, b.y1 - y1 + EPS]]) {
    if (Math.abs(p) < 1e-15) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

/** The flat shape of a paper: { W, H, ml, mb, mr, mt, pw, ph } in mm. `paper` = a key, or { w, h, unit?, margins? }. */
export function paperBox(paper, portrait = false, margins = null) {
  const p = typeof paper === 'object' && paper ? paper : makePaper(paper || 'iso-a4', portrait);
  const k = p.unit ? UNIT_MM[p.unit] || 1 : 1;
  const W = p.w * k, H = p.h * k;
  const mg = margins || p.margins || { left: TILE_MARGIN, bottom: TILE_MARGIN, right: TILE_MARGIN, top: TILE_MARGIN };
  return { W, H, ml: mg.left, mb: mg.bottom, mr: mg.right, mt: mg.top, pw: W - mg.left - mg.right, ph: H - mg.bottom - mg.top };
}

/**
 * The grid. `items` (optional) = what is drawn, as segments { x1, y1, x2, y2 } or boxes { x0, y0, x1, y1 } in the area's mm,
 * lower left at 0,0: a page no item meets is `empty`. `unknown: true` says some of the drawing could not be measured (then no
 * page is called empty). → pages in reading order: { col, row, label, box { x0, y0, x1, y1 }, empty }; `kept` = those to print.
 */
export function tileGrid(area, paper, { overlap = DEFAULT_OVERLAP, skipEmpty = false, items = null, unknown = false } = {}) {
  const pb = paper.pw !== undefined ? paper : paperBox(paper);
  const aw = Math.max(area.w, 1e-9), ah = Math.max(area.h, 1e-9);
  const ov = Math.max(0, Math.min(+overlap || 0, Math.min(pb.pw, pb.ph) / 2));
  const sx = pb.pw - ov, sy = pb.ph - ov;
  const cols = aw <= pb.pw + EPS ? 1 : Math.ceil((aw - ov) / sx - 1e-9);
  const rows = ah <= pb.ph + EPS ? 1 : Math.ceil((ah - ov) / sy - 1e-9);
  const count = cols * rows;
  const grid = { cols, rows, count, overlap: ov, paper: pb, area: { w: aw, h: ah }, pages: [], kept: [], xs: [], ys: [], tooMany: count > MAX_PAGES, step: { x: sx, y: sy } };
  if (count > 10000) return grid;   // far over the limit: the count is all anyone needs
  const xsSet = new Set(), ysSet = new Set();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = c * sx, x1 = Math.min(x0 + pb.pw, aw), y1 = ah - r * sy, y0 = Math.max(y1 - pb.ph, 0);
      const box = { x0, y0, x1, y1 };
      xsSet.add(round6(x0)); xsSet.add(round6(x1)); ysSet.add(round6(y0)); ysSet.add(round6(y1));
      grid.pages.push({ col: c, row: r, label: rowLetter(r) + (c + 1), box, empty: !unknown && items ? !items.some((it) => meets(it, box)) : false });
    }
  }
  grid.xs = [...xsSet].sort((a, b) => a - b); grid.ys = [...ysSet].sort((a, b) => a - b);
  grid.kept = skipEmpty ? grid.pages.filter((p) => !p.empty) : grid.pages.slice();
  if (!grid.kept.length) grid.kept = [grid.pages[0]];   // a blank drawing still gives its first page
  grid.tooMany = grid.kept.length > MAX_PAGES;
  return grid;
}
const round6 = (v) => Math.round(v * 1e6) / 1e6;
function meets(it, b) {
  if (it.x2 !== undefined) {
    if (Math.max(it.x1, it.x2) < b.x0 - EPS || Math.min(it.x1, it.x2) > b.x1 + EPS || Math.max(it.y1, it.y2) < b.y0 - EPS || Math.min(it.y1, it.y2) > b.y1 + EPS) return false;
    return segmentMeetsBox(it.x1, it.y1, it.x2, it.y2, b);
  }
  return !(it.x1 < b.x0 - EPS || it.x0 > b.x1 + EPS || it.y1 < b.y0 - EPS || it.y0 > b.y1 + EPS);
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

const dash = (x1, y1, x2, y2, on = 3, off = 2) => {
  const len = Math.hypot(x2 - x1, y2 - y1), out = [];
  if (len < 1e-9) return out;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  for (let d = 0; d < len - 1e-9; d += on + off) { const e = Math.min(d + on, len); out.push({ k: 'L', x1: x1 + ux * d, y1: y1 + uy * d, x2: x1 + ux * e, y2: y1 + uy * e }); }
  return out;
};
const text = (x, y, h, s, ha = 'left') => ({ color: '#000000', alpha: 1, e: { type: 'text', layer: '0', color: null, x, y, h, rot: 0, ha, va: 'baseline', wf: 1, s } });

/**
 * What is printed over a page: dashed trim lines at the box edges, a registration mark (a cross in a 5 mm circle) at every crossing
 * of the grid's trim lines that lies inside the box (so a neighbour's trim crossing in the overlap carries the same mark on both
 * pages), the page's label and "page k of n" outside the trim box, and on the first page a 100 mm ruler with 10 mm ticks and a map
 * of the grid with the empty pages hatched. → a display-list view (no clip).
 * opts: { index (0-based among kept pages), words: { page: (label, k, n) => string, ruler: string } }
 */
export function tileMarks(page, grid, { index = 0, words = {} } = {}) {
  const pb = grid.paper, b = page.box, top = pb.H - pb.mt, left = pb.ml;
  const px = (x) => left + (x - b.x0), py = (y) => top - (b.y1 - y);
  const thin = [], marks = [], texts = [], fills = [];
  const L = px(b.x0), R = px(b.x1), T = py(b.y1), B = py(b.y0);
  thin.push(...dash(L, T, R, T), ...dash(R, T, R, B), ...dash(R, B, L, B), ...dash(L, B, L, T));
  for (const x of grid.xs) for (const y of grid.ys) {
    if (x < b.x0 - 1e-6 || x > b.x1 + 1e-6 || y < b.y0 - 1e-6 || y > b.y1 + 1e-6) continue;
    const cx = px(x), cy = py(y), r = 2.5;
    for (let q = 0; q < 4; q++) marks.push({ k: 'A', cx, cy, r, a0: q * Math.PI / 2, a1: (q + 1) * Math.PI / 2 });
    marks.push({ k: 'L', x1: cx - 3.5, y1: cy, x2: cx + 3.5, y2: cy }, { k: 'L', x1: cx, y1: cy - 3.5, x2: cx, y2: cy + 3.5 });
  }
  const n = grid.kept.length, k = index + 1;
  const label = words.page ? words.page(page.label, k, n) : `${page.label}   page ${k} of ${n}`;   // i18n-ignore: fallback English; the app passes words.page (plot.tile.page)
  texts.push(text(left + 6, pb.H - Math.max(2.5, pb.mt / 2 - 1), 2.5, label));
  const ink = [];
  if (index === 0) {
    const ry = Math.max(1.5, pb.mb - 4), rx = left + 8;
    ink.push({ k: 'L', x1: rx, y1: ry, x2: rx + RULER_MM, y2: ry });
    for (let i = 0; i <= 10; i++) { const x = rx + i * 10, h = i === 0 || i === 10 ? 3 : i === 5 ? 2.5 : 2; ink.push({ k: 'L', x1: x, y1: ry, x2: x, y2: ry + h }); }
    texts.push(text(rx + RULER_MM + 3, ry - 0.5, 2.5, words.ruler || '100 mm'));
    if (grid.pages.length > 1) {   // the map: one cell per page, row A on top, empty pages hatched, this page filled
      const c = Math.min(3, (pb.mb - 3) / grid.rows, 60 / grid.cols), mx = pb.W - pb.mr - 4 - grid.cols * c, my = 1.5;
      for (const pg of grid.pages) {
        const x = mx + pg.col * c, y = my + (grid.rows - 1 - pg.row) * c;
        thin.push({ k: 'L', x1: x, y1: y, x2: x + c, y2: y }, { k: 'L', x1: x + c, y1: y, x2: x + c, y2: y + c }, { k: 'L', x1: x + c, y1: y + c, x2: x, y2: y + c }, { k: 'L', x1: x, y1: y + c, x2: x, y2: y });
        if (pg === page) fills.push({ color: '#000000', loops: [[x, y, x + c, y, x + c, y + c, x, y + c]], alpha: 1 });
        else if (pg.empty) for (let t = c / 3; t < 2 * c - 1e-9; t += c / 3) thin.push({ k: 'L', x1: Math.min(t, c) + x, y1: Math.max(0, t - c) + y, x2: Math.max(0, t - c) + x, y2: Math.min(t, c) + y });
      }
    }
  }
  const strokes = [{ color: '#000000', lw: 0.1, alpha: 1, prims: thin }, { color: '#000000', lw: 0.2, alpha: 1, prims: marks }, { color: '#000000', lw: 0.25, alpha: 1, prims: ink }].filter((s) => s.prims.length);
  return { clip: null, pictures: [], fills, masks: [], strokes, points: [], texts };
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

