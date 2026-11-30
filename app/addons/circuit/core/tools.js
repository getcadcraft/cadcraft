/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tools.js — the three tools added to the Circuit simulation add-on in 0.12 (EC.7), each a folding section under the schematic:
 *   Netlist      a SPICE netlist typed, opened or made from the schematic, run on lib/em's solver (readSpice / writeSpice / runDeck)
 *   Converter    a power converter on lib/em's piecewise-linear switching engine, with losses from typed datasheet tables and the junction temperature
 *   Buffer file  an IBIS file read and one driver checked on one line (lib/em ibis.js)
 * The engines are DOM-free; this file is only the page. Text is always set as text. Every string is a key of lang/en.json (circuit.*).
 */
import { readSpice, writeSpice, runDeck, mag, parseValue, power as P, ibis as IB } from '../lib/em/index.js';
import { buildCircuit } from './netlist.js';
import { deckGaps } from './deckgaps.js';
import { lineChart, eng } from './charts.js';

export const LIMITS = { netlistBytes: 2e6, tranSteps: 20000, sweepPoints: 2000, ibisBytes: 20e6 };

export const TOOLS_CSS = `
.cr-fold{border:1px solid var(--ws-line,rgba(127,127,127,.35));border-radius:.3rem}
.cr-fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding:.3rem .5rem;font-weight:600}
.cr-fold>summary::-webkit-details-marker{display:none}
.cr-fold>summary .bi{transition:transform .12s}.cr-fold[open]>summary .bi{transform:rotate(90deg)}
.cr-foldbody{display:flex;flex-direction:column;gap:.4rem;padding:.2rem .5rem .5rem}
.cr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(8.5rem,1fr));gap:.3rem .5rem}
.cr-f{display:flex;flex-direction:column;gap:.1rem;min-width:0}.cr-f>span{font-size:.9em;opacity:.85}
.cr-f input,.cr-f select,.cr-f textarea,.cr-text{background:#fff;color:#111;border:1px solid #9aa5b1;border-radius:.2rem;padding:.15rem .3rem;font:inherit;width:100%;box-sizing:border-box}
.cr-text{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.92em;min-height:9rem;resize:vertical;white-space:pre}
.cr-f textarea{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.9em;min-height:2.6rem;resize:vertical}
.cr-wide{grid-column:1/-1}.cr-sub{margin:.2rem 0 0;font-size:1em;font-weight:600}
.cr-tools2{display:flex;flex-direction:column;gap:.4rem;margin-top:.4rem}
`;

const fx = (v, d = 4) => (Number.isFinite(v) ? Number(v.toPrecision(d)).toString() : '–');

