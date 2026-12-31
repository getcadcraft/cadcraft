/* SPDX-License-Identifier: Apache-2.0 */
/**
 * libfolder.js — a folder of files the person already has, as a source of the Library panel (libpanel.js, Files…): a maker's or an equipment
 * library's downloads, one file per model. Nothing here asks, draws or remembers; the panel does.
 *
 *   folderFiles(paths)              → { files: [{ key, path, name, sub, ext }], other }   the files items can be made from, by folder and name; other = how many are not
 *   folderFind(files, words)        → the ones whose file name, folder, item name, maker or model hold every word
 *   itemsFromDownload(db, opts)     → { items, notes, unitsKnown }   the items of one DWG or DXF (libitem.js drawing model). A download is one model: a drawing
 *                                     that is itself the block gives one item, as INSERT brings such a file in; one that only holds blocks gives an item for each
 *   opts: { units, fileName }         units: a libitem.js unit key over what the drawing says
 */

import * as Li from './libitem.js';

const READS = /\.(dwg|dxf|json|csv|glb|gltf|obj)$/i;
export const MAX_FILES = 20000;

export function folderFiles(paths) {
  const files = [];
  let other = 0;
  for (const p of paths || []) {
    const path = String(p), at = path.lastIndexOf('/'), file = path.slice(at + 1), m = READS.exec(file);
    if (!m || file.startsWith('.') || file.startsWith('~') || files.length >= MAX_FILES) { other++; continue; }
    files.push({ key: 'folder-' + path, path, name: file.slice(0, m.index) || file, sub: at > 0 ? path.slice(0, at) : '', ext: m[1].toLowerCase() });
  }
  const by = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  files.sort((a, b) => by(a.sub, b.sub) || by(a.name, b.name) || by(a.ext, b.ext));
  return { files, other };
}

export function folderFind(files, words) {
  const want = String(words || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!want.length) return files;
  return files.filter((f) => { const s = [f.path, f.name, f.maker, f.model].filter(Boolean).join(' ').toLowerCase(); return want.every((w) => s.includes(w)); });
}

const isInsert = (e) => e.type === 'INSERT' || e.type === 'MINSERT';
const drawn = (e) => e.type !== 'ATTDEF' && e.type !== 'VIEWPORT' && !e.invisible;

export function itemsFromDownload(db, { units = null, fileName = '' } = {}) {
  const unitsKnown = !!units || db.header?.INSUNITS > 0;
  const all = Li.blockCandidates(db), tags = new Set(all.filter((c) => c.tag).map((c) => c.block || c.name));   // an item tag beside the block: its data, not a thing to place
  const model = (db.blocks || []).find((b) => /^\*model_space$/i.test(b.name));
  const ents = (model?.entities || []).filter((e) => drawn(e) && !(isInsert(e) && tags.has(e.block)));
  const read = (blocks) => { const r = Li.itemsFromDwg(db, { units, fileName, blocks }); return { items: r.items, notes: r.notes, unitsKnown }; };
  if (!ents.length) return read(null);
  // one reference and nothing else: that block, with the values its reference carries
  const one = ents.length === 1 && ents[0].type === 'INSERT' ? all.find((c) => c.name === ents[0].block && !c.state) : null;
  if (one) return read([one.name]);
  // the drawing itself is the block: from its insertion base point, its attribute definitions the item's data
  const attrs = {};
  for (const e of model.entities) if (e.type === 'ATTDEF' && e.tag && !Li.PLACEMENT_ATTRS.includes(String(e.tag).toUpperCase())) attrs[e.tag] = String(e.value ?? '').trim();
  const from = Object.keys(attrs).length ? null : ents.filter((e) => isInsert(e) && e.attribs?.length);
  if (from?.length === 1) for (const a of from[0].attribs) if (a.tag && !Li.PLACEMENT_ATTRS.includes(String(a.tag).toUpperCase())) attrs[a.tag] = String(a.value ?? '').trim();
  const name = String(fileName).split('/').pop().replace(/\.[^.]+$/, '') || 'Drawing';   // i18n-ignore: item data, the same in every language
  const base = db.header?.INSBASE;
  const whole = base && (base.x || base.y || base.z) ? { ...db, blocks: db.blocks.map((b) => (b === model ? { ...b, base } : b)) } : db;
  const u = Li.drawingUnits(db, units);
  const r = Li.itemFromBlock(whole, name, { units, fileName, candidate: { name, block: model.name, attrs, attrs_from: 'defaults' } });
  return { items: r.item ? [r.item] : [], notes: [...(u.note ? [u.note] : []), ...r.notes], unitsKnown };
}
