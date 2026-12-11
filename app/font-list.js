/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — font names and group keys; the words a person reads are the tstyle.fontpick.* text keys. */
/**
 * font-list.js — what the font dropdown offers (0.13 FX.831). DOM-free: font-picker.js draws it.
 *
 *   faceOf(name)                       the CSS font-family a name is drawn in inside the list
 *   cleanFontName(s)                   a typed name made safe: same sanitising as textstyles.js, at most 80 characters
 *   systemFamilies(list)               the families of the computer's fonts, deduped and sorted (Studio's systemFonts() entries,
 *                                      or the browser's queryLocalFonts() entries: { family } either way)
 *   buildFontGroups({ builtin, builtinLabel, shx, common, system })  → [{ key, items: [{ value, label, face? }] }]
 *       key: builtin | shx | common | system. A name appears once: the first group that lists it keeps it. Empty groups are left out.
 *   flatItems(groups)                  every option in the order the list shows them
 *   typeAhead(items, from, text)       index of the next item whose label starts with text (case-insensitive), or -1
 *   foldName(s)                        a name as the search compares it: no capitals, no accents
 *   filterGroups(groups, text)         the groups with only the items whose label contains text anywhere; groups left empty are dropped
 */
import { familyOf, FONT_LIST } from './font.js';

/** The CSS face a name is drawn in inside the list: its own, even for names the drawing maps to the built-in face (Arial, Helvetica). */
export function faceOf(name) {
  const n = cleanFontName(name);
  if (!n) return null;
  return familyOf(n) || `"${n}", ${(FONT_LIST.find(([f]) => f.toLowerCase() === n.toLowerCase()) || [0, 'sans-serif'])[1]}`;
}

export const cleanFontName = (v) => String(v ?? '').replace(/[\r\n"{}\;|]/g, '').trim().slice(0, 80);
const low = (s) => String(s).trim().toLowerCase();

export function systemFamilies(list) {
  const seen = new Map();
  for (const e of Array.isArray(list) ? list : []) {
    const f = cleanFontName(typeof e === 'string' ? e : e && e.family);
    if (f && !seen.has(low(f))) seen.set(low(f), f);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

export function buildFontGroups({ builtin = '', builtinLabel = '', shx = [], common = [], system = [] } = {}) {
  const taken = new Set();
  const take = (names, face) => {
    const out = [];
    for (const raw of names) {
      const name = Array.isArray(raw) ? raw[0] : raw;
      const k = low(name);
      if (!name || taken.has(k)) continue;
      taken.add(k);
      out.push({ value: name, label: name, ...(face ? { face: faceOf(name) } : {}) });
    }
    return out;
  };
  const groups = [{ key: 'builtin', items: [{ value: builtin, label: builtinLabel }] }];
  if (builtin) taken.add(low(builtin));
  groups.push({ key: 'shx', items: take(shx, false) });
  groups.push({ key: 'common', items: take(common, true) });
  groups.push({ key: 'system', items: take(system, true) });
  return groups.filter((g) => g.items.length);
}

export const flatItems = (groups) => groups.flatMap((g) => g.items);

export function typeAhead(items, from, text) {
  const q = low(text);
  if (!q || !items.length) return -1;
  const n = items.length;
  const start = q.length === 1 ? from + 1 : from;   // one letter again and again walks on; a longer word stays on a match
  for (let i = 0; i < n; i++) {
    const j = (((start + i) % n) + n) % n;
    if (low(items[j].label).startsWith(q)) return j;
  }
  return -1;
}

export const foldName = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function filterGroups(groups, text) {
  const q = foldName(text);
  if (!q) return groups;
  return groups.map((g) => ({ ...g, items: g.items.filter((it) => foldName(it.label).includes(q)) })).filter((g) => g.items.length);
}
