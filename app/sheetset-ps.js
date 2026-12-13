/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheetset-ps.js — one page setup for a whole sheet set's plot (MW.338). DOM-free.
 *
 *   setupsIn(doc) → [name] · pickSetup(doc, name) → { ps, setup } | null     the named page setups of a drawing (the set's template by default)
 *   overrideFrame(ps, setup, layout) → the frame layoutSheet takes: the sheet on the setup's paper, as the setup says
 *     (area "layout": the whole sheet fitted on the paper; "extents" / "window" as the page setup of a sheet does; its scale, centring and offset)
 *   The frame is used for the plot only: nothing is written into the sheet.
 */
import { listSetups, findSetup, paperFor } from './pagesetup.js';

export const setupsIn = (doc) => listSetups(doc?.meta?.pageSetups).map((s) => s.name);
export function pickSetup(doc, name) {
  const ps = doc?.meta?.pageSetups, setup = findSetup(ps, name);
  return setup ? { ps, setup } : null;
}

export function overrideFrame(ps, setup, layout) {
  const pp = paperFor(ps, setup), p = layout.paper;
  const area = setup.area === 'window' && setup.window ? 'window' : setup.area === 'extents' ? 'extents' : 'window';
  const window = area === 'window' ? (setup.area === 'window' ? setup.window : { minX: p.x0, minY: p.y0, maxX: p.x0 + p.w, maxY: p.y0 + p.h }) : null;   // "layout" (or no window): the whole sheet
  return { area, window, n: setup.scale || null, paper: pp, margins: pp.margins, offset: setup.center ? null : { x: setup.ox || 0, y: setup.oy || 0 } };
}
