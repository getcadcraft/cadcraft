/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layerstates.js — ORS3.8: layer states. DOM-free. A state is a name (and a note) and what every layer was set to when it was saved:
 * on, frozen, locked, plot, color, linetype, lineweight, frozen in new viewports, plot style and, for a layer that carries them,
 * transparency and a description. Restoring puts those back, for the properties you choose, as ONE undo step.
 *
 *   state = { name, description, saved (ISO date, UTC), current (layer name), layers: [{ name, on, frozen, locked, plot, color,
 *             linetype, lineweight, newVpFrozen?, pstyle?, transparency?, description? }] }
 *   RESTORE_KEYS                     the properties a restore can take: on frozen locked plot color linetype lineweight vpfreeze pstyle
 *                                    transparency description current
 *   cleanStates(v) → [state]         untrusted data (a file) made safe
 *   statesOf(doc) · getState(doc, name)
 *   saveState(doc, name, { description, overwrite }) → { ok, name, n, replaced } | { ok:false, error: 'name' | 'exists' | 'many' | 'none' }
 *   restoreState(doc, name, { props, offOthers }) → { ok, restored, missing[], off[], kept?, changed } | { ok:false, error:'missing' }
 *        props: keys from RESTORE_KEYS (default DEFAULT_KEYS: all but the current layer). offOthers: turn off layers that are not in the state (the current layer stays on).
 *        A layer the drawing no longer has is left out (listed in `missing`), not made again. The current layer is never turned off or
 *        frozen (the rule of the layer manager): it keeps on and thawed and is named in `kept`.
 *   renameState(doc, from, to) → boolean · deleteState(doc, name) → boolean · describeState(doc, name, text) → boolean
 *   stateSummary(state) → { layers, on, frozen, locked }
 * Saved with the drawing in CadCraft's own record (doc.meta.layerStates, written by classes-file.js into the classes block of DXF and
 * DWG). The standard layer state records other programs keep are not read or written here; they are carried through untouched.
 */

import { makeBookColor, bookText } from './book-color.js';   // FX.860

const CTRL = /[\u0000-\u001f\u007f]/g, MAX = 200, MAX_LAYERS = 50000;
const nameOf = (s) => String(s ?? '').replace(CTRL, '').trim().slice(0, 255);
const textOf = (s) => String(s ?? '').replace(CTRL, ' ').trim().slice(0, 1000);
const bool = (v, d) => (v === true || v === false ? v : d);

/** The properties a restore can take, in the order a dialog lists them. */
export const RESTORE_KEYS = ['on', 'frozen', 'locked', 'plot', 'color', 'linetype', 'lineweight', 'vpfreeze', 'pstyle', 'transparency', 'description', 'current'];
/** What a restore takes when nothing is chosen: every property but the current layer (a state remembers it; ask for it by name). */
export const DEFAULT_KEYS = RESTORE_KEYS.filter((k) => k !== 'current');
const FIELD = { vpfreeze: 'newVpFrozen' };   // a key that is named differently on the layer

function cleanColor(c) {
  if (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c.trim())) return c.trim().toLowerCase();
  return Number.isInteger(c) && c >= 0 && c <= 256 ? c : 7;
}

export function cleanLayer(l) {
  const o = l && typeof l === 'object' ? l : {};
  const name = nameOf(o.name);
  if (!name) return null;
  const r = {
    name, on: bool(o.on, true), frozen: bool(o.frozen, false), locked: bool(o.locked, false), plot: bool(o.plot, true), color: cleanColor(o.color),
    linetype: typeof o.linetype === 'string' && o.linetype ? o.linetype.replace(CTRL, '').slice(0, 255) : 'Continuous',
    lineweight: Number.isFinite(o.lineweight) && Math.abs(o.lineweight) <= 10000 ? o.lineweight : -3,
  };
  if (o.newVpFrozen === true) r.newVpFrozen = true;
  if (typeof o.pstyle === 'string' && o.pstyle) r.pstyle = o.pstyle.replace(CTRL, '').slice(0, 64);
  if (Number.isFinite(o.transparency) && o.transparency >= 0 && o.transparency <= 90) r.transparency = o.transparency;
  if (typeof o.description === 'string' && o.description) r.description = textOf(o.description);
  const b = o.bookColor && makeBookColor(o.bookColor.book, o.bookColor.name, o.bookColor.color);   // FX.860: the color book name of its color
  if (b && b.color === r.color) r.bookColor = b;
  return r;
}

export function cleanStates(v) {
  if (!Array.isArray(v)) return [];
  const out = [], seen = new Set();
  for (const s of v.slice(0, MAX)) {
    const name = nameOf(s?.name);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const have = new Set(), layers = [];
    for (const l of (Array.isArray(s.layers) ? s.layers : []).slice(0, MAX_LAYERS)) { const c = cleanLayer(l); if (c && !have.has(c.name)) { have.add(c.name); layers.push(c); } }
    const saved = typeof s.saved === 'string' && !Number.isNaN(Date.parse(s.saved)) ? new Date(s.saved).toISOString() : '';
    out.push({ name, description: textOf(s.description), saved, current: nameOf(s.current), layers });
  }
  return out;
}

