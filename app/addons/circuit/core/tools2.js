/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tools2.js — the tools added to the Circuit simulation add-on in round 2 of 0.12 EC.7.2, six more folding sections under the schematic:
 *   Parts library      the person's own SPICE library files (.lib .mod .sub .cir) read; the parts a netlist uses are added to it (lib/em models.js)
 *   Loss map           a half-bridge inverter's losses and junction temperature over current and switching frequency from the person's tables (wbg.js)
 *   Traction inverter  a permanent-magnet machine at a torque and speed, inverter losses, DC link, an efficiency map (drive.js)
 *   Charger            an on-board charger: power-factor stage and dual-active-bridge stage (drive.js)
 *   Loop gain          averaged models of buck / boost / buck-boost, Gvd, compensator, crossover and margins (average.js)
 *   Spread             Monte Carlo and worst case over the netlist's part tolerances (spread.js)
 * The engines are DOM-free; this file is only the page. Text is always set as text. Every string is a key of lang/en.json (circuit.*).
 */
import { readSpice, runDeck, mag, parseValue, power as P, models as MD, wbg as W, drive as DR, average as AV, spread as SP } from '../lib/em/index.js';
import { lineChart, eng } from './charts.js';

export const LIMITS2 = { libBytes: 8e6, mapPoints: 400, mcMax: 20000, mcBudgetMs: 20000 };
const NS = 'http://www.w3.org/2000/svg';
const fx = (v, d = 4) => (Number.isFinite(v) ? Number(v.toPrecision(d)).toString() : '–');
const num = (s) => parseValue(String(s).trim());
const list = (s) => String(s).split(/[\s,;]+/).filter(Boolean).map(parseValue);

