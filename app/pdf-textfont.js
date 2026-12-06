/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — font names, file names and developer codes; the sentences a person reads are text keys (plot.fontnote.*). */
/**
 * pdf-textfont.js — the font file a text style names, for a plotted PDF (0.12 ORS3.3). DOM-free except the two browser sources.
 *
 * A drawing's text style (doc.textStyles) names a font as a file name ("arial.ttf") or a family ("Arial"). The drawing carries no
 * font bytes, so the bytes have to come from the machine that plots:
 *   1. the host's provider  setPdfFontProvider(async (name, want) => bytes | null)   (Studio hands over a system font here; tests too)
 *   2. a font CadCraft bundles under that name (Liberation Sans, DejaVu Sans, Noto Sans Thai: assets/vendor)
 *   3. the browser's own fonts (queryLocalFonts, Chromium: the person is asked once; a refusal means "not found")
 * What comes back is read by readTtf (pdf-font.js). Only TrueType outlines (glyf) are embedded: an OpenType font with CFF outlines, a
 * collection, or a font whose licence bits forbid embedding is NOT embedded; the text then prints as before (Helvetica, or the
 * fallback font for letters Helvetica lacks) and the plot report says which style and why (`fontNotes`).
 *
 *   setPdfFontProvider(fn | null)
 *   wantOf(name)            → { key, family, style } | null (null: a stroke font such as .shx, or no name)
 *   await loadStyleFont(name) → { font, source } | { code }   code: shx | notfound | unreadable | outlines | restricted
 */
import { readTtf } from './pdf-font.js';

let provider = null;
export function setPdfFontProvider(fn) { provider = typeof fn === 'function' ? fn : null; localCache = null; }

const norm = (s) => String(s || '').toLowerCase().replace(/\.(ttf|otf|ttc|woff2?|shx|shp)$/i, '').replace(/[^a-z0-9]/g, '');

// The usual Windows file names → family + style (the file is not a name a font list knows).
const FILES = {
  arial: ['Arial', ''], arialbd: ['Arial', 'Bold'], ariali: ['Arial', 'Italic'], arialbi: ['Arial', 'Bold Italic'],
  times: ['Times New Roman', ''], timesbd: ['Times New Roman', 'Bold'], timesi: ['Times New Roman', 'Italic'], timesbi: ['Times New Roman', 'Bold Italic'],
  cour: ['Courier New', ''], courbd: ['Courier New', 'Bold'], couri: ['Courier New', 'Italic'], courbi: ['Courier New', 'Bold Italic'],
  calibri: ['Calibri', ''], calibrib: ['Calibri', 'Bold'], calibrii: ['Calibri', 'Italic'], calibriz: ['Calibri', 'Bold Italic'],
  verdana: ['Verdana', ''], verdanab: ['Verdana', 'Bold'], verdanai: ['Verdana', 'Italic'], verdanaz: ['Verdana', 'Bold Italic'],
  tahoma: ['Tahoma', ''], tahomabd: ['Tahoma', 'Bold'], segoeui: ['Segoe UI', ''], segoeuib: ['Segoe UI', 'Bold'],
  georgia: ['Georgia', ''], georgiab: ['Georgia', 'Bold'], georgiai: ['Georgia', 'Italic'], georgiaz: ['Georgia', 'Bold Italic'],
  consola: ['Consolas', ''], comic: ['Comic Sans MS', ''],
};

// The stroke (SHX) fonts that come with the usual drawing programs, as a style often names them: with no extension at all.
const SHX_NAMES = new Set(['txt', 'monotxt', 'simplex', 'complex', 'italic', 'italicc', 'italict', 'romans', 'romanc', 'romand', 'romant', 'scripts', 'scriptc', 'greeks', 'greekc', 'gothice', 'gothicg', 'gothici', 'iso', 'isocp', 'isocp2', 'isocp3', 'isocpeur', 'isocpeurb', 'isoct', 'isoct2', 'isoct3', 'syastro', 'symap', 'symath', 'symeteo', 'symusic', 'stylu', 'cibt', 'cyrillic', 'cyrilltc', 'eurorom', 'euroromb']);

