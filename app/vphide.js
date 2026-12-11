/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — keys are for programs, not for people. */
/**
 * vphide.js — hide picked objects in ONE sheet viewport (MW.306). DOM-free. The model and every other viewport still show them.
 *
 * Kept on the viewport as `vp.hid = [object key, …]` (the stable key of file-keys.js, so the list survives Save, reopen and a DWG/DXF
 * round trip: objects are found again by key, never by session id). An undoable entity field, like vpclass.js `vpc`.
 *   walk.js frozenSet(vp) hands it to the walk as `.hid` (a Set): the screen and the plot both skip those objects; view.js hiddenHere()
 *   keeps them out of picking and snapping through that viewport.
 * In DWG / DXF the lists travel in the classes payload (classes-file.js, key `vh`), matched back to each viewport by its sheet, its place
 * among that sheet's viewports and its frame.
 *
 *   cleanHid(v) → a clean list or null (untrusted) · hiddenOf(vp) → [keys] · hiddenCount(vp) · hiddenSet(vp) → Set | null
 *   hideObjects(doc, vp, ids, { map, label })   hide the model objects `ids` in this viewport (an object with no key gets one: same undo step)
 *   showObjects(doc, vp, ids | null, { map, label })   bring back these objects (null = all of them)
 *   hiddenIds(doc, vp) → ids of the model objects the viewport hides now
 */
import { newKey, validKey } from './file-keys.js';

export const MAX_HID = 20000;

export function cleanHid(v) {
  if (!Array.isArray(v)) return null;
  const seen = new Set(), out = [];
  for (const k of v) {
    if (!validKey(k) || seen.has(k)) continue;
    seen.add(k); out.push(k);
    if (out.length >= MAX_HID) break;
  }
  return out.length ? out : null;
}
export const hiddenOf = (vp) => cleanHid(vp && vp.hid) || [];
export const hiddenCount = (vp) => hiddenOf(vp).length;
export const hiddenSet = (vp) => { const l = hiddenOf(vp); return l.length ? new Set(l) : null; };

const inChange = (doc, label, fn) => (doc.pending ? fn() : doc.change(label, fn));

/** The model objects (ids) this viewport hides now. */
export function hiddenIds(doc, vp) {
  const s = hiddenSet(vp);
  if (!s) return [];
  const out = [];
  for (const e of doc.model.values()) if (e.key && s.has(e.key)) out.push(e.id);
  return out;
}

/** Hide the model objects `ids` in the viewport. → { hidden: n newly hidden, total: n now hidden } | null (not a viewport). */
export function hideObjects(doc, vp, ids, { map = doc.space, label = 'Hide in viewport' } = {}) {
  const e = map.get(typeof vp === 'object' ? vp.id : vp);
  if (!e || e.type !== 'viewport') return null;
  const have = new Set(hiddenOf(e));
  const keys = [], fresh = [];
  for (const id of ids) {
    const o = doc.model.get(id);
    if (!o || o.type === 'viewport') continue;
    let k = o.key;
    if (!validKey(k)) { k = newKey(); fresh.push([o, k]); }
    if (!have.has(k)) { keys.push(k); have.add(k); }
  }
  if (!keys.length) return { hidden: 0, total: hiddenCount(e) };
  inChange(doc, label, () => {
    for (const [o, k] of fresh) doc.update(o.id, { ...o, key: k }, doc.model);
    doc.update(e.id, { ...e, hid: cleanHid([...hiddenOf(e), ...keys]) }, map);
  });
  return { hidden: keys.length, total: have.size };
}

/** Show them again: the objects `ids`, or every hidden one (ids null). → { shown, total } | null. */
export function showObjects(doc, vp, ids, { map = doc.space, label = 'Show in viewport' } = {}) {
  const e = map.get(typeof vp === 'object' ? vp.id : vp);
  if (!e || e.type !== 'viewport') return null;
  const was = hiddenOf(e);
  if (!was.length) return { shown: 0, total: 0 };
  let left;
  if (ids == null) left = [];
  else {
    const drop = new Set();
    for (const id of ids) { const o = doc.model.get(id); if (o && o.key) drop.add(o.key); }
    left = was.filter((k) => !drop.has(k));
  }
  if (left.length === was.length) return { shown: 0, total: was.length };
  const next = { ...e };
  if (left.length) next.hid = left; else delete next.hid;
  inChange(doc, label, () => doc.update(e.id, next, map));
  return { shown: was.length - left.length, total: left.length };
}
