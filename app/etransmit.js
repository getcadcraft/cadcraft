/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: file-format words and DXF group codes; what a person reads goes through t(). */
/**
 * etransmit.js — pack a drawing with everything it uses into one zip (0.12 ORS2.1, lane pack; as eTransmit / Archive do). DOM-free.
 *
 * What goes in: the open drawing, the drawings it links (xrefs, and theirs in turn), pictures (IMAGEDEF), PDF / DWF / DGN underlays,
 * the font files its text styles name (.shx, .ttf …), the plot style table files its layouts name (.ctb, .stb), and a report text.
 * The paths inside the packed drawings are made relative to where the files sit in the zip; the originals are never touched (this
 * reads files and builds new bytes). A drawing whose paths already fit is copied byte for byte; one that needs a path changed is
 * written again: DXF text by changing only those groups (nothing else in the file moves), DWG through cc-dwg's reader and writer
 * (the same writer Save uses; the report says which files were written again).
 *
 *   await packDrawing({ name, bytes, rootPath?, folder?, extra?, embedded?, readDwg?, writeDwg?, rewrite = true })
 *     name       the drawing's file name ("Plan.dwg"); bytes = its bytes as they should be packed (the app saves the open drawing first)
 *     rootPath   where the drawing lives in `folder`'s own paths (absolute "C:/jobs/Plan.dwg", or relative "Plan.dwg"); links are looked
 *                for from there. Default: the name.
 *     folder     null | { read(path) → Promise<Uint8Array> (rejects when there is no such file), list?() → Promise<[path]> }
 *     extra      null | Map(lower-case file name → Uint8Array): files a person picked for what was not found
 *     embedded   Set of lower-case plot style table names the drawing holds itself (not files)
 *     readDwg(bytes) → cc-dwg model (default: dwg/read-async.js) · writeDwg(model, { version }) → { bytes } (default: dwg/write.js)
 *   → { bytes (the zip), files: [{ path (in the zip), from (source path), kind }], missing: [{ from, ref, type }], rewritten: [path], notes: [text], report: text }
 *   scanLinks(bytes, name, { readDwg }) → { format: 'dwg' | 'dxf', links: [{ type: 'xref' | 'image' | 'underlay' | 'font' | 'plotstyle', ref }] }
 *   patchLinks(bytes, name, edits Map("type|ref" → new ref), { readDwg, writeDwg }) → Uint8Array
 *   relativeRef(fromDir, toPath) → ".\sub\file" / "..\file" (the way drawings write a relative path)
 */

import { zip } from './sheetset-archive.js';
import { dxfTextOf } from './dxf-open.js';
import { textToBinaryDxf } from './dxf-binary.js';
import { t } from './i18n.js';

const SEP = /[\\/]+/;
export const FONT_RE = /\.(shx|ttf|ttc|otf|pfb|pfm)$/i;
export const STYLE_RE = /\.(ctb|stb)$/i;
const UNDERLAY_TYPES = new Set(['PDFDEFINITION', 'DWFDEFINITION', 'DGNDEFINITION']);
const FOLDER = { xref: 'XRefs', image: 'Images', underlay: 'Underlays', font: 'Fonts', plotstyle: 'Plot Styles' };

// ---------------------------------------------------------------------------- paths

const isAbs = (p) => /^([a-z]:)?[\\/]/i.test(String(p || ''));
const driveOf = (p) => (/^[a-z]:/i.test(p) ? p.slice(0, 2) : '');
/** Backslashes to slashes, "." and ".." folded, doubled slashes gone. null when a relative path climbs above its start. */
export function normPath(p) {
  const s = String(p ?? '').replace(/\\/g, '/').trim();
  if (!s) return null;
  const drive = driveOf(s), rest = drive ? s.slice(2) : s, abs = rest.startsWith('/');
  const out = [];
  for (const part of rest.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') { if (out.length) out.pop(); else if (!abs) return null; continue; }
    out.push(part);
  }
  return drive + (abs ? '/' : '') + out.join('/');
}
export const dirName = (p) => { const i = String(p).lastIndexOf('/'); return i < 0 ? '' : i === 0 ? '/' : String(p).slice(0, i); };
export const baseName = (p) => String(p).replace(/\\/g, '/').split('/').pop();
const joinPath = (dir, ref) => (isAbs(ref) ? normPath(ref) : normPath((dir ? dir + '/' : '') + String(ref).replace(/\\/g, '/')));

/** The path to write inside a drawing at `fromDir` (a folder in the zip) for the file at `toPath` (in the zip): ".\sub\a.dwg", "..\a.dwg". */
export function relativeRef(fromDir, toPath) {
  const a = (fromDir ? String(fromDir).split('/') : []).filter(Boolean), b = String(toPath).split('/').filter(Boolean);
  let k = 0;
  while (k < a.length && k < b.length - 1 && a[k] === b[k]) k++;
  const ups = a.length - k;
  const parts = [...Array(ups).fill('..'), ...b.slice(k)];
  return (ups ? '' : '.\\') + parts.join('\\');
}

