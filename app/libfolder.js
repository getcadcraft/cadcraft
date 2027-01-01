/* SPDX-License-Identifier: Apache-2.0 */
/**
 * libfolder.js — a folder of files the person already has, as a source of the Library panel (libpanel.js, Files…): a maker's or an equipment
 * library's downloads, one file per model. Nothing here asks, draws or remembers; the panel does.
 *
 *   folderFiles(paths)              → { files: [{ key, path, name, sub, ext }], other, over }   the files items can be made from, by folder and name; other = how
 *                                     many are not, over = how many more there are than MAX_FILES
 *   folderFind(files, words)        → the ones whose file name, folder, item name, maker or model hold every word
 *   itemsFromDownload(db, opts)     → { items, notes, unitsKnown, hidden?, tooMany? }   the items of one DWG or DXF (libitem.js drawing model). A download is one
 *                                     model: a drawing that is itself the block gives one item, as INSERT brings such a file in; one that only holds blocks gives
 *                                     an item for each. hidden: objects on layers that are off or frozen were left out; tooMany: more objects than an item can hold
 *   opts: { units, fileName }         units: a libitem.js unit key over what the drawing says
 */

import * as Li from './libitem.js';

const READS = /\.(dwg|dxf|json|csv|glb|gltf|obj)$/i;
export const MAX_FILES = 20000;

export function folderFiles(paths) {
  const files = [];
  let other = 0, over = 0;
  for (const p of paths || []) {
    const path = String(p), at = path.lastIndexOf('/'), file = path.slice(at + 1), m = READS.exec(file);
    if (/^[.~]/.test(file)) continue;   // hidden files, and what other programs leave beside an open file
    if (!m) { other++; continue; }
    if (files.length >= MAX_FILES) { over++; continue; }
    files.push({ key: 'folder-' + path, path, name: file.slice(0, m.index) || file, sub: at > 0 ? path.slice(0, at) : '', ext: m[1].toLowerCase() });
  }
  const by = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare;
  files.sort((a, b) => by(a.sub, b.sub) || by(a.name, b.name) || by(a.ext, b.ext));
  return { files, other, over };
}

export function folderFind(files, words) {
  const want = String(words || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!want.length) return files;
  return files.filter((f) => { const s = (f.low ??= f.path.toLowerCase()) + ' ' + [f.title, f.maker, f.model].filter(Boolean).join(' ').toLowerCase(); return want.every((w) => s.includes(w)); });
}

const isInsert = (e) => e.type === 'INSERT' || e.type === 'MINSERT';
const drawn = (e) => e.type !== 'ATTDEF' && e.type !== 'VIEWPORT' && !e.invisible;
/** Attributes or attribute definitions → { tag: value } of the ones that say something; an item number and a quantity belong to one placement. */
const valuesOf = (list) => Object.fromEntries((list || []).filter((a) => a.tag && !Li.PLACEMENT_ATTRS.includes(String(a.tag).toUpperCase())).map((a) => [a.tag, String(a.value ?? '').trim()]).filter(([, v]) => v));

export function itemsFromDownload(db, { units = null, fileName = '' } = {}) {
  const unitsKnown = !!units || db.header?.INSUNITS > 0;
  const all = Li.blockCandidates(db), tags = new Set(all.filter((c) => c.tag).map((c) => c.block || c.name));   // an item tag beside the block: its data, not a thing to place
  const byName = new Map((db.blocks || []).map((b) => [b.name, b])), model = (db.blocks || []).find((b) => /^\*model_space$/i.test(b.name));
  // what the drawing shows: nothing on a layer that is off or frozen
  const off = new Set((db.tables?.layers || []).filter((l) => l.off || l.frozen).map((l) => String(l.name).toLowerCase()));
  let hidden = false;
  const shown = (list) => { const r = off.size ? list.filter((e) => !off.has(String(e.layer || '0').toLowerCase())) : list; if (r.length < list.length) hidden = true; return r; };
  const isTag = (e) => isInsert(e) && tags.has(e.block), seen = shown((model?.entities || []).filter(drawn)), tag = seen.filter(isTag), rest = seen.filter((e) => !isTag(e));
  if (!seen.length) return { ...Li.itemsFromDwg(db, { units, fileName }), unitsKnown, hidden };
  // One reference and nothing else is that block, as the reference draws it (its size and mirroring too), from its insertion point. Else the drawing
  // itself is the block, from its insertion base point.
  const main = rest.length ? rest : tag, ref = main.length === 1 && main[0].type === 'INSERT' ? main[0] : null, def = ref && byName.get(ref.block);
  const own = [def?.name, def?.trueName].find((n) => n && !n.startsWith('*')), name = own || String(fileName).split('/').pop().replace(/\.[^.]+$/, '') || 'Drawing';   // i18n-ignore: item data, the same in every language
  // the item's data: the reference's values over the block's; the drawing's attribute definitions, else the one reference that has values; else the item tag beside it
  const only = (list) => { const r = list.filter((e) => isInsert(e) && e.attribs?.length); return r.length === 1 ? valuesOf(r[0].attribs) : {}; };
  const some = (...list) => list.find((v) => Object.keys(v).length) || {};
  const attrs = ref ? some({ ...(own && all.find((c) => (c.block || c.name) === own)?.attrs), ...valuesOf(ref.attribs) }, only(tag))
    : some(valuesOf(model.entities.filter((e) => e.type === 'ATTDEF')), only(rest), only(tag));
  const made = new Map([[model.name, { ...model, base: ref ? ref.insert : db.header?.INSBASE || model.base, entities: ref ? [{ ...ref, attribs: [], layer: '0', color: undefined }] : seen }]]);
  const visit = (list) => { for (const e of list) if (isInsert(e) && !made.has(e.block) && byName.has(e.block)) { const b = byName.get(e.block); made.set(e.block, { ...b, entities: shown(b.entities || []) }); visit(b.entities || []); } };
  visit(ref ? [ref] : seen);
  const u = Li.drawingUnits(db, units);
  const r = Li.itemFromBlock({ ...db, blocks: db.blocks.map((b) => made.get(b.name) || b) }, name, { units: u.key, fileName, candidate: { name, block: model.name, attrs, attrs_from: 'defaults' } });
  const n = r.item?.plan.entities.length || 0, tooMany = n >= Li.LIMITS.entities;
  return { items: n && !tooMany ? [r.item] : [], notes: [...(u.note ? [u.note] : []), ...r.notes], unitsKnown, hidden, tooMany };
}
