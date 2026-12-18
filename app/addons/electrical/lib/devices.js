/* SPDX-License-Identifier: Apache-2.0 */
/**
 * devices.js — device tags in the IEC 81346 style (0.4 part 2, E.3) and cross-references (E.4). DOM-free.
 *
 * Tags. A symbol's TAG attribute is the product part of its designation ("-K3"); FUNC ("=A1", the plant) and LOC
 * ("+S2", the location) are its own when set, else the sheet frame's PLANT and LOC — so the full designation is
 * "=A1+S2-K3" (model.js `fullTag`). Everything with one full designation is ONE device: a coil and its contacts, a
 * pushbutton's contact blocks, the three poles of a breaker drawn apart.
 * `autoTag` gives untagged symbols a tag from the sheet's path grid: the IEC 81346-2 class letter (symbols.js LETTERS)
 * + sheet + two-digit path ("-K204" = sheet 2, path 4; a second one on that path "-K204.2"), or simply the next number
 * per letter ("-K1, -K2", scheme `sequential`). Contacts are never tagged automatically: they take their coil's tag.
 * Terminals get a strip ("-X1" unless told) and the next free terminal number in it (attribute P1).
 *
 * Cross-references. A coil's attributes XREF1…XREF8 list its contacts ("NO 13-14 /2.5" = a make contact, pins 13-14,
 * sheet 2 path 5 — the contact mirror); each contact's XREF says where its coil is ("/1.4"). `updateXrefs` recomputes
 * them for the whole drawing, so they follow any edit on any sheet (main.js runs it after every change).
 */

import { LETTERS, addFieldDefs, PLC_FIELDS } from './symbols.js';
import { fullTag, placeOrder, cmpNumber, flagOn, bridgeLinks, terminalLevel } from './model.js';
import { t } from './text.js';

export const XREF_LINES = 8;

/** A contact or coil ticked External: its counterpart is in another system, so the checks accept it (EXT = 1). */
export const isExternal = (d) => !!d && (d.ext !== undefined ? d.ext : flagOn(d.attrs?.EXT));
/** A symbol ticked Second drawing: a repeat of a device drawn in full elsewhere, left out of lists, nets and checks (REP = 1). */
export const isRep = (d) => !!d && (d.rep !== undefined ? d.rep : flagOn(d.attrs?.REP));

/** The number of poles to show above a tag (POLES, a whole number 1 to 9; a multi-pole symbol ignores it) or 0. */
export function polesOf(d) {
  if (!d || d.meta?.poles || d.role === 'terminal' || d.role === 'plc') return 0;
  const s = String(d.attrs?.POLES ?? '').trim();
  return /^[1-9]$/.test(s) ? Number(s) : 0;
}
/** The mark drawn beside the number: one slanted stroke per pole, three at most. */
export const poleMark = (n) => (n > 0 ? '/'.repeat(Math.min(n, 3)) : '');

/** The lines of a device's own function text (DESC, DESC2 … DESC4; empty lines left out). */
export const descLines = (d) => ['DESC', 'DESC2', 'DESC3', 'DESC4'].map((k) => String(d?.attrs?.[k] ?? '').trim()).filter(Boolean);

/**
 * MW.60: what a device is for, as one line for lists: its own function text (lines joined with " / "), else the free function
 * text (ELFUNCTEXT) whose span covers its path on its sheet (the narrowest one wins), else ''.
 */
export function functionOf(model, d) {
  const own = descLines(d);
  if (own.length) return own.join(' / ');
  if (!d?.path) return '';
  let best = null;
  for (const f of model.functexts || []) {
    if (f.sheet !== d.sheet || !f.lines.length || !f.span || d.path < f.span[0] || d.path > f.span[1]) continue;
    if (!best || f.span[1] - f.span[0] < best.span[1] - best.span[0]) best = f;
  }
  return best ? best.lines.join(' / ') : '';
}

/** The extra fields a device carries that an old block definition may lack: lines 2 to 4 of the function text, a bridge tick. */
const hasExtras = (d) => ['DESC2', 'DESC3', 'DESC4', 'BRIDGE', 'TYPE', ...(d.role === 'plc' ? PLC_FIELDS : [])].some((k) => String(d.attrs?.[k] ?? '').trim() !== '');

// ------------------------------------------------------------------------------------------------ tags

/** "-K204" → {letter: 'K', rest: '204'}; "=A1+S2-K3" → the product part only. */
export function splitTag(tag) {
  const s = String(tag || '').trim();
  const m = /-([A-Za-z]{1,3})([^-+=]*)$/.exec(s);
  return m ? { letter: m[1].toUpperCase(), rest: m[2] } : null;
}

const NEEDS_TAG = new Set(['coil', 'device', 'plc', 'terminal']);

/**
 * Tag untagged symbols (inside a change). opts: scheme 'path' | 'sequential', all (retag everything but contacts and
 * terminals that have a tag), strip (terminal strip for untagged terminals), only (a Set of device uids to tag). → {tagged: [{device, tag}], terminals: n}.
 */
