/* SPDX-License-Identifier: Apache-2.0 */
/**
 * panels.js — the Circuit Simulator's palettes around the MAIN drawing (0.12 CL.10). The circuit lives on the drawing (blocks CR_<TYPE>, wires on CR-WIRE);
 * every panel of the old add-on window is now a palette of its own, registered with api.ui.palette (a panel section where the layout has no palettes):
 *   parts      the part buttons by group, Wire, Net name, and the file actions (New, Example, Open, Save, Export netlist)
 *   pick       Pick a component, for the part selected in the drawing (writes VALUE and LIB / MPN / MAKER / PACKAGE)
 *   simulate   operating point, transient, AC (their fields), and the Live controls on the drawing
 *   results    the tables, scope and plotter charts of the last run
 *   checks     the rule check of the drawing's circuit; a row selects and zooms to its part
 *   learn      lessons and find-the-fault on the drawing
 *   tools      the engineering tools (SPICE netlist, converter, buffer file, loop gain, Monte Carlo …)
 *   partslist  the parts list of the drawing's circuit, to TakeoffCraft
 * and the Properties section for one selected circuit block (api.props.section). Ids are stable. Text sizes are the layout's (no font sizes here).
 */
import { PARTS, GROUPS, GRID } from './parts.js';
import { checkSheet } from './check.js';
import { runOp, runTran, runAc } from './sim.js';
import { toDeck } from './netlist.js';
import { exampleSheet } from './example.js';
import { renderResult } from './resultsui.js';
import { mountMeters } from './meterview.js';
import { eng } from './charts.js';
import { readDrawing, selectedPart, writeSymbolAttrs, propDefs, clearCircuit, boxOf } from './panelsdata.js';
import { holdsCircuit, extentsOf, placeSheet } from './filesdrawing.js';
import { activeFault } from './learncore.js';
import { mountPick } from './pickui.js';
import { mountLearn } from './learnui.js';
import { mountTools } from './tools.js';
import { mountTools2 } from './tools2.js';
import { mountTakeoff } from './takeoffout.js';
import { mountErc, ERC_CSS } from './ercui.js';

/** Layout only: the palettes take the layout's text size, so every older class that sets one is told to inherit it. */
export const PANELS_CSS = `
.cr-pal{display:flex;flex-direction:column;gap:.45rem;min-width:0}
.cr-pal.cr-pal :where(div,span,p,label,small,button,input,select,textarea,summary,td,th,caption,h3,h4,details,a){font-size:inherit}
.cr-pal [data-cr-single]>summary{display:none!important}
.cr-pal .cr-row{display:flex;flex-wrap:wrap;gap:.25rem;align-items:center}
.cr-pal .cr-chk{display:flex;flex-direction:column;gap:.15rem;margin:0;padding:0;list-style:none}
.cr-pal .cr-chk button{display:flex;gap:.4rem;align-items:flex-start;width:100%;text-align:left;border:0;background:none;color:inherit;padding:.15rem .25rem;border-radius:.2rem;cursor:pointer}
.cr-pal .cr-chk button:hover{background:rgba(37,99,235,.14)}
.cr-pal .cr-chk .bi{flex:none}
.cr-pal .cr-chk .is-error .bi{color:#dc2626}.cr-pal .cr-chk .is-warning .bi{color:#ca8a04}
.cr-pal input[type=range]{flex:1 1 6rem;min-width:5rem}
` + ERC_CSS;

const snap = (p) => ({ x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID });
export const PALETTES = [
  { id: 'parts', icon: 'bi-cpu', side: 'left' }, { id: 'pick', icon: 'bi-search', side: 'left' }, { id: 'simulate', icon: 'bi-play-circle', side: 'right' }, { id: 'results', icon: 'bi-table', side: 'right' },
  { id: 'checks', icon: 'bi-check2-square', side: 'right' }, { id: 'learn', icon: 'bi-mortarboard', side: 'left' }, { id: 'tools', icon: 'bi-tools', side: 'left' }, { id: 'partslist', icon: 'bi-list-check', side: 'right' },
  { id: 'erc', icon: 'bi-shield-check', side: 'right' },
];

