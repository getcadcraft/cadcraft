/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: file keys. */
/**
 * sheet-note-data.js: what the file keeps of a sheet's notes (see sheet-notes.js, which draws them), every field checked. Its own
 * module so the sheet model can read a file without the drawing code.
 */
import { paperMm } from './annoscale.js';

export const NOTE_KINDS = ['chain', 'callout', 'note'];
export const AXES = ['x', 'y', 'aligned'];
export const ENDS = ['arrow', 'tick', 'dot'];
export const DETAIL_SCALE = 10;
export const MAX_NOTES = 200, MAX_POINTS = 40;

const finite = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const isPt = (p) => Array.isArray(p) && p.length === 3 && p.every((x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e9);

// ---- the file ----
export const defaultStyle = () => ({ text: paperMm('dimension'), end: 'tick', size: 2 });
export function cleanStyle(s) {
  const d = defaultStyle();
  return { text: finite(s?.text, 1, 10, d.text), end: ENDS.includes(s?.end) ? s.end : d.end, size: finite(s?.size, 0.5, 8, d.size) };
}
function cleanAnchor(a) {
  if (!a || !isPt(a.p)) return null;
  const out = { p: a.p.slice() };
  if (Array.isArray(a.path) && a.path.length <= 32 && a.path.every(Number.isInteger)) {
    if (Number.isInteger(a.v)) { out.path = a.path.slice(); out.v = a.v; } else if (Number.isInteger(a.mv) && a.mv >= 0) { out.path = a.path.slice(); out.mv = a.mv; }
  }
  return out;
}
/** The notes of one sheet, every field checked; a note of a view that is not on the sheet is left out. */
export function cleanNotes(list, viewIds) {
  const out = [], used = new Set();
  for (const n of Array.isArray(list) ? list.slice(0, MAX_NOTES) : []) {
    if (!n || !NOTE_KINDS.includes(n.kind) || !viewIds.has(n.view)) continue;
    let id = typeof n.id === 'string' && /^[a-z0-9]{1,24}$/.test(n.id) && !used.has(n.id) ? n.id : null;
    if (!id) { let k = 1; while (used.has('n' + k)) k++; id = 'n' + k; }
    let e = null;
    if (n.kind === 'chain') {
      const pts = (Array.isArray(n.pts) ? n.pts.slice(0, MAX_POINTS) : []).map(cleanAnchor).filter(Boolean);
      if (pts.length >= 2) e = { id, view: n.view, kind: 'chain', pts, axis: AXES.includes(n.axis) ? n.axis : 'x', off: finite(n.off, -500, 500, 10) };
    } else {
      const at = cleanAnchor(n.at);
      if (!at) continue;
      if (n.kind === 'callout') { if (viewIds.has(n.target) && n.target !== n.view) e = { id, view: n.view, kind: 'callout', at, r: finite(n.r, 0.001, 1e5, 0.5), target: n.target }; }
      else e = { id, view: n.view, kind: 'note', at, dx: finite(n.dx, -1000, 1000, 10), dy: finite(n.dy, -1000, 1000, -10), text: String(n.text ?? '').replace(/[\u0000-\u001f\u007f\ufffe\uffff]/g, ' ').trim().slice(0, 200) };
    }
    if (e) { used.add(id); out.push(e); }
  }
  return out;
}
export function nextNoteId(sheet) {
  let k = 1; while ((sheet.notes || []).some((n) => n.id === 'n' + k)) k++;
  return 'n' + k;
}
