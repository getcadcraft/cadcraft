/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ercui.js — the Electrical rules check palette: the findings of the circuit on the drawing (core/erc.js), a click selects and zooms to the parts,
 * Accept puts a finding aside, the pin types and the rule table are changed here, and the report is saved as a text file.
 * Everything changed here is kept in the drawing (api.drawing.data, key 'erc') and each change is one undo step.
 */
import { runErc, ercPins, cleanErc, levelOf, setLevel, setType, setAccepted, isDefaultErc, TYPES, LEVELS, DATA_KEY } from './erc.js';
import { boxOf } from './panelsdata.js';

export const ERC_CSS = `
.cr-erc{display:flex;flex-direction:column;gap:.2rem;margin:0;padding:0;list-style:none}
.cr-erc li{display:flex;gap:.3rem;align-items:flex-start}
.cr-erc li>button:first-child{flex:1;display:flex;gap:.4rem;align-items:flex-start;text-align:left;border:0;background:none;color:inherit;padding:.15rem .25rem;border-radius:.2rem;cursor:pointer}
.cr-erc li>button:first-child:hover{background:rgba(37,99,235,.14)}
.cr-erc .is-error .bi{color:#dc2626}.cr-erc .is-warning .bi{color:#ca8a04}
.cr-erc-wrap{overflow:auto;max-width:100%}
.cr-erc-matrix{border-collapse:collapse}
.cr-erc-matrix th,.cr-erc-matrix td{border:1px solid rgba(127,127,127,.3);padding:.05rem .15rem;text-align:center;white-space:nowrap}
.cr-erc-matrix th[scope=row]{text-align:left}
.cr-erc-matrix button{width:2rem;border:0;background:none;color:inherit;cursor:pointer;font-weight:600}
.cr-erc-matrix button[data-level=error]{background:rgba(220,38,38,.25)}.cr-erc-matrix button[data-level=warning]{background:rgba(202,138,4,.25)}
.cr-erc-pins{display:grid;grid-template-columns:auto minmax(0,1fr);gap:.15rem .5rem;align-items:center}
`;

/** The report as plain text. */
export function reportText(res, t, name) {
  const line = (r) => '  [' + t('erc.level.' + r.level) + '] ' + t('erc.rule.' + r.rule, r.vars);
  const out = [t('erc.report.title', { name }), t('erc.summary', res.counts), '', t('erc.report.open')];
  out.push(...(res.open.length ? res.open.map(line) : ['  ' + t('erc.none')]), '', t('erc.report.accepted'));
  out.push(...(res.accepted.length ? res.accepted.map(line) : ['  ' + t('erc.report.nothing')]));
  return out.join('\n') + '\n';
}

