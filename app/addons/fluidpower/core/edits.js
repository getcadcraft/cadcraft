/* SPDX-License-Identifier: Apache-2.0 */
/**
 * edits.js: changes to the drawing the palettes make, each ONE undo step (FX.760). DOM-free: they work on a Doc.
 *   setAttrs(doc, entityId, { ATTR: 'text' }, label)   write attributes of one part
 *   setPartTable(doc, entityId, tag, points, label)    write SCHED / LFORCE / LTORQUE from [[t, v]] (SI)
 *   setRunSettings(doc, { medium, tEnd, maxStep, rtol, init, mediumOpt })   the FP_SETTINGS insert (made when missing)
 *   readSettings(doc)                                   -> the same object from the drawing
 */
import { readMeta } from './blocks.js';
import { putSettings } from './todrawing.js';
import { tableText, parseTable, parseMediumOpt, scanDrawing } from './fromdrawing.js';

export function setAttrs(doc, id, attrs, label = 'FPEDIT') {
  const e = doc.get(id);
  if (!e || e.type !== 'insert') return 0;
  const had = e.attrs || {}, diff = {};
  for (const [k, v] of Object.entries(attrs)) if (String(had[k] ?? '') !== String(v)) diff[k] = String(v);
  const n = Object.keys(diff).length;
  if (!n) return 0;
  doc.change(label, () => { doc.update(e.id, { ...e, attrs: { ...had, ...diff } }); });
  return n;
}
export const setPartTable = (doc, id, tag, points, label) => setAttrs(doc, id, { [tag]: tableText(points) }, label);
export function readSettings(doc) {
  const sc = scanDrawing({ map: doc.space, blocks: doc.blocks }, {});
  const a = sc.settings ? sc.settings.attrs : {};
  const n = (s) => (String(s ?? '').trim() !== '' && Number.isFinite(Number(s)) ? Number(s) : undefined);
  return { medium: String(a.MEDIUM || ''), tEnd: n(a.TEND), maxStep: n(a.MAXSTEP), rtol: n(a.RTOL), init: String(a.INIT || ''), mediumOpt: parseMediumOpt(a.MEDIUMOPT), at: sc.settings ? sc.settings.e : null };
}
export function setRunSettings(doc, patch, label = 'FPSETTINGS') {
  const cur = readSettings(doc), next = { ...cur, ...patch, mediumOpt: { ...cur.mediumOpt, ...(patch.mediumOpt || {}) } };
  for (const k of Object.keys(next.mediumOpt)) if (next.mediumOpt[k] === null || next.mediumOpt[k] === undefined) delete next.mediumOpt[k];
  doc.change(label, () => { putSettings(doc, next, doc.space, patch.at || undefined); });
  return next;
}
export { parseTable, tableText, readMeta };
