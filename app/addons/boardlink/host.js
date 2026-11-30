/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Board to enclosure add-on's adapter for CadCraft (copied from tools/boards/src/boardlink/hosts/cadcraft.js by tools/boards/sync.mjs). 0.12 EC.4.
 *
 * CadCraft is the electrical side. When the Board design add-on is on (it puts `window.ccBoards` on the page: boardJson() and setBoard(json, label)),
 * "Take the board from Board design" starts a session on that board and "Give the agreed board back" hands the agreed state to it. Without it the
 * panel works from files. "Draw the board" puts the outline, cut-outs, holes, keep-outs and component boxes into the drawing as plain entities on
 * BOARDLINK- layers (one undo step; they do not follow later changes: draw again). Millimetres are converted to the drawing's own units.
 */
import { boardLoops } from './lib/enclosure.js';
import { boardFromJson, boardToJson } from './lib/collab.js';

const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String(doc && doc.meta && doc.meta.units || '').toLowerCase()] || 1;
export const LAYERS = { 'BOARDLINK-OUTLINE': { color: 3 }, 'BOARDLINK-HOLES': { color: 2 }, 'BOARDLINK-KEEPOUT': { color: 1 }, 'BOARDLINK-PARTS': { color: 8 }, 'BOARDLINK-TEXT': { color: 7 } };
const isMine = (e) => typeof e.layer === 'string' && e.layer.startsWith('BOARDLINK-');

/** The board as CadCraft entities, scaled by k. */
export function boardEnts(board, k = 1) {
  const P = (p) => ({ x: p[0] * k, y: p[1] * k }), out = [], L = boardLoops(board);
  out.push({ type: 'poly', layer: 'BOARDLINK-OUTLINE', pts: L.outer.map(P), closed: true });
  for (const c of L.cutouts) out.push({ type: 'poly', layer: 'BOARDLINK-OUTLINE', pts: c.map(P), closed: true });
  for (const h of L.rounds) out.push({ type: 'circle', layer: 'BOARDLINK-HOLES', cx: h.x * k, cy: h.y * k, r: h.r * k });
  for (const q of board.keepouts || []) out.push({ type: 'poly', layer: 'BOARDLINK-KEEPOUT', pts: q.poly.map(P), closed: true });
  for (const p of board.parts) { out.push({ type: 'poly', layer: 'BOARDLINK-PARTS', pts: board.courtyardWorld(p).map(P), closed: true }); out.push({ type: 'text', layer: 'BOARDLINK-TEXT', x: p.x * k, y: p.y * k, h: 1 * k, rot: 0, s: p.ref, ha: 'center', va: 'middle' }); }
  return out;
}

export function makeHost(api) {
  const t = api.t, doc = () => api.doc, boards = () => (typeof window !== 'undefined' && window.ccBoards && typeof window.ccBoards.boardJson === 'function' ? window.ccBoards : null);
  return {
    id: 'cadcraft', side: 'electrical',
    notes: [t('boardlink.cad.note')],
    actions: [
      { id: 'take', icon: 'box-arrow-in-right', noBoard: true, label: t('boardlink.cad.take'), async run(ctx) {
        const B = boards(); if (!B) return t('boardlink.cad.noboards');
        const j = B.boardJson(); if (!j) return t('boardlink.cad.noboard');
        const r = boardFromJson(JSON.parse(JSON.stringify(j))); if (!r.board) throw new Error(r.problems.map((p) => p.message).join(' '));
        ctx.setBoard(r.board, t('boardlink.cad.taken.text')); return t('boardlink.cad.taken', { name: r.board.name, parts: r.board.parts.length });
      } },
      { id: 'give', icon: 'box-arrow-right', label: t('boardlink.cad.give'), async run(ctx) {
        const B = boards(); if (!B || typeof B.setBoard !== 'function') return t('boardlink.cad.noboards');
        await B.setBoard(boardToJson(ctx.board), t('boardlink.cad.give.label')); return t('boardlink.cad.given', { rev: ctx.session.revision });
      } },
      { id: 'draw', icon: 'pencil', label: t('boardlink.cad.draw'), async run(ctx) {
        const d = doc(); if (!d) throw new Error(t('boardlink.cad.nodoc'));
        const ents = boardEnts(ctx.board, 1 / mmPerUnit(d)), old = d.all().filter(isMine).map((e) => e.id);
        d.change(t('boardlink.cad.draw.label'), () => { for (const id of old) d.remove(id); for (const [name, l] of Object.entries(LAYERS)) if (!d.layers.has(name)) d.addLayer({ name, ...l }); for (const e of ents) d.add(e); });
        if (typeof api.redraw === 'function') api.redraw();
        return t('boardlink.cad.drawn', { n: ents.length });
      } },
      { id: 'undraw', icon: 'trash', label: t('boardlink.cad.remove'), async run() {
        const d = doc(); if (!d) throw new Error(t('boardlink.cad.nodoc'));
        const old = d.all().filter(isMine).map((e) => e.id); if (!old.length) return t('boardlink.cad.none');
        d.change(t('boardlink.cad.remove.label'), () => { for (const id of old) d.remove(id); });
        if (typeof api.redraw === 'function') api.redraw();
        return t('boardlink.cad.removed', { n: old.length });
      } },
    ],
  };
}