export function mountTools(doc, { t, getSheet, download, storage }) {
  const h = (tag, attrs = {}, kids = []) => { const e = doc.createElement(tag); for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else if (attrs[k] !== false && attrs[k] !== undefined) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); } e.append(...kids.filter(Boolean)); return e; };
  const btn = (key, run, attrs = {}) => { const b = h('button', { type: 'button', class: 'cr-btn', text: t(key), ...attrs }); b.addEventListener('click', run); return b; };
  const fold = (id, body) => h('details', { class: 'cr-fold', 'data-cr-tool': id }, [h('summary', {}, [h('span', { text: t('circuit.' + id + '.title') }), h('i', { class: 'bi bi-chevron-right', 'aria-hidden': 'true' })]), h('div', { class: 'cr-foldbody' }, body)]);
  const note = (key, vars, cls = 'cr-note') => h('p', { class: cls, text: t(key, vars || {}) });
  const table = (rows, attrs = {}) => { const tb = h('table', { class: 'cr-table', ...attrs }); for (const r of rows) tb.append(h('tr', r.attrs || {}, [h(r.head ? 'th' : 'td', { text: r.cells[0] }), ...r.cells.slice(1).map((c) => h(r.head ? 'th' : 'td', { class: r.head ? '' : 'n', text: c }))])); return tb; };
  const pickFile = (accept, max, use) => { const input = Object.assign(doc.createElement('input'), { type: 'file', accept, hidden: true }); input.addEventListener('change', async () => { const f = input.files && input.files[0]; input.remove(); if (!f) return; if (f.size > max) { use(null, f); return; } use(await f.text(), f); }); doc.body.append(input); input.click(); };
  const keep = (k, v) => { try { storage && storage.set(k, v); } catch { /* storage is a convenience */ } };
  const kept = (k, d) => { try { const v = storage && storage.get(k); return v === undefined || v === null ? d : v; } catch { return d; } };
  const field = (ns, key, def, { unit = '', wide = false, area = false, choices = null } = {}) => {
    const id = 'cr-' + ns + '-' + key, saved = kept(ns + '.' + key, def);
    const inp = choices ? h('select', { id, ['data-cr-' + ns]: key }, choices.map((c) => h('option', { value: c, text: t('circuit.' + ns + '.' + key + '.' + c) }))) : area ? h('textarea', { id, ['data-cr-' + ns]: key, rows: 2, spellcheck: 'false' }) : h('input', { id, ['data-cr-' + ns]: key, autocomplete: 'off', spellcheck: 'false' });
    inp.value = String(saved); if (choices && !choices.includes(inp.value)) inp.value = def;
    inp.addEventListener('change', () => keep(ns + '.' + key, inp.value));
    return { el: h('label', { class: 'cr-f' + (wide || area ? ' cr-wide' : ''), for: id }, [h('span', { text: t('circuit.' + ns + '.f.' + key) + (unit ? ' (' + unit + ')' : '') }), inp]), inp, num: () => parseValue(inp.value.trim()), text: () => inp.value };
  };

  // ------------------------------------------------------------------------------------------------ Netlist (SPICE)
  const spiceText = h('textarea', { class: 'cr-text', 'data-cr-spice': 'text', spellcheck: 'false', 'aria-label': t('circuit.spice.text'), maxlength: LIMITS.netlistBytes });
  spiceText.value = kept('spice.text', '');
  spiceText.addEventListener('change', () => keep('spice.text', spiceText.value.slice(0, 200000)));
  const spiceOut = h('div', { class: 'cr-results', 'data-cr-out': 'spice', 'aria-live': 'polite' });
  const spiceGaps = h('div', { class: 'cr-note cr-warn', 'data-cr-spice-gaps': '1', hidden: true });   // parts the deck does not carry as they behave on the sheet (core/deckgaps.js)
  const SPICE_EXAMPLE = ['Half-wave rectifier with a smoothing capacitor', '.param rload=1k', 'V1 in 0 SIN(0 10 50)', 'D1 in out dfast', 'C1 out 0 100u', 'R1 out 0 {rload}', '.model dfast D(is=1e-14 rs=0.1 cjo=20p)', '.tran 100u 60m', '.end', ''].join('\n');   // i18n-ignore: example SPICE deck text
  let spiceLast = null;
  const runSpice = () => {
    spiceOut.textContent = ''; spiceLast = null;
    const text = spiceText.value;
    if (!text.trim()) { spiceOut.append(note('circuit.spice.empty', null, 'cr-warn')); return null; }
    const deck = readSpice(text);
    for (const p of deck.problems.slice(0, 12)) spiceOut.append(h('p', { class: 'cr-warn', text: p.message }));
    if (deck.problems.length > 12) spiceOut.append(note('circuit.more', { n: deck.problems.length - 12 }, 'cr-warn'));
    if (!deck.circuit.elements.length) { spiceOut.append(note('circuit.spice.noparts', null, 'cr-warn')); return null; }
    const analyses = deck.analyses.length ? deck.analyses : [{ type: 'op' }];
    for (const a of analyses) {
      if (a.type === 'tran' && !(a.tstop / a.tstep <= LIMITS.tranSteps)) { spiceOut.append(note('circuit.spice.toolong', { max: LIMITS.tranSteps }, 'cr-warn')); return null; }
      if (a.type === 'dc' && !(Math.abs((a.stop - a.start) / a.step) <= LIMITS.sweepPoints)) { spiceOut.append(note('circuit.spice.toolong', { max: LIMITS.sweepPoints }, 'cr-warn')); return null; }
    }
    if (!deck.analyses.length) spiceOut.append(note('circuit.spice.noanalysis'));
    const out = runDeck({ circuit: deck.circuit, analyses });
    const nodes = (v) => Object.keys(v).filter((n) => n !== '0' && !n.includes('#')), pickN = (v) => nodes(v).slice(0, 6);
    for (const { type, result: r } of out) {
      if (!r.ok) { for (const p of r.problems || []) spiceOut.append(h('p', { class: 'cr-warn', text: p.message })); continue; }
      if (type === 'op') spiceOut.append(table([{ head: true, cells: [t('res.net'), t('res.volts')] }, ...nodes(r.v).map((n) => ({ attrs: { 'data-cr-spice-node': n }, cells: [n, eng(r.v[n], 'V')] })), ...Object.keys(r.i).filter((n) => !n.includes('#')).map((n) => ({ attrs: { 'data-cr-spice-branch': n }, cells: [t('circuit.spice.through', { name: n }), eng(r.i[n], 'A')] }))], { 'data-cr-table': 'spice-op' }));
      else if (type === 'tran') spiceOut.append(lineChart(doc, { x: r.t, series: pickN(r.v).map((n) => ({ name: n, y: r.v[n] })), xlabel: t('res.time'), ylabel: t('res.volts'), label: t('circuit.spice.chart.tran') }), note('circuit.spice.last', { list: pickN(r.v).map((n) => n + ' ' + eng(r.v[n][r.v[n].length - 1], 'V')).join(', ') }));
      else if (type === 'ac') spiceOut.append(lineChart(doc, { x: r.f, xlog: true, series: pickN(r.v).map((n) => ({ name: n, y: r.v[n].map((z) => 20 * Math.log10(Math.max(mag(z), 1e-300))) })), xlabel: t('res.freq'), ylabel: t('res.db'), label: t('circuit.spice.chart.ac') }));
      else if (type === 'dc') spiceOut.append(lineChart(doc, { x: r.sweep, series: pickN(r.v).map((n) => ({ name: n, y: r.v[n] })), xlabel: t('circuit.spice.sweep'), ylabel: t('res.volts'), label: t('circuit.spice.chart.dc') }));
    }
    spiceOut.append(note('circuit.spice.done', { parts: deck.circuit.elements.length, analyses: out.length }), note('circuit.aid'));
    spiceLast = { deck, out };
    return spiceLast;
  };
  const setSpice = (text, gaps = []) => {
    // a part the deck cannot carry is said in the panel and, as comment lines, in the deck itself (the first line of a deck is its title)
    const lines = gaps.map((g) => '* ' + t('circuit.spice.gapline', { tag: g.tag, why: t('circuit.spice.gap.' + g.why) }));
    if (lines.length) { const i = text.indexOf('\n'); text = (i < 0 ? text : text.slice(0, i)) + '\n* ' + t('circuit.spice.gaptitle') + '\n' + lines.join('\n') + (i < 0 ? '\n' : text.slice(i)); }
    spiceText.value = text; keep('spice.text', text.slice(0, 200000)); spiceOut.textContent = '';
    spiceGaps.textContent = ''; spiceGaps.hidden = !gaps.length;
    if (gaps.length) { spiceGaps.append(h('strong', { text: t('circuit.spice.gaptitle') }), h('ul', {}, gaps.map((g) => h('li', { 'data-cr-spice-gap': g.tag, text: t('circuit.spice.gapline', { tag: g.tag, why: t('circuit.spice.gap.' + g.why) }) }))), h('span', { text: t('circuit.spice.gapfoot') })); }
  };
  const spice = fold('spice', [
    note('circuit.spice.intro'),
    h('div', { class: 'cr-row' }, [
      btn('circuit.spice.open', () => pickFile('.cir,.sp,.spice,.net,.ckt,.txt', LIMITS.netlistBytes, (text) => { if (text === null) { spiceOut.textContent = ''; spiceOut.append(note('circuit.toobig', null, 'cr-warn')); } else setSpice(text); }), { 'data-cr-spice-act': 'open' }),
      btn('circuit.spice.fromsheet', () => { const sch = getSheet(), net = buildCircuit(sch); setSpice(writeSpice(net.circuit, [{ type: 'op' }], { title: sch.name || t('circuit.name') }), deckGaps(sch, net)); if (net.problems.length) spiceOut.append(note('circuit.spice.sheetproblems', { n: net.problems.length }, 'cr-warn')); }, { 'data-cr-spice-act': 'fromsheet' }),
      btn('circuit.spice.example', () => setSpice(SPICE_EXAMPLE), { 'data-cr-spice-act': 'example' }),
      btn('circuit.spice.save', () => download('netlist.cir', spiceText.value, 'text/plain'), { 'data-cr-spice-act': 'save' }),
    ]),
    spiceGaps,
    spiceText,
    h('div', { class: 'cr-row' }, [btn('circuit.spice.run', runSpice, { 'data-cr-spice-act': 'run', class: 'cr-btn is-primary' })]),
    spiceOut,
  ]);

  // ------------------------------------------------------------------------------------------------ Power converter
  const KINDS = ['buck', 'boost', 'buckboost', 'half', 'bridge'];
  const pf = {
    kind: field('power', 'kind', 'buck', { choices: KINDS }),
    vin: field('power', 'vin', '48', { unit: 'V' }), fline: field('power', 'fline', '50', { unit: 'Hz' }),
    l: field('power', 'l', '100u', { unit: 'H' }), c: field('power', 'c', '100u', { unit: 'F' }), r: field('power', 'r', '5', { unit: 'Ω' }),
    f: field('power', 'f', '100k', { unit: 'Hz' }), duty: field('power', 'duty', '0.5'), vf: field('power', 'vf', '0', { unit: 'V' }),
    ron: field('power', 'ron', '1m', { unit: 'Ω' }), roff: field('power', 'roff', '1meg', { unit: 'Ω' }),
    scond: field('power', 'scond', '25: 0 0, 20 0.6, 40 1.2; 125: 0 0, 20 0.9, 40 1.8', { area: true }),
    seon: field('power', 'seon', '25: 0 0, 20 60e-6, 40 140e-6; 125: 0 0, 20 80e-6, 40 180e-6', { area: true }),
    seoff: field('power', 'seoff', '25: 0 0, 20 40e-6, 40 100e-6; 125: 0 0, 20 55e-6, 40 130e-6', { area: true }),
    dcond: field('power', 'dcond', '25: 0 0.5, 20 0.9, 40 1.2; 125: 0 0.4, 20 0.85, 40 1.25', { area: true }),
    derr: field('power', 'derr', '25: 0 0, 20 15e-6, 40 30e-6; 125: 0 0, 20 30e-6, 40 60e-6', { area: true }),
    vref: field('power', 'vref', '48', { unit: 'V' }),
    thermal: field('power', 'thermal', '0.4 1m; 0.8 20m; 1.8 2', { wide: true }), tamb: field('power', 'tamb', '40', { unit: '°C' }),
  };
  const powerOut = h('div', { class: 'cr-results', 'data-cr-out': 'power', 'aria-live': 'polite' });
  const showFor = () => { const k = pf.kind.inp.value, rect = k === 'half' || k === 'bridge'; for (const key of ['f', 'duty', 'scond', 'seon', 'seoff', 'vref']) pf[key].el.hidden = rect; pf.fline.el.hidden = !rect; pf.l.el.querySelector('span').textContent = t('circuit.power.f.l') + ' (H)' + (rect ? ' ' + t('circuit.power.optional') : ''); };
  pf.kind.inp.addEventListener('change', () => { showFor(); powerOut.textContent = ''; });
  let powerLast = null;
  const runPower = () => {
    powerOut.textContent = ''; powerLast = null;
    const k = pf.kind.inp.value, rect = k === 'half' || k === 'bridge', v = {}, bad = [];
    for (const key of ['vin', 'r', 'c', 'ron', 'roff']) { v[key] = pf[key].num(); if (!(v[key] > 0)) bad.push(key); }
    v.vf = pf.vf.num(); if (!(v.vf >= 0)) bad.push('vf');
    v.l = pf.l.inp.value.trim() === '' && rect ? 0 : pf.l.num(); if (!(v.l > 0) && !(rect && v.l === 0)) bad.push('l');
    if (rect) { v.f = pf.fline.num(); if (!(v.f > 0)) bad.push('fline'); } else { v.f = pf.f.num(); v.duty = pf.duty.num(); if (!(v.f > 0)) bad.push('f'); if (!(v.duty > 0 && v.duty < 1)) bad.push('duty'); }
    if (bad.length) { powerOut.append(note('circuit.power.bad', { list: bad.map((b) => t('circuit.power.f.' + b)).join(', ') }, 'cr-warn')); return null; }
    const period = 1 / v.f, base = { vin: v.vin, l: v.l, c: v.c, r: v.r, f: v.f, duty: v.duty, ron: v.ron, roff: v.roff, vf: v.vf };
    let conv;
    try { conv = k === 'buck' ? P.buck(base) : k === 'boost' ? P.boost(base) : k === 'buckboost' ? P.buckBoost(base) : P.rectifier({ vm: v.vin, f: v.f, r: v.r, c: v.c, l: v.l, kind: k, vf: v.vf, ron: v.ron, roff: v.roff }); } catch (err) { powerOut.append(h('p', { class: 'cr-warn', text: String(err.message || err) })); return null; }
    const t0 = Date.now(), r = conv.steadyState({ period, hmax: period / 400, maxCycles: 3000 });
    if (!r.ok) { for (const p of r.problems) powerOut.append(h('p', { class: 'cr-warn', text: p.message })); return null; }
    const out = rect ? (v.l > 0 ? 'out' : 'p') : 'out', vo = r.v[out], voMean = P.mean(r.t, vo), hasL = !!r.x.L1, il = hasL ? r.x.L1 : null;
    const dcm = !rect && r.events.some((e) => e.dev === 'D1' && e.to === 'off' && e.cause === 'natural');
    const rows = [{ head: true, cells: [t('circuit.power.quantity'), t('circuit.power.value')] }];
    const add = (key, text, id) => rows.push({ attrs: { 'data-cr-power-row': id || key }, cells: [t('circuit.power.r.' + key), text] });
    add('vout', eng(voMean, 'V')); add('vripple', eng(P.ripple(vo), 'V')); add('pout', eng(P.rms(r.t, vo) ** 2 / v.r, 'W'));
    if (il) { add('il', eng(r.mean.L1, 'A')); add('ilripple', eng(P.ripple(il), 'A')); add('ilpeak', eng(Math.max(...il.map(Math.abs)), 'A')); }
    if (!rect) add('mode', t(dcm ? 'circuit.power.mode.dcm' : 'circuit.power.mode.ccm'));
    // the textbook figure beside it (ideal parts, continuous conduction, no ripple on the output)
    const ideal = k === 'buck' ? v.duty * v.vin : k === 'boost' ? v.vin / (1 - v.duty) : k === 'buckboost' ? -v.vin * v.duty / (1 - v.duty) : k === 'half' ? (v.c > 1e-12 ? NaN : v.vin / Math.PI) : (v.c > 1e-12 ? NaN : 2 * v.vin / Math.PI);
    if (Number.isFinite(ideal)) add('ideal', eng(ideal, 'V'));
    // losses and heating
    const specs = {}, tprob = [], tab = (key) => { const s = pf[key].inp.value.trim(); if (!s) return null; const p = P.parseTable(s); if (!p.table || p.problems.length) tprob.push(t('circuit.power.f.' + key) + ': ' + (p.problems[0] || '')); return p.table; };
    const stages = pf.thermal.inp.value.split(/[;\n]+/).map((s) => s.trim().split(/\s+/).map(parseValue)).filter((p) => p.length === 2 && p[0] > 0 && p[1] > 0).map((p) => ({ r: p[0], tau: p[1] }));
    const tamb = Number.isFinite(pf.tamb.num()) ? pf.tamb.num() : 25, thermal = stages.length ? { kind: 'foster', stages } : null, vref = pf.vref.num();
    if (!rect) { const cond = tab('scond'), eon = tab('seon'), eoff = tab('seoff'); if (cond || eon || eoff) specs.S1 = { cond, eon, eoff, vref: vref > 0 ? vref : v.vin, tamb, thermal }; }
    { const cond = tab('dcond'), err = tab('derr'); if (cond || err) for (const d of Object.keys(r.dev).filter((n) => n[0] === 'D')) specs[d] = { cond, err, vref: vref > 0 ? vref : v.vin, tamb, thermal }; }
    const loss = P.deviceLosses(r, specs), names = Object.keys(loss);
    powerOut.append(table(rows, { 'data-cr-table': 'power' }));
    for (const m of tprob) powerOut.append(h('p', { class: 'cr-warn', text: m }));
    if (names.length) {
      const lr = [{ head: true, cells: [t('circuit.power.device'), t('circuit.power.cond'), t('circuit.power.sw'), t('circuit.power.total'), t('circuit.power.tj')] }]; let total = 0;
      for (const n of names) { const q = loss[n]; total += q.total; lr.push({ attrs: { 'data-cr-loss': n }, cells: [n, eng(q.conduction, 'W'), eng(q.switching, 'W'), eng(q.total, 'W'), thermal ? fx(q.tj, 4) + ' °C' + (q.tjPeak !== undefined ? ' (' + t('circuit.power.peak') + ' ' + fx(q.tjPeak, 4) + ')' : '') : '–'] }); }
      const pout = P.rms(r.t, vo) ** 2 / v.r;
      powerOut.append(h('h4', { class: 'cr-sub', text: t('circuit.power.losses') }), table(lr, { 'data-cr-table': 'loss' }), note('circuit.power.eff', { loss: eng(total, 'W'), eff: fx(100 * pout / (pout + total), 4) }), note('circuit.power.lossnote'));
    }
    powerOut.append(lineChart(doc, { x: r.t, series: [{ name: t('circuit.power.r.vout'), y: vo }], xlabel: t('res.time'), ylabel: t('res.volts'), label: t('circuit.power.chart.v'), height: 170 }));
    if (il) powerOut.append(lineChart(doc, { x: r.t, series: [{ name: t('circuit.power.r.il'), y: il }], xlabel: t('res.time'), ylabel: t('res.amps'), label: t('circuit.power.chart.i'), height: 170 }));
    powerOut.append(note('circuit.power.done', { cycles: r.cycles, events: r.events.length, ms: Date.now() - t0, how: t(r.converged ? 'circuit.power.conv.yes' : 'circuit.power.conv.no') }, r.converged ? 'cr-note' : 'cr-warn'), note('circuit.power.model', { ron: eng(v.ron, 'Ω'), roff: eng(v.roff, 'Ω') }), note('circuit.aid'));
    powerLast = { run: r, loss, vout: voMean, ideal, dcm, ripple: P.ripple(vo) };
    return powerLast;
  };
  const power = fold('power', [
    note('circuit.power.intro'),
    h('div', { class: 'cr-grid' }, ['kind', 'vin', 'fline', 'l', 'c', 'r', 'f', 'duty', 'vf', 'ron', 'roff'].map((k) => pf[k].el)),
    h('h4', { class: 'cr-sub', text: t('circuit.power.tables') }), note('circuit.power.tablehelp'), note('circuit.power.tablewarn', null, 'cr-warn'),
    h('div', { class: 'cr-grid' }, ['scond', 'seon', 'seoff', 'dcond', 'derr', 'vref', 'tamb', 'thermal'].map((k) => pf[k].el)),
    h('div', { class: 'cr-row' }, [btn('circuit.power.run', runPower, { 'data-cr-power-act': 'run', class: 'cr-btn is-primary' })]),
    powerOut,
  ]);
  showFor();

  // ------------------------------------------------------------------------------------------------ IBIS buffer file
  let ibisFile = null, ibisLast = null;
  const ibisOut = h('div', { class: 'cr-results', 'data-cr-out': 'ibis', 'aria-live': 'polite' }), ibisInfo = h('p', { class: 'cr-note', 'data-cr-ibis-info': '1' });
  const bf = {
    model: { inp: h('select', { id: 'cr-ibis-model', 'data-cr-ibis': 'model' }) },
    corner: field('ibis', 'corner', 'typ', { choices: ['typ', 'min', 'max'] }), edge: field('ibis', 'edge', 'rise', { choices: ['rise', 'fall'] }),
    z0: field('ibis', 'z0', '50', { unit: 'Ω' }), td: field('ibis', 'td', '1n', { unit: 's' }), rs: field('ibis', 'rs', '0', { unit: 'Ω' }),
    cload: field('ibis', 'cload', '3p', { unit: 'F' }), rload: field('ibis', 'rload', '', { unit: 'Ω' }), vinh: field('ibis', 'vinh', '2.0', { unit: 'V' }), vinl: field('ibis', 'vinl', '0.8', { unit: 'V' }),
  };
  bf.model.el = h('label', { class: 'cr-f', for: 'cr-ibis-model' }, [h('span', { text: t('circuit.ibis.f.model') }), bf.model.inp]);
  const loadIbis = (text, name) => {
    ibisOut.textContent = ''; ibisLast = null;
    const f = IB.parseIbis(text); ibisFile = f;
    const drivers = Object.values(f.models).filter((m) => m.pulldown.length || m.pullup.length);
    bf.model.inp.replaceChildren(...drivers.map((m) => h('option', { value: m.name, text: m.name + (m.type ? ' (' + m.type + ')' : '') })));
    ibisInfo.textContent = t('circuit.ibis.read', { name: name || f.fileName || '', version: f.version || '?', components: f.components.length, models: Object.keys(f.models).length, drivers: drivers.length, skipped: Object.values(f.skipped).reduce((s, n) => s + n, 0) });
    for (const p of f.problems.slice(0, 6)) ibisOut.append(h('p', { class: 'cr-warn', text: p }));
    const sk = Object.keys(f.skipped); if (sk.length) ibisOut.append(note('circuit.ibis.skipped', { list: sk.slice(0, 12).map((k) => '[' + k + ']').join(' ') }));
    return f;
  };
  const runIbis = () => {
    ibisOut.textContent = ''; ibisLast = null;
    if (!ibisFile) { ibisOut.append(note('circuit.ibis.nofile', null, 'cr-warn')); return null; }
    const m = ibisFile.models[bf.model.inp.value];
    if (!m) { ibisOut.append(note('circuit.ibis.nomodel', null, 'cr-warn')); return null; }
    const z0 = bf.z0.num(), td = bf.td.num(), rs = bf.rs.num() || 0, cl = bf.cload.num() || 0, rl = bf.rload.inp.value.trim() === '' ? Infinity : bf.rload.num();
    if (!(z0 > 0) || !(td > 0) || !(rs >= 0) || !(cl >= 0) || !(rl > 0)) { ibisOut.append(note('circuit.ibis.bad', null, 'cr-warn')); return null; }
    const vinh = bf.vinh.num(), vinl = bf.vinl.num();
    const r = IB.lineCheck({ ...m, vinh: Number.isFinite(vinh) ? vinh : m.vinh, vinl: Number.isFinite(vinl) ? vinl : m.vinl }, { z0, td, rSeries: rs, cLoad: cl, rLoad: rl, corner: bf.corner.inp.value, edge: bf.edge.inp.value, steps: 60 });
    if (!r.ok) { ibisOut.append(note('circuit.ibis.note.' + r.notes[0], null, 'cr-warn')); return null; }
    const rows = [{ head: true, cells: [t('circuit.power.quantity'), t('circuit.power.value')] }], add = (k, text) => rows.push({ attrs: { 'data-cr-ibis-row': k }, cells: [t('circuit.ibis.r.' + k), text] });
    add('rdriver', eng(r.rDriver, 'Ω')); add('ramp', eng(r.ramp, 's')); add('launch', eng(r.launch, 'V')); add('final', eng(r.vEnd, 'V'));
    add('overshoot', eng(r.overshoot, 'V')); add('undershoot', eng(r.undershoot, 'V')); add('ringback', eng(r.ringback, 'V'));
    add('threshold', r.thresholdTime === null ? t('circuit.ibis.never') : eng(r.thresholdTime, 's')); add('crossings', String(r.crossings)); add('rseries', eng(r.rSeriesSuggested, 'Ω'));
    ibisOut.append(table(rows, { 'data-cr-table': 'ibis' }));
    for (const n of r.notes) ibisOut.append(note('circuit.ibis.note.' + n, null, n === 'nothreshold' || n === 'noramp' ? 'cr-note' : 'cr-warn'));
    if (!r.notes.some((n) => ['longline', 'recross', 'overshoot'].includes(n))) ibisOut.append(note('circuit.ibis.clean'));
    ibisOut.append(lineChart(doc, { x: r.t, series: [{ name: t('circuit.ibis.driver'), y: r.vDriver }, { name: t('circuit.ibis.receiver'), y: r.vReceiver }], xlabel: t('res.time'), ylabel: t('res.volts'), label: t('circuit.ibis.chart') }), note('circuit.ibis.method'), note('circuit.aid'));
    ibisLast = r; return r;
  };
  const ibis = fold('ibis', [
    note('circuit.ibis.intro'),
    h('div', { class: 'cr-row' }, [
      btn('circuit.ibis.open', () => pickFile('.ibs,.txt', LIMITS.ibisBytes, (text, f) => { if (text === null) { ibisOut.textContent = ''; ibisOut.append(note('circuit.toobig', null, 'cr-warn')); } else loadIbis(text, f.name); }), { 'data-cr-ibis-act': 'open' }),
      btn('circuit.ibis.example', () => loadIbis(IB.EXAMPLE_IBIS, 'example.ibs'), { 'data-cr-ibis-act': 'example' }),
    ]),
    ibisInfo,
    h('div', { class: 'cr-grid' }, ['model', 'corner', 'edge', 'z0', 'td', 'rs', 'cload', 'rload', 'vinh', 'vinl'].map((k) => bf[k].el)),
    h('div', { class: 'cr-row' }, [btn('circuit.ibis.run', runIbis, { 'data-cr-ibis-act': 'run', class: 'cr-btn is-primary' })]),
    ibisOut,
  ]);

  const el = h('div', { class: 'cr-tools', 'data-cr-tools': '1' }, [spice, power, ibis]);
  return { el, spice: { run: runSpice, set: setSpice, get: () => spiceText.value, last: () => spiceLast }, power: { run: runPower, last: () => powerLast }, ibis: { load: loadIbis, run: runIbis, last: () => ibisLast, file: () => ibisFile } };
}
