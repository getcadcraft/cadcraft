/* SPDX-License-Identifier: Apache-2.0 */
/**
 * proposal-apply.js — a proposal for a drawing someone else has checked out (MW.1186): the list of changes it holds, and applying one
 * change at a time to the open drawing. DOM-free (Node tests run it on Docs).
 *
 *   proposalItems(base, proposal, open, { compare }) → { items, totals }
 *       base = the revision the proposal was made from, proposal = the drawing as sent, open = the drawing the holder has open (all Docs).
 *       item = { id, kind: 'added'|'removed'|'changed', space, words ('line, layer A-WALL'), what: ['moved', …], entity (the proposal's
 *                object, or the base's for a removed one), was (the base's object, removed/changed), target (the open drawing's object
 *                it replaces or deletes), at: {x, y}, conflict: null | 'missing' | 'edited' | 'space' | 'there' }
 *       The proposal is read the way Compare reads two files (drawing-compare.js compareDrawings). Each object of the base is looked for
 *       in the open drawing the way Compare pairs objects: the same object (every number) first; else an object of the same type on
 *       the same layer close to it is found, but it is no longer what the base had: conflict 'edited'; else 'missing'. `space` = the sheet
 *       is not in the open drawing; `there` = an object just like the added one is already there. A conflict starts as declined.
 *   applyItem(doc, item, proposal, { label }) → { ok: true, notes: [{ kind: 'layer'|'linetype'|'textstyle'|'block', name, brought, kept }] }
 *       | { ok: false, code: 'space' | 'missing' | 'gone' }.  One undo step. Needed layers, line types, text styles and block definitions the
 *       open drawing does not have are brought along; one it has is never overwritten (`kept: true`, said on the line).
 */
import { compareDrawings, describe, entitySigner } from './drawing-compare.js';

const spacesOf = (d) => [{ name: '', map: d.model }, ...(d.layouts || []).map((l) => ({ name: l.name, map: l.entities }))];
const listOf = (m) => [...(m?.values?.() || m || [])];
const mapOf = (doc, name) => (name ? (doc.layouts || []).find((l) => l.name === name)?.entities : doc.model) || null;
const spot = (e) => (e.x !== undefined && e.y !== undefined ? { x: e.x, y: e.y } : e.cx !== undefined ? { x: e.cx, y: e.cy } : e.x1 !== undefined ? { x: (e.x1 + e.x2) / 2, y: (e.y1 + e.y2) / 2 } : Array.isArray(e.pts) && e.pts[0] ? { x: e.pts[0].x, y: e.pts[0].y } : null);
const blockOf = (e) => (e.type === 'insert' ? e.block ?? e.name : null);

export function proposalItems(base, proposal, open, { compare = compareDrawings } = {}) {
  const result = compare(base, proposal);
  const sigBase = entitySigner(base.blocks || new Map()), sigProp = entitySigner(proposal.blocks || new Map()), sigOpen = entitySigner(open.blocks || new Map());
  const items = [];
  const totals = { added: 0, removed: 0, changed: 0, conflicts: 0 };
  let n = 0;
  for (const s of result.spaces) {
    const om = mapOf(open, s.name);
    const pool = om ? listOf(om).map((e) => ({ e, ...sigOpen(e), used: false })) : null;
    // find the object `a` (from the base) in the open drawing
    const find = (a) => {
      if (!pool) return { conflict: 'space', target: null };
      const sa = sigBase(a);
      const exact = pool.find((p) => !p.used && p.full === sa.full);
      if (exact) { exact.used = true; return { conflict: null, target: exact.e }; }
      let best = null, bd = Infinity;
      const c = spot(a);
      for (const p of pool) {
        if (p.used || p.e.type !== a.type || p.e.layer !== a.layer) continue;
        const q = spot(p.e);
        const d = c && q ? Math.hypot(c.x - q.x, c.y - q.y) : 0;
        if (d < bd) { bd = d; best = p; }
      }
      if (best) { best.used = true; return { conflict: 'edited', target: best.e }; }
      return { conflict: 'missing', target: null };
    };
    const push = (kind, entity, was, what, found) => {
      items.push({ id: 'i' + (++n), kind, space: s.name, words: describe(entity), what, entity, ...(was ? { was } : {}), target: found?.target || null,
        at: spot(entity) || (was ? spot(was) : null), conflict: found?.conflict || null });
      totals[kind]++;
      if (found?.conflict) totals.conflicts++;
    };
    for (const c of s.changed) push('changed', c.b, c.a, c.what, find(c.a));
    for (const a of s.removed) push('removed', a, a, [], find(a));
    for (const b of s.added) {
      let found = { conflict: null, target: null };
      if (!pool) found = { conflict: 'space', target: null };
      else { const sp = sigProp(b), twin = pool.find((p) => !p.used && p.full === sp.full); if (twin) { twin.used = true; found = { conflict: 'there', target: twin.e }; } }
      push('added', b, null, [], found);
    }
  }
  return { items, totals, result };
}

