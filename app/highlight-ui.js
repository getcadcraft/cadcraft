/* SPDX-License-Identifier: Apache-2.0 */
/**
 * highlight-ui.js — the page side of Settings › Highlight (highlight.js has the rules; view.js draws).
 *   - the section: five colors (each a swatch that opens the color dialog, and "As the theme"), the highlight's width and
 *     strength, the soft edge, and one Reset for the section (the dialog's own reset puts them back too)
 *   - host.openHighlight(): opens Settings at the section (the HIGHLIGHT command, highlight-cmd.js)
 * Kept with the other settings (settings.highlight in localStorage cadcraft.settings) and applied to the view at once.
 */
import { t } from './i18n.js';
import { el } from './ui-util.js';
import { openColor, hexToRgb, rgbToHex } from './color-dialog.js';
import { COLOR_KEYS, WIDTH, STRENGTH, cleanHighlight, highlightColors } from './highlight.js';

export function installHighlightUi({ view, host, settings, saved, persist, settingsDlg }) {
  settings.highlight = cleanHighlight(saved.highlight);
  const rows = new Map();   // color key → { swatch, value, theme }
  let width = null, widthOut = null, strength = null, strengthOut = null, soft = null, set = null;

  /** The color a row shows now: the chosen one, else what the theme draws there. */
  const shown = (k) => {
    const c = highlightColors(settings.highlight, view.colors)[k];
    const rgb = hexToRgb(c);
    return rgb ? rgbToHex(...rgb) : '#000000';
  };
  const paint = () => {
    if (!set) return;
    const H = settings.highlight;
    for (const [k, r] of rows) {
      r.swatch.style.setProperty('--cc-color', shown(k));
      r.value.textContent = H[k];
      r.swatch.setAttribute('aria-label', t('highlight.color.label', { what: t('highlight.' + k), value: H[k] || t('highlight.theme') }));
      r.theme.setAttribute('aria-pressed', String(!H[k]));
      r.theme.classList.toggle('is-primary', !H[k]);
    }
    width.value = String(H.width); widthOut.textContent = t('highlight.px', { n: H.width });
    strength.value = String(H.strength); strengthOut.textContent = t('highlight.percent', { n: H.strength });
    soft.checked = H.soft;
  };
  const apply = () => { view.highlight = settings.highlight; paint(); view.invalidate(); };
  const change = (patch) => { settings.highlight = cleanHighlight({ ...settings.highlight, ...patch }); persist(); apply(); };
  const reset = () => { settings.highlight = cleanHighlight(null); persist(); apply(); };

  if (settingsDlg) {
    const colorRow = (k) => {
      const swatch = el('button', { type: 'button', className: 'cc-colorbtn', 'aria-haspopup': 'dialog', dataset: { hlColor: k } });
      const value = el('span', { className: 'shell-hint-text', dataset: { hlValue: k } });
      const theme = el('button', { type: 'button', className: 'btn-line btn-xs-cc', dataset: { hlTheme: k } }, t('highlight.theme'));
      swatch.addEventListener('click', async () => {
        const picked = await openColor({ value: shown(k), title: t('highlight.' + k), asHex: true });
        if (typeof picked === 'string') change({ [k]: picked.toLowerCase() });
        swatch.focus();
      });
      theme.addEventListener('click', () => change({ [k]: '' }));
      rows.set(k, { swatch, value, theme });
      return el('div', { className: 'd-flex align-items-center gap-2 flex-wrap mb-1' }, el('span', { style: 'min-width: 12rem' }, t('highlight.' + k)), swatch, theme, value);
    };
    const slider = (name, range, label) => {
      const input = el('input', { type: 'range', className: 'form-range', name, min: String(range.min), max: String(range.max), step: '1', style: 'max-width: 14rem', 'aria-label': label });
      const out = el('output');
      return { input, out, row: el('label', { className: 'd-flex align-items-center gap-2' }, el('span', { style: 'min-width: 12rem' }, label), input, out) };
    };
    const w = slider('ccHlWidth', WIDTH, t('highlight.width')), s = slider('ccHlStrength', STRENGTH, t('highlight.strength'));
    width = w.input; widthOut = w.out; strength = s.input; strengthOut = s.out;
    soft = el('input', { type: 'checkbox', name: 'ccHlSoft' });
    width.addEventListener('input', () => change({ width: Number(width.value) }));
    strength.addEventListener('input', () => change({ strength: Number(strength.value) }));
    soft.addEventListener('change', () => change({ soft: soft.checked }));
    const back = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { hlReset: '' } }, el('i', { className: 'bi bi-arrow-counterclockwise', 'aria-hidden': 'true' }), ' ', t('highlight.reset'));
    back.addEventListener('click', reset);
    set = el('fieldset', { className: 'shell-set', dataset: { secGroup: 'select', ccHighlightSet: '' } },
      el('legend', {}, t('highlight.legend')),
      ...COLOR_KEYS.map(colorRow),
      w.row, s.row,
      el('label', { className: 'shell-check' }, soft, ' ', t('highlight.soft')),
      el('p', { className: 'shell-hint-text' }, t('highlight.hint')),
      el('p', {}, back));
    const anchor = settingsDlg.querySelector('input[name="ccCycleList"]')?.closest('fieldset');
    if (anchor) anchor.after(set); else settingsDlg.querySelector('fieldset')?.parentElement?.append(set);
    settingsDlg.addEventListener('cc-settings-reset', reset);
    settingsDlg.addEventListener('focusin', paint);   // the theme's colors may have changed since the dialog was last open
  }

  host.openHighlight = () => {
    document.querySelector('[data-settings-open]')?.click();
    setTimeout(() => {
      if (!set) return;
      paint();
      if (!set.getClientRects().length) settingsDlg.querySelector('[data-settings-tab="app"]')?.click();
      if (typeof settingsDlg.ccShowSetting === 'function') settingsDlg.ccShowSetting(set);   // else the list stays on the last section
      set.scrollIntoView({ block: 'nearest' });
      rows.get('hover')?.swatch.focus();
    }, 60);
  };
  apply();
}
