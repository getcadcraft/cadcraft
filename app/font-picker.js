/* SPDX-License-Identifier: Apache-2.0 */
/**
 * font-picker.js — one font dropdown for the Text style dialog and the MTEXT editor (0.13 FX.831). DOM code; the lists it shows are
 * font-list.js's (DOM-free). A button that shows the current font in its own face opens a listbox with the WHOLE list, whatever is set:
 * Built-in, SHX fonts in this drawing (only when some are loaded), Common fonts, This computer, and Other… to type any name.
 *
 *   setFontSources({ desktop, shxNames, localFonts })   once, by cadcraft.js: the Studio bridge (systemFonts()), a function that
 *                                                       returns the loaded SHX font names, and the browser-font lister (tests pass fakes)
 *   createFontPicker({ el, t, value, builtinValue, onPick, label, id, hook, builtinLabel })   hook: a data-* name put on the button (tests)  → { root, button, setValue(v), value(), refresh(), open(), close(), isOpen(), refreshSample() }
 *
 * A host with its own font set (PartCraft's sketch text, through tools/draftkit) passes three options more (MW.655): groups(system) → the
 * groups to list instead of buildFontGroups; describe(value) → { text, face } for the button (values are then kept as they are);
 * other: false leaves the "Other…" row out.
 *
 * MW.702: a host that has words to show passes sample (a string, or a function giving the current words): each row then writes those
 * words in that font, cut after 24 characters, with the font's name smaller beside them (no words, or a font the page cannot draw such
 * as SHX: the name alone, as before). Rows are drawn as they scroll into view; refreshSample() follows words that change while the
 * list is open. builtinFace (a string, or a function) is the face of the built-in row; keep(node) names the places outside the picker that leave the list open;
 * onClose() is told when the list closes. MW.1118: onActive(value | null) is told the font row the list is on (pointer or keys) while it is open, and null when it closes.
 *
 * A search box sits at the top of the open list (MW.209): it hides the rows that do not contain the text and is empty at every opening.
 *
 * Keys in the search box: Down goes into the list, Enter picks the first font left (the highlighted one when nothing is typed),
 * Escape empties the box, then closes.
 * Keys in the list: Down/Up/Home/End move (Up from the first row goes to the box), Enter or Space picks, Escape empties a filled box,
 * else closes (the dialog stays), letters jump to a font (type-ahead).
 */
import { FONT_LIST } from './font.js';
import { buildFontGroups, flatItems, filterGroups, systemFamilies, typeAhead, cleanFontName, faceOf } from './font-list.js';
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