export function autoTag(doc, model, { scheme = 'path', all = false, strip = '-X1', only = null } = {}) {
  const mine = (d) => !only || only.has(d.uid);   // only: tag just these (a symbol being placed); the rest still count as taken
  const taken = new Set(model.devices.filter((d) => d.tag && !(all && NEEDS_TAG.has(d.role) && d.role !== 'terminal')).map((d) => d.fullTag));
  const out = { tagged: [], terminals: 0 };
  const todo = model.devices.filter((d) => mine(d) && NEEDS_TAG.has(d.role) && d.role !== 'terminal' && (all || !d.tag) && !d.rep && LETTERS[d.sym] !== '').sort(placeOrder);
  const seq = new Map();
  for (const d of todo) {
    const letter = LETTERS[d.sym] || 'A';
    let tag;
    if (scheme === 'sequential') {
      let n = seq.get(letter) || 1;
      while (taken.has(fullTag(d.func, d.loc, '-' + letter + n))) n++;
      tag = '-' + letter + n;
      seq.set(letter, n + 1);
    } else {
      const base = '-' + letter + d.sheet.number + String(d.path || 0).padStart(2, '0');
      tag = base;
      for (let k = 2; taken.has(fullTag(d.func, d.loc, tag)); k++) tag = base + '.' + k;
    }
    taken.add(fullTag(d.func, d.loc, tag));
    doc.update(d.id, { ...d.e, attrs: { ...(d.e.attrs || {}), TAG: tag } }, d.space.map);
    out.tagged.push({ device: d, tag });
  }
  // terminals: strip + next number
  const terms = model.devices.filter((d) => d.role === 'terminal');
  const usedNo = new Map();
  for (const d of terms) if (d.tag && String(d.attrs.P1 || '').trim()) { const k = fullTag(d.func, d.loc, d.tag); if (!usedNo.has(k)) usedNo.set(k, new Set()); usedNo.get(k).add(terminalLevel(d).no); }
  for (const d of terms.filter((x) => mine(x) && (!x.tag || !String(x.attrs.P1 || '').trim())).sort(placeOrder)) {
    const tag = d.tag || strip;
    const k = fullTag(d.func, d.loc, tag);
    if (!usedNo.has(k)) usedNo.set(k, new Set());
    const used = usedNo.get(k);
    let no = String(d.attrs.P1 || '').trim();
    if (!no) { let n = 1; while (used.has(String(n))) n++; no = String(n); used.add(no); if (terminalLevel(d).levels > 1) no += '.' + (Math.floor(Number(d.attrs.LEVEL) || 0) || 1); }
    else used.add(terminalLevel({ attrs: { ...d.attrs, P1: no } }).no);
    doc.update(d.id, { ...d.e, attrs: { ...(d.e.attrs || {}), TAG: tag, P1: no } }, d.space.map);
    out.terminals++;
  }
  return out;
}

/**
 * MW.524 Renumber the strip: every strip's terminal blocks get 1, 2, 3 … in drawing order (the place of a block's first part), gaps closed;
 * the levels of a block keep together ("3.1" to "3.3"). Terminals with no number are left alone. → the number of blocks changed.
 */
export function renumberStrips(doc, model) {
  const strips = new Map();
  for (const d of model.devices.filter((x) => x.role === 'terminal' && !x.rep && x.tag && String(x.attrs.P1 || '').trim())) {
    const k = d.fullTag;
    if (!strips.has(k)) strips.set(k, new Map());
    const lv = terminalLevel(d), blocks = strips.get(k), bk = lv.no;
    if (!blocks.has(bk)) blocks.set(bk, []);
    blocks.get(bk).push({ d, lv });
  }
  let changed = 0;
  for (const blocks of strips.values()) {
    const list = [...blocks.values()].sort((a, b) => placeOrder(a.map((x) => x.d).sort(placeOrder)[0], b.map((x) => x.d).sort(placeOrder)[0]));
    list.forEach((parts, i) => {
      const no = String(i + 1);
      let did = false;
      for (const { d, lv } of parts) {
        const want = lv.levels > 1 ? no + '.' + lv.level : no;
        if (want !== String(d.attrs.P1).trim()) { doc.update(d.id, { ...d.e, attrs: { ...(d.e.attrs || {}), P1: want } }, d.space.map); did = true; }
      }
      if (did) changed++;
    });
  }
  return changed;
}

