/* SPDX-License-Identifier: Apache-2.0 */
/**
 * panel.js: the OpenModelica link palette (FX.761). Three folds:
 *   1. Save and open (a browser and Studio): "Save as Modelica", "Open a result file" with the comparison against our engine and the largest differences.
 *   2. Run on OpenModelica (Studio): our own copy of OpenModelica (which one is in use, the version this add-on was tested with, Get / Update / Remove, FX.771),
 *      Check OpenModelica, Run on OpenModelica, Stop, Export FMU, the log, "Watch it on the drawing".
 *   3. Run a Modelica file (Studio): a file of the person's own, its model name, a plain results view.
 * The circuit comes from the Fluid power add-on (globalThis.ccFluidPower); results go into its Results palette, labeled with their source. Without it the buttons that need
 * the drawing are off and a message with a button says how to add it. In a browser the Studio buttons are off with one sentence.
 */
import { h, icon, tip } from './dom.js';
import { plot, COLORS, short } from './plot.js';
import { saveModelica, readResultFile, differences, defaultKeys, modelVariables, problemLines, DEFAULT_NAME, EVENT_WINDOW } from '../core/link.js';
import { runCircuit, exportFmu, runModelicaFile, probe } from '../core/studio.js';
import { pinStatus, pinGet, pinRemove, pinAllowed, pinInfo, platformKeyOf } from '../core/pin.js';

const LIBRARY_PAGE = '/library/addons/fluidpower';
const FMU_TYPES = [['me', 'modelicalink.fmu.me'], ['cs', 'modelicalink.fmu.cs'], ['me_cs', 'modelicalink.fmu.both']];