export const statesOf = (doc) => (Array.isArray(doc?.meta?.layerStates) ? doc.meta.layerStates : []);
const low = (s) => String(s ?? '').toLowerCase();
export const getState = (doc, name) => statesOf(doc).find((s) => low(s.name) === low(name)) || null;
const put = (doc, label, next) => doc.change(label, () => doc.setMeta({ layerStates: next.length ? next : null }));

/** Save what every layer is set to now. The same name (any case) is refused unless `overwrite`, which replaces it and keeps its spelling. */
export function saveState(doc, name, { description = '', overwrite = false } = {}) {
  const n = nameOf(name);
  if (!n) return { ok: false, error: 'name' };
  const list = statesOf(doc), at = list.findIndex((s) => low(s.name) === low(n));
  if (at >= 0 && !overwrite) return { ok: false, error: 'exists', name: list[at].name };
  if (at < 0 && list.length >= MAX) return { ok: false, error: 'many' };
  const layers = [...doc.layers.values()].map(cleanLayer).filter(Boolean);
  const keepNote = at >= 0 && !String(description ?? '').trim() ? list[at].description : textOf(description);
  const s = { name: at >= 0 ? list[at].name : n, description: keepNote, saved: new Date().toISOString(), current: doc.current.layer, layers };
  const next = list.slice();
  if (at >= 0) next[at] = s; else next.push(s);
  put(doc, 'LAYERSTATE', next);
  return { ok: true, name: s.name, n: layers.length, replaced: at >= 0 };
}

/** What a restore would do, without doing it: the changed layers, so a dialog can say "12 layers change". */
export function planRestore(doc, name, opts = {}) {
  const st = getState(doc, name);
  if (!st) return null;
  const keys = new Set((Array.isArray(opts.props) ? opts.props : DEFAULT_KEYS).filter((k) => RESTORE_KEYS.includes(k)));
  const offOthers = !!opts.offOthers;
  const cur = doc.layerState();
  const byName = new Map(cur.list.map((l) => [l.name, l]));
  const inState = new Set(st.layers.map((l) => l.name));
  const missing = [], off = [], touched = new Set();
  for (const sl of st.layers) {
    const l = byName.get(sl.name);
    if (!l) { missing.push(sl.name); continue; }
    const eff = cleanLayer(l) || {};   // what the layer is set to, with the defaults a layer without a linetype or lineweight means
    for (const k of keys) {
      if (k === 'current') continue;
      const f = FIELD[k] || k;
      const had = eff[f], want = sl[f];
      if (want === undefined) { if (had !== undefined && (k === 'vpfreeze' || k === 'pstyle' || k === 'transparency' || k === 'description')) { delete l[f]; touched.add(l.name); } continue; }
      if (had !== want) { l[f] = want; touched.add(l.name); }
    }
    const nameIn = (x) => (x.bookColor ? bookText(x.bookColor) + ' ' + x.bookColor.color : '');
    if (keys.has('color') && nameIn(eff) !== nameIn(sl)) { if (sl.bookColor) l.bookColor = { ...sl.bookColor }; else delete l.bookColor; touched.add(l.name); }   // FX.860
  }
  if (keys.has('current') && st.current && byName.has(st.current) && cur.current !== st.current) { cur.current = st.current; touched.add(st.current); }
  if (offOthers) for (const l of cur.list) if (!inState.has(l.name) && l.name !== cur.current && l.on !== false) { l.on = false; off.push(l.name); touched.add(l.name); }
  // the current layer stays on and thawed
  const kept = [];
  const c = byName.get(cur.current);
  if (c && (c.on === false || c.frozen)) { c.on = true; c.frozen = false; kept.push(c.name); }
  return { state: cur, missing, off, kept, changed: touched.size, restored: st.layers.length - missing.length };
}

export function restoreState(doc, name, opts = {}) {
  const p = planRestore(doc, name, opts);
  if (!p) return { ok: false, error: 'missing' };
  if (JSON.stringify(p.state) !== JSON.stringify(doc.layerState())) {
    doc.change('LAYERSTATE', () => doc.setLayerState(p.state));
    doc.emitLayers();
  }
  return { ok: true, restored: p.restored, missing: p.missing, off: p.off, kept: p.kept, changed: p.changed };
}

export function renameState(doc, from, to) {
  const n = nameOf(to), list = statesOf(doc);
  if (!n || list.some((s) => low(s.name) === low(n) && low(s.name) !== low(from))) return false;
  const at = list.findIndex((s) => low(s.name) === low(from));
  if (at < 0) return false;
  const next = list.slice(); next[at] = { ...list[at], name: n };
  put(doc, 'LAYERSTATE', next);
  return true;
}

export function deleteState(doc, name) {
  const list = statesOf(doc), next = list.filter((s) => low(s.name) !== low(name));
  if (next.length === list.length) return false;
  put(doc, 'LAYERSTATE', next);
  return true;
}

export function describeState(doc, name, text) {
  const list = statesOf(doc), at = list.findIndex((s) => low(s.name) === low(name));
  if (at < 0) return false;
  const next = list.slice(); next[at] = { ...list[at], description: textOf(text) };
  put(doc, 'LAYERSTATE', next);
  return true;
}

export function stateSummary(s) {
  const ls = s?.layers || [];
  return { layers: ls.length, on: ls.filter((l) => l.on !== false && !l.frozen).length, frozen: ls.filter((l) => l.frozen).length, locked: ls.filter((l) => l.locked).length };
}
