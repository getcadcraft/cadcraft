/* SPDX-License-Identifier: Apache-2.0 */
/**
 * docx-cmd.js — MW.1667: a text document (.docx) brought into the drawing: its text, tables and pictures. The reader is docx-read.js,
 * the placement docx-place.js.
 *   Open, drop, IMPORT   the dialog (what the file holds, what to bring, text height, column width), then the place
 *   DOCXIN               the same with typed options, for the command line and scripts
 * DOM-free except the file picker and askDialog().
 */
import { t, has } from './i18n.js';
import { commandRegistry } from './commands.js';
import { parseLength } from './units.js';
import { readDocx } from './docx-read.js';
import { placeDocx, defaultWidth } from './docx-place.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const num = (v) => String(Math.round(Number(v) * 1e4) / 1e4);
export const isDocx = (name) => /\.docx$/i.test(String(name || ''));

/** The words: the language file's, else the English here. */
const EN = {
  file_type: 'Text documents', title: 'Bring in a text document', file: 'File: {name}', text_height: 'Body text height', width: 'Column width',
  text: 'Text ({n} paragraphs)', tables: 'Tables ({n})', pictures: 'Pictures ({n})', headers: 'Headers and footers ({n})', footnotes: 'Footnotes ({n})', textboxes: 'Text boxes ({n})',
  per_para: 'One text object per paragraph', side: 'Pages side by side (a new column at each page break)',
  note: 'Text is placed as paragraph text on the current layer. One Undo removes everything that came in.',
  ok: 'OK', cancel: 'Cancel', bad_number: 'Type a text height and a column width greater than zero.',
  reading: 'Reading {file}…', cancelled: 'Nothing was brought in.',
  point: 'Upper left corner of the text',
  point_opts: 'Upper left corner or [Height/Width/Objects per paragraph/Pages side by side/Text/TAbles/PIctures/HEaders/Footnotes/teXtboxes]',
  ask_height: 'Body text height', ask_width: 'Column width', on: '{what}: yes', off: '{what}: no',
  done: 'Brought in {file}: {text} text objects, {tables} tables, {pictures} pictures.',
  nothing: '{file}: nothing to bring in with these choices.',
  left: 'Left out or changed: {list}',
  l_equations: 'equations: {n}', l_charts: 'charts: {n}', l_diagrams: 'diagrams: {n}', l_objects: 'embedded objects: {n}', l_comments: 'comments: {n}',
  l_deleted: 'tracked deletions: {n}', l_justified: 'justified paragraphs set left: {n}', l_cropped: 'cropped pictures brought in whole: {n}',
  l_nested: 'tables inside tables, their text kept in the cell: {n}', l_unread: 'pictures not readable: {n}', l_cut: 'content past the size limit: {n}',
  l_tablecut: 'tables cut to the size limit: {n}', l_headers: 'headers and footers not ticked: {n}', l_footnotes: 'footnotes not ticked: {n}', l_textboxes: 'text boxes not ticked: {n}',
  e_not_docx: '{file} is not a text document (.docx).', e_password: '{file} cannot be read: it is password protected, or it is an older .doc file.',
  e_damaged: '{file} is damaged or incomplete and was not brought in.', e_big: '{file} is too large to bring in.',
  help: 'DOCXIN: bring a text document (.docx) into the drawing: its text, tables and pictures.',
};
export function w(key, params = {}) {
  const k = 'docxin.' + key;
  return has(k) ? t(k, params) : String(EN[key] ?? key).replace(/\{(\w+)\}/g, (m, p) => (p in params ? String(params[p]) : m));
}
export const docxError = (e, name) => { const code = String(e?.message || '').replace(/^docx\./, ''); return w(['not_docx', 'password', 'damaged', 'big'].includes(code) ? 'e_' + code : 'e_damaged', { file: name }); };

const pickFile = () => new Promise((resolve) => {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document'; i.style.display = 'none';
  i.addEventListener('change', () => { resolve(i.files[0] || null); i.remove(); });
  i.addEventListener('cancel', () => { resolve(null); i.remove(); });
  document.body.appendChild(i); i.click();
});

const KINDS = ['text', 'tables', 'pictures', 'headers', 'footnotes', 'textboxes'];
const countOf = (c, k) => (k === 'text' ? c.paragraphs : k === 'headers' ? c.headers + c.footers : c[k]);
const defaults = (doc, data) => {
  const h = doc.current.textHeight > 0 ? doc.current.textHeight : 2.5;
  return { h, width: defaultWidth(data, h), text: true, tables: true, pictures: true, headers: false, footnotes: false, textboxes: false, perPara: false, side: false };
};

