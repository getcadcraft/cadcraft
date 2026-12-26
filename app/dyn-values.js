/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dyn-values.js — changing the values of a dynamic block reference from a file (0.12 DB.7, DB.8). DOM-free.
 *
 * The file's parameters and actions (dyn-eval.js) run on the definition's objects through the shared engine (lib/paramblock). A reference
 * keeps its own copy of the block, as AutoCAD saves it (a "*B" block): changing a value makes (or finds) the copy that shows the new
 * values and moves the reference to it, in one undo step, and the reference's saved values (insert.dyn.values) follow so the file keeps
 * them (dyn-blocks.js dynSave writes them back).
 *
 *   dynModelOf(doc, def) → { model, spec } | null           what the file's graph says (null: nothing here this reads)
 *   dynRefParams(doc, ref) → [{ var, node, role, label, value, min?, max?, step?, list? }] | null   what Properties shows and sets
 *   setDynValues(doc, id, changes, map?) → { ok, block } | { error }   changes: { 'D16': 40, 'F23': 1, … } (engine variables)
 *   dynGripList(doc, ref) → [{ key, x, y, shape, … }]       the grips that act (drag: stretch and point; click: flip)
 *   dynGripTo(doc, ref, key, to) → the reference with the grip put at the world point `to`, or null
 *   dynFlip(doc, id, node) → setDynValues for a flip parameter
 *   dynLookups(doc, ref) → [{ node, name, point, text, rows: [{ name, current, why, changes }] }]   the lookup lists (MW.451)
 *   setDynLookup(doc, id, node, rowName, map?) → as setDynValues: the reference takes that row's distances
 */
import { readDynModel, modelSpec, valuesOf, refValuesFor, evalDyn, fitDistance, arrayCounts, lookupValues, lookupRows, turnedPoint } from './dyn-eval.js';
import { dynEntities } from './dyn-blocks.js';
import { BP_OPS } from './blockparams.js';
import { insertMatrix, mApply, mInverse } from './geom.js';

const cache = new WeakMap();   // doc.dynSrc.objects → Map(definition name → { model, spec } | null)

/** The file's model of one definition block (cached while the drawing's file objects stay the same). */
export function dynModelOf(doc, def) {
  const objs = doc?.dynSrc?.objects;
  if (!def?.dyn?.def || !Array.isArray(objs) || !def.dyn.x) return null;
  let m = cache.get(objs);
  if (!m) cache.set(objs, (m = new Map()));
  if (m.has(def.name)) return m.get(def.name);
  const model = readDynModel(objs, def.dyn.x);
  let out = null;
  if (model) {
    const spec = modelSpec(model, new Map((def.dyn.h || []).map((h, i) => [h, i])));
    if (spec.vars.length && spec.acts.length) out = { model, spec };
  }
  m.set(def.name, out);
  return out;
}

const defOf = (doc, ref) => { const B = ref?.type === 'insert' ? doc.blocks.get(ref.block) : null; return B?.dyn ? (B.dyn.def ? B : doc.blocks.get(B.dyn.of)) : null; };

/**
 * What Properties shows and sets for one reference (a flip is 0 or 1; a distance has its value set). DB.8 adds: A (a rotation parameter's angle,
 * degrees), XD / YD (an XY parameter's X and Y distances), PD / PA (a polar parameter's distance and angle, degrees) and read-only RO rows: the
 * array's columns and rows, a lookup parameter's text when it offers no list (MW.451: else role 'LK' with its rows). A polar parameter whose reference holds no record of it is left out (nothing defines the
 * record's fourth point, so it can't be written).
 */