/** Devices grouped by full designation: Map fullTag → {tag, coils, contacts, others}. Untagged symbols are left out. */
export function devicesByTag(model) {
  const out = new Map();
  for (const d of model.devices) {
    if (!d.fullTag || d.rep) continue;   // a second drawing is the same device as its full drawing
    let g = out.get(d.fullTag);
    if (!g) out.set(d.fullTag, (g = { fullTag: d.fullTag, tag: d.tag, coils: [], contacts: [], others: [] }));
    (d.role === 'coil' ? g.coils : d.role === 'contact' ? g.contacts : g.others).push(d);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ cross-references

/** The pin pairs of a contact: "13-14"; a changeover "11-12-14"; a three-pole one gives three lines. */
export function contactLines(d) {
  const labels = d.pins.map((p) => p.label || p.tag);
  const kind = d.kind === 'nc' ? t('xref.nc') : d.kind === 'co' ? t('xref.co') : t('xref.no');
  if (d.kind === 'co' || labels.length <= 2) return [{ kind, pins: labels.join('-') }];
  const out = [];
  for (let i = 0; i + 1 < labels.length; i += 2) out.push({ kind, pins: labels[i] + '-' + labels[i + 1] });
  return out;
}

/** What every coil and contact should say. → Map device uid → {ATTR: value}. */
export function xrefValues(model) {
  const want = new Map();
  for (const g of devicesByTag(model).values()) {
    const coil = [...g.coils].sort(placeOrder)[0] || null;
    const contacts = [...g.contacts].sort(placeOrder);
    for (const c of contacts) want.set(c.uid, { XREF: isExternal(c) ? t('xref.external') : coil ? '/' + coil.place : '' });
    for (const k of g.coils) {
      const lines = contacts.flatMap((c) => contactLines(c).map((l) => l.kind + ' ' + l.pins + ' /' + c.place));
      const vals = {};
      for (let i = 1; i <= XREF_LINES; i++) vals['XREF' + i] = '';
      if (lines.length > XREF_LINES) { lines.splice(XREF_LINES - 1, lines.length, t('xref.more', { n: lines.length - XREF_LINES + 1 })); }
      lines.forEach((s, i) => { vals['XREF' + (i + 1)] = s; });
      if (!lines.length && isExternal(k)) vals.XREF1 = t('xref.external');
      if (k !== coil) for (let i = 1; i <= XREF_LINES; i++) vals['XREF' + i] = i === 1 ? t('xref.dup', { place: coil.place }) : '';
      want.set(k.uid, vals);
    }
  }
  // contacts and coils with no tag: clear what they say
  for (const d of model.devices) {
    if (want.has(d.uid)) continue;
    if (d.role === 'contact') want.set(d.uid, { XREF: '' });
    if (d.role === 'coil') { const v = {}; for (let i = 1; i <= XREF_LINES; i++) v['XREF' + i] = ''; want.set(d.uid, v); }
  }
  return want;
}

/** Write the cross-references (inside a change). Only references whose text changed are touched. → changed count. */
export function updateXrefs(doc, model) {
  const want = xrefValues(model);
  let changed = 0;
  const upgraded = new Set();
  const { next } = bridgeLinks(model);
  for (const d of model.devices) {
    const v = { ...(want.get(d.uid) || {}) };
    if (d.role === 'terminal' && (next.has(d.uid) || String(d.e.attrs?.BMARK ?? '') !== '')) v.BMARK = next.has(d.uid) ? ']' : '';
    const n = polesOf(d), a = d.e.attrs || {};
    if (n || String(a.PMARK ?? '') !== '') v.PMARK = poleMark(n);
    // an old block definition gets the fields the first time one of them is used (so they plot and save with the symbol)
    if (!upgraded.has(d.e.block) && (n || isExternal(d) || isRep(d) || hasExtras(d)) && addFieldDefs(doc, d.e.block)) upgraded.add(d.e.block);
    if (!Object.keys(v).length) continue;
    if (Object.entries(v).every(([k, x]) => String(a[k] ?? '') === x)) continue;
    doc.update(d.id, { ...d.e, attrs: { ...a, ...v } }, d.space.map);
    changed++;
  }
  return changed;
}

/**
 * MW.58 continuation arrows: each arrow's TO says where the other arrows of its name are ("2.4, 3.1": sheet and path, in
 * sheet order). Written inside a change; only text that differs is touched. An arrow with no name or no partner says nothing.
 * → changed count.
 */
export function updateLinks(doc, model) {
  const groups = new Map();
  for (const l of model.links || []) if (l.key) { if (!groups.has(l.key)) groups.set(l.key, []); groups.get(l.key).push(l); }
  let changed = 0;
  for (const l of model.links || []) {
    const others = l.key ? groups.get(l.key).filter((x) => x !== l).sort(placeOrder) : [];
    const to = [...new Set(others.map((x) => x.place))].join(', ');
    const a = l.e.attrs || {};
    if (String(a.TO ?? '') === to) continue;
    doc.update(l.id, { ...l.e, attrs: { ...a, TO: to } }, l.space.map);
    changed++;
  }
  return changed;
}

/** For lists and Properties: a contact's coil, a coil's contacts. */
export function relatedOf(model, d) {
  const g = d.fullTag ? devicesByTag(model).get(d.fullTag) : null;
  if (!g) return { coil: null, contacts: [] };
  return { coil: [...g.coils].sort(placeOrder)[0] || null, contacts: [...g.contacts].sort(placeOrder), others: g.others };
}

export { cmpNumber };
