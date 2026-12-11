/* SPDX-License-Identifier: Apache-2.0 */
/**
 * selsets-ui.js — the Selection sets panel (over the drawing's top right, like the Classes panel; the drawing stays live), the
 * "reveal" highlight, and the Saved filters part of the Quick select dialog (select-dialogs.js). The rules are in selsets.js;
 * the actions the buttons run are selsets-cmd.js's setAction(). Names from the drawing reach the page only through el().
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { setAction } from './selsets-cmd.js';
import { listSets, findSet, saveSet, renameSet, listFilters, findFilter, saveFilter, renameFilter, deleteFilter, filterSpec } from './selsets.js';
import { cleanSelName, NAME_MAX } from './selsets-file.js';
import { quickSelect } from './qselect.js';

export const DRAG_TYPE = 'application/x-cadcraft-ids';
const REVEAL_MS = 4000, REVEAL_COLOR = '#d0006f';
const CSS_TEXT = `
.cc-selsets { position: absolute; top: .5rem; right: .5rem; z-index: 6; width: min(24rem, calc(100% - 1rem)); max-height: calc(100% - 1rem); overflow: auto;
  background: var(--sheet); color: var(--ink); border: var(--pen-1) solid var(--line); border-radius: var(--radius); padding: .5rem .65rem .6rem; font-size: .875rem; }
.cc-selsets[hidden] { display: none; }
.cc-selsets .cc-align-head .cc-h { margin: 0; }
.cc-selsets-new, .cc-saved-save { display: flex; gap: .35rem; margin: .4rem 0; }
.cc-selsets-new .cc-input, .cc-saved-save .cc-input { flex: 1 1 auto; min-width: 0; }
.cc-selsets-list { list-style: none; margin: 0; padding: 0; max-height: 16rem; overflow: auto; }
.cc-selsets-list li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: .4rem; padding: .15rem 0; border-top: var(--pen-1) solid var(--grid); }
.cc-selsets-list li:first-child { border-top: 0; }
.cc-selsets-name { border: 0; background: none; color: inherit; padding: .1rem .2rem; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; border-radius: var(--radius); }
.cc-selsets-name.is-picked { outline: var(--pen-1) solid var(--action); font-weight: 700; }
.cc-selsets-n { color: var(--ink-2); font-size: .75rem; }
.cc-selsets-actions, .cc-saved-actions { display: flex; flex-wrap: wrap; gap: .35rem; margin: .4rem 0; }
.cc-selsets .btn-sm-cc, .cc-saved .btn-sm-cc { white-space: nowrap; }
.cc-selsets .cc-note { font-size: .8125rem; margin: .3rem 0; color: var(--ink-2); }
.cc-saved { border-top: var(--pen-1) solid var(--grid); padding-top: .4rem; margin-top: .2rem; }
.cc-saved .cc-select { width: 100%; }
html.cc-phone .cc-selsets { top: auto; bottom: .5rem; max-height: 70%; }
`;
function style() {
  if (document.getElementById('cc-selsets-css')) return;
  document.head.append(el('style', { id: 'cc-selsets-css' }, CSS_TEXT));
}
const btn = (cls, label, data, onclick, extra = {}) => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: data, onclick, ...extra }, label);

export function installSelectionSets({ stage, doc, view, host, focusCommandLine }) {
  let node = null, body = null, picked = '', renaming = false, timer = 0;
  const print = (s) => host.print(s);
  const act = (kind, name, only) => { setAction({ doc, host, print }, kind, name, only); schedule(); };

  // ---- reveal: draw objects that are hidden, off, frozen or locked in a highlight colour for a few seconds ----
  let shown = [], until = 0;
  const prev = view.extraOverlay;
  view.extraOverlay = (ctx, v) => {
    prev?.(ctx, v);
    if (!shown.length) return;
    ctx.save();
    ctx.strokeStyle = REVEAL_COLOR; ctx.lineWidth = 3; ctx.setLineDash([]); ctx.globalAlpha = 1;
    for (const id of shown) {
      const e = doc.get(id);
      if (!e) continue;
      ctx.beginPath();
      v.traceEntity(ctx, e);
      if (!['line', 'poly', 'circle', 'arc', 'ellipse', 'point', 'xline', 'ray'].includes(e.type)) {   // text, blocks, hatches: also a frame round them
        const b = host.boundsOf?.(e);
        if (b) { const a = v.toScreen(b.minX, b.minY), c = v.toScreen(b.maxX, b.maxY); ctx.rect(Math.min(a.x, c.x), Math.min(a.y, c.y), Math.abs(c.x - a.x), Math.abs(c.y - a.y)); }
      }
      ctx.stroke();
    }
    ctx.restore();
  };
  host.revealObjects = (ids) => {
    shown = [...ids]; clearTimeout(until); view.invalidate();
    until = setTimeout(() => { shown = []; view.invalidate(); }, REVEAL_MS);
  };
  host.revealed = () => shown.slice();

  function save(name) {
    const clean = cleanSelName(name);
    if (!clean) { print(t('selsets.set.noname')); return; }
    const ids = [...host.selection];
    const n = doc.change('SELECTIONSET', () => saveSet(doc, clean, ids));
    if (!n) { print(t('selsets.set.nothing')); return; }
    picked = findSet(doc, clean).name;
    print(t('selsets.set.saved', { name: picked, n }));
    render();
  }

  /** Objects dragged from the drawing or the layer list carry their ids as JSON in DRAG_TYPE; dropping them on a row adds them (one undo step). */
  function dropOn(name, raw) {
    let ids = [];
    try { ids = JSON.parse(raw).filter((x) => Number.isFinite(x)); } catch { return; }
    if (!ids.length) return;
    act('addto', name, ids);
  }
  host.dropOnSelectionSet = dropOn;

  function row(s) {
    const name = renaming && picked === s.name
      ? el('input', { type: 'text', className: 'cc-input', value: s.name, maxLength: NAME_MAX, 'aria-label': t('selsets.rename'), dataset: { selsetRenameInput: '' },
        onkeydown: (ev) => {
          if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); renaming = false; render(); }
          if (ev.key === 'Enter') {
            ev.preventDefault();
            const to = cleanSelName(ev.target.value);
            renaming = false;
            if (doc.change('SELECTIONSET', () => renameSet(doc, s.name, to))) { print(t('selsets.set.renamed', { from: s.name, to })); picked = to; } else print(t('selsets.set.rename.bad', { name: to }));
            render();
          }
        } })
      : el('button', { type: 'button', className: 'cc-selsets-name' + (picked === s.name ? ' is-picked' : ''), 'aria-current': picked === s.name ? 'true' : null, dataset: { selsetPick: s.name }, onclick: () => { picked = s.name; render(); } }, s.name);
    return el('li', { dataset: { selset: s.name }, ondragover: (ev) => { if (ev.dataTransfer?.types?.includes(DRAG_TYPE)) ev.preventDefault(); },
      ondrop: (ev) => { const raw = ev.dataTransfer?.getData(DRAG_TYPE); if (!raw) return; ev.preventDefault(); dropOn(s.name, raw); } }, name,
      el('span', { className: 'cc-selsets-n tabular', dataset: { selsetCount: '' } }, t('selsets.count', { n: s.ids.length })),
      btn('btn-line', t('selsets.select'), { selsetSelect: '' }, () => { picked = s.name; act('select', s.name); }));
  }

  function render() {
    if (!node || node.hidden) return;
    const sets = listSets(doc);
    if (!sets.some((s) => s.name === picked)) { picked = sets[0]?.name || ''; renaming = false; }
    const typed = body.querySelector('[data-selset-new-name]')?.value || '';
    const nameIn = el('input', { type: 'text', className: 'cc-input', maxLength: NAME_MAX, value: typed, placeholder: t('selsets.name.ph'), 'aria-label': t('selsets.name.ph'), dataset: { selsetNewName: '' } });
    const form = el('form', { className: 'cc-selsets-new', onsubmit: (ev) => { ev.preventDefault(); const v = nameIn.value; nameIn.value = ''; save(v); } },
      nameIn, el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', dataset: { selsetSave: '' } }, t('selsets.save')));
    const act2 = (kind, label) => btn('btn-line', label, { selsetDo: kind }, () => act(kind, picked), { disabled: !picked && kind !== 'end' });
    body.replaceChildren(form,
      sets.length ? el('ul', { className: 'cc-selsets-list', 'aria-label': t('selsets.title') }, ...sets.map(row)) : el('p', { className: 'cc-note' }, t('selsets.set.none')),
      el('div', { className: 'cc-selsets-actions' },
        act2('add', t('selsets.add')), act2('remove', t('selsets.remove')), act2('addto', t('selsets.addto')), act2('removefrom', t('selsets.removefrom')), act2('hide', t('selsets.hide')), act2('show', t('selsets.show')),
        act2('isolate', t('selsets.isolate')), act2('end', t('selsets.end')), act2('reveal', t('selsets.reveal')),
        btn('btn-line', t('selsets.rename'), { selsetRename: '' }, () => { renaming = true; render(); body.querySelector('[data-selset-rename-input]')?.select(); }, { disabled: !picked }),
        act2('delete', t('selsets.delete'))),
      el('p', { className: 'cc-note' }, t('selsets.note')));
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(render, 40); }
  doc.on(() => { if (node && !node.hidden) schedule(); });

  function build() {
    style();
    const close = el('button', { type: 'button', className: 'cc-align-close btn-icon-cc', 'aria-label': t('selsets.close'), onclick: () => api.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
    body = el('div');
    node = el('section', { className: 'cc-selsets', role: 'region', 'aria-label': t('selsets.title'), dataset: { selsetsPanel: '' } },
      el('div', { className: 'cc-align-head' }, el('h2', { className: 'cc-h' }, t('selsets.title')), close), body);
    node.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' && !renaming) api.close(); });
    stage.append(node);
  }
  const api = {
    open() { if (!node) build(); node.hidden = false; render(); node.querySelector('input')?.focus(); },
    close() { if (node) node.hidden = true; focusCommandLine?.(); },
  };
  host.selectionSetsPanel = () => api.open();
  return api;
}

/** The Quick select dialog's saved filters. `rule()` = the dialog's controls now; `run(spec)` closes the dialog with it. */
export function savedFilterSection({ doc, entities, current, rule, run, tell }) {
  style();
  const list = el('select', { className: 'cc-select', id: 'cc-qs-saved', size: 4, dataset: { qsSaved: '' } });
  const name = el('input', { type: 'text', className: 'cc-input', maxLength: NAME_MAX, placeholder: t('selsets.filter.name.ph'), 'aria-label': t('selsets.filter.name.ph'), dataset: { qsSavedName: '' } });
  const chosen = () => (list.value ? findFilter(doc, list.value) : null);
  const buttons = {};
  const enable = () => { for (const k of ['run', 'rename', 'del']) buttons[k].disabled = !chosen(); };
  const fill = (keep) => { list.replaceChildren(...listFilters(doc).map((f) => el('option', { value: f.name, selected: f.name === keep }, f.name))); if (!keep) list.selectedIndex = -1; enable(); };
  const spec = (f) => filterSpec(f, current);
  const go = () => {
    const f = chosen();
    if (!f) return;
    if (f.apply === 'sel' && !current.size) { tell(t('selsets.filter.needs_selection', { name: f.name })); return; }
    run(spec(f));
  };
  const save = () => {
    const wanted = cleanSelName(name.value);
    if (!wanted) { tell(t('selsets.set.noname')); name.focus(); return; }
    const r = rule();
    const f = doc.change('QSELECT', () => saveFilter(doc, { name: wanted, apply: r.within ? 'sel' : 'all', type: r.type, prop: r.prop, op: r.op, value: r.value, exclude: r.exclude }));
    if (!f) { tell(t('selsets.filter.bad')); return; }
    name.value = '';
    fill(f.name);
    tell(t('selsets.filter.saved', { name: f.name }));
  };
  buttons.run = btn('btn-plot', t('selsets.filter.run'), { qsRun: '' }, go);
  buttons.rename = btn('btn-line', t('selsets.rename'), { qsRename: '' }, () => {
    const f = chosen(), to = cleanSelName(name.value);
    if (!f) return;
    if (!to) { tell(t('selsets.filter.rename.type')); name.focus(); return; }
    if (!doc.change('QSELECT', () => renameFilter(doc, f.name, to))) { tell(t('selsets.filter.rename.bad', { name: to })); return; }
    name.value = '';
    fill(to);
  });
  buttons.del = btn('btn-line btn-danger', t('selsets.delete'), { qsDelete: '' }, () => {
    const f = chosen();
    if (!f) return;
    doc.change('QSELECT', () => deleteFilter(doc, f.name));
    fill();
    tell(t('selsets.filter.deleted', { name: f.name }));
  });
  list.addEventListener('change', () => { enable(); const f = chosen(); if (f) tell(t('selsets.filter.count', { name: f.name, n: quickSelect(entities, spec(f), doc).size })); });
  list.addEventListener('dblclick', go);
  list.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(); } });
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); save(); } });
  fill();
  return el('div', { className: 'span cc-saved' },
    el('label', { htmlFor: 'cc-qs-saved' }, t('selsets.filter.title')), list,
    el('div', { className: 'cc-saved-actions' }, buttons.run, buttons.rename, buttons.del),
    el('div', { className: 'cc-saved-save' }, name, btn('btn-line', t('selsets.filter.saveas'), { qsSaveAs: '' }, save)));
}
