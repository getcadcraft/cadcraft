/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cores.js — how the cores of a cable mark are named (MW.296). DOM-free.
 *
 * A cable mark (EL_CABLE) may carry a core scheme in its attributes:
 *   SCHEME      number | conductor | color | own   (empty = an older mark: cores numbered by crossing order, no core marks)
 *   CORENAMES   the core names in order, comma separated (written when the scheme is set; a blank item = the scheme's default)
 *   CORECOLORS  the color of each core, comma separated (blank = the scheme's own; only the color scheme has one by itself)
 *   COREMARKS   "0" hides the marks drawn at the crossings
 *
 * The color tables are ours, written from the published harmonized cable core code (CENELEC HD 308 S2, the same as
 * IEC 60446 / 60757 letter codes: BN brown, BK black, GY gray, BU blue, GNYE green-yellow). To check by the owner:
 * the order of the five-core table follows the product brief (brown, black, gray, blue, green-yellow), the standard's own table
 * for 5 cores lists the protective core first; a core mark only names the color, so the order is the only point to confirm.
 */

export const SCHEMES = ['number', 'conductor', 'color', 'own'];
export const COLOR_CODES = ['BN', 'BK', 'GY', 'BU', 'GNYE', 'RD', 'WH', 'OG', 'YE', 'GN', 'VT', 'PK', 'TQ'];

const CONDUCTOR = { 1: ['L'], 2: ['L', 'N'], 3: ['L', 'N', 'PE'], 4: ['L1', 'L2', 'L3', 'PE'], 5: ['L1', 'L2', 'L3', 'N', 'PE'] };
const COLOR_EARTH = { 1: ['GNYE'], 2: ['BN', 'BU'], 3: ['BN', 'BU', 'GNYE'], 4: ['BN', 'BK', 'GY', 'GNYE'], 5: ['BN', 'BK', 'GY', 'BU', 'GNYE'] };
const clean = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f,]/g, ' ').trim().slice(0, 12);
export const splitList = (s) => String(s ?? '') === '' ? [] : String(s).split(',').map((x) => clean(x));

/** Default names of n cores in a scheme. Beyond the table a core is named by its number. */
export function defaultNames(scheme, n) {
  const table = scheme === 'conductor' ? CONDUCTOR : scheme === 'color' ? COLOR_EARTH : null;
  const base = table && table[Math.min(n, 5)] ? (n <= 5 ? table[n] : table[5]) : [];
  return Array.from({ length: n }, (_, i) => base[i] || String(i + 1));
}

/** The scheme a mark carries ('' = none, an older mark). */
export function schemeOf(attrs) {
  const s = String(attrs?.SCHEME || '').toLowerCase();
  return SCHEMES.includes(s) ? s : '';
}

/**
 * The cores of a mark that crosses `count` wires: [{ name, color, code }] one per wire, in order. Names stored on the mark win;
 * a wire with no stored name gets an empty name (a check reports it). `colorName(code)` gives the words for a code.
 */
export function coreInfo(attrs, count, colorName = (c) => c) {
  const scheme = schemeOf(attrs);
  const stored = splitList(attrs?.CORENAMES), colors = splitList(attrs?.CORECOLORS);
  const names = stored.length ? stored : defaultNames(scheme, count);
  const out = [];
  for (let i = 0; i < count; i++) {
    let name = names[i] ?? '';
    if (stored.length && name === '' && i < stored.length) name = defaultNames(scheme, Math.max(count, stored.length))[i];
    const code = scheme === 'color' ? name : '';
    const color = colors[i] || (COLOR_CODES.includes(code) ? colorName(code) : '');
    out.push({ name, color, code });
  }
  return out;
}

/** Number of cores a mark names (stored list; with none stored every crossed wire is named). */
export const namedCount = (attrs, count) => (splitList(attrs?.CORENAMES).length || count);

/** Names that appear more than once in a mark: [name]. */
export function duplicateNames(infos) {
  const seen = new Set(), dup = new Set();
  for (const c of infos) { const k = c.name.toLowerCase(); if (!k) continue; if (seen.has(k)) dup.add(c.name); seen.add(k); }
  return [...dup];
}

/** What to store when a scheme is set on a mark crossing `count` wires. */
export function schemeAttrs(scheme, count) {
  if (!SCHEMES.includes(scheme)) return { SCHEME: '', CORENAMES: '', CORECOLORS: '' };
  return { SCHEME: scheme, CORENAMES: defaultNames(scheme, count).join(','), CORECOLORS: '' };
}
