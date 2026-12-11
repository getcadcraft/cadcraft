/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plot-windows.js (MW.202): several windows of model space in one PDF, a page for each. DOM-free; the plot dialog and the tests use it.
 *
 *   framesOnLayer(doc, layer)  → { windows, turned, other }   the upright rectangles drawn as closed four-corner polylines on a layer;
 *                                `turned` = rectangles at an angle, `other` = polylines on the layer that are not rectangles (both left out)
 *   framesOfBlock(doc, name)   → { windows, empty }           the extents of each insert of a block in model space
 *   orderWindows(list, 'rows' | 'picked')                    'rows': left to right, top to bottom; 'picked': as they are
 *   windowSheets(doc, windows, opts)                         one sheet per window, made by modelSheet as a single window is
 *   cleanWindows(raw)          what is kept with the drawing (plotstyle.js, which also reads it from a file)
 *
 * A window is { minX, minY, maxX, maxY } in model units. At most MAX_WINDOWS of them (the page limit of a tiled plot).
 */
import { modelSheet } from './plot.js';
import { emptyBounds, validBounds, entityBounds } from './geom.js';
import { MAX_PAGES } from './plot-tile-grid.js';
export { cleanWindows } from './plotstyle.js';

export const MAX_WINDOWS = MAX_PAGES;
/** How far past its window a page still prints, mm on paper: so the frame's own line is not cut down the middle. */
export const EDGE_MM = 0.5;

/** A closed polyline's corners → 'upright', 'turned' or null (not a rectangle with straight sides and square corners). */
function rectangleKind(e) {
  if (!e.closed || e.pts?.length !== 4 || e.pts.some((p) => p.b)) return null;
  const side = e.pts.map((p, i) => { const q = e.pts[(i + 1) % 4]; return { x: q.x - p.x, y: q.y - p.y }; });
  const len = side.map((v) => Math.hypot(v.x, v.y));
  const size = Math.max(...len);
  if (!(size > 0) || Math.min(...len) <= size * 1e-9) return null;
  for (let i = 0; i < 4; i++) {   // square corners: the cosine between neighbouring sides is 0
    const a = side[i], b = side[(i + 1) % 4];
    if (Math.abs(a.x * b.x + a.y * b.y) > 1e-6 * len[i] * len[(i + 1) % 4]) return null;
  }
  return side.every((v, i) => Math.min(Math.abs(v.x), Math.abs(v.y)) <= 1e-6 * len[i]) ? 'upright' : 'turned';
}

export function framesOnLayer(doc, layer) {
  const windows = [], want = String(layer).toUpperCase();
  let turned = 0, other = 0;
  for (const e of doc.model.values()) {
    if (e.type !== 'poly' || String(e.layer).toUpperCase() !== want) continue;
    const kind = rectangleKind(e);
    if (kind === 'turned') { turned++; continue; }
    if (!kind) { other++; continue; }
    const xs = e.pts.map((p) => p.x), ys = e.pts.map((p) => p.y);
    windows.push({ minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) });
  }
  return { windows, turned, other };
}

export function framesOfBlock(doc, name) {
  const windows = [], want = String(name).toUpperCase();
  let empty = 0;
  for (const e of doc.model.values()) {
    if (e.type !== 'insert' || String(e.block).toUpperCase() !== want) continue;
    const b = entityBounds(e, doc.blocks) || emptyBounds();
    if (validBounds(b) && b.maxX > b.minX && b.maxY > b.minY) windows.push({ minX: b.minX, minY: b.minY, maxX: b.maxX, maxY: b.maxY });
    else empty++;
  }
  return { windows, empty };
}

/** The layers that hold a polyline, and the blocks inserted, in model space: what the two pickers offer. */
export function frameSources(doc) {
  const layers = new Set(), blocks = new Set();
  for (const e of doc.model.values()) {
    if (e.type === 'poly') layers.add(e.layer);
    else if (e.type === 'insert' && !String(e.block).startsWith('*')) blocks.add(e.block);
  }
  const sorted = (s) => [...s].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return { layers: sorted(layers), blocks: sorted(blocks) };
}

export function orderWindows(list, how = 'rows') {
  const all = [...list];
  if (how !== 'rows' || all.length < 2) return all;
  const midY = (w) => (w.minY + w.maxY) / 2;
  const tol = Math.min(...all.map((w) => w.maxY - w.minY)) / 2;   // one row: middles within half the smallest height of its first one
  all.sort((a, b) => midY(b) - midY(a) || a.minX - b.minX);
  const out = [];
  let row = [], head = 0;
  const flush = () => { out.push(...row.sort((a, b) => a.minX - b.minX)); row = []; };
  for (const w of all) {
    if (row.length && head - midY(w) > tol) flush();
    if (!row.length) head = midY(w);
    row.push(w);
  }
  flush();
  return out;
}

/**
 * One sheet per window: modelSheet with the dialog's paper, orientation, scale (n = null fits each window), margins and offset,
 * then clipped to the window itself (EDGE_MM of paper beyond it), so the drawing beside a frame stays off its page.
 */
export function windowSheets(doc, windows, opts) {
  return windows.map((area, i) => {
    const sheet = modelSheet(doc, { ...opts, area });
    const v = sheet.views[0], [s, , , , tx, ty] = v.m, [lb, , rt] = v.clip;
    const x0 = Math.max(lb.x, area.minX * s + tx - EDGE_MM), x1 = Math.max(x0, Math.min(rt.x, area.maxX * s + tx + EDGE_MM));
    const y0 = Math.max(lb.y, area.minY * s + ty - EDGE_MM), y1 = Math.max(y0, Math.min(rt.y, area.maxY * s + ty + EDGE_MM));
    v.clip = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
    sheet.name = (doc.meta.name || 'Drawing1') + ' ' + (i + 1);
    return sheet;
  });
}