const SAMPLE_MAX = 24;   // characters of the words a row writes
let uid = 0;
export function createFontPicker({ el, t, value = '', builtinValue = '', onPick, label, id, hook, builtinLabel, groups: hostGroups, describe, other: withOther = true, sample, builtinFace, keep, onClose, onActive }) {
  const pid = id || 'cc-fp' + (++uid);
  let cur = value, active = -1, typed = '', typedAt = 0, isOpen = false, tried;
  const S = shared;
  const canAsk = typeof globalThis.queryLocalFonts === 'function' || sources.localFonts !== listLocalFonts;

  const face = el('span', { className: 'cc-fp-face', dataset: { fpFace: '' } });
  const caret = el('span', { className: 'bi bi-chevron-right cc-fp-caret', 'aria-hidden': 'true' });
  const button = el('button', { type: 'button', className: 'cc-select cc-fp-btn', id: pid + '-btn', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': pid + '-list', 'aria-label': label, title: label, dataset: { fpButton: '', ...(hook ? { [hook]: '' } : {}) } }, face, caret);
  const listbox = el('div', { className: 'cc-fp-list', id: pid + '-list', role: 'listbox', tabIndex: -1, 'aria-label': label, dataset: { fpList: '' } });
  const search = el('input', { type: 'search', className: 'cc-input cc-fp-search', maxLength: 80, autocomplete: 'off', spellcheck: 'false', 'aria-label': t('tstyle.fontpick.search.label'), 'aria-controls': pid + '-list', placeholder: t('tstyle.fontpick.search.hint'), dataset: { fpSearch: '' } });
  const none = el('div', { className: 'cc-fp-msg cc-fp-none', role: 'status', hidden: true, dataset: { fpNone: '' } });
  const pop = el('div', { className: 'cc-fp-pop', hidden: true, dataset: { fpPop: '' } }, search, none, listbox);
  const other = el('input', { type: 'text', className: 'cc-input cc-fp-other', maxLength: 80, 'aria-label': t('tstyle.fontpick.other.label'), placeholder: t('tstyle.fontpick.other.hint'), hidden: true, dataset: { fpOther: '' } });
  const root = el('span', { className: 'cc-fp', dataset: { fontPicker: '' } }, button, pop, other);

  const groupLabel = { builtin: t('tstyle.fontpick.g.builtin'), shx: t('tstyle.fontpick.g.shx'), common: t('tstyle.fontpick.g.common'), system: t('tstyle.fontpick.g.system') };
  const groups = () => (hostGroups ? hostGroups(S.system) : buildFontGroups({
    builtin: builtinValue, builtinLabel: builtinLabel || t('tstyle.builtin'),
    shx: (() => { try { return sources.shxNames() || []; } catch { return []; } })(),
    common: FONT_LIST, system: S.system,
  }));

  function showValue() {
    if (describe) { const d = describe(cur || builtinValue); face.textContent = d.text; face.style.fontFamily = d.face || ''; return; }
    const shown = cur || builtinValue;
    face.textContent = shown || builtinLabel || t('tstyle.builtin');
    face.style.fontFamily = (shown && faceOf(shown)) || '';
  }

  // MW.702: the words to write in each font ('' = the rows show the names alone).
  const sampleText = () => {
    const raw = typeof sample === 'function' ? sample() : sample;
    const c = Array.from(String(raw ?? '').replace(/\u200b/g, '').replace(/\s+/g, ' ').trim());
    return c.length > SAMPLE_MAX ? c.slice(0, SAMPLE_MAX).join('').trimEnd() + '\u2026' : c.join('');
  };
  let words = '';
  const faced = new Map();   // option element → { label, face }: the rows that can write the words
  let watch = null;          // draws a row's words when it comes into view
  const draw = (o) => {
    const s = o.querySelector('.cc-fp-sample');
    if (!s) return;
    s.textContent = words;
    s.style.fontFamily = faced.get(o).face;
  };
  function dress(o) {
    const { label: name, face: family } = faced.get(o);
    o.classList.toggle('has-sample', !!words);
    if (words) {
      o.style.fontFamily = '';
      o.setAttribute('aria-label', name);
      o.replaceChildren(el('span', { className: 'cc-fp-sample', dir: 'auto', 'aria-hidden': 'true' }, '\u00a0'), el('span', { className: 'cc-fp-name' }, name));
    } else {
      o.removeAttribute('aria-label');
      o.style.fontFamily = family;
      o.replaceChildren(name);
    }
  }
  function watchRows() {
    watch?.disconnect();
    watch = null;
    if (!words) return;
    if (!globalThis.IntersectionObserver) { for (const o of faced.keys()) draw(o); return; }
    watch = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { draw(e.target); watch?.unobserve(e.target); } }, { root: listbox, rootMargin: '60px' });
    for (const o of faced.keys()) watch.observe(o);
  }
  function refreshSample() {
    if (!isOpen) return;
    const next = sampleText();
    if (next === words) return;
    const turned = !next !== !words;
    words = next;
    for (const o of faced.keys()) dress(o);
    watchRows();
    if (turned) { place(); setActive(active); }
  }

  let items = [], shownGroups = [];
  function build() {
    const gs = groups();
    shownGroups = gs;
    items = flatItems(gs);
    words = sampleText();
    faced.clear();
    const rows = [];
    let n = 0;
    for (const g of gs) {
      const gid = `${pid}-g-${g.key}`;
      const opts = g.items.map((it) => {
        const idx = n++;
        const sel = it.value === (cur || builtinValue) || (it.value && it.value.toLowerCase() === String(cur || '').toLowerCase());
        const o = el('div', { role: 'option', id: `${pid}-o${idx}`, className: 'cc-fp-opt' + (sel ? ' is-sel' : ''), 'aria-selected': String(!!sel), dataset: { fpValue: it.value, fpIndex: String(idx) } }, it.label);
        if (it.face) o.style.fontFamily = it.face;
        const family = it.face || (g.key === 'builtin' && (typeof builtinFace === 'function' ? builtinFace() : builtinFace)) || '';
        if (family && sample !== undefined) { faced.set(o, { label: it.label, face: family }); if (words) dress(o); }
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
    if (!withOther) { listbox.replaceChildren(...rows); applyFilter(); watchRows(); return; }
    const oi = n;
    const oo = el('div', { role: 'option', id: `${pid}-o${oi}`, className: 'cc-fp-opt cc-fp-otheropt', 'aria-selected': 'false', dataset: { fpOtherOpt: '', fpIndex: String(oi) } }, t('tstyle.fontpick.other'));
    oo.addEventListener('pointerdown', (e) => e.preventDefault());
    oo.addEventListener('click', () => openOther());
    oo.addEventListener('pointermove', (e) => { if (moved(e) && active !== oi) setActive(oi, false); });
    rows.push(oo);
    items = [...items, { value: null, label: t('tstyle.fontpick.other') }];
    listbox.replaceChildren(...rows);
    applyFilter();
    watchRows();
  }

  // Rows are hidden, never rebuilt, while a person types: a computer can have hundreds of fonts. Other... is never hidden.
  const shownOpts = () => [...listbox.querySelectorAll('[role=option]')].filter((o) => !o.hidden && !o.parentElement.hidden);
  function applyFilter() {
    const q = search.value;
    const hit = new Set(flatItems(filterGroups(shownGroups, q)).map((it) => it.value));
    let left = 0;
    for (const g of listbox.querySelectorAll('.cc-fp-group')) {
      const rows = g.querySelectorAll('[role=option]');
      let n = 0;
      for (const o of rows) { o.hidden = !hit.has(o.dataset.fpValue); if (!o.hidden) n++; }
      g.hidden = rows.length ? !n : !!q.trim();   // the "show my computer's fonts" group has no rows: it steps aside while searching
      left += n;
    }
    // that button stays reachable when nothing matches: the font searched for may be one the computer has not shown yet
    const local = listbox.querySelector('[data-fp-local]');
    if (local && !left) local.parentElement.hidden = false;
    none.hidden = !!left;
    none.textContent = left ? '' : t('tstyle.fontpick.search.none');
  }

  let px = -1, py = -1;   // a list that opens under a resting mouse must not take the keyboard's place: only a real move counts
  const moved = (e) => { const m = e.clientX !== px || e.clientY !== py; px = e.clientX; py = e.clientY; return m; };

  // MW.1118: onActive(value) while the list is open and the row is a font row; onActive(null) when it closes. Told only when it changes.
  function tell(v) {
    if (!onActive || !isOpen) return;
    const next = v === undefined || v === null || v === '' ? null : v;
    if (next === tried) return;
    tried = next;
    try { onActive(next); } catch { /* a host's preview must not break the list */ }
  }
  function setActive(i, scroll = true) {
    const all = listbox.querySelectorAll('[role=option]');
    if (!all.length) return;
    active = Math.max(0, Math.min(all.length - 1, i));
    if (all[active].hidden || all[active].parentElement.hidden) { const s = shownOpts()[0]; active = s ? Number(s.dataset.fpIndex) : active; }
    all.forEach((o, k) => o.classList.toggle('is-active', k === active));
    const o = all[active];
    listbox.setAttribute('aria-activedescendant', o.id);
    if (scroll) o.scrollIntoView({ block: 'nearest' });
    tell(o.dataset.fpValue);
  }

  /** Move by rows that are showing; Up from the first one goes back to the search box. */
  function step(d) {
    const idx = shownOpts().map((o) => Number(o.dataset.fpIndex));
    if (!idx.length) return;
    let at = idx.indexOf(active);
    if (at < 0) at = 0;
    if (d === -1 && at === 0) { search.focus({ preventScroll: true }); return; }
    setActive(idx[Math.max(0, Math.min(idx.length - 1, at + d))]);
  }

  function place() {
    const r = button.getBoundingClientRect();
    const below = innerHeight - r.bottom, above = r.top;
    const under = below >= 200 || below >= above || !!(keep && below >= 150);   // keep: a host's words box sits above, do not cover it
    const h = Math.min(320, (under ? below : above) - 12);   // the room on the side it opens to
    pop.style.minWidth = Math.max(r.width, 200) + 'px';
    pop.style.maxHeight = Math.max(150, h) + 'px';
    pop.style.width = '';
    pop.style.maxWidth = words ? Math.min(416, innerWidth - 12) + 'px' : '';   // room for the words beside the names
    const w = Math.max(pop.offsetWidth, r.width, 200, words ? Math.min(352, innerWidth - 12) : 0);
    pop.style.width = w + 'px';   // the width stays while the search hides rows
    pop.style.left = Math.max(4, Math.min(r.left, innerWidth - w - 8)) + 'px';
    if (under) { pop.style.top = r.bottom + 2 + 'px'; pop.style.bottom = ''; }
    else { pop.style.bottom = innerHeight - r.top + 2 + 'px'; pop.style.top = ''; }
  }

  // The search box takes the page's text selection with it. A picker beside an editable text (the MTEXT editor) keeps the selection
  // made there and puts it back, so the picked font lands on the words that were selected.
  let kept = null;
  function keepSelection() {
    const s = getSelection(), r = s && s.rangeCount ? s.getRangeAt(0) : null;
    const host = r && (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement);
    kept = host && host.isContentEditable ? r.cloneRange() : null;
  }
  function restoreSelection() {
    if (!kept || !kept.startContainer.isConnected) return;
    const s = getSelection();
    s.removeAllRanges(); s.addRange(kept);
  }

  const holds = (n) => !!(keep && n && keep(n));
  const outside = (e) => { if (!root.contains(e.target) && !holds(e.target)) close(); };
  async function open() {
    if (isOpen) return;
    other.hidden = true;
    isOpen = true; typed = '';
    keepSelection();
    if (bridgeFonts() && S.localState === 'none') { const l = await bridgeFonts(); S.system = systemFamilies(l); S.localState = 'done'; }
    search.value = '';
    build();
    pop.hidden = false; place();
    button.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside, true);
    addEventListener('resize', place);
    const at = items.findIndex((it) => it.value !== null && it.value.toLowerCase() === String(cur || builtinValue).toLowerCase());
    setActive(at < 0 ? 0 : at);
    search.focus({ preventScroll: true });
  }
  function close(refocus = false) {
    if (!isOpen) return;
    isOpen = false;
    pop.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    removeEventListener('resize', place);
    watch?.disconnect(); watch = null;
    if (refocus) { restoreSelection(); button.focus(); }
    if (onActive && tried !== null && tried !== undefined) { tried = null; try { onActive(null); } catch { /* ignore */ } }
    tried = undefined;
    if (onClose) onClose();
  }
  function pick(v) {
    close(true);
    commit(v);
  }
  function commit(v) {
    const next = v === builtinValue || describe ? v : cleanFontName(v);
    cur = next; showValue();
    other.hidden = true;
    if (onPick) onPick(next);
  }
  function openOther(typedName) {
    // a search that found no font is a name the person wants: offer it as it is
    const wanted = typeof typedName === 'string' ? typedName : (search.value.trim() && !none.hidden ? search.value : '');
    close();
    other.hidden = false; other.value = cleanFontName(wanted) || cur || '';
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
  function clearSearch() {
    search.value = '';
    applyFilter();
    setActive(active);
  }
  search.addEventListener('input', () => {
    applyFilter();
    const first = shownOpts()[0];
    if (first) setActive(Number(first.dataset.fpIndex));
  });
  search.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.isComposing) return;
    const k = e.key;
    if (k === 'ArrowDown') {
      e.preventDefault();
      const first = shownOpts()[0];
      if (!first) return;
      if (!shownOpts().some((o) => Number(o.dataset.fpIndex) === active)) setActive(Number(first.dataset.fpIndex));
      else setActive(active);
      listbox.focus({ preventScroll: true });
    } else if (k === 'Enter') {
      e.preventDefault();
      // nothing typed: the highlighted row (the font in use), so Enter right after opening changes nothing by surprise
      const o = (!search.value.trim() && shownOpts().find((x) => Number(x.dataset.fpIndex) === active)) || shownOpts()[0];
      if (!o) return;
      if (!('fpOtherOpt' in o.dataset)) pick(o.dataset.fpValue);
      else openOther(search.value);   // nothing matches: the typed name goes into Other... as it is
    } else if (k === 'Escape') {
      e.preventDefault();
      if (search.value) clearSearch(); else close(true);
    } else if (k === 'Tab' && e.shiftKey) { e.preventDefault(); close(true); }
  });

  button.addEventListener('click', () => (isOpen ? close(true) : open()));
  button.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); open(); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) e.stopPropagation();
  });
  listbox.addEventListener('keydown', (e) => {
    e.stopPropagation();
    const k = e.key;
    if (e.target !== listbox && e.target.closest('button')) return;   // the "show my fonts" button keeps its own keys
    if (k === 'ArrowDown') { e.preventDefault(); step(1); }
    else if (k === 'ArrowUp') { e.preventDefault(); step(-1); }
    else if (k === 'Home') { e.preventDefault(); const o = shownOpts()[0]; if (o) setActive(Number(o.dataset.fpIndex)); }
    else if (k === 'End') { e.preventDefault(); setActive(items.length - 1); }
    else if (k === 'PageDown') { e.preventDefault(); step(8); }
    else if (k === 'PageUp') { e.preventDefault(); step(-8); }
    else if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      const it = items[active];
      if (!it || !shownOpts().some((o) => Number(o.dataset.fpIndex) === active)) return;
      if (it.value === null) openOther(); else pick(it.value);
    }
    else if (k === 'Escape') {
      e.preventDefault();
      if (search.value) { clearSearch(); search.focus({ preventScroll: true }); } else close(true);
    }
    else if (k === 'Tab') { if (e.shiftKey) { e.preventDefault(); search.focus(); } else close(); }
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now();
      typed = now - typedAt > 700 ? k : typed + k; typedAt = now;
      const rows = shownOpts().map((o) => Number(o.dataset.fpIndex));
      const j0 = typeAhead(rows.map((i) => items[i]), rows.indexOf(active), typed);
      const j = j0 < 0 ? -1 : rows[j0];
      if (j >= 0) setActive(j);
    }
  });
  pop.addEventListener('focusout', (e) => { if (isOpen && !root.contains(e.relatedTarget) && e.relatedTarget !== null && !holds(e.relatedTarget)) close(); });
  other.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); const v = other.value; other.hidden = true; restoreSelection(); button.focus(); commit(v); }
    else if (e.key === 'Escape') { e.preventDefault(); other.hidden = true; button.focus(); }
  });
  other.addEventListener('change', () => { if (!other.hidden) commit(other.value); });

  showValue();
  return {
    root, button, listbox, other,
    setValue(v) { cur = v || ''; showValue(); },
    value: () => cur,
    refresh() { showValue(); if (isOpen) { build(); setActive(active); } },
    open, close, refreshSample,
    isOpen: () => isOpen,
  };
}
