/* SPDX-License-Identifier: Apache-2.0 */
/**
 * todrawing.js — put a circuit sheet (core/sheet.js) on the main drawing (0.12 CL.8). DOM-free.
 *
 *   sheetToContent(sheet, { x, y }) → { blocks, entities, warnings, info }   plain data: block definitions and drawing entities
 *   contentSource(content)          → { map, blocks }                        the same as a source fromdrawing.js can read (tests, previews)
 *   placeContent(doc, content, opts)→ { added }                              the content into a CadCraft Doc, one undo step
 *
 * (x, y) is where the sheet's own origin lands; the sheet runs y down, the drawing y up (see drawblocks.js). A sheet wire is drawn as a
 * line or a polyline with one corner, horizontal first; when that route would touch a pin or a wire of another net the other corner is
 * tried, and when neither is clean the first is used and a warning says so (the drawing would then join two nets: check it).
 */
import * as S from './sheet.js';
import { PARTS, prefixOf } from './parts.js';
import { partBlock, partAttrs, netNameBlock, blockName, uprightAttloc, LAYER_PART, LAYER_WIRE, LAYER_NET, LAYER_COLORS, PICK_TAGS } from './drawblocks.js';
import { segDist2, TOL } from './fromdrawing.js';

const HALF_PI = Math.PI / 2;
const TURN = (k) => (k === 0 ? 0 : (4 - k) * HALF_PI);   // k quarter turns clockwise on the sheet = counter-clockwise by 4-k quarter turns in the drawing

export function sheetToContent(sheet, { x = 0, y = 0 } = {}) {
  const blocks = new Map(), entities = [], warnings = [];
  const at = (p) => ({ x: x + p.x, y: y - p.y });
  const useBlock = (b) => { if (!blocks.has(b.name)) blocks.set(b.name, b); return b; };
  let parts = 0;
  for (const sym of sheet.symbols) {
    if (!PARTS[sym.type]) { warnings.push({ key: 'circuit.draw.unknownpart', vars: { part: String(sym.type).slice(0, 20) } }); continue; }
    const a = sym.attrs, values = {}, pick = {};
    for (const p of PARTS[sym.type].params) values[p.key] = a[p.key];
    for (const k of PICK_TAGS) pick[k.toLowerCase()] = a[k.toLowerCase()];
    const blk = useBlock(partBlock(sym.type, values));
    const rot = TURN(((a.rot % 4) + 4) % 4), up = uprightAttloc(blk, rot), p = at({ x: a.x, y: a.y });
    entities.push({ type: 'insert', block: blk.name, x: p.x, y: p.y, sx: 1, sy: 1, rot, layer: LAYER_PART, color: null, attrs: partAttrs(sym.type, { tag: sym.tag || '', values, pick }), ...(up ? { attloc: up } : {}) });
    parts++;
  }
  // ---- wires
  const pos = new Map();   // pin ref → drawing point
  for (const sym of sheet.symbols) for (const pin of sym.pins) { const q = S.pinPos(sheet, sym.id + '.' + pin.id); if (q) pos.set(sym.id + '.' + pin.id, at(q)); }
  const net = netIndex(sheet);
  const placed = [];
  let wires = 0;
  for (const w of sheet.wires) {
    const a = pos.get(w.from), b = pos.get(w.to);
    if (!a || !b) continue;
    const n = net.get(w.from);
    if (a.x === b.x && a.y === b.y) { if (!touching(pos, net, w.from, w.to)) warnings.push({ key: 'circuit.draw.coincident', vars: { a: w.from, b: w.to } }); continue; }
    const cands = a.x === b.x || a.y === b.y ? [[a, b]] : [[a, { x: b.x, y: a.y }, b], [a, { x: a.x, y: b.y }, b]];
    let pts = cands.find((c) => !conflict(c, n, placed, pos, net));
    if (!pts) { pts = cands[0]; warnings.push({ key: 'circuit.draw.wirecontact', vars: { a: w.from, b: w.to } }); }
    placed.push({ pts, net: n });
    entities.push(pts.length === 2 ? { type: 'line', layer: LAYER_WIRE, color: null, x1: pts[0].x, y1: pts[0].y, x2: pts[1].x, y2: pts[1].y }
      : { type: 'poly', layer: LAYER_WIRE, color: null, closed: false, pts: pts.map((q) => ({ x: q.x, y: q.y, b: 0 })) });
    wires++;
  }
  // ---- net names
  let names = 0;
  for (const l of sheet.labels) {
    const p = pos.get(l.at);
    if (!p) continue;
    const blk = useBlock(netNameBlock());
    entities.push({ type: 'insert', block: blk.name, x: p.x, y: p.y, sx: 1, sy: 1, rot: 0, layer: LAYER_NET, color: null, attrs: { NET: l.name } });
    names++;
  }
  return { blocks: [...blocks.values()], entities, warnings, info: { parts, wires, names } };
}

