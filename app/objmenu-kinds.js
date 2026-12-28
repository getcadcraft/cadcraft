/* SPDX-License-Identifier: Apache-2.0 */
/**
 * objmenu-kinds.js: the plain part of the Object menu (0.14 MW.325), no page needed so a Node test can run it.
 * An object's type is sorted into a KIND; each kind has a panel of commands that fit it (command text as typed at the command line).
 * The person can change a kind's panel in Settings (objPanels { kind: [command text, …] }); a command that no longer exists is left out.
 */
export const KINDS = ['line', 'poly', 'arc', 'circle', 'spline', 'text', 'hatch', 'insert', 'table', 'picture', 'dim', 'viewport', 'other'];
export const GENERAL = ['MOVE', 'COPY', 'ROTATE', 'ERASE', 'MATCHPROP'];
export const MAX_PANEL = 12;

export const DEFAULT_PANELS = {
  line: ['TRIM', 'EXTEND', 'LENGTHEN', 'BREAK', 'OFFSET'],
  poly: ['PEDIT', 'JOIN', 'EXPLODE', 'OFFSET', 'BREAK'],
  arc: ['LENGTHEN', 'JOIN', 'TRIM', 'EXTEND', 'BREAK', 'OFFSET', 'FILLET'],
  circle: ['BREAK', 'OFFSET', 'TRIM', 'FILLET'],
  spline: ['SPLINEDIT F', 'SPLINEDIT E', 'SPLINEDIT O X', 'SPLINEDIT P'],
  table: ['TABLEDIT', 'TABLEDIT R I', 'TABLEDIT C I', 'TABLEDIT M', 'TABLEEXPORT'],
  picture: ['IMAGECLIP', 'IMAGEADJUST', 'IMAGE'],
  text: ['TEXTEDIT', 'STYLE', 'TXT2MTXT', 'TEXTTOFRONT'],
  hatch: ['HATCHEDIT', 'HATCHGENERATEBOUNDARY', 'ORIGINMARK', 'HATCHTOBACK'],
  insert: ['BEDIT', 'ATTEDIT', 'EXPLODE', 'BURST'],
  dim: ['DIMTEDIT', 'DIMSTYLE', 'DIMEDIT', 'DIMBREAK'],
  viewport: ['VPMODEL', 'VPLAYER', 'VPCLIP', 'VPHIDE', 'VPSHOW', 'VP3D', 'VP3DTAB'],
  other: ['TRIM', 'EXTEND', 'BREAK', 'OFFSET', 'FILLET'],
};

const TYPE_KIND = { arc: 'arc', circle: 'circle', spline: 'spline', line: 'line', xline: 'line', ray: 'line', poly: 'poly', text: 'text', mleader: 'text', hatch: 'hatch', insert: 'insert', dim: 'dim', viewport: 'viewport' };

export function kindOf(type) { return TYPE_KIND[type] || 'other'; }

/** The values a kind's panel sets in place: the Properties panel's own geometry fields (its group = the kind). */
export const KIND_FIELDS = { arc: ['r', 'a0', 'a1'], circle: ['r', 'd'] };

/** The kind every object of the list shares, or '' for a mixed list (or an empty one). `kind` sorts one object (a table and a picture are block references, told apart by the page). */
export function sharedKind(ents, kind = (e) => kindOf(e.type)) {
  let k = '';
  for (const e of ents) { const x = kind(e); if (!k) k = x; else if (k !== x) return ''; }
  return k;
}

/** How many of each type: [{ type, n }] in the order first met. `key` names an object's type (default: its own). */
export function countsOf(ents, key = (e) => e.type) {
  const m = new Map();
  for (const e of ents) { const k = key(e); m.set(k, (m.get(k) || 0) + 1); }
  return [...m].map(([type, n]) => ({ type, n }));
}

/** Clean what was stored: only known kinds, arrays of short strings, at most MAX_PANEL. */
export function cleanPanels(v) {
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of KINDS) {
    if (!Array.isArray(v[k])) continue;
    out[k] = v[k].filter((s) => typeof s === 'string' && s.trim() && s.length <= 60).map((s) => s.trim()).slice(0, MAX_PANEL);
  }
  return out;
}

/** A comma or line separated list typed in Settings → the command texts. */
export function parseList(text) {
  return String(text || '').split(/[,\n;]+/).map((s) => s.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, MAX_PANEL);
}

/** The commands of a kind's panel: the person's list when there is one, else the default; unknown commands dropped. */
export function panelFor(kind, userPanels, known) {
  const mine = userPanels && Array.isArray(userPanels[kind]) ? userPanels[kind] : null;
  const list = mine || DEFAULT_PANELS[kind] || [];
  return list.filter((c) => !known || known(c));
}

/** Leave out the spline editing entries that cannot act: they edit one spline, and fit points exist only on a fit spline. */
export function fitting(kind, list, ents) {
  if (kind !== 'spline') return list;
  return list.filter((c) => !/^SPLINEDIT\b/i.test(c) || (ents.length === 1 && (!/^SPLINEDIT\s+F\b/i.test(c) || !!ents[0].fit)));
}

/** The general panel's commands that exist. */
export function generalPanel(known) { return GENERAL.filter((c) => !known || known(c)); }

/** Should the mark show: a command is not running, an object is under the pointer. */
export function markWanted({ on, busy, waiting, dialogOpen, in3d, hitId }) {
  return !!on && !busy && !waiting && !dialogOpen && !in3d && hitId != null;
}

/** Has the pointer rested: it moved no more than tol px since the last move, for at least ms. */
export function hasRested(from, to, elapsed, ms = 450, tol = 4) {
  return elapsed >= ms && Math.hypot(to.x - from.x, to.y - from.y) <= tol;
}
