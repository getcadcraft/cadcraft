/* SPDX-License-Identifier: Apache-2.0 */
/**
 * color-dialog.js — CadCraft's own color dialog (FX.843, s-2497). One dialog for every place that sets a drawing color, in place of the system picker:
 *
 *   Basic         (FX.1340) twelve everyday index colors and the person's own palettes, "My colors" first (localStorage `cadcraft.colors.palettes`). The
 *                 dialog opens here when the color now is one this tab holds, unless the person last chose Index color: then it opens as it did before.
 *   Index color   the 255 numbered colors laid out as drafters know them (24 hues, five lighter and five darker rows), the 9 standard and 6 gray swatches,
 *                 ByLayer / ByBlock where they make sense, a box that takes a number 1-255 or a name such as red
 *   True color    a saturation/brightness square, a hue slider, RGB and hex boxes
 *   Color books   (FX.860, only where the name is kept: `books`) named colors from files the person loads (color-books.js); a pick is a true color that keeps
 *                 its book and color name (book-color.js). No book comes with the app.
 *   Recent        the colors used in this drawing, and the ones last picked in this browser (localStorage `cadcraft.colors.recent`)
 *
 * The 255 RGB values are never typed here: they come from doc.js `aciHex`, the table the DXF/DWG readers, the drawing and the plot styles already use.
 * A color is the value an object carries: null = ByLayer, 0 = ByBlock, 1-255 = an index (kept as an index in the file: DXF group 62), '#rrggbb' = a true color
 * (DXF group 420). Index 7 is drawn in the page's ink color, so it reads on a white and on a dark background.
 *
 *   setupColors({ root, view, aciNames, focusBack })   once, from cadcraft.js
 *   openColor({ value, title, byLayer, byBlock, doc, asHex, books, onBook }) → Promise<value | undefined>   (undefined = cancelled; books offers the
 *                 Color books tab, and onBook({ book, name, color }) is called before the promise resolves when a book's color was chosen)
 *   colorButton({ value, label, byLayer, byBlock, asHex, doc, onChange, books, book }) → <button> with .value and .bookColor (the last pick's book color);
 *                 fires 'input' and 'change' after an accepted pick
 *   parseColor(text, names) / aciLayout() / hsvToRgb / rgbToHex / hexToRgb — DOM-free helpers (tested in Node)
 */
import { aciHex } from './doc.js';
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { bookLabel, bookOf, makeBookColor } from './book-color.js';   // FX.860
import { readColorBook, searchColors, loadBooks, addBook, removeBook, ColorBookError, MAX_BYTES, MAX_BOOKS } from './color-books.js';

// ---------------------------------------------------------------------------------------------------------------- DOM-free helpers

/** The index grid as drafters know it: [top block rows, bottom block rows, standard row, gray row]. 24 hue columns (10, 20 … 240); the top block steps 0 2 4 6 8, the bottom 9 7 5 3 1. */
export function aciLayout() {
  const row = (k) => Array.from({ length: 24 }, (_, c) => 10 * (c + 1) + k);
  return { top: [0, 2, 4, 6, 8].map(row), bottom: [9, 7, 5, 3, 1].map(row), standard: [1, 2, 3, 4, 5, 6, 7, 8, 9], grays: [250, 251, 252, 253, 254, 255] };
}
const EN_NAMES = { red: 1, yellow: 2, green: 3, cyan: 4, blue: 5, magenta: 6, white: 7, black: 7, ink: 7, gray: 8, grey: 8 };
const hex2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
export const rgbToHex = (r, g, b) => '#' + hex2(r) + hex2(g) + hex2(b);
export function hexToRgb(h) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(h).trim());
  if (!m) return null;
  const s = m[1].length === 3 ? m[1].split('').map((x) => x + x).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
}
export function hsvToRgb(h, s, v) {   // h 0-360, s and v 0-1
  const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)].map((x) => Math.round(x * 255));
}
export function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, mx ? d / mx : 0, mx];
}
/**
 * What a person typed in the number box → { value } (null = ByLayer, 0 = ByBlock, 1-255, '#rrggbb') or null when it is not a color.
 * Takes 1-255, an English name or a name from `names` ({ 1: 'Red', … }, the app's language), bylayer / byblock (also "by layer"), #rgb, #rrggbb and "r,g,b".
 */
export function parseColor(text, names = {}) {
  const s = String(text ?? '').trim().toLowerCase();
  if (!s) return null;
  if (/^by\s*layer$/.test(s)) return { value: null };
  if (/^by\s*block$/.test(s)) return { value: 0 };
  if (/^\d{1,3}$/.test(s)) { const n = parseInt(s, 10); return n >= 1 && n <= 255 ? { value: n } : null; }
  if (/^#[0-9a-f]{3}$|^#[0-9a-f]{6}$/.test(s)) return { value: rgbToHex(...hexToRgb(s)).toLowerCase() };
  const rgb = /^(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})$/.exec(s);
  if (rgb) { const v = rgb.slice(1).map(Number); return v.every((x) => x <= 255) ? { value: rgbToHex(...v) } : null; }
  if (s in EN_NAMES) return { value: EN_NAMES[s] };
  for (const [k, n] of Object.entries(names)) if (String(n).toLowerCase() === s && +k >= 1 && +k <= 255) return { value: +k };
  return null;
}

// ---------------------------------------------------------------------------------------------------------------- state shared with the app

