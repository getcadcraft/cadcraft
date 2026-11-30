/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pickui.js — the "Pick a component" folding section of the Circuit simulation add-on (0.12 CL.5): choose a common part for the part selected on the sheet.
 * It writes lib, mpn, maker and package onto the symbol and fills the values the bundled index has (core/pickcore.js), shows the maker's data sheet link and the
 * date it was read, and works signed out. It reads and writes the sheet only through the editor's own calls (selected, sheet, commit, select).
 */
import { candidatesFor, listedOnly, planFor, applyPlan, clearPick, pickedOf, seriesOf, decadesFor, libraryUrl, INDEX } from './pickcore.js';

export const PICK_CSS = `
.cr-pick-list{display:flex;flex-direction:column;gap:.15rem;max-height:11rem;overflow:auto;border:1px solid var(--ws-line,rgba(127,127,127,.3));border-radius:.25rem;padding:.15rem}
.cr-pick-item{display:flex;flex-direction:column;align-items:flex-start;gap:0;text-align:left;width:100%;border:0;background:none;color:inherit;padding:.15rem .3rem;border-radius:.2rem;cursor:pointer}
.cr-pick-item:hover,.cr-pick-item[aria-pressed=true]{background:rgba(37,99,235,.14)}
.cr-pick-item small{opacity:.7;font-size:.85em}
.cr-pick .cr-fold>summary,.cr-fold[data-cr-pick=only]>summary{display:flex;justify-content:space-between;align-items:center}
.cr-pick-card{border:1px solid var(--ws-line,rgba(127,127,127,.3));border-radius:.3rem;padding:.4rem;display:flex;flex-direction:column;gap:.3rem}
.cr-pick-card h4{margin:0;font-size:1em}.cr-pick-vals{margin:0;padding-left:1rem}
.cr-pick-ok{color:#15803d}
`;

