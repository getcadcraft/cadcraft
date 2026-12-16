/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fx-cmd.js — BLENDMODE and CLIPMASK (VX.6). The rules are lib/vectorfx; the model is clip-cad.js.
 *   BLENDMODE   select objects, then a mode (Normal removes it, ByLayer follows the layer, ByBlock the reference); the Layer option sets a layer's mode
 *   CLIPMASK    Make (select the objects, the top-most closed one in the draw order is the shape, or pick it) · Release · Edit contents · Done ·
 *               Show shape / Hide shape
 * One undo step each. Keywords: the English words of the options (the language files only carry the prompts).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { BLEND_MODES, BY_BLOCK, blendOf, withBlend, cleanMode } from './vectorfx/blend.js';
import { makeMask, releaseMask, outermostMasks, setEdit, setShowShape, shapeSet, editing } from './clip-cad.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const kw = (k, d) => (k && k.option) || (typeof k === 'string' ? k : d);
const WORD = (m) => m.split('-').map((x) => x[0].toUpperCase() + x.slice(1)).join('');   // 'color-dodge' → 'ColorDodge'

/** A typed mode word → a mode name | 'normal' | 'ByLayer' | 'ByBlock' | null (not understood). */
export function parseMode(s) {
  const w = String(s || '').trim().toLowerCase().replace(/[\s_-]+/g, '');
  if (!w) return null;
  if (w === 'normal' || w === 'none') return 'normal';
  if (w === 'bylayer' || w === 'layer') return 'ByLayer';
  if (w === 'byblock' || w === 'block') return BY_BLOCK;
  return cleanMode(w);
}

def('BLENDMODE', [], async (c) => {
  const doc = c.doc;
  const first = kw(await c.keyword(t('blend.cmd.what'), { options: [opt('O', 'Objects'), opt('L', 'Layer')], default: 'O' }), 'O');
  let ids = null, layer = null;
  if (first === 'L') {
    layer = String(await c.string(t('blend.cmd.layer', { name: doc.current.layer }))).trim() || doc.current.layer;
    if (!doc.layers.has(layer)) { c.print(t('blend.cmd.nolayer', { name: layer })); return; }
  } else {
    ids = await c.select(t('blend.cmd.select'));
    if (!ids || !ids.size) return;
  }
  for (;;) {
    const s = String(await c.string(t('blend.cmd.mode', { list: BLEND_MODES.map(WORD).join(', ') }))).trim();
    if (!s) return;
    const m = parseMode(s);
    if (!m) { c.print(t('blend.cmd.bad', { text: s.slice(0, 40) })); continue; }
    if (layer) {
      if (m === 'ByLayer' || m === BY_BLOCK) { c.print(t('blend.cmd.layerbad')); continue; }
      doc.setLayer(layer, { bm: m === 'normal' ? undefined : m });
      c.print(t('blend.cmd.layerdone', { name: layer, mode: m === 'normal' ? t('props.bm.normal') : t('props.bm.' + m) }));
      return;
    }
    let n = 0;
    doc.change('BLENDMODE', () => { for (const id of ids) { const e = doc.get(id); if (e && doc.editable(e) && e.type !== 'viewport') { doc.update(id, withBlend(e, m === 'ByLayer' || m === 'normal' ? null : m)); n++; } } });
    c.print(t('blend.cmd.done', { n, mode: m === 'ByLayer' ? t('props.bm.bylayer') : m === 'normal' ? t('props.bm.normal') : m === BY_BLOCK ? t('props.bm.byblock') : t('props.bm.' + m) }));
    return;
  }
}, { help: () => t('blend.cmd.help') });

/** The top-most (last in the draw order) object of these ids that can be a shape. */
export function topmostShape(doc, ids) {
  let best = null;
  const want = new Set(ids);
  for (const e of doc.entities.values()) if (want.has(e.id) && shapeSet(doc, e.id).length) best = e.id;
  return best;
}

def('CLIPMASK', [], async (c) => {
  const doc = c.doc;
  const k = kw(await c.keyword(t('clip.cmd.what', { editing: editing(doc) ? t('clip.cmd.editing') : '' }), { options: [opt('M', 'Make'), opt('R', 'Release'), opt('E', 'Edit contents'), opt('D', 'Done'), opt('S', 'Show shape'), opt('H', 'Hide shape')], default: editing(doc) ? 'D' : 'M' }), 'M');
  if (k === 'D') { setEdit(doc, null); c.print(t('clip.cmd.done')); return; }
  const ids = await c.select(t(k === 'M' ? 'clip.cmd.select' : 'clip.cmd.selectmask'));
  if (!ids || !ids.size) return;
  const list = [...ids];
  if (k === 'M') {
    const how = kw(await c.keyword(t('clip.cmd.shape'), { options: [opt('T', 'Topmost'), opt('P', 'Pick shape')], default: 'T' }), 'T');
    let shape = null;
    if (how === 'P') {
      c.host.setSelection(new Set());
      const r = await c.select(t('clip.cmd.pick'), { fresh: true });
      shape = r && r.size ? [...r][0] : null;
    } else shape = topmostShape(doc, list);
    if (!shape) { c.print(t('clip.cmd.noshape')); return; }
    const r = makeMask(doc, shape, list.filter((id) => !shapeSet(doc, shape).includes(id)));
    if (r.error) { c.print(t('clip.cmd.err.' + r.error)); return; }
    c.host.setSelection(new Set([...r.shapes, ...r.members]));
    c.print(t('clip.cmd.made', { n: r.members.length }));
    return;
  }
  const masks = outermostMasks(doc, list);
  if (!masks.length) { c.print(t('clip.cmd.none')); return; }
  if (k === 'R') { let n = 0; doc.change('CLIPMASK', () => { for (const m of masks) n += releaseMask(doc, m).length; }); c.print(t('clip.released', { n: masks.length })); return; }
  if (k === 'E') { setEdit(doc, masks[0]); c.print(t('clip.cmd.edit')); return; }
  doc.change('CLIPMASK', () => { for (const m of masks) setShowShape(doc, m, k === 'S'); });
  c.print(t(k === 'S' ? 'clip.cmd.shown' : 'clip.cmd.hidden', { n: masks.length }));
}, { keepSelection: true, help: () => t('clip.cmd.help') });
