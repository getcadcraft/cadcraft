/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheetviews-cad.js — the drawing's side of sheet views (MW.338): the starter label and callout blocks, Place label, Place
 * callout, and Refresh. DOM-free. Fields: fields.js (viewnumber, viewtitle, viewscale, viewsheet); the set's side: sheetviews.js.
 *
 *   starterNames() · ensureBlock(doc, name, def?) → true when the block is in the drawing (a starter is defined from our own drawing)
 *   viewportsOn(doc, layoutName) → [{ e, key, scale, named }]   (a viewport without a key is given one)
 *   readScale(doc, layoutName, key) → "1:50" | null
 *   placeLabel(doc, set, viewId, { layoutName, block }) → the insert | null · placeCallout(doc, set, viewId, block, at) → the insert | null
 *   syncViews(doc, set, sheets) → { set, gone: [view ids] , scales: n }   what the drawing says of the views of its sheets
 *   refreshViewBlocks(doc, set) → { labels, callouts, broken: [{ block, view }] }   labels / callouts whose text changed
 */
import { attdef, defaultAttrs } from './attrs.js';
import { setAttrField, updateFields, attrFieldsOf } from './fields-cad.js';
import { code } from './fields.js';
import { scaleLabel } from './sheets.js';
import { newKey, validKey } from './file-keys.js';
import { findView, updateView, STARTER_LABEL, STARTER_CALLOUTS, scaleText, viewsOf } from './sheetviews.js';
import { t } from './i18n.js';

const R = 7;   // the bubble's radius in mm of paper
const circle = (r) => ({ type: 'circle', layer: '0', color: 0, x: 0, y: 0, r });
const line = (x1, y1, x2, y2) => ({ type: 'line', layer: '0', color: 0, x1, y1, x2, y2 });
const at = (x, y, h, ha = 'center', va = 'middle') => ({ x, y, h, ha, va, layer: '0', color: 0 });
const ATTR = {
  VIEWNUMBER: { kind: 'viewnumber' }, VIEWTITLE: { kind: 'viewtitle' }, VIEWSCALE: { kind: 'viewscale' }, SHEETNUMBER: { kind: 'viewsheet' },
};

/** Our own starter drawings: a plain label (number over scale, the title beside it) and two callout bubbles (number over sheet; with a pointer). */
const STARTERS = {
  [STARTER_LABEL]: () => ({ base: { x: 0, y: 0 }, entities: [circle(R), line(-R, 0, R, 0)], attdefs: [
    attdef(at(0, R * 0.5, 3.5), { tag: 'VIEWNUMBER', prompt: t('sheetviews.attr.number'), def: '#' }),
    attdef(at(0, -R * 0.5, 2.2), { tag: 'VIEWSCALE', prompt: t('sheetviews.attr.scale'), def: '' }),
    attdef(at(R + 2, 0, 3.5, 'left'), { tag: 'VIEWTITLE', prompt: t('sheetviews.attr.title'), def: '' })] }),
  [STARTER_CALLOUTS[0]]: () => ({ base: { x: 0, y: 0 }, entities: [circle(R), line(-R, 0, R, 0)], attdefs: [
    attdef(at(0, R * 0.5, 3.5), { tag: 'VIEWNUMBER', prompt: t('sheetviews.attr.number'), def: '#' }),
    attdef(at(0, -R * 0.5, 2.5), { tag: 'SHEETNUMBER', prompt: t('sheetviews.attr.sheet'), def: '' })] }),
  [STARTER_CALLOUTS[1]]: () => ({ base: { x: 0, y: 0 }, entities: [circle(R), line(-R, 0, R, 0), line(0, -R, 0, -R - 10), { type: 'poly', layer: '0', color: 0, closed: true, pts: [{ x: 0, y: -R - 10, b: 0 }, { x: -1.5, y: -R - 6, b: 0 }, { x: 1.5, y: -R - 6, b: 0 }] }], attdefs: [
    attdef(at(0, R * 0.5, 3.5), { tag: 'VIEWNUMBER', prompt: t('sheetviews.attr.number'), def: '#' }),
    attdef(at(0, -R * 0.5, 2.5), { tag: 'SHEETNUMBER', prompt: t('sheetviews.attr.sheet'), def: '' })] }),
};
export const starterNames = () => Object.keys(STARTERS);

/** Is the block in the drawing? A starter is defined (one undo step) when it is not; `def` is a block taken from another drawing. */
export function ensureBlock(doc, name, def = null) {
  if (doc.blocks.has(name)) return true;
  const b = def || (STARTERS[name] ? STARTERS[name]() : null);
  if (!b) return false;
  doc.change(t('sheetviews.undo.block'), () => doc.defineBlock({ name, ...b }));
  return true;
}

const layoutOf = (doc, name) => doc.layouts.find((l) => l.name === name) || null;
const mmPer = (lay) => (lay.paper?.unit === 'in' ? 1 / 25.4 : 1);

/** The viewports of a sheet. A named view whose window the viewport shows is named. */
export function viewportsOn(doc, layoutName, { keys = true } = {}) {
  const lay = layoutOf(doc, layoutName);
  if (!lay) return [];
  const out = [];
  for (const e0 of lay.entities.values()) {
    if (e0.type !== 'viewport') continue;
    let e = e0;
    if (!validKey(e.key) && keys) { doc.change(t('sheetviews.undo.key'), () => doc.update(e.id, { ...e, key: newKey() }, lay.entities)); e = lay.entities.get(e0.id); }
    const named = (doc.views || []).find((v) => v.layout === undefined && Math.abs(v.cx - e.cx) < 1e-6 && Math.abs(v.cy - e.cy) < 1e-6) || null;
    out.push({ e, key: e.key || null, scale: scaleOf(doc, lay, e), named: named?.name || '' });
  }
  return out;
}
function scaleOf(doc, lay, e) {
  if (!(e.s > 0)) return '';
  try { return scaleLabel(doc, lay.paper?.unit || 'mm', e.s) || scaleText(e.s); } catch { return scaleText(e.s); }
}
export function readScale(doc, layoutName, key) {
  const lay = layoutOf(doc, layoutName);
  if (!lay) return null;
  for (const e of lay.entities.values()) if (e.type === 'viewport' && e.key === key) return scaleOf(doc, lay, e);
  return null;
}