let APP = { root: null, view: null, aciNames: {}, focusBack: () => {} };
export function setupColors(o) { APP = { ...APP, ...o }; }
const inkOf = () => { try { return APP.view?.colors?.ink || '#000000'; } catch { return '#000000'; } };
/** The color a value draws in on screen: index 7 = the page's ink. */
export function cssOf(v) {
  if (v === null || v === undefined || v === 0) return null;
  if (typeof v === 'string') return v;
  if (v === 7) return inkOf();
  const h = aciHex(v);
  return h === 'ink' ? inkOf() : h;
}
const KEY = 'cadcraft.colors.recent';
const sameVal = (a, b) => (typeof a === 'string' || typeof b === 'string' ? String(a).toLowerCase() === String(b).toLowerCase() : a === b);
function recentBrowser() {
  try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(validPick).slice(0, 16) : []; } catch { return []; }
}
const validPick = (v) => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 255) || (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v));
const session = new WeakMap();   // doc → colors picked in this drawing this session, newest first
function remember(doc, v) {
  if (!validPick(v)) return;
  const keep = (a) => [v, ...a.filter((x) => !sameVal(x, v))].slice(0, 16);
  try { localStorage.setItem(KEY, JSON.stringify(keep(recentBrowser()))); } catch { /* storage off: the session list still works */ }
  if (doc) session.set(doc, keep(session.get(doc) || []));
}
/** The colors this drawing uses: the ones picked here first, then the layers' and the objects' (newest objects first). */
export function usedColors(doc) {
  const out = [], add = (v) => { if (validPick(v) && !out.some((x) => sameVal(x, v))) out.push(v); };
  if (!doc) return out;
  for (const v of session.get(doc) || []) add(v);
  const es = [...(doc.entities?.values?.() || [])];
  for (let i = es.length - 1; i >= 0 && out.length < 24; i--) add(es[i].color);
  for (const l of doc.layers?.values?.() || []) add(l.color);
  return out.slice(0, 24);
}

function labelOf(v) {
  if (v === null || v === undefined) return t('app.by_layer');
  if (v === 0) return t('app.by_block');
  if (typeof v === 'string') return t('colordlg.now.true', { hex: v.toLowerCase() });
  const nm = APP.aciNames[v];
  return t('colordlg.now.index', { n: v, name: nm ? ' (' + nm + ')' : '' });
}

// ---------------------------------------------------------------------------------------------------------------- basic colors and own palettes (FX.1340)

/** The Basic tab's colors, as index colors (they stay indexes in the file): red, orange, yellow, green, cyan, blue, purple, magenta, 7 (ink), three grays. */
export const BASIC = [1, 30, 2, 3, 4, 5, 200, 6, 7, 251, 8, 9];
const PAL_KEY = 'cadcraft.colors.palettes', TAB_KEY = 'cadcraft.colors.tab', PAL_MAX = 32, PAL_COLORS = 64;
/** Stored palettes, cleaned: { sel, list: [{ id, name, colors }] }. The first is always "My colors" (id 'mine', its name is not stored). */
export function cleanPalettes(raw) {
  const seen = new Set(), list = [];
  for (const p of Array.isArray(raw?.list) ? raw.list : []) {
    const id = String(p?.id ?? ''), name = String(p?.name ?? '').trim().slice(0, 40);
    if (!/^[a-z0-9]{1,16}$/.test(id) || seen.has(id) || (id !== 'mine' && !name)) continue;
    seen.add(id);
    const colors = [];
    for (const v of Array.isArray(p.colors) ? p.colors : []) if (validPick(v) && colors.length < PAL_COLORS && !colors.some((x) => sameVal(x, v))) colors.push(v);
    list.push({ id, name: id === 'mine' ? '' : name, colors });
  }
  const mine = list.find((p) => p.id === 'mine') || { id: 'mine', name: '', colors: [] };
  const out = [mine, ...list.filter((p) => p !== mine)].slice(0, PAL_MAX);
  return { sel: out.some((p) => p.id === raw?.sel) ? raw.sel : 'mine', list: out };
}
let palMemory = null;   // storage off: the palettes still last as long as the page
function loadPalettes() {
  try { const raw = localStorage.getItem(PAL_KEY); if (raw) return cleanPalettes(JSON.parse(raw)); } catch { /* storage off or damaged */ }
  return cleanPalettes(palMemory);
}
function savePalettes(v) { palMemory = v; try { localStorage.setItem(PAL_KEY, JSON.stringify(v)); } catch { /* storage off */ } }
const chosenTab = () => { try { const k = localStorage.getItem(TAB_KEY); return k === 'basic' || k === 'index' ? k : null; } catch { return null; } };
/** Basic or Index color is where the dialog opens; a visit to True color or Recent changes nothing. */
const keepTab = (k) => { if (k !== 'basic' && k !== 'index') return; try { localStorage.setItem(TAB_KEY, k); } catch { /* storage off */ } };

// ---------------------------------------------------------------------------------------------------------------- color books (FX.860)

const BOOK_ROWS = 300;   // rows drawn at once: the search box narrows a long book
let lastBook = '';       // the book shown last, kept while the page lasts

