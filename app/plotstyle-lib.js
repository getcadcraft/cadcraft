/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plotstyle-lib.js — the plot style tables kept on this computer for every drawing, as AutoCAD's Plot Styles folder.
 * A table imported in the plot style dialog (CTB, STB or our own file) goes into the drawing, as before, and here too, so
 * any drawing opened later lists it (plotstyle.js setTableLibrary: after the drawing's own tables) and plotting with it
 * copies it into that drawing (plot-ui.js setPlotStyle → tablesWith). Deleting a table in the dialog takes it out of here.
 * Kept in localStorage (the page's own storage: the Studio keeps it between sessions); each table is cleaned on reading.
 *
 *   readLibrary() → [table…]   keepInLibrary(table)   dropFromLibrary(name)
 */
import { cleanTable, MAX_TABLES, setTableLibrary } from './plotstyle.js';

const KEY = 'cadcraft.plotStyleLibrary.v1';
const same = (a, b) => String(a ?? '').trim().replace(/\.ctb$/i, '').toLowerCase() === String(b ?? '').trim().replace(/\.ctb$/i, '').toLowerCase();
let cache = null;

export function readLibrary() {
  if (cache) return cache;
  let list = [];
  try { const a = JSON.parse(globalThis.localStorage?.getItem(KEY) || '[]'); if (Array.isArray(a)) list = a; } catch { list = []; }
  cache = [];
  for (const x of list.slice(0, MAX_TABLES)) { const r = cleanTable(x); if (r.ok && !cache.some((tb) => same(tb.name, r.table.name))) cache.push(r.table); }
  return cache;
}

function write(list) {
  cache = list;
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(list)); } catch { /* storage full or off: the table is still in the drawing */ }
}

export function keepInLibrary(table) {
  const r = cleanTable(table);
  if (!r.ok) return false;
  const list = readLibrary().filter((tb) => !same(tb.name, r.table.name));
  list.push(r.table);
  write(list.slice(-MAX_TABLES));
  return true;
}

export function dropFromLibrary(name) {
  const list = readLibrary();
  if (list.some((tb) => same(tb.name, name))) write(list.filter((tb) => !same(tb.name, name)));
}

setTableLibrary(readLibrary);
