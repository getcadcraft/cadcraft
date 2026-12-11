/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — results are read by the assistant program, not shown to the person. */
/**
 * agent-pictures.js — what an assistant sees and keeps (MW.423), DOM-free except where a canvas context is handed in:
 *   sha256Hex(bytes) · bytesOf(data) · verifySaved(bytes, name, doc, readBytes) → {verified, bytes, sha256, counts, differences, notes}
 *   markPoint(e, blocks) · planMarks(entities, {blocks, project, w, h, only, doc}) → {tags, unmarked}
 *   snapshotSpace(entities, elementState) · diffSince(snap, entities, elementState) → {added, changed, removed}
 *   boxFromRegion(region, maxSize) → {box, width, height, k} · drawTags(ctx, tags, k)
 *   renderBox(ctx, doc, entities, {box, k, tint}) — a window of a space drawn with plot.js's own display list, never the live view.
 */
import { prims, entityBounds } from './geom.js';
import { displayList, drawPreview } from './plot.js';

const TOL = 1e-6;
const nice = (v) => Math.round(v * 1e6) / 1e6;

export const bytesOf = async (data) => (typeof data === 'string' ? new TextEncoder().encode(data) : data instanceof Uint8Array ? data : data instanceof ArrayBuffer ? new Uint8Array(data) : data && typeof data.arrayBuffer === 'function' ? new Uint8Array(await data.arrayBuffer()) : new Uint8Array(0));

export async function sha256Hex(bytes) {
  const d = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const countsOf = (doc) => { const c = {}; for (const e of doc.model.values()) c[e.type] = (c[e.type] || 0) + 1; return c; };

/**
 * The bytes that were written, read back with our own reader into a scratch document (never the open one) and compared with it:
 * objects by kind in the model, layer names, extents. `readBytes(bytes, name)` → {drawing}; `makeDoc()` → an empty Doc; `extents(doc)`.
 * A failed check is an answer: {verified: false, differences: [{code, …}]}. What may differ harmlessly (a format's extra objects,
 * layers a writer adds) comes back in `notes`, not as a difference.
 */
export async function verifySaved(bytes, name, doc, { readBytes, makeDoc, extents }) {
  const out = { verified: false, bytes: bytes.length, sha256: await sha256Hex(bytes), counts: null, differences: [], notes: [] };
  let scratch;
  try {
    const { drawing } = await readBytes(bytes, name);
    scratch = makeDoc(); scratch.load(drawing);
  } catch (err) {
    out.differences.push({ code: 'unreadable', detail: String(err?.message || err).slice(0, 200) });
    return out;
  }
  const want = countsOf(doc), got = countsOf(scratch);
  out.counts = { expected: want, found: got, objectsExpected: doc.model.size, objectsFound: scratch.model.size };
  for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) {
    const a = want[k] || 0, b = got[k] || 0;
    if (a === b) continue;
    if (b > a && !(k in want)) out.notes.push({ code: 'extra_kind', kind: k, found: b });   // an object kind the writer adds (proxies, helper objects)
    else out.differences.push({ code: 'count', kind: k, expected: a, found: b });
  }
  const have = new Set([...scratch.layers.values()].map((l) => l.name.toLowerCase()));
  const missing = [...doc.layers.values()].map((l) => l.name).filter((n) => !have.has(n.toLowerCase()));
  for (const n of missing.slice(0, 10)) out.differences.push({ code: 'layer_missing', layer: n });
  if (missing.length > 10) out.differences.push({ code: 'layer_missing_more', count: missing.length - 10 });
  const wl = new Set([...doc.layers.values()].map((l) => l.name.toLowerCase()));
  const extra = [...scratch.layers.values()].map((l) => l.name).filter((n) => !wl.has(n.toLowerCase()));
  if (extra.length) out.notes.push({ code: 'extra_layers', layers: extra.slice(0, 10) });
  let a = null, b = null;
  try { a = extents(doc); b = extents(scratch); } catch { /* an empty drawing has none */ }
  if (a && b) {
    const tol = Math.max(1e-4, Math.hypot(a.maxX - a.minX, a.maxY - a.minY) * TOL * 10);   // float text in DXF, 32/64-bit in DWG: a ten-millionth of the diagonal
    for (const k of ['minX', 'minY', 'maxX', 'maxY']) if (!(Math.abs(a[k] - b[k]) <= tol)) { out.differences.push({ code: 'extents', expected: { minX: nice(a.minX), minY: nice(a.minY), maxX: nice(a.maxX), maxY: nice(a.maxY) }, found: { minX: nice(b.minX), minY: nice(b.minY), maxX: nice(b.maxX), maxY: nice(b.maxY) } }); break; }
  } else if (!!a !== !!b) out.differences.push({ code: 'extents', expected: a, found: b });
  out.differences = out.differences.slice(0, 20);
  out.verified = out.differences.length === 0;
  return out;
}

/** A point ON the object to put its tag at: the middle of its first stroke; else the middle of its box. */
export function markPoint(e, blocks) {
  try {
    const ps = e.type === 'insert' || e.type === 'text' || e.type === 'point' ? [] : prims(e, blocks);
    const q = ps && ps[0];
    if (q) {
      if (q.k === 'L') return { x: (q.x1 + q.x2) / 2, y: (q.y1 + q.y2) / 2 };
      if (q.k === 'A') { const m = (q.a0 + (q.a1 > q.a0 ? q.a1 : q.a1 + 2 * Math.PI)) / 2; return { x: q.cx + q.r * Math.cos(m), y: q.cy + q.r * Math.sin(m) }; }
    }
  } catch { /* fall through */ }
  try {
    const b = entityBounds(e, blocks);
    if (Number.isFinite(b.minX) && Number.isFinite(b.maxX)) return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
  } catch { /* none */ }
  return Number.isFinite(e.x) && Number.isFinite(e.y) ? { x: e.x, y: e.y } : null;
}

