/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — the keys and values of a file format; nothing here is read by a person. */
/**
 * dsd.js — a PUBLISH sheet list file (.dsd), read and written (MW.1343). DOM-free.
 *
 * The file is text in INI form. parseDsd(bytes | string) → { sheets, target, pdf, other, bom, encoding }
 *   sheets  [{ name, dwg, layout, setup: { name, from }, sheetPath, extra: [[key, value]] }]   in file order
 *   target  { type, dwf, out, pwd }                       ([Target])
 *   pdf     { links, bookmarks, fonts, asGeometry, vectorDpi, rasterDpi }   ([PdfOptions]; null / '' = not in the file)
 *   other   the file as it was read: every section and key, in order, understood or not. writeDsd puts the known values back into it,
 *           so a file read and written unchanged differs only in line ends.
 * Keys and section names are matched without regard to case. writeDsd(data, { eol }) → string; encodeDsd(data) → bytes.
 */

/** Publish targets ([Target] Type=). PDF is what is made here; the others are kept as they are. */
export const TYPE = Object.freeze({ DWF_EACH: 0, DWF_ONE: 1, PLOTTER: 2, PDF_EACH: 5, PDF_ONE: 6 });
export const isPdfType = (t) => t === TYPE.PDF_EACH || t === TYPE.PDF_ONE;

const SHEET = /^DWF6Sheet:(.*)$/i;
const low = (s) => String(s).toLowerCase();

/** A byte order mark decides; else UTF-8 when the bytes are UTF-8, else the Western code page. */
export function decodeDsd(bytes) {
  if (typeof bytes === 'string') return { text: bytes.replace(/^\uFEFF/, ''), encoding: 'utf-8', bom: bytes.startsWith('\uFEFF') };
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return { text: new TextDecoder('utf-8').decode(b.subarray(3)), encoding: 'utf-8', bom: true };
  if (b[0] === 0xff && b[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(b.subarray(2)), encoding: 'utf-16le', bom: true };
  if (b[0] === 0xfe && b[1] === 0xff) return { text: new TextDecoder('utf-16be').decode(b.subarray(2)), encoding: 'utf-16be', bom: true };
  try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(b), encoding: 'utf-8', bom: false }; }
  catch { return { text: new TextDecoder('windows-1252').decode(b), encoding: 'windows-1252', bom: false }; }
}

