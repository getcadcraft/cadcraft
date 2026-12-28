/* SPDX-License-Identifier: Apache-2.0 */
/**
 * acis-cad.js — CadCraft and the 3D solids other programs put in a drawing (3DSOLID, REGION, BODY: ACIS data; 0.7
 * D7.25, docs/ACIS-READER.md). No DOM: bin/test-cadcraft.mjs and tools/acis/test-apps.mjs run it in Node.
 *
 * The model space's solids are kept on the Doc as they came — `doc.solids` [{ type, layer, color, acis: { format,
 * version, data } }] — never edited: the 3D tab draws them read-only (cc-acis, ./acis/, a byte-identical copy of
 * lib/acis by tools/acis/sync.mjs; loaded with the 3D tab), and saving as DWG writes each one back unchanged (cc-dwg
 * writes REGION / 3DSOLID / BODY). DXF R12 has no place for them: Save says so. Since sg-2323 (suggestion #2323) the plan
 * view draws them too, read-only, as a wireframe seen from above (acis-plan.js; walk.js and view.js draw it). The same list
 * also keeps SURFACE objects (planOnly: drawn in plan, not written back — as before, they were dropped) and polygon /
 * polyface meshes ({ type: 'POLYLINE_MESH' | 'POLYLINE_PFACE', mesh } — written back to DWG). Solids and meshes inside
 * BLOCKS are kept on the block (`block.solids`, same item shape) and drawn through every reference of it; DWG save writes
 * them back into the block (not into dynamic blocks).
 *
 *   keptFromDwg(entities, colorOf) → kept list     dwg-import.js: a space's entities (cc-dwg's model; model space or one block)
 *   keptFromDxf(pairs) → { kept, blocks: Map(name → list), inBlocks }   dxf.js: every [code, value] pair of the file
 *   cleanSolids(list) → kept list                   doc.load (a file's data: untrusted)
 *   placedSolids(doc or a reader's drawing) → the solids to show: model space's, and a block's once for every reference to it
 *   solidMeshes(doc, cc) → { list: [{ body, layer, layers, color, colorLayer }], solids, faces, drawn, triangles, left, notDrawn: Map }
 *                                                     the 3D tab and the exports: solids only, cached until a solid or where it is placed changes
 *   solidShown(doc, item of list) → boolean           false while a layer it is on, or a reference's layer, is off or frozen
 *   solidsForDwg(doc, color) → cc-dwg entities      dwg-save.js (color: its CadCraft colour → cc-dwg colour); items → entities: itemsForDwg(list, color)
 *   solidsSaved(doc) → number                        the solids and meshes a DXF cannot hold (for the Save note)
 */

import { acisFromDxf, acisFromDxfDataStorage, bytesToB64 } from './acis/dxf.js';
import { SURFACE_TYPES, MESH_TYPES, acisQuality } from './acis-plan.js';
import { walkRefs } from './blockplace.js';

export const SOLID_TYPES = new Set(['3DSOLID', 'REGION', 'BODY']);
const PLAN_TYPES = new Set([...SOLID_TYPES, ...SURFACE_TYPES, ...MESH_TYPES]);   // everything kept for the plan wireframe
const MAX_MESH = 3000000;   // numbers in one mesh's vertices
const MAX_SOLIDS = 20000;
const MAX_DATA = 96 * 1024 * 1024;   // base64 of cc-acis' 64 MB

const okColor = (c) => c === null || c === undefined || (Number.isInteger(c) && c >= 0 && c <= 256) || (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c));

const fin = (n) => (Number.isFinite(n) ? n : 0);