/** What a style's font name asks for. */
export function wantOf(name) {
  const raw = String(name || '').trim();
  if (!raw || /\.(shx|shp)$/i.test(raw) || (!/\./.test(raw) && SHX_NAMES.has(raw.toLowerCase()))) return null;
  const key = norm(raw);
  if (!key) return null;
  const f = FILES[key];
  return { key, family: f ? f[0] : raw.replace(/\.(ttf|otf|ttc)$/i, ''), style: f ? f[1] : '', file: raw };
}

// Fonts CadCraft carries itself, by the family name a style may use.
const BUNDLED = {
  liberationsans: { url: '../../../vendor/liberation-sans/current/LiberationSans-Regular.ttf', family: 'Liberation Sans' },
  dejavusans: { url: '../../../vendor/rtl-sans/current/DejaVuSans.ttf', family: 'DejaVu Sans' },
  notosansthai: { url: '../../../vendor/thai-sans/current/NotoSansThai-VF.ttf', family: 'Noto Sans Thai' },
};

let localCache = null;
async function localFonts() {
  if (localCache) return localCache;
  if (typeof globalThis.queryLocalFonts !== 'function') return (localCache = []);
  try { localCache = await globalThis.queryLocalFonts(); } catch { localCache = []; }
  return localCache;
}

/** The browser's own font list (queryLocalFonts), asked once and shared with the font dropdown (FX.831): null = no such API, [] = refused. */
export async function listLocalFonts() {
  if (typeof globalThis.queryLocalFonts !== 'function') return null;
  return localFonts();
}

const asBytes = (b) => (b instanceof Uint8Array ? b : b instanceof ArrayBuffer ? new Uint8Array(b) : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : null);

/** The embedding bits of the font's OS/2 table (fsType): 2 = restricted licence (never embed), 0x100 = no subsetting (we subset). */
export function embedRule(font) {
  const t = font.table && font.table('OS/2');
  if (!t || t.length < 10) return 'ok';
  const fs = new DataView(t.buffer, t.byteOffset, t.byteLength).getUint16(8);
  if (fs & 0x0002) return 'restricted';
  if (fs & 0x0100) return 'restricted';
  return 'ok';
}

export async function loadStyleFont(name) {
  const want = wantOf(name);
  if (!want) return { code: 'shx' };
  let bytes = null, source = '';
  if (provider) {
    try { bytes = asBytes(await provider(want.file, { family: want.family, style: want.style, key: want.key })); } catch { bytes = null; }
    if (bytes) source = 'provider';
  }
  if (!bytes) {
    const b = BUNDLED[norm(want.family)] || BUNDLED[want.key];
    if (b && !want.style) {
      const u = new URL(b.url, import.meta.url).href;
      if (/^https?:|^blob:/.test(u) && typeof fetch === 'function') {
        try { const r = await fetch(u); if (r.ok) { bytes = new Uint8Array(await r.arrayBuffer()); source = 'bundled'; } } catch { /* the next source */ }
      }
    }
  }
  if (!bytes) {
    const names = new Set([want.key, norm(want.family + ' ' + want.style)]);
    for (const fd of await localFonts()) {
      const mine = [norm(fd.fullName), norm(fd.postscriptName), norm(fd.family + ' ' + (/^regular$/i.test(fd.style) ? '' : fd.style)), norm(fd.family + (/^regular$/i.test(fd.style) ? '' : fd.style))];
      if (mine.some((k) => k && names.has(k))) { try { bytes = asBytes(await (await fd.blob()).arrayBuffer()); source = 'local'; } catch { bytes = null; } if (bytes) break; }
    }
  }
  if (!bytes) return { code: 'notfound' };
  const tag = bytes.length >= 4 ? String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) : '';
  if (tag === 'OTTO' || tag === 'ttcf') return { code: 'outlines' };   // CFF outlines or a collection: not embedded
  let font;
  try { font = readTtf(bytes, { name: want.family.replace(/[^A-Za-z0-9]/g, '') + (/bold/i.test(want.style) ? '-Bold' : '') + (/italic/i.test(want.style) ? '-Italic' : '') || 'Font', family: want.family }); } catch { return { code: 'unreadable' }; }
  if (embedRule(font) !== 'ok') return { code: 'restricted' };
  return { font, source };
}
