/* SPDX-License-Identifier: Apache-2.0 */
/**
 * runpal.js: the Run palette (FX.760): Check, Run and Stop with progress and the time it took; the unit choice (SI or US); the medium and its properties;
 * end time, largest step and accuracy; the valve command table of every valve and throttle (time, position) and the load of every actuator (mass and force over
 * time). Everything typed here is written to the drawing's own attributes in one undo step (core/edits.js), so the drawing stays the only record.
 */
import { h, icon, tip } from './dom.js';
import { unitOf, toDisplay, toSI, fmt, parseNumber } from '../core/units.js';
import { setAttrs, setRunSettings, readSettings } from '../core/edits.js';
import { SCHED, LOAD_MASS, LOAD_FORCE, LOAD_INERTIA, LOAD_TORQUE, siText } from '../core/blocks.js';
import { tableText } from '../core/fromdrawing.js';

const ACCURACY = [['fine', 1e-6], ['standard', 1e-5], ['quick', 1e-4]];

/** a small table editor: rows of numbers; cols = [{ label, k }] (display = SI / k); onChange(points in SI) */
function tableEditor(t, { points, cols, onChange, key }) {
  const wrap = h('div', { class: 'fp-tblwrap', 'data-fp-table': key });
  const body = h('tbody');
  const read = () => [...body.querySelectorAll('tr')].map((tr) => [...tr.querySelectorAll('input')].map((inp, i) => { const v = parseNumber(inp.value); return v === null ? NaN : v * cols[i].k; }));
  const commit = () => { const pts = read().filter((p) => p.every(Number.isFinite)); onChange(pts, read().some((p) => !p.every(Number.isFinite))); };
  const row = (p) => {
    const tr = h('tr', {}, [...cols.map((c, i) => { const inp = h('input', { class: 'fp-input is-num field-cc', value: Number.isFinite(p[i]) ? fmt(p[i] / c.k) : '', 'aria-label': c.label, 'data-fp-cell': String(i), inputmode: 'decimal', autocomplete: 'off' }); inp.addEventListener('change', commit); return h('td', {}, [inp]); }),
      h('td', {}, [(() => { const x = h('button', { type: 'button', class: 'fp-x btn-icon-cc', 'aria-label': t('fluidpower.run.row.remove'), 'data-fp-rowx': '1' }, [icon('x-lg')]); tip(x, t('fluidpower.run.row.remove')); x.addEventListener('click', () => { tr.remove(); commit(); }); return x; })()])]);
    return tr;
  };
  for (const p of points) body.append(row(p));
  const add = h('button', { type: 'button', class: 'fp-btn btn-line btn-xs-cc', 'data-fp-rowadd': '1', text: t('fluidpower.run.row.add') });
  add.addEventListener('click', () => { const rows = read(); const lastp = rows[rows.length - 1] || [0, 0]; body.append(row([Number.isFinite(lastp[0]) ? lastp[0] + (rows.length ? 1 : 0) : 0, Number.isFinite(lastp[1]) ? lastp[1] : 0])); commit(); });
  const tbl = h('table', { class: 'fp-tbl' }, [h('thead', {}, [h('tr', {}, [...cols.map((c) => h('th', { text: c.label })), h('th')])]), body]);
  wrap.append(tbl, add);
  return wrap;
}

