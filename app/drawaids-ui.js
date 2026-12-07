/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawaids-ui.js — Settings and host side for the model background colour, the sheets' paper and the origin marker (0.12 PLAN2D.7, parts 4 and 5).
 * Rules: bgpalette.js (the colour set that keeps the crosshair, selection and snap marks visible), view.js (setModelBg, setSheetBg, originMark).
 *
 *   Settings › Model background   Follow the theme (default) · White · Grey · Black · Custom colour (a colour box)
 *   Settings › Sheet paper        White paper (default: as AutoCAD shows a layout, white on a grey desk, colour 7 black) · Follow the theme
 *   Settings › Origin marker      a mark at the drawing's 0,0 (off by default: the corner axes icon was always there, this one sits ON the origin)
 *   Both are kept in this browser (localStorage "cadcraft.drawaids"); a drawing does not carry them.
 *
 *   const api = installDrawAids({ view, settingsDlg, host, el, t }); api.prefs() → { bg: 'theme'|'white'|'grey'|'black'|'custom', custom, paper: 'white'|'theme', originMark }
 *   api.set({ bg?, custom?, paper?, originMark? })
 */
import { normalizeBg, MODEL_BG_CHOICES } from './bgpalette.js';

const KEY = 'cadcraft.drawaids';
const BG_KEYS = MODEL_BG_CHOICES.map((c) => c.key);

export function cleanPrefs(o) {
  const bg = BG_KEYS.includes(o?.bg) ? o.bg : 'theme';
  const custom = normalizeBg(o?.custom) || '#ffffff';
  return { bg, custom, paper: o?.paper === 'theme' ? 'theme' : 'white', originMark: o?.originMark === true };
}
/** What view.setSheetBg takes for these prefs: undefined = AutoCAD's white paper, '' = the theme's own sheet. */
export const sheetOf = (p) => (p.paper === 'theme' ? '' : undefined);
/** The colour the view takes for these prefs ('' = the theme's). */
export function bgOf(p) {
  if (p.bg === 'custom') return p.custom;
  return MODEL_BG_CHOICES.find((c) => c.key === p.bg)?.hex || '';
}

export function installDrawAids({ view, settingsDlg = null, host = null, el, t, win = window }) {
  const read = () => { try { return JSON.parse(win.localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
  let prefs = cleanPrefs(read());
  const save = () => { try { win.localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* storage may be off: the choice lasts this visit */ } };
  const apply = () => { view.originMark = prefs.originMark; view.setSheetBg?.(sheetOf(prefs)); view.setModelBg(bgOf(prefs)); sync(); };

  let select = null, color = null, mark = null, paper = null;
  function sync() {
    if (select) select.value = prefs.bg;
    if (paper) paper.value = prefs.paper;
    if (color) { color.value = prefs.custom; color.hidden = prefs.bg !== 'custom'; }
    if (mark) mark.checked = prefs.originMark;
  }
  const api = {
    prefs: () => ({ ...prefs }),
    set(p) { prefs = cleanPrefs({ ...prefs, ...p }); save(); apply(); },
  };

  if (settingsDlg && el) {
    select = el('select', { className: 'cc-input', id: 'cc-modelbg', dataset: { ccModelBg: '' }, 'aria-label': t('drawaids.bg') },
      ...BG_KEYS.map((k) => el('option', { value: k }, t('drawaids.bg.' + k))));
    color = el('input', { type: 'color', className: 'cc-input', id: 'cc-modelbg-color', dataset: { ccModelBgColor: '' }, 'aria-label': t('drawaids.bg.custom'), hidden: true });
    mark = el('input', { type: 'checkbox', id: 'cc-originmark', dataset: { ccOriginMark: '' } });
    paper = el('select', { className: 'cc-input', id: 'cc-sheetbg', dataset: { ccSheetBg: '' }, 'aria-label': t('drawaids.paper') },
      ...['white', 'theme'].map((k) => el('option', { value: k }, t('drawaids.paper.' + k))));
    paper.addEventListener('change', () => api.set({ paper: paper.value }));
    select.addEventListener('change', () => api.set({ bg: select.value }));
    color.addEventListener('input', () => api.set({ bg: 'custom', custom: color.value }));
    mark.addEventListener('change', () => api.set({ originMark: mark.checked }));
    const set = el('fieldset', { className: 'shell-set', dataset: { secGroup: 'screen', ccDrawAids: '' } },
      el('legend', {}, t('drawaids.legend')),
      el('div', { className: 'cc-set-row' }, select, color),
      el('p', { className: 'shell-hint-text' }, t('drawaids.bg.hint')),
      el('label', { className: 'cc-set-row', htmlFor: 'cc-sheetbg' }, t('drawaids.paper'), ' ', paper),
      el('p', { className: 'shell-hint-text' }, t('drawaids.paper.hint')),
      el('label', { className: 'shell-check' }, mark, ' ', t('drawaids.origin')),
      el('p', { className: 'shell-hint-text' }, t('drawaids.origin.hint')));
    const anchor = settingsDlg.querySelector('input[name="ccCorner"]')?.closest('fieldset');
    if (anchor) anchor.after(set); else settingsDlg.append(set);
    settingsDlg.addEventListener('cc-settings-reset', () => api.set({ bg: 'theme', paper: 'white', originMark: false }));
  }
  apply();
  if (host) host.drawAids = api;
  return api;
}
