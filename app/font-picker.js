/* SPDX-License-Identifier: Apache-2.0 */
/**
 * font-picker.js — one font dropdown for the Text style dialog and the MTEXT editor (0.13 FX.831). DOM code; the lists it shows are
 * font-list.js's (DOM-free). A button that shows the current font in its own face opens a listbox with the WHOLE list, whatever is set:
 * Built-in, SHX fonts in this drawing (only when some are loaded), Common fonts, This computer, and Other… to type any name.
 *
 *   setFontSources({ desktop, shxNames, localFonts })   once, by cadcraft.js: the Studio bridge (systemFonts()), a function that
 *                                                       returns the loaded SHX font names, and the browser-font lister (tests pass fakes)
 *   createFontPicker({ el, t, value, builtinValue, onPick, label, id, hook, builtinLabel })   hook: a data-* name put on the button (tests)  → { root, button, setValue(v), value(), refresh(), open(), close() }
 *
 * Keys: Down/Up/Home/End move, Enter or Space picks, Escape closes (the dialog stays), letters jump to a font (type-ahead).
 */
import { FONT_LIST } from './font.js';
import { buildFontGroups, flatItems, systemFamilies, typeAhead, cleanFontName, faceOf } from './font-list.js';
import { listLocalFonts } from './pdf-textfont.js';

let sources = { desktop: null, shxNames: () => [], localFonts: listLocalFonts };
export function setFontSources(s = {}) { sources = { ...sources, ...s }; bridgeCache = null; shared.system = []; shared.localState = 'none'; }
// What the computer offered is read once and kept for every picker on the page: the permission is asked once, and the MTEXT editor and
// the Text style dialog show the same list. localState: none (not asked) | asking | done | refused | unsupported.
const shared = { system: [], localState: 'none' };

let bridgeCache = null;   // the Studio list is read once per page
const bridgeFonts = () => {
  const d = sources.desktop;
  if (!d || typeof d.systemFonts !== 'function') return null;
  return (bridgeCache ||= Promise.resolve().then(() => d.systemFonts()).then((l) => (Array.isArray(l) ? l : [])).catch(() => []));
};