export function dynRefParams(doc, ref) {
  const def = defOf(doc, ref), M = def && dynModelOf(doc, def);
  if (!M) return null;
  const vals = valuesOf(M.model, M.spec, ref.dyn?.values);
  const has = (node) => (ref.dyn?.values || []).some((x) => x.node === node);
  const out = M.spec.vars.filter((v) => !['S', 'XS', 'YS'].includes(v.role) && !((v.role === 'PD' || v.role === 'PA') && !has(v.param))).map((v) => {
    const p = M.model.params.get(v.param);
    return { var: v.name, node: v.param, role: v.role, label: v.label || p.name, value: vals.get(v.name), def: v.def,
      ...(v.min !== undefined ? { min: v.min, max: v.max } : {}), ...(v.step ? { step: v.step } : {}), ...(v.list ? { list: v.list } : {}) };
  });
  for (const c of arrayCounts(M.model, vals)) {
    out.push({ var: 'NC' + c.node, node: c.node, role: 'RO', label: 'cols', text: String(c.cols), rowKey: 'props.dyn.array.cols' });
    out.push({ var: 'NR' + c.node, node: c.node, role: 'RO', label: 'rows', text: String(c.rows), rowKey: 'props.dyn.array.rows' });
  }
  const lists = dynLookups(doc, ref), listed = new Set(lists.map((l) => l.node));   // MW.451
  for (const l of lists) out.push({ var: 'L' + l.node, node: l.node, role: 'LK', label: l.name, text: l.text, rows: l.rows });
  const lk = lookupValues(M.model, vals);
  for (const v of ref.dyn?.values || []) if (v.kind === 'lookup' && !listed.has(v.node) && typeof v.string === 'string') {
    const p = M.model.params.get(v.node);
    out.push({ var: 'L' + v.node, node: v.node, role: 'RO', label: p?.name || '', text: lk.get(v.node) ?? v.string });
  }
  return out;
}

const plain = (x) => JSON.stringify(x, (k, v) => (k === 'id' || k === 'key' ? undefined : v));
const sameGeometry = (a, b) => a.length === b.length && a.every((parts, i) => plain(parts) === plain(b[i]));
const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const sameDefs = (a, b) => (a || []).length === (b || []).length && (a || []).every((d, i) => near(d.x, b[i].x) && near(d.y, b[i].y) && near(d.rot || 0, b[i].rot || 0));

/** Every reference's block name, to find previews nobody uses. */
function usedBlocks(doc) {
  const used = new Set();
  for (const e of doc.everyEntity()) if (e.type === 'insert') used.add(e.block);
  for (const b of doc.blocks.values()) for (const e of b.entities) if (e.type === 'insert') used.add(e.block);
  return used;
}
/** Blocks made while a grip was dragged (never in a file) and no reference uses any more are dropped. */
export function purgeDynPreviews(doc) {
  const dead = [...doc.blocks.values()].filter((b) => b.dyn?.preview);
  if (!dead.length) return;
  const used = usedBlocks(doc);
  for (const b of dead) if (!used.has(b.name)) doc.blocks.delete(b.name);
}

/**
 * The block that shows `all` / `defs` for a reference whose block is `B` (an existing copy of the definition that matches object for object,
 * else a new "*B…" block). Inside a change the new block is undoable; outside (a grip being dragged) it is a preview block.
 */