/** a cc-dwg POLYLINE_MESH / POLYLINE_PFACE entity → the mesh we keep (vertices flat), or null */
function meshFromDwg(e) {
  const v = e.vertices;
  if (!Array.isArray(v) || v.length < 3 || v.length * 3 > MAX_MESH) return null;
  const vertices = new Array(v.length * 3);
  for (let i = 0; i < v.length; i++) { vertices[3 * i] = fin(v[i].x); vertices[3 * i + 1] = fin(v[i].y); vertices[3 * i + 2] = fin(v[i].z); }
  if (e.type === 'POLYLINE_PFACE') {
    const faces = (e.faces || []).map((f) => (f.indices || f).slice(0, 4).map((x) => x | 0));
    return faces.length ? { vertices, faces } : null;
  }
  const m = e.m | 0, n = e.n | 0;
  return m > 0 && n > 0 && m * n === v.length ? { vertices, m, n, flags: e.flags | 0, curveType: e.curveType | 0, mDensity: e.mDensity | 0, nDensity: e.nDensity | 0 } : null;
}

/** cc-dwg's entities of one space (model space, or a block) → the solids, surfaces and meshes to keep (with their data; empty ones are left out) */
export function keptFromDwg(entities, colorOf, used = null) {   // `used` (a Set) gets each entity kept, so the importer does not draw or count it again
  const out = [];
  for (const e of entities || []) {
    if (out.length >= MAX_SOLIDS) break;
    if (!PLAN_TYPES.has(e?.type)) continue;
    const c = colorOf(e), base = { type: e.type, layer: String(e.layer || '0'), color: okColor(c) ? c ?? null : null };
    if (MESH_TYPES.has(e.type)) { const mesh = meshFromDwg(e); if (mesh) { out.push({ ...base, mesh }); used?.add(e); } continue; }
    if (!e.acis || !e.acis.data) continue;
    out.push({ ...base, ...(SURFACE_TYPES.has(e.type) ? { planOnly: true } : {}), acis: { format: e.acis.format === 'sab' ? 'sab' : 'sat', version: e.acis.version, data: String(e.acis.data) } });
    used?.add(e);
  }
  return out;
}

/**
 * A DXF's solids, surfaces and meshes: the ENTITIES section's top-level ones (not paper space) → `kept`, those inside BLOCKS →
 * `blocks` (Map block name → list; model / paper space blocks left out). Solid data from their own group 1/3 lines (DXF ≤ 2010)
 * or the ACDSDATA section (2013+, by handle); a POLYLINE with flag 16 (M×N mesh) or 64 (polyface) from its VERTEX records.
 * `inBlocks` = how many of them sit in blocks.
 */