/** The Color books tab: the books the person loaded (color-books.js), a search box and their names. pick(bookColor) on a chosen name; done() accepts. */
function booksTab({ pick, done }) {
  const file = el('input', { type: 'file', accept: '.acb,.ase,.aco,.gpl,.pal', hidden: true, dataset: { cdBookFile: '' } });
  const load = el('button', { type: 'button', className: 'btn-line btn-xs-cc', dataset: { cdBookLoad: '' } }, t('colorbook.load'));
  const sel = el('select', { className: 'field-cc cc-cd-palsel', 'aria-label': t('colorbook.pick'), dataset: { cdBook: '' } });
  const remove = el('button', { type: 'button', className: 'btn-line btn-danger btn-xs-cc', dataset: { cdBookRemove: '' } });
  const search = el('input', { type: 'search', className: 'cc-input cc-cd-booksearch', placeholder: t('colorbook.search'), 'aria-label': t('colorbook.search'), autocomplete: 'off', spellcheck: 'false', dataset: { cdBookSearch: '' } });
  const list = el('div', { className: 'cc-cd-booklist', role: 'listbox', 'aria-label': t('colorbook.list'), dataset: { cdBookList: '' } });
  const more = el('p', { className: 'cc-note', role: 'status' });
  const said = el('p', { className: 'cc-note', role: 'status', 'aria-live': 'polite', dataset: { cdBookNote: '' } });
  const bookRow = el('div', { className: 'cc-cd-palrow' }, sel, remove);
  const pane = el('div', { className: 'cc-cd-pane', role: 'tabpanel', hidden: true, dataset: { cdPane: 'books' } }, el('div', { className: 'cc-cd-palrow' }, load, file), bookRow, search, list, more, said);
  let shown = [], sure = false, named = null, books = [];
  const book = () => books.find((b) => b.name === sel.value) || null;
  const mark = () => {
    const b = book(), rows = [...list.children];
    const at = named && b ? shown.findIndex((c) => c.name === named.name && c.color === named.color && makeBookColor(b.name, c.name, c.color)?.book === named.book) : -1;
    rows.forEach((r, i) => { r.classList.toggle('is-on', i === at); r.setAttribute('aria-selected', String(i === at)); r.tabIndex = i === Math.max(0, at) ? 0 : -1; });
  };
  const fillList = () => {
    const b = book(), found = b ? searchColors(b.colors, search.value) : [];
    shown = found.slice(0, BOOK_ROWS);
    list.replaceChildren(...shown.map((c) => el('button', { type: 'button', role: 'option', className: 'cc-cd-bookrow' },
      el('span', { className: 'cc-cd-sw', style: 'background:' + c.color, 'aria-hidden': 'true' }), el('span', { className: 'cc-cd-bookname' }, c.name))));
    more.textContent = found.length > shown.length ? t('colorbook.more', { n: found.length - shown.length }) : b && !found.length ? t('colorbook.nomatch') : '';
    mark();
  };
  const noSure = () => { sure = false; remove.textContent = t('colorbook.remove'); };
  const fill = () => {
    books = loadBooks();
    sel.replaceChildren(...books.map((b) => el('option', { value: b.name }, b.name)));
    if (books.length) sel.value = books.some((b) => b.name === lastBook) ? lastBook : books[0].name;
    bookRow.hidden = search.hidden = list.hidden = !books.length;
    noSure();
    if (!books.length) said.textContent = t('colorbook.none');
    fillList();
  };
  const pickRow = (i) => {
    const c = shown[i], b = book();
    if (!c || !b) return;
    pick(makeBookColor(b.name, c.name, c.color));
    list.children[i].focus();
  };
  load.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    try {
      if (f.size > MAX_BYTES) throw new ColorBookError(t('colorbook.err.big'));
      const got = readColorBook(new Uint8Array(await f.arrayBuffer()), f.name);
      const { kept, full } = addBook(got);
      if (full) { said.textContent = t('colorbook.full', { n: MAX_BOOKS }); return; }
      lastBook = got.name; search.value = ''; fill();
      said.textContent = [t('colorbook.loaded', { name: got.name, n: got.colors.length }), got.approx ? t('colorbook.approx', { n: got.approx }) : '', got.skipped ? t('colorbook.skipped', { n: got.skipped }) : '', kept ? '' : t('colorbook.notkept')].filter(Boolean).join(' ');
    } catch (err) {
      if (!(err instanceof ColorBookError)) console.warn(err);
      said.textContent = err instanceof ColorBookError ? err.message : t('colorbook.err.damaged');
    }
  });
  sel.addEventListener('change', () => { lastBook = sel.value; noSure(); search.value = ''; said.textContent = ''; fillList(); });
  sel.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
  remove.addEventListener('click', () => {
    if (!sure) { sure = true; remove.textContent = t('colorbook.remove.sure', { name: sel.value }); return; }
    removeBook(sel.value); said.textContent = ''; fill(); load.focus();
  });
  search.addEventListener('input', fillList);
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); pickRow(0); } });
  const rowAt = (e) => [...list.children].indexOf(e.target.closest('.cc-cd-bookrow'));
  list.addEventListener('click', (e) => { const i = rowAt(e); if (i >= 0) pickRow(i); });
  list.addEventListener('dblclick', (e) => { if (rowAt(e) >= 0) done(); });
  list.addEventListener('keydown', (e) => {
    const i = rowAt(e);
    if (i < 0) return;
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: shown.length - 1, PageDown: i + 8, PageUp: i - 8 }[e.key];
    if (to !== undefined) { e.preventDefault(); pickRow(Math.max(0, Math.min(shown.length - 1, to))); } else if (e.key === 'Enter') { e.preventDefault(); pickRow(i); done(); }
  });
  return {
    pane,
    show: fill,
    paint: (b) => { named = b; mark(); },
    focus: () => (list.querySelector('[tabindex="0"]') || (search.hidden ? load : search)).focus(),
  };
}

// ---------------------------------------------------------------------------------------------------------------- the dialog

/**
 * Open the dialog. value: the color now (null ByLayer, 0 ByBlock, 1-255, '#rrggbb'). byLayer / byBlock: offer them. asHex: the field only holds '#rrggbb'
 * (a plot pen, a text run): an index chosen is given back as its hex, and ByLayer / ByBlock are not offered. Resolves with the chosen value, or undefined on Cancel / Esc.
 */
