/* SPDX-License-Identifier: Apache-2.0 */
/**
 * takeoffout.js — "Parts list to quantity takeoff" (0.12 CL.6), one folding section under the schematic in the Circuit simulation add-on.
 * Makes the parts list of this circuit, or of the board in Board design (window.ccBoards, when that add-on is on), groups identical parts
 * with their designators, multiplies by the boards to build, and hands it to TakeoffCraft as a quantities file (takeoffout/partsout.js).
 * Hand-off, host independent: in the same window as TakeoffCraft (SuperCad Studio) its own importer takes the file; in the lab, where
 * the two are separate apps, the file opens TakeoffCraft in a new tab through the shared hand-off store (dev/handoff.js), or is saved
 * and opened there by hand. No price is written: TakeoffCraft prices from the person's own price list.
 * Every string is a key of lang/en.json (circuit.takeoff.*); text is always set as text.
 */
import { circuitRows, boardRows, groupRows, partsFile, refsText } from '../takeoffout/partsout.js';

const KINDS = ['R', 'C', 'L', 'SW', 'D', 'LED', 'NPN', 'PNP', 'NMOS', 'PMOS', 'OPAMP', 'Q', 'U', 'J', 'M'];
export const TAKEOFF_CSS = `
.cr-tk-row{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center}
.cr-tk-table td.refs{max-width:11rem;word-break:break-word}
`;

