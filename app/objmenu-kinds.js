/* SPDX-License-Identifier: Apache-2.0 */
/**
 * objmenu-kinds.js: the plain part of the Object menu (0.14 MW.325), no page needed so a Node test can run it.
 * An object's type is sorted into a KIND; each kind has a panel of commands that fit it (command text as typed at the command line).
 * The person can change a kind's panel in Settings (objPanels { kind: [command text, …] }); a command that no longer exists is left out.
 */
export const KINDS = ['line', 'poly', 'text', 'hatch', 'insert', 'dim', 'viewport', 'other'];
export const GENERAL = ['MOVE', 'COPY', 'ROTATE', 'ERASE', 'MATCHPROP'];
export const MAX_PANEL = 12;

export const DEFAULT_PANELS = {
  line: ['TRIM', 'EXTEND', 'LENGTHEN', 'BREAK', 'OFFSET'],
  poly: ['PEDIT', 'JOIN', 'EXPLODE', 'OFFSET', 'BREAK'],
  text: ['TEXTEDIT', 'STYLE', 'TXT2MTXT', 'TEXTTOFRONT'],
  hatch: ['HATCHEDIT', 'HATCHGENERATEBOUNDARY', 'ORIGINMARK', 'HATCHTOBACK'],
  insert: ['BEDIT', 'ATTEDIT', 'EXPLODE', 'BURST'],
  dim: ['DIMTEDIT', 'DIMSTYLE', 'DIMEDIT', 'DIMBREAK'],
  viewport: ['VPLAYER', 'VPCLIP', 'VPHIDE', 'VPSHOW', 'VP3D', 'VP3DTAB'],
  other: ['TRIM', 'EXTEND', 'BREAK', 'OFFSET', 'FILLET'],
};

const TYPE_KIND = { line: 'line', xline: 'line', ray: 'line', poly: 'poly', text: 'text', mleader: 'text', hatch: 'hatch', insert: 'insert', dim: 'dim', viewport: 'viewport' };

export function kindOf(type) { return TYPE_KIND[type] || 'other'; }

/** The kind every object of the list shares, or '' for a mixed list (or an empty one). */
export function sharedKind(ents) {
  let k = '';
  for (const e of ents) { const x = kindOf(e.type); if (!k) k = x; else if (k !== x) return ''; }
  return k;
}

/** How many of each type: [{ type, n }] in the order first met. */
export function countsOf(ents) {
  const m = new Map();
  for (const e of ents) m.set(e.type, (m.get(e.type) || 0) + 1);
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
