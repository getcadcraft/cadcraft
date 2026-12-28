/* SPDX-License-Identifier: Apache-2.0 */
/**
 * svgout.js — FX.1270 (suggestion 2847): the drawing as a vector file for illustration programs. DOM-free, so the tests run in Node.
 * No second writer: the picture is plot.js's display list (the one a PDF and the Plot dialog's SVG come from: paper scale, viewport
 * clips, line weights, colors by layer, text as text, hatch lines), asked to keep ellipses and splines as Bezier curves and gradient
 * hatches as gradient fills, and written by plot.js toSvg (layers as <g id label data-layer>) or toPdf (one optional-content group per layer).
 *
 *   exportScope(doc, ids) → 'layout' | 'selection' | 'model'     what SVGOUT / AIOUT write: the open layout whole, else the selected objects, else everything
 *   buildSvg(doc, { ids?, pen?, font?, mono?, scope? }) → { text, report }    report: { scope, count, layers, texts, pictures, curves, gradients, name }
 *   buildAi(doc, { ids?, pen?, font?, mono?, scope? }) → { bytes, report }    a PDF (PDF-compatible .ai) with one layer per drawing layer
 *
 * A selection is written at its true size (1:1, millimeters on the sheet) on a sheet 5 mm larger than the objects on every side; a layout at
 * its paper size; the model with nothing selected at the extents, fitted to A3 (the Plot dialog's default).
 */
import { extentsOf, layoutSheet, modelSheet, displayList, toSvg, toPdf, pdfPending, readPdfUnderlays } from './plot.js';
import { entityBounds, emptyBounds, growPt, validBounds, mApply } from './geom.js';
import { findTable, styleNameFor } from './plotstyle.js';

const MARGIN = 5;   // mm round a selection

export function exportScope(doc, ids = null) {
  if (doc.layout) return 'layout';
  return ids && (ids.size ?? ids.length) ? 'selection' : 'model';
}

/** The sheet and the layout (or null) that one scope writes. Throws Error('empty') when there is nothing to write. */
function sheetFor(doc, ids, scope) {
  if (scope === 'layout') {
    const lay = doc.layout;
    if (!lay) throw new Error('empty');
    return { sheet: layoutSheet(doc, lay), lay, count: lay.entities.size };
  }
  if (scope === 'selection') {
    const list = [...ids].map((id) => doc.get(id)).filter((e) => e && e.type !== 'viewport');
    const b = emptyBounds();
    for (const e of list) { let eb = null; try { eb = entityBounds(e, doc.blocks); } catch { eb = null; } if (eb && validBounds(eb)) { growPt(b, eb.minX, eb.minY); growPt(b, eb.maxX, eb.maxY); } }
    if (!list.length || !validBounds(b)) throw new Error('empty');
    const s = modelSheet(doc, { area: { minX: 0, minY: 0, maxX: 1, maxY: 1 }, paper: { w: 10, h: 10, unit: 'mm' }, n: 1 }).scale.s;   // millimeters on the sheet per drawing unit at 1:1
    const wmm = Math.max((b.maxX - b.minX) * s, 0.1), hmm = Math.max((b.maxY - b.minY) * s, 0.1);
    const sheet = modelSheet(doc, { area: b, paper: { w: wmm + 2 * MARGIN, h: hmm + 2 * MARGIN, unit: 'mm' }, n: 1, margins: { left: MARGIN, bottom: MARGIN, right: MARGIN, top: MARGIN } });
    sheet.views[0].entities = list;   // only the selected objects; the clip stays the whole sheet's printable area
    return { sheet, lay: null, count: list.length };
  }
  const box = extentsOf(doc);
  if (!box) throw new Error('empty');
  return { sheet: modelSheet(doc, { area: box, paper: 'iso-a3', n: null }), lay: null, count: doc.model.size };
}

async function listFor(doc, o) {
  const scope = o.scope || exportScope(doc, o.ids);
  const { sheet, lay, count } = sheetFor(doc, o.ids, scope);
  if (pdfPending(doc)) await readPdfUnderlays(doc);
  const own = findTable(doc, styleNameFor(doc, lay));
  const list = displayList(doc, sheet, { ...(own ? { style: own } : { mono: o.mono === true }), curves: !!o.curves, gradients: !!o.gradients });
  return { list, scope, count, lay };
}
/** MW.1326 (WMFOUT): the same walk for the selected objects, at true size. In a layout the objects are paper-space ones, so the sheet is the
 *  layout's paper with only them on it. → { list, count, box: {x0,y0,x1,y1} the objects' own bounds in mm on the sheet }. Throws Error('empty'). */
export async function selectionList(doc, ids) {
  const list0 = [...(ids || [])].map((id) => doc.get(id)).filter((e) => e && e.type !== 'viewport');
  const b = emptyBounds();
  for (const e of list0) { let eb = null; try { eb = entityBounds(e, doc.blocks); } catch { eb = null; } if (eb && validBounds(eb)) { growPt(b, eb.minX, eb.minY); growPt(b, eb.maxX, eb.maxY); } }
  if (!list0.length || !validBounds(b)) throw new Error('empty');
  let sheet, lay = null;
  if (doc.layout) {
    lay = doc.layout;
    const whole = layoutSheet(doc, lay, null), m = whole.views[whole.views.length - 1].m;   // the paper-space view's matrix
    sheet = { w: whole.w, h: whole.h, name: lay.name, views: [{ clip: null, m, entities: list0 }] };
  } else sheet = sheetFor(doc, ids, 'selection').sheet;
  if (pdfPending(doc)) await readPdfUnderlays(doc);
  const own = findTable(doc, styleNameFor(doc, lay));
  const list = displayList(doc, sheet, { ...(own ? { style: own } : { mono: false }), curves: true, gradients: true });
  const m = sheet.views[0].m, p = mApply(m, { x: b.minX, y: b.minY }), q = mApply(m, { x: b.maxX, y: b.maxY });
  return { list, count: list0.length, box: { x0: Math.min(p.x, q.x), y0: Math.min(p.y, q.y), x1: Math.max(p.x, q.x), y1: Math.max(p.y, q.y) } };
}

const nameOf = (doc, lay) => (doc.meta.name || 'Drawing1') + (lay ? ' – ' + lay.name : '');

export async function buildSvg(doc, o = {}) {
  const { list, scope, count, lay } = await listFor(doc, { ...o, curves: true, gradients: true });
  const r = toSvg(list, { pen: +o.pen || 0.25, title: nameOf(doc, lay), ...(o.font ? { font: o.font } : {}), byLayer: true, layerIds: true });
  const curves = [...r.text.matchAll(/ d="([^"]*)"/g)].reduce((n, m) => n + (m[1].match(/C-?\d/g) || []).length, 0), gradients = (r.text.match(/<(linear|radial)Gradient /g) || []).length;
  return { text: r.text, report: { scope, count, layers: list.layers.length, layerNames: list.layers, texts: r.report.texts, pictures: r.report.pictures, curves, gradients, name: nameOf(doc, lay), w: list.w, h: list.h } };
}

export async function buildAi(doc, o = {}) {
  const { list, scope, count, lay } = await listFor(doc, { ...o, curves: false, gradients: false });
  const r = await toPdf(list, { pen: +o.pen || 0.25, title: nameOf(doc, lay), ...(o.font ? { font: o.font } : {}), layers: 'always' });
  return { bytes: r.bytes, report: { scope, count, layers: r.report.layers || 0, layerNames: r.report.layerNames || [], texts: r.report.texts, missing: r.report.missing, name: nameOf(doc, lay), w: list.w, h: list.h } };
}
