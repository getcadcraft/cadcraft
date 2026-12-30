/* SPDX-License-Identifier: Apache-2.0 */
/**
 * vplayer-ovr-ui.js — the four cells "color, linetype, lineweight, transparency in this viewport" (MW.198), made once for the
 * Layers panel (cadui-layers.js) and the Layer manager (layer-ui.js). A cell with no override shows the layer's own value,
 * dimmed; a set one is marked and has an ✕ that clears it. The pickers are the ones the layer's own columns use.
 */
import { colorButton } from './color-dialog.js';
import { linetypeNames, LINEWEIGHTS, ltLabel, lwLabel } from './linetypes.js';
import { is3dViewport } from './viewport3d.js';
import { OVERRIDE_KEYS, SOLID_KEYS, overrideOf, setOverride, clearOverrides, countOverrides, parseOverride } from './vplayer-ovr.js';

const NAME_KEY = { color: 'vp.ovr.color', lt: 'vp.ovr.lt', lw: 'vp.ovr.lw', tr: 'vp.ovr.tr', hcolor: 'vp.ovr.hcolor', hlt: 'vp.ovr.hlt' };
/** The cells a viewport has: a 3D view of a drawing with solids also sets their hidden edges (MW.1373). */
export const keysFor = (doc, vp) => (is3dViewport(vp) && doc.model3d && !doc.model3d.empty ? [...OVERRIDE_KEYS, ...SOLID_KEYS] : OVERRIDE_KEYS);

/** A string that changes whenever the viewport's overrides do (the Layers panel's redraw key). */
export const overrideStamp = (vp) => (vp?.lov ? JSON.stringify(vp.lov) : '');

/** Change one viewport (as one undo step) → the status words, or null when the viewport is gone. vctx = { vp, map }. */
function changeVp(doc, t, vctx, next) {
  const vp = vctx.map.get(vctx.vp.id);
  if (!vp) return false;
  doc.change(t('vp.ovr.undo'), () => doc.update(vp.id, next(vp), vctx.map));
  return true;
}

/** → [cell, cell, cell, cell] for one layer { name, color, linetype, lineweight }. say = (words) => void. */
export function overrideCells({ doc, el, t, vctx, layer, say }) {
  const rec = overrideOf(vctx.map.get(vctx.vp.id) || vctx.vp, layer.name) || {};
  const set = (key, value) => {
    const what = t(NAME_KEY[key]);
    if (changeVp(doc, t, vctx, (vp) => setOverride(vp, layer.name, key, value))) say(t(value === null ? 'vp.ovr.removed' : 'vp.ovr.changed', { name: layer.name, what }));
  };
  const label = (key) => t('vp.ovr.cell', { name: layer.name, what: t(NAME_KEY[key]) });
  const control = {
    color: () => {
      const b = colorButton({ value: rec.color ?? layer.color, label: label('color'), doc, dataset: { vpo: 'color' } });
      b.addEventListener('change', () => { const v = b.colorValue; if (v !== null && v !== 0) set('color', v); });
      return b;
    },
    lt: () => {
      const cur = rec.lt || layer.linetype || 'Continuous';
      const names = linetypeNames(doc);
      if (!names.some((n) => n.toUpperCase() === cur.toUpperCase())) names.push(cur);
      const s = el('select', { className: 'cc-select cc-vpo-sel', 'aria-label': label('lt'), title: label('lt'), dataset: { vpo: 'lt' } },
        ...names.map((n) => el('option', { value: n, selected: n.toUpperCase() === cur.toUpperCase() }, ltLabel(n))));
      s.addEventListener('change', () => set('lt', s.value));
      return s;
    },
    lw: () => {
      const cur = Number.isFinite(rec.lw) ? rec.lw : Number.isFinite(layer.lineweight) ? layer.lineweight : -3;
      const values = [...new Set([...LINEWEIGHTS, cur])];
      if (cur === -3) values.sort((a, b) => a - b);
      const s = el('select', { className: 'cc-select cc-vpo-sel', 'aria-label': label('lw'), title: label('lw'), dataset: { vpo: 'lw' } },
        ...values.map((w) => el('option', { value: String(w), selected: w === cur, disabled: w === -3 }, lwLabel(w))));   // "Default" cannot be kept as an override in a DWG
      s.addEventListener('change', () => set('lw', Number(s.value)));
      return s;
    },
    tr: () => {
      const i = el('input', { type: 'text', inputmode: 'numeric', className: 'cc-input cc-vpo-tr', value: Number.isFinite(rec.tr) ? String(rec.tr) : '', placeholder: String(Number.isFinite(layer.tr) ? layer.tr : 0), maxlength: '3', autocomplete: 'off', 'aria-label': label('tr'), title: label('tr'), dataset: { vpo: 'tr' } });
      i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); i.blur(); } });
      i.addEventListener('change', () => {
        const v = i.value.trim() === '' ? { value: null } : parseOverride(doc, 'tr', i.value);
        if (!v) { i.value = Number.isFinite(rec.tr) ? String(rec.tr) : ''; say(t('vp.ovr.bad_tr')); return; }
        set('tr', v.value);
      });
      return i;
    },
  };
  control.hcolor = () => {
    const b = colorButton({ value: rec.hcolor ?? rec.color ?? layer.color, label: label('hcolor'), doc, dataset: { vpo: 'hcolor' } });
    b.addEventListener('change', () => { const v = b.colorValue; if (v !== null && v !== 0) set('hcolor', v); });
    return b;
  };
  control.hlt = () => {
    const cur = rec.hlt || 'HIDDEN';
    const names = linetypeNames(doc);
    if (!names.some((n) => n.toUpperCase() === cur.toUpperCase())) names.push(cur);
    const s = el('select', { className: 'cc-select cc-vpo-sel', 'aria-label': label('hlt'), title: label('hlt'), dataset: { vpo: 'hlt' } },
      ...names.map((n) => el('option', { value: n, selected: n.toUpperCase() === cur.toUpperCase() }, ltLabel(n))));
    s.addEventListener('change', () => set('hlt', s.value));
    return s;
  };
  return keysFor(doc, vctx.map.get(vctx.vp.id) || vctx.vp).map((key) => {
    const on = rec[key] !== undefined && rec[key] !== null;
    const words = on ? t('vp.ovr.clear_one', { what: t(NAME_KEY[key]), name: layer.name }) : '';
    const x = on ? el('button', { type: 'button', className: 'cc-vpo-x', title: words, 'aria-label': words, dataset: { vpoClear: key }, onclick: () => set(key, null) }, el('i', { className: 'bi bi-x', 'aria-hidden': 'true' })) : null;   // i18n-ignore: icon class
    return el('span', { className: 'cc-vpo-cell' + (on ? ' is-set' : ''), dataset: { vpoCell: key, vpoLayer: layer.name } }, control[key](), x);
  });
}

/** "Clear this viewport's layer overrides (n)"; disabled while there is none. */
export function clearAllButton({ doc, el, t, vctx, say }) {
  const n = countOverrides(vctx.map.get(vctx.vp.id) || vctx.vp);
  return el('button', { type: 'button', className: 'btn-line btn-sm-cc cc-vpo-clear', disabled: n === 0, dataset: { vpoClearAll: '' }, onclick: () => { if (changeVp(doc, t, vctx, (vp) => clearOverrides(vp))) say(t('vp.ovr.cleared', { n })); } }, t('vp.ovr.clear_all', { n }));
}
