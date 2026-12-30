/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dyn-eval.js — a dynamic block's parameters and actions, read from the file and run (0.12 DB.7, DB.8). DOM-free.
 *
 * What this reads (found by experiment on AutoCAD's own saves: docs/DWG-DYNAMIC-BLOCKS.md § DB.7 layouts; every field below was
 * checked against the saved copies of the references in the sample files, tools/dwg-test/dyn/db7-prove.mjs and bin/test-dyn-eval.mjs):
 *
 *   readDynModel(objects, extDict) → { nodes, params: Map(node id → P), acts: [A] } | null
 *     P linear     { kind, name, p1, p2 (the definition's own ends), L0 (their distance), u (unit direction), min, max, inc, list }
 *       (min = max = 0: no limits; inc counts from min, else from 0; list = the only values allowed)
 *     P point      { kind, name, pos }   P basepoint { pos }   P flip { name, p1, p2 (the reflection line) }
 *     A stretch    { frame: [x0, y0, x1, y1], sel: [handles], verts: [[vertex index…]…] (per entity of the second handle list),
 *                    mult, angle (radians), prop: 'End' | 'Base', params: [node ids] }
 *     A move       { sel, params }      A scale { sel, params }      A flip { sel, params }
 *     (each also: id, handle, name, kind). Parameters and actions are tied by the graph's edges (a parameter → an action).
 *
 *   modelSpec(model, handleIndex) → { vars, acts, order } the actions in the shared engine's terms (lib/paramblock: stretch, move,
 *     scale, mirror), with every object picked by its file index (`keys`).
 *   evalDyn(model, spec, all, ad, vals) → { all, ad } the definition's objects with one set of values applied.
 *   valuesOf(model, refValues) → Map(var → number) · refValuesFor(model, vals, old) → the reference's values as the file holds them.
 *
 * DB.8 (2026-11-29; proven on AutoCAD's AC1032 samples acadsharp-dynblocks/, tmp/db8/prove.mjs, bin/test-dyn-eval.mjs):
 *     P rotation   { kind, name, p1, p2 (base, end), ref (the angle reference point), A0 (the definition's angle, degrees), min, max, inc, list (radians) }
 *     P xy         { kind, name, p1, p2, sx, sy (the definition's directions ±1), setA, setB (value sets) }
 *     P polar      { kind, name, p1, p2, D0, A0 (degrees), dset, aset }
 *     P lookup     { kind, name, pos, grip, action }
 *     A rotate     { sel }        A array { sel, rowD, colD }
 *     A polarstretch { sel (the stretch list), selAll (the selection list), frame, mult, angle, prop }
 *     A lookup     { table: { rows, cols: [{ node, text, label, prop }] }, cells }
 *   Rotate turns its objects by (angle - definition angle) about the parameter's base; array copies the objects along the XY parameter (columns = X
 *   distance / column spacing, rows = Y distance / row spacing, rounded down, at least 1, away from the base towards the end) after moving them with the
 *   base; polar stretch (the action that follows the BASE) turns its objects about the end point by the angle change and moves what is in its frame by
 *   the distance change along the new direction. A lookup action is read (its table) and shows the text its inputs give; it moves nothing.
 *
 * MW.451: a row of a lookup table can be chosen (lookupRows says what each row sets): the distances of linear and polar parameters. A row that would
 * move a point, or sets anything else (an angle: no drawing we have shows how a table holds one; a visibility or flip state), is refused.
 *
 * Not read (left as saved, and said so): a polar stretch that follows the END or has a multiplier / angle offset; value sets on rotation, XY and polar
 * angle (read, not applied: no sample has one that bites); alignment parameters.
 */
import { BitReader } from './dwg/bits-read.js';
import { unb64 } from './dwg/bits-util.js';
import { stringStreamStart } from './dwg/objects-read.js';
import * as PB from './paramblock.js';

const hexKey = (h) => (h === undefined || h === null ? '' : String(h).toUpperCase().replace(/^0+(?=.)/, ''));
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const LIM = { nodes: 5000, edges: 50000, list: 100000, name: 80, strs: 8300 };   // strs: a lookup table's cells (500 rows x 16 columns) and labels
const clean = (s) => String(s ?? '').replace(/[\x00-\x1f]/g, '').slice(0, LIM.name);
const count = (n, max) => { if (!Number.isInteger(n) || n < 0 || n > max) throw new Error('count ' + n); return n; };

/** A reader on a raw object's data bits (R2007+ strings from the string stream), as dynblock-read.js. */
function reader(raw) {
  const buf = unb64(raw.data);
  const r = new BitReader(buf, { version: raw.ver, endBit: raw.n });
  if (raw.ver >= 21) {
    const ss = stringStreamStart(buf, raw.n, 0);
    const s = new BitReader(buf, { version: raw.ver, startBit: raw.n, endBit: raw.n });
    if (ss !== -1) { s.pos = ss.start; s.end = ss.end; r.end = ss.start; } else r.end = raw.n - 1;
    r.str = s;
  }
  return { r, buf, ver: raw.ver };
}
/** The element header (BL ×4, then its name) and every string after it: [name, string…]. */
function head(raw) {
  const x = reader(raw), r = x.r;
  r.BL(); r.BL(); r.BL(); r.BL();
  const strs = [];
  try { strs.push(clean(r.TV())); while (r.str && r.str.end - r.str.pos > 16 && strs.length < LIM.strs) strs.push(clean(r.str.TV())); } catch { /* the strings end */ }
  // the data reader starts again after the header (its name is read from the string stream)
  const y = reader(raw);
  y.r.BL(); y.r.BL(); y.r.BL(); y.r.BL(); y.r.TV();
  return { r: y.r, buf: y.buf, ver: y.ver, strs };
}
const pt2 = (p) => ({ x: p.x, y: p.y });

/** The linear parameter's value set: its last fields, BD min · BD max · BD increment · BL n · n BD (found from the end; one parse fits). */
function linearTail(buf, ver, end) {
  for (let s = end - 8; s >= end - 700; s--) {
    const r = new BitReader(buf, { version: ver, startBit: s, endBit: end });
    try {
      const min = r.BD(), max = r.BD(), inc = r.BD(), n = r.BL();
      if (!(n >= 0 && n <= 64)) continue;
      const list = [];
      for (let i = 0; i < n; i++) list.push(r.BD());
      if (r.pos !== end) continue;
      const all = [min, max, inc, ...list];
      if (!all.every((v) => fin(v) && (v === 0 || (Math.abs(v) > 1e-6 && Math.abs(v) < 1e7)))) continue;
      if (max < min || inc < 0) continue;
      return { min, max, inc, list };
    } catch { /* not a tail here */ }
  }
  return null;
}

/** A value set at the end of a parameter (DB.8): BD min, BD max, BD increment, BL n, n BD (the layout the linear parameter ends with). */
function valueSet(r) {
  const min = r.BD(), max = r.BD(), inc = r.BD(), n = count(r.BL(), 64), list = [];
  for (let i = 0; i < n; i++) list.push(r.BD());
  if (![min, max, inc, ...list].every(fin) || inc < 0) throw new Error('value set');   // i18n-ignore: developer assertion in the binary DWG reader (corrupt record), not a person's text
  return { min, max, inc, list };
}
/**
 * Spec gap (DB.8): what every two-point parameter (linear, rotation, XY, polar) holds after its two points: four lists (BL n, n BL: the
 * property connections), four BL (their node ids) and one more BL. Lists are 1 long, or 2 for XY.
 */
function twoPtBlock(r) {
  for (let i = 0; i < 4; i++) { const n = count(r.BL(), 64); for (let j = 0; j < n; j++) r.BL(); }
  for (let i = 0; i < 5; i++) r.BL();
}
const deg360 = (rad) => { const d = rad * 180 / Math.PI; return ((d % 360) + 360) % 360; };

function readParam(o, node) {
  const kinds = { BLOCKLINEARPARAMETER: 'linear', BLOCKPOINTPARAMETER: 'point', BLOCKBASEPOINTPARAMETER: 'basepoint', BLOCKFLIPPARAMETER: 'flip',
    BLOCKROTATIONPARAMETER: 'rotation', BLOCKXYPARAMETER: 'xy', BLOCKPOLARPARAMETER: 'polar', BLOCKLOOKUPPARAMETER: 'lookup' };
  const kind = kinds[o.type];
  if (!kind || !o.raw || o.raw.ver < 21) return null;   // the layouts were found in AutoCAD 2007-format files and later (string stream); older forms are unverified
  const { r, buf, ver, strs } = head(o.raw);
  r.B(); r.B(); r.BS(); r.BS(); r.BS(); r.BS();
  const a = r.BD3();
  if (kind === 'point' || kind === 'basepoint') return fin(a.x) && fin(a.y) ? { node, kind, handle: hexKey(o.handle), name: clean(strs[strs.length - 1]), pos: pt2(a) } : null;
  if (kind === 'lookup') {   // Spec gap (DB.8): BD3 position, BL 0, BS 0, BS the grip's node, BL the action's node. Exact on both lookup parameters of the sample.
    r.BL(); r.BS(); const grip = r.BS(), action = r.BL();
    if (r.end - r.pos !== 0 || !fin(a.x) || !fin(a.y)) return null;
    return { node, kind, handle: hexKey(o.handle), name: clean(strs[1] ?? strs[0]), pos: pt2(a), grip, action };
  }
  const b = r.BD3();
  if (![a.x, a.y, b.x, b.y].every(fin)) return null;
  const base = { node, kind, handle: hexKey(o.handle), p1: pt2(a), p2: pt2(b) };
  if (kind === 'flip') return { ...base, name: clean(strs[0]) };
  const L0 = Math.hypot(b.x - a.x, b.y - a.y);
  if (kind === 'linear') {
    if (!(L0 > 1e-12)) return null;
    const tail = linearTail(buf, ver, o.raw.n >= 21 ? r.end : r.end) || { min: 0, max: 0, inc: 0, list: [] };
    return { ...base, name: clean(strs[strs.length - 1]), L0, u: { x: (b.x - a.x) / L0, y: (b.y - a.y) / L0 }, ...tail };
  }
  twoPtBlock(r);
  if (kind === 'rotation') {   // Spec gap (DB.8): BD3 the angle reference point, BD, BL, then the value set (radians). Exact on the sample.
    const ref = r.BD3(); r.BD(); r.BL();
    const set = valueSet(r);
    if (r.end - r.pos !== 0 || !(L0 > 1e-12) || ![ref.x, ref.y].every(fin)) return null;
    return { ...base, name: clean(strs[3] ?? strs[0]), L0, A0: deg360(Math.atan2(b.y - a.y, b.x - a.x)), ref: pt2(ref), ...set };
  }
  if (kind === 'xy') {   // Spec gap (DB.8): BD, BD, BL, value set, BL, value set (which is X and which Y is not known: both are read, neither is applied). Exact.
    r.BD(); r.BD(); r.BL();
    const setA = valueSet(r); r.BL(); const setB = valueSet(r);
    if (r.end - r.pos !== 0) return null;
    const xl = [strs[10], strs[9]].find((x) => /^\s*x/i.test(x || '')) ?? strs[10], yl = [strs[9], strs[10]].find((x) => /^\s*y/i.test(x || '')) ?? strs[9];
    return { ...base, name: clean(strs[0]), xLabel: clean(xl), yLabel: clean(yl), sx: b.x - a.x < 0 ? -1 : 1, sy: b.y - a.y < 0 ? -1 : 1, setA, setB };
  }
  // polar. Spec gap (DB.8): BD, BL, the distance's value set, BL, the angle's value set. Exact on both polar parameters of the sample.
  r.BD(); r.BL();
  const dset = valueSet(r); r.BL(); const aset = valueSet(r);
  if (r.end - r.pos !== 0 || !(L0 > 1e-12)) return null;
  return { ...base, name: clean(strs[0]), dLabel: clean(strs[5] ?? ''), aLabel: clean(strs[7] ?? ''), D0: L0, A0: deg360(Math.atan2(b.y - a.y, b.x - a.x)), dset, aset };
}

const ACTION_TYPES = { BLOCKSTRETCHACTION: 'stretch', BLOCKMOVEACTION: 'move', BLOCKSCALEACTION: 'scale', BLOCKFLIPACTION: 'flip',
  BLOCKROTATEACTION: 'rotate', BLOCKARRAYACTION: 'array', BLOCKPOLARSTRETCHACTION: 'polarstretch', BLOCKLOOKUPACTION: 'lookup' };   // DB.8: the last four
function readAction(o, node) {
  const kind = ACTION_TYPES[o.type];
  if (!kind || !o.raw || o.raw.ver < 21) return null;
  const { r, strs } = head(o.raw);
  r.B(); r.B(); r.BS(); r.BS(); r.BS();
  const loc = r.BD3();
  const hs = (o.raw.h || []).map(([, x]) => hexKey(x));
  const A = { node, kind, handle: hexKey(o.handle), name: strs[0] || '', props: strs.slice(0), loc: pt2(loc), sel: hs, params: [] };
  if (kind === 'stretch') {
    const nsel = count(r.BL(), LIM.list);
    r.BL(); r.BL(); r.BL();
    const np = count(r.BL(), 16);
    if (np !== 2 || hs.length !== 2 * nsel) throw new Error('stretch layout');   // i18n-ignore (developer error)  cmp-integration
    const f = [r.RD(), r.RD(), r.RD(), r.RD()];
    if (!f.every(fin)) throw new Error('frame');
    const n = count(r.BL(), LIM.list);
    const verts = [];
    for (let i = 0; i < n; i++) { const k = count(r.BL(), 100000); const v = []; for (let j = 0; j < k; j++) v.push(r.BL()); verts.push(v); }
    r.BL();
    const mult = r.BD(), ang = r.BD();
    if (!fin(mult) || !fin(ang)) throw new Error('multiplier');
    A.frame = [Math.min(f[0], f[2]), Math.min(f[1], f[3]), Math.max(f[0], f[2]), Math.max(f[1], f[3])];
    A.sel = hs.slice(nsel);   // the second list lines up with `verts`
    A.verts = verts; A.mult = mult; A.angle = ang;
    A.prop = /^Base/.test(strs[1] || '') ? 'Base' : 'End';
  } else if (kind === 'rotate') {   // Spec gap (DB.8): BL n (the selection). The 38 bits after the base point and its flag (DXF: a second point, a connection id) are not decoded: the base is the parameter's.
    const nsel = count(r.BL(), LIM.list);
    if (hs.length !== nsel) throw new Error('rotate layout');   // i18n-ignore (developer error)
  } else if (kind === 'array') {   // Spec gap (DB.8): BL n, BL 0, BL x4 (connections), BD row spacing (along Y), BD column spacing (along X). Exact on the sample.
    const nsel = count(r.BL(), LIM.list); r.BL(); for (let i = 0; i < 4; i++) r.BL();
    const rowD = r.BD(), colD = r.BD();
    if (hs.length !== nsel || r.end - r.pos !== 0 || !(rowD > 0) || !(colD > 0) || !fin(rowD) || !fin(colD)) throw new Error('array layout');   // i18n-ignore (developer error)
    A.rowD = rowD; A.colD = colD;
  } else if (kind === 'polarstretch') {   // Spec gap (DB.8): BL n, BL 0, BL x6, BL 2, RD x4 (frame), BL x5, BD multiplier, BD angle offset, BD. Exact on both actions of the sample.
    const nsel = count(r.BL(), LIM.list); r.BL();
    for (let i = 0; i < 6; i++) r.BL();
    const np = count(r.BL(), 16);
    if (np !== 2 || hs.length < nsel) throw new Error('polar stretch layout');   // i18n-ignore (developer error)
    const f = [r.RD(), r.RD(), r.RD(), r.RD()];
    for (let i = 0; i < 5; i++) r.BL();
    const mult = r.BD(), ang = r.BD(); r.BD();
    if (!f.every(fin) || !fin(mult) || !fin(ang) || r.end - r.pos !== 0) throw new Error('polar stretch layout');   // i18n-ignore (developer error)
    A.frame = [Math.min(f[0], f[2]), Math.min(f[1], f[3]), Math.max(f[0], f[2]), Math.max(f[1], f[3])];
    A.selAll = hs.slice(0, nsel); A.sel = hs.slice(nsel); A.mult = mult; A.angle = ang;
    A.prop = /^Base/.test(strs[1] || '') ? 'Base' : 'End';
  } else if (kind === 'lookup') {   // Spec gap (DB.8): BL n (0), BL 0, BL rows, BL columns, per column BL node, BL type (40 number, 1 text), BL, B, B; then B. Exact on the sample.
    count(r.BL(), 0); r.BL();
    const rows = count(r.BL(), 500), nc = count(r.BL(), 16), cols = [];
    for (let c = 0; c < nc; c++) { const node = r.BL(), type = r.BL(); r.BL(); r.B(); r.B(); cols.push({ node, text: type === 1 }); }
    r.B();
    // the strings: this action's name, rows x columns cells (row by row), then each column's label and property name
    if (r.end - r.pos !== 0 || strs.length !== 1 + rows * nc + 2 * nc) throw new Error('lookup layout');   // i18n-ignore (developer error)
    const cells = strs.slice(1, 1 + rows * nc);
    cols.forEach((c, i) => { c.label = strs[1 + rows * nc + 2 * i]; c.prop = strs[2 + rows * nc + 2 * i]; });
    A.table = { rows, cols, cells };
  }
  return A;
}

/** A definition's graph, parameters and actions from the file's objects (`objects`: dynSrc.objects) and its extension dictionary. */
export function readDynModel(objects, extDict) {
  try {
    const by = new Map();
    for (const o of objects || []) by.set(hexKey(o.handle), o);
    const dict = (h) => { const o = by.get(hexKey(h)); return o && o.entries && typeof o.entries === 'object' ? o.entries : {}; };
    const g = by.get(hexKey(dict(extDict).ACAD_ENHANCEDBLOCK));
    if (!g || !g.raw) return null;
    const refs = (g.raw.h || []).map(([, x]) => hexKey(x));
    const { r } = reader(g.raw);
    r.BL(); r.BL();
    const n = count(r.BL(), LIM.nodes);
    const nodes = [];
    for (let i = 0; i < n; i++) {
      const idx = r.BL(); r.BL(); const id = r.BL(); r.BL(); r.BL(); r.BL(); r.BL();
      const o = by.get(refs[idx]);
      nodes.push({ i, id, handle: refs[idx], type: o ? o.type : '', obj: o || null });
    }
    const ne = count(r.BL(), LIM.edges), edges = [];
    for (let i = 0; i < ne; i++) { r.BL(); r.BL(); const type = r.BL(), from = r.BL(), to = r.BL(); r.BL(); r.BL(); r.BL(); r.BL(); r.BL(); edges.push({ from, to, type }); }
    const params = new Map(), acts = [];
    for (const nd of nodes) {
      if (!nd.obj) continue;
      try {
        if (/^BLOCK.*PARAMETER$/.test(nd.type)) { const p = readParam(nd.obj, nd.id); if (p) params.set(nd.id, p); }
        else if (/^BLOCK.*ACTION$/.test(nd.type)) { const a = readAction(nd.obj, nd.id); if (a) acts.push(a); else acts.push({ node: nd.id, kind: 'other', handle: hexKey(nd.obj.handle), params: [], sel: [] }); }
      } catch { acts.push({ node: nd.id, kind: 'other', handle: hexKey(nd.obj.handle), params: [], sel: [], undecoded: true }); }
    }
    for (const a of acts) {
      const at = nodes.find((x) => x.id === a.node);
      a.params = edges.filter((e) => nodes[e.to] === at && nodes[e.from] && params.has(nodes[e.from].id)).map((e) => nodes[e.from].id);
    }
    return { nodes, edges, params, acts };
  } catch { return null; }
}

// ------------------------------------------------------------------------------------------------ the engine's terms

const cl = (v) => (Math.abs(v) < 1e-12 ? 0 : v);
const num = (v) => { const t = String(Number(cl(v).toPrecision(15))); return t.startsWith('-') ? '(' + t + ')' : t; };
/** Which action kinds this reads (the rest stay as saved). */
export const READ_KINDS = ['stretch', 'move', 'scale', 'flip', 'rotate', 'array', 'polarstretch'];   // DB.8: the last three

/**
 * The model in the shared engine's terms. `handleIndex`: Map(entity handle → file index of the definition's objects).
 * vars: [{ name, def, param, role, label?, min?, max?, step?, list? }] — role D (a linear distance), S (its base shifted along it),
 * X, Y (a point), F (a flip: 0 or 1). acts: lib/paramblock actions in the order they run (flips last: they turn what the others made).
 * order: the flips in the order applied (selection sets name the parameters and objects they turn).
 */
export function modelSpec(model, handleIndex) {
  const vars = [], acts = [], flips = [];
  const keysOf = (sel) => [...new Set(sel.map((h) => handleIndex.get(h)).filter((i) => Number.isInteger(i)))];
  for (const p of model.params.values()) {
    if (p.kind === 'linear') {
      vars.push({ name: 'D' + p.node, def: p.L0, param: p.node, role: 'D', label: p.name, ...(p.max > p.min ? { min: p.min, max: p.max } : {}), ...(p.inc > 0 ? { step: p.inc } : {}), ...(p.list.length ? { list: p.list } : {}) });
      vars.push({ name: 'S' + p.node, def: 0, param: p.node, role: 'S', label: p.name });
    } else if (p.kind === 'point') {
      vars.push({ name: 'X' + p.node, def: p.pos.x, param: p.node, role: 'X', label: p.name });
      vars.push({ name: 'Y' + p.node, def: p.pos.y, param: p.node, role: 'Y', label: p.name });
    } else if (p.kind === 'flip') vars.push({ name: 'F' + p.node, def: 0, param: p.node, role: 'F', label: p.name });
    else if (p.kind === 'rotation') vars.push({ name: 'A' + p.node, def: p.A0, param: p.node, role: 'A', label: p.name });   // DB.8: the angle, degrees
    else if (p.kind === 'xy') {   // DB.8: the X and Y distance (along the definition's directions) and how far the base moved
      vars.push({ name: 'XD' + p.node, def: Math.abs(p.p2.x - p.p1.x), param: p.node, role: 'XD', label: p.xLabel || p.name });
      vars.push({ name: 'YD' + p.node, def: Math.abs(p.p2.y - p.p1.y), param: p.node, role: 'YD', label: p.yLabel || p.name });
      vars.push({ name: 'XS' + p.node, def: 0, param: p.node, role: 'XS', label: p.name });
      vars.push({ name: 'YS' + p.node, def: 0, param: p.node, role: 'YS', label: p.name });
    } else if (p.kind === 'polar') {   // DB.8: the distance and the angle of the end from the base
      vars.push({ name: 'PD' + p.node, def: p.D0, param: p.node, role: 'PD', label: p.dLabel || p.name, ...(p.dset.max > p.dset.min ? { min: p.dset.min, max: p.dset.max } : {}), ...(p.dset.inc > 0 ? { step: p.dset.inc } : {}), ...(p.dset.list.length ? { list: p.dset.list } : {}) });
      vars.push({ name: 'PA' + p.node, def: p.A0, param: p.node, role: 'PA', label: p.aLabel || p.name });
    }
  }
  const acts0 = model.acts.filter((a) => READ_KINDS.includes(a.kind)).sort((a, b) => a.node - b.node);
  for (const a of acts0) {
    const lin = a.params.map((n) => model.params.get(n)).find((p) => p && p.kind === 'linear');
    const pt = a.params.map((n) => model.params.get(n)).find((p) => p && p.kind === 'point');
    const keys = keysOf(a.sel);
    if (a.kind === 'stretch' && lin) {
      const ex = a.prop === 'Base' ? 'S' + lin.node : '(S' + lin.node + '+D' + lin.node + '-' + num(lin.L0) + ')';
      const [sn, cs] = PB.sinCos(a.angle);
      const cx = a.mult * (lin.u.x * cs - lin.u.y * sn), cy = a.mult * (lin.u.x * sn + lin.u.y * cs);
      acts.push({ t: 'stretch', keys, x0: num(a.frame[0]), y0: num(a.frame[1]), x1: num(a.frame[2]), y1: num(a.frame[3]), dx: ex + '*' + num(cx), dy: ex + '*' + num(cy), node: a.node });
    } else if (a.kind === 'move' && pt) {
      acts.push({ t: 'move', keys, dx: 'X' + pt.node + '-' + num(pt.pos.x), dy: 'Y' + pt.node + '-' + num(pt.pos.y), node: a.node });
    } else if (a.kind === 'scale' && lin) {
      const base = a.params.map((n) => model.params.get(n)).find((p) => p && p.kind === 'basepoint');
      const c = base ? base.pos : { x: 0, y: 0 };
      acts.push({ t: 'scale', keys, s: 'D' + lin.node + '/' + num(lin.L0), cx: num(c.x), cy: num(c.y), node: a.node });
    } else if (a.kind === 'rotate') {   // DB.8: turned by (angle - the definition's angle) about the parameter's base point
      const rp = a.params.map((n) => model.params.get(n)).find((p) => p && p.kind === 'rotation');
      if (rp) acts.push({ t: 'rotate', keys, a: 'A' + rp.node + '-' + num(rp.A0), cx: num(rp.p1.x), cy: num(rp.p1.y), node: a.node });
    } else if (a.kind === 'array') {   // DB.8: the objects go with the base, then n columns (X) by rows (Y) from there towards the end
      const xp = a.params.map((n) => model.params.get(n)).find((p) => p && p.kind === 'xy');
      if (xp) {
        const nm = xp.node, sgn = (v, s) => '(if(' + v + '<0,-1,1)*' + s + ')';
        acts.push({ t: 'move', keys, dx: 'XS' + nm, dy: 'YS' + nm, node: a.node });
        acts.push({ t: 'array', keys, n: 'max(1,floor(abs(XD' + nm + ')/' + num(a.colD) + '))', dx: sgn('XD' + nm, num(xp.sx * a.colD)), dy: '0',
          rows: 'max(1,floor(abs(YD' + nm + ')/' + num(a.rowD) + '))', rdx: '0', rdy: sgn('YD' + nm, num(xp.sy * a.rowD)), node: a.node });
      }
    } else if (a.kind === 'polarstretch') {   // DB.8: only the action that follows the base and has no multiplier or angle offset (the sample's)
      const pp = a.params.map((n) => model.params.get(n)).find((p) => p && p.kind === 'polar');
      if (pp && a.prop === 'Base' && a.mult === 1 && a.angle === 0) {
        const u = { x: (pp.p1.x - pp.p2.x) / pp.D0, y: (pp.p1.y - pp.p2.y) / pp.D0 };   // from the end (the fixed point) towards the base, as defined
        const keysAll = keysOf([...a.selAll, ...a.sel]), keysStretch = keysOf(a.sel);
        if (keysStretch.length) acts.push({ t: 'stretch', keys: keysStretch, x0: num(a.frame[0]), y0: num(a.frame[1]), x1: num(a.frame[2]), y1: num(a.frame[3]), dx: '(PD' + pp.node + '-' + num(pp.D0) + ')*' + num(u.x), dy: '(PD' + pp.node + '-' + num(pp.D0) + ')*' + num(u.y), node: a.node });
        acts.push({ t: 'rotate', keys: keysAll, a: 'PA' + pp.node + '-' + num(pp.A0), cx: num(pp.p2.x), cy: num(pp.p2.y), node: a.node });
      }
    } else if (a.kind === 'flip') {
      const fp = a.params.map((n) => model.params.get(n)).find((p) => p && p.kind === 'flip');
      if (fp) flips.push({ t: 'mirror', keys, x0: num(fp.p1.x), y0: num(fp.p1.y), x1: num(fp.p2.x), y1: num(fp.p2.y), when: 'F' + fp.node, node: a.node, param: fp.node, sel: a.sel });
    }
  }
  return { vars, acts: [...acts, ...flips], flips, order: flips.map((f) => f.param) };
}

const mirrorPt = (p, f) => {
  const dx = f.x1 - f.x0, dy = f.y1 - f.y0, L2 = dx * dx + dy * dy;
  const a = (dx * dx - dy * dy) / L2, b = 2 * dx * dy / L2;
  return { x: f.x0 + a * (p.x - f.x0) + b * (p.y - f.y0), y: f.y0 + b * (p.x - f.x0) - a * (p.y - f.y0) };
};
const flipLine = (f) => ({ x0: Number(f.x0), y0: Number(f.y0), x1: Number(f.x1), y1: Number(f.y1) });

/** The engine's variable values for a reference's values (as insert.dyn.values holds them: ends as saved, after the flips). */
export function valuesOf(model, spec, refValues) {
  const out = new Map(spec.vars.map((v) => [v.name, v.def]));
  const byNode = new Map((refValues || []).map((v) => [v.node, v]));
  for (const v of spec.vars) if (v.role === 'F') { const rv = byNode.get(v.param); if (rv && rv.flipped !== undefined) out.set(v.name, rv.flipped ? 1 : 0); }
  const flipsOn = spec.flips.filter((f) => out.get('F' + f.param) === 1);
  const turned = (node, p) => { let q = p; for (const f of [...flipsOn].reverse()) if (f.sel.includes(model.params.get(node).handle)) q = mirrorPt(q, flipLine(f)); return q; };
  for (const p of model.params.values()) {
    const rv = byNode.get(p.node);
    if (!rv) continue;
    if (p.kind === 'linear' && rv.p1 && rv.p2) {
      const a = turned(p.node, rv.p1), b = turned(p.node, rv.p2);
      out.set('S' + p.node, (a.x - p.p1.x) * p.u.x + (a.y - p.p1.y) * p.u.y);
      out.set('D' + p.node, (b.x - a.x) * p.u.x + (b.y - a.y) * p.u.y);
    } else if (p.kind === 'point' && rv.point) {
      const q = turned(p.node, rv.point);
      out.set('X' + p.node, q.x); out.set('Y' + p.node, q.y);
    } else if (p.kind === 'rotation' && rv.p1 && rv.p2) out.set('A' + p.node, deg360(Math.atan2(rv.p2.y - rv.p1.y, rv.p2.x - rv.p1.x)));   // DB.8
    else if (p.kind === 'xy' && rv.p1 && rv.p2) {   // DB.8: distances along the definition's directions (a negative one: the copy runs the other way), the base's shift
      out.set('XD' + p.node, p.sx * (rv.p2.x - rv.p1.x)); out.set('YD' + p.node, p.sy * (rv.p2.y - rv.p1.y));
      out.set('XS' + p.node, rv.p1.x - p.p1.x); out.set('YS' + p.node, rv.p1.y - p.p1.y);
    } else if (p.kind === 'polar' && rv.p1 && rv.p2) { out.set('PD' + p.node, Math.hypot(rv.p2.x - rv.p1.x, rv.p2.y - rv.p1.y)); out.set('PA' + p.node, deg360(Math.atan2(rv.p2.y - rv.p1.y, rv.p2.x - rv.p1.x))); }
  }
  return out;
}

/** DB.8: how many columns (X) and rows (Y) each array action makes for these values: the distance over the spacing, rounded down, at least 1. */
export function arrayCounts(model, vals) {
  const out = [], cnt = (d, sp) => Math.max(1, Math.floor(Math.abs(d) / sp + 1e-9));
  for (const a of model.acts) {
    const xp = a.kind === 'array' && a.colD ? a.params.map((n) => model.params.get(n)).find((p) => p && p.kind === 'xy') : null;
    if (xp && fin(vals.get('XD' + xp.node)) && fin(vals.get('YD' + xp.node))) out.push({ node: xp.node, cols: cnt(vals.get('XD' + xp.node), a.colD), rows: cnt(vals.get('YD' + xp.node), a.rowD) });
  }
  return out;
}

const same = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

/** The engine variable a table's distance column sets or reads: a linear parameter's distance, or a polar parameter's. */
const distanceVar = (c, p) => (c.prop !== 'UpdatedDistance' ? undefined : p?.kind === 'linear' ? 'D' : p?.kind === 'polar' ? 'PD' : undefined);

/** What each column of a lookup table reads now: a number; undefined for a name column; null for an input that isn't understood. */
const columnValues = (model, cols, vals) => cols.map((c) => {
  const p = model.params.get(c.node);
  if (c.text) return p?.kind === 'lookup' ? undefined : null;   // MW.451: any other text column is an input (a state), which isn't understood
  const axis = p?.kind === 'point' ? { UpdatedX: 'X', UpdatedY: 'Y' }[c.prop] : distanceVar(c, p);
  const v = axis ? vals.get(axis + p.node) : undefined;
  return fin(v) ? v : null;
});

/** Whether everything that is read equals what row `r` holds. */
const rowFits = ({ cols, cells }, cur, r) => cur.every((v, i) => v === undefined || v === null || same(Number(cells[r * cols.length + i]), v));

/** The row of one lookup action's table whose inputs all equal the current values: its index, -1 for none, null when an input isn't understood. */
function lookupHit(model, a, vals) {
  const cur = columnValues(model, a.table.cols, vals);
  if (cur.includes(null)) return null;
  for (let r = 0; r < a.table.rows; r++) if (rowFits(a.table, cur, r)) return r;
  return -1;
}

/**
 * DB.8: the text each lookup parameter shows for these values (Map(parameter node → text)). A column that holds numbers is an input (the linear
 * or polar parameter's distance, the point parameter's X or Y); a text column is an output: the text of the row whose inputs all equal the current values, else the
 * column's own label. Only tables whose inputs are those properties are understood (anything else gives nothing). The no-match answer is proven on
 * the sample (every saved reference shows the label); a row that matches is not (no saved reference sits on one).
 */
export function lookupValues(model, vals) {
  const out = new Map();
  for (const a of model.acts) {
    if (a.kind !== 'lookup' || !a.table) continue;
    const { cols, cells } = a.table, nc = cols.length;
    const hit = lookupHit(model, a, vals);
    if (hit === null) continue;
    cols.forEach((c, i) => { if (c.text && model.params.get(c.node)?.kind === 'lookup') out.set(c.node, hit >= 0 ? cells[hit * nc + i] : c.label); });
  }
  return out;
}

const NUMBER = /^\s*[-+]?(\d+(\.\d*)?|\.\d+)([eE][-+]?\d+)?\s*$/;   // one plain number: not a list, a range or an empty cell
const WHY = ['point', 'unsupported', 'value', 'limits', 'unread'];   // why a row is refused: the first of these that applies

/**
 * What choosing row `r` sets: { why: null, changes } in engine variables, or { why, changes: {} } for a row that can't be chosen.
 * `held`: the parameters the reference has a record of (a polar one can't be changed without: dyn-values.js).
 */
function rowSets(model, a, r, vals, follows, held) {
  const { cols, cells } = a.table, nc = cols.length, changes = {}, bad = new Set();
  cols.forEach((c, i) => {
    const p = model.params.get(c.node), cell = cells[r * nc + i];
    if (c.text) { if (p?.kind !== 'lookup') bad.add('unsupported'); return; }   // a state the row also sets: never half a row
    const axis = p?.kind === 'point' ? { UpdatedX: 'X', UpdatedY: 'Y' }[c.prop] : undefined;
    const dist = distanceVar(c, p);
    if (!axis && !(dist === 'D' || (dist === 'PD' && held.has(p.node)))) { bad.add('unsupported'); return; }
    if (!NUMBER.test(cell)) { bad.add('value'); return; }
    const x = Number(cell);
    if (axis) { if (!same(x, vals.get(axis + p.node))) bad.add('point'); }   // a point the row leaves where it is: nothing to set
    else if (!follows(p.node)) bad.add('unread');
    else if (!(x > 0) || !same(fitDistance(x, dist === 'PD' ? p.dset : p), x)) bad.add('limits');
    else if (!same(x, vals.get(dist + p.node))) changes[dist + p.node] = x;
  });
  const why = WHY.find((w) => bad.has(w)) || null;
  return { why, changes: why ? {} : changes };
}

const doubled = new WeakMap();
/** Whether two rows of a table hold the same numbers, to the closeness rows are matched with. Every pair is compared, so once per table. */
function hasDoubledRows(table) {
  let out = doubled.get(table);
  if (out === undefined) {
    const { rows, cols, cells } = table, nc = cols.length, all = [...Array(rows).keys()];
    const alike = (r, q) => cols.every((c, i) => { const x = cells[r * nc + i], y = cells[q * nc + i]; return c.text || (NUMBER.test(x) && NUMBER.test(y) ? same(Number(x), Number(y)) : x.trim() === y.trim()); });
    doubled.set(table, (out = all.some((r) => all.some((q) => q > r && alike(r, q)))));
  }
  return out;
}

/**
 * MW.451: the lists a file's lookup tables offer → [{ node (the lookup parameter), label, current (row index, -1 = none, null = an input isn't
 * understood, so no telling), rows: [{ name, why, changes, fits (whether what is read fits the row) }] }]. A parameter gets a list when its column
 * names every row and no two the same, and no two rows hold the same numbers (else neither a name nor the numbers would say which row).
 */
export function lookupRows(model, spec, vals, held = new Set()) {
  const out = [], run = new Set(spec.acts.map((a) => a.node));
  const follows = (node) => model.acts.every((a) => a.kind === 'lookup' || !a.params.includes(node) || run.has(a.node));   // every action of that distance is one that runs
  for (const a of model.acts) {
    if (a.kind !== 'lookup' || !a.table) continue;
    const { rows, cols, cells } = a.table, nc = cols.length;
    if (!rows || cols.every((c) => c.text) || hasDoubledRows(a.table)) continue;
    const sets = Array.from({ length: rows }, (_, r) => rowSets(model, a, r, vals, follows, held));
    const hit = lookupHit(model, a, vals), cur = columnValues(model, cols, vals);
    cols.forEach((c, i) => {
      if (!c.text || model.params.get(c.node)?.kind !== 'lookup') return;
      const names = sets.map((_, r) => cells[r * nc + i]);
      if (names.some((n) => !n.trim()) || new Set(names).size !== rows) return;
      out.push({ node: c.node, label: c.label, current: hit, rows: names.map((name, r) => ({ name, ...sets[r], fits: rowFits(a.table, cur, r) })) });
    });
  }
  return out;
}

/** A point of the definition as a reference with these values shows it: turned by the flips that are on and select this parameter. */
export function turnedPoint(model, spec, vals, node, p) {
  const h = model.params.get(node).handle;
  return spec.flips.reduce((q, f) => (vals.get('F' + f.param) === 1 && f.sel.includes(h) ? mirrorPt(q, flipLine(f)) : q), p);
}

/** The reference's values (insert.dyn.values) for engine values: ends and points after the flips, flip lines turned by the others. */
export function refValuesFor(model, spec, vals, old) {
  const flipsOn = spec.flips.filter((f) => vals.get('F' + f.param) === 1);
  const turn = (node, p) => turnedPoint(model, spec, vals, node, p);
  const oldBy = new Map((old || []).map((v) => [v.node, v]));
  const lk = lookupValues(model, vals);   // DB.8
  const out = [];
  const seen = new Set();
  for (const p of model.params.values()) {
    // a reference that never held a record for this parameter (a block placed from the definition) gets one made from the definition's own
    const z = (q) => ({ x: q.x, y: q.y, z: 0 });
    const prev = oldBy.get(p.node) || (p.kind === 'linear' ? { node: p.node, kind: 'linear', p1: z(p.p1), p2: z(p.p2), distance: p.L0 }
      : p.kind === 'point' ? { node: p.node, kind: 'point', point: z(p.pos) } : p.kind === 'flip' ? { node: p.node, kind: 'flip', p1: z(p.p1), p2: z(p.p2), flipped: false }
      : p.kind === 'rotation' ? { node: p.node, kind: 'rotation', p1: z(p.p1), p2: z(p.p2), p3: z({ x: 0, y: 0 }), ref: z(p.ref) }
      : p.kind === 'xy' ? { node: p.node, kind: 'xy', p1: z(p.p1), p2: z(p.p2), p3: z({ x: 0, y: 0 }) }
      : p.kind === 'lookup' && lk.has(p.node) ? { node: p.node, kind: 'lookup', point: z(p.pos) }
      : null);   // a polar parameter's record has a fourth point nothing defines: no record is made for it (dyn-values.js refuses to change one)
    if (!prev) continue;
    seen.add(p.node);
    if (p.kind === 'linear') {
      const S = vals.get('S' + p.node), D = vals.get('D' + p.node);
      const a = turn(p.node, { x: p.p1.x + S * p.u.x, y: p.p1.y + S * p.u.y }), b = turn(p.node, { x: p.p1.x + (S + D) * p.u.x, y: p.p1.y + (S + D) * p.u.y });
      out.push({ ...prev, p1: { ...prev.p1, ...a }, p2: { ...prev.p2, ...b }, distance: Math.hypot(b.x - a.x, b.y - a.y) });
    } else if (p.kind === 'point') {
      out.push({ ...prev, point: { ...prev.point, ...turn(p.node, { x: vals.get('X' + p.node), y: vals.get('Y' + p.node) }) } });
    } else if (p.kind === 'rotation') {   // DB.8: the end turns about the base (its length stays)
      const A = vals.get('A' + p.node) * Math.PI / 180, L = prev.p2 && prev.p1 ? Math.hypot(prev.p2.x - prev.p1.x, prev.p2.y - prev.p1.y) : p.L0;
      out.push({ ...prev, p2: { ...prev.p2, x: prev.p1.x + L * Math.cos(A), y: prev.p1.y + L * Math.sin(A) }, angle: A, distance: L });
    } else if (p.kind === 'xy') {   // DB.8: the base moves by the shift, the end is the distances away along the definition's directions
      const bx = p.p1.x + vals.get('XS' + p.node), by = p.p1.y + vals.get('YS' + p.node);
      const ex = bx + p.sx * vals.get('XD' + p.node), ey = by + p.sy * vals.get('YD' + p.node);
      out.push({ ...prev, p1: { ...prev.p1, x: bx, y: by }, p2: { ...prev.p2, x: ex, y: ey }, distance: Math.hypot(ex - bx, ey - by), angle: Math.atan2(ey - by, ex - bx) });
    } else if (p.kind === 'polar') {   // DB.8: the end stays, the base goes to the distance and angle from it (the angle reference point goes with the base)
      const D = vals.get('PD' + p.node), A = vals.get('PA' + p.node) * Math.PI / 180, e = prev.p2;
      const nb = { x: e.x - D * Math.cos(A), y: e.y - D * Math.sin(A) };
      out.push({ ...prev, p1: { ...prev.p1, ...nb }, ...(prev.ref ? { ref: { ...prev.ref, x: prev.ref.x + (nb.x - prev.p1.x), y: prev.ref.y + (nb.y - prev.p1.y) } } : {}), distance: D, angle: A });
    } else if (p.kind === 'lookup') {   // DB.8. MW.451: its point goes with the flips: those the record was saved under undone, today's applied
      const held = oldBy.has(p.node) ? [...spec.flips].reverse().filter((f) => oldBy.get(f.param)?.flipped && f.sel.includes(p.handle)) : [];
      const point = prev.point && { ...prev.point, ...turn(p.node, held.reduce((q, f) => mirrorPt(q, flipLine(f)), prev.point)) };
      out.push({ ...prev, ...(point ? { point } : {}), ...(lk.has(p.node) ? { string: lk.get(p.node) } : {}) });
    }
    else if (p.kind === 'flip') {
      let a = p.p1, b = p.p2;
      for (const f of flipsOn) if (f.param !== p.node && f.sel.includes(p.handle)) { a = mirrorPt(a, flipLine(f)); b = mirrorPt(b, flipLine(f)); }
      out.push({ ...prev, p1: { ...prev.p1, ...a }, p2: { ...prev.p2, ...b }, flipped: vals.get('F' + p.node) === 1 });
    } else out.push(prev);
  }
  for (const v of old || []) if (!seen.has(v.node)) out.push(v);
  return out;
}

/**
 * The definition's objects with one set of values applied. `ops`: the host's geometry (BP_OPS with key = the file index, `_fk`).
 * `all`: [[objects]…] per file object; `ad`: [file index of each attribute definition] with `defs`: the attribute definitions.
 * → { all, defs, problems }.
 */
export function evalDyn(spec, all, defs, ad, vals, ops, lock = []) {
  const parts = [];
  all.forEach((list, i) => list.forEach((e) => parts.push({ ...e, _fk: i })));
  const attAt = new Map();
  const locked = new Set(lock);   // an attribute definition with its position locked stays where it is (the Door sample's tag)
  (defs || []).forEach((d, j) => { if (locked.has(ad[j])) return; const e = { ...d, type: 'text', _fk: ad[j], _ad: j }; attAt.set(j, e); parts.push(e); });
  const d = { acts: spec.acts.map(({ node, param, sel, ...a }) => a), k: 1 };
  const values = vals instanceof Map ? vals : new Map(Object.entries(vals));
  const r = PB.applyActs(d, parts, values, { ...ops, key: (e) => e._fk });
  const out = all.map(() => []);
  const outDefs = (defs || []).map((x) => x);
  for (const e of r.parts) {
    if (e._ad !== undefined) { const c = { ...defs[e._ad], x: e.x, y: e.y }; if (e.rot !== undefined && defs[e._ad].rot !== undefined) c.rot = e.rot; outDefs[e._ad] = c; continue; }
    const c = { ...e }; delete c._fk;
    out[e._fk].push(c);
  }
  return { all: out, defs: outDefs, problems: r.problems };
}

/** Whether a value fits the parameter's value set: the nearest allowed value (increments count from the minimum, else from 0). */
export function fitDistance(v, p) {
  if (!p) return v;
  if (p.list && p.list.length) return p.list.reduce((b, x) => (Math.abs(x - v) < Math.abs(b - v) ? x : b), p.list[0]);
  let x = v;
  if (p.inc > 0) { const from = p.max > p.min ? p.min : 0; x = from + Math.round((x - from) / p.inc) * p.inc; }
  if (p.max > p.min) x = Math.min(p.max, Math.max(p.min, x));
  return Number(x.toPrecision(12));
}

/**
 * An XRECORD's groups with a reference's values put in (the file's own groups kept: later versions start with 1071, 1071, 70, 70):
 * linear and flip records hold two points (group 10), a point record one; a flip record's first group 70 is the flipped flag.
 * → the new groups, or null when nothing differs (the record then goes back exactly as it was).
 */
export function valueGroups(data, v) {
  if (!Array.isArray(data) || !v) return null;
  const pts = v.kind === 'linear' || v.kind === 'flip' ? [v.p1, v.p2] : v.kind === 'point' || v.kind === 'lookup' ? [v.point]
    : v.kind === 'rotation' || v.kind === 'polar' ? [v.p1, v.p2, v.p3, v.ref] : v.kind === 'xy' ? [v.p1, v.p2, v.p3] : null;   // DB.8: the last three
  if (!pts) return null;
  const head = data.length >= 4 && data[0][0] === 1071 && data[1][0] === 1071 && data[2][0] === 70 && data[3][0] === 70 ? 4 : 0;
  let k = 0, f = false, str = false, changed = false;
  const same = (a, b) => Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(a), Math.abs(b));
  const out = data.map((g, i) => {
    if (i < head) return [...g];
    if (g[0] === 10 && g[1] && typeof g[1] === 'object') {
      const p = pts[k++];
      if (!p || !fin(p.x) || !fin(p.y) || (same(p.x, g[1].x) && same(p.y, g[1].y))) return [...g];
      changed = true;
      return [10, { ...g[1], x: p.x, y: p.y }];
    }
    if (g[0] === 1 && v.kind === 'lookup' && !str && typeof v.string === 'string') { str = true; if (g[1] !== v.string) changed = true; return [1, v.string]; }   // DB.8: the text a lookup parameter shows
    if (g[0] === 70 && v.kind === 'flip' && !f && v.flipped !== undefined) { f = true; const n = v.flipped ? 1 : 0; if (n !== g[1]) changed = true; return [70, n]; }
    return [...g];
  });
  return changed ? out : null;
}

/** The groups of a new record (a reference with none of its own): the plain layout the 2007-format samples use. */
export function newValueGroups(v) {
  const P = (p) => [10, { x: p.x, y: p.y, z: 0 }];
  if (v.kind === 'linear' && v.p1 && v.p2) return [P(v.p1), P(v.p2)];
  if (v.kind === 'point' && v.point) return [P(v.point)];
  if (v.kind === 'flip' && v.p1 && v.p2) return [P(v.p1), P(v.p2), [70, v.flipped ? 1 : 0]];
  if (v.kind === 'rotation' && v.p1 && v.p2 && v.p3 && v.ref) return [P(v.p1), P(v.p2), P(v.p3), P(v.ref)];   // DB.8
  if (v.kind === 'xy' && v.p1 && v.p2 && v.p3) return [P(v.p1), P(v.p2), P(v.p3)];
  if (v.kind === 'lookup' && v.point && typeof v.string === 'string') return [P(v.point), [1, v.string]];   // MW.451
  return null;
}
