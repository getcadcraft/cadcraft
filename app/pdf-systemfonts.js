/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — font names and file names; the sentences a person reads are the plotpdf.fontnote.* text keys. */
/**
 * pdf-systemfonts.js — the fonts installed on this computer, for a PDF plot (0.12 ORS3.3, Studio only). DOM-free.
 *
 * The desktop shell lists the font files in the operating system's font folders and hands over one file's bytes
 * (desktop bridge: systemFonts() → [{ id, file, family, style, full, ps, size, ttc }], systemFontBytes(id) → bytes). The page names an id
 * from that list, never a path, and the shell reads only inside those folders. This module turns that into the provider pdf-textfont.js
 * asks (`setPdfFontProvider(async (fileName, { family, style, key }) => bytes | null)`), so a text style that names an installed font
 * ("Arial", "arial.ttf", "Segoe UI") is embedded (subset) in the PDF. In a browser there is no such bridge and nothing is installed.
 *
 *   matchSystemFont(list, want) → entry | null    want = { family, style, key, file } as pdf-textfont.js wantOf() gives
 *   makeSystemFontProvider(desktop) → async (file, want) => Uint8Array | null     null when the bridge cannot list fonts
 *   installSystemFonts({ desktop, set }) → boolean   registers the provider with setPdfFontProvider (set) when the host is Studio
 * The font's licence bits (OS/2 fsType) are checked by pdf-textfont.js after the bytes arrive: a font that forbids embedding is not
 * embedded, the standard font is used and the plot report says so (plotpdf.fontnote.restricted).
 */
import { setPdfFontProvider } from './pdf-textfont.js';

const norm = (s) => String(s || '').toLowerCase().replace(/\.(ttf|otf|ttc|woff2?)$/i, '').replace(/[^a-z0-9]/g, '');
const PLAIN = /^(regular|normal|book|roman|medium)?$/i;
const sameStyle = (a, b) => (PLAIN.test(String(a || '').trim()) && PLAIN.test(String(b || '').trim())) || norm(a) === norm(b);

/** The entry of the shell's list a style's font name asks for: by file name, then PostScript / full name, then family + style. */
export function matchSystemFont(list, want) {
  if (!Array.isArray(list) || !want || !want.key) return null;
  const rank = (e) => (e.ttc ? 2 : /\.otf$/i.test(e.file || '') ? 1 : 0);   // plain TrueType first: it is the one that can be embedded
  const pick = (hits) => (hits.length ? hits.slice().sort((a, b) => rank(a) - rank(b) || a.id - b.id)[0] : null);
  const fam = norm(want.family);
  const wantFull = norm(want.family + ' ' + want.style);
  return (
    pick(list.filter((e) => norm(e.file) === want.key)) ||
    pick(list.filter((e) => e.ps && norm(e.ps) === want.key)) ||
    pick(list.filter((e) => e.full && (norm(e.full) === want.key || norm(e.full) === wantFull))) ||
    pick(list.filter((e) => e.family && norm(e.family) === fam && sameStyle(e.style, want.style))) ||
    null
  );
}

export function makeSystemFontProvider(desktop) {
  if (!desktop || typeof desktop.systemFonts !== 'function' || typeof desktop.systemFontBytes !== 'function') return null;
  let listing = null;
  const list = () => (listing ||= Promise.resolve().then(() => desktop.systemFonts()).then((l) => (Array.isArray(l) ? l : [])).catch(() => []));
  return async (file, want) => {
    const hit = matchSystemFont(await list(), { ...want, file });
    if (!hit) return null;
    try {
      const b = await desktop.systemFontBytes(hit.id);
      return b instanceof Uint8Array || b instanceof ArrayBuffer ? b : null;
    } catch { return null; }
  };
}

export function installSystemFonts({ desktop, set = setPdfFontProvider } = {}) {
  const p = makeSystemFontProvider(desktop);
  if (!p) return false;
  set(p);
  return true;
}
