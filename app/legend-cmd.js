/* SPDX-License-Identifier: Apache-2.0 */
/**
 * legend-cmd.js — the LEGEND command (legend.js does the work).
 *   LEGEND (LEG)   click a place: a table titled "Legend", one row per block in use (picture, description or name, count) and,
 *                  with Layers on, one per layer in use (a sample line, the layer's name). Options before the click:
 *                  Blocks, Layers, Count (column), Window / Objects / All (the whole drawing), Update (pick a legend: it is
 *                  counted again; descriptions typed into it are kept, new blocks and layers get rows).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { textWidth, entityBounds, validBounds } from './geom.js';
import { layout } from './tables.js';
import { addTable, setTable, tableOf, findTable } from './tables-cad.js';
import { currentTableStyle } from './tables-cmd.js';
import { makeGroup, unnamedName, groupsOf } from './groups.js';
import { legendRows, legendTable, legendPictures, isLegendMark } from './legend.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const measure = (s, h) => textWidth(s, { h });
const kept = { blocks: true, layers: false, count: true };   // the choices last used

const corners = (rec, at) => {
  const g = layout(rec, { measure });
  return [{ type: 'poly', closed: true, pts: [[0, 0], [g.w, 0], [g.w, -g.h], [0, -g.h]].map(([x, y]) => ({ x: at.x + x, y: at.y + y, b: 0 })) }];
};
const spaceName = (doc) => doc.layouts.find((l) => l.entities === doc.space && l.entities !== doc.model)?.name || '';

/** The table with its pictures, placed as one group. */
function drawPictures(doc, ent, rec, map, group) {
  const ids = legendPictures(doc, ent, rec).map((e) => doc.add(e, map).id);
  const name = group || unnamedName(doc, '*A', map);
  if (ids.length) makeGroup(doc, name, group ? ids : [ent.id, ...ids], {}, map);
  return ids.length;
}
/** The pictures and sample lines that belong to a placed legend: in its group, or lying on the table. */
export function legendMembers(doc, ent, map) {
  const groups = new Set(groupsOf(ent).map((g) => g.name)), box = entityBounds(ent, doc.blocks);
  return [...map.values()].filter((e) => {
    if (!isLegendMark(e)) return false;
    if (groupsOf(e).some((g) => groups.has(g.name))) return true;
    const b = entityBounds(e, doc.blocks);
    if (!validBounds(b) || !validBounds(box)) return false;
    const x = (b.minX + b.maxX) / 2, y = (b.minY + b.maxY) / 2;
    return x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY;
  });
}
/** Place a legend at `at` (one undo step). → the table's reference | null */
export function makeLegend(doc, at, { opts, ids = null, style = currentTableStyle(doc) }) {
  const rows = legendRows(doc, { ...opts, ids, window: opts.scope === 'window' ? opts.window : null, space: opts.space });
  if (!rows.length) return null;
  const rec = legendTable(rows, { style, opts, measure, title: t('legend.title') });
  if (!rec) return null;
  return doc.change('LEGEND', () => {
    const ent = addTable(doc, rec, at, { label: 'LEGEND' });
    if (!ent) return null;
    drawPictures(doc, ent, rec, doc.space);
    return doc.space.get(ent.id);
  });
}
/** Count a placed legend again (one undo step). → { added, rows } | null */
export function updateLegend(doc, id, { ids = null } = {}) {
  const tb = findTable(doc, id);
  if (!tb?.rec.legend) return null;
  const opts = tb.rec.legend;
  const rows = legendRows(doc, { ...opts, ids, window: opts.scope === 'window' ? opts.window : null, space: opts.space });
  const next = legendTable(rows, { style: tb.rec.style, opts, prev: tb.rec, measure, title: t('legend.title') });
  if (!next) return null;
  const keys = (rec) => new Set(rec.cells.flatMap((r) => r.map((x) => (typeof x === 'object' && x.lk) || '')).filter(Boolean));
  const was = keys(tb.rec), added = [...keys(next)].filter((k) => !was.has(k)).length;
  return doc.change('LEGEND', () => {
    const { map } = tb;
    const old = legendMembers(doc, tb.ent, map), group = groupsOf(tb.ent)[0]?.name || null;
    for (const e of old) doc.remove(e.id, map);
    const ent = setTable(doc, id, next, 'LEGEND');
    if (!ent) return null;
    drawPictures(doc, ent, next, map, group);
    return { added, rows: rows.length };
  });
}