/** The dialog → the options, or null. */
function askDialog(doc, data, name) {
  const lunits = doc.meta?.lunits, units = doc.meta?.units, o = defaults(doc, data);
  return new Promise((resolve) => {
    const h = (tag, props = {}, ...kids) => {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(props)) { if (k === 'dataset') Object.assign(e.dataset, v); else if (['className', 'value', 'id', 'checked', 'disabled'].includes(k)) e[k] = v; else e.setAttribute(k, v); }
      e.append(...kids.filter((x) => x !== null));
      return e;
    };
    const inp = (key, value) => h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', className: 'field-cc', style: 'width:100%;min-width:0', value, dataset: { docx: key } });
    const height = inp('height', num(o.h)), width = inp('width', num(o.width));
    const boxes = {};
    const tick = (key, label, checked, disabled = false) => {
      boxes[key] = h('input', { type: 'checkbox', checked, disabled, dataset: { docx: key } });
      return h('label', { style: 'display:flex;gap:.4rem;align-items:center' + (disabled ? ';opacity:.55' : '') }, boxes[key], h('span', {}, label));
    };
    const rows = KINDS.map((k) => { const n = countOf(data.counts, k); return tick(k, w(k, { n }), o[k] && n > 0, n === 0); });
    const warn = h('p', { style: 'margin:0;color:var(--bs-danger,#b02a37)', role: 'alert', dataset: { docxError: '' } });
    const cancel = h('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { docx: 'cancel' } }, w('cancel'));
    const okb = h('button', { type: 'submit', className: 'btn-plot btn-sm-cc', dataset: { docx: 'ok' } }, w('ok'));
    const pages = data.blocks.some((b) => b.type === 'pagebreak');
    const form = h('form', { method: 'dialog', novalidate: '' },
      h('div', { className: 'cc-plot-head dlg-head-cc' }, h('h2', { className: 'cc-h', id: 'cc-docx-title' }, w('title'))),
      h('div', { style: 'display:grid;gap:.6rem;padding:.75rem;overflow:auto;max-height:calc(100vh - 10rem)' },
        h('p', { style: 'margin:0' }, w('file', { name })),
        h('div', { style: 'display:grid;gap:.3rem', dataset: { docx: 'content' } }, ...rows),
        h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:.5rem' }, h('label', { style: 'display:grid;gap:.15rem' }, h('span', {}, w('text_height')), height), h('label', { style: 'display:grid;gap:.15rem' }, h('span', {}, w('width')), width)),
        tick('perPara', w('per_para'), false), pages ? tick('side', w('side'), false) : null, warn,
        h('p', { className: 'cc-note', style: 'margin:0' }, w('note'))),
      h('div', { className: 'cc-plot-foot dlg-foot-cc' }, cancel, okb));
    const dlg = h('dialog', { className: 'cc-dialog', style: 'width:min(30rem,calc(100vw - 2rem))', 'aria-labelledby': 'cc-docx-title', dataset: { docxin: '' } }, form);
    const parse = (s) => { const v = parseLength(s.trim().replace(/^(\d*),(\d+)$/, '$1.$2'), lunits, units); return v === null ? NaN : v; };
    let widthTyped = false;
    width.addEventListener('input', () => { widthTyped = true; });
    height.addEventListener('input', () => { const v = parse(height.value); if (!widthTyped && v > 0) width.value = num(defaultWidth(data, v)); });   // the column keeps the document's proportion until typed
    let done = false;
    const end = (v) => { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); };
    cancel.addEventListener('click', () => end(null));
    dlg.addEventListener('cancel', () => end(null));
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const th = parse(height.value), wd = parse(width.value);
      if (!(th > 0) || !(wd > 0)) { warn.textContent = w('bad_number'); return; }
      const r = { h: th, width: wd };
      for (const [k, b] of Object.entries(boxes)) r[k] = b.checked;
      end({ side: false, ...r });
    });
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.appendChild(dlg);
    dlg.showModal();
    height.focus(); height.select();
  });
}