const clean = (e) => { const c = { ...e }; delete c.id; delete c.handle; delete c.key; return c; };
const sameBlock = (a, b) => JSON.stringify((a.entities || []).map(clean)) === JSON.stringify((b.entities || []).map(clean)) && JSON.stringify(a.base || null) === JSON.stringify(b.base || null);

/** What one object of the proposal needs besides itself: the layer, the line type, the text style, the block definitions (nested ones too). */
function needs(e, proposal, seenBlocks = new Set()) {
  const out = { layers: new Set(), linetypes: new Set(), styles: new Set(), blocks: new Set() };
  const one = (x) => {
    if (x.layer) out.layers.add(x.layer);
    if (x.lt && x.lt !== 'ByLayer' && x.lt !== 'Continuous') out.linetypes.add(x.lt);
    if (x.type === 'text' && x.style) out.styles.add(x.style);
    const b = blockOf(x);
    if (b && !seenBlocks.has(b)) {
      seenBlocks.add(b); out.blocks.add(b);
      for (const y of proposal.blocks?.get(b)?.entities || []) one(y);
    }
  };
  one(e);
  return out;
}

export function applyItem(doc, item, proposal, { label = 'Accept change' } = {}) {
  if (item.conflict === 'space') return { ok: false, code: 'space' };
  const map = mapOf(doc, item.space);
  if (!map) return { ok: false, code: 'space' };
  if ((item.kind === 'removed' || item.kind === 'changed') && (!item.target || !map.get(item.target.id))) return { ok: false, code: item.target ? 'gone' : 'missing' };
  const notes = [];
  doc.change(label, () => {
    if (item.kind !== 'removed') {
      const nd = needs(item.entity, proposal);
      // layers (undoable through the layer table)
      const add = [];
      for (const name of nd.layers) {
        const mine = doc.layers.get(name), theirs = proposal.layers?.get(name);
        if (mine) { if (theirs && (theirs.color !== mine.color || theirs.linetype !== mine.linetype)) notes.push({ kind: 'layer', name, kept: true }); continue; }
        add.push({ ...(theirs || { name }), name });
        notes.push({ kind: 'layer', name, brought: true });
      }
      if (add.length) { const st = doc.layerState(); doc.setLayerState({ list: [...st.list, ...add], current: st.current }); }
      for (const [names, table, kind] of [[nd.linetypes, 'linetypes', 'linetype'], [nd.styles, 'textStyles', 'textstyle']]) {
        for (const name of names) {
          const theirs = proposal[table]?.get?.(name);
          if (doc[table]?.has?.(name)) { if (theirs && JSON.stringify(theirs) !== JSON.stringify(doc[table].get(name))) notes.push({ kind, name, kept: true }); continue; }
          if (theirs) { doc.setStyle(table, name, theirs); notes.push({ kind, name, brought: true }); }
        }
      }
      for (const name of nd.blocks) {
        const theirs = proposal.blocks?.get(name), mine = doc.blocks.get(name);
        if (!theirs) continue;
        if (mine) { if (!sameBlock(mine, theirs)) notes.push({ kind: 'block', name, kept: true }); continue; }
        doc.defineBlock(theirs); notes.push({ kind: 'block', name, brought: true });
      }
    }
    if (item.kind === 'added') doc.add(clean(item.entity), map);
    else if (item.kind === 'removed') doc.remove(item.target.id, map);
    else { const after = clean(item.entity); if (item.target.key) after.key = item.target.key; doc.update(item.target.id, after, map); }
  });
  return { ok: true, notes };
}