export function mountPick(doc, { t, editor, index = INDEX }) {
  const h = (tag, attrs = {}, kids = []) => { const e = doc.createElement(tag); for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else if (attrs[k] !== false && attrs[k] !== undefined) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); } e.append(...[].concat(kids).filter(Boolean)); return e; };
  const link = (href, text, extra = {}) => h('a', { href, target: '_blank', rel: 'noopener noreferrer', text, ...extra });   // i18n-ignore: link rel token
  const st = { row: null, query: '' };

  const status = h('p', { class: 'cr-note', 'data-cr-pick': 'status', role: 'status', 'aria-live': 'polite' });
  const search = h('input', { type: 'search', class: 'cr-input', 'data-cr-pick': 'search', 'aria-label': t('circuit.pick.search'), placeholder: t('circuit.pick.search'), style: 'max-width:none;background:#fff;color:#111', autocomplete: 'off' });
  const list = h('div', { class: 'cr-pick-list', 'data-cr-pick': 'list', role: 'group', 'aria-label': t('circuit.pick.list') });
  const card = h('div', { class: 'cr-pick-card', 'data-cr-pick': 'card', hidden: true });
  const current = h('div', { 'data-cr-pick': 'current' });
  const only = h('details', { class: 'cr-fold', 'data-cr-pick': 'only' });
  const note = h('p', { class: 'cr-note', text: t('circuit.pick.note') });

  const selSym = () => { const id = editor.selected(); return id ? editor.sheet.symbol(id) : null; };

  function renderCurrent() {
    current.textContent = '';
    const s = selSym();
    if (!s) { status.textContent = t('circuit.pick.nosel'); return; }
    status.textContent = t('circuit.pick.sel', { tag: s.tag || s.type, part: t('part.' + s.type) });
    const p = pickedOf(s, index);
    if (p) {
      const kids = [h('strong', { text: t('circuit.pick.current') }), ' ', (p.mpn || p.lib) + (p.maker ? ' · ' + p.maker : '') + (p.package ? ' · ' + p.package : '')];
      if (p.row) kids.push(' ', link(p.row.url, t('circuit.pick.datasheet'), { 'data-cr-pick': 'current-sheet' }));
      const clear = h('button', { type: 'button', class: 'cr-btn', 'data-cr-pick': 'clear', text: t('circuit.pick.clear') });
      clear.addEventListener('click', () => { clearPick(s); editor.commit(); editor.select(s.id); renderCurrent(); status.textContent = t('circuit.pick.cleared'); });
      current.append(h('p', { class: 'cr-note', 'data-cr-pick': 'current-line' }, kids), clear);
    }
  }

  function renderList() {
    list.textContent = '';
    const s = selSym();
    const rows = s ? candidatesFor(s.type, index) : [];
    const q = st.query.trim().toLowerCase();
    const shown = rows.filter((r) => !q || (r.name + ' ' + r.mpn + ' ' + r.maker + ' ' + r.family).toLowerCase().includes(q));
    if (!s) list.append(h('p', { class: 'cr-note', text: t('circuit.pick.nosel') }));
    else if (!rows.length) list.append(h('p', { class: 'cr-note', text: t('circuit.pick.none', { part: t('part.' + s.type) }) }));
    else if (!shown.length) list.append(h('p', { class: 'cr-note', text: t('circuit.pick.nomatch') }));
    for (const r of shown) {
      const b = h('button', { type: 'button', class: 'cr-pick-item', 'data-cr-pick-row': r.id, 'aria-pressed': String(st.row && st.row.id === r.id) }, [h('span', { text: r.name }), h('small', { text: r.family + (r.units > 1 ? ' · ' + t('circuit.pick.units', { n: r.units }) : '') })]);
      b.addEventListener('click', () => { st.row = r; renderList(); renderCard(); });
      list.append(b);
    }
  }

  function renderCard() {
    card.textContent = ''; const s = selSym(), r = st.row;
    if (!r || !s) { card.hidden = true; return; }
    card.hidden = false;
    card.append(h('h4', { text: r.name }));
    card.append(h('p', { class: 'cr-note', text: [r.maker, r.mpn && r.maker ? r.mpn : '', r.package].filter(Boolean).join(' · ') }));
    if (r.values && r.values.length) card.append(h('ul', { class: 'cr-pick-vals' }, r.values.map((v) => h('li', { text: v }))));
    if (r.units > 1) card.append(h('p', { class: 'cr-note', 'data-cr-pick': 'chip' }, [t('circuit.pick.chip', { n: r.units, part: t('part.' + s.type) })]));   // a chip with several gates is picked for one gate part: said here
    const ctl = h('div', { class: 'cr-row' });
    let getChoice = () => ({});
    if (r.variants) {
      const sel = h('select', { class: 'cr-input', 'data-cr-pick': 'variant', 'aria-label': t('circuit.pick.variant'), style: 'background:#fff;color:#111' }, r.variants.choices.map((c) => h('option', { value: c.value, text: c.label + ' (' + c.value + (r.variants.unit ? ' ' + r.variants.unit : '') + ')' })));
      ctl.append(h('label', { text: t('circuit.pick.variant') + ' ' }), sel); getChoice = () => ({ variant: sel.value });
    }
    const mant = seriesOf(r, index);
    if (mant) {
      const m = h('select', { class: 'cr-input', 'data-cr-pick': 'mantissa', 'aria-label': t('circuit.pick.mantissa'), style: 'background:#fff;color:#111' }, mant.map((x) => h('option', { value: String(x), text: String(x) })));
      const d = h('select', { class: 'cr-input', 'data-cr-pick': 'decade', 'aria-label': t('circuit.pick.decade'), style: 'background:#fff;color:#111' }, decadesFor(s.type).map((x) => h('option', { value: x.suffix, text: x.suffix === '' ? t('circuit.pick.unit.' + s.type) : x.suffix + t('circuit.pick.unit.' + s.type) })));
      ctl.append(h('label', { text: t('circuit.pick.value') + ' ' }), m, d); const prev = getChoice; getChoice = () => ({ ...prev(), mantissa: m.value, suffix: d.value });
    }
    const apply = h('button', { type: 'button', class: 'cr-btn is-primary', 'data-cr-pick': 'apply', text: t('circuit.pick.apply', { tag: s.tag || s.type }) });
    apply.addEventListener('click', () => {
      const sym = selSym(); if (!sym) { renderCurrent(); return; }
      const plan = planFor(r, sym.type, getChoice(), index);
      if (!plan.ok) { status.textContent = t('circuit.pick.wrongpart'); return; }
      applyPlan(sym, plan); editor.commit(); editor.select(sym.id);
      renderCurrent();
      const bits = plan.filled.map((f) => f.attr + ' = ' + f.value);
      status.textContent = t('circuit.pick.done', { tag: sym.tag || sym.type, name: r.name }) + (bits.length ? ' ' + t('circuit.pick.filled', { list: bits.join(', ') }) : ' ' + t('circuit.pick.nofill'));
      if (plan.filled.some((f) => f.derived)) status.textContent += ' ' + t('circuit.pick.derived');
      if (r.units > 1) status.textContent += ' ' + t('circuit.pick.chipdone', { n: r.units });
      if (plan.skipped.length) status.textContent += ' ' + t('circuit.pick.skipped', { list: [...new Set(plan.skipped)].join(', ') });
    });
    ctl.append(apply); card.append(ctl);
    const links = h('p', { class: 'cr-note' }, [link(r.url, r.maker ? t('circuit.pick.sheet', { maker: r.maker, date: r.date }) : t('circuit.pick.source', { date: r.date }), { 'data-cr-pick': 'sheet' }), ' · ', link(libraryUrl(r), t('circuit.pick.library'), { 'data-cr-pick': 'library' })]);
    card.append(links);
  }

  // parts with no matching part on this sheet's palette yet: still listed with their data sheet, never hidden
  function renderOnly() {
    only.textContent = '';
    const rows = listedOnly(index);
    only.append(h('summary', { style: 'display:flex;justify-content:space-between;align-items:center' }, [h('span', { text: t('circuit.pick.only', { n: rows.length }) }), h('i', { class: 'bi bi-chevron-right', 'aria-hidden': 'true' })]));
    const body = h('div', { class: 'cr-foldbody' }, [h('p', { class: 'cr-note', text: t('circuit.pick.onlynote') })]);
    const ul = h('ul', { class: 'cr-pick-vals' });
    for (const r of rows) ul.append(h('li', {}, [r.name + ' · ' + r.family + ' ', link(r.url, t('circuit.pick.datasheet'), { 'data-cr-pick-sheet': r.id })]));
    body.append(ul); only.append(body);
  }

  search.addEventListener('input', () => { st.query = search.value; renderList(); });
  const refresh = () => { renderCurrent(); renderList(); if (st.row && selSym() && !(st.row.parts || []).includes(selSym().type)) st.row = null; renderCard(); };
  // the editor owns selection; the section follows it from the page events the editor already gets
  for (const ev of ['pointerup', 'keyup', 'click']) editor.el.addEventListener(ev, () => setTimeout(refresh, 0));
  renderOnly(); refresh();

  const el = h('details', { class: 'cr-fold cr-pick', 'data-cr-tool': 'pick' }, [
    h('summary', { style: 'display:flex;justify-content:space-between;align-items:center' }, [h('span', { text: t('circuit.pick.title') }), h('i', { class: 'bi bi-chevron-right', 'aria-hidden': 'true' })]),
    h('div', { class: 'cr-foldbody' }, [status, current, search, list, card, only, note]),
  ]);
  el.addEventListener('toggle', () => { if (el.open) refresh(); });
  return { el, refresh, state: st, count: index.count };
}