// ---------------------------------------------------------------------------- what a drawing names

/** DXF text → every path-like value with the line it sits on: [{ type, ref, at }] (at = the index of the value's line). */
export function scanDxfText(text) {
  const lines = String(text).split('\n'), out = [];
  let sec = '', type = '', blk = null;
  const close = () => { if (blk && blk.at != null && (blk.flags & 12)) out.push({ type: 'xref', ref: blk.ref, at: blk.at, ...(blk.flags & 8 ? { overlay: true } : {}) }); blk = null; };
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = parseInt(lines[i], 10), val = lines[i + 1].replace(/\r$/, '');
    if (!Number.isFinite(code)) continue;
    if (code === 0) { close(); type = val.trim().toUpperCase(); if (type === 'BLOCK' && sec === 'BLOCKS') blk = { flags: 0, at: null, ref: '' }; continue; }
    if (code === 2 && type === 'SECTION') { sec = val.trim().toUpperCase(); continue; }
    if (sec === 'BLOCKS' && blk) { if (code === 70) blk.flags = parseInt(val, 10) || 0; else if (code === 1 && val.trim()) { blk.at = i + 1; blk.ref = val; } continue; }
    if (sec === 'OBJECTS') {
      if (type === 'IMAGEDEF' && code === 1 && val.trim()) out.push({ type: 'image', ref: val, at: i + 1 });
      else if (UNDERLAY_TYPES.has(type) && code === 1 && val.trim()) out.push({ type: 'underlay', ref: val, at: i + 1 });
      else if ((type === 'LAYOUT' || type === 'PLOTSETTINGS') && code === 7 && STYLE_RE.test(val.trim())) out.push({ type: 'plotstyle', ref: val, at: i + 1 });
    } else if (sec === 'TABLES' && type === 'STYLE' && (code === 3 || code === 4) && FONT_RE.test(val.trim())) out.push({ type: 'font', ref: val, at: i + 1 });
  }
  close();
  return out;
}

/** The same for a cc-dwg model: [{ type, ref }]. */
export function scanDwgModel(model) {
  const out = [];
  for (const b of model?.blocks || []) if (b && (b.flags & 12) && b.xrefPath) out.push({ type: 'xref', ref: String(b.xrefPath), ...(b.flags & 8 ? { overlay: true } : {}) });
  for (const o of model?.objects || []) {
    if (!o) continue;
    if (o.type === 'IMAGEDEF' && o.fileName) out.push({ type: 'image', ref: String(o.fileName) });
    else if (UNDERLAY_TYPES.has(o.type) && (o.file || o.fileName)) out.push({ type: 'underlay', ref: String(o.file || o.fileName) });
  }
  for (const s of model?.tables?.styles || []) for (const f of [s.font, s.bigFont]) if (f && FONT_RE.test(String(f).trim())) out.push({ type: 'font', ref: String(f) });
  for (const l of model?.layouts || []) { const s = l?.paper?.styleSheet; if (s && STYLE_RE.test(String(s).trim())) out.push({ type: 'plotstyle', ref: String(s) }); }
  return out;
}

const dwgIo = {
  async read(bytes) { return (await import('./dwg/read-async.js')).readDwgAsync(bytes); },
  async write(model, opts) { return (await import('./dwg/write.js')).writeDwg(model, opts); },
};
const isDwg = (bytes, name) => /\.dwg$/i.test(name) || (bytes[0] === 0x41 && bytes[1] === 0x43 && bytes[2] === 0x31 && bytes[3] === 0x30);   // "AC10"
const isDrawing = (name) => /\.(dwg|dxf)$/i.test(name);

export async function scanLinks(bytes, name, { readDwg } = {}) {
  if (isDwg(bytes, name)) {
    const model = await (readDwg || dwgIo.read)(bytes);
    return { format: 'dwg', links: dedupe(scanDwgModel(model)), model };
  }
  const dx = dxfTextOf(bytes);
  return { format: 'dxf', links: dedupe(scanDxfText(dx.text)), text: dx.text, binary: !!dx.binary };
}
const dedupe = (links) => { const seen = new Set(); return links.filter((l) => { const k = l.type + '|' + l.ref; if (seen.has(k)) return false; seen.add(k); return true; }); };

