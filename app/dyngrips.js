/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dyngrips.js — the grips of a dynamic block reference (0.5 DB.5), where AutoCAD draws them. DOM-free.
 *
 *   dynGrips(doc, insert) → [{ x, y, key, shape, node, kind, name, ux?, uy? }] in world coordinates
 *     key    'dyn:vis' (the visibility grip: a click opens the list of states) | 'dyn:<node>:<part>' (the others; part 'lookup':
 *            a click opens the rows of the lookup table, MW.451)
 *     shape  'vis' (a small down triangle) | 'arrow' (linear: a triangle pointing along ux, uy) | 'flip' | 'point'
 *   dynGripActs(key) → true for the grips that do something today (the visibility one; DB.7 adds the rest)
 *
 * Positions come from the values the file holds (dyn-blocks.js, docs/DWG-DYNAMIC-BLOCKS.md), in the definition's own
 * coordinates, placed through the reference's insert matrix: visibility at its parameter's point (else the block's base),
 * a linear parameter at its two ends, a flip parameter halfway along its line, a point or base point at the point.
 */
import { insertMatrix, mApply } from './geom.js';
import { visibilityOf } from './dyn-blocks.js';
import { dynGripActions, dynGripHook, dynLookups } from './dyn-values.js';   // 0.12 DB.7: the grips of a file's dynamic block act (stretch, move, flip)
import { refGrips, refGripMove } from './blockparams.js';   // 0.12 PB.1: a parametric block's grips (key 'bp:<i>'; `drag` true = dragged, false = clicked)

const fin = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

export function dynGrips(doc, e) {
  if (!e || e.type !== 'insert') return [];
  const B = doc.blocks.get(e.block);
  if (B?.bp?.grips?.length) return refGrips(B, e);   // 0.12 PB.1 (a block has either its own parameters or a file's dynamic data, never both)
  const def = B?.dyn ? (B.dyn.def ? B : doc.blocks.get(B.dyn.of)) : null;
  if (!def) return [];
  const m = insertMatrix(e, B), P = (p) => mApply(m, p), out = [], acts = dynGripActions(doc, e);   // DB.7
  const names = new Map((def.dyn.params || []).map((p) => [p.node, p.name]));
  const vis = visibilityOf(doc, e);
  if (vis) {
    const v = (e.dyn?.values || []).find((x) => x.kind === 'visibility');
    const at = fin(v?.point) ? v.point : fin(def.dyn.vis?.point) ? def.dyn.vis.point : (B.base || { x: 0, y: 0 });
    out.push({ ...P(at), key: 'dyn:vis', shape: 'vis', kind: 'visibility', name: vis.label });
  }
  // MW.451: a lookup parameter whose table offers a list (from the model: a reference placed from the definition has no record of it)
  for (const l of dynLookups(doc, e)) out.push({ ...P(l.point), key: 'dyn:' + l.node + ':lookup', shape: 'vis', node: l.node, kind: 'lookup', name: l.name });
  for (const v of e.dyn?.values || []) {
    const name = names.get(v.node) || v.kind;
    if (v.kind === 'linear' && fin(v.p1) && fin(v.p2)) {
      const a = P(v.p1), b = P(v.p2), L = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
      out.push({ ...b, key: 'dyn:' + v.node + ':p2', shape: 'arrow', ux, uy, node: v.node, kind: 'linear', name, ...(acts.has('dyn:' + v.node + ':p2') ? { drag: true } : {}) });
      out.push({ ...a, key: 'dyn:' + v.node + ':p1', shape: 'arrow', ux: -ux, uy: -uy, node: v.node, kind: 'linear', name, ...(acts.has('dyn:' + v.node + ':p1') ? { drag: true } : {}) });
    } else if (v.kind === 'flip' && fin(v.p1) && fin(v.p2)) {
      const a = P(v.p1), b = P(v.p2);
      out.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, key: 'dyn:' + v.node + ':flip', shape: 'flip', ux: b.x - a.x, uy: b.y - a.y, node: v.node, kind: 'flip', name });
    } else if (v.kind === 'rotation' && fin(v.p2)) {   // DB.8: the end of the rotation parameter's radius, turned about its base
      const k = 'dyn:' + v.node + ':p2';
      out.push({ ...P(v.p2), key: k, shape: 'point', node: v.node, kind: 'rotation', name, ...(acts.has(k) ? { drag: true } : {}) });
    } else if (v.kind === 'xy' && fin(v.p1) && fin(v.p2)) {   // DB.8: the end (the X and Y distances) and the base (the copies and the base move)
      for (const part of ['p2', 'p1']) { const k = 'dyn:' + v.node + ':' + part; out.push({ ...P(v[part]), key: k, shape: 'point', node: v.node, kind: 'xy', name, ...(acts.has(k) ? { drag: true } : {}) }); }
    } else if (v.kind === 'polar' && fin(v.p1)) {   // DB.8: the base, which the polar stretch follows (the end is shown by the drawing, not a grip)
      const k = 'dyn:' + v.node + ':p1';
      out.push({ ...P(v.p1), key: k, shape: 'point', node: v.node, kind: 'polar', name, ...(acts.has(k) ? { drag: true } : {}) });
    } else if ((v.kind === 'point' || v.kind === 'basepoint') && fin(v.point)) {
      out.push({ ...P(v.point), key: 'dyn:' + v.node + ':pt', shape: 'point', node: v.node, kind: v.kind, name, ...(acts.has('dyn:' + v.node + ':pt') ? { drag: true } : {}) });
    }
  }
  return out;
}

export const dynGripActs = (key) => key === 'dyn:vis' || String(key).startsWith('bp:') || /^dyn:\d+:(p1|p2|pt|flip|lookup)$/.test(String(key));   // DB.7: a grip that acts for a block this reads (dynGripActions); the status line says so for the rest
export { dynGripHook };

/**
 * 0.12 PB.1: dragging a parametric grip goes through the ordinary grip move (geom.js gripHooks), so the preview, the commit and the undo step
 * are the ones every grip has. `doc` finds the block of the reference being dragged.
 */
export function paramGripHook(doc) {
  return {
    grips: () => null,
    gripMove: (e, key, to) => (e?.type === 'insert' && String(key).startsWith('bp:') ? (refGripMove(doc.blocks.get(e.block), e, key, to) || { ...e }) : null),
  };
}
