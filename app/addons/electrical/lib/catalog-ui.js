/* SPDX-License-Identifier: Apache-2.0 */
/**
 * catalog-ui.js — the ELCATALOG window (MW.297): the parts catalog as a table with search and sort, add, change, delete
 * (it asks when devices use the line), the count of devices per line, Import CSV, Export CSV and Take over from drawing.
 * Every change is handed to `o` at once, so one button press is one undo step. Add-ons bring no stylesheet: layout only.
 */

import { t } from './text.js';
import { find, MAX_TEXT } from './catalog.js';

const COLS = [['type', 'cat.type'], ['maker', 'col.mfr'], ['partNo', 'col.part'], ['orderNo', 'col.order'], ['description', 'col.desc'], ['n', 'cat.devices']];

/** extra fields as text "name=value; name=value" and back */
export const extraText = (x) => Object.entries(x || {}).map(([k, v]) => k + '=' + v).join('; ');
export const extraFrom = (s) => { const out = {}; for (const part of String(s ?? '').split(';')) { const i = part.indexOf('='); const k = (i < 0 ? part : part.slice(0, i)).trim(); if (k) out[k] = i < 0 ? '' : part.slice(i + 1).trim(); } return out; };

/**
 * o: { document, cat() → lines, usage() → Map id → n, add(fields), edit(id, fields), remove(id) (each → true | message),
 *      csvText() → text, importCsv(text) → message, takeOver() → message, pickFile() → File | null, download(name, text, mime), fileName }.
 * → { dialog, close, refresh }
 */