function copyFor(doc, B, def, all, defs, preview) {
  // DB.8: a copy an array or a polar stretch made holds more (or fewer) objects than the definition: the flags then come from the definition
  const shown = B.dyn.shown.length === def.dyn.shown.length ? B.dyn.shown : def.dyn.shown;
  for (const X of doc.blocks.values()) {
    if (!X.dyn || X.dyn.preview || !(X === def || X.dyn.of === def.name)) continue;
    const GX = dynEntities(X);
    if (!GX) continue;
    if (X.dyn.shown.length === shown.length && X.dyn.shown.every((v, i) => v === shown[i]) && sameGeometry(GX, all) && sameDefs(X.attdefs, defs)) return X;
    // DB.8: AutoCAD's own copy of an array lists its objects one by one (as many entries as it has objects): the same objects, in the same order, all shown
    if (X.dyn.shown.length !== shown.length && X.dyn.shown.every(Boolean) && shown.every(Boolean) && plain(GX.flat()) === plain(all.flat()) && sameDefs(X.attdefs, defs)) return X;
  }
  if (!preview) purgeDynPreviews(doc);
  let n = 1;
  const used = new Set([...doc.blocks.keys()].map((k) => k.toUpperCase()));
  while (used.has('*B' + n)) n++;
  const strip = all.map((parts) => parts.map((e) => { const c = { ...e }; delete c.id; return c; }));
  const made = {
    name: '*B' + n, base: { ...(B.base || { x: 0, y: 0 }) }, entities: strip.filter((_, i) => shown[i]).flat(),
    ...(defs?.length ? { attdefs: defs.map((d) => ({ ...d })) } : {}),
    dyn: { of: def.name, made: true, h: [], shown: [...shown], all: strip, ad: [...(B.dyn.ad || [])], ...(preview ? { preview: true } : {}) },
  };
  if (doc.pending && !preview) return doc.defineBlock(made);
  // outside a change: the block is only registered (a preview); a later commit asks again inside its change and gets a real one
  doc.blocks.set(made.name, { ...made, attdefs: made.attdefs });
  return doc.blocks.get(made.name);
}

/** The reference's values after `changes` (value sets applied), the geometry they give and the new reference; nothing is changed. */
function plan(doc, ref, changes) {
  const def = defOf(doc, ref), M = def && dynModelOf(doc, def);
  if (!M) return { error: 'not-dynamic' };
  const B = doc.blocks.get(ref.block);
  if (!dynEntities(B)) return { error: 'changed' };
  const vals = valuesOf(M.model, M.spec, ref.dyn?.values);
  let moved = false;
  for (const [name, raw] of Object.entries(changes || {})) {
    const v = M.spec.vars.find((x) => x.name === name);
    if (!v || !Number.isFinite(raw)) return { error: 'no-value' };
    let x = raw;
    if (v.role === 'D') x = fitDistance(x, M.model.params.get(v.param));
    else if (v.role === 'F') x = raw ? 1 : 0;
    else if ((v.role === 'PD' || v.role === 'PA') && !(ref.dyn?.values || []).some((q) => q.node === v.param)) return { error: 'no-value' };   // DB.8: no record to change
    else if (v.role === 'PD') x = Math.max(1e-6, fitDistance(x, { ...M.model.params.get(v.param).dset }));   // the end can't sit on the base
    else if (v.role === 'XD' || v.role === 'YD') x = Math.max(0, x);   // DB.8: the copies run towards the end, which is never taken behind the base here
    else if (v.role === 'A' || v.role === 'PA') x = ((x % 360) + 360) % 360;
    if (!near(vals.get(name), x)) moved = true;
    vals.set(name, x);
  }
  const out = evalDyn(M.spec, def.dyn.all, def.attdefs, def.dyn.ad, vals, BP_OPS, def.dyn.lock);
  return { def, M, B, vals, out, moved };
}

/** Change values: the reference moves to the copy that shows them, one undo step. */
export function setDynValues(doc, id, changes, map = doc.entities) {
  const ref = map.get(id);
  if (!ref || ref.type !== 'insert') return { error: 'not-dynamic' };
  const p = plan(doc, ref, changes);
  if (p.error) return { error: p.error };
  if (!p.moved) return { ok: true, block: ref.block, same: true };
  let target = null;
  doc.change('DYNAMIC VALUES', () => {
    target = copyFor(doc, p.B, p.def, p.out.all, p.out.defs, false);
    const values = refValuesFor(p.M.model, p.M.spec, p.vals, ref.dyn?.values);
    doc.update(id, { ...ref, block: target.name, dyn: { ...(ref.dyn || {}), values } }, map);
  });
  return { ok: true, block: target.name };
}

