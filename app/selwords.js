/* SPDX-License-Identifier: Apache-2.0 */
/**
 * selwords.js — ORS2.8: the one-word "select all of a kind" commands (SELLINE, SELCRV, SELDIM, SELTEXT, SELCOLOR, SELLAYER, SELDUP and
 * the rest). One engine, DOM-free; selwords-cmd.js registers the commands. Each adds to the current selection and says how many it added.
 *
 *   WORDS                         [{ name, aliases, kind, needs }]  needs: 'color' | 'layer' | null
 *   pick(kind, pool, ctx) → [ids]   pool = the editable objects; ctx { current:Set, previous:Set, last:id, value }
 *   addTo(current, ids) → { next: Set, added: n }   the new selection (keeps the windows STRETCH reads) and how many were new
 *   sameColor(a, b)  colourOf(e, doc)
 */
import { planOverkill } from './overkill.js';

const TYPES = {
  line: ['line'], arc: ['arc'], circle: ['circle'], ellipse: ['ellipse'], poly: ['poly'], hatch: ['hatch'], block: ['insert'], point: ['point'],
  text: ['text', 'mtext'], dim: ['dim'],
  crv: ['arc', 'circle', 'ellipse', 'poly', 'spline'],   // curves: everything that is not straight and not a note
};

export const WORDS = [
  { name: 'SELLINE', aliases: [], kind: 'line' },
  { name: 'SELCRV', aliases: ['SELCURVE'], kind: 'crv' },
  { name: 'SELARC', aliases: [], kind: 'arc' },
  { name: 'SELCIRCLE', aliases: [], kind: 'circle' },
  { name: 'SELPOLY', aliases: ['SELPOLYLINE'], kind: 'poly' },
  { name: 'SELHATCH', aliases: [], kind: 'hatch' },
  { name: 'SELBLOCK', aliases: ['SELINSERT'], kind: 'block' },
  { name: 'SELPOINT', aliases: [], kind: 'point' },
  { name: 'SELDIM', aliases: [], kind: 'dim' },
  { name: 'SELTEXT', aliases: [], kind: 'text' },
  { name: 'SELCOLOR', aliases: ['SELCOLOUR'], kind: 'color', needs: 'color' },
  { name: 'SELLAYER', aliases: [], kind: 'layer', needs: 'layer' },
  { name: 'SELDUP', aliases: ['SELDUPLICATES'], kind: 'dup' },
  { name: 'SELALL', aliases: [], kind: 'all' },
  { name: 'SELNONE', aliases: [], kind: 'none' },
  { name: 'SELINVERT', aliases: [], kind: 'invert' },
  { name: 'SELLAST', aliases: [], kind: 'last' },
  { name: 'SELPREV', aliases: ['SELPREVIOUS'], kind: 'previous' },
];

/** The colour an object is drawn with: its own, else its layer's (BYLAYER). Numbers and '#rrggbb' strings compare by value. */
export function colourOf(e, doc) {
  let c = e.color;
  if (c === undefined || c === null) c = doc?.layers?.get(e.layer)?.color ?? 7;
  return typeof c === 'string' ? c.toLowerCase() : c;
}
export const sameColor = (a, b) => a === b || (typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase());

export function pick(kind, pool, ctx = {}) {
  const doc = ctx.doc;
  if (TYPES[kind]) return pool.filter((e) => TYPES[kind].includes(e.type)).map((e) => e.id);
  switch (kind) {
    case 'all': return pool.map((e) => e.id);
    case 'none': return [];
    case 'invert': { const cur = ctx.current || new Set(); return pool.filter((e) => !cur.has(e.id)).map((e) => e.id); }
    case 'last': { const e = ctx.last != null ? pool.find((x) => x.id === ctx.last) : null; return e ? [e.id] : []; }
    case 'previous': { const p = ctx.previous || new Set(); return pool.filter((e) => p.has(e.id)).map((e) => e.id); }
    case 'color': return pool.filter((e) => sameColor(colourOf(e, doc), ctx.value)).map((e) => e.id);
    case 'layer': { const v = String(ctx.value ?? '').toLowerCase(); return pool.filter((e) => String(e.layer ?? '0').toLowerCase() === v).map((e) => e.id); }
    case 'dup': {   // the extra copies: what OVERKILL would delete as a repeat (same geometry and properties), the first of each stays out
      if (!doc) return [];
      const plan = planOverkill(doc, pool.map((e) => e.id), { overlap: false, ends: false });
      return [...plan.remove];
    }
    default: return [];
  }
}

/** SELINVERT replaces the selection with the rest, the others add. → { next, added, removed } */
export function addTo(current, ids, replace = false) {
  const next = replace ? new Set() : new Set(current);
  if (!replace && current?.windows) next.windows = [...current.windows];
  let added = 0;
  for (const id of ids) if (!next.has(id)) { next.add(id); added++; }
  return { next, added, removed: replace ? [...(current || [])].filter((id) => !next.has(id)).length : 0 };
}