/** The legend an object is, or whose picture it is. */
function legendAt(doc, id) {
  const e = doc.get(id);
  if (!e) return null;
  if (tableOf(e, doc)?.legend) return id;
  const groups = new Set(groupsOf(e).map((g) => g.name));
  for (const x of doc.entities.values()) if (tableOf(x, doc)?.legend && groupsOf(x).some((g) => groups.has(g.name))) return x.id;
  return null;
}

def('LEGEND', ['LEG'], async (c) => {
  const doc = c.doc;
  let ids = null, scope = 'all', win = null;
  const yn = (v) => t(v ? 'legend.on' : 'legend.off');
  for (;;) {
    const opts = () => ({ ...kept, scope, ...(scope === 'window' ? { window: win, space: spaceName(doc) } : {}) });
    const rows = legendRows(doc, { ...kept, ids, window: win, space: spaceName(doc) });
    const rec = rows.length ? legendTable(rows, { style: currentTableStyle(doc), opts: opts(), measure, title: t('legend.title') }) : null;
    c.preview(rec ? (cur) => corners(rec, cur) : null);
    const at = await c.point(t('legend.point', { blocks: yn(kept.blocks), layers: yn(kept.layers), count: yn(kept.count), scope: t('legend.scope.' + scope) }),
      { options: [opt('B', 'Blocks'), opt('L', 'Layers'), opt('C', 'Count'), opt('W', 'Window'), opt('O', 'Objects'), opt('A', 'All'), opt('U', 'Update')] });
    c.preview(null);
    if (!at) return;
    if (at.option === 'B') kept.blocks = !kept.blocks;
    else if (at.option === 'L') kept.layers = !kept.layers;
    else if (at.option === 'C') kept.count = !kept.count;
    else if (at.option === 'A') { scope = 'all'; ids = null; win = null; }
    else if (at.option === 'W') {
      const a = await c.point(t('legend.window.first'));
      if (!a || a.option) continue;
      c.preview((cur) => [{ type: 'poly', closed: true, pts: [a, { x: cur.x, y: a.y }, cur, { x: a.x, y: cur.y }].map((p) => ({ x: p.x, y: p.y, b: 0 })) }]);
      const b = await c.point(t('legend.window.second'), { base: a });
      c.preview(null);
      if (!b || b.option) continue;
      scope = 'window'; ids = null; win = [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y)];
    } else if (at.option === 'O') {
      const set = await c.select(t('legend.objects'), { fresh: true });
      if (set?.size) { scope = 'objects'; ids = new Set(set); win = null; }
    } else if (at.option === 'U') {
      let id = [...(c.host.selection || [])].map((x) => legendAt(doc, x)).find((x) => x !== null) ?? null;
      while (id === null) {
        const r = await c.entity(t('legend.update.pick'), { none: true });
        if (!r) return;
        id = legendAt(doc, r.id);
        if (id === null) c.print(t('legend.update.not'));
      }
      if (!doc.editable(doc.get(id))) { c.print(t('tables.edit.locked')); return; }
      let again = null;
      if (tableOf(doc.get(id), doc).legend.scope === 'objects') {
        again = await c.select(t('legend.objects'), { fresh: true });
        if (!again?.size) return;
      }
      const res = updateLegend(doc, id, { ids: again });
      c.print(res ? t('legend.updated', res) : t('tables.toobig'));
      return;
    } else if (!rec) { c.print(t('legend.none')); }
    else {
      const ent = makeLegend(doc, at, { opts: opts(), ids });
      c.print(ent ? t('legend.made', { rows: rows.length }) : t('tables.toobig'));
      return;
    }
  }
}, { noRepeat: true, keepSelection: true, help: () => t('legend.help') });