export function keptFromDxf(pairs) {
  const kept = [], blocks = new Map();
  let inBlocks = 0, sec = '', cur = null, ds = null, blk = null, pl = null;
  const ents = [];
  for (let i = 0; i < pairs.length; i++) {
    const [c, v0] = pairs[i];
    const v = typeof v0 === 'string' ? v0.trim() : v0;
    if (c === 0 && v === 'SECTION') { sec = String(pairs[i + 1]?.[1] || '').trim(); i++; cur = null; pl = null; continue; }
    if (c === 0 && v === 'ENDSEC') { sec = ''; cur = null; pl = null; continue; }
    if (sec === 'ACDSDATA') { (ds ||= []).push(pairs[i]); continue; }
    if (sec !== 'ENTITIES' && sec !== 'BLOCKS') continue;
    if (c === 0) {
      cur = null;
      if (sec === 'BLOCKS' && v === 'BLOCK') { blk = { name: null }; cur = blk; continue; }
      if (sec === 'BLOCKS' && v === 'ENDBLK') { blk = null; pl = null; continue; }
      if (v === 'VERTEX' && pl) { cur = { type: 'VERTEX', g: [], pl }; pl.verts.push(cur); continue; }
      if (v === 'SEQEND') { pl = null; continue; }
      pl = null;
      if (PLAN_TYPES.has(v) && !MESH_TYPES.has(v)) { cur = { type: v, g: [], block: sec === 'BLOCKS' ? blk : null }; ents.push(cur); }
      else if (v === 'POLYLINE') { cur = pl = { type: 'POLYLINE', g: [], verts: [], block: sec === 'BLOCKS' ? blk : null }; ents.push(cur); }
      continue;
    }
    if (cur === blk && blk && cur.name === null && c === 2) { blk.name = String(v0).trim(); continue; }
    if (cur && cur.g) cur.g.push(pairs[i]);
  }
  let store = null;
  const count = { n: 0 };
  const hasModel = pairs.some(([c, v]) => c === 2 && String(v).trim().toUpperCase() === 'CADCRAFT_3D');   // (model3d.js M3D_BLOCK)
  for (const e of ents) {
    if (hasModel && !e.block && e.type === '3DSOLID' && e.g.some(([c, v]) => c === 1000 && String(v).trim() === 'CC3DSOLID')) continue;   // CadCraft's own solids (s-3341)
    if (count.n >= MAX_SOLIDS) break;
    const val = (code, g = e.g) => { const p = g.find(([c]) => c === code); return p ? String(p[1]).trim() : undefined; };
    if (val(67) === '1') continue;   // paper space
    let home = kept;
    if (e.block) {
      const bn = e.block.name;
      if (!bn || /^\*(model|paper)_space/i.test(bn)) continue;
      home = blocks.get(bn); if (!home) blocks.set(bn, home = []);
    }
    const aci = val(62), tc = val(420);
    const color0 = tc !== undefined && Number.isFinite(+tc) ? '#' + ((+tc) & 0xffffff).toString(16).padStart(6, '0') : aci === undefined ? null : +aci === 256 ? null : Math.abs(+aci) | 0;
    const color = okColor(color0) ? color0 : null, layer = val(8) || '0';
    if (e.type === 'POLYLINE') {
      const fl = parseInt(val(70) ?? '0', 10) | 0;
      if (!(fl & (16 | 64))) continue;
      const mesh = meshFromDxf(e, fl, val);
      if (!mesh) continue;
      home.push({ type: fl & 64 ? 'POLYLINE_PFACE' : 'POLYLINE_MESH', layer, color, mesh });
      count.n++; if (e.block) inBlocks++;
      continue;
    }
    let acis = acisFromDxf(e.g);
    if (!acis) {
      const h = (val(5) || '').toUpperCase().replace(/^0+(?=.)/, '');
      store ||= acisFromDxfDataStorage(ds || []);
      const b = h && store.get(h);
      if (b) acis = { format: isSab(b) ? 'sab' : 'sat', data: isSab(b) ? bytesToB64(b) : latin1(b) };
    }
    if (!acis) continue;
    home.push({ type: e.type, layer, color, ...(SURFACE_TYPES.has(e.type) ? { planOnly: true } : {}), acis });
    count.n++; if (e.block) inBlocks++;
  }
  return { kept, blocks, inBlocks };
}

/** a DXF POLYLINE mesh (flags 16 / 64) and its VERTEX records → the mesh we keep, or null */
function meshFromDxf(e, fl, val) {
  const num = (g, c) => { const p = g.find(([k]) => k === c); const x = p ? parseFloat(p[1]) : 0; return Number.isFinite(x) ? x : 0; };
  const vertices = [], faces = [];
  for (const v of e.verts) {
    const vf = parseInt(val(70, v.g) ?? '0', 10) | 0;
    if (fl & 64) {
      if ((vf & 192) === 192) vertices.push(num(v.g, 10), num(v.g, 20), num(v.g, 30));
      else if (vf & 128) faces.push([71, 72, 73, 74].map((c) => parseInt(val(c, v.g) ?? '0', 10) | 0));
    } else if (vf & 64) vertices.push(num(v.g, 10), num(v.g, 20), num(v.g, 30));
  }
  if (vertices.length < 9 || vertices.length > MAX_MESH) return null;
  if (fl & 64) return faces.length ? { vertices, faces } : null;
  const m = parseInt(val(71) ?? '0', 10) | 0, n = parseInt(val(72) ?? '0', 10) | 0;
  return m > 0 && n > 0 && m * n === vertices.length / 3 ? { vertices, m, n, flags: fl, curveType: parseInt(val(75) ?? '0', 10) | 0, mDensity: parseInt(val(73) ?? '0', 10) | 0, nDensity: parseInt(val(74) ?? '0', 10) | 0 } : null;
}
const isSab = (b) => { const h = latin1(b.subarray(0, 15)); return h === 'ACIS BinaryFile' || h === 'ASM BinaryFile4'; };
function latin1(b) { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return s; }