export function mountTools2(doc, { t, spice, download, storage }) {
  const h = (tag, attrs = {}, kids = []) => { const e = doc.createElement(tag); for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else if (attrs[k] !== false && attrs[k] !== undefined) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); } e.append(...[].concat(kids).filter(Boolean)); return e; };
  const btn = (key, run, attrs = {}) => { const b = h('button', { type: 'button', class: 'cr-btn btn-line btn-xs-cc', text: t(key), ...attrs }); b.addEventListener('click', run); return b; };
  const fold = (id, body) => h('details', { class: 'cr-fold', 'data-cr-tool': id }, [h('summary', {}, [h('span', { text: t('circuit.' + id + '.title') }), h('i', { class: 'bi bi-chevron-right', 'aria-hidden': 'true' })]), h('div', { class: 'cr-foldbody' }, body)]);
  const note = (key, vars, cls = 'cr-note') => h('p', { class: cls, text: t(key, vars || {}) });
  const table = (rows, attrs = {}) => { const tb = h('table', { class: 'cr-table', ...attrs }); for (const r of rows) tb.append(h('tr', r.attrs || {}, [h(r.head ? 'th' : 'td', { text: r.cells[0] }), ...r.cells.slice(1).map((c) => h(r.head ? 'th' : 'td', { class: r.head ? '' : 'n', text: c }))])); return tb; };
  const keep = (k, v) => { try { storage && storage.set(k, v); } catch { /* storage is a convenience */ } };
  const kept = (k, d) => { try { const v = storage && storage.get(k); return v === undefined || v === null ? d : v; } catch { return d; } };
  const field = (ns, key, def, { unit = '', wide = false, area = false, choices = null } = {}) => {
    const id = 'cr-' + ns + '-' + key, saved = kept(ns + '.' + key, def);
    const inp = choices ? h('select', { class: 'field-cc',  id, ['data-cr-' + ns]: key }, choices.map((c) => h('option', { value: c, text: t('circuit.' + ns + '.' + key + '.' + c) }))) : area ? h('textarea', { class: 'field-cc',  id, ['data-cr-' + ns]: key, rows: 2, spellcheck: 'false' }) : h('input', { class: 'field-cc',  id, ['data-cr-' + ns]: key, autocomplete: 'off', spellcheck: 'false', type: 'text' });
    inp.value = String(saved); if (choices && !choices.includes(inp.value)) inp.value = def;
    inp.addEventListener('change', () => keep(ns + '.' + key, inp.value));
    return { el: h('label', { class: 'cr-f' + (wide || area ? ' cr-wide' : ''), for: id }, [h('span', { text: t('circuit.' + ns + '.f.' + key) + (unit ? ' (' + unit + ')' : '') }), inp]), inp, num: () => num(inp.value), text: () => inp.value, set: (v) => { inp.value = String(v); keep(ns + '.' + key, inp.value); } };
  };
  const grid = (fs) => h('div', { class: 'cr-grid' }, fs.map((f) => f.el));
  const pickFiles = (accept, multiple, use) => { const input = Object.assign(doc.createElement('input'), { type: 'file', accept, multiple, hidden: true }); input.addEventListener('change', async () => { const fs = [...(input.files || [])]; input.remove(); if (!fs.length) return; const out = []; for (const f of fs) { if (f.size > LIMITS2.libBytes) { out.push({ name: f.name, text: null }); continue; } out.push({ name: f.name, text: await f.text() }); } use(out); }); doc.body.append(input); input.click(); };
  const bad = (out, key, vars) => { out.append(note(key, vars, 'cr-warn')); return null; };

  // ============================================================================================ 1 parts library
  const libs = []; // { name, text, lib }
  const libOut = h('div', { class: 'cr-results', 'data-cr-out': 'lib', 'aria-live': 'polite' }), libInfo = h('div', { class: 'cr-results', 'data-cr-lib-info': '1' });
  const lf = { section: field('lib', 'section', '', {}) };
  const showLib = () => {
    libInfo.textContent = '';
    if (!libs.length) { libInfo.append(note('circuit.lib.none')); return; }
    const rows = [{ head: true, cells: [t('circuit.lib.name'), t('circuit.lib.kind'), t('circuit.lib.used'), t('circuit.lib.ignored')] }]; let n = 0;
    for (const L of libs) {
      libInfo.append(note('circuit.lib.file', { name: L.name, models: Object.keys(L.lib.models).length, subckts: Object.keys(L.lib.subckts).length }));
      for (const m of Object.values(L.lib.models)) { if (n++ < 60) rows.push({ attrs: { 'data-cr-lib-model': m.name }, cells: [m.name, m.kind + (m.level > 1 ? ' L' + m.level : ''), m.used.join(' '), m.ignored.join(' ') || '–'] }); }
      for (const s of Object.values(L.lib.subckts)) { if (n++ < 60) rows.push({ attrs: { 'data-cr-lib-subckt': s.name }, cells: [s.name, t('circuit.lib.subckt'), s.ports.join(' '), '–'] }); }
      const sec = Object.keys(L.lib.sections); if (sec.length) libInfo.append(note('circuit.lib.sections', { list: sec.join(', ') }));
      if (L.lib.includes.length) libInfo.append(note('circuit.lib.includes', { list: L.lib.includes.slice(0, 6).join(', ') }, 'cr-warn'));
      for (const p of L.lib.problems.slice(0, 4)) libInfo.append(note('circuit.lib.problem', { text: p.message }, 'cr-warn'));
    }
    libInfo.append(table(rows, { 'data-cr-table': 'lib' }));
    if (n > 60) libInfo.append(note('circuit.more', { n: n - 60 }));
  };
  const addLibs = (files) => { for (const f of files) { if (f.text === null) { libOut.append(note('circuit.toobig', null, 'cr-warn')); continue; } libs.push({ name: f.name, text: f.text, lib: MD.readLibrary(f.text) }); } showLib(); };
  const applyLib = () => {
    libOut.textContent = '';
    if (!libs.length) return bad(libOut, 'circuit.lib.none');
    const text = spice.get();
    if (!text.trim()) return bad(libOut, 'circuit.spice.empty');
    const r = MD.resolveDeck(text, libs.map((l) => l.text), { section: lf.section.text().trim() || null });
    spice.set(r.text);
    libOut.append(note('circuit.lib.added', { models: r.added.models.join(', ') || '–', subckts: r.added.subckts.join(', ') || '–' }));
    if (r.missing.length) libOut.append(note('circuit.lib.missing', { list: r.missing.join(', ') }, 'cr-warn'));
    for (const i of r.ignored) libOut.append(note('circuit.lib.ignoredmodel', { model: i.model, list: i.params.join(', ') }, 'cr-warn'));
    for (const l of r.levels) libOut.append(note('circuit.lib.level', { model: l.model, level: l.level }, 'cr-warn'));
    for (const p of r.problems.slice(0, 5)) libOut.append(h('p', { class: 'cr-warn', text: p.message }));
    libOut.append(note('circuit.lib.next'));
    return r;
  };
  const libFold = fold('lib', [
    note('circuit.lib.intro'), note('circuit.lib.nomaker'),
    h('div', { class: 'cr-row' }, [
      btn('circuit.lib.open', () => pickFiles('.lib,.mod,.sub,.cir,.sp,.spice,.txt,.inc', true, addLibs), { 'data-cr-lib-act': 'open' }),
      btn('circuit.lib.example', () => addLibs([{ name: 'example.lib', text: MD.EXAMPLE_LIBRARY }]), { 'data-cr-lib-act': 'example' }),
      btn('circuit.lib.clear', () => { libs.length = 0; libOut.textContent = ''; showLib(); }, { 'data-cr-lib-act': 'clear', class: 'cr-btn btn-line btn-danger btn-xs-cc' }),
    ]),
    libInfo, grid([lf.section]),
    h('div', { class: 'cr-row' }, [btn('circuit.lib.apply', applyLib, { 'data-cr-lib-act': 'apply', class: 'cr-btn is-primary btn-plot btn-xs-cc' }), btn('circuit.lib.applyrun', () => { if (applyLib()) spice.run(); }, { 'data-cr-lib-act': 'applyrun' })]),
    libOut,
  ]);
  showLib();

  // ============================================================================================ 2 loss map
  const tabArea = (key, def) => field('wbg', key, def, { area: true });
  const wf = {
    vdc: field('wbg', 'vdc', '800', { unit: 'V' }), m: field('wbg', 'm', '0.9'), cosphi: field('wbg', 'cosphi', '0.95'), tamb: field('wbg', 'tamb', '60', { unit: '°C' }), tjmax: field('wbg', 'tjmax', '175', { unit: '°C' }),
    currents: field('wbg', 'currents', '50 100 150 200', { unit: 'A' }), freqs: field('wbg', 'freqs', '10k 20k 40k 80k', { unit: 'Hz' }),
    inject: field('wbg', 'inject', 'off', { choices: ['off', 'on'] }), sync: field('wbg', 'sync', 'on', { choices: ['on', 'off'] }),
    vref: field('wbg', 'vref', '800', { unit: 'V' }), kv: field('wbg', 'kv', '1'), qg: field('wbg', 'qg', '0.17u', { unit: 'C' }), vg: field('wbg', 'vg', '36', { unit: 'V' }),
    rthT: field('wbg', 'rthT', '0.2', { unit: 'K/W' }), rthD: field('wbg', 'rthD', '', { unit: 'K/W' }), tdead: field('wbg', 'tdead', '200n', { unit: 's' }),
    von: tabArea('von', W.EXAMPLE_SIC.von), eon: tabArea('eon', W.EXAMPLE_SIC.eon), eoff: tabArea('eoff', W.EXAMPLE_SIC.eoff), vsd: tabArea('vsd', W.EXAMPLE_SIC.vsd), err: tabArea('err', ''),
  };
  const wbgOut = h('div', { class: 'cr-results', 'data-cr-out': 'wbg', 'aria-live': 'polite' });
  const readDevice = (out) => {
    const dev = { vref: wf.vref.num(), kv: wf.kv.num(), qg: wf.qg.num() || 0, vg: wf.vg.num() || 0, rthT: wf.rthT.num() || 0, tdead: wf.tdead.num() || 0, sync: wf.sync.text() === 'on' }, probs = [];
    if (wf.rthD.text().trim() !== '') dev.rthD = wf.rthD.num();
    for (const key of ['von', 'eon', 'eoff', 'vsd', 'err']) { const s = wf[key].text().trim(); if (!s) { dev[key] = null; continue; } const p = P.parseTable(s); if (!p.table || p.problems.length) probs.push(t('circuit.wbg.f.' + key) + ': ' + (p.problems[0] || '')); dev[key] = p.table; }
    if (probs.length) { for (const m of probs) out.append(h('p', { class: 'cr-warn', text: m })); return null; }
    if (!dev.von) { out.append(note('circuit.wbg.needvon', null, 'cr-warn')); return null; }
    if (!(dev.vref > 0) || !(dev.kv > 0)) { out.append(note('circuit.wbg.bad', null, 'cr-warn')); return null; }
    return dev;
  };
  let wbgLast = null;
  const runWbg = () => {
    wbgOut.textContent = ''; wbgLast = null;
    const dev = readDevice(wbgOut); if (!dev) return null;
    const op = { vdc: wf.vdc.num(), m: wf.m.num(), cosphi: wf.cosphi.num(), tamb: wf.tamb.num(), inject: wf.inject.text() === 'on' }, cur = list(wf.currents.text()), frq = list(wf.freqs.text()), tjmax = wf.tjmax.num();
    if (![op.vdc, op.m, op.cosphi, op.tamb, tjmax].every(Number.isFinite) || !(op.vdc > 0) || !(op.m > 0) || cur.length * frq.length < 1 || cur.length * frq.length > LIMITS2.mapPoints || cur.some((x) => !(x > 0)) || frq.some((x) => !(x > 0)) || Math.abs(op.cosphi) > 1) return bad(wbgOut, 'circuit.wbg.bad');
    const map = W.lossMap(dev, op, { currents: cur, freqs: frq, tjmax });
    const head = [t('circuit.wbg.current'), ...frq.map((f) => eng(f, 'Hz'))];
    const mk = (title, key, fmt) => { wbgOut.append(h('h4', { class: 'cr-sub', text: title }), table([{ head: true, cells: head }, ...cur.map((c, i) => ({ attrs: { 'data-cr-wbg-row': key + ':' + c }, cells: [eng(c, 'A'), ...map[key][i].map((v, j) => fmt(v, map.over[i][j]))] }))], { 'data-cr-table': 'wbg-' + key })); };
    mk(t('circuit.wbg.loss'), 'loss', (v) => eng(v, 'W')); mk(t('circuit.wbg.eff'), 'eff', (v) => fx(100 * v, 4) + ' %'); mk(t('circuit.wbg.tj'), 'tj', (v, o) => fx(v, 4) + ' °C' + (o ? ' !' : ''));
    if (map.over.flat().some(Boolean)) wbgOut.append(note('circuit.wbg.over', { tj: tjmax }, 'cr-warn'));
    wbgOut.append(lineChart(doc, { x: frq, xlog: frq.length > 1 && frq[frq.length - 1] / frq[0] > 8, series: cur.map((c, i) => ({ name: eng(c, 'A'), y: map.loss[i] })), xlabel: t('res.freq'), ylabel: t('circuit.wbg.lossaxis'), label: t('circuit.wbg.chart'), height: 200 }));
    const one = W.leg(dev, { ...op, ipk: cur[cur.length - 1], fsw: frq[0] });
    wbgOut.append(note('circuit.wbg.split', { i: eng(cur[cur.length - 1], 'A'), f: eng(frq[0], 'Hz'), cT: eng(one.cond.T, 'W'), cD: eng(one.cond.D, 'W'), sT: eng(one.sw.T, 'W'), sD: eng(one.sw.D, 'W'), drv: eng(one.drive, 'W') }), note('circuit.wbg.model'), note('circuit.aid'));
    wbgLast = { map, dev, op }; return wbgLast;
  };
  const csvOf = () => { if (!wbgLast) runWbg(); if (!wbgLast) return; const m = wbgLast.map, rows = [['current_A', 'fsw_Hz', 'loss_W', 'efficiency', 'tj_C', 'pout_W']]; m.currents.forEach((c, i) => m.freqs.forEach((f, j) => rows.push([c, f, m.loss[i][j], m.eff[i][j], m.tj[i][j], m.pout[i][j]]))); download('loss-map.csv', rows.map((r) => r.join(',')).join('\n') + '\n', 'text/csv'); };
  const setTables = (ex) => { for (const k of ['von', 'eon', 'eoff', 'vsd', 'err']) wf[k].set(ex[k] || ''); wf.vref.set(ex.vref); wf.qg.set(ex.qg); wf.vg.set(ex.vg); wf.rthT.set(ex.rthT); wf.rthD.set(ex.rthD ?? ''); wf.tdead.set(ex.tdead); };
  const wbgFold = fold('wbg', [
    note('circuit.wbg.intro'), note('circuit.wbg.tablewarn', null, 'cr-warn'),
    h('div', { class: 'cr-row' }, [btn('circuit.wbg.exsic', () => { setTables(W.EXAMPLE_SIC); wf.sync.set('on'); wf.vdc.set('800'); }, { 'data-cr-wbg-act': 'sic' }), btn('circuit.wbg.exigbt', () => { setTables(W.EXAMPLE_IGBT); wf.sync.set('off'); wf.vdc.set('600'); wf.currents.set('50 100 150 200'); wf.freqs.set('4k 8k 16k 32k'); }, { 'data-cr-wbg-act': 'igbt' })]),
    grid([wf.vdc, wf.m, wf.cosphi, wf.tamb, wf.tjmax, wf.inject, wf.currents, wf.freqs]),
    h('h4', { class: 'cr-sub', text: t('circuit.wbg.device') }),
    grid([wf.sync, wf.vref, wf.kv, wf.qg, wf.vg, wf.rthT, wf.rthD, wf.tdead, wf.von, wf.eon, wf.eoff, wf.vsd, wf.err]),
    h('div', { class: 'cr-row' }, [btn('circuit.wbg.run', runWbg, { 'data-cr-wbg-act': 'run', class: 'cr-btn is-primary btn-plot btn-xs-cc' }), btn('circuit.wbg.csv', csvOf, { 'data-cr-wbg-act': 'csv' })]),
    wbgOut,
  ]);

  // ============================================================================================ 3 traction inverter
  const tf = { poles: field('drive', 'poles', '4'), rs: field('drive', 'rs', '4m', { unit: 'Ω' }), ld: field('drive', 'ld', '0.2m', { unit: 'H' }), lq: field('drive', 'lq', '0.6m', { unit: 'H' }), psi: field('drive', 'psi', '0.07', { unit: 'Wb' }),
    vdc: field('drive', 'vdc', '400', { unit: 'V' }), fsw: field('drive', 'fsw', '10k', { unit: 'Hz' }), vmax: field('drive', 'vmax', '0.95'), torque: field('drive', 'torque', '120', { unit: 'N·m' }), rpm: field('drive', 'rpm', '3000', { unit: 'rpm' }), imax: field('drive', 'imax', '', { unit: 'A' }),
    torques: field('drive', 'torques', '40 80 120 160', { unit: 'N·m' }), rpms: field('drive', 'rpms', '1000 3000 6000 9000 12000', { unit: 'rpm' }) };
  const driveOut = h('div', { class: 'cr-results', 'data-cr-out': 'drive', 'aria-live': 'polite' });
  let driveLast = null;
  const machine = () => ({ poles: tf.poles.num(), rs: tf.rs.num(), ld: tf.ld.num(), lq: tf.lq.num(), psi: tf.psi.num() });
  const runDrive = () => {
    driveOut.textContent = ''; driveLast = null;
    const Mx = machine(), dev = readDevice(driveOut); if (!dev) return null;
    const vdc = tf.vdc.num(), fsw = tf.fsw.num(), torque = tf.torque.num(), rpm = tf.rpm.num(), vm = tf.vmax.num(), imax = tf.imax.text().trim() ? tf.imax.num() : Infinity;
    if (![Mx.poles, Mx.rs, Mx.ld, Mx.lq, Mx.psi, vdc, fsw, torque, rpm, vm].every(Number.isFinite) || !(Mx.poles >= 2) || !(Mx.psi > 0) || !(vdc > 0) || !(fsw > 0) || !(vm > 0 && vm <= 1.15)) return bad(driveOut, 'circuit.drive.bad');
    const r = DR.tractionPoint(Mx, dev, { torque, rpm, vdc, fsw, vmaxFrac: vm, tamb: wf.tamb.num() || 25, inject: wf.inject.text() === 'on', iMax: imax });
    if (!r.ok) { driveOut.append(note('circuit.drive.unreachable', { v: eng(r.vlimit, 'V') }, 'cr-warn')); return null; }
    const rows = [{ head: true, cells: [t('circuit.power.quantity'), t('circuit.power.value')] }], add = (k, v) => rows.push({ attrs: { 'data-cr-drive-row': k }, cells: [t('circuit.drive.r.' + k), v] });
    add('id', eng(r.id, 'A')); add('iq', eng(r.iq, 'A')); add('ipk', eng(r.ipk, 'A')); add('vpk', eng(r.vpk, 'V')); add('m', fx(r.m, 4)); add('cosphi', fx(r.cosphi, 4)); add('pmech', eng(r.pmech, 'W')); add('pcu', eng(r.pcu, 'W')); add('pinv', eng(r.pinv, 'W'));
    add('eff', fx(100 * r.eff, 4) + ' %'); add('tj', fx(r.tjT, 4) + ' °C'); add('idc', eng(r.idcMean, 'A')); add('cap', eng(r.capRms, 'A'));
    driveOut.append(table(rows, { 'data-cr-table': 'drive' }));
    if (r.id < -1e-6) driveOut.append(note('circuit.drive.negid')); if (r.vpk > 0.995 * r.vlimit) driveOut.append(note('circuit.drive.vlimit', null, 'cr-warn'));
    driveOut.append(note('circuit.drive.model'), note('circuit.aid')); driveLast = r; return r;
  };
  const runMap = () => {
    runDrive(); const Mx = machine(), dev = readDevice(driveOut); if (!dev) return null;
    const T = list(tf.torques.text()), N = list(tf.rpms.text());
    if (!T.length || !N.length || T.length * N.length > 300 || T.some((x) => !Number.isFinite(x)) || N.some((x) => !Number.isFinite(x))) return bad(driveOut, 'circuit.drive.bad');
    const m = DR.efficiencyMap(Mx, dev, { torques: T, rpms: N, vdc: tf.vdc.num(), fsw: tf.fsw.num(), vmaxFrac: tf.vmax.num(), tamb: wf.tamb.num() || 25, iMax: tf.imax.text().trim() ? tf.imax.num() : Infinity });
    driveOut.append(h('h4', { class: 'cr-sub', text: t('circuit.drive.map') }), table([{ head: true, cells: [t('circuit.drive.torque'), ...N.map((n) => n + ' rpm')] }, ...T.map((q, i) => ({ attrs: { 'data-cr-drive-map': String(q) }, cells: [eng(q, 'N·m'), ...m.eff[i].map((e) => (e === null ? t('circuit.drive.nopoint') : fx(100 * e, 4) + ' %'))] }))], { 'data-cr-table': 'drive-map' }), note('circuit.drive.mapnote'));
    return m;
  };
  const driveFold = fold('drive', [
    note('circuit.drive.intro'), note('circuit.drive.tables'),
    h('div', { class: 'cr-row' }, [btn('circuit.drive.example', () => { const M0 = DR.EXAMPLE_MACHINE; tf.poles.set(M0.poles); tf.rs.set(M0.rs); tf.ld.set(M0.ld); tf.lq.set(M0.lq); tf.psi.set(M0.psi); }, { 'data-cr-drive-act': 'example' })]),
    grid([tf.poles, tf.rs, tf.ld, tf.lq, tf.psi, tf.vdc, tf.fsw, tf.vmax, tf.torque, tf.rpm, tf.imax, tf.torques, tf.rpms]),
    h('div', { class: 'cr-row' }, [btn('circuit.drive.run', runDrive, { 'data-cr-drive-act': 'run', class: 'cr-btn is-primary btn-plot btn-xs-cc' }), btn('circuit.drive.runmap', runMap, { 'data-cr-drive-act': 'map' })]),
    driveOut,
  ]);

  // ============================================================================================ 4 charger
  const cf = { vrms: field('chg', 'vrms', '230', { unit: 'V' }), fline: field('chg', 'fline', '50', { unit: 'Hz' }), pout: field('chg', 'pout', '3300', { unit: 'W' }), vdc: field('chg', 'vdc', '400', { unit: 'V' }), fsw: field('chg', 'fsw', '65k', { unit: 'Hz' }), l: field('chg', 'l', '400u', { unit: 'H' }), c: field('chg', 'c', '1m', { unit: 'F' }), rds: field('chg', 'rds', '40m', { unit: 'Ω' }),
    vbat: field('chg', 'vbat', '380', { unit: 'V' }), n: field('chg', 'n', '1'), lh: field('chg', 'lh', '25u', { unit: 'H' }), fs: field('chg', 'fs', '100k', { unit: 'Hz' }), rleak: field('chg', 'rleak', '50m', { unit: 'Ω' }) };
  const chgOut = h('div', { class: 'cr-results', 'data-cr-out': 'chg', 'aria-live': 'polite' });
  const runChg = () => {
    chgOut.textContent = '';
    const v = Object.fromEntries(Object.entries(cf).map(([k, f]) => [k, f.num()]));
    if (!Object.values(v).every(Number.isFinite) || !(v.vrms > 0 && v.pout > 0 && v.vdc > Math.SQRT2 * v.vrms && v.fsw > 0 && v.l > 0 && v.c > 0 && v.vbat > 0 && v.n > 0 && v.lh > 0 && v.fs > 0)) return bad(chgOut, 'circuit.chg.bad');
    const r = DR.charger({ vrms: v.vrms, fline: v.fline, pout: v.pout, vdc: v.vdc, fsw: v.fsw, l: v.l, c: v.c, vbat: v.vbat, n: v.n, lh: v.lh, fs: v.fs, rdsPfc: v.rds, rLeak: v.rleak });
    const rows = [{ head: true, cells: [t('circuit.power.quantity'), t('circuit.power.value')] }], add = (k, x) => rows.push({ attrs: { 'data-cr-chg-row': k }, cells: [t('circuit.chg.r.' + k), x] });
    add('ipk', eng(r.pfc.ipk, 'A')); add('ripple', eng(r.pfc.rippleMax, 'A')); add('mode', t(r.pfc.ccm ? 'circuit.chg.ccm' : 'circuit.chg.dcm')); add('dcripple', eng(r.pfc.dcRipple, 'V')); add('pcond', eng(r.pfc.pcond, 'W'));
    if (r.phi === null) add('phi', t('circuit.chg.nophi')); else { add('phi', fx(r.phi * 180 / Math.PI, 4) + ' °'); add('dabrms', eng(r.wave.rms, 'A')); add('dabpk', eng(r.wave.peak, 'A')); add('zvs1', t(r.wave.zvs1 ? 'circuit.chg.yes' : 'circuit.chg.no')); add('zvs2', t(r.wave.zvs2 ? 'circuit.chg.yes' : 'circuit.chg.no')); }
    add('pmax', eng(r.pmaxDab, 'W')); add('eff', fx(100 * r.eff, 4) + ' %');
    chgOut.append(table(rows, { 'data-cr-table': 'chg' }));
    if (r.phi !== null && !r.feasible) chgOut.append(note('circuit.chg.over', null, 'cr-warn'));
    if (r.wave) chgOut.append(lineChart(doc, { x: r.wave.t.map((x) => x * 1e6), series: [{ name: t('circuit.chg.il'), y: r.wave.i }], xlabel: t('circuit.chg.us'), ylabel: t('res.amps'), label: t('circuit.chg.chart'), height: 170 }));
    chgOut.append(note('circuit.chg.model'), note('circuit.aid')); return r;
  };
  const chgFold = fold('chg', [note('circuit.chg.intro'), grid(Object.values(cf)), h('div', { class: 'cr-row' }, [btn('circuit.chg.run', runChg, { 'data-cr-chg-act': 'run', class: 'cr-btn is-primary btn-plot btn-xs-cc' })]), chgOut]);

  // ============================================================================================ 5 loop gain
  const lpf = { kind: field('loop', 'kind', 'buck', { choices: ['buck', 'boost', 'buckboost'] }), vg: field('loop', 'vg', '24', { unit: 'V' }), duty: field('loop', 'duty', '0.5'), l: field('loop', 'l', '100u', { unit: 'H' }), c: field('loop', 'c', '100u', { unit: 'F' }), r: field('loop', 'r', '5', { unit: 'Ω' }),
    rl: field('loop', 'rl', '0', { unit: 'Ω' }), ron: field('loop', 'ron', '0', { unit: 'Ω' }), rd: field('loop', 'rd', '0', { unit: 'Ω' }), rc: field('loop', 'rc', '0', { unit: 'Ω' }),
    vm: field('loop', 'vm', '2', { unit: 'V' }), hf: field('loop', 'hf', '1'), fc: field('loop', 'fc', '2000', { unit: 'Hz' }), comp: field('loop', 'comp', 'auto', { choices: ['none', 'auto', 'auto3', 'typed'] }),
    k: field('loop', 'k', '1'), zeros: field('loop', 'zeros', '400', { unit: 'Hz' }), poles: field('loop', 'poles', '10k', { unit: 'Hz' }), integ: field('loop', 'integ', 'on', { choices: ['on', 'off'] }) };
  const loopOut = h('div', { class: 'cr-results', 'data-cr-out': 'loop', 'aria-live': 'polite' });
  let loopLast = null;
  const runLoop = () => {
    loopOut.textContent = ''; loopLast = null;
    const v = { kind: lpf.kind.text() }; for (const k of ['vg', 'duty', 'l', 'c', 'r', 'rl', 'ron', 'rd', 'rc', 'vm', 'hf', 'fc', 'k']) v[k] = lpf[k].num();
    if (![v.vg, v.duty, v.l, v.c, v.r, v.rl, v.ron, v.rd, v.rc, v.vm, v.hf].every(Number.isFinite) || !(v.duty > 0 && v.duty < 1) || !(v.l > 0 && v.c > 0 && v.r > 0 && v.vm > 0) || v.rl < 0 || v.ron < 0 || v.rd < 0 || v.rc < 0) return bad(loopOut, 'circuit.loop.bad');
    const model = AV.averaged(v.kind, { l: v.l, c: v.c, r: v.r, rl: v.rl, ron: v.ron, rd: v.rd, rc: v.rc }, { vg: v.vg, duty: v.duty });
    if (!model.ok) return bad(loopOut, 'circuit.loop.bad');
    let gc = null, mode = lpf.comp.text();
    if (mode === 'auto' || mode === 'auto3') { if (!(v.fc > 0)) return bad(loopOut, 'circuit.loop.bad'); gc = (mode === 'auto' ? AV.typeII : AV.typeIII)(model, { fc: v.fc, vm: v.vm, hf: v.hf }); }
    else if (mode === 'typed') { const z = list(lpf.zeros.text().trim() || ''), p = list(lpf.poles.text().trim() || ''); if (!(v.k > 0) || z.concat(p).some((x) => !(x > 0))) return bad(loopOut, 'circuit.loop.bad'); gc = { k: v.k, zeros: z, poles: p, integrator: lpf.integ.text() === 'on' }; }
    const lg = AV.loopGain(model, { gc: gc ? AV.compensator(gc) : null, vm: v.vm, hf: v.hf, fmin: 1, fmax: 1e6, points: 500 });
    const rows = [{ head: true, cells: [t('circuit.power.quantity'), t('circuit.power.value')] }], add = (k, x) => rows.push({ attrs: { 'data-cr-loop-row': k }, cells: [t('circuit.loop.r.' + k), x] });
    add('vo', eng(model.Y, 'V')); add('il', eng(model.iL, 'A')); add('gvd0', fx(20 * Math.log10(Math.abs(model.dc.gvd)), 4) + ' dB (' + fx(model.dc.gvd, 4) + ')');
    for (const p of model.poles) add('pole', fx(p.re, 4) + (p.im ? (p.im < 0 ? ' − j' : ' + j') + fx(Math.abs(p.im), 4) : '') + ' rad/s' + (p.im ? ' (' + fx(Math.hypot(p.re, p.im) / (2 * Math.PI), 4) + ' Hz)' : ''));
    for (const z of model.zeros) add(z.re > 0 ? 'rhpz' : 'zero', fx(z.re, 4) + ' rad/s (' + fx(Math.abs(z.re) / (2 * Math.PI), 4) + ' Hz)');
    if (gc) add('gc', 'k = ' + fx(gc.k, 4) + (gc.zeros.length ? ', z ' + gc.zeros.map((x) => eng(x, 'Hz')).join(' ') : '') + (gc.poles.length ? ', p ' + gc.poles.map((x) => eng(x, 'Hz')).join(' ') : '') + (gc.integrator ? ', 1/s' : ''));
    add('fc', lg.fc === null ? t('circuit.loop.none') : eng(lg.fc, 'Hz')); add('pm', lg.pm === null ? '–' : fx(lg.pm, 4) + ' °'); add('gm', lg.gm === null ? t('circuit.loop.none') : fx(lg.gm, 4) + ' dB');
    loopOut.append(table(rows, { 'data-cr-table': 'loop' }));
    if (model.zeros.some((z) => z.re > 0)) loopOut.append(note('circuit.loop.rhpz', null, 'cr-warn'));
    if (lg.pm !== null && lg.pm < 45) loopOut.append(note('circuit.loop.lowpm', null, 'cr-warn'));
    loopOut.append(lineChart(doc, { x: lg.f, xlog: true, series: [{ name: t('circuit.loop.mag'), y: lg.mag }], xlabel: t('res.freq'), ylabel: t('res.db'), label: t('circuit.loop.chartmag'), height: 170 }), lineChart(doc, { x: lg.f, xlog: true, series: [{ name: t('circuit.loop.phase'), y: lg.phase }], xlabel: t('res.freq'), ylabel: t('circuit.loop.degrees'), label: t('circuit.loop.chartphase'), height: 170 }), note('circuit.loop.model'), note('circuit.aid'));
    loopLast = { model, gc, lg }; return loopLast;
  };
  const loopFold = fold('loop', [note('circuit.loop.intro'), grid([lpf.kind, lpf.vg, lpf.duty, lpf.l, lpf.c, lpf.r, lpf.rl, lpf.ron, lpf.rd, lpf.rc, lpf.vm, lpf.hf, lpf.comp, lpf.fc, lpf.k, lpf.zeros, lpf.poles, lpf.integ]), h('div', { class: 'cr-row' }, [btn('circuit.loop.run', runLoop, { 'data-cr-loop-act': 'run', class: 'cr-btn is-primary btn-plot btn-xs-cc' })]), loopOut]);

  // ============================================================================================ 6 spread
  const sf = { rules: field('spread', 'rules', 'R 5%\nC 10% gauss\nL 20%', { area: true }), measure: field('spread', 'measure', 'op', { choices: ['op', 'ac', 'tran'] }), node: field('spread', 'node', 'out'), at: field('spread', 'at', '1k', { unit: 'Hz / s' }), tran: field('spread', 'tran', 'final', { choices: ['final', 'mean', 'peak', 'rms'] }),
    mode: field('spread', 'mode', 'mc', { choices: ['mc', 'wc'] }), method: field('spread', 'method', 'lhs', { choices: ['lhs', 'random'] }), n: field('spread', 'n', '200'), seed: field('spread', 'seed', '1'), lo: field('spread', 'lo', ''), hi: field('spread', 'hi', '') };
  const spreadOut = h('div', { class: 'cr-results', 'data-cr-out': 'spread', 'aria-live': 'polite' });
  const histogram = (hist, lim) => {
    const W0 = 460, H0 = 170, L = 40, B = 28, T = 8, R = 8, svg = doc.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W0} ${H0}`); svg.setAttribute('class', 'cr-chart'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', t('circuit.spread.histchart')); svg.setAttribute('data-cr-hist', '1');
    const add = (name, attrs, text) => { const e = doc.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; svg.append(e); return e; };
    const mx = Math.max(...hist.counts, 1), lo = hist.edges[0], hi = hist.edges[hist.edges.length - 1], bw = (W0 - L - R) / hist.counts.length;
    add('rect', { x: L, y: T, width: W0 - L - R, height: H0 - T - B, fill: 'none', stroke: 'currentColor', 'stroke-opacity': '.35' });
    hist.counts.forEach((c, i) => add('rect', { x: L + i * bw + 1, y: T + (H0 - T - B) * (1 - c / mx), width: bw - 2, height: (H0 - T - B) * (c / mx), fill: '#2563eb', 'fill-opacity': '.75', 'data-count': c }));
    add('text', { x: L, y: H0 - 10, 'font-size': 10, fill: 'currentColor' }, eng(lo)); add('text', { x: W0 - R, y: H0 - 10, 'font-size': 10, 'text-anchor': 'end', fill: 'currentColor' }, eng(hi)); add('text', { x: L - 4, y: T + 8, 'font-size': 10, 'text-anchor': 'end', fill: 'currentColor' }, String(mx));
    for (const v of [lim.lo, lim.hi]) if (v !== undefined && v >= lo && v <= hi) add('line', { x1: L + (W0 - L - R) * ((v - lo) / (hi - lo || 1)), x2: L + (W0 - L - R) * ((v - lo) / (hi - lo || 1)), y1: T, y2: H0 - B, stroke: '#dc2626', 'stroke-width': 1.5 });
    return svg;
  };
  let spreadLast = null;
  const runSpread = () => {
    spreadOut.textContent = ''; spreadLast = null;
    const text = spice.get(); if (!text.trim()) return bad(spreadOut, 'circuit.spice.empty');
    const deck = readSpice(text); if (!deck.circuit.elements.length) return bad(spreadOut, 'circuit.spice.noparts');
    for (const p of deck.problems.slice(0, 4)) spreadOut.append(h('p', { class: 'cr-warn', text: p.message }));
    const rules = SP.parseRules(sf.rules.text()); for (const r of rules) if (r.error) spreadOut.append(h('p', { class: 'cr-warn', text: r.error }));
    const params = SP.paramsFromCircuit(deck.circuit, rules);
    if (!params.length) return bad(spreadOut, 'circuit.spread.noparams');
    const kind = sf.measure.text(), node = sf.node.text().trim(), at = sf.at.num(), tr = sf.tran.text();
    if (!node || (kind !== 'op' && !(at > 0))) return bad(spreadOut, 'circuit.spread.bad');
    const measure = (values) => {
      const d = readSpice(text), c = d.circuit; SP.applyValues(c, params, values);
      if (kind === 'op') { const r = c.op(); return r.ok ? r.v[node] : null; }
      if (kind === 'ac') { const r = c.ac([at]); if (!r.ok || !r.v[node]) return null; return 20 * Math.log10(Math.max(mag(r.v[node][0]), 1e-300)); }
      const tstop = at, r = c.tran({ tstop, tstep: tstop / 400 }); if (!r.ok || !r.v[node]) return null; const y = r.v[node];
      return tr === 'final' ? y[y.length - 1] : tr === 'mean' ? P.mean(r.t, y) : tr === 'peak' ? Math.max(...y.map(Math.abs)) : P.rms(r.t, y);
    };
    const nominal = measure(params.map((p) => p.nominal)); if (nominal === null || nominal === undefined || !Number.isFinite(nominal)) return bad(spreadOut, 'circuit.spread.nosolve');
    const unit = kind === 'ac' ? ' dB' : ' V', pl = [{ head: true, cells: [t('circuit.spread.part'), t('circuit.spread.nominal'), t('circuit.spread.tol'), t('circuit.spread.dist')] }, ...params.map((p) => ({ cells: [p.name, eng(p.nominal), fx(p.tol * 100, 3) + ' %', t('circuit.spread.dist.' + p.dist) + (p.group ? ' ' + p.group : '')] }))];
    spreadOut.append(note('circuit.spread.nom', { v: fx(nominal, 5) + unit, n: params.length }), table(pl.slice(0, 40), { 'data-cr-table': 'spread-parts' }));
    if (sf.mode.text() === 'wc') {
      const wc = SP.worstCase({ params, run: (v) => { const y = measure(v); return y === null ? NaN : y; } });
      const rows = [{ head: true, cells: [t('circuit.power.quantity'), t('circuit.power.value')] }], add = (k, x) => rows.push({ attrs: { 'data-cr-wc-row': k }, cells: [t('circuit.spread.wc.' + k), x] });
      add('nominal', fx(wc.nominal, 5) + unit);
      if (wc.corners) { add('hi', fx(wc.corners.hi, 5) + unit); add('lo', fx(wc.corners.lo, 5) + unit); add('count', String(wc.corners.count)); }
      add('evahi', fx(wc.eva.hi, 5) + unit); add('evalo', fx(wc.eva.lo, 5) + unit); add('rsshi', fx(wc.rss.hi, 5) + unit); add('rsslo', fx(wc.rss.lo, 5) + unit); add('signhi', fx(wc.atSensitivityCorner.hi, 5) + unit); add('signlo', fx(wc.atSensitivityCorner.lo, 5) + unit);
      spreadOut.append(h('h4', { class: 'cr-sub', text: t('circuit.spread.wc.title') }), table(rows, { 'data-cr-table': 'spread-wc' }));
      const top = [...wc.sensitivity].sort((a, b) => b.share - a.share).slice(0, 8);
      spreadOut.append(h('h4', { class: 'cr-sub', text: t('circuit.spread.sens') }), table([{ head: true, cells: [t('circuit.spread.part'), t('circuit.spread.dydp'), t('circuit.spread.share')] }, ...top.map((s) => ({ cells: [s.name, fx(s.dydp, 4), fx(100 * s.share, 3) + ' %'] }))], { 'data-cr-table': 'spread-sens' }));
      if (!wc.corners) spreadOut.append(note('circuit.spread.nocorners', null, 'cr-warn'));
      spreadOut.append(note('circuit.spread.wcnote'), note('circuit.aid')); spreadLast = { wc }; return spreadLast;
    }
    const n = Math.round(sf.n.num()), seed = Math.round(sf.seed.num());
    if (!(n >= 2 && n <= LIMITS2.mcMax) || !Number.isFinite(seed)) return bad(spreadOut, 'circuit.spread.bad');
    const lim = {}; if (sf.lo.text().trim()) lim.lo = sf.lo.num(); if (sf.hi.text().trim()) lim.hi = sf.hi.num();
    const mc = SP.monteCarlo({ params, run: measure, n, seed, method: sf.method.text(), limits: { value: lim }, budgetMs: LIMITS2.mcBudgetMs }), st = mc.stats.value;
    if (!st) return bad(spreadOut, 'circuit.spread.nosolve');
    const rows = [{ head: true, cells: [t('circuit.power.quantity'), t('circuit.power.value')] }], add = (k, x) => rows.push({ attrs: { 'data-cr-mc-row': k }, cells: [t('circuit.spread.r.' + k), x] });
    add('runs', mc.ran + (mc.failures ? ' (' + t('circuit.spread.failed', { n: mc.failures }) + ')' : '')); add('mean', fx(st.mean, 5) + unit); add('std', fx(st.std, 4) + unit); add('min', fx(st.min, 5) + unit); add('max', fx(st.max, 5) + unit); add('p1', fx(st.p1, 5)); add('p50', fx(st.p50, 5)); add('p99', fx(st.p99, 5));
    if (lim.lo !== undefined || lim.hi !== undefined) { add('yield', fx(100 * st.yield, 4) + ' %'); if (st.cpk !== null) add('cpk', fx(st.cpk, 3)); }
    spreadOut.append(table(rows, { 'data-cr-table': 'spread-mc' }), histogram(st.hist, lim));
    if (mc.ran < n) spreadOut.append(note('circuit.spread.budget', { ran: mc.ran, n }, 'cr-warn'));
    spreadOut.append(note('circuit.spread.mcnote', { seed, method: t('circuit.spread.method.' + mc.method) }), note('circuit.aid')); spreadLast = { mc }; return spreadLast;
  };
  const spreadFold = fold('spread', [note('circuit.spread.intro'), grid([sf.rules, sf.measure, sf.node, sf.at, sf.tran, sf.mode, sf.method, sf.n, sf.seed, sf.lo, sf.hi]), h('div', { class: 'cr-row' }, [btn('circuit.spread.run', runSpread, { 'data-cr-spread-act': 'run', class: 'cr-btn is-primary btn-plot btn-xs-cc' })]), spreadOut]);

  const el = h('div', { class: 'cr-tools2', 'data-cr-tools2': '1' }, [libFold, wbgFold, driveFold, chgFold, loopFold, spreadFold]);
  return { el, lib: { add: addLibs, apply: applyLib, libs: () => libs }, wbg: { run: runWbg, last: () => wbgLast }, drive: { run: runDrive, map: runMap }, chg: { run: runChg }, loop: { run: runLoop, last: () => loopLast }, spread: { run: runSpread, last: () => spreadLast } };
}
