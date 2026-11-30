/* SPDX-License-Identifier: Apache-2.0 */
/**
 * makeviewport.js — a rectangle in model space becomes a viewport on a sheet (0.12 PLAN2D.9). DOM-free. The command is
 * makeviewport-cmd.js; the right-click entry is makeviewport-ui.js.
 *
 * The reverse of VPVIEW (which aims a viewport that is already on a sheet at a window of the model): here the window comes first. The
 * viewport's frame is the window at the chosen scale, so it shows exactly that window and nothing else: its width and height are the
 * window's times the scale, its centre of view is the window's centre. It is placed centred in the sheet's drawing zone, or with its
 * centre where the person picked. A new sheet comes with its border and title block but without the viewport that holds the whole model.
 *
 *   windowOf(doc, e) → { minX, minY, maxX, maxY } | null (a rectangle's, or any object's, extent)
 *   parseScale(doc, paperUnit, text) → n (1:n) | null  ("1:50", "50", "1/4\" = 1'-0\"", "2:1")
 *   fitScale(doc, paper, win) → the largest standard scale at which the window fits the sheet's drawing zone
 *   makeViewport(doc, { win, sheet, n, at }) → { ok, error, id, layout, n, label, w, h, fits, newSheet }
 */
import { entityBounds, validBounds } from './geom.js';
import { UNIT_MM, sOf, scaleList, scaleLabel, bestScale, sheetContents, defaultPaper, makePaper, viewZone } from './sheets.js';

/** The window of an object: a rectangle polyline gives its sides, anything else its extent. */
export function windowOf(doc, e) {
  if (!e || e.type === 'viewport') return null;
  const b = entityBounds(e, doc.blocks);
  return validBounds(b) && b.maxX - b.minX > 1e-9 && b.maxY - b.minY > 1e-9 ? { minX: b.minX, minY: b.minY, maxX: b.maxX, maxY: b.maxY } : null;
}
/** Is e a rectangle: a closed polyline of four straight sides at right angles (turned or not)? */
export function isRectangle(e) {
  if (e?.type !== 'poly' || !e.pts) return false;
  const p = e.pts.length === 5 && Math.hypot(e.pts[0].x - e.pts[4].x, e.pts[0].y - e.pts[4].y) < 1e-9 ? e.pts.slice(0, 4) : e.pts;
  if (p.length !== 4 || !(e.closed || e.pts.length === 5) || p.some((q) => q.b)) return false;
  const v = (i) => ({ x: p[(i + 1) % 4].x - p[i].x, y: p[(i + 1) % 4].y - p[i].y });
  for (let i = 0; i < 4; i++) {
    const a = v(i), b = v((i + 1) % 4), la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
    if (la < 1e-9 || lb < 1e-9 || Math.abs(a.x * b.x + a.y * b.y) > 1e-6 * la * lb) return false;
  }
  return true;
}

/** "1:50", "50", "1 : 50", "2:1", a scale of the list by its label, or null. */
export function parseScale(doc, paperUnit, text) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  const hit = scaleList(doc).find((x) => x.label.toLowerCase().replace(/\s+/g, '') === s.toLowerCase().replace(/\s+/g, ''));
  if (hit) return hit.n;
  const m = /^(\d+(?:\.\d+)?)\s*[:=]\s*(\d+(?:\.\d+)?)$/.exec(s);
  if (m && +m[1] > 0 && +m[2] > 0) return +m[2] / +m[1];
  if (/^\d+(?:\.\d+)?$/.test(s) && +s > 0) return +s;
  return null;
}

/** The paper unit's metres-free measure: the zone a viewport may use on this sheet, in paper units. */
const zoneOf = (paper) => viewZone(paper);

/** The largest standard scale at which `win` fits the sheet's drawing zone (paper = a layout's paper, or a new sheet's). */
export function fitScale(doc, paper, win) {
  const z = zoneOf(paper), sFit = Math.min((z.x1 - z.x0) / Math.max(win.maxX - win.minX, 1e-9), (z.y1 - z.y0) / Math.max(win.maxY - win.minY, 1e-9));
  return bestScale(doc, paper.unit, sFit);
}

const nextName = (doc) => { let n = doc.layouts.length + 1; while (doc.layouts.some((l) => l.name === 'Layout' + n)) n++; return 'Layout' + n; };

/**
 * Make the viewport: one undo step (a new sheet and its viewport go together). `sheet` = a sheet's name, or null / 'new' for a new one;
 * `n` = the scale 1:n; `at` = where the viewport's centre goes on the sheet (null = the middle of the drawing zone). The viewport is made
 * even when it does not fit the zone (the sheet's border is the person's to resize); `fits` says so.
 */
export function makeViewport(doc, { win, sheet = null, n, at = null } = {}) {
  if (!win || !(win.maxX - win.minX > 1e-9) || !(win.maxY - win.minY > 1e-9)) return { ok: false, error: 'nowindow' };
  if (!(n > 0) || !Number.isFinite(n)) return { ok: false, error: 'noscale' };
  let lay = null, fresh = false;
  const wantNew = sheet === null || sheet === undefined || String(sheet).toLowerCase() === 'new';
  if (!wantNew) { lay = doc.layouts.find((l) => l.name.toLowerCase() === String(sheet).toLowerCase()) || null; if (!lay) return { ok: false, error: 'nosheet' }; }
  let made = null;
  if (!lay) {
    fresh = true;
    const p = defaultPaper(doc), name = nextName(doc);
    const c = sheetContents(doc, makePaper(p.key), { sheetNo: doc.layouts.length + 1 });
    for (const l of c.layers) if (!doc.layers.has(l.name)) doc.addLayer(l);
    lay = { name, paper: c.paper, entities: new Map() };
    made = c.entities.filter((e) => e.type !== 'viewport');
  } else if (!doc.layers.has('Viewports')) doc.addLayer({ name: 'Viewports', color: 8, plot: false });
  const paper = lay.paper, s = sOf(doc, paper.unit, n), w = (win.maxX - win.minX) * s, h = (win.maxY - win.minY) * s;
  const z = zoneOf(paper), centre = at && Number.isFinite(at.x) && Number.isFinite(at.y) ? { x: at.x, y: at.y } : { x: (z.x0 + z.x1) / 2, y: (z.y0 + z.y1) / 2 };
  const fits = w <= z.x1 - z.x0 + 1e-9 && h <= z.y1 - z.y0 + 1e-9;
  const frz = [...doc.layers.values()].filter((l) => l.newVpFrozen).map((l) => l.name);   // layers frozen in new viewports (VP.2)
  let id = null;
  doc.change('MAKEVIEWPORT', () => {
    if (fresh) { doc.setLayouts([...doc.layouts, lay]); for (const e of made) doc.add(e, lay.entities); }
    id = doc.add({ type: 'viewport', layer: 'Viewports', color: null, x: centre.x, y: centre.y, w, h, cx: (win.minX + win.maxX) / 2, cy: (win.minY + win.maxY) / 2, s, ...(frz.length ? { frz } : {}) }, lay.entities).id;
  });
  return { ok: true, id, layout: lay.name, n, label: scaleLabel(doc, paper.unit, s), w, h, fits, newSheet: fresh, paperUnit: paper.unit };
}
export { UNIT_MM };