/** MW.451: the lists the lookup tables of a reference's block offer, at its current values. */
export function dynLookups(doc, ref) {
  const def = defOf(doc, ref), M = def && dynModelOf(doc, def);
  if (!M) return [];
  const vals = valuesOf(M.model, M.spec, ref.dyn?.values);
  return lookupRows(M.model, M.spec, vals, new Set((ref.dyn?.values || []).map((v) => v.node))).map((l) => {
    const p = M.model.params.get(l.node), v = (ref.dyn?.values || []).find((x) => x.node === l.node);
    // an input CadCraft does not read: the name the file holds is shown while what is read still fits that row, and no row is ticked (it can't tell)
    const saved = l.current === null && l.rows.find((r) => r.name === v?.string)?.fits ? v.string : null;
    return { node: l.node, name: p.name, point: v?.point || turnedPoint(M.model, M.spec, vals, l.node, p.pos), text: saved ?? l.rows[l.current]?.name ?? l.label,
      rows: l.rows.map((r, i) => ({ ...r, current: i === l.current })) };
  });
}

/** MW.451: choose a row by its name. A row that can't be applied whole changes nothing → { error: 'lookup-…' }. */
export function setDynLookup(doc, id, node, rowName, map = doc.entities) {
  const ref = map.get(id), row = ref && dynLookups(doc, ref).find((l) => l.node === node)?.rows.find((r) => r.name === rowName);
  if (!row) return { error: 'no-value' };
  if (row.current) return { ok: true, block: ref.block, same: true };
  return row.why ? { error: 'lookup-' + row.why } : setDynValues(doc, id, row.changes, map);
}

export const dynFlip = (doc, id, node) => {
  const ref = doc.get(id), r = ref && dynRefParams(doc, ref)?.find((x) => x.role === 'F' && x.node === node);
  return r ? setDynValues(doc, id, { [r.var]: r.value ? 0 : 1 }) : { error: 'no-value' };
};

// ------------------------------------------------------------------------------------------------ grips

const m4 = (doc, ref) => insertMatrix(ref, doc.blocks.get(ref.block));
/** A point of the saved (turned) frame back into the definition's: the flips that turn this parameter, undone. */
function unturn(M, vals, node, p) {
  const h = M.model.params.get(node).handle;
  let q = p;
  for (const f of [...M.spec.flips].reverse()) if (vals.get('F' + f.param) === 1 && f.sel.includes(h)) {
    const x0 = Number(f.x0), y0 = Number(f.y0), dx = Number(f.x1) - x0, dy = Number(f.y1) - y0, L2 = dx * dx + dy * dy, a = (dx * dx - dy * dy) / L2, b = 2 * dx * dy / L2;
    q = { x: x0 + a * (q.x - x0) + b * (q.y - y0), y: y0 + b * (q.x - x0) - a * (q.y - y0) };
  }
  return q;
}

/** The grips of a reference that act: linear ends (drag), points (drag), flips (click). Keys 'dyn:<node>:<part>' as dyngrips.js. */
export function dynGripActions(doc, ref) {
  const def = defOf(doc, ref), M = def && dynModelOf(doc, def);
  if (!M) return new Set();
  const out = new Set();
  for (const p of M.model.params.values()) {
    if (p.kind === 'linear' && M.spec.vars.some((v) => v.param === p.node)) { out.add('dyn:' + p.node + ':p1'); out.add('dyn:' + p.node + ':p2'); }
    else if (p.kind === 'point' && M.spec.vars.some((v) => v.param === p.node)) out.add('dyn:' + p.node + ':pt');
    else if (p.kind === 'flip' && M.spec.vars.some((v) => v.param === p.node)) out.add('dyn:' + p.node + ':flip');
    else if (p.kind === 'rotation' && M.spec.vars.some((v) => v.param === p.node)) out.add('dyn:' + p.node + ':p2');   // DB.8: the end turns about the base
    else if (p.kind === 'xy' && M.spec.vars.some((v) => v.param === p.node)) { out.add('dyn:' + p.node + ':p1'); out.add('dyn:' + p.node + ':p2'); }
    else if (p.kind === 'polar' && M.spec.vars.some((v) => v.param === p.node) && (ref.dyn?.values || []).some((x) => x.node === p.node)) out.add('dyn:' + p.node + ':p1');   // the action follows the base
  }
  return out;
}