/** Fill a reference's attributes with fields bound to a view (one undo step in all). Tags a block does not have are skipped. */
function bindAttrs(doc, ent, map, set, viewId, tags) {
  const blk = doc.blocks.get(ent.block);
  const tagsIn = new Set((blk?.attdefs || []).filter((d) => !d.constant).map((d) => d.tag));
  for (const tag of tags) {
    if (!tagsIn.has(tag)) continue;
    setAttrField(doc, ent.id, tag, code(ATTR[tag].kind, viewId), { label: t('sheetviews.undo.place'), sheetSet: set });
  }
}

/** Place the label block under the view's viewport on its sheet. → the new insert, or null (no such view, sheet, viewport or block). */
export function placeLabel(doc, set, viewId, { layoutName, block = null } = {}) {
  const v = findView(set, viewId), name = block || set.viewBlocks?.label?.name;
  const lay = layoutOf(doc, layoutName);
  if (!v || !lay || !name || !ensureBlock(doc, name)) return null;
  const vp = [...lay.entities.values()].find((e) => e.type === 'viewport' && e.key === v.vp);
  if (!vp) return null;
  const k = mmPer(lay) ;   // the starter is drawn in mm of paper
  let ins = null;
  doc.change(t('sheetviews.undo.place'), () => {
    const blk = doc.blocks.get(name);
    ins = doc.add({ type: 'insert', layer: '0', color: null, block: name, x: vp.x, y: vp.y - vp.h / 2 - R * k * 1.6, sx: k, sy: k, rot: 0, ...(blk.attdefs?.length ? { attrs: defaultAttrs(blk) } : {}) }, lay.entities);
    ins = lay.entities.get(ins.id ?? ins);
    bindAttrs(doc, ins, lay.entities, set, viewId, ['VIEWNUMBER', 'VIEWTITLE', 'VIEWSCALE']);
  });
  return ins ? lay.entities.get(ins.id) : null;
}

/** Place a callout block at a point of the open space (model or sheet), pointing at a view. */
export function placeCallout(doc, set, viewId, block, pt) {
  const v = findView(set, viewId);
  if (!v || !block || !ensureBlock(doc, block)) return null;
  const map = doc.space, lay = doc.layout;
  const k = lay ? mmPer(lay) : 1;
  let id = null;
  doc.change(t('sheetviews.undo.place'), () => {
    const blk = doc.blocks.get(block);
    const e = doc.add({ type: 'insert', layer: '0', color: null, block, x: pt.x, y: pt.y, sx: k, sy: k, rot: 0, ...(blk.attdefs?.length ? { attrs: defaultAttrs(blk) } : {}) }, map);
    id = e?.id ?? e;
    bindAttrs(doc, map.get(id), map, set, viewId, ['VIEWNUMBER', 'SHEETNUMBER']);
  });
  return id === null ? null : map.get(id);
}

/**
 * What this drawing says about the views of its sheets: the scale read from each viewport, and the views whose viewport is gone.
 * `sheets` = [{ id, layout }] — the set's sheets that live in this drawing. → { set, gone: [ids], scales: how many changed }
 */
export function syncViews(doc, set, sheets) {
  let out = set, scales = 0;
  const gone = [];
  for (const s of sheets) {
    const lay = layoutOf(doc, s.layout);
    if (!lay) continue;   // the layout is missing: the update report says so; its views stay
    for (const v of viewsOf(set).filter((x) => x.sheet === s.id)) {
      const sc = readScale(doc, s.layout, v.vp);
      if (sc === null) { gone.push(v.id); continue; }
      if (sc !== v.scale) { out = updateView(out, v.id, { scale: sc }); scales++; }
    }
  }
  return { set: out, gone, scales };
}

/** Work every view field of this drawing out again. Labels and callouts are told apart by the block: the set's label block, any other. */
export function refreshViewBlocks(doc, set) {
  const labelName = set.viewBlocks?.label?.name || STARTER_LABEL;
  const mine = [], spaces = [doc.model, ...doc.layouts.map((l) => l.entities)];
  const isViewSrc = (src) => /%<view(number|title|scale|sheet):/.test(src);
  for (const map of spaces) for (const e of map.values()) {
    if (e.type !== 'insert') continue;
    const live = attrFieldsOf(e);
    if (Object.values(live).some(isViewSrc)) mine.push({ id: e.id, map, before: JSON.stringify(e.attrs || {}), label: e.block === labelName });
  }
  if (!mine.length) return { labels: 0, callouts: 0, broken: [], changed: 0 };
  updateFields(doc, { ids: mine.map((m) => m.id), sheetSet: set, label: t('sheetviews.undo.refresh') });
  let labels = 0, callouts = 0;
  const broken = [];
  for (const m of mine) {
    const e = m.map.get(m.id);
    if (!e) continue;
    if (JSON.stringify(e.attrs || {}) !== m.before) { if (m.label) labels++; else callouts++; }
    for (const [tag, src] of Object.entries(attrFieldsOf(e))) if (isViewSrc(src) && String(e.attrs?.[tag] ?? '').includes('####')) { broken.push({ block: e.block, tag }); break; }
  }
  return { labels, callouts, broken, changed: labels + callouts };
}
