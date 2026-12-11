/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plot-tile-grid.js (MW.61): the page grid of a template printed at full size, and what is printed over each page. No imports,
 * no DOM, no display list: plain numbers in, plain line, arc, text and fill items out. CadCraft's Plot uses it through
 * plot-tiles.js; PartCraft's template PDF uses a byte copy made by tools/plottiles/sync.mjs (edit this file, never the copy).
 * Millimetres throughout. A paper box is { W, H, ml, mb, mr, mt, pw, ph } (boxFor).
 */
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

/** The paper box of a W x H mm sheet with margins { left, bottom, right, top }. */
export function boxFor(W, H, mg = { left: TILE_MARGIN, bottom: TILE_MARGIN, right: TILE_MARGIN, top: TILE_MARGIN }) {
  return { W, H, ml: mg.left, mb: mg.bottom, mr: mg.right, mt: mg.top, pw: W - mg.left - mg.right, ph: H - mg.bottom - mg.top };
}

/**
 * The grid. `items` (optional) = what is drawn, as segments { x1, y1, x2, y2 } or boxes { x0, y0, x1, y1 } in the area's mm,
 * lower left at 0,0: a page no item meets is `empty`. `unknown: true` says some of the drawing could not be measured (then no
 * page is called empty). → pages in reading order: { col, row, label, box { x0, y0, x1, y1 }, empty }; `kept` = those to print.
 */
export function tileGrid(area, paper, { overlap = DEFAULT_OVERLAP, skipEmpty = false, items = null, unknown = false } = {}) {
  const pb = paper;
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