let uid = 0;
export function createFontPicker({ el, t, value = '', builtinValue = '', onPick, label, id, hook, builtinLabel }) {
  const pid = id || 'cc-fp' + (++uid);
  let cur = value, active = -1, typed = '', typedAt = 0, isOpen = false;
  const S = shared;
  const canAsk = typeof globalThis.queryLocalFonts === 'function' || sources.localFonts !== listLocalFonts;

  const face = el('span', { className: 'cc-fp-face', dataset: { fpFace: '' } });
  const caret = el('span', { className: 'bi bi-chevron-right cc-fp-caret', 'aria-hidden': 'true' });
  const button = el('button', { type: 'button', className: 'cc-select cc-fp-btn', id: pid + '-btn', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': pid + '-list', 'aria-label': label, title: label, dataset: { fpButton: '', ...(hook ? { [hook]: '' } : {}) } }, face, caret);
  const listbox = el('div', { className: 'cc-fp-list', id: pid + '-list', role: 'listbox', tabIndex: -1, 'aria-label': label, hidden: true, dataset: { fpList: '' } });
  const other = el('input', { type: 'text', className: 'cc-input cc-fp-other', maxLength: 80, 'aria-label': t('tstyle.fontpick.other.label'), placeholder: t('tstyle.fontpick.other.hint'), hidden: true, dataset: { fpOther: '' } });
  const root = el('span', { className: 'cc-fp', dataset: { fontPicker: '' } }, button, listbox, other);

  const groupLabel = { builtin: t('tstyle.fontpick.g.builtin'), shx: t('tstyle.fontpick.g.shx'), common: t('tstyle.fontpick.g.common'), system: t('tstyle.fontpick.g.system') };
  const groups = () => buildFontGroups({
    builtin: builtinValue, builtinLabel: builtinLabel || t('tstyle.builtin'),
    shx: (() => { try { return sources.shxNames() || []; } catch { return []; } })(),
    common: FONT_LIST, system: S.system,
  });

  function showValue() {
    const shown = cur || builtinValue;
    face.textContent = shown || builtinLabel || t('tstyle.builtin');
    face.style.fontFamily = (shown && faceOf(shown)) || '';
  }

  let items = [];
  function build() {
    const gs = groups();
    items = flatItems(gs);
    const rows = [];
    let n = 0;
    for (const g of gs) {
      const gid = `${pid}-g-${g.key}`;
      const opts = g.items.map((it) => {
        const idx = n++;
        const sel = it.value === (cur || builtinValue) || (it.value && it.value.toLowerCase() === String(cur || '').toLowerCase());
        const o = el('div', { role: 'option', id: `${pid}-o${idx}`, className: 'cc-fp-opt' + (sel ? ' is-sel' : ''), 'aria-selected': String(!!sel), dataset: { fpValue: it.value, fpIndex: String(idx) } }, it.label);
        if (it.face) o.style.fontFamily = it.face;
        o.addEventListener('pointerdown', (e) => e.preventDefault());   // keep the list's focus
        o.addEventListener('click', () => pick(it.value));
        o.addEventListener('pointermove', (e) => { if (moved(e) && active !== idx) setActive(idx, false); });
        return o;
      });
      rows.push(el('div', { role: 'group', 'aria-labelledby': gid, className: 'cc-fp-group' }, el('div', { className: 'cc-fp-head', id: gid, role: 'presentation' }, groupLabel[g.key]), ...opts));
    }
    // This computer: Studio fills it itself; Chromium asks on click; Firefox and Safari have no such group.
    if (S.localState === 'none' && canAsk && !bridgeFonts()) {
      const b = el('button', { type: 'button', className: 'cc-fp-local', dataset: { fpLocal: '' } }, t('tstyle.fontpick.local'));
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('click', askLocal);
      rows.push(el('div', { className: 'cc-fp-group' }, el('div', { className: 'cc-fp-head', role: 'presentation' }, groupLabel.system), b));
    } else if (S.localState === 'asking') rows.push(el('div', { className: 'cc-fp-msg', role: 'presentation' }, t('tstyle.fontpick.local.asking')));
    else if (S.localState === 'refused') rows.push(el('div', { className: 'cc-fp-msg', role: 'presentation', dataset: { fpRefused: '' } }, t('tstyle.fontpick.local.refused')));
    const oi = n;
    const oo = el('div', { role: 'option', id: `${pid}-o${oi}`, className: 'cc-fp-opt cc-fp-otheropt', 'aria-selected': 'false', dataset: { fpOtherOpt: '', fpIndex: String(oi) } }, t('tstyle.fontpick.other'));
    oo.addEventListener('pointerdown', (e) => e.preventDefault());
    oo.addEventListener('click', openOther);
    oo.addEventListener('pointermove', (e) => { if (moved(e) && active !== oi) setActive(oi, false); });
    rows.push(oo);
    items = [...items, { value: null, label: t('tstyle.fontpick.other') }];
    listbox.replaceChildren(...rows);
  }

  let px = -1, py = -1;   // a list that opens under a resting mouse must not take the keyboard's place: only a real move counts
  const moved = (e) => { const m = e.clientX !== px || e.clientY !== py; px = e.clientX; py = e.clientY; return m; };

  function setActive(i, scroll = true) {
    const all = listbox.querySelectorAll('[role=option]');
    if (!all.length) return;
    active = Math.max(0, Math.min(all.length - 1, i));
    all.forEach((o, k) => o.classList.toggle('is-active', k === active));
    const o = all[active];
    listbox.setAttribute('aria-activedescendant', o.id);
    if (scroll) o.scrollIntoView({ block: 'nearest' });
  }

  function place() {
    const r = button.getBoundingClientRect();
    const below = innerHeight - r.bottom, above = r.top;
    const h = Math.min(320, Math.max(below, above) - 12);
    listbox.style.minWidth = Math.max(r.width, 200) + 'px';
    listbox.style.maxHeight = Math.max(120, h) + 'px';
    listbox.style.left = Math.max(4, Math.min(r.left, innerWidth - Math.max(r.width, 200) - 8)) + 'px';
    if (below >= 200 || below >= above) { listbox.style.top = r.bottom + 2 + 'px'; listbox.style.bottom = ''; }
    else { listbox.style.bottom = innerHeight - r.top + 2 + 'px'; listbox.style.top = ''; }
  }

  const outside = (e) => { if (!root.contains(e.target)) close(); };
  async function open() {
    if (isOpen) return;
    other.hidden = true;
    isOpen = true; typed = '';
    if (bridgeFonts() && S.localState === 'none') { const l = await bridgeFonts(); S.system = systemFamilies(l); S.localState = 'done'; }
    build();
    listbox.hidden = false; place();
    button.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside, true);
    addEventListener('resize', place);
    const at = items.findIndex((it) => it.value !== null && it.value.toLowerCase() === String(cur || builtinValue).toLowerCase());
    setActive(at < 0 ? 0 : at);
    listbox.focus({ preventScroll: true });
  }
  function close(refocus = false) {
    if (!isOpen) return;
    isOpen = false;
    listbox.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    removeEventListener('resize', place);
    if (refocus) button.focus();
  }
  function pick(v) {
    close(true);
    commit(v);
  }
  function commit(v) {
    const next = v === builtinValue ? builtinValue : cleanFontName(v);
    cur = next; showValue();
    other.hidden = true;
    if (onPick) onPick(next);
  }
  function openOther() {
    close();
    other.hidden = false; other.value = cur || '';
    other.focus(); other.select();
  }
  async function askLocal() {
    S.localState = 'asking'; build(); setActive(active);
    let l = null;
    try { l = await sources.localFonts(); } catch { l = []; }
    if (l === null) { S.localState = 'unsupported'; }
    else if (!l.length) { S.localState = 'refused'; }
    else { S.system = systemFamilies(l); S.localState = 'done'; }
    if (isOpen) { build(); setActive(active); listbox.focus({ preventScroll: true }); }
  }

  button.addEventListener('click', () => (isOpen ? close(true) : open()));
  button.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); open(); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) e.stopPropagation();
  });
  listbox.addEventListener('keydown', (e) => {
    e.stopPropagation();
    const k = e.key;
    if (k === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (k === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (k === 'Home') { e.preventDefault(); setActive(0); }
    else if (k === 'End') { e.preventDefault(); setActive(items.length - 1); }
    else if (k === 'PageDown') { e.preventDefault(); setActive(active + 8); }
    else if (k === 'PageUp') { e.preventDefault(); setActive(active - 8); }
    else if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      const it = items[active];
      if (!it) return;
      if (it.value === null) openOther(); else pick(it.value);
    }
    else if (k === 'Escape') { e.preventDefault(); close(true); }
    else if (k === 'Tab') { close(); }
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now();
      typed = now - typedAt > 700 ? k : typed + k; typedAt = now;
      const j = typeAhead(items, active, typed);
      if (j >= 0) setActive(j);
    }
  });
  listbox.addEventListener('focusout', (e) => { if (isOpen && !root.contains(e.relatedTarget) && e.relatedTarget !== null) close(); });
  other.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); commit(other.value); button.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); other.hidden = true; button.focus(); }
  });
  other.addEventListener('change', () => { if (!other.hidden) commit(other.value); });

  showValue();
  return {
    root, button, listbox, other,
    setValue(v) { cur = v || ''; showValue(); },
    value: () => cur,
    refresh() { showValue(); if (isOpen) { build(); setActive(active); } },
    open, close,
  };
}