export function mountErc(api, { t, read, zoomTo, download, confirm }) {
  const doc = document;
  const h = (tag, attrs = {}, kids = []) => { const e = doc.createElement(tag); for (const k in attrs) { if (attrs[k] === false || attrs[k] === undefined) continue; if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); } e.append(...[].concat(kids).filter(Boolean)); return e; };
  const icon = (n) => h('i', { class: 'bi bi-' + n, 'aria-hidden': 'true' });   // i18n-ignore: icon class name
  const btn = (key, run, attrs = {}) => { const b = h('button', { type: 'button', class: 'cr-btn btn-line btn-xs-cc', text: t(key), ...attrs }); b.addEventListener('click', run); return b; };
  let local = null;   // a CadCraft without api.drawing.data keeps the settings for this session only
  const settings = () => cleanErc(api.drawing?.data ? api.drawing.data.get(DATA_KEY) : local);
  const save = (next) => {
    if (!api.drawing?.data) local = next;
    else if (isDefaultErc(next)) api.drawing.data.remove(DATA_KEY, { undo: true });
    else api.drawing.data.set(DATA_KEY, next, { undo: true });
    run();
  };

  let res = null, sheetNow = null;
  const sum = h('p', { class: 'cr-note', 'data-cr-erc-sum': '1', role: 'status' });
  const list = h('ul', { class: 'cr-erc', 'data-cr-erc-list': '1' });
  const accSum = h('summary', {}, [h('span', { 'data-cr-erc-accsum': '1' })]);
  const accList = h('ul', { class: 'cr-erc', 'data-cr-erc-accepted': '1' });
  const accFold = h('details', { class: 'cr-fold' }, [accSum, accList]);
  const pinBox = h('div', { class: 'cr-erc-pins', 'data-cr-erc-pins': '1' });
  const pinFold = h('details', { class: 'cr-fold', 'data-cr-erc-pinfold': '1' }, [h('summary', {}, [h('span', { text: t('erc.pins') })]), h('p', { class: 'cr-note', text: t('erc.pins.note') }), pinBox]);
  const matrixBox = h('div', { class: 'cr-erc-wrap', 'data-cr-erc-matrix': '1' });
  const matrixFold = h('details', { class: 'cr-fold', 'data-cr-erc-matrixfold': '1' }, [h('summary', {}, [h('span', { text: t('erc.matrix') })]), h('p', { class: 'cr-note', text: t('erc.matrix.note') }), matrixBox,
    h('div', { class: 'cr-row' }, [btn('erc.matrix.reset', () => save({ ...settings(), matrix: {} }), { 'data-cr-erc-reset': '1' })])]);

  const goto = (r) => {
    const ids = r.symIds.map((s) => read().entityOf.get(s)).filter((id) => id !== undefined);
    if (!ids.length) return;
    api.select(ids); zoomTo(boxOf(api.doc, ids));
  };
  const item = (r, accepted) => {
    const go = h('button', { type: 'button', 'data-cr-erc-go': r.rule, title: t('erc.go.tip') }, [icon(r.level === 'error' ? 'x-octagon-fill' : 'exclamation-triangle-fill'), h('span', { text: t('erc.level.' + r.level) + ': ' + t('erc.rule.' + r.rule, r.vars) })]);
    go.addEventListener('click', () => goto(r));
    const acc = btn(accepted ? 'erc.unaccept' : 'erc.accept', () => save(setAccepted(settings(), r.key, !accepted)), { [accepted ? 'data-cr-erc-unaccept' : 'data-cr-erc-accept']: r.rule, title: t(accepted ? 'erc.unaccept.tip' : 'erc.accept.tip') });
    return h('li', { class: 'is-' + r.level, 'data-cr-erc-row': r.key }, [go, acc]);
  };
  const paintPins = () => {
    pinBox.textContent = '';
    if (!sheetNow || !pinFold.open) return;
    for (const p of ercPins(sheetNow, settings())) {
      const sel = h('select', { class: 'field-cc', 'data-cr-erc-pin': p.key, 'aria-label': p.tag + '.' + p.pin }, TYPES.map((v) => h('option', { value: v, selected: v === p.type, text: t('erc.type.' + v) })));
      sel.addEventListener('change', () => save(setType(settings(), p.key, sel.value, p.def)));
      pinBox.append(h('span', { text: p.tag + '.' + p.pin }), sel);
    }
  };
  const paintMatrix = () => {
    const s = settings(), tbl = h('table', { class: 'cr-erc-matrix' });
    tbl.append(h('tr', {}, [h('td'), ...TYPES.map((v) => h('th', { scope: 'col', title: t('erc.type.' + v), text: t('erc.short.' + v) }))]));
    TYPES.forEach((a, i) => tbl.append(h('tr', {}, [h('th', { scope: 'row', text: t('erc.type.' + a) + ' (' + t('erc.short.' + a) + ')' }), ...TYPES.map((b, j) => {
      if (j > i) return h('td');
      const level = levelOf(a, b, s), label = t('erc.cell', { a: t('erc.type.' + a), b: t('erc.type.' + b), level: t('erc.level.' + level) });
      const c = h('button', { type: 'button', 'data-cr-erc-cell': b + '|' + a, 'data-level': level, 'aria-label': label, title: label, text: level === 'ok' ? '·' : t('erc.mark.' + level) });
      c.addEventListener('click', () => save(setLevel(settings(), a, b, LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length])));
      return h('td', {}, [c]);
    })])));
    matrixBox.textContent = ''; matrixBox.append(tbl);
  };
  pinFold.addEventListener('toggle', paintPins);

  const run = () => {
    const r = read();
    sheetNow = r.sheet; res = runErc(r.sheet, settings());
    list.textContent = ''; accList.textContent = '';
    for (const x of res.open) list.append(item(x, false));
    for (const x of res.accepted) accList.append(item(x, true));
    accSum.firstChild.textContent = t('erc.accepted', { n: res.accepted.length });
    accFold.hidden = !res.accepted.length;
    sum.textContent = !r.sheet.symbols.length ? t('circuit.pal.checks.empty') : res.rows.length ? t('erc.summary', res.counts) : t('erc.none');
    sum.classList.toggle('cr-warn', res.open.length > 0);
    paintPins(); paintMatrix();
    return res;
  };
  const name = () => String(api.doc.meta?.name || 'circuit');
  const report = () => reportText(run(), t, name());
  const body = () => [sum, h('div', { class: 'cr-row' }, [
    btn('erc.run', run, { 'data-cr-erc-run': '1', class: 'cr-btn is-primary btn-plot btn-xs-cc' }),
    btn('erc.report.save', () => download((name().replace(/[^\w.-]+/g, '-') || 'circuit') + '-erc.txt', report(), 'text/plain'), { 'data-cr-erc-report': '1' }),
  ]), list, accFold, pinFold, matrixFold, h('p', { class: 'cr-note', text: t('erc.note') })];
  return { body, run, report, result: () => res };
}
