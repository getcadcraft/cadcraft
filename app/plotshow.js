/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plotshow.js (MW.849) — Show plot styles: the drawing on screen with the colours, lineweights and screening its plot style table
 * prints. No DOM. Only the picture changes: no object, layer or file is touched. Off until asked, per drawing and tab; a drawing
 * that came from a file is remembered in this browser. Pens come from plotstyle.js, the same as the PDF writer's.
 *
 *   createPlotShow({ load() → [key], save([key]), prefs() → { style, ink } })
 *     shown(doc, lay)      is it on for that tab (lay: a sheet of doc.layouts, null = Model)
 *     set(doc, lay, on)
 *     table(doc, lay)      → { name, table }: the sheet's own, else the Plot dialog's default; table null when the file names one
 *                            that is not here (the drawing then shows as it is)
 *     pens(doc, lay)       → screenPens(table) while shown, else null
 */
import { applyPen, builtinTable, findTable, styleNameFor, defaultStyleName } from './plotstyle.js';

const FILE_NAME = /\.[a-z0-9]{2,6}$/i, KEEP = 200;

/** A table as the view draws it: color(c) and lw(lw, c) for one stroke, each pair worked out once. */
export function screenPens(table) {
  const made = new Map();
  const pen = (c, lw) => { const k = c + '|' + lw; let p = made.get(k); if (!p) made.set(k, (p = applyPen(table, c, lw))); return p; };
  return { table, color: (c) => pen(c, -3).color, lw: (lw, c) => pen(c, lw ?? -3).lw, mono: !!table.builtin && table.name === 'monochrome' };
}

export function createPlotShow({ load = () => [], save = () => {}, prefs = () => ({}) } = {}) {
  const on = new Set(load() || []), made = new WeakMap(), builtins = new Map();
  const key = (doc, lay) => String(doc?.meta?.name || '') + '\u0001' + (lay ? lay.name : '');
  const kept = () => [...on].filter((k) => FILE_NAME.test(k.split('\u0001')[0])).slice(-KEEP);
  function table(doc, lay) {
    const name = styleNameFor(doc, lay) || defaultStyleName(doc, prefs());
    let tb = findTable(doc, name);
    if (tb?.builtin) { if (!builtins.has(tb.name)) builtins.set(tb.name, builtinTable(tb.name)); tb = builtins.get(tb.name); }
    return { name: tb ? tb.name : name, table: tb };
  }
  return {
    table,
    shown: (doc, lay) => on.size > 0 && on.has(key(doc, lay)),
    set(doc, lay, v) { const k = key(doc, lay); on.delete(k); if (v) on.add(k); save(kept()); },
    pens(doc, lay) {
      if (!this.shown(doc, lay)) return null;
      const tb = table(doc, lay).table;
      if (!tb) return null;
      let p = made.get(tb);
      if (!p) made.set(tb, (p = screenPens(tb)));
      return p;
    },
  };
}