export function mountPanels(api, { t, words, storage, base }) {
  const doc = document;
  const D = () => globalThis.ccCircuitDrawing;
  const h = (tag, attrs = {}, kids = []) => { const e = doc.createElement(tag); for (const k in attrs) { if (attrs[k] === false || attrs[k] === undefined) continue; if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); } e.append(...[].concat(kids).filter(Boolean)); return e; };
  const icon = (n) => h('i', { class: 'bi bi-' + n, 'aria-hidden': 'true' });   // i18n-ignore: icon class name
  const btn = (key, run, attrs = {}) => { const b = h('button', { type: 'button', class: 'cr-btn btn-line btn-xs-cc', text: t(key), ...attrs }); b.addEventListener('click', run); return b; };
  const cmd = (name) => { try { api.commands.run(name); } catch (e) { api.log('command ' + name, e); } };
  const download = (name, data, type) => {
    const url = URL.createObjectURL(new Blob([data], { type })), a = Object.assign(doc.createElement('a'), { href: url, download: name, hidden: true });
    doc.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const handles = {}, dead = [];

  // ---------------------------------------------------------------- the drawing, read when needed (kept until the drawing changes)
  let cache = null, dirty = true, selKey = '', edited = 0;
  const read = () => { if (dirty || !cache) { cache = readDrawing(api.doc); dirty = false; } return cache; };
  const sheet = () => read().sheet;
  const bus = new EventTarget();
  const ping = () => bus.dispatchEvent(new Event('click'));
  const zoomTo = (box) => { const host = window.cadcraft && window.cadcraft.doc === api.doc ? window.cadcraft.host : null; if (host && host.zoomWindow && box) host.zoomWindow({ x: box.x0, y: box.y0 }, { x: box.x1, y: box.y1 }); };
  const zoomAll = () => { const host = window.cadcraft && window.cadcraft.doc === api.doc ? window.cadcraft.host : null; if (host && host.zoomExtents) host.zoomExtents(); };
  const freeSpot = () => { const box = extentsOf(api.doc.space); return box ? snap({ x: box.x1 + 6 * GRID, y: box.y1 }) : { x: 0, y: 0 }; };
  const confirm = async (text, ok) => (typeof globalThis.ccConfirm === 'function' ? globalThis.ccConfirm(text, { ok }) : !globalThis.confirm || globalThis.confirm(text));

  // ---------------------------------------------------------------- Problems: the rule check of the circuit ON THE DRAWING
  let src = null;
  if (api.problems) {
    src = api.problems.source({ id: 'drawing-rules', kind: 'check', label: t('circuit.name') + ' · ' + t('circuit.rules') });
    dead.push(() => { try { src.dispose && src.dispose(); } catch { /* gone with the page */ } });
  }
  let rows = [];

  // ---------------------------------------------------------------- palette plumbing
  const makePalette = ({ id, icon: ic, side, body }) => {
    const title = t('circuit.pal.title.' + id), el0 = h('div', { class: 'cr-pal', 'data-cr-pal': id });
    const render = (el) => { el.append(el0); };
    let hd;
    if (typeof api.ui.palette === 'function') hd = api.ui.palette({ id, title, icon: ic, side, render });
    else { let sec = null; try { sec = api.ui.panelSection({ id, title, render: (b) => b.append(el0) }); } catch (e) { api.log('palette fallback', e); } hd = { el: el0, show() { try { sec && sec.show && sec.show(); } catch { /* none */ } }, hide() { }, remove() { try { sec && sec.remove && sec.remove(); } catch { /* none */ } } }; }   // i18n-ignore: developer log, not shown
    el0.append(...[].concat(body(el0)).filter(Boolean));
    handles[id] = hd;
    return hd;
  };

  // ================================================================ parts
  const partBtns = new Map();
  const paintParts = (st) => { for (const [type, b] of partBtns) { const on = !!st && st.type === type; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('is-many', on && st.many); } };
  const partsBody = () => {
    const files = h('div', { class: 'cr-row', 'data-cr-pal-files': '1' }, [
      btn('circuit.pal.file.new', async () => {
        const held = holdsCircuit(api.doc);
        if (held.holds && !(await confirm(t('circuit.pal.file.newask', { n: held.parts }), t('circuit.pal.file.new')))) return;
        const n = clearCircuit(api.doc); say(t('circuit.pal.file.cleared', { n }));
      }, { 'data-cr-pal-file': 'new', title: t('circuit.pal.file.new.tip') }),
      btn('circuit.pal.file.example', async () => {
        const held = holdsCircuit(api.doc);
        const r = placeSheet(api.doc, exampleSheet(), held.holds ? freeSpot() : { x: 0, y: 0 });
        say(r.messages.map((m) => t(m.key, m.vars || {})).join(' ') || t('circuit.draw.done.todrawing', r.info || {}));
        if (r.ok) zoomAll();
      }, { 'data-cr-pal-file': 'example', title: t('circuit.pal.file.example.tip') }),
      btn('circuit.pal.file.open', () => cmd('CROPEN'), { 'data-cr-pal-file': 'open', title: t('circuit.pal.file.open.tip') }),
      btn('circuit.pal.file.save', () => cmd('CRSAVE'), { 'data-cr-pal-file': 'save', title: t('circuit.pal.file.save.tip') }),
      btn('circuit.pal.file.deck', () => {
        const r = D().saveFrom('cir');
        if (r.ok) download(r.filename, r.text, r.mime);
        say(r.messages.map((m) => t(m.key, m.vars || {})).join(' '));
      }, { 'data-cr-pal-file': 'deck', title: t('circuit.pal.file.deck.tip') }),
    ]);
    const tools = h('div', { class: 'cr-row' }, [
      btn('circuit.pal.wire', () => cmd('CRWIRE'), { 'data-cr-pal-tool': 'wire', title: t('circuit.pal.wire.tip') }),
      btn('circuit.pal.route', () => cmd('CRROUTE'), { 'data-cr-pal-tool': 'route', title: t('circuit.pal.route.tip') }),
      btn('circuit.pal.reroute', () => cmd('CRREROUTE'), { 'data-cr-pal-tool': 'reroute', title: t('circuit.pal.reroute.tip') }),
      btn('circuit.pal.name', () => cmd('CRNAME'), { 'data-cr-pal-tool': 'name', title: t('circuit.pal.name.tip') }),
    ]);
    const groups = GROUPS.map((g) => {
      const kids = [];
      for (const [type] of Object.entries(PARTS)) {
        if (PARTS[type].group !== g) continue;
        const b = h('button', { type: 'button', class: 'cr-btn btn-line btn-xs-cc', 'aria-pressed': 'false', 'data-cr-pal-part': type, text: t('part.' + type), title: t('circuit.pal.part.tip', { part: t('part.' + type) }) });
        b.addEventListener('click', (e) => { const d = D(); if (d && d.parts) d.parts.start(type, { many: e.detail >= 2 }); });   // one click = one part; the second click of a double-click turns Keep placing on
        partBtns.set(type, b); kids.push(b);
      }
      const det = h('details', { class: 'cr-fold', 'data-cr-pal-group': g }, [h('summary', {}, [h('span', { text: t('group.' + g) })]), h('div', { class: 'cr-foldbody' }, [h('div', { class: 'cr-row' }, kids)])]);
      if (['passive', 'source', 'semi'].includes(g)) det.open = true;
      return det;
    });
    const stat = h('p', { class: 'cr-status', role: 'status', 'data-cr-pal-status': '1' });
    say = (text) => { stat.textContent = text; };
    const d = D();
    if (d && d.parts) { const off = d.parts.onChange(paintParts); dead.push(off); }
    return [h('p', { class: 'cr-note', text: t('circuit.pal.parts.hint') }), files, tools, ...groups, stat];
  };
  let say = () => {};

  // ================================================================ pick
  const drawEditor = {
    el: bus,
    get sheet() { return read().sheet; },
    selected() { const sp = selectedPart(api.doc, api.selection(), read()); return sp ? sp.symbol : null; },
    select(symId) { const ent = read().entityOf.get(symId); if (ent !== undefined) api.select([ent]); },
    commit() { const sp = selectedPart(api.doc, api.selection(), read()); if (sp) writeSymbolAttrs(api.doc, read(), sp.symbol, 'CRPICK'); },
  };
  let pick = null;
  const pickBody = () => { pick = mountPick(doc, { t, editor: drawEditor }); pick.el.open = true; pick.el.setAttribute('data-cr-single', '1'); return pick.el; };

  // ================================================================ simulate and results
  let lastRun = null, resultsBox = null, resultsNote = null;
  // meter readings drawn beside the METER parts on the main drawing after an operating point (CL.10); gone when the drawing changes or the add-on goes
  let meterView = null;
  const meters = () => { if (!meterView) { const v = window.cadcraft && window.cadcraft.doc === api.doc ? window.cadcraft.view : null; if (v && v.over && typeof document !== 'undefined') meterView = mountMeters({ view: v }); } return meterView; };
  const paintMeters = () => {
    const mv = meters(); if (!mv) return;
    if (!lastRun || lastRun.stale || !lastRun.res.ok || lastRun.kind !== 'op' || !lastRun.res.meters.length) { mv.clear(); return; }
    const list = [];
    for (const m of lastRun.res.meters) { const ent = lastRun.entityOf && lastRun.entityOf.get(m.sym); const e = ent !== undefined ? api.doc.get(ent) : null; if (e) list.push({ tag: m.tag, x: e.x, y: e.y, text: eng(m.v, 'V') }); }
    mv.show(list);
  };
  dead.push(() => { if (meterView) { meterView.destroy(); meterView = null; } });
  const showResults = () => {
    if (!resultsBox) return;
    resultsBox.textContent = '';
    if (!lastRun) { resultsNote.textContent = t('circuit.pal.res.none'); return; }
    resultsNote.textContent = lastRun.stale ? t('circuit.pal.res.stale') : '';
    renderResult(doc, resultsBox, lastRun.res, lastRun.sheet, { t, words });
    for (const p of lastRun.read) resultsBox.append(h('p', { class: 'cr-warn', text: words(p) }));
  };
  const runAnalysis = (kind) => {
    const r = read(), sh = r.sheet;
    const val = (k) => args[k].value.trim();
    const res = !sh.symbols.length ? { ok: false, problems: [{ key: 'run.empty', vars: {} }] }
      : kind === 'op' ? runOp(sh) : kind === 'tran' ? runTran(sh, { tstop: val('tstop'), tstep: val('tstep') }) : runAc(sh, { fstart: val('fstart'), fstop: val('fstop'), perDecade: val('perDecade') });
    lastRun = { res, sheet: sh, read: r.problems, kind, stale: false, entityOf: r.entityOf };
    showResults(); paintMeters();
    if (handles.results) handles.results.show();
    return res;
  };
  const args = {};
  const field = (key, def) => { const id = 'cr-pa-' + key; const i = h('input', { id, class: 'cr-input field-cc', value: def, size: '6', 'data-cr-arg': key, autocomplete: 'off' }); args[key] = i; return [h('label', { for: id, text: t('run.' + key) }), i]; };
  let liveEls = null;
  const simulateBody = () => {
    const arow = (label, kind, fields) => h('div', { class: 'cr-row', 'data-cr-analysis': kind }, [btn(label, () => runAnalysis(kind), { 'data-cr-run': kind, class: 'cr-btn is-primary btn-plot btn-xs-cc' }), ...fields.flat()]);
    const analyses = h('div', { class: 'cr-analyses cr-pal', 'data-cr-pal-analyses': '1' }, [
      arow('run.op', 'op', []), arow('run.tran', 'tran', [field('tstop', '20m'), field('tstep', '100u')]), arow('run.ac', 'ac', [field('fstart', '1'), field('fstop', '100k'), field('perDecade', '20')]),
    ]);
    const lv = (key, run, attrs = {}) => btn(key, run, { 'data-cr-live2': attrs['data-act'], ...attrs });
    const clock = h('span', { class: 'cr-clock', 'data-cr-live2-clock': '1', role: 'timer' });
    const status = h('p', { class: 'cr-status', role: 'status', 'data-cr-live2-status': '1' });
    const speed = h('input', { type: 'range', min: '-9', max: '3', step: '0.25', value: '-3', 'data-cr-live2-speed': '1', 'aria-label': t('circuit.live.speed') });
    speed.addEventListener('input', () => { const d = D(); if (d && d.live) d.live.speed(Math.pow(10, Number(speed.value))); });
    const b = {
      start: lv('circuit.pal.live.start', () => { const r = D().live.start(); if (!r.ok) status.textContent = (r.problems || []).map(words).join(' ') || t('circuit.draw.run.empty'); tick(); }, { 'data-act': 'start', class: 'cr-btn is-primary btn-plot btn-xs-cc' }),
      pause: lv('circuit.live.pause', () => { const s = D().live.state(); if (s.on) { if (s.running) D().live.pause(); else D().live.resume(); } tick(); }, { 'data-act': 'pause' }),
      step: lv('circuit.live.step', () => { D().live.step(); tick(); }, { 'data-act': 'step' }),
      keep: lv('circuit.pal.live.keep', () => { D().live.stop({ keep: true }); tick(); }, { 'data-act': 'keep', title: t('circuit.pal.live.keep.tip') }),
      stop: lv('circuit.pal.live.stop', () => { D().live.stop({ keep: false }); tick(); }, { 'data-act': 'stop', class: 'cr-btn btn-line btn-danger btn-xs-cc' }),
    };
    liveEls = { b, clock, status, speed };
    const liveBox = h('div', { class: 'cr-live', 'data-cr-pal-live': '1' }, [h('strong', { text: t('circuit.live.name') }), h('div', { class: 'cr-row' }, Object.values(b)), h('div', { class: 'cr-row' }, [h('label', { text: t('circuit.live.speed') }), speed, clock]), status, h('p', { class: 'cr-note', text: t('circuit.pal.live.note') })]);
    return [h('p', { class: 'cr-note', text: t('circuit.pal.sim.hint') }), analyses, liveBox];
  };
  const resultsBody = () => {
    resultsNote = h('p', { class: 'cr-note', 'data-cr-pal-resnote': '1', role: 'status' });
    resultsBox = h('div', { class: 'cr-results', 'data-cr-results': '1', 'aria-live': 'polite' });
    showResults();
    return [resultsNote, resultsBox];
  };

  // ================================================================ checks
  let checksList = null, checksSum = null;
  const recheck = () => {
    const r = read(), sh = r.sheet;
    rows = checkSheet(sh);
    const probs = r.problems;
    if (src) src.set([...rows.map((x) => ({ id: x.id, code: x.key, severity: x.severity, text: words(x), about: x.about, rule: x.rule })), ...probs.map((p, i) => ({ id: 'circuit:read:' + i, code: p.key, severity: 'warning', text: words(p), about: [], rule: 'read' }))]);
    if (!checksList) return rows;
    checksList.textContent = '';
    const goto = (symId) => { const ent = r.entityOf.get(symId); if (ent === undefined) return; api.select([ent]); zoomTo(boxOf(api.doc, [ent])); };
    for (const x of rows) {
      const sym = x.about && x.about[0] && x.about[0].id;
      const b = h('button', { type: 'button', 'data-cr-chk': x.rule, 'data-cr-chk-sev': x.severity, disabled: sym && r.entityOf.has(sym) ? false : true }, [icon(x.severity === 'error' ? 'x-octagon-fill' : 'exclamation-triangle-fill'), h('span', { text: words(x) })]);
      if (sym) b.addEventListener('click', () => goto(sym));
      checksList.append(h('li', { class: 'is-' + x.severity }, [b]));
    }
    for (const p of probs) checksList.append(h('li', { class: 'is-warning', 'data-cr-chk-read': p.key }, [h('button', { type: 'button', disabled: true }, [icon('exclamation-triangle-fill'), h('span', { text: words(p) })])]));
    const n = rows.length + probs.length;
    checksSum.textContent = sh.symbols.length ? (n ? t('circuit.problems', { n }) : t('circuit.noproblems')) : t('circuit.pal.checks.empty');
    checksSum.classList.toggle('cr-warn', n > 0);
    return rows;
  };
  const checksBody = () => { checksSum = h('p', { class: 'cr-note', 'data-cr-pal-checksum': '1', role: 'status' }); checksList = h('ul', { class: 'cr-chk', 'data-cr-pal-checks': '1' }); return [checksSum, checksList, h('p', { class: 'cr-note', text: t('circuit.pal.checks.note') }), h('div', { class: 'cr-row' }, [btn('erc.open', () => cmd('ERC'), { 'data-cr-erc-open': '1', title: t('erc.cmd.help') })])]; };

  // ================================================================ the electrical rules check (core/erc.js): its own list, pin types, rule table and report
  const erc = mountErc(api, { t, read, zoomTo, download });
  let ercDrawn = false;
  const ercBody = () => { ercDrawn = true; const kids = erc.body(); erc.run(); return kids; };
  api.commands.add('ERC', ['CRERC'], (c) => {
    if (handles.erc) handles.erc.show();
    const r = erc.run();
    c.print(t('erc.cmd.done', r.counts));
    for (const x of r.open.slice(0, 50)) c.print('  ' + t('erc.level.' + x.level) + ': ' + t('erc.rule.' + x.rule, x.vars));
  }, { help: () => t('erc.cmd.help') });

  // ================================================================ learn, tools, parts list
  let learn = null, tools = null, tools2 = null, takeoff = null;
  const faultLive = { isOn: () => !!(D() && D().live && D().live.state().on), setOn: (on) => { const d = D(); if (!d || !d.live) return; if (on) d.live.start(); else d.live.stop({ keep: false }); } };
  const learnAt = async (sheetToPlace) => {   // where a lesson step goes: the drawing's own place when it holds nothing, else it replaces the circuit after asking
    const held = holdsCircuit(api.doc);
    if (!held.holds) return { x: 0, y: 0 };
    if (!(await confirm(t('circuit.pal.learn.replace', { n: held.parts }), t('circuit.pal.learn.replace.ok')))) return null;
    const box = held.box;
    clearCircuit(api.doc, 'CRLEARN');
    return box ? snap({ x: box.x0 + 3 * GRID, y: box.y1 - 3 * GRID }) : { x: 0, y: 0 };
  };
  const learnBody = () => {
    const f = () => D().files;
    learn = mountLearn(doc, { t, ed: null, live: faultLive, words, place: () => {}, storage, base: new URL('../lessons/', import.meta.url), drawing: {
      sheet,
      async placeStep(file, step) { const at = await learnAt(); if (!at) return { ok: false, messages: [{ key: 'circuit.pal.learn.kept', vars: {} }] }; const r = await D().lessonToDrawing(file.id, at, { step, file }); if (r.ok) zoomAll(); return r; },
      async startFault(file) { const at = await learnAt(); if (!at) return { ok: false, messages: [{ key: 'circuit.pal.learn.kept', vars: {} }] }; const r = await D().startFaultFromDrawing(file.id, at, { file }); if (r.ok) zoomAll(); return r; },
      endFault: () => f().endFault(),
    } });
    learn.el.open = true; learn.el.setAttribute('data-cr-single', '1');
    if (typeof IntersectionObserver === 'function') { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); learn.showList(); } }); io.observe(learn.el); dead.push(() => io.disconnect()); }
    else learn.showList();
    return learn.el;
  };
  const toolsBody = () => {
    tools = mountTools(doc, { t, getSheet: sheet, download, storage });
    tools2 = mountTools2(doc, { t, spice: tools.spice, download, storage });
    for (const [e, a] of [[tools.el, 'data-cr-tools'], [tools2.el, 'data-cr-tools2']]) { e.removeAttribute(a); e.setAttribute(a.replace('data-cr-', 'data-cr-pal-'), '1'); }   // the window's own copy keeps the attribute the older tests look for
    return [tools.el, tools2.el];
  };
  const listBody = () => { takeoff = mountTakeoff(doc, { t, getSheet: sheet, download }); takeoff.el.open = true; takeoff.el.setAttribute('data-cr-single', '1'); return takeoff.el; };

  // ================================================================ one timer: selection, Live, the exercise lock
  const tick = () => {
    const key = [...api.selection()].join(',');
    if (key !== selKey) { selKey = key; ping(); }
    if (liveEls) {
      const d = D(), s = d && d.live ? d.live.state() : { on: false }, lk = !!activeFault();
      const { b, clock, status, speed } = liveEls;
      b.start.disabled = s.on; b.pause.disabled = !s.on; b.step.disabled = !s.on || s.running; b.stop.disabled = !s.on; b.keep.disabled = !s.on || lk;
      b.pause.textContent = s.on && !s.running ? t('circuit.live.run') : t('circuit.live.pause');
      speed.disabled = !s.on;
      clock.textContent = s.on ? 't = ' + Number(s.t.toPrecision(4)) + ' s' : '';
      const msg = lk ? t('circuit.live.locked') : s.on ? t(s.running ? 'circuit.pal.live.running' : 'circuit.pal.live.paused', { parts: s.parts }) : '';
      if (status.dataset.sticky !== '1' || msg) status.textContent = msg;
    }
  };
  const timer = setInterval(tick, 300);
  dead.push(() => clearInterval(timer));

  // the drawing changed: read it again, check it, tell the pick section (after a short wait, so a drag is one read)
  let wait = 0;
  const afterEdit = () => { wait = 0; recheck(); if (ercDrawn) erc.run(); if (lastRun && !lastRun.stale) { lastRun.stale = true; showResults(); paintMeters(); } ping(); };
  const off = api.doc.on((kind) => { if (kind === 'layers') return; dirty = true; edited++; clearTimeout(wait); wait = setTimeout(afterEdit, 120); });
  dead.push(off, () => clearTimeout(wait));

  // ================================================================ build
  for (const p of PALETTES) {
    const body = { parts: partsBody, pick: pickBody, simulate: simulateBody, results: resultsBody, checks: checksBody, learn: learnBody, tools: toolsBody, partslist: listBody, erc: ercBody }[p.id];
    makePalette({ id: p.id, icon: p.icon, side: p.side, body });
  }
  recheck();
  // the first time only (a layout without palettes keeps its panel sections): Learn, Tools and Parts list are not opened by themselves (eight tab heads do not fit a side panel); the Add-ons menu shows them
  try { if (!storage.get('pal.seeded')) { for (const id of ['learn', 'tools', 'partslist']) if (!doc.querySelector('.shell-addon-section[data-addon-section="circuit:' + id + '"]')) handles[id].hide(); storage.set('pal.seeded', '1'); } } catch (e) { api.log('palette seed', e); }   // i18n-ignore: developer log, not shown
  // the rules check joined later: also not opened by itself (the ERC command and the Checks palette open it)
  try { if (!storage.get('pal.erc.seeded')) { if (!doc.querySelector('.shell-addon-section[data-addon-section="circuit:erc"]')) handles.erc.hide(); storage.set('pal.erc.seeded', '1'); } } catch (e) { api.log('palette seed', e); }   // i18n-ignore: developer log, not shown

  // ================================================================ Properties: one selected circuit block
  api.props.section({ key: 'circuit', label: t('circuit.pal.props.title'), types: ['insert'], defs: (ents, ctx) => propDefs(ents, ctx?.doc || api.doc, t) });

  const out = {
    ids: PALETTES.map((p) => p.id), handles, read, sheet, recheck, rows: () => rows, run: runAnalysis, last: () => lastRun, learn: () => learn, pick: () => pick, takeoff: () => takeoff, tools: () => tools,
    erc, tick, show: (id) => handles[id] && handles[id].show(), edits: () => edited,
  };
  api.onDeactivate(() => { for (const f of dead.splice(0)) { try { f(); } catch { /* gone */ } } try { learn && learn.dispose(); } catch { /* gone */ } for (const k in handles) { try { handles[k].remove(); } catch { /* gone */ } } });
  return out;
}

export { toDeck };