export function openColor({ value = null, title, byLayer = false, byBlock = false, asHex = false, doc = null, books = false, onBook = null } = {}) {
  const root = APP.root || document.body;
  if (asHex) { byLayer = false; byBlock = false; }
  return new Promise((done) => {
    let cur = value === undefined ? null : value;
    let named = null;   // FX.860: the color book color chosen ({ book, name, color }), until another color is chosen
    if (typeof cur === 'number' && (cur < 0 || cur > 256)) cur = null;
    if (cur === 256) cur = null;
    if ((cur === null && !byLayer) || (cur === 0 && !byBlock)) cur = asHex ? '#000000' : 7;
    let pals = loadPalettes();
    const selPal = () => pals.list.find((p) => p.id === pals.sel) || pals.list[0];
    const inBasic = cur === null || cur === 0 || BASIC.includes(cur) || selPal().colors.some((x) => sameVal(x, cur));
    let tab = chosenTab() !== 'index' && inBasic ? 'basic' : typeof cur === 'string' ? 'true' : 'index';   // a true color has no place on the index grid
    const lay = aciLayout();
    const cells = [];   // [row][col] → button
    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-cd', 'aria-labelledby': 'cc-cd-h', dataset: { colorDialog: '' } });
    const preview = el('span', { className: 'cc-cd-prev', 'aria-hidden': 'true' });
    const nowText = el('span', { className: 'cc-cd-now', 'aria-live': 'polite' });
    const entry = el('input', { type: 'text', className: 'cc-input cc-cd-entry', id: 'cc-cd-entry', placeholder: t('colordlg.entry.ph'), 'aria-describedby': 'cc-cd-bad', dataset: { cdEntry: '' }, autocomplete: 'off', spellcheck: 'false' });
    const bad = el('span', { className: 'cc-note cc-cd-bad', id: 'cc-cd-bad', hidden: true }, t('colordlg.entry.bad'));
    const ok = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { cdOk: '' } }, t('colordlg.ok'));

    // ---- index tab
    const swatch = (n) => { const css = cssOf(n); return el('button', { type: 'button', className: 'cc-cd-sw', style: 'background:' + css, tabindex: '-1', title: labelOf(n), 'aria-label': labelOf(n), dataset: { cdIndex: String(n) } }); };
    const gridRows = [...lay.top, ...lay.bottom, lay.standard, lay.grays];
    const gridEl = el('div', { className: 'cc-cd-grid', role: 'grid', 'aria-label': t('colordlg.grid') });
    gridRows.forEach((r, ri) => {
      if (ri === 5) gridEl.append(el('div', { className: 'cc-cd-gap', 'aria-hidden': 'true' }));
      if (ri === 10) gridEl.append(el('div', { className: 'cc-cd-gap', 'aria-hidden': 'true' }), el('p', { className: 'cc-cd-sub' }, t('colordlg.standard')));
      if (ri === 11) gridEl.append(el('p', { className: 'cc-cd-sub' }, t('colordlg.grays')));
      const rowEl = el('div', { className: 'cc-cd-row' + (ri >= 10 ? ' is-short' : ''), role: 'row' });
      cells[ri] = r.map((n) => { const b = swatch(n); rowEl.append(el('span', { role: 'gridcell' }, b)); return b; });
      gridEl.append(rowEl);
    });
    const byBtns = el('div', { className: 'cc-cd-by' },
      ...(byLayer ? [el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { cdBy: 'layer' } }, t('app.by_layer'))] : []),
      ...(byBlock ? [el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { cdBy: 'block' } }, t('app.by_block'))] : []));
    const indexPane = el('div', { className: 'cc-cd-pane', role: 'tabpanel', dataset: { cdPane: 'index' } }, byBtns.children.length ? byBtns : null, el('div', { className: 'cc-cd-gridwrap' }, gridEl));

    // ---- true color tab
    let hsv = (() => { const rgb = typeof cur === 'string' ? hexToRgb(cur) : hexToRgb(cssOf(typeof cur === 'number' ? cur : 7) || '#000000') || [0, 0, 0]; return rgbToHsv(...rgb); })();
    const sv = el('div', { className: 'cc-cd-sv', tabindex: '0', role: 'group', 'aria-label': t('colordlg.sv'), dataset: { cdSv: '' } }, el('span', { className: 'cc-cd-thumb' }));
    const hue = el('input', { type: 'range', min: '0', max: '360', step: '1', className: 'cc-cd-hue', 'aria-label': t('colordlg.hue'), dataset: { cdHue: '' } });
    const num = (k, lab) => el('label', { className: 'cc-cd-num' }, el('span', {}, lab), el('input', { type: 'number', min: '0', max: '255', step: '1', className: 'cc-input', dataset: { cdRgb: k } }));
    const hexIn = el('input', { type: 'text', className: 'cc-input cc-cd-hex', maxLength: 7, 'aria-label': t('colordlg.hex'), dataset: { cdHex: '' }, autocomplete: 'off', spellcheck: 'false' });
    const rgbIn = { r: num('r', t('colordlg.r')), g: num('g', t('colordlg.g')), b: num('b', t('colordlg.b')) };
    const truePane = el('div', { className: 'cc-cd-pane', role: 'tabpanel', hidden: true, dataset: { cdPane: 'true' } },
      el('div', { className: 'cc-cd-tc' }, sv, el('div', { className: 'cc-cd-tcr' }, hue, el('div', { className: 'cc-cd-rgb' }, rgbIn.r, rgbIn.g, rgbIn.b), el('label', { className: 'cc-cd-num' }, el('span', {}, t('colordlg.hex')), hexIn))));

    // ---- recent tab
    const recentPane = el('div', { className: 'cc-cd-pane', role: 'tabpanel', hidden: true, dataset: { cdPane: 'recent' } });
    const fillRecent = () => {
      const block = (head, list) => el('div', { className: 'cc-cd-rec' }, el('p', { className: 'cc-cd-sub' }, head),
        list.length ? el('div', { className: 'cc-cd-recrow' }, ...list.map((v) => el('button', { type: 'button', className: 'cc-cd-sw cc-cd-sw-lg', style: 'background:' + cssOf(v), title: labelOf(v), 'aria-label': labelOf(v), dataset: { cdRecent: String(v) } }))) : el('p', { className: 'cc-note' }, t('colordlg.recent.none')));
      recentPane.replaceChildren(block(t('colordlg.recent.drawing'), usedColors(doc)), block(t('colordlg.recent.browser'), recentBrowser()));
    };

    // ---- basic tab (FX.1340): everyday colors, then the person's own palettes
    const lgSwatch = (v, set) => el('button', { type: 'button', className: 'cc-cd-sw cc-cd-sw-lg', style: 'background:' + cssOf(v), title: labelOf(v), 'aria-label': labelOf(v), dataset: { [set]: String(v) } });
    const valueOf = (s) => (/^\d+$/.test(s) ? +s : s);
    const palName = (p) => (p.id === 'mine' ? t('colordlg.pal.mine') : p.name);
    const palBtn = (key, label, data, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-xs-cc', dataset: { [data]: key } }, label);
    const palSel = el('select', { className: 'field-cc cc-cd-palsel', 'aria-label': t('colordlg.pal.pick'), dataset: { cdPalSel: '' } });
    const palColors = el('div', { className: 'cc-cd-recrow', dataset: { cdPalColors: '' } });
    const palAdd = palBtn('', t('colordlg.pal.add'), 'cdPalAdd'), palNew = palBtn('', t('colordlg.pal.new'), 'cdPalNew');
    const palRemove = palBtn('', t('colordlg.pal.remove'), 'cdPalRemove', 'btn-line btn-danger'), palDelete = palBtn('', t('colordlg.pal.delete'), 'cdPalDelete', 'btn-line btn-danger');
    const palNameIn = el('input', { type: 'text', className: 'field-cc cc-cd-palname', maxLength: 40, placeholder: t('colordlg.pal.name'), 'aria-label': t('colordlg.pal.name'), dataset: { cdPalName: '' }, autocomplete: 'off' });
    const palNaming = el('div', { className: 'cc-cd-palrow', hidden: true }, palNameIn, palBtn('', t('colordlg.pal.create'), 'cdPalCreate'));
    const basicPane = el('div', { className: 'cc-cd-pane', role: 'tabpanel', hidden: true, dataset: { cdPane: 'basic' } },
      el('p', { className: 'cc-cd-sub' }, t('colordlg.basic')), el('div', { className: 'cc-cd-recrow' }, ...BASIC.map((n) => lgSwatch(n, 'cdBasic'))),
      el('p', { className: 'cc-cd-sub' }, t('colordlg.pal.h')), el('div', { className: 'cc-cd-palrow' }, palSel, palNew), palNaming, palColors,
      el('div', { className: 'cc-cd-palrow' }, palAdd, palRemove, palDelete));
    let sureDelete = false;
    /** The palette's buttons and the marks follow the chosen color. */
    const markPalette = () => {
      const p = selPal(), has = validPick(cur) && p.colors.some((x) => sameVal(x, cur));
      for (const b of basicPane.querySelectorAll('[data-cd-basic], [data-cd-mine]')) b.classList.toggle('is-on', sameVal(valueOf(b.dataset.cdBasic ?? b.dataset.cdMine), cur));
      palAdd.disabled = !validPick(cur) || has || p.colors.length >= PAL_COLORS;
      palRemove.disabled = !has;
      palDelete.hidden = p.id === 'mine';
    };
    const fillPalette = () => {
      const p = selPal();
      sureDelete = false; palDelete.textContent = t('colordlg.pal.delete');
      palSel.replaceChildren(...pals.list.map((x) => el('option', { value: x.id }, palName(x))));
      palSel.value = p.id;
      palColors.replaceChildren(...(p.colors.length ? p.colors.map((v) => lgSwatch(v, 'cdMine')) : [el('p', { className: 'cc-note' }, t('colordlg.pal.empty'))]));
      palNew.disabled = pals.list.length >= PAL_MAX;
      markPalette();
    };
    const changePalettes = (fn) => { fn(); savePalettes(pals); fillPalette(); };
    const createPalette = () => {
      const name = palNameIn.value.trim().slice(0, 40) || t('colordlg.pal.default', { n: pals.list.length });
      changePalettes(() => { const id = 'p' + Date.now().toString(36); pals.list.push({ id, name, colors: [] }); pals.sel = id; });
      palNaming.hidden = true; palNameIn.value = ''; (palAdd.disabled ? palSel : palAdd).focus();
    };

    // ---- color books tab (FX.860)
    const bt = books && !asHex ? booksTab({ pick: (b) => { named = b; cur = b.color; hsv = rgbToHsv(...hexToRgb(cur)); paintSv(); paint(); }, done: () => accept() }) : null;

    // ---- tabs
    const tabs = [['basic', t('colordlg.tab.basic')], ['index', t('colordlg.tab.index')], ['true', t('colordlg.tab.true')], ...(bt ? [['books', t('colordlg.tab.books')]] : []), ['recent', t('colordlg.tab.recent')]];
    const tabBar = el('div', { className: 'cc-cd-tabs', role: 'tablist' }, ...tabs.map(([k, label]) => el('button', { type: 'button', role: 'tab', className: 'cc-cd-tab', dataset: { cdTab: k } }, label)));
    const panes = { basic: basicPane, index: indexPane, true: truePane, ...(bt ? { books: bt.pane } : {}), recent: recentPane };
    const focusBasic = () => (basicPane.querySelector('.cc-cd-sw.is-on') || basicPane.querySelector('[data-cd-basic]')).focus();

    // ---- the selection
    let cursor = [0, 0];
    const find = (v) => { for (let r = 0; r < cells.length; r++) { const c = cells[r].findIndex((b) => +b.dataset.cdIndex === v); if (c >= 0) return [r, c]; } return null; };
    function showTab(k, focus) {
      tab = k; if (k === 'recent') fillRecent(); if (k === 'basic') fillPalette(); if (k === 'books') bt.show();
      for (const b of tabBar.children) { const on = b.dataset.cdTab === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
      for (const [n, p] of Object.entries(panes)) p.hidden = n !== k;
      if ((k === 'basic' || k === 'index') && byBtns.children.length) panes[k].prepend(byBtns);   // one ByLayer / ByBlock row, on the two pick tabs
      if (focus) { if (k === 'basic') focusBasic(); else if (k === 'index') cells[cursor[0]][cursor[1]].focus(); else if (k === 'true') sv.focus(); else if (k === 'books') bt.focus(); else recentPane.querySelector('button')?.focus(); }
    }
    function paint() {
      const css = cssOf(cur);
      preview.style.background = css || 'transparent'; preview.classList.toggle('is-by', css === null);
      preview.textContent = cur === null ? 'L' : cur === 0 ? 'B' : '';
      nowText.textContent = named ? bookLabel(named) : labelOf(cur);
      bt?.paint(named);
      for (const row of cells) for (const b of row) { const on = typeof cur === 'number' && +b.dataset.cdIndex === cur; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); }
      for (const b of byBtns.children) b.classList.toggle('is-on', (b.dataset.cdBy === 'layer' && cur === null) || (b.dataset.cdBy === 'block' && cur === 0));
      markPalette();
      for (const b of recentPane.querySelectorAll('[data-cd-recent]')) { const v = /^\d+$/.test(b.dataset.cdRecent) ? +b.dataset.cdRecent : b.dataset.cdRecent; b.classList.toggle('is-on', sameVal(v, cur)); }
      if (typeof cur === 'string') { const rgb = hexToRgb(cur); if (rgb) setTrueBoxes(rgb); }
      if (document.activeElement !== entry) entry.value = cur === null ? '' : cur === 0 ? '' : typeof cur === 'number' ? String(cur) : cur;
      bad.hidden = true; entry.removeAttribute('aria-invalid');
    }
    function setTrueBoxes(rgb) {
      if (document.activeElement !== hexIn) hexIn.value = rgbToHex(...rgb);
      for (const [i, k] of ['r', 'g', 'b'].entries()) { const inp = rgbIn[k].querySelector('input'); if (document.activeElement !== inp) inp.value = String(rgb[i]); }
    }
    function paintSv() {
      const [h, s, v] = hsv;
      sv.style.setProperty('--cd-hue', 'hsl(' + Math.round(h) + ' 100% 50%)');
      const th = sv.firstChild; th.style.left = (s * 100) + '%'; th.style.top = ((1 - v) * 100) + '%';
      hue.value = String(Math.round(h));
    }
    const choose = (v) => { named = null; cur = v; if (typeof v === 'string') { const rgb = hexToRgb(v); if (rgb) hsv = rgbToHsv(...rgb); paintSv(); } paint(); };
    const chooseHsv = () => { named = null; cur = rgbToHex(...hsvToRgb(...hsv)); paintSv(); paint(); };

    // ---- events
    gridEl.addEventListener('click', (e) => { const b = e.target.closest('[data-cd-index]'); if (!b) return; choose(+b.dataset.cdIndex); cursor = find(+b.dataset.cdIndex) || cursor; setRove(); });
    gridEl.addEventListener('dblclick', (e) => { if (e.target.closest('[data-cd-index]')) accept(); });
    const setRove = () => { for (const row of cells) for (const b of row) b.tabIndex = -1; cells[cursor[0]][cursor[1]].tabIndex = 0; };
    gridEl.addEventListener('keydown', (e) => {
      const b = e.target.closest('[data-cd-index]'); if (!b) return;
      let [r, c] = cursor;
      const last = (rr) => cells[rr].length - 1;
      if (e.key === 'ArrowRight') c = Math.min(last(r), c + 1); else if (e.key === 'ArrowLeft') c = Math.max(0, c - 1);
      else if (e.key === 'ArrowDown') { r = Math.min(cells.length - 1, r + 1); c = Math.min(c, last(r)); } else if (e.key === 'ArrowUp') { r = Math.max(0, r - 1); c = Math.min(c, last(r)); }
      else if (e.key === 'Home') c = 0; else if (e.key === 'End') c = last(r);
      else if (e.key === 'Enter') { e.preventDefault(); choose(+b.dataset.cdIndex); accept(); return; }
      else if (e.key === ' ') { e.preventDefault(); choose(+b.dataset.cdIndex); return; }
      else return;
      e.preventDefault(); cursor = [r, c]; setRove(); cells[r][c].focus(); choose(+cells[r][c].dataset.cdIndex);
    });
    byBtns.addEventListener('click', (e) => { const b = e.target.closest('[data-cd-by]'); if (b) choose(b.dataset.cdBy === 'layer' ? null : 0); });
    recentPane.addEventListener('click', (e) => { const b = e.target.closest('[data-cd-recent]'); if (!b) return; const v = /^\d+$/.test(b.dataset.cdRecent) ? +b.dataset.cdRecent : b.dataset.cdRecent; choose(v); if (typeof v === 'number') cursor = find(v) || cursor; });
    recentPane.addEventListener('dblclick', (e) => { if (e.target.closest('[data-cd-recent]')) accept(); });
    recentPane.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('[data-cd-recent]')) { e.preventDefault(); e.target.click(); accept(); } });
    const basicPick = (e) => e.target.closest('[data-cd-basic], [data-cd-mine]');
    const pickBasic = (b) => { const v = valueOf(b.dataset.cdBasic ?? b.dataset.cdMine); choose(v); if (typeof v === 'number') { cursor = find(v) || cursor; setRove(); } };
    basicPane.addEventListener('click', (e) => {
      const b = basicPick(e); if (b) { pickBasic(b); return; }
      const p = selPal();
      if (e.target.closest('[data-cd-pal-add]')) changePalettes(() => p.colors.push(typeof cur === 'string' ? cur.toLowerCase() : cur));
      else if (e.target.closest('[data-cd-pal-remove]')) changePalettes(() => { p.colors = p.colors.filter((x) => !sameVal(x, cur)); });
      else if (e.target.closest('[data-cd-pal-new]')) { palNaming.hidden = false; palNameIn.focus(); }
      else if (e.target.closest('[data-cd-pal-create]')) createPalette();
      else if (e.target.closest('[data-cd-pal-delete]')) {
        if (!sureDelete) { sureDelete = true; palDelete.textContent = t('colordlg.pal.delete.sure', { name: p.name }); return; }
        changePalettes(() => { pals.list = pals.list.filter((x) => x !== p); pals.sel = 'mine'; }); palSel.focus();
      }
    });
    basicPane.addEventListener('dblclick', (e) => { if (basicPick(e)) accept(); });
    basicPane.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const b = basicPick(e);
      if (b) { e.preventDefault(); pickBasic(b); accept(); } else if (e.target === palNameIn) { e.preventDefault(); createPalette(); } else if (e.target === palSel) e.preventDefault();
    });
    palSel.addEventListener('change', () => changePalettes(() => { pals.sel = palSel.value; }));
    tabBar.addEventListener('click', (e) => { const b = e.target.closest('[data-cd-tab]'); if (b) { keepTab(b.dataset.cdTab); showTab(b.dataset.cdTab, false); } });
    tabBar.addEventListener('keydown', (e) => {
      const n = tabs.length, i = tabs.findIndex(([k]) => k === tab); const j = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i + n - 1) % n : -1;
      if (j >= 0) { e.preventDefault(); keepTab(tabs[j][0]); showTab(tabs[j][0], false); tabBar.children[j].focus(); }
    });
    entry.addEventListener('input', () => {
      const r = parseColor(entry.value, APP.aciNames);
      if (!r || (r.value === null && !byLayer) || (r.value === 0 && !byBlock)) { bad.hidden = !entry.value.trim(); entry.setAttribute('aria-invalid', String(!!entry.value.trim())); return; }
      bad.hidden = true; entry.removeAttribute('aria-invalid');
      const asIdx = asHex && typeof r.value === 'number' ? r.value : r.value;
      named = null; cur = asIdx; if (typeof cur === 'string') { const rgb = hexToRgb(cur); if (rgb) { hsv = rgbToHsv(...rgb); paintSv(); setTrueBoxes(rgb); } }
      const keep = entry.value; paint(); entry.value = keep;
      if (typeof cur === 'number') { cursor = find(cur) || cursor; setRove(); }
    });
    entry.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const r = parseColor(entry.value, APP.aciNames); if (r || !entry.value.trim()) { if (r && !sameVal(r.value, cur)) choose(r.value); accept(); } } });
    const sv2 = (e) => { const r = sv.getBoundingClientRect(); hsv = [hsv[0], Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; chooseHsv(); };
    sv.addEventListener('pointerdown', (e) => { sv.setPointerCapture(e.pointerId); sv.dataset.drag = '1'; sv2(e); sv.focus(); });
    sv.addEventListener('pointermove', (e) => { if (sv.dataset.drag) sv2(e); });
    sv.addEventListener('pointerup', (e) => { delete sv.dataset.drag; try { sv.releasePointerCapture(e.pointerId); } catch { /* released */ } });
    sv.addEventListener('keydown', (e) => {
      const d = e.shiftKey ? 0.1 : 0.01; let [h, s, v] = hsv;
      if (e.key === 'ArrowRight') s = Math.min(1, s + d); else if (e.key === 'ArrowLeft') s = Math.max(0, s - d); else if (e.key === 'ArrowUp') v = Math.min(1, v + d); else if (e.key === 'ArrowDown') v = Math.max(0, v - d);
      else if (e.key === 'Enter') { e.preventDefault(); accept(); return; } else return;
      e.preventDefault(); hsv = [h, s, v]; chooseHsv();
    });
    hue.addEventListener('input', () => { hsv = [+hue.value, hsv[1], hsv[2]]; chooseHsv(); });
    for (const k of ['r', 'g', 'b']) rgbIn[k].querySelector('input').addEventListener('input', () => {
      const v = ['r', 'g', 'b'].map((x) => parseInt(rgbIn[x].querySelector('input').value, 10));
      if (v.some((x) => !Number.isInteger(x) || x < 0 || x > 255)) return;
      choose(rgbToHex(...v));
    });
    hexIn.addEventListener('input', () => { const rgb = hexToRgb(hexIn.value); if (rgb) choose(rgbToHex(...rgb)); });
    dlg.addEventListener('keydown', (e) => {
      e.stopPropagation();   // the drawing's own keys stay out
      if (e.key === 'Enter' && !e.defaultPrevented && !e.target.closest('button, textarea')) { e.preventDefault(); accept(); }
    });
    function accept() {
      let out = cur;
      if (asHex && typeof out === 'number') { const css = aciHex(out); out = css === 'ink' ? '#000000' : css; }
      result = out; dlg.close();
    }
    let result;
    ok.addEventListener('click', accept);
    dlg.addEventListener('click', (e) => { if (e.target.closest('[data-cd-cancel]')) dlg.close(); });
    dlg.addEventListener('close', () => {
      dlg.remove(); APP.focusBack?.();
      if (result !== undefined && result !== null && result !== 0) remember(doc, typeof result === 'string' ? result.toLowerCase() : result);
      if (named && result === named.color) onBook?.(named);
      done(result);
    });

    dlg.append(
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-cd-h' }, title || t('colordlg.title'))),
      el('div', { className: 'cc-cd-body' },
        tabBar, basicPane, indexPane, truePane, bt ? bt.pane : null, recentPane,
        el('div', { className: 'cc-cd-foot' }, preview, el('div', { className: 'cc-cd-nowbox' }, nowText),
          el('label', { className: 'cc-cd-entlab', htmlFor: 'cc-cd-entry' }, t('colordlg.entry')), entry), bad),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('span', { className: 'cc-note cc-cd-hint' }, t('colordlg.hint')),
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { cdCancel: '' } }, t('opt.cancel')), ok));
    root.append(dlg);
    // start on the chosen color's place
    if (typeof cur === 'number') cursor = find(cur) || [0, 0]; else if (typeof cur === 'string') { /* true color tab */ }
    setRove(); paintSv(); paint(); showTab(tab, false);
    dlg.showModal();
    if (tab === 'basic') focusBasic(); else if (tab === 'recent') (recentPane.querySelector('button') || tabBar.lastChild).focus(); else (tab === 'index' ? cells[cursor[0]][cursor[1]] : sv).focus();
  });
}