/** a mesh from a file (untrusted) → the checked mesh, or null */
function cleanMesh(type, m) {
  if (!m || !Array.isArray(m.vertices) || m.vertices.length < 9 || m.vertices.length > MAX_MESH || m.vertices.length % 3 || !m.vertices.every(Number.isFinite)) return null;
  if (type === 'POLYLINE_PFACE') {
    if (!Array.isArray(m.faces) || !m.faces.length || m.faces.length > MAX_MESH) return null;
    const faces = m.faces.filter((f) => Array.isArray(f) && f.length <= 4 && f.every((x) => Number.isInteger(x))).map((f) => f.slice());
    return faces.length ? { vertices: m.vertices.slice(), faces } : null;
  }
  const mm = m.m | 0, nn = m.n | 0;
  if (!(mm > 0 && nn > 0) || mm * nn !== m.vertices.length / 3) return null;
  return { vertices: m.vertices.slice(), m: mm, n: nn, flags: m.flags | 0, curveType: m.curveType | 0, mDensity: m.mDensity | 0, nDensity: m.nDensity | 0 };
}

/** a file's kept solids, surfaces and meshes, checked (types, layer names, colours, data sizes) */
export function cleanSolids(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  let total = 0;
  for (const s of list) {
    if (out.length >= MAX_SOLIDS) break;
    if (!s || !PLAN_TYPES.has(s.type)) continue;
    const base = { type: s.type, layer: String(s.layer ?? '0').slice(0, 255), color: okColor(s.color) ? s.color ?? null : null };
    if (MESH_TYPES.has(s.type)) { const mesh = cleanMesh(s.type, s.mesh); if (mesh) out.push({ ...base, mesh }); continue; }
    if (!s.acis || typeof s.acis.data !== 'string' || !s.acis.data) continue;
    total += s.acis.data.length;
    if (s.acis.data.length > MAX_DATA || total > 4 * MAX_DATA) continue;
    out.push({ ...base, ...(SURFACE_TYPES.has(s.type) ? { planOnly: true } : {}),
      acis: { format: s.acis.format === 'sab' ? 'sab' : 'sat', ...(Number.isFinite(s.acis.version) ? { version: s.acis.version } : {}), data: s.acis.data } });
  }
  return out;
}

const MAX_PLACED_SOLIDS = 100000;       // copies of block solids placed by references
const MAX_PLACED_FACES = 200000;        // their faces (as the 3D faces of blocks: model3d.js MAX_PLACED)
const MAX_PLACED_TRIANGLES = 5000000;   // and their triangles: each copy has its own points in memory

const is3d = (s) => !!(s && s.acis && !s.planOnly);
const holds3d = (b) => !!b.solids?.some(is3d);

/**
 * The solids to show: [{ s (the kept item), at: null (model space) | { m, z, zs } (blockplace.js), layer, layers, color, colorLayer }].
 * A block's solid comes once for every model space reference, nested ones included; layer 0 takes the reference's layer and
 * ByBlock the reference's colour, as on the plan. `src` = a Doc, or a reader's drawing ({ solids, entities, blocks }).
 */