/** The reference with the grip `key` put at the world point `to` (a preview block while dragging, a real one inside a change). */
export function dynGripTo(doc, ref, key, to) {
  const m = /^dyn:(\d+):(p1|p2|pt)$/.exec(String(key));
  if (!m) return null;
  const node = +m[1], def = defOf(doc, ref), M = def && dynModelOf(doc, def), p = M?.model.params.get(node);
  if (!p) return null;
  const inv = mInverse(m4(doc, ref));
  if (!inv) return null;
  const vals = valuesOf(M.model, M.spec, ref.dyn?.values);
  const T = unturn(M, vals, node, mApply(inv, to));
  const changes = {};
  if (m[2] === 'pt' && p.kind === 'point') { changes['X' + node] = T.x; changes['Y' + node] = T.y; }
  else if (p.kind === 'linear') {
    const S = vals.get('S' + node), D = vals.get('D' + node), base = { x: p.p1.x + S * p.u.x, y: p.p1.y + S * p.u.y };
    if (m[2] === 'p2') changes['D' + node] = (T.x - base.x) * p.u.x + (T.y - base.y) * p.u.y;
    else {   // the base end moves, the far end stays: the distance takes up what the base gave
      const S2 = (T.x - p.p1.x) * p.u.x + (T.y - p.p1.y) * p.u.y, D2 = fitDistance(D - (S2 - S), p);
      changes['S' + node] = S + D - D2; changes['D' + node] = D2;
    }
  } else if (p.kind === 'rotation' && m[2] === 'p2') {   // DB.8: the end follows the cursor round the base
    changes['A' + node] = (Math.atan2(T.y - p.p1.y, T.x - p.p1.x) * 180 / Math.PI + 360) % 360;
  } else if (p.kind === 'xy') {
    const sx = vals.get('XS' + node), sy = vals.get('YS' + node), b = { x: p.p1.x + sx, y: p.p1.y + sy };
    const e = { x: b.x + p.sx * vals.get('XD' + node), y: b.y + p.sy * vals.get('YD' + node) };
    if (m[2] === 'p2') { changes['XD' + node] = p.sx * (T.x - b.x); changes['YD' + node] = p.sy * (T.y - b.y); }
    else if (m[2] === 'p1') {   // the base moves (the objects with it), the end stays
      changes['XS' + node] = T.x - p.p1.x; changes['YS' + node] = T.y - p.p1.y;
      changes['XD' + node] = p.sx * (e.x - T.x); changes['YD' + node] = p.sy * (e.y - T.y);
    } else return null;
  } else if (p.kind === 'polar' && m[2] === 'p1') {   // the base follows the cursor, the end stays
    const e = M.model.params.get(node) && (ref.dyn?.values || []).find((x) => x.node === node)?.p2;
    if (!e) return null;
    changes['PD' + node] = Math.hypot(e.x - T.x, e.y - T.y); changes['PA' + node] = (Math.atan2(e.y - T.y, e.x - T.x) * 180 / Math.PI + 360) % 360;
  } else return null;
  const pl = plan(doc, ref, changes);
  if (pl.error || !pl.moved) return null;
  const B = copyFor(doc, pl.B, pl.def, pl.out.all, pl.out.defs, !doc.pending);
  const values = refValuesFor(pl.M.model, pl.M.spec, pl.vals, ref.dyn?.values);
  return { ...ref, block: B.name, dyn: { ...(ref.dyn || {}), values } };
}

/** The geometry hook (geom.js gripHooks): dragging a dynamic block's linear or point grip. */
export function dynGripHook(doc) {
  return {
    grips: () => null,
    gripMove: (e, key, to) => (e?.type === 'insert' && String(key).startsWith('dyn:') ? dynGripTo(doc, e, key, to) : null),
  };
}
