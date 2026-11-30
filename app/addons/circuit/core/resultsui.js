/* SPDX-License-Identifier: Apache-2.0 */
/**
 * resultsui.js — draws the result of a run (operating point, transient, AC) as tables and charts into a box (0.12 CL.10).
 * The same drawing the add-on window used; the Results palette and the window both call it. No sizes of its own for text.
 * renderResult(doc, box, res, sheet, { t, words, onReadings(map) }) — res is what core/sim.js returned.
 */
import { lineChart, eng } from './charts.js';

export function renderResult(doc, box, res, sheet, { t, words, onReadings = () => {} }) {
  const h = (tag, attrs = {}, kids = []) => { const e = doc.createElement(tag); for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); } e.append(...kids); return e; };
  box.textContent = '';
  if (!res.ok) { for (const p of res.problems) box.append(h('p', { class: 'cr-warn', text: words(p) })); onReadings(new Map()); return; }
  if (res.kind === 'op') {
    const tab = h('table', { class: 'cr-table', 'data-cr-table': 'nets' }, [h('caption', { text: t('res.op') })]);
    tab.append(h('tr', {}, [h('th', { text: t('res.net') }), h('th', { text: t('res.volts') })]));
    for (const n of res.nets) tab.append(h('tr', { 'data-cr-net-row': n.node }, [h('td', { text: n.node === '0' ? t('res.ground') : n.name }), h('td', { class: 'n', text: eng(n.v, 'V') })]));
    box.append(tab);
    const cur = Object.entries(res.currents);
    if (cur.length) {
      const tc = h('table', { class: 'cr-table', 'data-cr-table': 'currents' });
      tc.append(h('tr', {}, [h('th', { text: t('res.part') }), h('th', { text: t('res.amps') })]));
      for (const [id, i] of cur) tc.append(h('tr', { 'data-cr-cur': sheet.symbol(id).tag }, [h('td', { text: sheet.symbol(id).tag }), h('td', { class: 'n', text: eng(i, 'A') })]));
      box.append(tc, h('p', { class: 'cr-note', text: t('res.currentnote') }));
    }
    if (res.meters.length) {   // meter readings are listed here; they are not drawn on the drawing (an add-on has no overlay on the canvas for a reading)
      const tm = h('table', { class: 'cr-table', 'data-cr-table': 'meters' }, [h('caption', { text: t('circuit.pal.res.meters') })]);
      for (const m of res.meters) tm.append(h('tr', { 'data-cr-meter': m.tag }, [h('td', { text: m.tag }), h('td', { class: 'n', text: eng(m.v, 'V') })]));
      box.append(tm, h('p', { class: 'cr-note', text: t('circuit.pal.res.metersnote') }));
    }
    onReadings(new Map(res.meters.map((m) => [m.sym, eng(m.v, 'V')])));
  } else if (res.kind === 'tran') {
    if (!res.traces.length) box.append(h('p', { class: 'cr-warn', text: t('run.noscope') }));
    else {
      box.append(lineChart(doc, { x: res.t, series: res.traces.map((s) => ({ name: s.tag + ' (' + (s.node === '0' ? t('res.ground') : s.node) + ')', y: s.y })), xlabel: t('res.time'), ylabel: t('res.volts'), label: t('res.scope') }));
      onReadings(new Map(res.traces.map((s) => [s.sym, eng(s.y[s.y.length - 1], 'V')])));
    }
  } else if (res.kind === 'ac') {
    if (!res.plots.length) box.append(h('p', { class: 'cr-warn', text: t('run.noplot') }));
    else {
      box.append(lineChart(doc, { x: res.f, xlog: true, series: res.plots.map((p) => ({ name: p.tag, y: p.db })), xlabel: t('res.freq'), ylabel: t('res.db'), label: t('res.plotter') }));
      box.append(lineChart(doc, { x: res.f, xlog: true, series: res.plots.map((p) => ({ name: p.tag, y: p.phase })), xlabel: t('res.freq'), ylabel: t('res.deg'), label: t('res.phase'), height: 170 }));
    }
  }
}