export function placedSolids(src) {
  const out = [];
  for (const s of src?.solids || []) if (is3d(s)) out.push({ s, at: null, layer: s.layer, layers: [s.layer], color: s.color, colorLayer: s.layer });
  const blocks = Array.isArray(src?.blocks) ? src.blocks : [...(src?.blocks?.values?.() || [])];
  if (!blocks.some(holds3d)) return out;
  const byName = new Map(blocks.map((b) => [b.name, b]));
  const hidden = src.orsHidden && src.orsHidden.size ? src.orsHidden : null;   // ORS.5: objects hidden for the session
  const own = out.length;
  for (const r of walkRefs(src.model ? src.model.values() : src.entities, (n) => byName.get(n), { has: holds3d, skip: hidden && ((e) => hidden.has(e.id)) })) {
    for (const s of r.block.solids || []) {
      if (!is3d(s) || out.length - own >= MAX_PLACED_SOLIDS) continue;
      const layer = s.layer === '0' ? r.layer : s.layer;
      const layers = r.layers.includes(layer) ? r.layers : [...r.layers, layer];
      const by = s.color === 0 ? r.by : null;
      const color = by ? by.color ?? null : s.color ?? null;
      out.push({ s, at: { m: r.m, z: r.z, zs: r.zs }, layer, layers, color, colorLayer: by?.layer ?? layer });
    }
    if (out.length - own >= MAX_PLACED_SOLIDS) break;
  }
  return out;
}

/** Is a placed solid's layer, and every reference's above it, on and thawed? */
export const solidShown = (doc, x) => (x.layers || [x.layer]).every((n) => { const l = doc.layers.get(n); return !l || (l.on && !l.frozen); });

/** A body of a block's solid where a reference puts it: new points, the same faces; a mirrored copy keeps its outside out. */
function placeBody(body, { m: [a, b, c, d, e, f], z, zs }) {
  const P = body.positions, pos = new Float64Array(P.length), box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) {
    pos[i] = a * P[i] + c * P[i + 1] + e; pos[i + 1] = b * P[i] + d * P[i + 1] + f; pos[i + 2] = z + zs * P[i + 2];
    for (let k = 0; k < 3; k++) { box[k] = Math.min(box[k], pos[i + k]); box[k + 3] = Math.max(box[k + 3], pos[i + k]); }
  }
  const det = (a * d - b * c) * zs;
  let tri = body.triangles;
  if (det < 0) { tri = tri.slice(); for (let i = 0; i < tri.length; i += 3) { const t = tri[i + 1]; tri[i + 1] = tri[i + 2]; tri[i + 2] = t; } }
  let area = 0;
  for (let i = 0; i < tri.length; i += 3) {
    const p = 3 * tri[i], q = 3 * tri[i + 1], r = 3 * tri[i + 2];
    const ux = pos[q] - pos[p], uy = pos[q + 1] - pos[p + 1], uz = pos[q + 2] - pos[p + 2], vx = pos[r] - pos[p], vy = pos[r + 1] - pos[p + 1], vz = pos[r + 2] - pos[p + 2];
    area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  const move = (l) => (typeof l[0] === 'number' ? [a * l[0] + c * l[1] + e, b * l[0] + d * l[1] + f, z + zs * l[2]] : l.map(move));
  const faces = (body.faces || []).map((x) => (x.loops ? { ...x, loops: x.loops.map(move) } : x));
  return { ...body, positions: pos, triangles: tri, faces, volume: Number.isFinite(body.volume) ? body.volume * Math.abs(det) : body.volume, area, box };
}

const reads = new WeakMap();    // a kept item → what reading it gave (a block's solid is read once, then placed)
const itemIds = new WeakMap();
let itemN = 0;
const idOf = (s) => itemIds.get(s) ?? (itemIds.set(s, ++itemN), itemN);

