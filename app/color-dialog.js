/* SPDX-License-Identifier: Apache-2.0 */
/**
 * color-dialog.js — Select Color, as AutoCAD's: ByLayer, ByBlock, the 255 index colours in a grid, and a true colour.
 * The cells are the plot style dialog's (cc-ps-grid, cc-ps-cell, cc-ps-sw: plotstyle-ui.js), so nothing new is styled.
 *
 *   const v = await pickColor({ root, colorLabel, value, layerColor });
 *   → null (ByLayer), 0 (ByBlock), 1–255 (index colour), '#rrggbb' (true colour), or undefined (cancelled)
 *
 * value is the colour now set (same values); layerColor is the layer's colour shown on ByLayer, when there is one.
 * A click picks, a double-click (or Enter) picks and closes.
 */
import { t } from './i18n.js';
import { el } from './ui-util.js';
import { aciHex } from './doc.js';

const HEX = /^#[0-9a-f]{6}$/i;
/** The square's paint: colour 7 is half white, half black (white on a dark screen, black on paper), as AutoCAD draws it. */
const paint = (c) => {
  if (c === 7) return 'linear-gradient(135deg, #ffffff 50%, #000000 50%)';
  const h = typeof c === 'string' ? c : aciHex(c);
  return HEX.test(h) ? h : 'transparent';
};

export function pickColor({ root, colorLabel, value = null, layerColor = null }) {
  return new Promise((done) => {
    let cur = value === undefined ? null : value, result;
    const sameAs = (a, b) => (typeof a === 'string' && typeof b === 'string' ? a.toLowerCase() === b.toLowerCase() : a === b);

    const preview = el('span', { className: 'cc-ps-cell', style: 'display:inline-block;width:2rem;height:1.25rem;aspect-ratio:auto;cursor:default', 'aria-hidden': 'true' },
      el('span', { className: 'cc-ps-sw' }));
    const name = el('strong', { 'aria-live': 'polite' });
    const byLayer = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { pick: 'bylayer' } }, t('props.color.bylayer'));
    const byBlock = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { pick: 'byblock' } }, t('props.color.byblock'));
    const grid = el('div', { className: 'cc-ps-grid', role: 'listbox', 'aria-label': t('colordlg.index') });
    const cells = [];
    for (let i = 1; i <= 255; i++) {
      const b = el('button', { type: 'button', className: 'cc-ps-cell', role: 'option', title: colorLabel(i), dataset: { aci: String(i) } },
        el('span', { className: 'cc-ps-sw', style: 'background:' + paint(i) }));
      cells.push(b); grid.append(b);
    }
    const trueIn = el('input', { type: 'color', className: 'cc-ps-colorin', id: 'cc-colordlg-true', 'aria-label': t('colordlg.true') });
    const hexIn = el('input', { type: 'text', className: 'cc-input', maxLength: 7, spellcheck: false, style: 'width:6rem', 'aria-label': t('colordlg.hex'), placeholder: '#rrggbb' });

    function show() {
      preview.firstChild.style.background = cur === null ? paint(layerColor ?? 7) : cur === 0 ? 'transparent' : paint(cur);
      name.textContent = cur === null ? t('props.color.bylayer') : cur === 0 ? t('props.color.byblock') : typeof cur === 'string' ? cur : colorLabel(cur);
      byLayer.setAttribute('aria-pressed', String(cur === null));
      byBlock.setAttribute('aria-pressed', String(cur === 0));
      for (const b of cells) { const on = sameAs(+b.dataset.aci, cur); b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); }
      const hx = typeof cur === 'string' ? cur.toLowerCase() : Number.isInteger(cur) && cur > 0 ? (cur === 7 ? '#ffffff' : aciHex(cur)) : '#000000';
      if (HEX.test(hx)) trueIn.value = hx;
      hexIn.value = typeof cur === 'string' ? cur.toLowerCase() : '';
    }
    const set = (v) => { cur = v; show(); };

    const head = el('div', { className: 'cc-plot-head' }, el('h2', { className: 'cc-h', id: 'cc-colordlg-title' }, t('colordlg.title')),
      el('button', { type: 'button', 'aria-label': t('colordlg.cancel'), dataset: { key: 'cancel' } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' })));
    const body = el('div', { className: 'cc-ps-body' },
      el('div', { className: 'cc-ps-bar' }, byLayer, byBlock),
      el('div', {}, el('div', { className: 'cc-muted', style: 'margin-bottom:.25rem' }, t('colordlg.index')), grid),
      el('div', { className: 'cc-ps-bar' }, el('label', { htmlFor: 'cc-colordlg-true' }, t('colordlg.true')), trueIn, hexIn),
      el('div', { className: 'cc-ps-bar' }, el('span', {}, t('colordlg.chosen')), preview, name));
    const foot = el('div', { className: 'cc-plot-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('colordlg.cancel')),
      el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { key: 'ok' } }, t('colordlg.ok')));
    const dlg = el('dialog', { className: 'cc-dialog cc-colordlg', style: 'width:min(36rem, calc(100vw - 2rem))', 'aria-labelledby': 'cc-colordlg-title' }, head, body, foot);
    dlg.dataset.colorDialog = '';

    dlg.addEventListener('keydown', (e) => {
      e.stopPropagation();   // typing stays in the dialog
      if (e.key === 'Enter' && e.target !== hexIn) { e.preventDefault(); result = cur; dlg.close(); }
    });
    dlg.addEventListener('click', (e) => {
      const c = e.target.closest('[data-aci]');
      if (c) { set(+c.dataset.aci); return; }
      const p = e.target.closest('[data-pick]');
      if (p) { set(p.dataset.pick === 'bylayer' ? null : 0); return; }
      const k = e.target.closest('[data-key]');
      if (k) { if (k.dataset.key === 'ok') result = cur; dlg.close(); }
    });
    dlg.addEventListener('dblclick', (e) => { const c = e.target.closest('[data-aci]'); if (c) { set(+c.dataset.aci); result = cur; dlg.close(); } });
    trueIn.addEventListener('input', () => set(trueIn.value.toLowerCase()));
    hexIn.addEventListener('change', () => {
      let v = hexIn.value.trim(); if (v && v[0] !== '#') v = '#' + v;
      if (HEX.test(v)) set(v.toLowerCase()); else show();
    });
    dlg.addEventListener('close', () => { dlg.remove(); done(result); });
    show();
    root.append(dlg);
    dlg.showModal();
    (cells.find((b) => b.classList.contains('is-on')) || (cur === 0 ? byBlock : byLayer)).focus();
  });
}