export function openCatalogDialog(o) {
  const d = o.document;
  const mk = (tag, props = {}, style = '') => { const n = d.createElement(tag); Object.assign(n, props); if (style) n.style.cssText = style; return n; };
  const button = (key, data, fn) => { const b = mk('button', { type: 'button', className: 'btn-line btn-sm-cc', textContent: t(key) }); b.setAttribute('data-el-cat', data); b.addEventListener('click', fn); return b; };
  let sel = null, sortKey = 'type', sortDir = 1, askDelete = null;

  const dlg = mk('dialog', { className: 'el-catalog' }, 'width:min(96vw,60rem);max-height:92vh;overflow:auto;padding:0.75rem 1rem');
  dlg.setAttribute('aria-label', t('cat.title'));
  const head = mk('h2', { textContent: t('cat.title') }, 'font-size:1rem;margin:0 0 0.5rem');
  const search = mk('input', { type: 'search', className: 'field-cc', placeholder: t('cat.search') }, 'width:100%;margin-bottom:0.5rem');
  search.setAttribute('data-el-cat', 'search');
  search.setAttribute('aria-label', t('cat.search'));
  const table = mk('table', {}, 'width:100%;border-collapse:collapse;font-size:0.8125rem');
  table.setAttribute('data-el-cat', 'table');
  const wrap = mk('div', {}, 'max-height:40vh;overflow:auto;border:1px solid currentColor');
  wrap.append(table);
  const form = mk('div', {}, 'display:grid;grid-template-columns:repeat(2,minmax(8rem,1fr));gap:0.35rem 0.75rem;margin-top:0.6rem');
  const fields = {};
  for (const [key, label] of [['type', 'cat.type'], ['maker', 'col.mfr'], ['partNo', 'col.part'], ['orderNo', 'col.order'], ['description', 'col.desc'], ['extra', 'cat.extra']]) {
    const lab = mk('label', {}, 'display:flex;flex-direction:column;font-size:0.8125rem' + (key === 'description' || key === 'extra' ? ';grid-column:1 / -1' : ''));
    const inp = mk('input', { type: 'text', className: 'field-cc', maxLength: key === 'extra' ? 600 : MAX_TEXT * (key === 'description' ? 2 : 1) });
    inp.setAttribute('data-el-cat-field', key);
    lab.append(mk('span', { textContent: t(label) + (key === 'extra' ? ' (' + t('cat.extra.hint') + ')' : '') }), inp);
    fields[key] = inp; form.append(lab);
  }
  const status = mk('p', {}, 'font-size:0.8125rem;margin:0.5rem 0 0;min-height:1.2em;white-space:pre-line');
  status.setAttribute('role', 'status');
  status.setAttribute('data-el-cat', 'status');
  const say = (s) => { status.textContent = s; };

  const values = () => Object.fromEntries(Object.entries(fields).map(([k, i]) => [k, k === 'extra' ? extraFrom(i.value) : i.value]));
  const fill = (l) => { for (const [k, i] of Object.entries(fields)) i.value = l ? (k === 'extra' ? extraText(l.extra) : l[k] || '') : ''; };

  function render() {
    const cat = o.cat(), use = o.usage();
    const rows = find(cat, search.value).map((l) => ({ ...l, n: use.get(l.id) || 0 }));
    rows.sort((a, b) => sortDir * (sortKey === 'n' ? a.n - b.n : String(a[sortKey]).localeCompare(String(b[sortKey]), 'en', { numeric: true, sensitivity: 'base' })));
    const th = COLS.map(([k, lab]) => { const h = mk('th', { textContent: t(lab) + (sortKey === k ? (sortDir > 0 ? ' ▲' : ' ▼') : ''), scope: 'col' }, 'text-align:left;cursor:pointer;padding:0.2rem 0.4rem;position:sticky;top:0;background:Canvas'); h.setAttribute('data-el-cat-sort', k); h.addEventListener('click', () => { if (sortKey === k) sortDir = -sortDir; else { sortKey = k; sortDir = 1; } render(); }); return h; });
    const body = rows.map((r) => {
      const tr = mk('tr', {}, 'cursor:pointer' + (r.id === sel ? ';outline:2px solid currentColor;outline-offset:-2px' : ''));
      tr.setAttribute('data-el-cat-row', r.id);
      tr.setAttribute('aria-selected', r.id === sel ? 'true' : 'false');
      for (const [k] of COLS) tr.append(mk('td', { textContent: String(r[k] ?? '') }, 'padding:0.2rem 0.4rem;border-top:1px solid color-mix(in srgb,currentColor 25%,transparent)'));
      tr.addEventListener('click', () => { sel = r.id; askDelete = null; fill(cat.find((l) => l.id === r.id)); render(); });
      return tr;
    });
    const empty = rows.length ? [] : [mk('tr', {}).appendChild(mk('td', { textContent: t(cat.length ? 'cat.nomatch' : 'cat.empty'), colSpan: COLS.length }, 'padding:0.4rem')).parentNode];
    table.replaceChildren(mk('thead').appendChild(mk('tr')).parentNode, mk('tbody'));
    table.tHead.rows[0].append(...th);
    table.tBodies[0].append(...body, ...empty);
    count.textContent = t('cat.count', { n: cat.length, shown: rows.length });
    del.textContent = t(askDelete ? 'cat.delete.sure' : 'cat.delete');
  }
  search.addEventListener('input', render);

  const done = (r, ok) => { if (r === true) { say(ok); render(); return true; } say(r); return false; };
  const count = mk('p', {}, 'font-size:0.8125rem;margin:0.25rem 0 0');
  const del = button('cat.delete', 'delete', () => {
    if (!sel) { say(t('cat.pick')); return; }
    const n = o.usage().get(sel) || 0;
    if (n && askDelete !== sel) { askDelete = sel; say(t('cat.delete.users', { n })); render(); return; }
    const r = o.remove(sel);
    if (done(r, t('cat.deleted'))) { sel = null; askDelete = null; fill(null); render(); }
  });
  const row = mk('div', {}, 'display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:0.6rem');
  row.append(
    button('cat.add', 'add', () => { const r = o.add(values()); if (done(r, t('cat.added'))) { const l = o.cat().find((x) => x.type.toLowerCase() === String(fields.type.value).trim().toLowerCase()); sel = l?.id || null; render(); } }),
    button('cat.change', 'change', () => { if (!sel) { say(t('cat.pick')); return; } done(o.edit(sel, values()), t('cat.changed')); }),
    del,
    button('cat.take', 'take', () => { say(o.takeOver()); render(); }),
    button('cat.import', 'import', async () => { const f = await o.pickFile(); if (!f) return; say(o.importCsv(await f.text())); render(); }),
    button('cat.export', 'export', () => { o.download(o.fileName, '﻿' + o.csvText(), 'text/csv'); say(t('cat.exported', { file: o.fileName })); }),
    button('cat.close', 'close', () => close()),
  );
  const close = () => { try { dlg.close(); } catch { /* already closed */ } dlg.remove(); };
  dlg.append(head, search, wrap, count, form, row, status);
  dlg.addEventListener('keydown', (e) => e.stopPropagation());   // typing here is not typing at the command line
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  render();
  d.body.append(dlg);
  dlg.showModal();
  fields.type.focus();
  return { dialog: dlg, close, refresh: render };
}