export function mountRunPalette(ctx) {
  const { t, PARTS, api } = ctx;
  const sys = () => ctx.system();
  const root = h('div', { class: 'fp-pal', 'data-fp-pal': 'run' });
  const folds = {};
  const fold = (key, label, kids, open = false) => {
    const d = h('details', { class: 'fp-fold', 'data-fp-fold': key }, [h('summary', {}, [h('span', { text: label }), icon('chevron-right')]), h('div', { class: 'fp-foldbody' }, kids)]);
    d.open = open; if (ctx.storage) { try { const s = ctx.storage.get('fold.' + key); if (s !== null && s !== undefined) d.open = !!s; } catch { /* none */ } d.addEventListener('toggle', () => { try { ctx.storage.set('fold.' + key, d.open); } catch { /* none */ } }); }
    folds[key] = d;
    return d;
  };
  // ---- the buttons
  const bCheck = h('button', { type: 'button', class: 'fp-btn btn-line btn-xs-cc', 'data-fp-act': 'check' }, [icon('check2-square'), h('span', { text: ' ' + t('fluidpower.run.check') })]);
  const bRun = h('button', { type: 'button', class: 'fp-btn is-primary btn-plot btn-xs-cc', 'data-fp-act': 'run' }, [icon('play-fill'), h('span', { text: ' ' + t('fluidpower.run.run') })]);
  const bStop = h('button', { type: 'button', class: 'fp-btn btn-line btn-danger btn-xs-cc', 'data-fp-act': 'stop', disabled: true }, [icon('stop-fill'), h('span', { text: ' ' + t('fluidpower.run.stop') })]);
  tip(bCheck, t('fluidpower.run.check.tip')); tip(bRun, t('fluidpower.run.run.tip')); tip(bStop, t('fluidpower.run.stop.tip'));
  bCheck.addEventListener('click', () => ctx.actions.check());
  bRun.addEventListener('click', () => ctx.actions.run());
  bStop.addEventListener('click', () => ctx.actions.stop());
  const bar = h('div', { class: 'fp-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'data-fp-progress': '1' }, [h('i')]);
  const status = h('p', { class: 'fp-status', role: 'status', 'data-fp-status': 'run' });
  const probs = h('ul', { class: 'fp-list', 'data-fp-problems': '1' });
  const readlog = h('ul', { class: 'fp-note', 'data-fp-readlog': '1', style: 'margin:0;padding-left:1.1em' });
  const aid = h('p', { class: 'fp-note', text: t('fluidpower.aid') });
  const top = h('div', { class: 'fp-pal' }, [h('div', { class: 'fp-row' }, [bCheck, bRun, bStop]), h('div', { class: 'fp-row' }, [bar]), status, probs, readlog, aid]);

  // ---- settings
  const setSet = (patch) => { ctx.edit(() => setRunSettings(api.doc, { ...patch, at: ctx.settingsAt() })); };
  const settingsBody = h('div', { class: 'fp-pal' });
  const buildSettings = () => {
    settingsBody.textContent = '';
    const cur = readSettings(api.doc), read = ctx.read();
    const kind = read.circuit.medium.kind;
    const grid = h('div', { class: 'fp-grid' });
    const row = (label, ctrl, tipText) => { const l = h('label', { text: label }); if (tipText) tip(l, tipText); grid.append(l, ctrl); };
    const unitSel = h('select', { class: 'fp-select field-cc', 'data-fp-set': 'system' }, [h('option', { value: 'si', text: t('fluidpower.run.units.si') }), h('option', { value: 'us', text: t('fluidpower.run.units.us') })]);
    unitSel.value = sys(); unitSel.addEventListener('change', () => ctx.setSystem(unitSel.value));
    row(t('fluidpower.run.units'), unitSel, t('fluidpower.run.units.tip'));
    const medSel = h('select', { class: 'fp-select field-cc', 'data-fp-set': 'medium' }, [h('option', { value: 'oil', text: t('fluidpower.medium.oil') }), h('option', { value: 'air', text: t('fluidpower.medium.air') })]);
    medSel.value = kind; medSel.addEventListener('change', () => setSet({ medium: medSel.value }));
    row(t('fluidpower.run.medium'), medSel, t('fluidpower.run.medium.tip'));
    const num = (key, label, value, dflt, k, unit, tipText, onSet, attr) => {
      const inp = h('input', { class: 'fp-input is-num field-cc', 'data-fp-set': attr || key, value: value === undefined ? '' : fmt(value / k), placeholder: fmt(dflt / k), inputmode: 'decimal', autocomplete: 'off' });
      inp.addEventListener('change', () => { const v = inp.value.trim() === '' ? undefined : parseNumber(inp.value); if (inp.value.trim() !== '' && v === null) { inp.value = value === undefined ? '' : fmt(value / k); return; } onSet(v === undefined ? undefined : v * k); });
      row(label + (unit ? ' (' + unit + ')' : ''), inp, tipText);
    };
    const E = ctx.engine;
    const opt = cur.mediumOpt, mset = (key) => (v) => setSet({ mediumOpt: { [key]: v === undefined ? null : v } });
    if (kind === 'oil') {
      const D = E.OIL_DEFAULTS, pu = unitOf({ name: 'p', unit: 'Pa' }, sys());
      num('density', t('fluidpower.run.density'), opt.density, D.density, 1, 'kg/m3', t('fluidpower.run.density.tip'), mset('density'));
      num('visc', t('fluidpower.run.visc'), opt.kinematicViscosity, D.kinematicViscosity, 1e-6, 'mm2/s', t('fluidpower.run.visc.tip'), mset('kinematicViscosity'));
      num('bulk', t('fluidpower.run.bulk'), opt.bulkModulus, D.bulkModulus, pu.k, pu.label, t('fluidpower.run.bulk.tip'), mset('bulkModulus'));
      num('airfrac', t('fluidpower.run.airfrac'), opt.airFraction, D.airFraction, 0.01, '%', t('fluidpower.run.airfrac.tip'), mset('airFraction'));
    } else {
      const D = E.AIR_DEFAULTS;
      const tc = h('input', { class: 'fp-input is-num field-cc', 'data-fp-set': 'temperature', value: opt.temperature === undefined ? '' : fmt(opt.temperature - 273.15), placeholder: fmt(D.temperature - 273.15), inputmode: 'decimal', autocomplete: 'off' });
      tc.addEventListener('change', () => { const v = tc.value.trim() === '' ? undefined : parseNumber(tc.value); if (tc.value.trim() !== '' && v === null) return; mset('temperature')(v === undefined ? undefined : v + 273.15); });
      row(t('fluidpower.run.temperature') + ' (C)', tc, t('fluidpower.run.temperature.tip'));
      const th = h('select', { class: 'fp-select field-cc', 'data-fp-set': 'thermal' }, [h('option', { value: 'isothermal', text: t('fluidpower.run.thermal.isothermal') }), h('option', { value: 'polytropic', text: t('fluidpower.run.thermal.polytropic') })]);
      th.value = opt.thermal || D.thermal; th.addEventListener('change', () => setSet({ mediumOpt: { thermal: th.value } }));
      row(t('fluidpower.run.thermal'), th, t('fluidpower.run.thermal.tip'));
      num('index', t('fluidpower.run.index'), opt.index, D.index, 1, '', t('fluidpower.run.index.tip'), mset('index'));
    }
    num('tend', t('fluidpower.run.tend'), cur.tEnd, read.circuit.run.tEnd, 1, 's', t('fluidpower.run.tend.tip'), (v) => setSet({ tEnd: v }), 'tEnd');
    num('maxstep', t('fluidpower.run.maxstep'), cur.maxStep, read.circuit.run.maxStep, 1e-3, 'ms', t('fluidpower.run.maxstep.tip'), (v) => setSet({ maxStep: v }), 'maxStep');
    const acc = h('select', { class: 'fp-select field-cc', 'data-fp-set': 'accuracy' }, ACCURACY.map(([k]) => h('option', { value: k, text: t('fluidpower.run.accuracy.' + k) })));
    acc.value = (ACCURACY.find(([, v]) => v === cur.rtol) || ACCURACY[0])[0];
    acc.addEventListener('change', () => setSet({ rtol: ACCURACY.find(([k]) => k === acc.value)[1] }));
    row(t('fluidpower.run.accuracy'), acc, t('fluidpower.run.accuracy.tip'));
    const st = h('input', { type: 'checkbox', 'data-fp-set': 'init' }); st.checked = cur.init === 'steady';
    st.addEventListener('change', () => setSet({ init: st.checked ? 'steady' : '' }));
    row(t('fluidpower.run.init'), st, t('fluidpower.run.init.tip'));
    settingsBody.append(grid);
  };

  // ---- valve command tables and loads
  const cmdBody = h('div', { class: 'fp-pal', 'data-fp-cmds': '1' });
  const loadBody = h('div', { class: 'fp-pal', 'data-fp-loads': '1' });
  const buildTables = () => {
    cmdBody.textContent = ''; loadBody.textContent = '';
    const read = ctx.read(), c = read.circuit;
    const sigParts = c.parts.filter((p) => PARTS[p.type].signals.some((s) => s.unit === '1'));
    if (!sigParts.length) cmdBody.append(h('p', { class: 'fp-note', text: t('fluidpower.run.cmds.none') }));
    for (const p of sigParts) {
      const ent = read.info.entityOfPart.get(p.id), sig = PARTS[p.type].signals.find((s) => s.unit === '1');
      const pts = (c.inputs.find((i) => i.part === p.id) || { points: [] }).points;
      const ed = tableEditor(t, { key: p.id + '.' + sig.name, points: pts, cols: [{ label: t('fluidpower.run.col.time') + ' (s)', k: 1 }, { label: t('fluidpower.signal.' + sig.name), k: 1 }],
        onChange: (points, bad) => { if (bad) return; setAttrs(api.doc, ent, { [SCHED]: tableText(points) }, 'FPSCHEDULE'); } });
      cmdBody.append(h('div', { 'data-fp-cmd': p.id }, [h('strong', { text: p.id + ' ' + t('fluidpower.part.' + p.type) }), ed]));
    }
    const acts = c.parts.filter((p) => p.type.startsWith('cylinder') || p.type === 'motor');
    if (!acts.length) loadBody.append(h('p', { class: 'fp-note', text: t('fluidpower.run.loads.none') }));
    for (const p of acts) {
      const ent = read.info.entityOfPart.get(p.id), cyl = p.type.startsWith('cylinder');
      const load = c.loads.find((l) => l.part === p.id) || {};
      const mSpec = cyl ? { name: 'lm', unit: 'kg' } : { name: 'li', unit: 'kg m2' }, fSpec = cyl ? { name: 'f', unit: 'N' } : { name: 'T', unit: 'N m' };
      const mu = unitOf(mSpec, sys()), fu = unitOf(fSpec, sys());
      const mval = cyl ? load.mass : load.inertia, tab = cyl ? load.force : load.torque;
      const minp = h('input', { class: 'fp-input is-num field-cc', 'data-fp-load': p.id + '.mass', value: mval === undefined ? '' : fmt(mval / mu.k), inputmode: 'decimal', autocomplete: 'off' });
      minp.addEventListener('change', () => { if (minp.value.trim() === '') { setAttrs(api.doc, ent, { [cyl ? LOAD_MASS : LOAD_INERTIA]: '' }, 'FPLOAD'); return; } const v = parseNumber(minp.value); if (v === null) return; setAttrs(api.doc, ent, { [cyl ? LOAD_MASS : LOAD_INERTIA]: siText(v * mu.k) }, 'FPLOAD'); });
      const lab = h('label', { text: t(cyl ? 'fluidpower.run.load.mass' : 'fluidpower.run.load.inertia') + ' (' + mu.label + ')' });
      tip(lab, t(cyl ? 'fluidpower.props.lmass.tip' : 'fluidpower.props.linertia.tip'));
      const ed = tableEditor(t, { key: p.id + '.load', points: tab || [], cols: [{ label: t('fluidpower.run.col.time') + ' (s)', k: 1 }, { label: t(cyl ? 'fluidpower.run.col.force' : 'fluidpower.run.col.torque') + ' (' + fu.label + ')', k: fu.k }],
        onChange: (points, bad) => { if (bad) return; setAttrs(api.doc, ent, { [cyl ? LOAD_FORCE : LOAD_TORQUE]: tableText(points) }, 'FPLOAD'); } });
      loadBody.append(h('div', { 'data-fp-loadof': p.id }, [h('strong', { text: p.id + ' ' + t('fluidpower.part.' + p.type) }), h('div', { class: 'fp-row' }, [lab, minp]), ed]));
    }
  };
  root.append(top,
    fold('settings', t('fluidpower.run.settings'), [settingsBody], true),
    fold('commands', t('fluidpower.run.cmds'), [h('p', { class: 'fp-note', text: t('fluidpower.run.cmds.note') }), cmdBody]),
    fold('loads', t('fluidpower.run.loads'), [h('p', { class: 'fp-note', text: t('fluidpower.run.loads.note') }), loadBody]));
  const rebuild = () => { try { buildSettings(); buildTables(); } catch (e) { api.log('run palette', e); } };   // i18n-ignore: developer log
  const focused = () => root.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName);
  rebuild();

  // ---- the problems list and the running state
  const paintRows = (rows) => {
    probs.textContent = '';
    for (const r of rows) {
      const b = h('button', { type: 'button', 'data-fp-problem': r.code, 'data-fp-sev': r.severity, disabled: !r.about.length }, [icon(r.severity === 'error' ? 'x-octagon-fill' : 'exclamation-triangle-fill'), h('span', { text: r.text })]);
      b.addEventListener('click', () => ctx.actions.goto(r));
      probs.append(h('li', { class: 'is-' + r.severity }, [b]));
    }
  };
  const paintNotes = (lines) => { readlog.textContent = ''; for (const l of lines) readlog.append(h('li', { text: l })); };
  const progress = (frac) => { bar.firstChild.style.width = Math.round(100 * Math.max(0, Math.min(1, frac))) + '%'; bar.setAttribute('aria-valuenow', String(Math.round(100 * frac))); };
  const running = (on) => { bRun.disabled = on; bCheck.disabled = on; bStop.disabled = !on; };
  return { el: root, rebuild, focused, paintRows, paintNotes, progress, running, status: (s, cls = '') => { status.textContent = s; status.className = 'fp-status ' + cls; }, folds };
}