export function mountPanel(ctx) {
  const { host, t } = ctx;
  const store = ctx.storage;
  const get = (k, d) => { try { const v = store && store.get(k); return v === null || v === undefined ? d : v; } catch { return d; } };
  const put = (k, v) => { try { store && store.set(k, v); } catch { /* none */ } };
  const st = {
    name: get('name', DEFAULT_NAME), programPath: get('programPath', ''), fmuType: get('fmuType', 'me'), compare: get('compare', true) !== false,
    prefer: get('prefer', 'ours') === 'own' ? 'own' : 'ours',
    copy: { rec: null, info: null, pinText: null, confirming: false, autoFor: null, note: '', bad: false },
    busy: false, abort: null, log: '', diff: null, runInfo: '', ours: null, circuit: null,
    own: { files: {}, main: '', className: get('own.className', ''), stopTime: get('own.stopTime', '10'), result: null, filter: '', sel: [], info: '' },
  };
  const root = h('div', { class: 'ml-pal', 'data-ml-pal': 'link' });
  const el = {};
  let seenFp = !!host.fluid(), seenBridge = !!host.bridge();

  // ---------------------------------------------------------------- small pieces
  const btn = (key, onClick, { primary = false, ic = '', act = '', tipKey = '', disabled = false } = {}) => {
    const b = h('button', { type: 'button', class: 'ml-btn ' + (primary ? 'is-primary btn-plot btn-xs-cc' : 'btn-line btn-xs-cc'), 'data-ml-act': act || key, disabled }, [ic ? icon(ic) : null, h('span', { text: (ic ? ' ' : '') + t(key) })]);
    if (tipKey) tip(b, t(tipKey));
    b.addEventListener('click', onClick);
    return b;
  };
  const fold = (key, label, kids, open) => {
    const d = h('details', { class: 'ml-fold', 'data-ml-fold': key }, [h('summary', {}, [h('span', { text: label }), icon('chevron-right')]), h('div', { class: 'ml-foldbody' }, kids)]);
    const saved = get('fold.' + key, undefined); d.open = saved === undefined ? !!open : !!saved;
    d.addEventListener('toggle', () => put('fold.' + key, d.open));
    return d;
  };
  const note = (text, cls = '', attr = {}) => h('p', { class: 'ml-note ' + cls, ...attr, text });
  const say = (slot, text, bad = false) => { const n = el[slot]; if (n) { n.textContent = text; n.className = 'ml-status' + (bad ? ' ml-err' : ''); } };
  const probList = (list) => {
    const ul = h('ul', { class: 'ml-list', 'data-ml-problems': '1' });
    for (const p of problemLines(list).slice(0, 30)) ul.append(h('li', { class: 'is-' + p.severity }, [icon(p.severity === 'error' ? 'x-octagon' : 'exclamation-triangle'), h('span', { text: ' ' + p.text })]));
    return ul;
  };
  const showProblems = (slot, list) => { const n = el[slot]; if (!n) return; n.textContent = ''; if (list && list.length) n.append(probList(list)); };
  const stepFmt = (v, k) => short(v / (k || 1));

  // ---------------------------------------------------------------- the drawing and our engine
  const readDrawing = () => {
    const fp = host.fluid();
    if (!fp) return null;
    try { const rd = fp.readCircuitFromDrawing(ctx.api); return rd; } catch (e) { host.log('read circuit', e); return null; }   // i18n-ignore: developer log
  };
  const unitFor = (unit) => { const fp = host.fluid(); try { const sys = fp && fp.ctx && fp.ctx.system ? fp.ctx.system() : 'si'; const u = fp && fp.units && fp.units.seriesUnit ? fp.units.seriesUnit(unit, sys) : null; return u && u.k ? u : { k: 1, label: unit }; } catch { return { k: 1, label: unit }; } };
  /** our own result for the drawing: the one in the Results palette, else run the engine (in Fluid power's worker) and put it there */
  async function oursFor(circuit) {
    const fp = host.fluid();
    try { const s = fp && fp.ctx && fp.ctx.store; const have = s && s.get('ours'); if (have && have.ok && !have.stale) return have; } catch { /* none */ }
    const out = await fp.run(circuit, {});
    if (!out || !out.ok || !out.result) return null;
    fp.showResult(ctx.api, out.result, { source: t('modelicalink.fluidpower'), label: t('modelicalink.ours'), id: 'ours' });
    try { const s = fp.ctx && fp.ctx.store; const have = s && s.get('ours'); if (have) return have; } catch { /* none */ }
    return out.result;
  }
  function putResult(result, circuit, label, source) {
    const fp = host.fluid();
    fp.showResult(ctx.api, result, { source, label, id: 'openmodelica' });
    try { const s = fp.ctx && fp.ctx.store; if (s && s.setDefault) s.setDefault(defaultKeys(circuit, result)); } catch { /* the Results palette picks its own */ }
  }
  async function compareWithOurs(circuit, result) {
    st.diff = null;
    if (!st.compare || !circuit || !circuit.parts.length) { renderDiff(); return; }
    say('status1', t('modelicalink.cmp.running'));
    let ours = null;
    try { ours = await oursFor(circuit); } catch (e) { host.log('our engine', e); }   // i18n-ignore: developer log
    if (!ours) { st.diff = { none: true }; renderDiff(); return; }
    st.diff = differences(ours, result, { win: EVENT_WINDOW });
    renderDiff();
  }
  function renderDiff() {
    const box = el.diff; if (!box) return;
    box.textContent = '';
    const d = st.diff;
    if (!d) return;
    if (d.none) { box.append(note(t('modelicalink.cmp.noours'), 'ml-warn')); return; }
    if (!d.rows.length) { box.append(note(t('modelicalink.cmp.nocommon'), 'ml-warn', { 'data-ml-nocommon': '1' })); return; }
    box.append(h('p', { class: 'ml-note', text: t('modelicalink.cmp.title') }));
    const head = h('tr', {}, ['series', 'unit', 'diff', 'rel', 'at'].map((k) => h('th', { text: t('modelicalink.cmp.col.' + k) })));
    const body = h('tbody');
    for (const r of d.rows.slice(0, 14)) {
      const u = unitFor(r.unit);
      body.append(h('tr', { 'data-ml-diffrow': r.key }, [h('td', { text: r.key }), h('td', { text: u.label || '' }), h('td', { text: stepFmt(r.abs, u.k), 'data-ml-diff': r.key }), h('td', { text: (100 * r.rel).toPrecision(2) + ' %', 'data-ml-rel': r.key }), h('td', { text: short(r.at) })]));
    }
    box.append(h('div', { class: 'ml-scroll' }, [h('table', { class: 'ml-tbl', 'data-ml-diffs': '1' }, [h('thead', {}, [head]), body])]));
    box.append(note(t('modelicalink.cmp.note', { win: Math.round(d.win * 1000), skipped: d.skipped, n: d.common.length }), '', { 'data-ml-cmpnote': '1' }));
    if (d.onlyOurs.length) box.append(note(t('modelicalink.cmp.onlyours', { n: d.onlyOurs.length, list: d.onlyOurs.slice(0, 6).join(', ') }), 'ml-warn'));
  }

  // ---------------------------------------------------------------- 1. save and open
  async function doSave() {
    if (!host.fluid()) { say('status1', t('modelicalink.need.fluid'), true); return; }
    const rd = readDrawing();
    if (!rd || !rd.circuit.parts.length) { say('status1', t('modelicalink.empty'), true); showProblems('probs1', rd ? rd.problems : []); return; }
    const out = saveModelica(rd.circuit, { name: st.name });
    showProblems('probs1', [...(rd.problems || []), ...out.problems]);
    if (!out.nameOk) { say('status1', t('modelicalink.name.bad'), true); return; }
    if (!out.ok) { say('status1', t('modelicalink.save.refused', { n: out.problems.filter((p) => p.severity === 'error').length }), true); return; }
    host.download(out.fileName, out.text, 'text/plain');
    say('status1', t('modelicalink.save.done', { file: out.fileName, n: rd.circuit.parts.length }));
  }
  async function openResultFile(file) {
    if (!file) return;
    if (!host.fluid()) { say('status1', t('modelicalink.need.fluid'), true); return; }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const rd = readDrawing();
    const circuit = rd && rd.circuit.parts.length ? rd.circuit : null;
    const saved = circuit ? saveModelica(circuit, { name: st.name }) : null;
    const r = readResultFile(file.name, bytes, saved && saved.ok ? saved.map : null);
    showProblems('probs1', r.problems);
    if (!r.ok) { say('status1', t('modelicalink.open.failed', { file: file.name }), true); return; }
    putResult(r.result, circuit, t('modelicalink.label'), t('modelicalink.label'));
    st.last = r.result;
    say('status1', t('modelicalink.open.done', { file: file.name, kind: r.kind.toUpperCase(), n: Object.keys(r.result.series).length, m: r.result.t.length }));
    await compareWithOurs(circuit, r.result);
    say('status1', t('modelicalink.open.done', { file: file.name, kind: r.kind.toUpperCase(), n: Object.keys(r.result.series).length, m: r.result.t.length }));
  }

  // ---------------------------------------------------------------- 2. run on OpenModelica
  const scriptCache = { bytes: null };
  async function script() {
    if (!scriptCache.bytes) { const r = await fetch(host.url('engine/cc-openmodelica-run.mjs')); if (!r.ok) throw new Error('engine/cc-openmodelica-run.mjs'); scriptCache.bytes = new Uint8Array(await r.arrayBuffer()); }
    return scriptCache.bytes;
  }
  const busy = (on, slot) => {
    st.busy = on; st.abort = on ? new AbortController() : null;
    for (const b of root.querySelectorAll('[data-ml-studio]')) b.disabled = on || !host.bridge() || (b.hasAttribute('data-ml-needfp') && !host.fluid());
    if (el.stop2) el.stop2.disabled = !on; if (el.stop3) el.stop3.disabled = !on;
    if (!on && el.bar) el.bar.firstChild.style.width = '0';
    void slot;
  };
  const progress = (slot) => (p) => { if (el.bar && slot === 'status2') el.bar.firstChild.style.width = Math.round(100 * p) + '%'; if (el.bar3 && slot === 'status3') el.bar3.firstChild.style.width = Math.round(100 * p) + '%'; };
  const tooLong = (ms) => (ms / 1000).toFixed(ms < 10000 ? 1 : 0);
  const failText = (r) => {
    const code = r.code || (r.record && r.record.code) || '';
    if (code === 'openmodelica_not_found') return t('modelicalink.run.notfound');
    if (['studio_only', 'no_node', 'cancelled', 'not_allowed', 'bridge', 'unavailable'].includes(code)) return t('modelicalink.run.code.' + code);
    return t('modelicalink.run.failed', { why: (r.problems && r.problems[0] && r.problems[0].text) || code || '' });
  };
  async function guard() {
    if (!host.bridge()) { say('status2', t('modelicalink.studio.only'), true); return null; }
    if (st.busy) return null;
    try { return await script(); } catch { say('status2', t('modelicalink.run.noscript'), true); return null; }
  }
  const setLog = (text) => { st.log = String(text || ''); if (el.log) el.log.textContent = st.log.length > 40000 ? '...\n' + st.log.slice(-40000) : st.log; if (el.logfold && st.log) el.logfold.hidden = false; };
  async function doProbe() {
    const bytes = await guard(); if (!bytes) return;
    busy(true); say('status2', t('modelicalink.probe.running'));
    const r = await probe({ bridge: host.bridge(), script: bytes, programPath: st.programPath, prefer: st.prefer, signal: st.abort.signal, onProgress: progress('status2') });
    busy(false);
    if (r.found && r.ok) { st.runInfo = t('modelicalink.probe.found', { version: r.version || '?', program: r.program, source: t('modelicalink.source.' + (r.source || 'path')) }); say('status2', st.runInfo); }
    else if (r.found) say('status2', t('modelicalink.probe.broken', { program: r.program }), true);
    else say('status2', r.message || failText(r), true);
  }
  async function doChoose() {
    const b = host.bridge();
    if (!b) { say('status2', t('modelicalink.studio.only'), true); return; }
    let p = null;
    try { p = await b.addonPick({ addon: 'modelicalink', name: t('modelicalink.name'), programs: ['omc'], script: 'engine/cc-openmodelica-run.mjs', args: ['{script}', '{job}'] }); } catch { p = null; }
    const path = typeof p === 'string' ? p : p && (p.path || p.program) ? (p.path || p.program) : '';
    if (path) { st.programPath = path; put('programPath', path); if (el.path) el.path.value = path; say('status2', t('modelicalink.choose.done', { path })); } else say('status2', t('modelicalink.choose.none'), true);
  }
  async function doRun() {
    const bytes = await guard(); if (!bytes) return;
    const rd = readDrawing();
    if (!rd || !rd.circuit.parts.length) { say('status2', t('modelicalink.empty'), true); return; }
    busy(true); setLog(''); showProblems('probs2', []); say('status2', t('modelicalink.run.running'));
    const r = await runCircuit({ bridge: host.bridge(), script: bytes, circuit: rd.circuit, programPath: st.programPath, name: st.name, signal: st.abort.signal, onProgress: progress('status2') });
    busy(false);
    setLog(r.log || (r.record && r.record.errors ? r.record.errors.join('\n') : ''));
    showProblems('probs2', (r.problems || []).filter((p) => p.code !== 'read.nothing'));
    if (!r.ok || !r.result) { say('status2', failText(r), true); return; }
    const rec = r.record || {};
    st.runInfo = t('modelicalink.run.done', { version: rec.programVersion || '?', s: tooLong(r.ms), n: Object.keys(r.result.series).length });
    putResult(r.result, rd.circuit, t('modelicalink.label'), t('modelicalink.label') + (rec.programVersion ? ' ' + rec.programVersion : ''));
    st.last = r.result;
    say('status2', st.runInfo);
    el.watch && (el.watch.hidden = false);
    await compareWithOurs(rd.circuit, r.result);
    say('status2', st.runInfo);
  }
  async function doFmu() {
    const bytes = await guard(); if (!bytes) return;
    const rd = readDrawing();
    if (!rd || !rd.circuit.parts.length) { say('status2', t('modelicalink.empty'), true); return; }
    busy(true); setLog(''); say('status2', t('modelicalink.fmu.running'));
    const r = await exportFmu({ bridge: host.bridge(), script: bytes, circuit: rd.circuit, fmuType: st.fmuType, programPath: st.programPath, name: st.name, signal: st.abort.signal, onProgress: progress('status2') });
    busy(false);
    setLog(r.log || '');
    showProblems('probs2', (r.problems || []).filter((p) => p.code !== 'read.nothing'));
    if (!r.ok || !r.fmu) { say('status2', r.code === 'omc_failed' || (r.record && r.record.code === 'omc_failed') ? t('modelicalink.fmu.failed') : failText(r), true); return; }
    const fmuName = st.name + '.fmu';
    host.download(fmuName, r.fmu.bytes, 'application/octet-stream');
    say('status2', t('modelicalink.fmu.done', { file: fmuName, kb: Math.max(1, Math.round(r.fmu.bytes.length / 1024)) }));
  }
  function doWatch() {
    const fp = host.fluid(); if (!fp) return;
    try {
      const c = fp.ctx; c.liveFrom = 'openmodelica';
      if (c.live && c.live.state().on) c.live.stop();
      c.cmd('FPLIVE');
      say('status2', t('modelicalink.watch.on'));
    } catch (e) { host.log('watch', e); say('status2', t('modelicalink.watch.failed'), true); }   // i18n-ignore: developer log
  }

  // ---------------------------------------------------------------- our own copy of OpenModelica (FX.771)
  const kept = { files: null };
  async function ownFiles() {
    if (kept.files) return kept.files;
    const f = async (p) => { const r = await fetch(host.url(p)); if (!r.ok) throw new Error(p); return new Uint8Array(await r.arrayBuffer()); };
    const [g, r, pin] = await Promise.all([f('engine/cc-openmodelica-get.mjs'), f('engine/cc-openmodelica-run.mjs'), f('engine/openmodelica-pin.json')]);
    kept.files = { get: g, run: r, pin };
    return kept.files;
  }
  const hr = (b) => (b >= 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');
  const hostsText = (list) => (list.length > 1 ? list.slice(0, -1).join(', ') + ' ' + t('modelicalink.copy.and') + ' ' + list[list.length - 1] : list[0] || '');
  /** the pin of this computer, for the words on the buttons: from the run's status when there is one, else the platform Studio names, else only the tested version */
  const pinNow = () => {
    const c = st.copy;
    if (!c.pinText) return null;
    const key = (c.rec && c.rec.platform) || platformKeyOf(globalThis);
    const info = key ? pinInfo(c.pinText, key) : null;
    return { info: info && info.ok ? info : null, tested: (() => { try { return JSON.parse(c.pinText).testedWith || ''; } catch { return ''; } })(), pin: (() => { try { return JSON.parse(c.pinText); } catch { return null; } })() };
  };
  async function loadPin() {
    if (st.copy.pinText) return;
    try { const r = await fetch(host.url('engine/openmodelica-pin.json')); if (r.ok) { st.copy.pinText = await r.text(); renderCopy(); } } catch { /* the block says what it can without it */ }
  }
  function copyLines() {
    const c = st.copy, rec = c.rec, p = pinNow(), out = [];
    const tested = (p && p.info && p.info.version) || (p && p.tested) || '';
    if (tested) out.push(['tested', t('modelicalink.copy.tested', { version: p && p.tested ? p.tested : tested })]);
    if (p && p.info && p.info.versionNote) out.push(['pinnote', p.info.versionNote]);
    if (!rec) { out.push(['state', t(host.bridge() ? 'modelicalink.copy.unknown' : 'modelicalink.copy.browser')]); return out; }
    if (!rec.supported) { out.push(['state', rec.message || t('modelicalink.copy.unsupported')]); return out; }
    const m = rec.managed || {};
    if (!m.present) out.push(['state', t('modelicalink.copy.none')]);
    else if (!m.complete) out.push(['state', t('modelicalink.copy.broken')]);
    else if (m.kind === 'installer') out.push(['state', t('modelicalink.copy.installer', { version: m.version, path: m.installer || '' })]);
    else if (m.matchesPin) out.push(['state', t('modelicalink.copy.current', { version: m.version })]);
    else if (m.older) out.push(['state', t('modelicalink.copy.older', { version: m.version, pin: rec.pin.version })]);
    else out.push(['state', t('modelicalink.copy.differs', { version: m.version })]);
    if (rec.needs && rec.needs.missing && rec.needs.missing.length) out.push(['needs', t('modelicalink.copy.needs', { list: rec.needs.missing.join(', ') })]);
    return out;
  }
  function renderCopy() {
    const box = el.copy; if (!box) return;
    box.textContent = '';
    const c = st.copy, rec = c.rec, inStudio = !!host.bridge(), p = pinNow();
    box.append(h('strong', { text: t('modelicalink.copy.title') }));
    for (const [k, text] of copyLines()) box.append(note(text, k === 'needs' ? 'ml-warn' : '', { 'data-ml-copy-line': k }));
    const m = (rec && rec.managed) || {}, info = (p && p.info) || null;
    const off = !inStudio || st.busy;
    const mkBtn = (key, vars, onClick, o = {}) => { const b = btn(key, onClick, { ...o, disabled: off || o.disabled }); b.setAttribute('data-ml-studio', '1'); if (vars) b.lastChild.textContent = ' ' + t(key, vars); return b; };
    const row = h('div', { class: 'ml-row' });
    const ver = (rec && rec.pin && rec.pin.version) || (info && info.version) || (p && p.tested) || '';
    const canGet = !rec || (rec.supported && !(m.complete && m.matchesPin));
    if (canGet && !(rec && !rec.supported)) {
      const update = !!(rec && m.complete && m.older);
      row.append(mkBtn(update ? 'modelicalink.copy.update' : 'modelicalink.copy.get', { version: ver }, () => { c.confirming = true; renderCopy(); }, { primary: true, ic: 'cloud-arrow-down', act: update ? 'copy-update' : 'copy-get' }));
    }
    if (rec && m.present) row.append(mkBtn('modelicalink.copy.remove', null, doRemove, { ic: 'trash', act: 'copy-remove' }));
    if (!rec) row.append(mkBtn('modelicalink.copy.look', null, () => doCopyStatus(), { ic: 'search', act: 'copy-look', tipKey: 'modelicalink.copy.look.tip' }));
    box.append(row);
    if (c.confirming && !st.busy) {
      const i2 = info;
      const lic = (p && p.pin && p.pin.licence) || {};
      const what = i2 ? t(i2.kind === 'installer' ? 'modelicalink.copy.confirm.installer' : 'modelicalink.copy.confirm.files', { size: hr(i2.bytes), n: i2.files, hosts: hostsText(i2.hosts), version: i2.version }) : t('modelicalink.copy.confirm.unknown');
      const link = h('button', { type: 'button', class: 'ml-btn btn-link-cc', 'data-ml-act': 'copy-licence' }, [icon('box-arrow-up-right'), h('span', { text: ' ' + t('modelicalink.copy.licence.link') })]);
      link.addEventListener('click', () => { if (lic.url) host.open(lic.url); });
      const go = btn('modelicalink.copy.go', doGet, { primary: true, ic: 'cloud-arrow-down', act: 'copy-go' });
      const no = btn('modelicalink.copy.cancel', () => { c.confirming = false; renderCopy(); }, { act: 'copy-cancel' });
      box.append(h('div', { class: 'ml-info', 'data-ml-copy-confirm': '1' }, [note(what), note(t('modelicalink.copy.licence.text', { name: lic.name || 'OpenModelica', url: lic.url || '' }), '', { 'data-ml-copy-licence': '1' }), h('div', { class: 'ml-row' }, [link]), note(t('modelicalink.copy.studio.asks')), h('div', { class: 'ml-row' }, [go, no])]));
    }
    // which one when both are there
    const sel = h('select', { class: 'field-cc ml-select', 'aria-label': t('modelicalink.copy.prefer'), 'data-ml-prefer': '1', disabled: !inStudio }, [h('option', { value: 'ours', text: t('modelicalink.copy.prefer.ours') }), h('option', { value: 'own', text: t('modelicalink.copy.prefer.own') })]);
    sel.value = st.prefer;
    sel.addEventListener('change', () => { st.prefer = sel.value === 'own' ? 'own' : 'ours'; put('prefer', st.prefer); });
    box.append(h('div', { class: 'ml-row' }, [h('span', { text: t('modelicalink.copy.prefer') }), sel]));
    if (c.note) box.append(note(c.note, c.bad ? 'ml-err' : '', { role: 'status', 'data-ml-copy-status': '1' }));
  }
  const copySay = (text, bad = false) => { st.copy.note = text; st.copy.bad = bad; renderCopy(); };
  const copyProgress = (p, lines) => { progress('status2')(p); const last = (lines || []).filter((l) => /^(downloading|checked|unpacking|the new copy)/.test(l)).slice(-1)[0]; const n = el.copy && el.copy.querySelector('[data-ml-copy-status]'); if (n) n.textContent = t('modelicalink.copy.progress', { pct: Math.round(100 * p), what: last || '' }); };
  const copyFail = (r) => {
    const rec = r.record || {};
    const code = r.code || rec.code || '';
    if (['studio_only', 'cancelled', 'not_allowed'].includes(code)) return t('modelicalink.copy.code.' + code);
    if (code === 'studio_old' || code === 'no_data_folder') return t('modelicalink.copy.code.studio_old');
    return t('modelicalink.copy.failed', { why: r.message || rec.message || code });
  };
  async function doCopyStatus() {
    const b = host.bridge(); if (!b) { copySay(t('modelicalink.studio.only'), true); return; }
    if (st.busy) return;
    let files; try { files = await ownFiles(); } catch { copySay(t('modelicalink.run.noscript'), true); return; }
    busy(true); st.copy.confirming = false; copySay(t('modelicalink.copy.looking'));
    const r = await pinStatus({ bridge: b, scripts: files, signal: st.abort.signal, onProgress: progress('status2') });
    busy(false);
    if (r.ok && r.record) { st.copy.rec = r.record; st.copy.note = ''; renderCopy(); } else copySay(copyFail(r), true);
  }
  async function doGet() {
    const b = host.bridge(); if (!b) { copySay(t('modelicalink.studio.only'), true); return; }
    if (st.busy) return;
    let files; try { files = await ownFiles(); } catch { copySay(t('modelicalink.run.noscript'), true); return; }
    if (!st.copy.rec) { st.copy.confirming = false; await doCopyStatus(); if (!st.copy.rec) return; st.copy.confirming = true; renderCopy(); return; }
    st.copy.confirming = false;
    busy(true); copySay(t('modelicalink.copy.progress', { pct: 0, what: '' }));
    const had = !!(st.copy.rec.managed && st.copy.rec.managed.complete);
    const r = await pinGet({ bridge: b, scripts: files, key: st.copy.rec.platform, signal: st.abort.signal, onProgress: copyProgress });
    busy(false);
    if (r.record && r.record.platform) st.copy.rec = r.record;
    if (!r.ok) { copySay(copyFail(r) + (had ? ' ' + t('modelicalink.copy.unchanged') : ''), true); return; }
    const m = (r.record && r.record.managed) || {};
    if (m.kind === 'installer') { copySay(t('modelicalink.copy.done.installer', { version: m.version, path: m.installer || '' })); return; }
    copySay(t('modelicalink.copy.done', { version: m.version || '' }));
    await doProbe();
    renderCopy();
  }
  async function doRemove() {
    const b = host.bridge(); if (!b || st.busy) return;
    let files; try { files = await ownFiles(); } catch { copySay(t('modelicalink.run.noscript'), true); return; }
    busy(true); copySay(t('modelicalink.copy.removing'));
    const r = await pinRemove({ bridge: b, scripts: files, signal: st.abort.signal });
    busy(false);
    if (!r.ok) { copySay(copyFail(r), true); return; }
    if (st.copy.rec) st.copy.rec = { ...st.copy.rec, managed: (r.record && r.record.managed) || { present: false, complete: false } };
    copySay(r.record.message || t('modelicalink.copy.removed'));
  }
  async function autoLook() {
    const b = host.bridge(); if (!b || st.copy.autoFor === b) return;
    st.copy.autoFor = b;
    const a = await pinAllowed(b);
    if (a.allowed && !st.busy) await doCopyStatus();   // only when Studio's first question was answered yes before: a look must not open a dialog by itself
  }

  // ---------------------------------------------------------------- 3. run a Modelica file
  const ownView = () => {
    const box = el.view; if (!box) return;
    box.textContent = '';
    const o = st.own;
    if (!o.result) return;
    const vars = modelVariables(o.result);
    const f = o.filter.toLowerCase();
    const shown = vars.filter((v) => !f || v.key.toLowerCase().includes(f)).slice(0, 300);
    const filter = h('input', { class: 'field-cc ml-input is-wide', type: 'search', value: o.filter, 'aria-label': t('modelicalink.own.filter'), placeholder: t('modelicalink.own.filter'), 'data-ml-filter': '1', autocomplete: 'off' });
    filter.addEventListener('change', () => { o.filter = filter.value; ownView(); });
    const list = h('div', { class: 'ml-scroll', 'data-ml-vars': '1' });
    for (const v of shown) {
      const cb = h('input', { type: 'checkbox', 'data-ml-var': v.key }); cb.checked = o.sel.includes(v.key);
      cb.addEventListener('change', () => { o.sel = cb.checked ? [...o.sel, v.key] : o.sel.filter((k) => k !== v.key); drawOwn(); });
      list.append(h('label', { class: 'ml-row' }, [cb, h('span', { text: v.key })]));
    }
    box.append(note(t('modelicalink.own.vars', { n: vars.length, m: o.result.t.length }), '', { 'data-ml-ownnote': '1' }), filter, list, h('div', { 'data-ml-ownplot': '1' }));
    el.ownplot = box.lastChild;
    drawOwn();
  };
  function drawOwn() {
    const o = st.own, box = el.ownplot; if (!box || !o.result) return;
    box.textContent = '';
    const keys = o.sel.filter((k) => o.result.series[k]).slice(0, 6);
    if (!keys.length) { box.append(note(t('modelicalink.own.pick'))); return; }
    const svg = plot({ series: keys.map((k, i) => ({ x: o.result.t, y: o.result.series[k], color: COLORS[i % COLORS.length] })), width: Math.round(root.clientWidth || 300) });
    svg.setAttribute('data-ml-chart', '1');
    const leg = h('ul', { class: 'ml-list' }, keys.map((k, i) => h('li', {}, [h('i', { style: 'display:inline-block;width:1.2em;border-top:2px solid ' + COLORS[i % COLORS.length] + ';vertical-align:middle;margin-right:.3em' }), h('span', { text: k })])));
    const vars = modelVariables(o.result).filter((v) => keys.includes(v.key));
    const tbl = h('table', { class: 'ml-tbl' }, [h('thead', {}, [h('tr', {}, ['series', 'last', 'min', 'max'].map((k) => h('th', { text: t('modelicalink.own.col.' + k) })))]), h('tbody', {}, vars.map((v) => h('tr', {}, [h('td', { text: v.key }), h('td', { text: short(v.last) }), h('td', { text: short(v.min) }), h('td', { text: short(v.max) })])))]);
    box.append(svg, leg, h('div', { class: 'ml-scroll' }, [tbl]));
  }
  async function pickOwn(files) {
    const o = st.own; o.files = {};
    for (const f of files) o.files[f.name] = await f.text();
    const names = Object.keys(o.files);
    o.main = names[0] || '';
    if (el.mainSel) { el.mainSel.textContent = ''; for (const n of names) el.mainSel.append(h('option', { value: n, text: n })); el.mainSel.value = o.main; }
    const m = /^\s*(?:(?:partial|encapsulated)\s+)*(?:model|block|class|package)\s+([A-Za-z_][A-Za-z0-9_]*)/m.exec(o.files[o.main] || '');
    if (m && !el.cls.value) { el.cls.value = m[1]; o.className = m[1]; put('own.className', m[1]); }
    say('status3', names.length ? t('modelicalink.own.picked', { n: names.length }) : t('modelicalink.own.none'));
  }
  async function doRunOwn() {
    const bytes = await guard2(); if (!bytes) return;
    const o = st.own;
    busy(true); say('status3', t('modelicalink.run.running')); showProblems('probs3', []);
    const r = await runModelicaFile({ bridge: host.bridge(), script: bytes, files: o.files, main: o.main, className: o.className, stopTime: o.stopTime, programPath: st.programPath, prefer: st.prefer, signal: st.abort.signal, onProgress: progress('status3') });
    busy(false);
    setLog(r.log || '');
    showProblems('probs3', (r.problems || []).filter((p) => p.code !== 'read.nothing'));
    if (!r.ok || !r.result) { say('status3', failText(r), true); return; }
    o.result = r.result;
    const keys = modelVariables(r.result).filter((v) => v.max > v.min).map((v) => v.key).slice(0, 3);
    o.sel = keys;
    say('status3', t('modelicalink.run.done', { version: (r.record && r.record.programVersion) || '?', s: tooLong(r.ms), n: Object.keys(r.result.series).length }));
    ownView();
  }
  async function guard2() {
    if (!host.bridge()) { say('status3', t('modelicalink.studio.only'), true); return null; }
    if (st.busy) return null;
    if (!st.own.main || !st.own.files[st.own.main]) { say('status3', t('modelicalink.own.none'), true); return null; }
    if (!st.own.className.trim()) { say('status3', t('modelicalink.own.needclass'), true); return null; }
    try { return await script(); } catch { say('status3', t('modelicalink.run.noscript'), true); return null; }
  }

  // ---------------------------------------------------------------- build
  function build() {
    root.textContent = '';
    const fp = host.fluid(), bridge = host.bridge();
    seenFp = !!fp; seenBridge = !!bridge;
    root.append(note(t('modelicalink.aid'), '', { 'data-ml-aid': '1' }));
    if (!fp) {
      const open = btn('modelicalink.need.button', () => host.open(LIBRARY_PAGE), { ic: 'box-arrow-up-right', act: 'need-fluid' });
      root.append(h('div', { class: 'ml-info', 'data-ml-needfluid': '1' }, [note(t('modelicalink.need.fluid')), h('div', { class: 'ml-row' }, [open])]));
    }
    const name = h('input', { class: 'field-cc ml-input', value: st.name, 'aria-label': t('modelicalink.name.label'), 'data-ml-name': '1', autocomplete: 'off', spellcheck: 'false' });
    name.addEventListener('change', () => { st.name = name.value.trim() || DEFAULT_NAME; name.value = st.name; put('name', st.name); });
    const file = h('input', { type: 'file', accept: '.csv,.mat,text/csv', hidden: '', 'data-ml-file': 'result' });
    file.addEventListener('change', async () => { const f = file.files && file.files[0]; file.value = ''; await openResultFile(f); });
    const cmp = h('input', { type: 'checkbox', 'data-ml-compare': '1' }); cmp.checked = st.compare;
    cmp.addEventListener('change', () => { st.compare = cmp.checked; put('compare', st.compare); });
    el.status1 = h('p', { class: 'ml-status', role: 'status', 'data-ml-status': '1' });
    el.probs1 = h('div', { 'data-ml-probs': '1' });
    el.diff = h('div', { 'data-ml-diffbox': '1' });
    const bSave = btn('modelicalink.save', doSave, { primary: true, ic: 'filetype-txt', act: 'save', tipKey: 'modelicalink.save.tip', disabled: !fp });
    const bOpen = btn('modelicalink.open', () => file.click(), { ic: 'folder2-open', act: 'open', tipKey: 'modelicalink.open.tip', disabled: !fp });
    root.append(fold('save', t('modelicalink.sec.save'), [
      note(t('modelicalink.save.intro')),
      h('div', { class: 'ml-grid' }, [h('label', { text: t('modelicalink.name.label') }), name]),
      h('div', { class: 'ml-row' }, [bSave, bOpen, file]),
      h('label', { class: 'ml-row' }, [cmp, h('span', { text: t('modelicalink.compare') })]),
      el.status1, el.probs1, el.diff,
    ], true));

    // ---- 2
    const needStudio = !bridge;
    const studioNote = needStudio ? note(t('modelicalink.studio.only'), 'ml-warn', { 'data-ml-studio-note': '1' }) : note(t('modelicalink.studio.on'), '', { 'data-ml-studio-note': '1' });
    const sb = (key, fn, o = {}) => { const b = btn(key, fn, { ...o, disabled: needStudio || o.disabled }); b.setAttribute('data-ml-studio', '1'); if (o.needfp) b.setAttribute('data-ml-needfp', '1'); if (!needStudio && o.needfp && !fp) b.disabled = true; return b; };
    el.path = h('input', { class: 'field-cc ml-input is-wide', value: st.programPath, 'aria-label': t('modelicalink.path.label'), placeholder: t('modelicalink.path.placeholder'), 'data-ml-path': '1', autocomplete: 'off', spellcheck: 'false', disabled: needStudio });
    el.path.addEventListener('change', () => { st.programPath = el.path.value.trim(); put('programPath', st.programPath); });
    el.stop2 = btn('modelicalink.stop', () => { st.abort && st.abort.abort(); }, { ic: 'stop-fill', act: 'stop', disabled: true });
    el.bar = h('div', { class: 'ml-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' }, [h('i')]);
    el.status2 = h('p', { class: 'ml-status', role: 'status', 'data-ml-status': '2' });
    el.probs2 = h('div', { 'data-ml-probs': '2' });
    el.log = h('pre', { class: 'ml-log', 'data-ml-log': '1', tabindex: '0' });
    el.logfold = fold('log', t('modelicalink.log'), [el.log], false); el.logfold.hidden = !st.log;
    el.watch = btn('modelicalink.watch', doWatch, { ic: 'film', act: 'watch', tipKey: 'modelicalink.watch.tip' }); el.watch.hidden = true;
    const fmuSel = h('select', { class: 'field-cc ml-select', 'aria-label': t('modelicalink.fmu.type'), 'data-ml-fmutype': '1', disabled: needStudio }, FMU_TYPES.map(([v, k]) => h('option', { value: v, text: t(k) })));
    fmuSel.value = FMU_TYPES.some((x) => x[0] === st.fmuType) ? st.fmuType : 'me';
    fmuSel.addEventListener('change', () => { st.fmuType = fmuSel.value; put('fmuType', st.fmuType); });
    el.copy = h('div', { class: 'ml-info', 'data-ml-copy': '1' });
    root.append(fold('run', t('modelicalink.sec.run'), [
      note(t('modelicalink.run.intro')), studioNote, el.copy,
      h('div', { class: 'ml-grid' }, [h('label', { text: t('modelicalink.path.label') }), el.path]),
      h('div', { class: 'ml-row' }, [sb('modelicalink.choose', doChoose, { ic: 'folder2-open', act: 'choose', tipKey: 'modelicalink.choose.tip' }), sb('modelicalink.probe', doProbe, { ic: 'search', act: 'probe', tipKey: 'modelicalink.probe.tip' })]),
      h('div', { class: 'ml-row' }, [sb('modelicalink.run', doRun, { primary: true, ic: 'play-fill', act: 'run', tipKey: 'modelicalink.run.tip', needfp: true }), el.stop2, el.bar]),
      h('div', { class: 'ml-row' }, [h('span', { text: t('modelicalink.fmu.type') }), fmuSel, sb('modelicalink.fmu', doFmu, { ic: 'box-seam', act: 'fmu', tipKey: 'modelicalink.fmu.tip', needfp: true })]),
      note(t('modelicalink.fmu.note')),
      el.status2, el.probs2, el.watch, el.logfold,
    ], false));

    // ---- 3
    const files = h('input', { type: 'file', accept: '.mo,text/plain', multiple: '', hidden: '', 'data-ml-file': 'own' });
    files.addEventListener('change', async () => { const list = [...(files.files || [])]; files.value = ''; await pickOwn(list); });
    el.mainSel = h('select', { class: 'field-cc ml-select', 'aria-label': t('modelicalink.own.main'), 'data-ml-main': '1', disabled: needStudio });
    el.mainSel.addEventListener('change', () => { st.own.main = el.mainSel.value; });
    el.cls = h('input', { class: 'field-cc ml-input', value: st.own.className, 'aria-label': t('modelicalink.own.class'), placeholder: 'Package.Model', 'data-ml-class': '1', autocomplete: 'off', spellcheck: 'false', disabled: needStudio });
    el.cls.addEventListener('change', () => { st.own.className = el.cls.value.trim(); put('own.className', st.own.className); });
    const stop = h('input', { class: 'field-cc ml-input', value: st.own.stopTime, 'aria-label': t('modelicalink.own.stop'), 'data-ml-stoptime': '1', inputmode: 'decimal', style: 'width:5.5em', disabled: needStudio });
    stop.addEventListener('change', () => { st.own.stopTime = stop.value.trim(); put('own.stopTime', st.own.stopTime); });
    el.stop3 = btn('modelicalink.stop', () => { st.abort && st.abort.abort(); }, { ic: 'stop-fill', act: 'stop3', disabled: true });
    el.bar3 = h('div', { class: 'ml-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' }, [h('i')]);
    el.status3 = h('p', { class: 'ml-status', role: 'status', 'data-ml-status': '3' });
    el.probs3 = h('div', { 'data-ml-probs': '3' });
    el.view = h('div', { 'data-ml-ownview': '1' });
    const pickBtn = sb('modelicalink.own.pick.button', () => files.click(), { ic: 'file-earmark-code', act: 'own-pick' });
    root.append(fold('own', t('modelicalink.sec.own'), [
      note(t('modelicalink.own.intro')),
      note(t('modelicalink.own.code'), 'ml-warn', { 'data-ml-codewarn': '1' }),
      needStudio ? note(t('modelicalink.studio.only'), 'ml-warn') : null,
      h('div', { class: 'ml-row' }, [pickBtn, files]),
      h('div', { class: 'ml-grid' }, [h('label', { text: t('modelicalink.own.main') }), el.mainSel, h('label', { text: t('modelicalink.own.class') }), el.cls, h('label', { text: t('modelicalink.own.stop') }), stop]),
      h('div', { class: 'ml-row' }, [sb('modelicalink.own.run', doRunOwn, { primary: true, ic: 'play-fill', act: 'own-run', tipKey: 'modelicalink.own.run.tip' }), el.stop3, el.bar3]),
      el.status3, el.probs3, el.view,
    ], false));
    // the Fluid power results are never the plain view's business; the first fold fills in again
    for (const n of Object.keys(st.own.files)) if (el.mainSel) el.mainSel.append(h('option', { value: n, text: n }));
    if (el.mainSel && st.own.main) el.mainSel.value = st.own.main;
    ownView(); renderDiff();
    renderCopy(); loadPin(); autoLook();
    root.append(note(t('modelicalink.licence'), '', { 'data-ml-licence': '1' }));
    if (st.busy) for (const b of root.querySelectorAll('[data-ml-studio]')) b.disabled = true;
  }
  build();
  // the Fluid power add-on may be added (or Studio's bridge may appear) after this palette was built
  const timer = setInterval(() => { if (st.busy) return; if (!!host.fluid() !== seenFp || !!host.bridge() !== seenBridge) build(); }, 1500);
  return { el: root, rebuild: build, state: st, dispose() { clearInterval(timer); if (st.abort) st.abort.abort(); }, actions: { save: doSave, openResultFile, run: doRun, fmu: doFmu, probe: doProbe, runOwn: doRunOwn, pickOwn, copy: { status: doCopyStatus, get: doGet, remove: doRemove, render: renderCopy } } };
}