/** New bytes with the paths in `edits` (Map "type|ref" → new ref) changed; everything else as it was. */
export async function patchLinks(bytes, name, edits, { readDwg, writeDwg } = {}) {
  if (!edits.size) return bytes;
  if (isDwg(bytes, name)) {
    const model = await (readDwg || dwgIo.read)(bytes);
    const fix = (type, ref) => edits.get(type + '|' + ref) ?? ref;
    for (const b of model.blocks || []) if (b && (b.flags & 12) && b.xrefPath) b.xrefPath = fix('xref', String(b.xrefPath));
    for (const o of model.objects || []) {
      if (!o) continue;
      if (o.type === 'IMAGEDEF' && o.fileName) o.fileName = fix('image', String(o.fileName));
      else if (UNDERLAY_TYPES.has(o.type) && o.file) o.file = fix('underlay', String(o.file));
      else if (UNDERLAY_TYPES.has(o.type) && o.fileName) o.fileName = fix('underlay', String(o.fileName));
    }
    const r = await (writeDwg || dwgIo.write)(model, { version: model.version });
    return r.bytes;
  }
  const dx = dxfTextOf(bytes), lines = dx.text.split('\n');
  for (const l of scanDxfText(dx.text)) {
    const to = edits.get(l.type + '|' + l.ref);
    if (to == null) continue;
    lines[l.at] = to + (lines[l.at].endsWith('\r') ? '\r' : '');
  }
  const text = lines.join('\n');
  return dx.binary ? textToBinaryDxf(text) : new TextEncoder().encode(text);
}

// ---------------------------------------------------------------------------- finding the files

async function tryRead(folder, p) { if (!folder || !p) return null; try { const b = await folder.read(p); return b && b.length != null ? b : null; } catch { return null; } }

/** Where a name in a drawing points: → { path, bytes } or null. Looked for in this order: the path as written from the drawing, the same file
 *  name beside the drawing and beside the packed drawing, the same file name anywhere in the folder's listing (nearest first), a picked file. */
async function findFile(ref, fromPath, ctx) {
  const { folder, rootDir, extra, paths } = ctx;
  const name = baseName(ref);
  const tried = new Set();
  const cands = [joinPath(dirName(fromPath), ref), joinPath(dirName(fromPath), name), rootDir != null ? joinPath(rootDir, name) : null];
  for (const p of cands) {
    if (!p || tried.has(p)) continue;
    tried.add(p);
    const b = await tryRead(folder, p);
    if (b) return { path: p, bytes: b };
  }
  if (paths.length) {
    const same = paths.filter((p) => baseName(p).toLowerCase() === name.toLowerCase());
    const dir = (fromPath.includes('/') ? dirName(fromPath) : '').split('/');
    const score = (p) => { const a = dirName(p).split('/'); let k = 0; while (k < a.length && k < dir.length && a[k] === dir[k]) k++; return k; };
    for (const p of same.sort((a, b) => score(b) - score(a) || a.length - b.length)) {
      if (tried.has(p)) continue;
      const b = await tryRead(folder, p);
      if (b) return { path: p, bytes: b };
    }
  }
  const picked = extra?.get(name.toLowerCase());
  if (picked) return { path: 'picked/' + name, bytes: picked };
  return null;
}

// ---------------------------------------------------------------------------- the pack