/** What came in and what did not, as lines. */
export function report(data, r, o, name) {
  const c = data.counts, m = r.made, lines = [];
  lines.push(m.text + m.tables + m.pictures ? w('done', { file: name, text: m.text, tables: m.tables, pictures: m.pictures }) : w('nothing', { file: name }));
  const left = [];
  for (const k of ['equations', 'charts', 'diagrams', 'objects', 'comments', 'deleted', 'justified', 'cropped', 'nested', 'cut']) if (c[k] > 0) left.push(w('l_' + k, { n: c[k] }));
  if (c.unread + r.left.pictures > 0) left.push(w('l_unread', { n: c.unread + r.left.pictures }));
  if (r.left.tableCut) left.push(w('l_tablecut', { n: r.left.tableCut }));
  for (const k of ['headers', 'footnotes', 'textboxes']) if (!o[k] && countOf(c, k) > 0) left.push(w('l_' + k, { n: countOf(c, k) }));
  if (left.length) lines.push(w('left', { list: left.join(', ') }));
  return lines;
}

/** Read the bytes, saying why when they are not a document. → data | null */
export async function readFor(print, bytes, name) {
  try { print(w('reading', { file: name })); return await readDocx(bytes); }
  catch (e) { const words = docxError(e, name); print(words); globalThis.ccAboutLog?.note(words, 'error'); return null; }
}

/** Place and say what happened. */
export function placeAndReport(doc, print, data, o, at, name) {
  const r = placeDocx(doc, data, { ...o, at, stem: name.replace(/\.docx$/i, '') });
  for (const line of report(data, r, o, name)) print(line);
  return r;
}

/** The dialog route (Open, drop, IMPORT): `at` = the place already known (drop, Open), else it is asked. `before` runs after OK (Open: its own tab). */
export async function bringInDocx({ doc, print, view, host, point = null }, bytes, name, { at = null, before = null } = {}) {
  const data = await readFor(print, bytes, name);
  if (!data) return null;
  const o = await askDialog(doc, data, name);
  host?.focusCommandLine?.();
  if (!o) { print(w('cancelled')); return null; }
  let p = at;
  if (!p) { p = await point(w('point')); if (!p || p.option) return null; }
  if (before) await before();
  const r = placeAndReport(doc, print, data, o, { x: p.x, y: p.y }, name);
  view?.invalidate?.(true);
  host?.redraw?.();
  return r;
}

def('DOCXIN', [], async (c) => {
  if (typeof document === 'undefined' && !c.host.docxPending) { c.print(w('help')); return; }
  let pending = c.host.docxPending; c.host.docxPending = null;
  if (!pending) {
    const f = await pickFile();
    if (!f) return;
    pending = { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) };
  }
  const data = await readFor((s) => c.print(s), pending.bytes, pending.name);
  if (!data) return;
  const o = defaults(c.doc, data);
  let widthTyped = false, p = null;
  const flip = (k, label) => { o[k] = !o[k]; c.print(w(o[k] ? 'on' : 'off', { what: label })); };
  const flags = { O: ['perPara', 'per_para'], P: ['side', 'side'], T: ['text', 'text'], TA: ['tables', 'tables'], PI: ['pictures', 'pictures'], HE: ['headers', 'headers'], F: ['footnotes', 'footnotes'], X: ['textboxes', 'textboxes'] };
  for (;;) {
    p = await c.point(w('point_opts'), { options: [opt('H', 'Height'), opt('W', 'Width'), opt('O', 'Objects'), opt('P', 'Pages'), opt('T', 'Text'), opt('TA', 'TAbles'), opt('PI', 'PIctures'), opt('HE', 'HEaders'), opt('F', 'Footnotes'), opt('X', 'teXtboxes')] });
    if (!p) return;
    const k = p.option;
    if (!k) break;
    if (k === 'H') { const v = await c.distance(w('ask_height'), { default: o.h }); if (v > 0) { o.h = v; if (!widthTyped) o.width = defaultWidth(data, v); } }
    else if (k === 'W') { const v = await c.distance(w('ask_width'), { default: o.width }); if (v > 0) { o.width = v; widthTyped = true; } }
    else if (flags[k]) flip(flags[k][0], w(flags[k][1], { n: countOf(data.counts, flags[k][0]) ?? 0 }));
  }
  placeAndReport(c.doc, (s) => c.print(s), data, o, { x: p.x, y: p.y }, pending.name);
  c.host.redraw?.();
}, { noRepeat: true, help: () => w('help') });
