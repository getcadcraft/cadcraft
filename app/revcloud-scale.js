/* SPDX-License-Identifier: Apache-2.0 */
/**
 * revcloud-scale.js — how long the arcs of a new revision cloud are (MW.230). DOM-free.
 *
 * The choice is kept with the drawing in doc.current.revcloud = { scale: 'f' | 'a', arc?, paper? } and saved in the file with the
 * other "current" values (session-file.js):
 *   'f' Fixed       `arc` is the length in drawing units (not set = 4 × the dimension text height × the dimension scale);
 *   'a' Annotation  `paper` is the length in millimetres on paper (not set = 10 mm); in the model it is that × the drawing's
 *                   annotation scale in drawing units, on a sheet it is that on the sheet itself.
 *
 *   revcloudSetting(doc) → { scale, arc, paper }     with the defaults filled in
 *   revcloudRatio(doc)   → the n of 1:n that applies where a cloud is drawn now (1 on a sheet)
 *   revcloudArc(doc)     → the arc length in drawing units to draw with now
 *   setRevcloud(doc, patch)                          keeps the choice; the drawing then needs saving
 */
import { annoScaleOf } from './anno-scale-cad.js';
import { modelOf } from './annoscale.js';
import { mmPerDrawingUnit } from './units.js';

export const PAPER_ARC_MM = 10;

export function revcloudSetting(doc) {
  const s = doc.current.revcloud || {}, dim = doc.current.dim || {};
  return { scale: s.scale === 'a' ? 'a' : 'f', arc: s.arc > 0 ? s.arc : (dim.txt || 2.5) * (dim.scale || 1) * 4, paper: s.paper > 0 ? s.paper : PAPER_ARC_MM };
}
export const revcloudRatio = (doc) => (doc.layout ? 1 : annoScaleOf(doc));
export function revcloudArc(doc) {
  const s = revcloudSetting(doc);
  if (s.scale !== 'a') return s.arc;
  const unitMm = doc.layout ? (doc.layout.paper?.unit === 'in' ? 25.4 : 1) : mmPerDrawingUnit(doc.meta.lunits, doc.meta.units) || 1;
  const v = modelOf(s.paper, revcloudRatio(doc), unitMm);
  return v > 0 ? v : s.arc;
}
export function setRevcloud(doc, patch) {
  doc.current.revcloud = { ...(doc.current.revcloud || {}), ...patch };
  doc.touch();
}
