/* SPDX-License-Identifier: Apache-2.0 */
/**
 * materials.js — the drawing's materials (MW.1670). No DOM, no imports: tools/cadcraft-test/test-materials.mjs runs it in Node.
 *
 * The table is doc.meta.materials = { list: [record] } (changed only through doc.setMeta, so every step has an Undo).
 *   record = { name, color: '#rrggbb', shine: 0..1, tr: 0..1 (see-through), map: null | { pic (a picture's name), w, h
 *              (drawing units one copy covers), turn (degrees), ox, oy }, note, extra?: [[code, value]] (groups of a DXF
 *              MATERIAL record this code does not understand, written back) }
 * An object names its material in e.mat: absent = by layer, 'ByBlock', 'Global' (none), or a name. A layer names its
 * material in layer.mat. A 3D solid keeps its own as user text SOLID_KEY and takes its layer's (its tag) otherwise.
 */

export const SOLID_KEY = 'cadcraft.material';
export const MAX_MATERIALS = 1000;
export const DEFAULT_COLOR = '#b4b0a8';

const num = (v, d, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const low = (s) => String(s).toLowerCase();
export const reserved = (n) => /^(bylayer|byblock|global)$/i.test(String(n).trim());
export const baseName = (f) => String(f || '').split(/[\\/]/).pop();

/** A name a person may give: 1–255 characters, none of the characters a symbol name cannot hold, not a reserved word. */
export function validName(n) {
  return typeof n === 'string' && n.trim() === n && n.length > 0 && n.length <= 255 && !/[<>/\\":;?*|,=`\x00-\x1f]/.test(n) && !reserved(n);
}

export function cleanMap(m) {
  if (!m || typeof m !== 'object') return null;
  const pic = String(m.pic || '').slice(0, 1024);
  if (!pic) return null;
  return { pic, w: num(m.w, 1000, 1e-6, 1e12), h: num(m.h, 1000, 1e-6, 1e12), turn: num(m.turn, 0, -3600, 3600), ox: num(m.ox, 0, -1e12, 1e12), oy: num(m.oy, 0, -1e12, 1e12) };
}

/** A record from untrusted data, or null when it has no usable name. */
export function cleanMaterial(m) {
  if (!m || typeof m !== 'object') return null;
  const name = String(m.name ?? '').slice(0, 255);
  if (!name || reserved(name)) return null;
  const out = {
    name,
    color: typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color) ? m.color.toLowerCase() : DEFAULT_COLOR,
    shine: num(m.shine, 0.2, 0, 1),
    tr: num(m.tr, 0, 0, 1),
    map: cleanMap(m.map),
    note: String(m.note || '').slice(0, 1000),
  };
  if (Array.isArray(m.extra)) {
    const x = m.extra.filter((p) => Array.isArray(p) && Number.isInteger(p[0]) && p[0] > 0 && p[0] < 1100 && ['string', 'number'].includes(typeof p[1])).slice(0, 500);
    if (x.length) out.extra = x.map((p) => [p[0], String(p[1]).slice(0, 255)]);
  }
  return out;
}

export function cleanList(list) {
  const out = [], seen = new Set();
  for (const m of Array.isArray(list) ? list.slice(0, MAX_MATERIALS) : []) {
    const c = cleanMaterial(m);
    if (!c || seen.has(low(c.name))) continue;
    seen.add(low(c.name));
    out.push(c);
  }
  return out;
}

const cache = new WeakMap();
const EMPTY = Object.freeze([]);
export const listOf = (doc) => doc?.meta?.materials?.list || EMPTY;
/** name → record (a new Map only when the table changes). */
export function materialsOf(doc) {
  const list = listOf(doc);
  let m = cache.get(list);
  if (!m) cache.set(list, (m = new Map(list.map((r) => [r.name, r]))));
  return m;
}
export function findName(doc, name) {
  if (typeof name !== 'string' || !name) return null;
  const l = low(name);
  for (const r of listOf(doc)) if (low(r.name) === l) return r.name;
  return null;
}
export const materialOf = (doc, name) => { const k = findName(doc, name); return k === null ? null : materialsOf(doc).get(k); };

export function freeName(doc, stem, taken = (n) => findName(doc, n) !== null) {
  const s = String(stem || 'Material').slice(0, 240);
  if (!taken(s)) return s;
  for (let n = 2; ; n++) if (!taken(s + ' ' + n)) return s + ' ' + n;
}

/** The material an object is drawn with → a record or null (the default look). `blockMat` = the reference's, for ByBlock. */
export function effective(doc, e, blockMat = null) {
  let n = e?.mat ?? null;
  if (n && /^byblock$/i.test(n)) return blockMat;
  if (n === null || /^bylayer$/i.test(n)) n = doc.layers.get(e?.layer)?.mat ?? null;
  return n ? materialOf(doc, n) : null;
}
/** A 3D solid's placement: its own, else its layer's (tag). */
export function solidMaterialName(inst) { return inst?.userText?.find((x) => x.key === SOLID_KEY)?.value ?? null; }
export function effectiveSolid(doc, inst) {
  const own = solidMaterialName(inst);
  if (own !== null) return /^bylayer$/i.test(own) ? null : materialOf(doc, own);
  const l = inst?.tag ? doc.layers.get(inst.tag) : null;
  return l?.mat ? materialOf(doc, l.mat) : null;
}
/** Give solids (placements `iids` of `def`) a material, or null = by layer. Inside model.change. */
export function assignSolids(model, def, iids, name) {
  for (const iid of iids) {
    const i = def.insts.get(iid);
    if (!i) continue;
    const list = (i.userText || []).filter((x) => x.key !== SOLID_KEY);
    if (name) list.push({ key: SOLID_KEY, value: name });
    model.setUserText(def, iid, list);
  }
}

// ---- the table ----

const setList = (doc, list) => doc.setMeta({ materials: { list } });

/** Add a record (inside a change) → its name (made free when taken). */
export function addMaterial(doc, rec = {}) {
  const name = freeName(doc, rec.name || 'Material');
  const c = cleanMaterial({ ...rec, name });
  if (!c || listOf(doc).length >= MAX_MATERIALS) return null;
  setList(doc, [...listOf(doc), c]);
  return name;
}

/** Change fields of one material (inside a change). Not the name: renameMaterial. */
export function editMaterial(doc, name, patch) {
  const k = findName(doc, name);
  if (k === null) return false;
  setList(doc, listOf(doc).map((r) => (r.name === k ? cleanMaterial({ ...r, ...patch, name: k }) : r)));
  return true;
}

export function copyMaterial(doc, name) {
  const r = materialOf(doc, name);
  return r ? addMaterial(doc, { ...r, map: r.map ? { ...r.map } : null }) : null;
}

/** Every entity list of the drawing with its setter (model, sheets, block definitions). */
function* spaces(doc) {
  yield { map: doc.model };
  for (const l of doc.layouts) yield { map: l.entities };
  for (const b of doc.blocks.values()) yield { block: b };
}

/** Point every reference to `from` (compared without case) at `to` (null = by layer). Inside a change. */
function repoint(doc, from, to) {
  const l = low(from), is = (v) => typeof v === 'string' && low(v) === l;
  const fix = (e) => { const c = { ...e }; if (to) c.mat = to; else delete c.mat; return c; };
  for (const s of spaces(doc)) {
    if (s.map) { for (const [id, e] of [...s.map]) if (is(e.mat)) doc.update(id, fix(e), s.map); }
    else if (s.block.entities.some((e) => is(e.mat))) doc.defineBlock({ ...s.block, entities: s.block.entities.map((e) => (is(e.mat) ? fix(e) : e)) });
  }
  if ([...doc.layers.values()].some((x) => is(x.mat))) {
    const st = doc.layerState();
    for (const x of st.list) if (is(x.mat)) { if (to) x.mat = to; else delete x.mat; }
    doc.setLayerState(st);
  }
  const model = doc.model3d;
  const uses = (d) => [...d.insts].filter(([, i]) => is(solidMaterialName(i))).map(([iid]) => iid);
  if (model && [...model.defs.values()].some((d) => uses(d).length)) {
    model.change('Material', (m) => { for (const d of m.defs.values()) { const ids = uses(d); if (ids.length) assignSolids(m, d, ids, to); } });
  }
}

export function renameMaterial(doc, name, to) {
  const k = findName(doc, name), other = findName(doc, to);
  if (k === null || !validName(to) || (other !== null && other !== k)) return false;
  if (k === to) return true;
  setList(doc, listOf(doc).map((r) => (r.name === k ? { ...r, name: to } : r)));
  repoint(doc, k, to);
  return true;
}

export function removeMaterial(doc, name) {
  const k = findName(doc, name);
  if (k === null) return false;
  setList(doc, listOf(doc).filter((r) => r.name !== k));
  repoint(doc, k, null);
  return true;
}

/** → { ids: [object ids in model space and sheets], inBlocks: n, layers: [names], solids: n } */
export function usedBy(doc, name) {
  const l = low(name), is = (v) => typeof v === 'string' && low(v) === l;
  const out = { ids: [], inBlocks: 0, layers: [], solids: 0 };
  for (const s of spaces(doc)) {
    if (s.map) { for (const [id, e] of s.map) if (is(e.mat)) out.ids.push(id); }
    else out.inBlocks += s.block.entities.filter((e) => is(e.mat)).length;
  }
  for (const x of doc.layers.values()) if (is(x.mat)) out.layers.push(x.name);
  for (const d of doc.model3d?.defs.values() || []) for (const i of d.insts.values()) if (is(solidMaterialName(i))) out.solids++;
  return out;
}
export const useCount = (u) => u.ids.length + u.inBlocks + u.layers.length + u.solids;
export const unused = (doc) => listOf(doc).filter((r) => !useCount(usedBy(doc, r.name))).map((r) => r.name);

/** The picture names the materials use (they are part of the drawing's pictures: asked for and saved with it). */
export function texturePictures(doc) { return listOf(doc).filter((r) => r.map).map((r) => r.map.pic); }

// ---- opening a file ----

/** After a load: the table and the layers' materials the file kept, and a default entry for every name with no entry. */
export function materialsOnLoad(doc, got = null) {
  const list = cleanList(got?.list);
  const seen = new Set(list.map((r) => low(r.name)));
  for (const r of cleanList(doc.meta.materials?.list)) if (!seen.has(low(r.name))) { seen.add(low(r.name)); list.push(r); }
  for (const [ln, m] of Object.entries(got?.layers || {})) { const L = doc.layers.get(ln); if (L && typeof m === 'string' && m && !reserved(m)) L.mat = m.slice(0, 255); }
  const all = withUsedNames(doc, list);
  if (all.length) doc.meta.materials = { list: all }; else delete doc.meta.materials;
}

/** The list with a default record for every name a layer or object uses and the list does not hold. */
export function withUsedNames(doc, list = listOf(doc)) {
  const out = [...list], seen = new Set(out.map((r) => low(r.name)));
  const need = (n) => {
    if (typeof n !== 'string' || !n || reserved(n) || seen.has(low(n)) || out.length >= MAX_MATERIALS) return;
    const c = cleanMaterial({ name: n });
    if (c) { seen.add(low(n)); out.push(c); }
  };
  for (const x of doc.layers.values()) need(x.mat);
  for (const s of spaces(doc)) for (const e of s.map ? s.map.values() : s.block.entities) need(e.mat);
  return out;
}

/** What the file block keeps → { v, list, layers } or null. */
export function fileRecord(doc) {
  const layers = {};
  for (const x of doc.layers.values()) if (x.mat) layers[x.name] = x.mat;
  const list = listOf(doc);
  return list.length || Object.keys(layers).length ? { v: 1, list, layers } : null;
}

// ---- the file block CADCRAFT_MATERIALS: POINTs carrying one JSON text as CadCraft extended data ----

export const MATERIALS_BLOCK = 'CADCRAFT_MATERIALS';
export const isMaterialsBlock = (name) => String(name || '').toUpperCase() === MATERIALS_BLOCK;
export function materialsPayload(doc) {
  const rec = fileRecord(doc);
  if (!rec) return null;
  const text = JSON.stringify(rec).replace(/[^\x21-\x7e]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
  const out = [];
  for (let i = 0; i < text.length; i += 230) out.push(['CCMTL:' + (out.length + 1) + ':' + text.slice(i, i + 230)]);
  return out;
}
export function materialsFromPayload(ents) {
  const parts = [];
  for (const e of ents || []) {
    const m = /^CCMTL:(\d{1,7}):(.*)$/s.exec(String(e?.cc?.[0] ?? ''));
    if (m) parts.push([+m[1], m[2]]);
  }
  if (!parts.length || parts.length > 20000) return null;
  parts.sort((a, b) => a[0] - b[0]);
  try {
    const v = JSON.parse(parts.map((p) => p[1]).join(''));
    return v && typeof v === 'object' ? { list: cleanList(v.list), layers: v.layers && typeof v.layers === 'object' ? v.layers : {} } : null;
  } catch { return null; }
}
