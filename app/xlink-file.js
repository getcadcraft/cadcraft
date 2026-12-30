/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xlink-file.js — the copy of an open drawing that autosave keeps holds each LOADED link's objects too (FX.862). DOM-free.
 *
 * A saved file keeps a loaded link as a link only (xref.js): block flag 4 + its file, no objects. The session's own copy (dwg-autosave.js,
 * "Recover your work?") must come back with the link still loaded, so saveDwg(doc, { keepLinkData: true }) also writes, per loaded link,
 * a block CADCRAFT_XLINK_<n> that starts with one POINT carrying the header below as CADCRAFT xdata and then holds the link's objects, and
 * the link's own blocks ("Plan|Door") as ordinary blocks (the file format renames a bar to $0$; the header lists the real names). The reader
 * (dwg-import.js) gives the objects back to the link, renames the blocks and drops the data block. Nothing of this is in a file a person saves.
 *
 *   xlinkHeader(root, parts) → "CCXLINK:{json}" · xlinkFromText(text) → { root, parts } | null (untrusted) · isXlinkBlock(name)
 *   restoreLinks(blocks, heads) puts the objects and names back (blocks = the importer's list, changed in place)
 */
import { ifcFromRecord } from './xref.js';

export const XLINK_PREFIX = 'CADCRAFT_XLINK_';
export const isXlinkBlock = (name) => String(name || '').toUpperCase().startsWith(XLINK_PREFIX);
export const xlinkHeader = (root, parts, links = {}) => 'CCXLINK:' + JSON.stringify({ root, parts, ...(Object.keys(links).length ? { links } : {}) });   // links: the nested ones, name → [path, state]

export function xlinkFromText(text) {
  if (typeof text !== 'string' || !text.startsWith('CCXLINK:') || text.length > 2_000_000) return null;
  let o; try { o = JSON.parse(text.slice(8)); } catch { return null; }
  if (!o || typeof o.root !== 'string' || !o.root || o.root.length > 255 || !Array.isArray(o.parts)) return null;
  const parts = o.parts.filter((p) => typeof p === 'string' && p.length <= 255 && p.includes('|')).slice(0, 20000);
  const links = new Map(Object.entries(o.links && typeof o.links === 'object' ? o.links : {})
    .filter(([n, v]) => parts.includes(n) && Array.isArray(v) && typeof v[0] === 'string' && typeof v[1] === 'string')
    .map(([n, v]) => [n, { path: v[0].slice(0, 1024), link: { state: v[1].slice(0, 16) }, ...(ifcFromRecord(v[2]) ? { ifc: ifcFromRecord(v[2]) } : {}) }]));   // MW.1364: a nested IFC link's choices
  return { root: o.root, parts, links };
}

export function restoreLinks(blocks, heads) {
  const drop = new Set();
  for (const { head, blk } of heads) {
    drop.add(blk);
    const root = blocks.find((x) => x.name === head.root && x.xref && x.xref.of === undefined);
    if (!root || root.entities.length) continue;
    const rn = new Map(head.parts.map((p) => [p.replace(/\|/g, '$0$'), p]));
    const fix = (e) => (e.block && rn.has(e.block) ? { ...e, block: rn.get(e.block) } : e);
    root.entities = blk.entities.map(fix);
    root.xref = { ...root.xref, loaded: true };
    for (const x of blocks) if (rn.has(x.name) && !x.xref) { x.name = rn.get(x.name); x.entities = x.entities.map(fix); x.xref = { of: root.name, ...head.links?.get(x.name) }; }
  }
  for (let i = blocks.length - 1; i >= 0; i--) if (drop.has(blocks[i])) blocks.splice(i, 1);
}