export async function packDrawing({ name, bytes, rootPath = null, folder = null, extra = null, embedded = new Set(), readDwg = null, writeDwg = null, rewrite = true } = {}) {
  const rp = normPath(rootPath || name) || name;
  const ctx = { folder, rootDir: dirName(rp), extra, paths: folder?.list ? ((await folder.list().catch(() => [])) || []).map((p) => normPath(p)).filter(Boolean) : [] };
  const nodes = new Map();   // source path → node
  const missing = [], notes = [];
  const root = { src: rp, name, kind: 'xref', bytes, root: true };
  nodes.set(rp, root);
  const queue = [root];
  while (queue.length) {
    const n = queue.shift();
    n.links = [];
    if (!isDrawing(n.name)) continue;
    let scan;
    try { scan = await scanLinks(n.bytes, n.name, { readDwg }); } catch (err) { notes.push(t('etransmit.unread', { file: n.name, why: String(err?.message || err) })); continue; }
    n.format = scan.format;
    for (const l of scan.links) {
      if (l.overlay && !n.root) continue;   // MW.242: an overlay of a linked drawing does not travel on, so it is not packed
      if (l.type === 'plotstyle' && (embedded.has(baseName(l.ref).toLowerCase()) || embedded.has(baseName(l.ref).toLowerCase().replace(/\.(ctb|stb)$/, '')))) continue;
      const hit = await findFile(l.ref, n.src, ctx);
      if (!hit) { missing.push({ from: n.src, ref: l.ref, type: l.type, soft: l.type === 'font' && !isAbs(l.ref) }); n.links.push({ ...l, target: null }); continue; }   // soft: a bare font name is found on the computer that opens it
      let target = nodes.get(hit.path);
      if (!target) {
        target = { src: hit.path, name: baseName(hit.path), kind: l.type, bytes: hit.bytes, picked: hit.path.startsWith('picked/') };
        nodes.set(hit.path, target);
        if (l.type === 'xref') queue.push(target);
      }
      n.links.push({ ...l, target });
    }
  }
  // where each file sits in the zip: inside the drawing's own folder tree keeps its relative place, anything else goes to a folder by kind
  const used = new Set();
  const take = (p) => { let q = p, k = 2; while (used.has(q.toLowerCase())) { const m = /^(.*?)(\.[^./]*)?$/.exec(p); q = m[1] + ' (' + k++ + ')' + (m[2] || ''); } used.add(q.toLowerCase()); return q; };
  root.dest = take(name);
  const prefix = ctx.rootDir ? ctx.rootDir + '/' : '';
  for (const n of nodes.values()) {
    if (n.root) continue;
    const inside = !n.picked && ctx.rootDir != null && (prefix === '' ? !isAbs(n.src) : n.src.toLowerCase().startsWith(prefix.toLowerCase())) && n.src.length > prefix.length;
    n.dest = take(inside ? (prefix === '' ? n.src : n.src.slice(prefix.length)) : FOLDER[n.kind] + '/' + n.name);
  }
  // paths inside the packed drawings
  const rewritten = [];
  const entries = [];
  for (const n of nodes.values()) {
    let data = n.bytes;
    if (isDrawing(n.name) && n.links?.length) {
      const edits = new Map(), fromDir = dirName(n.dest);
      for (const l of n.links) {
        if (!l.target || (l.type !== 'xref' && l.type !== 'image' && l.type !== 'underlay')) continue;
        const fits = !isAbs(l.ref) && joinPath(fromDir, l.ref)?.toLowerCase() === l.target.dest.toLowerCase();   // as written it already leads to where the file sits now
        if (!fits) edits.set(l.type + '|' + l.ref, relativeRef(fromDir, l.target.dest));
      }
      if (edits.size && rewrite) {
        try { data = await patchLinks(n.bytes, n.name, edits, { readDwg, writeDwg }); rewritten.push(n.dest); }
        catch (err) { notes.push(t('etransmit.rewrite.failed', { file: n.dest, why: String(err?.message || err) })); }
      }
    }
    entries.push({ name: n.dest, data, kind: n.kind, from: n.src, size: data.length });
  }
  entries.sort((a, b) => (a.name === root.dest ? -1 : b.name === root.dest ? 1 : a.name.localeCompare(b.name)));
  const report = reportText({ root: root.dest, entries, missing, rewritten, notes, picked: [...nodes.values()].filter((n) => n.picked).map((n) => n.dest) });
  const reportName = root.dest.replace(/\.[^./]*$/, '') + ' ' + t('etransmit.report.file');
  const bytesZip = await zip([...entries.map((e) => ({ name: e.name, data: e.data })), { name: reportName, data: new TextEncoder().encode(report) }]);
  return { bytes: bytesZip, files: entries.map((e) => ({ path: e.name, from: e.from, kind: e.kind })), missing, rewritten, notes, report, reportName };
}

function reportText({ root, entries, missing, rewritten, notes, picked }) {
  const kinds = { xref: t('etransmit.kind.xref'), image: t('etransmit.kind.image'), underlay: t('etransmit.kind.underlay'), font: t('etransmit.kind.font'), plotstyle: t('etransmit.kind.plotstyle') };
  const out = [t('etransmit.report.head', { file: root, date: new Date().toISOString().slice(0, 10) }), '', t('etransmit.report.files', { n: entries.length })];
  for (const e of entries) out.push('  ' + e.name + '   ' + (e.name === root ? t('etransmit.kind.main') : kinds[e.kind]) + (rewritten.includes(e.name) ? '   ' + t('etransmit.report.rewritten') : ''));
  out.push('');
  if (rewritten.length) { out.push(t('etransmit.report.rewrote', { n: rewritten.length })); out.push(''); }
  if (picked.length) { out.push(t('etransmit.report.picked', { n: picked.length })); out.push(''); }
  const hard = missing.filter((m) => !m.soft), soft = missing.filter((m) => m.soft);
  if (hard.length) {
    out.push(t('etransmit.report.missing', { n: hard.length }));
    for (const m of hard) out.push('  ' + t('etransmit.report.missing.row', { ref: m.ref, from: baseName(m.from), kind: kinds[m.type] }));
  } else out.push(t('etransmit.report.complete'));
  if (soft.length) {
    out.push('', t('etransmit.report.fonts', { n: soft.length }));
    for (const m of soft) out.push('  ' + m.ref + '   ' + baseName(m.from));
  }
  for (const n of notes) out.push(n);
  out.push('', t('etransmit.report.note'));
  return out.join('\r\n') + '\r\n';
}