/**
 * A button that stands where an `<input type=color>` stood: it has a `.value` (hex text, the value as a hex for index colors), `.colorValue` (the real value),
 * is focusable, can be hidden or disabled, and fires 'input' then 'change' after a pick; a test that sets `.value` and dispatches 'change' still works.
 */
export function colorButton({ value = null, label = '', byLayer = false, byBlock = false, asHex = false, doc = null, onChange = null, onchange = null, disabled = false, className = '', dataset = {}, books = false, book = null } = {}) {
  const b = el('button', { type: 'button', className: 'cc-colorbtn ' + className, 'aria-label': label, 'aria-haspopup': 'dialog', dataset });
  const hexFor = (v) => (typeof v === 'string' ? v : (() => { const c = cssOf(v === null || v === 0 ? 7 : v); return c && /^#/.test(c) ? c : '#000000'; })());
  let named = book;   // FX.860: the color book name of the color shown, if any
  b.bookColor = null;   // set when the last pick was a color book's color
  const draw = () => {
    const n = bookOf({ color: b.colorValue, bookColor: named }), what = labelOf(b.colorValue) + (n ? ' · ' + bookLabel(n) : '');
    b.style.setProperty('--cc-color', cssOf(b.colorValue) || 'transparent'); b.title = label ? label + ': ' + what : what;
  };
  Object.defineProperty(b, 'colorValue', { configurable: true, writable: true, value });
  Object.defineProperty(b, 'value', { configurable: true, get: () => hexFor(b.colorValue), set: (v) => { b.colorValue = typeof v === 'string' ? v : value; draw(); } });
  draw();
  if (disabled) b.disabled = true;
  if (typeof onchange === 'function') b.addEventListener('change', onchange);
  if (typeof onChange === 'function') b.addEventListener('change', () => onChange(b.colorValue));
  b.addEventListener('click', async () => {
    let picked = null;
    const r = await openColor({ value: b.colorValue, title: label || undefined, byLayer, byBlock, asHex, doc, books, onBook: (x) => { picked = x; } });
    if (r === undefined) { b.focus(); return; }
    b.colorValue = r; b.bookColor = picked; if (picked) named = picked; draw();
    b.dispatchEvent(new Event('input', { bubbles: true })); b.dispatchEvent(new Event('change', { bubbles: true }));
    b.focus();
  });
  return b;
}

/** The "Select color…" entry of a Color list (Properties, the current color): its option value, and what to do when it is chosen. */
export const MORE_COLOR = '__more';
export async function pickMore({ value, set, again, def, doc }) {
  const start = value === null || value === 0 || (typeof value === 'number' && value >= 1 && value <= 255) || (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) ? value : null;
  let book = null;
  const r = await openColor({ value: start, byLayer: true, byBlock: true, doc, books: !!def?.books, onBook: (x) => { book = x; } });
  if (r !== undefined) set(book || r);   // FX.860: a color book's color goes as { book, name, color } (rows with def.books take it)
  again?.();   // the list is drawn again from the value now held (a cancelled pick puts the old one back)
}
