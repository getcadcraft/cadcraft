/* SPDX-License-Identifier: Apache-2.0 */
/**
 * viewstate.js — the view on screen when a drawing is saved, written into the file and put back on Open (0.12 ORS2.13). DOM-free.
 * A DXF / DWG keeps the view of model space in its `*Active` VPORT record (centre 12 / 22, height 40; a DWG: the same in its
 * VPORT object); there are no header variables for it. CadCraft writes the model view there and the views of its sheets as
 * extended data on the same record (only CadCraft reads those), so a sheet's view never replaces the model's.
 *
 *   viewStateOf(view, doc)                  the view on screen now → { cx, cy, h, sheets?: { name: { cx, cy, h } } } | null (a split screen saves its panes)
 *   cleanViewState(v)                       untrusted → the same shape, or null
 *   viewStateFromRecords(records)           the first *Active record read from a file (dxf.js / dwg-import.js) → viewState | null
 *   sheetViewItems(vs)                      → the CADCRAFT xdata strings to write ('SHEETVIEW:cx|cy|h|name')
 *   saneView(vs, bounds, aspect)            is it a view of this drawing (not another program's default)?
 *   applyViewState(view, doc, { mode })     put it back after view.fit(); mode 'restore' (default) | 'extents' → true when it moved the view
 *   OPEN_VIEW_RESTORE / OPEN_VIEW_EXTENTS   the setting's two values
 */
export const OPEN_VIEW_RESTORE = 'restore', OPEN_VIEW_EXTENTS = 'extents';
const SHEET = 'SHEETVIEW:';
const fin = (x) => typeof x === 'number' && Number.isFinite(x);
const LIM = 1e12;

export function cleanViewState(v) {
  if (!v || typeof v !== 'object' || !fin(v.cx) || !fin(v.cy) || !fin(v.h) || !(v.h > 0) || Math.abs(v.cx) > LIM || Math.abs(v.cy) > LIM || v.h > LIM) return null;
  const out = { cx: v.cx, cy: v.cy, h: v.h };
  if (v.sheets && typeof v.sheets === 'object') {
    const s = {};
    for (const [k, w] of Object.entries(v.sheets).slice(0, 500)) if (typeof k === 'string' && k && w && fin(w.cx) && fin(w.cy) && fin(w.h) && w.h > 0 && Math.abs(w.cx) <= LIM && Math.abs(w.cy) <= LIM && w.h <= LIM) s[k] = { cx: w.cx, cy: w.cy, h: w.h };
    if (Object.keys(s).length) out.sheets = s;
  }
  return out;
}

/** The strings for CADCRAFT xdata (group 1000), one per sheet; the name last so it may hold any character. */
export function sheetViewItems(vs) {
  return Object.entries(vs?.sheets || {}).map(([name, w]) => SHEET + [w.cx, w.cy, w.h].map((n) => Number(n.toPrecision(17))).join('|') + '|' + String(name).slice(0, 120));
}
function parseSheetViews(strings) {
  const sheets = {};
  for (const s of strings || []) {
    const str = String(s);
    if (!str.startsWith(SHEET)) continue;
    const m = /^([^|]+)\|([^|]+)\|([^|]+)\|(.+)$/.exec(str.slice(SHEET.length));
    if (!m) continue;
    const w = { cx: Number(m[1]), cy: Number(m[2]), h: Number(m[3]) };
    if (fin(w.cx) && fin(w.cy) && fin(w.h) && w.h > 0) sheets[m[4]] = w;
  }
  return sheets;
}

/** Records as dxf.js / dwg-import.js read them: { cx, cy, h, sheetStrings? }; the first one is the active pane's. */
export function viewStateFromRecords(records) {
  const r = (Array.isArray(records) ? records : [])[0];
  if (!r) return null;
  const sheets = parseSheetViews(r.sheetStrings);
  return cleanViewState({ cx: r.cx, cy: r.cy, h: r.h, ...(Object.keys(sheets).length ? { sheets } : {}) });
}

/** What is on screen now: the model's view and each sheet's own. One pane only; a split screen writes its panes (doc.vports). */
export function viewStateOf(view, doc) {
  if (!view || !doc || view.panes || !(view.h > 0)) return null;
  const cur = doc.space;
  const get = (map) => (map === cur ? view.vs : view.views?.get(map) || null);
  const hOf = (v) => (v && v.zoom > 0 ? view.h / v.zoom : 0);
  const m = get(doc.model);
  const out = m && hOf(m) > 0 ? { cx: m.cx, cy: m.cy, h: hOf(m) } : null;
  if (!out) return null;
  const sheets = {};
  for (const lay of doc.layouts || []) { const v = get(lay.entities); if (v && hOf(v) > 0) sheets[lay.name] = { cx: v.cx, cy: v.cy, h: hOf(v) }; }
  return cleanViewState({ ...out, ...(Object.keys(sheets).length ? { sheets } : {}) });
}

/**
 * A view of this drawing: its rectangle (height h, the window's aspect) touches the drawing's extents, and its size is not absurd
 * next to them (other programs write a default view of the world, or of a unit square, into a file they never zoomed).
 * With no extents (an empty drawing) any finite view is fine.
 */
export function saneView(vs, b, aspect = 1.6) {
  if (!vs || !cleanViewState(vs)) return false;
  if (!b || !fin(b.minX) || !fin(b.maxX) || !fin(b.minY) || !fin(b.maxY) || b.maxX < b.minX) return true;
  const w = Math.max(b.maxX - b.minX, 1e-9), h = Math.max(b.maxY - b.minY, 1e-9), size = Math.max(w, h);
  if (vs.h < size * 1e-5 || vs.h > size * 1e5) return false;
  const hw = (vs.h * (aspect > 0 ? aspect : 1.6)) / 2, hh = vs.h / 2;
  return vs.cx + hw >= b.minX && vs.cx - hw <= b.maxX && vs.cy + hh >= b.minY && vs.cy - hh <= b.maxY;
}

/** After view.fit(): the saved view, for the model (the sheets' views go in the view's own map). → true when the model view moved. */
export function applyViewState(view, doc, { mode = OPEN_VIEW_RESTORE } = {}) {
  const vs = doc?.viewState;
  if (mode === OPEN_VIEW_EXTENTS || !vs || !view || view.panes || !(view.h > 0)) return false;
  const model = doc.inModel;   // (a sheet open on load: its extents are the paper's, so the model's view is judged by the file alone)
  if (!saneView(vs, model ? view.extents?.() : null, view.w > 0 && view.h > 0 ? view.w / view.h : 1.6)) return false;
  if (vs.sheets) for (const lay of doc.layouts || []) { const w = vs.sheets[lay.name]; if (w && w.h > 0 && lay.entities !== doc.space) view.views.set(lay.entities, { cx: w.cx, cy: w.cy, zoom: view.h / w.h, tw: 0 }); }
  if (!model) { view.views.set(doc.model, { cx: vs.cx, cy: vs.cy, zoom: view.h / vs.h, tw: 0 }); return false; }   // the model's view waits for the person's way back to it
  view.cx = vs.cx; view.cy = vs.cy; view.zoom = view.h / vs.h;
  view.invalidate?.(true);
  return true;
}