/**
 * Number the objects in view: `project(x, y)` → picture pixels. Objects whose point lies outside 0..w × 0..h are not in view. Numbers run
 * 1.. in id order; a tag that would overlap an earlier one (closer than `gap` px) is left out and counted. `only` = handles to tag.
 */
export function planMarks(entities, { blocks, project, w, h, only = null, gap = 14, limit = 500 }) {
  const want = Array.isArray(only) ? new Set(only) : null;
  const list = [...entities].filter((e) => !want || want.has(e.id)).sort((p, q) => p.id - q.id);
  const tags = [], placed = [];
  let unmarked = 0, n = 0;
  for (const e of list) {
    const p = markPoint(e, blocks);
    if (!p) continue;
    const s = project(p.x, p.y);
    if (!(s.x >= 0 && s.y >= 0 && s.x <= w && s.y <= h)) continue;
    if (n >= limit || placed.some((q) => Math.abs(q.x - s.x) < gap * 1.6 && Math.abs(q.y - s.y) < gap)) { unmarked++; continue; }
    placed.push(s);
    tags.push({ n: ++n, id: e.id, type: e.type, layer: e.layer, x: s.x, y: s.y });
  }
  return { tags, unmarked };
}

export function drawTags(ctx, tags, k = 1) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const fs = Math.max(10, Math.round(12 * k));
  ctx.font = 'bold ' + fs + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const t of tags) {
    const label = String(t.n), tw = ctx.measureText(label).width + 6, th = fs + 4;
    ctx.fillStyle = '#d6246e'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.rect(t.x - tw / 2, t.y - th / 2, tw, th); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillText(label, t.x, t.y + 0.5);
  }
  ctx.restore();
}

/** The state of every object of a space, for view_mark: id → a fingerprint of its fields. */
export function snapshotSpace(entities, elementState) {
  const m = new Map();
  for (const e of entities) m.set(e.id, JSON.stringify(elementState(e)));
  return m;
}
export function diffSince(snap, entities, elementState) {
  const added = [], changed = [], seen = new Set();
  for (const e of entities) {
    seen.add(e.id);
    const was = snap.get(e.id);
    if (was === undefined) added.push(e.id);
    else if (was !== JSON.stringify(elementState(e))) changed.push(e.id);
  }
  const removed = [...snap.keys()].filter((id) => !seen.has(id));
  return { added, changed, removed };
}

/** region [x1, y1, x2, y2] in drawing units → the box, and the picture size at `maxSize` px on its long side (k = pixels per unit). */
export function boxFromRegion(region, maxSize) {
  const [a, b, c, d] = region.map(Number);
  if (![a, b, c, d].every(Number.isFinite)) throw new Error('region_not_numbers');
  const box = { minX: Math.min(a, c), minY: Math.min(b, d), maxX: Math.max(a, c), maxY: Math.max(b, d) };
  const bw = box.maxX - box.minX, bh = box.maxY - box.minY;
  if (!(bw > 0 && bh > 0)) throw new Error('region_empty');
  const k = maxSize / Math.max(bw, bh);
  return { box, k, width: Math.max(1, Math.round(bw * k)), height: Math.max(1, Math.round(bh * k)) };
}

/**
 * Draw the window `box` of `entities` into `ctx` (a canvas of box size × k): the objects with plot.js's display list, in colour. `tint`
 * = a function (entity) → 'gray' to draw it pale gray, else in its colour. Does not touch the live view, selection or undo.
 */
export function renderBox(ctx, doc, entities, { box, k, tint = null, background = '#ffffff' }) {
  const w = box.maxX - box.minX, h = box.maxY - box.minY;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = background; ctx.fillRect(0, 0, Math.ceil(w * k), Math.ceil(h * k)); ctx.restore();
  const pass = (list, gray) => {
    if (!list.length) return;
    const sheet = { w, h, views: [{ clip: null, m: null, entities: list }] };
    const dl = displayList(doc, sheet, { mono: false });
    if (gray) for (const v of dl.views) { for (const s of v.strokes) { s.color = '#b8b8b8'; } for (const f of v.fills) f.color = '#d4d4d4'; for (const t of v.texts || []) t.color = '#b8b8b8'; for (const p of v.points || []) p.color = '#b8b8b8'; }
    let first = true;
    const g = new Proxy(ctx, {   // drawPreview paints its own white sheet first, at an offset that is not ours: skip that one call
      get: (t, p) => { if (p === 'fillRect') return (...a) => { if (first) { first = false; return; } return t.fillRect(...a); }; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; },
      set: (t, p, v) => { t[p] = v; return true; },
    });
    drawPreview(g, dl, { pxPerMm: k, ox: -box.minX * k, oy: box.minY * k, pen: 1.4 / Math.max(k, 1e-9) });
  };
  if (tint) { const all = [...entities]; pass(all.filter((e) => tint(e) === 'gray'), true); pass(all.filter((e) => tint(e) !== 'gray'), false); }
  else pass([...entities], false);
}
