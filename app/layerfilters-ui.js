/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layerfilters-ui.js — ORS2.2: the filter bar of the Layers panel and the Layer manager. One drop-down (All layers, then the saved filters),
 * a button that opens the rule form (name, name pattern, color, linetype, on, frozen, locked, plot; Save, Delete, Close), and a count of
 * what matches. The engine is layerfilters.js. Both places build one with the same call and share the filter in use.
 *
 *   buildFilterBar({ doc, el, t, print, linetypeNames, onChange }) → { el, refresh() }   onChange() = redraw the list
 */
import { filtersOf, matchingLayers, saveFilter, deleteFilter, getActive, setActive, onActive, cleanRule, filterTree } from './layerfilters.js';

export function buildFilterBar({ doc, el, t, print = () => {}, linetypeNames = () => [], onChange = () => {} }) {
  const pick = el('select', { className: 'cc-select cc-lf-pick', 'aria-label': t('layerfilter.pick'), dataset: { lfPick: '' } });
  const edit = el('button', { type: 'button', className: 'cc-flag cc-lf-edit', title: t('layerfilter.edit'), 'aria-label': t('layerfilter.edit'), 'aria-expanded': 'false', dataset: { lfEdit: '' } }, el('i', { className: 'bi bi-funnel', 'aria-hidden': 'true' }));
  const count = el('span', { className: 'cc-note cc-lf-count', role: 'status', dataset: { lfCount: '' } });
  const form = el('div', { className: 'cc-lf-form', hidden: true, dataset: { lfForm: '' } });
  const field = (key, label, input) => el('label', { className: 'cc-lf-field' }, el('span', {}, label), input);
  const name = el('input', { type: 'text', className: 'cc-input', maxLength: 64, autocomplete: 'off', dataset: { lfName: '' } });
  const pattern = el('input', { type: 'text', className: 'cc-input', maxLength: 255, autocomplete: 'off', placeholder: t('layerfilter.pattern.ph'), dataset: { lfPattern: '' } });
  const color = el('input', { type: 'text', className: 'cc-input', maxLength: 7, autocomplete: 'off', placeholder: t('layerfilter.color.ph'), dataset: { lfColor: '' } });
  const lt = el('select', { className: 'cc-select', dataset: { lfLinetype: '' } });
  const tri = (key) => el('select', { className: 'cc-select', dataset: { lfState: key } },
    el('option', { value: '' }, t('layerfilter.any')), el('option', { value: 'yes' }, t('layerfilter.yes')), el('option', { value: 'no' }, t('layerfilter.no')));
  const inside = el('select', { className: 'cc-select', dataset: { lfParent: '' } });   // MW.371: a filter inside another
  const states = { on: tri('on'), frozen: tri('frozen'), locked: tri('locked'), plot: tri('plot') };
  const note = el('span', { className: 'cc-note', role: 'status', dataset: { lfNote: '' } });
  const save = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { lfSave: '' } }, t('layerfilter.save'));
  const del = el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-danger', dataset: { lfDelete: '' } }, t('layerfilter.delete'));
  const close = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { lfClose: '' } }, t('layerfilter.close'));
  form.append(
    field('name', t('layerfilter.name'), name), field('parent', t('layerfilter.inside'), inside), field('pattern', t('layerfilter.pattern'), pattern), field('color', t('layerfilter.color'), color), field('linetype', t('layerfilter.linetype'), lt),
    field('on', t('layerfilter.on'), states.on), field('frozen', t('layerfilter.frozen'), states.frozen), field('locked', t('layerfilter.locked'), states.locked), field('plot', t('layerfilter.plot'), states.plot),
    el('div', { className: 'cc-lf-actions' }, save, del, close, note));

  const tv = (v) => (v === true ? 'yes' : v === false ? 'no' : '');
  const fromTv = (s) => (s === 'yes' ? true : s === 'no' ? false : null);
  function fillForm(f) {
    const r = cleanRule(f?.rule);
    name.value = f?.name || '';
    pattern.value = r.pattern;
    color.value = r.color === null ? '' : String(r.color);
    lt.replaceChildren(el('option', { value: '' }, t('layerfilter.any')), ...[...new Set([...linetypeNames(doc), ...(r.linetype ? [r.linetype] : [])])].map((n) => el('option', { value: n }, n)));
    lt.value = r.linetype || '';
    const tree = filterTree(doc).filter((x) => !f || x.name.toLowerCase() !== f.name.toLowerCase());   // not itself; a filter inside it is refused on Save
    inside.replaceChildren(el('option', { value: '' }, t('layerfilter.inside.none')), ...tree.map((x) => el('option', { value: x.name }, '\u00a0\u00a0'.repeat(x.depth) + x.name)));
    inside.value = f?.parent && tree.some((x) => x.name === f.parent) ? f.parent : '';
    for (const k of Object.keys(states)) states[k].value = tv(r[k]);
    del.disabled = !f;
  }
  function ruleFromForm() {
    const c = color.value.trim();
    const col = /^#[0-9a-f]{6}$/i.test(c) ? c : c !== '' && /^\d+$/.test(c) ? parseInt(c, 10) : null;
    return cleanRule({ pattern: pattern.value, color: col, linetype: lt.value || null, on: fromTv(states.on.value), frozen: fromTv(states.frozen.value), locked: fromTv(states.locked.value), plot: fromTv(states.plot.value) });
  }
  function refresh() {
    const list = filtersOf(doc), act = getActive(doc);
    pick.replaceChildren(el('option', { value: '' }, t('layerfilter.all')), ...filterTree(doc).map((x) => el('option', { value: x.name }, '\u00a0\u00a0'.repeat(x.depth) + (x.depth ? '\u2514 ' : '') + x.name)));   // MW.371: filters inside filters as a tree
    pick.value = act && list.some((f) => f.name === act) ? act : '';
    if (!pick.value && act) setActive(doc, null);
    const a = getActive(doc);
    count.textContent = a ? t('layerfilter.count', { n: matchingLayers(doc, a).length, total: doc.layers.size }) : '';
    if (form.hidden === false && document.activeElement && form.contains(document.activeElement)) return;   // keep what is being typed
    if (!form.hidden) fillForm(list.find((f) => f.name === a) || null);
  }
  pick.addEventListener('change', () => { setActive(doc, pick.value || null); if (!form.hidden) fillForm(filtersOf(doc).find((f) => f.name === pick.value) || null); });
  edit.addEventListener('click', () => {
    form.hidden = !form.hidden; edit.setAttribute('aria-expanded', String(!form.hidden));
    if (!form.hidden) { fillForm(filtersOf(doc).find((f) => f.name === getActive(doc)) || null); name.focus(); }
  });
  close.addEventListener('click', () => { form.hidden = true; edit.setAttribute('aria-expanded', 'false'); edit.focus(); });
  save.addEventListener('click', () => {
    const r = saveFilter(doc, name.value, ruleFromForm(), inside.value || null);
    if (!r.ok) { note.textContent = t('layerfilter.err.' + r.error); return; }
    note.textContent = '';
    print(t('layerfilter.saved', { name: r.name, n: matchingLayers(doc, r.name).length }));
    setActive(doc, r.name);
    fillForm(filtersOf(doc).find((f) => f.name === r.name));
  });
  del.addEventListener('click', () => { const n = name.value; if (deleteFilter(doc, n)) { print(t('layerfilter.deleted', { name: n })); fillForm(null); } refresh(); onChange(); });
  for (const inp of [name, pattern, color]) inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); save.click(); } else if (e.key === 'Escape') { e.preventDefault(); close.click(); } });
  const wrap = el('div', { className: 'cc-lf', dataset: { layerFilterBar: '' } }, el('div', { className: 'cc-lf-row' }, pick, edit), count, form);
  const off = onActive(() => { refresh(); onChange(); });
  refresh();
  return { el: wrap, refresh, destroy: off };
}
