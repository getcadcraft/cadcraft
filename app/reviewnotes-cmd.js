/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reviewnotes-cmd.js — REVNOTE (RN) and REVNOTES (MW.1338): review notes pinned to a point or an object, the edit hook that makes a
 * note follow its object, and the marks a plot draws when "Review notes" is ticked. No DOM: the marks, the card and the panel are
 * reviewnotes-ui.js (host.reviewNotes); the model and the file form are reviewnotes.js.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { Doc } from './doc.js';
import { entityBounds } from './geom.js';
import { notesOf, addNote, numberOf, tokenOf, withToken, withoutToken, followChange, newId, MAX_TEXT } from './reviewnotes.js';

export const spaceName = (doc, map = doc.space) => (map === doc.model ? 'model' : doc.layouts.find((l) => l.entities === map)?.name ?? null);

/** Doc.editHooks: inside every change, notes pinned to objects follow them, and a copied object does not take the note. */
export function reviewNoteHook(doc, ops) {
  if (!notesOf(doc).some((n) => n.on)) return;
  const byMap = new Map();   // map → Map(id → the object before this change)
  for (const op of ops) {
    if (!op.map || op.id === undefined || doc.pending?.restored?.has(op.id)) continue;
    let m = byMap.get(op.map);
    if (!m) byMap.set(op.map, m = new Map());
    if (!m.has(op.id)) m.set(op.id, op.before);
  }
  const bounds = (e) => { try { return entityBounds(e, doc.blocks); } catch { return null; } };
  for (const [map, recs] of byMap) {
    const space = spaceName(doc, map);
    if (space === null) continue;   // a block's own objects
    const all = notesOf(doc), mine = all.filter((n) => n.space === space && n.on);
    if (!mine.length) continue;
    const { list, strip } = followChange(mine, [...map.values()], recs, bounds);
    for (const id of strip) { const e = map.get(id); if (e) doc.update(id, withoutToken(e), map); }
    if (list !== mine) { const by = new Map(list.map((n) => [n.id, n])); doc.setMeta({ reviewNotes: all.map((n) => by.get(n.id) || n) }); }
  }
}
Doc.editHooks.add(reviewNoteHook);

/** The point of a picked line, circle or arc nearest the pick, so the mark sits on the object. */
function onObject(e, p) {
  if (e.type === 'line') {
    const dx = e.x2 - e.x1, dy = e.y2 - e.y1, L = dx * dx + dy * dy;
    const k = L > 0 ? Math.max(0, Math.min(1, ((p.x - e.x1) * dx + (p.y - e.y1) * dy) / L)) : 0;
    return [e.x1 + k * dx, e.y1 + k * dy];
  }
  if (e.type === 'circle') { const d = Math.hypot(p.x - e.cx, p.y - e.cy); if (d > 0) return [e.cx + (p.x - e.cx) * e.r / d, e.cy + (p.y - e.cy) * e.r / d]; }
  return [p.x, p.y];
}

/** Add one note as one undo step; `id` = the object it is pinned to (or null). → the note, or null when the drawing is full. */
export function placeNote(doc, { at, id = null, text, by }) {
  const space = spaceName(doc) ?? 'model';
  let made = null;
  doc.change('REVNOTE', () => {
    let on = null;
    const e = id !== null ? doc.get(id) : null;
    if (e) { on = tokenOf(e) || newId(); if (!tokenOf(e)) doc.update(id, withToken(e, on)); }
    const r = addNote(notesOf(doc), { at, space, on, text, by });
    made = r.note;
    if (made) doc.setMeta({ reviewNotes: r.list });
  });
  return made;
}

commandRegistry.add('REVNOTE', ['RN'], async (c) => {
  let at, id = null;
  const first = await c.point(t('rnote.cmd.point'), { options: [{ key: 'O', label: t('rnote.opt.object'), en: 'Object' }] });
  if (first?.option === 'O') {
    const pick = await c.entity(t('rnote.cmd.object'));
    id = pick.id;
    at = onObject(c.doc.get(id), pick.point);
  } else if (first && Number.isFinite(first.x)) at = [first.x, first.y];
  else return;
  const text = String(await c.string(t('rnote.cmd.text'), { raw: true }) || '').trim();
  if (!text) { c.print(t('rnote.cmd.empty')); return; }
  let by = c.host.reviewNotes?.name() || '';
  if (!by) { by = String(await c.string(t('rnote.cmd.name')) || '').trim(); if (by) c.host.reviewNotes?.setName(by); }
  const made = placeNote(c.doc, { at, id, text: text.slice(0, MAX_TEXT), by });
  c.print(made ? t('rnote.cmd.added', { n: numberOf(notesOf(c.doc), made.id) }) : t('rnote.cmd.full'));
}, { help: () => t('rnote.help') });

commandRegistry.add('REVNOTES', [], async (c) => {
  if (!c.host.reviewNotes) { c.print(t('rnote.absent')); return; }
  c.host.reviewNotes.openPanel();
}, { noRepeat: true, help: () => t('rnote.help.panel') });

// ---- plotting ----
/** A model plot fitted to the drawing: the area grown so every mark that will be drawn is on the paper. */
export function areaWithNotes(doc, area, { hideDone = false } = {}) {
  const at = notesOf(doc).filter((n) => n.space === 'model' && !(hideDone && n.state === 'done')).map((n) => n.at);
  if (!at.length) return area;
  const xs = [...at.map((p) => p[0]), ...(area ? [area.minX, area.maxX] : [])], ys = [...at.map((p) => p[1]), ...(area ? [area.minY, area.maxY] : [])];
  const box = { minX: xs.reduce((a, b) => Math.min(a, b)), minY: ys.reduce((a, b) => Math.min(a, b)), maxX: xs.reduce((a, b) => Math.max(a, b)), maxY: ys.reduce((a, b) => Math.max(a, b)) };
  const pad = 0.04 * Math.max(box.maxX - box.minX, box.maxY - box.minY) || 10;   // room for a mark at the edge
  return { minX: box.minX - pad, minY: box.minY - pad, maxX: box.maxX + pad, maxY: box.maxY + pad };
}
const COLORS = { open: 30, done: 3 };
/** The sheet with each view's notes drawn as numbered marks 2.6 mm in radius (plot option "Review notes"). */
export function addPlotMarks(doc, sheet, { hideDone = false } = {}) {
  const all = notesOf(doc);
  if (!all.length || !sheet) return sheet;
  const lay = doc.layout;
  const views = sheet.views.map((v) => {
    if (v.v3d || !v.m) return v;
    const space = 'cloud' in v ? 'model' : lay?.name;   // a paper view has no 'cloud' key (plot.js layoutSheet)
    const s = Math.sqrt(Math.abs(v.m[0] * v.m[3] - v.m[1] * v.m[2]));
    if (!(s > 0)) return v;
    const r = 2.6 / s, marks = [];
    all.forEach((n, i) => {
      if (n.space !== space || (hideDone && n.state === 'done')) return;
      const base = { layer: '0', color: COLORS[n.state], lineweight: 35 };
      marks.push({ ...base, id: 'rn-c' + i, type: 'circle', cx: n.at[0], cy: n.at[1], r }, { ...base, id: 'rn-t' + i, type: 'text', x: n.at[0], y: n.at[1], h: r * 0.95, rot: 0, s: String(i + 1), ha: 'center', va: 'middle', wf: 1 });
    });
    if (!marks.length) return v;
    const base = v.entities;
    return { ...v, entities: [...base, ...marks] };
  });
  return { ...sheet, views };
}