/** → [{ name: string | null (lines before the first section), lines: [{ k, v } | { raw }] }] */
function parseIni(text) {
  const sections = [{ name: null, lines: [] }];
  const rows = text.split(/\r\n|\r|\n/);
  if (rows.length && rows[rows.length - 1] === '') rows.pop();
  for (const row of rows) {
    const head = /^\s*\[(.*)\]\s*$/.exec(row);
    if (head) { sections.push({ name: head[1], lines: [] }); continue; }
    const eq = row.indexOf('=');
    sections[sections.length - 1].lines.push(eq > 0 && !/^\s*[;#]/.test(row) ? { k: row.slice(0, eq), v: row.slice(eq + 1) } : { raw: row });
  }
  return sections;
}

const find = (sec, key) => sec?.lines.find((l) => l.k !== undefined && low(l.k.trim()) === low(key));
const get = (sec, key, dflt = '') => find(sec, key)?.v ?? dflt;
const section = (sections, name) => sections.find((s) => s.name !== null && low(s.name) === low(name));
const bool = (v) => (/^\s*(true|1|yes)\s*$/i.test(v ?? '') ? true : /^\s*(false|0|no)\s*$/i.test(v ?? '') ? false : null);
const SHEET_KEYS = ['dwg', 'layout', 'setup', 'originalsheetpath'];

/** "name|path of the drawing it is imported from" → both parts. */
export function parseSetup(s) {
  const v = String(s ?? ''), bar = v.indexOf('|');
  return bar < 0 ? { name: v, from: '' } : { name: v.slice(0, bar), from: v.slice(bar + 1) };
}
export const setupText = (s) => (s?.from ? (s.name || '') + '|' + s.from : s?.name || '');

export function parseDsd(input) {
  const { text, encoding, bom } = decodeDsd(input);
  const other = parseIni(text);
  const sheets = [];
  for (const sec of other) {
    const m = sec.name !== null && SHEET.exec(sec.name);
    if (!m) continue;
    sheets.push({ name: m[1], dwg: get(sec, 'DWG').trim(), layout: get(sec, 'Layout').trim(), setup: parseSetup(get(sec, 'Setup')), sheetPath: get(sec, 'OriginalSheetPath'),
      extra: sec.lines.filter((l) => l.k !== undefined && !SHEET_KEYS.includes(low(l.k.trim()))).map((l) => [l.k, l.v]), lines: sec.lines });
  }
  const tg = section(other, 'Target'), po = section(other, 'PdfOptions');
  const type = parseInt(get(tg, 'Type'), 10);
  return {
    sheets,
    target: { type: Number.isFinite(type) ? type : TYPE.PDF_ONE, dwf: get(tg, 'DWF'), out: get(tg, 'OUT'), pwd: get(tg, 'PWD') },
    pdf: { links: bool(get(po, 'IncludeHyperlinks')), bookmarks: bool(get(po, 'CreateBookmarks')), fonts: get(po, 'CaptureFontsInDrawing'), asGeometry: get(po, 'ConvertTextToGeometry'), vectorDpi: get(po, 'VectorResolution'), rasterDpi: get(po, 'RasterResolution') },
    other, encoding, bom,
  };
}

/** A new list, as a .dsd of its own (every section a reader expects). */
function blank() {
  const s = (name, pairs) => ({ name, lines: pairs.map(([k, v]) => ({ k, v })) });
  return [
    { name: null, lines: [] },
    s('DWF6Version', [['Ver', '1']]), s('DWF6MinorVersion', [['MinorVer', '1']]),
    s('Target', [['Type', '6'], ['DWF', ''], ['OUT', ''], ['PWD', '']]),
    s('PdfOptions', [['IncludeHyperlinks', 'TRUE'], ['CreateBookmarks', 'TRUE'], ['CaptureFontsInDrawing', 'TRUE'], ['ConvertTextToGeometry', 'FALSE'], ['VectorResolution', '1200'], ['RasterResolution', '400']]),
    s('AutoCAD Block Data', [['IncludeBlockInfo', '0'], ['BlockTmplFilePath', '']]),
    s('SheetSet Properties', [['IsSheetSet', 'FALSE'], ['IsHomogeneous', 'FALSE'], ['SheetSet Name', ''], ['NoOfCopies', '1'], ['PlotStampOn', 'FALSE'], ['ViewFile', 'FALSE'], ['JobID', '0'], ['SelectionSetName', ''], ['AcadProfile', ''], ['CategoryName', ''], ['LogFilePath', ''], ['IncludeLayer', 'TRUE'], ['LineMerge', 'FALSE'], ['CurrentPrecision', ''], ['PromptForDwfName', 'TRUE'], ['PwdProtectPublishedDWF', 'FALSE'], ['PromptForPwd', 'FALSE'], ['RepublishingMarkups', 'FALSE'], ['PublishSheetSetMetadata', 'FALSE'], ['PublishSheetMetadata', 'FALSE'], ['3DDWFOptions', '0']]),
  ];
}

/** Put a value into a section's key, keeping the key's spelling and the file's own text when the meaning is the same. */
function put(sec, key, value, same = (a, b) => a === b) {
  if (value === null || value === undefined) return;
  const line = find(sec, key);
  if (!line) { if (value !== '') sec.lines.push({ k: key, v: String(value) }); return; }
  if (!same(line.v, String(value))) line.v = String(value);
}
const trimmed = (a, b) => a.trim() === b.trim();
const sameBool = (a, b) => bool(a) === bool(b);
const sameSetup = (a, b) => setupText(parseSetup(a)) === b;

export function writeDsd(data, { eol = '\r\n' } = {}) {
  const src = data.other && data.other.length ? data.other : blank();
  const sections = src.map((s) => ({ name: s.name, lines: s.lines.map((l) => ({ ...l })) }));
  const made = (data.sheets || []).map((sh) => {
    const sec = { name: 'DWF6Sheet:' + sh.name, lines: sh.lines ? sh.lines.map((l) => ({ ...l })) : [] };
    const fresh = !sh.lines;
    put(sec, 'DWG', sh.dwg ?? '', trimmed);
    put(sec, 'Layout', sh.layout ?? '', trimmed);
    if (fresh) sec.lines.push({ k: 'Setup', v: setupText(sh.setup) }); else put(sec, 'Setup', setupText(sh.setup), sameSetup);
    if (fresh) { sec.lines.push({ k: 'OriginalSheetPath', v: sh.sheetPath || sh.dwg || '' }, { k: 'Has Plot Port', v: '0' }, { k: 'Has3DDWF', v: '0' }); for (const [k, v] of sh.extra || []) put(sec, k, v); }
    return sec;
  });
  // the sheets go where the file's own sheets were (else after the version sections), in the list's order
  let at = sections.findIndex((s) => s.name !== null && SHEET.test(s.name));
  if (at < 0) { at = sections.findIndex((s) => s.name !== null && low(s.name) === 'target'); if (at < 0) at = sections.length; }
  const kept = sections.filter((s) => !(s.name !== null && SHEET.test(s.name)));
  const before = sections.slice(0, at).filter((s) => !(s.name !== null && SHEET.test(s.name))).length;
  kept.splice(before, 0, ...made);
  const want = (name, values) => {
    let sec = section(kept, name);
    if (!sec) { if (values.every(([, v]) => v === null || v === undefined || v === '')) return; sec = { name, lines: [] }; kept.push(sec); }
    for (const [k, v, same] of values) put(sec, k, v, same);
  };
  const t = data.target || {}, p = data.pdf || {};
  want('Target', [['Type', t.type ?? TYPE.PDF_ONE, (a, b) => parseInt(a, 10) === +b], ['DWF', t.dwf ?? ''], ['OUT', t.out ?? ''], ['PWD', t.pwd ?? '']]);
  const flag = (v) => (v === null || v === undefined ? null : v ? 'TRUE' : 'FALSE');
  want('PdfOptions', [['IncludeHyperlinks', flag(p.links), sameBool], ['CreateBookmarks', flag(p.bookmarks), sameBool], ['CaptureFontsInDrawing', p.fonts || null], ['ConvertTextToGeometry', p.asGeometry || null], ['VectorResolution', p.vectorDpi || null], ['RasterResolution', p.rasterDpi || null]]);
  const out = [];
  for (const s of kept) {
    if (s.name !== null) out.push('[' + s.name + ']');
    for (const l of s.lines) out.push(l.k !== undefined ? l.k + '=' + l.v : l.raw);
  }
  return out.length ? out.join(eol) + eol : '';
}

/** The bytes to save: UTF-8, with a byte order mark when the file had one or holds anything beyond ASCII. */
export function encodeDsd(data, opts) {
  const text = writeDsd(data, opts), body = new TextEncoder().encode(text);
  if (!(data.bom || /[^\x00-\x7f]/.test(text))) return body;
  const out = new Uint8Array(body.length + 3);
  out.set([0xef, 0xbb, 0xbf]); out.set(body, 3);
  return out;
}