/** pin ref → net id by the sheet's wires (wires only; labels do not matter for routing). */
function netIndex(sheet) {
  const p = new Map();
  const find = (a) => { if (!p.has(a)) p.set(a, a); let r = a; while (p.get(r) !== r) r = p.get(r); return r; };
  for (const sym of sheet.symbols) for (const pin of sym.pins) find(sym.id + '.' + pin.id);
  for (const w of sheet.wires) { const ra = find(w.from), rb = find(w.to); if (ra !== rb) p.set(ra, rb); }
  const out = new Map();
  for (const k of [...p.keys()]) out.set(k, find(k));
  return out;
}
const touching = (pos, net, a, b) => net.get(a) === net.get(b) && pos.get(a).x === pos.get(b).x && pos.get(a).y === pos.get(b).y;

/** Would this route touch a pin or a wire of another net? */
function conflict(pts, n, placed, pos, net) {
  const segs = (l) => { const o = []; for (let i = 0; i + 1 < l.length; i++) o.push([l[i], l[i + 1]]); return o; };
  const t2 = TOL * TOL, mine = segs(pts), ends = [pts[0], pts[pts.length - 1]];
  for (const [ref, q] of pos) {
    if (net.get(ref) === n) continue;
    for (const [a, b] of mine) if (segDist2(q, a, b).d2 <= t2) return true;
  }
  for (const o of placed) {
    if (o.net === n) continue;
    const theirs = segs(o.pts), oends = [o.pts[0], o.pts[o.pts.length - 1]];
    for (const e of ends) for (const [a, b] of theirs) if (segDist2(e, a, b).d2 <= t2) return true;
    for (const e of oends) for (const [a, b] of mine) if (segDist2(e, a, b).d2 <= t2) return true;
  }
  return false;
}

/** The content as a source fromdrawing.js reads: entities get ids 1, 2, 3 … (a Doc gives its own). */
export function contentSource(content) {
  const map = new Map(), blocks = new Map();
  for (const b of content.blocks) blocks.set(b.name, { name: b.name, base: { ...b.base }, entities: b.entities.map((e) => ({ ...e })), attdefs: b.attdefs.map((d) => ({ ...d })) });
  let id = 1;
  for (const e of content.entities) { const c = { ...e, id: id++, attrs: e.attrs ? { ...e.attrs } : undefined }; map.set(c.id, c); }
  return { map, blocks };
}

/** Put the content into a CadCraft Doc (its current space, or opts.map): layers, blocks it lacks, then the entities, in ONE undo step. */
export function placeContent(doc, content, { map = doc.space, label = 'CRTODRAWING' } = {}) {
  let added = 0;
  doc.change(label, () => {
    for (const [name, color] of Object.entries(LAYER_COLORS)) if (!doc.layers.has(name)) doc.addLayer({ name, color });
    for (const b of content.blocks) if (!doc.blocks.has(b.name)) doc.defineBlock(b);
    for (const e of content.entities) { doc.add({ ...e, ...(e.attrs ? { attrs: { ...e.attrs } } : {}) }, map); added++; }
  });
  return { added };
}

export { blockName };

/** The tag a new part of `type` takes on a drawing: the next free R1, R2 … among the tags already on it (parts without a prefix have none). */
export function nextTagOn(sc, type) {
  const pre = prefixOf(type);
  if (!pre) return '';
  const used = new Set(sc.parts.map((p) => String(p.attrs.TAG ?? '').replace(/\s+/g, '')));
  for (let n = 1; ; n++) if (!used.has(pre + n)) return pre + n;
}

/** One part as an insert: { block (definition), entity } at drawing point (x, y), `turns` quarter turns clockwise. The caller adds both inside a change. */
export function partInsert(type, { x, y, turns = 0, tag = '', values = {}, pick = {} } = {}) {
  const blk = partBlock(type, values), rot = TURN(((turns % 4) + 4) % 4), up = uprightAttloc(blk, rot);
  return { block: blk, entity: { type: 'insert', block: blk.name, x, y, sx: 1, sy: 1, rot, layer: LAYER_PART, color: null, attrs: partAttrs(type, { tag, values, pick }), ...(up ? { attloc: up } : {}) } };
}