export function mountTakeoff(doc, { t, getSheet, download }) {
  const h = (tag, attrs = {}, kids = []) => { const e = doc.createElement(tag); for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); } e.append(...kids); return e; };
  const kindName = (type) => (KINDS.includes(type) ? t('circuit.takeoff.kind.' + type) : '');
  const board = () => { try { return globalThis.ccBoards && globalThis.ccBoards.boardJson ? globalThis.ccBoards.boardJson() : null; } catch { return null; } };
  const boardFields = () => { try { return (globalThis.ccBoards.panel.state().fields) || {}; } catch { return {}; } };

  const source = h('select', { class: 'field-cc',  id: 'cr-tk-source', 'data-cr-tk': 'source' }, [h('option', { value: 'circuit', text: t('circuit.takeoff.source.circuit') }), h('option', { value: 'board', text: t('circuit.takeoff.source.board') })]);
  const boards = h('input', { id: 'cr-tk-boards', class: 'cr-input field-cc', type: 'number', min: '1', step: '1', value: '1', size: '5', 'data-cr-tk': 'boards', autocomplete: 'off' });
  const status = h('p', { class: 'cr-status', role: 'status', 'data-cr-tk-status': '1' });
  const out = h('div', { 'data-cr-tk-out': '1' });
  let made = null;   // the last { json, lines, left }

  const say = (key, vars, warn) => { status.textContent = key ? t(key, vars || {}) : ''; status.classList.toggle('cr-warn', !!warn); };
  const fname = (project) => ((project || 'parts').replace(/[^\w.-]+/g, '-') || 'parts') + '-parts.quantities.json';

  function make() {
    out.textContent = ''; made = null;
    const n = Number(boards.value.trim());
    let r;
    if (source.value === 'board') {
      const b = board();
      if (!b || !(b.parts || []).length) { say('circuit.takeoff.noboard', null, true); return null; }
      r = { ...boardRows(b, boardFields(), { kindName }), project: b.name || 'board' };
    } else {
      const sh = getSheet();
      r = { ...circuitRows(sh.symbols, { kindName }), project: sh.name || 'circuit' };
    }
    if (!r.rows.length) { say('circuit.takeoff.none', null, true); return null; }
    const lines = groupRows(r.rows);
    const f = partsFile(lines, { project: r.project, boards: n, app: 'CadCraft', note: (l, nb) => t('circuit.takeoff.itemnote', { per: l.per, boards: nb, refs: refsText(l) }) });
    if (!f.ok) { say('circuit.takeoff.err.' + f.why, null, true); return null; }
    made = { json: f.json, lines, left: r.left, project: r.project, parts: f.parts, boards: n };
    const tab = h('table', { class: 'cr-table cr-tk-table', 'data-cr-tk-table': '1' });
    tab.append(h('tr', {}, ['refs', 'part', 'package', 'mpn', 'per', 'qty'].map((k) => h('th', { text: t('circuit.takeoff.col.' + k) }))));
    f.json.items.forEach((it, i) => {
      const l = lines[i];
      tab.append(h('tr', { 'data-cr-tk-row': it.key }, [h('td', { class: 'refs', text: l.refs.join(' ') }), h('td', { text: [l.kind, l.value].filter(Boolean).join(' ') }), h('td', { text: l.package }), h('td', { text: [l.mpn, l.mpn ? l.maker : ''].filter(Boolean).join(', ') }), h('td', { class: 'n', text: String(it.per) }), h('td', { class: 'n', 'data-cr-tk-qty': '1', text: String(it.qty) })]));
    });
    out.append(tab);
    say('circuit.takeoff.summary', { lines: lines.length, parts: f.parts, boards: n });
    if (r.left.length) out.append(h('p', { class: 'cr-note', text: t('circuit.takeoff.left', { tags: r.left.slice(0, 12).join(' ') }) }));
    return made;
  }

  async function send() {
    const m = make(); if (!m) return;
    const name = fname(m.project);
    // the same window (SuperCad Studio): TakeoffCraft's own importer
    const tk = globalThis.takeoffcraft;
    if (tk && typeof tk.importQuantities === 'function') { say(tk.importQuantities(m.json, name) ? 'circuit.takeoff.sentwin' : 'circuit.takeoff.err.refused', { lines: m.lines.length }, false); return; }
    // two apps (the lab): the hand-off store opens TakeoffCraft in a new tab; the address is this page's own with the app's name swapped
    const url = location.pathname.replace(/\/cadcraft\/?$/, '/takeoffcraft');
    if (url === location.pathname) { say('circuit.takeoff.nowhere', null, true); return; }
    try {
      const { sendHandoff } = await import('../../../handoff.js');
      await sendHandoff(url, new File([JSON.stringify(m.json)], name, { type: 'application/json' }), 'cadcraft');
      say('circuit.takeoff.sent', { lines: m.lines.length });
    } catch (e) { say(e && e.code === 'blocked' ? 'circuit.takeoff.blocked' : 'circuit.takeoff.failed', { reason: String((e && e.message) || e) }, true); }
  }
  function save() { const m = make(); if (!m) return; download(fname(m.project), JSON.stringify(m.json, null, 1), 'application/json'); say('circuit.takeoff.saved', { file: fname(m.project) }); }

  const btn = (key, run, attrs) => { const b = h('button', { type: 'button', class: 'cr-btn btn-line btn-xs-cc', text: t(key), ...attrs }); b.addEventListener('click', run); return b; };
  const body = h('div', { class: 'cr-foldbody' }, [
    h('p', { class: 'cr-note', text: t('circuit.takeoff.note') }),
    h('div', { class: 'cr-tk-row' }, [h('label', { for: 'cr-tk-source', text: t('circuit.takeoff.source') }), source, h('label', { for: 'cr-tk-boards', text: t('circuit.takeoff.boards') }), boards]),
    h('div', { class: 'cr-tk-row' }, [btn('circuit.takeoff.make', make, { 'data-cr-tk-act': 'make' }), btn('circuit.takeoff.send', send, { 'data-cr-tk-act': 'send', class: 'cr-btn is-primary btn-plot btn-xs-cc' }), btn('circuit.takeoff.save', save, { 'data-cr-tk-act': 'save' })]),
    status, out,
  ]);
  const el = h('details', { class: 'cr-fold', 'data-cr-tool': 'takeoff' }, [h('summary', {}, [h('span', { text: t('circuit.takeoff.title') }), h('i', { class: 'bi bi-chevron-right', 'aria-hidden': 'true' })]), body]);
  return { el, make, send, last: () => made };
}
