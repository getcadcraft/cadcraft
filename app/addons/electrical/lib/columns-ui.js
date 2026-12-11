/* SPDX-License-Identifier: Apache-2.0 */
/**
 * columns-ui.js — the dialog for the columns of the lists (MW.250): tick, Up and Down, rename, width, Reset to ours, save to and
 * read from a file. It edits a copy; OK hands the new set to `onOk`. Add-ons bring no stylesheet: layout only, the look is CadCraft's.
 */

import { t } from './text.js';
import { columnChoice, entriesOf, readColumnsFile, columnsFile, MAX_LABEL, MAX_WIDTH, MAX_FILE } from './columns.js';

/**
 * o: { document, defaults (Map list → our columns), names ({list: its name}), set, list (shown first), note, fileName,
 *      download(name, text, mime), pickFile() → File | null, onOk(set) → true when taken, or a message to show }.
 * → { dialog, close() }
 */
export function openColumnsDialog(o) {
  const d = o.document;
  const mk = (tag, props = {}, style = '') => { const n = d.createElement(tag); Object.assign(n, props); if (style) n.style.cssText = style; return n; };
  const button = (key, data, fn, label) => { const b = mk('button', { type: 'button', className: 'btn-line btn-sm-cc', textContent: label || t(key) }); b.setAttribute('data-el-cols', data); b.addEventListener('click', fn); return b; };
  const work = new Map();
  const load = (set) => { for (const [id, defs] of o.defaults) work.set(id, columnChoice(defs, set[id])); };
  load(o.set || {});
  const current = () => { const set = {}; for (const [id, defs] of o.defaults) { const e = entriesOf(defs, work.get(id)); if (e) set[id] = e; } return set; };
  const emptyList = () => [...work].find(([, choice]) => !choice.some((c) => c.show))?.[0] || null;

  const dlg = mk('dialog', { className: 'el-cols' }, 'width:min(96vw,44rem);max-height:92vh;overflow:auto;padding:0.75rem 1rem');
  dlg.setAttribute('aria-label', t('columns.title'));
  const head = mk('h2', { textContent: t('columns.title') }, 'font-size:1rem;margin:0 0 0.5rem');
  const pick = mk('select', { className: 'select-cc' });
  pick.setAttribute('data-el-cols', 'list');
  for (const id of o.defaults.keys()) pick.append(mk('option', { value: id, textContent: o.names[id] || id }));
  if (o.defaults.has(o.list)) pick.value = o.list;
  const pickRow = mk('label', {}, 'display:flex;gap:0.5rem;align-items:center;margin-bottom:0.5rem');
  pickRow.append(mk('span', { textContent: t('columns.list') }), pick);
  const grid = mk('div', {}, 'display:grid;grid-template-columns:auto minmax(6rem,1fr) minmax(8rem,1.4fr) 5.5rem auto auto;gap:0.25rem 0.5rem;align-items:center');
  const note = mk('p', { textContent: o.note || '' }, 'font-size:0.8125rem;margin:0.5rem 0 0');
  const status = mk('p', {}, 'font-size:0.8125rem;margin:0.35rem 0 0;min-height:1.2em');
  status.setAttribute('role', 'status');
  status.setAttribute('data-el-cols', 'status');
  const say = (s) => { status.textContent = s; };

  function render() {
    const choice = work.get(pick.value);
    const cells = ['columns.show', 'columns.ours', 'columns.heading', 'columns.width'].map((k) => mk('strong', { textContent: t(k) }, 'font-size:0.8125rem'));
    cells.push(mk('span'), mk('span'));
    choice.forEach((c, i) => {
      const tick = mk('input', { type: 'checkbox', checked: c.show });
      tick.setAttribute('data-el-col-show', c.key);
      tick.setAttribute('aria-label', t('columns.show') + ' ' + c.ours);
      tick.addEventListener('change', () => { c.show = tick.checked; });
      const label = mk('input', { type: 'text', className: 'field-cc', value: c.label, placeholder: c.ours, maxLength: MAX_LABEL }, 'min-width:0');
      label.setAttribute('data-el-col-label', c.key);
      label.setAttribute('aria-label', t('columns.heading') + ' ' + c.ours);
      label.addEventListener('input', () => { c.label = label.value; });
      const width = mk('input', { type: 'number', className: 'field-cc', min: '0', max: String(MAX_WIDTH), value: c.width ? String(c.width) : '', placeholder: t('columns.auto') }, 'width:100%');
      width.setAttribute('data-el-col-width', c.key);
      width.setAttribute('aria-label', t('columns.width') + ' ' + c.ours);
      width.addEventListener('input', () => { c.width = Number(width.value) || 0; });
      const move = (by) => () => { const j = i + by; if (j < 0 || j >= choice.length) return; choice.splice(j, 0, choice.splice(i, 1)[0]); render(); grid.querySelector('[data-el-col-' + (by < 0 ? 'up' : 'down') + '="' + c.key + '"]')?.focus(); };
      const up = button('columns.up', 'up', move(-1)), down = button('columns.down', 'down', move(1));
      up.setAttribute('data-el-col-up', c.key);
      down.setAttribute('data-el-col-down', c.key);
      up.disabled = i === 0;
      down.disabled = i === choice.length - 1;
      cells.push(tick, mk('span', { textContent: c.ours }), label, width, up, down);
    });
    grid.replaceChildren(...cells);
  }
  pick.addEventListener('change', () => { say(''); render(); });

  const close = () => { try { dlg.close(); } catch { /* already closed */ } dlg.remove(); };
  const guard = () => { const id = emptyList(); if (!id) return false; pick.value = id; render(); say(t('columns.bad.none', { list: o.names[id] || id })); return true; };
  const row = mk('div', {}, 'display:flex;flex-wrap:wrap;gap:0.5rem;justify-content:flex-end;margin-top:0.75rem');
  row.append(
    button('columns.reset', 'reset', () => { work.set(pick.value, columnChoice(o.defaults.get(pick.value), null)); render(); say(t('columns.reset.done')); }),
    button('columns.save', 'save', () => { if (guard()) return; o.download(o.fileName, columnsFile(current()), 'application/json'); say(t('columns.saved', { file: o.fileName })); }),
    button('columns.read', 'read', async () => {
      const file = await o.pickFile();
      if (!file) return;
      const r = file.size > MAX_FILE ? { ok: false, message: t('columns.bad.big') } : readColumnsFile(await file.text(), o.defaults);
      if (!r.ok) { say(r.message); return; }
      load(r.set);
      const first = Object.keys(r.set)[0];
      if (first && !r.set[pick.value]) pick.value = first;
      render();
      say(t('columns.read.done', { n: Object.keys(r.set).length }));
    }),
    button('columns.cancel', 'cancel', close),
    button('columns.ok', 'ok', () => { if (guard()) return; const r = o.onOk(current()); if (r === true) close(); else say(r); }),
  );
  dlg.append(head, pickRow, grid, note, status, row);
  dlg.addEventListener('keydown', (e) => e.stopPropagation());   // typing here is not typing at the command line
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  render();
  d.body.append(dlg);
  dlg.showModal();
  pick.focus();
  return { dialog: dlg, close };
}
