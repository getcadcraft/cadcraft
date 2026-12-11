/* SPDX-License-Identifier: Apache-2.0 */
/**
 * respal.js: the Results palette (FX.760): the results held (ours, and any another add-on put there, each labelled with its source and drawn dashed over ours),
 * the series to plot by quantity, time plots with one cursor, the event list (a click puts the cursor at that time), the values at the cursor, a play control for the
 * movement on the drawing, and CSV export. Everything it draws comes from core/results.js and the store (core/store.js).
 */
import { h, icon, tip } from './dom.js';
import { plot, COLORS, DASHES, short } from './plot.js';
import { describeSeries, GROUPS, defaultSeries, valueAt, toCsv, eventsCsv, groupOf } from '../core/results.js';
import { seriesUnit, fmt } from '../core/units.js';

export function mountResultsPalette(ctx) {
  const { t, store } = ctx;
  const root = h('div', { class: 'fp-pal', 'data-fp-pal': 'results' });
  const note = h('p', { class: 'fp-note', role: 'status', 'data-fp-resnote': '1' });
  // SG-2463: the shell's out-of-date notice (window.ccStale) with a button that runs the circuit again; without it the plain note below says the same
  const staleBox = typeof window !== 'undefined' && window.ccStale ? window.ccStale.banner('fluidpower:result', { inputs: () => ctx.read().circuit, text: t('fluidpower.res.stale'), button: t('fluidpower.res.stale.run'), regenerate: () => ctx.actions.run() }) : null;
  const sources = h('ul', { class: 'fp-legend', 'data-fp-sources': '1' });
  const picker = h('div', { class: 'fp-pal', 'data-fp-picker': '1' });
  const charts = h('div', { class: 'fp-pal', 'data-fp-charts': '1' });
  const cursorRow = h('div', { class: 'fp-row' });
  const slider = h('input', { type: 'range', min: '0', max: '1000', value: '0', class: 'fp-slider', 'data-fp-cursor': 'slider', 'aria-label': t('fluidpower.res.cursor') });
  const clock = h('span', { class: 'fp-clock', 'data-fp-clock': '1', role: 'timer' });
  const bLive = h('button', { type: 'button', class: 'fp-btn btn-line btn-xs-cc', 'data-fp-act': 'live', 'aria-pressed': 'false' }, [icon('film'), h('span', { text: ' ' + t('fluidpower.res.live') })]);
  tip(bLive, t('fluidpower.res.live.tip'));
  bLive.addEventListener('click', () => ctx.cmd('FPLIVE'));
  cursorRow.append(slider, clock, bLive);
  const values = h('table', { class: 'fp-tbl', 'data-fp-values': '1' });
  const eventsBox = h('ul', { class: 'fp-list', 'data-fp-events': '1' });
  const exp = h('div', { class: 'fp-row' });
  const csvBtn = (key, tipKey, fn, id) => { const b = h('button', { type: 'button', class: 'fp-btn btn-line btn-xs-cc', 'data-fp-export': id, text: t(key) }); tip(b, t(tipKey)); b.addEventListener('click', fn); return b; };
  exp.append(csvBtn('fluidpower.res.csv', 'fluidpower.res.csv.tip', () => ctx.actions.exportCsv(), 'csv'), csvBtn('fluidpower.res.csv.shown', 'fluidpower.res.csv.shown.tip', () => ctx.actions.exportCsv(true), 'csv-shown'), csvBtn('fluidpower.res.events.csv', 'fluidpower.res.events.csv.tip', () => ctx.actions.exportEvents(), 'events'));
  const mkfold = (key, label, kids, open) => { const d = h('details', { class: 'fp-fold', 'data-fp-fold': key }, [h('summary', {}, [h('span', { text: label }), icon('chevron-right')]), h('div', { class: 'fp-foldbody' }, kids)]); d.open = !!open; return d; };
  const fPick = mkfold('series', t('fluidpower.res.series'), [picker], false);
  const fEvents = mkfold('events', t('fluidpower.res.events'), [eventsBox], false);
  const fValues = mkfold('values', t('fluidpower.res.values'), [values], true);
  root.append(...(staleBox ? [staleBox] : []), note, sources, cursorRow, charts, fValues, fPick, fEvents, exp, h('p', { class: 'fp-note', text: t('fluidpower.aid') }));

  const sys = () => ctx.system();
  const colorOf = new Map();
  const colorFor = (key) => { if (!colorOf.has(key)) colorOf.set(key, COLORS[colorOf.size % COLORS.length]); return colorOf.get(key); };
  let svgs = [];

  /** every series key of every result, with its unit and what it is */
  const allSeries = () => {
    const m = new Map(), circ = store.circuit();
    for (const res of store.list()) for (const k of Object.keys(res.series)) if (!m.has(k)) m.set(k, describeSeries(k, res.units[k] || '', circ, t));
    return m;
  };
  const buildPicker = () => {
    picker.textContent = '';
    const all = allSeries(), sel = new Set(store.selected());
    for (const g of GROUPS) {
      const ks = [...all.values()].filter((s) => s.group === g);
      if (!ks.length) continue;
      const items = ks.map((s) => {
        const cb = h('input', { type: 'checkbox', 'data-fp-series': s.key }); cb.checked = sel.has(s.key);
        cb.addEventListener('change', () => store.toggle(s.key, cb.checked));
        return h('label', { class: 'fp-row' }, [cb, h('span', { text: s.label })]);
      });
      picker.append(h('details', { class: 'fp-fold', 'data-fp-sgroup': g }, [h('summary', {}, [h('span', { text: t('fluidpower.group.q.' + g) + ' (' + ks.length + ')' }), icon('chevron-right')]), h('div', { class: 'fp-foldbody' }, items)]));
    }
    if (!all.size) picker.append(h('p', { class: 'fp-note', text: t('fluidpower.res.none') }));
  };
  const dashOf = (ri) => DASHES[Math.min(ri, DASHES.length - 1)];
  const buildCharts = () => {
    charts.textContent = ''; svgs = [];
    const results = store.list(), all = allSeries(), sel = store.selected().filter((k) => all.has(k));
    const tEnd = store.tEnd();
    for (const g of GROUPS) {
      const keys = sel.filter((k) => all.get(k).group === g);
      if (!keys.length) continue;
      const series = [], legend = [];
      const unit = seriesUnit(all.get(keys[0]).unit, sys());
      for (const k of keys) results.forEach((res, ri) => {
        if (!res.series[k]) return;
        const info = all.get(k), color = colorFor(k), dash = dashOf(ri);
        series.push({ x: res.t, y: res.series[k], color, dash });
        legend.push(h('li', { 'data-fp-leg': k + '@' + res.id }, [h('i', { style: 'border-top-color:' + color + (dash ? ';border-top-style:dashed' : '') }), h('span', { text: info.label + (results.length > 1 ? ' [' + (res.label || res.source) + ']' : '') })]));
      });
      const svg = plot({ series, tEnd, unit, width: Math.round(root.clientWidth || charts.clientWidth || 300), yLabel: t('fluidpower.group.q.' + g) + (unit.label ? ' (' + unit.label + ')' : ''), cursor: store.cursor(), onCursor: (tt) => store.setCursor(tt), events: store.ours() ? store.ours().events.map((e) => e.t) : [] });
      svg.setAttribute('data-fp-chart', g);
      svgs.push(svg);
      charts.append(svg, h('ul', { class: 'fp-legend' }, legend));
    }
    if (!svgs.length && results.length) charts.append(h('p', { class: 'fp-note', text: t('fluidpower.res.pick') }));
  };
  const buildSources = () => {
    sources.textContent = '';
    for (const res of store.list()) {
      const li = h('li', { 'data-fp-source': res.id }, [h('span', { text: (res.label || res.id) + (res.source && res.source !== res.label ? ' (' + res.source + ')' : '') + ' ' })]);
      if (res.id !== 'ours') { const x = h('button', { type: 'button', class: 'fp-x btn-icon-cc', 'aria-label': t('fluidpower.res.remove'), 'data-fp-removeres': res.id }, [icon('x-lg')]); tip(x, t('fluidpower.res.remove')); x.addEventListener('click', () => store.remove(res.id)); li.append(x); }
      sources.append(li);
    }
  };
  const buildEvents = () => {
    eventsBox.textContent = '';
    for (const res of store.list()) {
      for (const e of res.events.slice(0, 400)) {
        const b = h('button', { type: 'button', 'data-fp-event': String(e.t) }, [h('span', { text: fmt(e.t) + ' s' }), h('span', { text: e.part + ' ' + e.what })]);
        b.addEventListener('click', () => store.setCursor(e.t));
        eventsBox.append(h('li', {}, [b]));
      }
      if (res.events.length > 400) eventsBox.append(h('li', { class: 'fp-note', text: t('fluidpower.res.events.more', { n: res.events.length - 400 }) }));
    }
    if (!eventsBox.children.length) eventsBox.append(h('li', { class: 'fp-note', text: t('fluidpower.res.events.none') }));
  };
  const buildValues = () => {
    values.textContent = '';
    const results = store.list(), all = allSeries(), sel = store.selected().filter((k) => all.has(k)), tt = store.cursor();
    values.append(h('thead', {}, [h('tr', {}, [h('th', { text: t('fluidpower.res.col.series') }), ...results.map((r) => h('th', { text: r.label || r.id }))])]));
    const body = h('tbody');
    for (const k of sel) {
      const info = all.get(k), u = seriesUnit(info.unit, sys());
      body.append(h('tr', { 'data-fp-valrow': k }, [h('td', { text: info.label + (u.label ? ' (' + u.label + ')' : '') }), ...results.map((r) => { const v = valueAt(r, k, tt); return h('td', { 'data-fp-val': k + '@' + r.id, text: Number.isFinite(v) ? short(v / u.k) : '' }); })]));
    }
    values.append(body);
  };
  const paintCursor = () => {
    const tEnd = store.tEnd(), tt = store.cursor();
    slider.value = String(tEnd > 0 ? Math.round(1000 * tt / tEnd) : 0);
    clock.textContent = 't = ' + fmt(tt) + ' s';
    for (const s of svgs) s.setCursor(tt);
    buildValues();
  };
  slider.addEventListener('input', () => store.setCursor(Number(slider.value) / 1000 * store.tEnd()));
  const paintLive = () => { bLive.setAttribute('aria-pressed', String(store.live())); };
  const noteLine = () => {
    const ours = store.ours();
    if (staleBox) { staleBox.refresh(); if (!ours || !ours.stale) staleBox.hidden = true; else staleBox.hidden = false; }
    note.textContent = !store.list().length ? t('fluidpower.res.none') : ours && ours.stale && !staleBox ? t('fluidpower.res.stale') : '';
  };
  const all = () => { noteLine(); buildSources(); buildPicker(); buildCharts(); buildEvents(); paintCursor(); paintLive(); };
  const off = store.onChange((e) => {
    if (e.what === 'cursor') paintCursor();
    else if (e.what === 'live') paintLive();
    else if (e.what === 'selection') { buildPicker(); buildCharts(); buildValues(); }
    else all();
  });
  all();
  return { el: root, refresh: all, dispose: off, svgs: () => svgs };
}