/** the solids to show as meshes (cc = the ./acis/ module), kept with the doc until a solid or a place changes (the 3D tab: ACIS solids, not surfaces or meshes) */
export function solidMeshes(doc, cc) {
  const qk = JSON.stringify(acisQuality()) + '|' + (globalThis.ccAcisMaxTriangles || 0);   // MW.88: the fineness chosen; another one meshes the solids again
  const ver = [doc.solids, doc.blocks, doc.blocks?.gen, doc.model, doc.version, doc.orsHiddenVersion];
  const old = doc._solidMeshes;
  if (old && old.qk === qk && ver.every((v, i) => old.ver[i] === v)) return old;
  const placed = placedSolids(doc);
  const sig = JSON.stringify(placed.map((p) => [idOf(p.s), p.at && [p.at.m, p.at.z, p.at.zs], p.layers, p.color, p.colorLayer]));
  if (old && old.qk === qk && old.sig === sig) { old.ver = ver; old.src = doc.solids; return old; }   // an edit that moved no solid
  const out = { src: doc.solids, ver, sig, qk, id: (solidMeshes.n = (solidMeshes.n || 0) + 1), list: [], solids: 0, faces: 0, drawn: 0, triangles: 0, left: 0, limited: null, notDrawn: new Map() };
  let pFaces = 0, pTri = 0;
  for (const p of placed) {
    let got = reads.get(p.s);
    if (!got || got.qk !== qk) reads.set(p.s, (got = { qk, r: cc.readAcis(p.s.acis, { quality: acisQuality(), ...(globalThis.ccAcisMaxTriangles > 0 ? { maxTriangles: globalThis.ccAcisMaxTriangles } : {}) }) }));   // ccAcisMaxTriangles: a test hook for a smaller triangle limit (per solid)
    const r = got.r;
    if (p.at) {
      if (pFaces + r.faces > MAX_PLACED_FACES || pTri + (r.triangles || 0) > MAX_PLACED_TRIANGLES) { out.left++; continue; }
      pFaces += r.faces; pTri += r.triangles || 0;
    }
    out.triangles += r.triangles || 0;
    if (r.limited && !out.limited) out.limited = { asked: r.asked, used: r.used, limited: true };
    cc.addNotDrawn(out.notDrawn, r.notDrawn);
    out.faces += r.faces; out.drawn += r.drawn;
    if (r.bodies.length) out.solids++;
    for (const body of r.bodies) out.list.push({ body: p.at ? placeBody(body, p.at) : body, layer: p.layer, layers: p.layers, color: p.color, colorLayer: p.colorLayer });
  }
  doc._solidMeshes = out;
  return out;
}

/** kept items as cc-dwg model entities, written as they came (surfaces are not written: planOnly) */
export function itemsForDwg(list, color) {
  const out = [];
  for (const s of list || []) {
    if (s.planOnly) continue;
    if (s.mesh) {
      const v = [];
      for (let i = 0; i + 2 < s.mesh.vertices.length; i += 3) v.push({ x: s.mesh.vertices[i], y: s.mesh.vertices[i + 1], z: s.mesh.vertices[i + 2] });
      out.push(s.type === 'POLYLINE_PFACE' ? { type: s.type, layer: s.layer || '0', color: color(s.color), flags: 64, vertices: v, faces: s.mesh.faces.map((f) => f.slice()) }
        : { type: s.type, layer: s.layer || '0', color: color(s.color), flags: s.mesh.flags, curveType: s.mesh.curveType, m: s.mesh.m, n: s.mesh.n, mDensity: s.mesh.mDensity, nDensity: s.mesh.nDensity, vertices: v });
    } else if (s.acis) out.push({ type: s.type, layer: s.layer || '0', color: color(s.color), acis: { format: s.acis.format, ...(s.acis.version !== undefined ? { version: s.acis.version } : {}), data: s.acis.data } });
  }
  return out;
}

/** the kept model-space items as cc-dwg model entities */
export function solidsForDwg(doc, color) { return itemsForDwg(doc.solids, color); }

/** how many kept items a DXF cannot hold (ACIS solids and meshes; surfaces were never written) */
export function solidsSaved(doc) { return (doc.solids || []).filter((s) => !s.planOnly).length; }
