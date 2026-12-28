/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — a reader: it returns numbers, times and the names written in the drawing; no words for a person. */
/**
 * vault-facts.js — what a drawing file holds, for the Documents "Save file list…" (0.16 MW.1310). DOM-free; the drawing is never built.
 *   DXF                   description (0.16 MW.1490) = the drawing details' comments, else subject (DWGPROPS), as CadCraft keeps them in
 *                         the file; a DWG's and other programs' descriptions are not read (empty).
 *   DXF (text or binary)  created = the header's $TDUCREATE (universal time), else $TDCREATE (the writer's local time);
 *                         sheets = the LAYOUT objects without Model, in tab order. A file without LAYOUT objects (R12): the names CadCraft
 *                         itself writes beside its layouts, else one 'Layout1' when something is in paper space.
 *   DWG                   created = the header's TDCREATE (local time). Layout names need the whole object list read, so sheets stay empty.
 * → { sheets, sheetNames, created, description? } (sheets '' = not read) | null for a file that cannot be read. Files over FACTS_CAP are not read
 * (vault-list.js has the same limit and counts them).
 */
import { binaryDxfToText, isBinaryDxf } from './dxf-binary.js';
import { decodeDxfBytes, unescapeText } from './dxf-decode.js';
import { readDwgHeader } from './dwg/read.js';

export const FACTS_CAP = 20 * 1024 * 1024;

/**
 * A DXF / DWG date — the Julian day number, its fraction counted from midnight — → milliseconds, or '' when there is none.
 * `local` = the number is the writer's wall clock (TDCREATE), so it is taken as the same clock here; else universal time.
 */
export function julianToMs(v, local = false) {
  const jd = Number(v);
  if (!(jd >= 2440588 && jd < 2816788)) return '';   // 1970 … 2999; 0 and other nonsense → no date
  const ms = Math.round((jd - 2440588) * 86400000);
  if (!local) return ms;
  const d = new Date(ms);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()).getTime();
}

/** The comments, else the subject, of the drawing details in CadCraft's own record → words, or ''. */
function detailsText(chunks) {
  if (!chunks.length) return '';
  try {
    const d = JSON.parse(chunks.join('')).docinfo;
    const s = d && (d.comments || d.subject);
    return typeof s === 'string' ? s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, 2000) : '';
  } catch { return ''; }
}

/** The header date and the layout names of DXF text. Lines are walked in place (pairs of code and value); null = not a DXF. */
export function dxfFacts(text) {
  let at = 0;
  const line = () => {
    if (at >= text.length) return null;
    let e = text.indexOf('\n', at);
    if (e < 0) e = text.length;
    const s = text.slice(at, e);
    at = e + 1;
    return s.trim();
  };
  let section = '', sections = 0, eof = false, varName = '', codepage = '';
  let local = '', utc = '';
  const layouts = [], own = [], ownPaper = [], kept = [];   // kept: CadCraft's own record (classes-file.js), where the drawing details are   // LAYOUT objects; CadCraft's own names (entities section, then blocks)
  let paper = false, inLayout = false, inSub = false, lay = null, app = '', tag = 0;
  const endLayout = () => { if (lay && lay.name && !/^model$/i.test(lay.name)) layouts.push(lay); lay = null; };
  for (;;) {
    const c = line(); if (c === null) break;
    const v = line(); if (v === null) break;
    const code = Number(c);
    if (!Number.isInteger(code)) return null;
    const rec = v.startsWith('CCCLS:') && /^CCCLS:(\d{1,6}):([\s\S]*)$/.exec(v);   // any group code: the chunks are numbered
    if (rec) kept[+rec[1] - 1] = rec[2];
    if (code === 0) {
      endLayout(); inLayout = false; app = ''; tag = 0;
      if (v === 'SECTION') { section = ''; }
      else if (v === 'ENDSEC') section = '';
      else if (v === 'EOF') { eof = true; break; }
      else if (section === 'OBJECTS' && v === 'LAYOUT') { inLayout = true; inSub = false; lay = { name: '', tab: 0 }; }
      continue;
    }
    if (code === 2 && !section) { section = v; sections++; continue; }
    if (section === 'HEADER') {
      if (code === 9) varName = v;
      else if (varName === '$TDCREATE' && code === 40) local = v;
      else if (varName === '$TDUCREATE' && code === 40) utc = v;
      else if (varName === '$DWGCODEPAGE' && code === 3) codepage = v;
      continue;
    }
    if (inLayout) {
      if (code === 100) inSub = v === 'AcDbLayout';
      else if (inSub && code === 1) lay.name = unescapeText(v, codepage);
      else if (inSub && code === 71) lay.tab = Number(v) || 0;
      continue;
    }
    if (section === 'ENTITIES' || section === 'BLOCKS') {
      if (section === 'ENTITIES' && code === 67 && v === '1') paper = true;
      if (code === 1001) { app = v; tag = 0; }
      else if (app === 'CADCRAFT' && code === 1000) {
        if (tag === 1) { (section === 'ENTITIES' ? ownPaper : own).push(unescapeText(v, codepage)); tag = 0; }
        else if (v === 'LAYOUT') tag = 1;
      }
    }
  }
  endLayout();
  if (!sections || !eof) return null;   // no section, or cut off before its end
  let names = layouts.sort((a, b) => a.tab - b.tab).map((l) => l.name);
  if (!names.length) names = [...ownPaper, ...own];
  if (!names.length && paper) names = ['Layout1'];
  return { sheets: names.length, sheetNames: names, created: julianToMs(utc) || julianToMs(local, true), description: detailsText(kept) };
}

export function vaultFacts(path, bytes) {
  if (!bytes || bytes.length > FACTS_CAP) return null;
  const p = String(path).toLowerCase();
  try {
    if (p.endsWith('.dxf')) return dxfFacts(isBinaryDxf(bytes) ? binaryDxfToText(bytes).text : decodeDxfBytes(bytes).text);
    if (p.endsWith('.dwg')) {
      const h = readDwgHeader(bytes);
      return h ? { sheets: '', sheetNames: [], created: julianToMs(h.TDCREATE, true) } : null;
    }
  } catch { return null; }
  return null;
}
