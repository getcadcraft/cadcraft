/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xref-open.js — links that load themselves when a drawing is opened in Studio (FX.862, support 1883). DOM-free.
 *
 * A saved drawing keeps a loaded link as a link (xref.js: the block names the other file; its layers and references stay). The browser
 * cannot read a path, so there the link shows as "not loaded" and XREF, Reload picks the file. Studio's bridge (host.js:
 * window.cadcraftDesktop.readFile(path)) can: for each link that is not loaded, the stored path is tried, then the same folder as
 * the host drawing (the stored relative path, then the file name beside it). One line per link: loaded, or not found.
 *
 *   linkCandidates(linkPath, hostPath) → [path]   in the order they are tried (never a network share; only .dwg / .dxf / .ifc)
 * What a linked drawing itself links is loaded the same way, its stored path and then beside THAT drawing (xref-nested.js).
 *
 *   await relinkOnOpen({ doc, hostPath, readBytes(path) → Uint8Array, readDrawing(bytes, name) → { drawing }, print, t, remembered?(path) → path }) → { loaded, missing }
 * A browser cannot read a path: xref-remember.js loads there, from the file handles of the files picked.
 */
import { xrefs } from './xref.js';
import { loadLink, nestedLines, markMissing } from './xref-nested.js';   // MW.242: links inside a link
import { normPath, dirName, baseName } from './etransmit.js';

const UNC = /^[\\/]{2}/;
const isAbs = (p) => /^([a-z]:)?[\\/]/i.test(String(p || ''));

export function linkCandidates(linkPath, hostPath) {
  const ref = String(linkPath || '').trim();
  if (!ref || UNC.test(ref) || !/\.(dwg|dxf|ifc)$/i.test(ref)) return [];
  const dir = hostPath ? dirName(normPath(hostPath) || '') : '';
  const out = [];
  const add = (p) => { const n = p && normPath(p); if (n && !UNC.test(n) && !out.includes(n)) out.push(n); };
  if (isAbs(ref)) add(ref);                              // 1. where it was
  else if (dir) add(dir + '/' + ref.replace(/\\/g, '/'));   //    a relative path is relative to the host drawing
  if (dir) { if (!isAbs(ref)) add(dir + '/' + ref.replace(/\\/g, '/')); add(dir + '/' + baseName(ref)); }   // 2. beside the host drawing
  return out;
}

export async function relinkOnOpen({ doc, hostPath, readBytes, readDrawing, print, t, remembered = null }) {
  const places = async (path, from) => { const out = linkCandidates(path, from), known = remembered ? await remembered(path) : null; if (known && !out.includes(known)) out.push(known); return out; };   // s-3363: last, where it was picked on this computer
  let loaded = 0, missing = 0;
  const find = async (path, parent, ifc) => {
    for (const p of await places(path, parent?.path || hostPath)) {
      try {
        const bytes = await readBytes(p);
        if (bytes && bytes.length) return { drawing: (await readDrawing(bytes, baseName(p), ifc)).drawing, fileName: baseName(p), path: p };
      } catch { /* not there, not allowed or not readable: the next place */ }
    }
    return null;
  };
  for (const l of xrefs(doc).filter((x) => !x.loaded)) {
    let done = false, refused = false;
    for (const p of await places(l.path, hostPath)) {
      let bytes;
      try { bytes = await readBytes(p); } catch (err) { if (/not_allowed/.test(String(err?.message || err))) refused = true; continue; }   // the shell reads only what the person opened or chose
      if (!bytes || !bytes.length) continue;
      try {
        const { drawing } = await readDrawing(bytes, baseName(p), doc.blocks.get(l.name)?.xref?.ifc);
        const r = await loadLink(doc, l.name, { drawing, fileName: baseName(p), path: p }, { find, byName: false, hostPath, savePath: l.path });
        if (!r.refused) { print(t('xref.open.loaded', { name: l.name, path: p })); loaded++; }
        for (const line of nestedLines(r, t)) print(line);
        done = true; break;
      } catch { /* not a drawing we can read: try the next place */ }
    }
    if (!done) { markMissing(doc, l.name); print(t(refused ? 'xref.open.refused' : 'xref.open.missing', { name: l.name, path: l.path || l.name })); missing++; }
  }
  return { loaded, missing };
}
