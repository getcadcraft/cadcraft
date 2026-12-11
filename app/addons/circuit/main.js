/* SPDX-License-Identifier: Apache-2.0 */
/**
 * Circuit simulation add-on for CadCraft (0.9 SU.1084). A schematic editor on the shared schematic engine (lib/schematic, XE.1) with a parts palette, wiring with
 * junctions, net names and a rule check shown in Problems; it runs on the shared circuit solver (lib/em, XE.10): DC operating point, transient and AC sweep,
 * read with a meter, a scope and a plotter placed on nets. Part values are typed by the person; no maker's model is read, and Multisim files are not read.
 * lib/em and lib/schematic here are byte-identical copies (core/../test/sync.mjs). The panel is the right panel's "Circuit simulation" section, also in a larger window (CIRCUIT).
 * 0.12 EC.7: three folding tools under the schematic (core/tools.js): a SPICE netlist typed, opened or made from the schematic and run; a power converter on the
 * piecewise-linear switching engine with losses from typed datasheet tables and the junction temperature; an IBIS buffer file read and checked on one line.
 * The sheet is kept in this browser (add-on storage); Save / Open carry it as a .circuit.json file; Export netlist writes a SPICE-style text deck.
 */
import * as S from './core/sheet.js';
import * as NET from './core/netlist.js';   // 0.14 SZ.7: offered to the Board design add-on as the service 'circuit.modules' (below), instead of a path into this folder
import * as PARTSOUT from './takeoffout/partsout.js';
import { createEditor } from './core/editor.js';
import { checkSheet } from './core/check.js';
import { runOp, runTran, runAc } from './core/sim.js';
import { toDeck } from './core/netlist.js';
import { lineChart, eng } from './core/charts.js';
import { exampleSheet } from './core/example.js';
import { mountTools, TOOLS_CSS } from './core/tools.js';
import { mountTools2 } from './core/tools2.js';
import { mountLive, LIVE_CSS } from './core/liveui.js';   // 0.12 CL.1
import { mountTakeoff, TAKEOFF_CSS } from './core/takeoffout.js';   // 0.12 CL.6
import { mountPick, PICK_CSS } from './core/pickui.js';   // 0.12 CL.5
import { mountFiles } from './core/files.js';   // 0.12 CL.7
import { mountLearn, LEARN_CSS } from './core/learnui.js';   // 0.12 CL.3
import { mountDrawing } from './core/drawing.js';   // 0.12 CL.8
import { mountRoute } from './core/routeui.js';   // MW.134: CRROUTE, CRREROUTE
import { mountLiveCanvas } from './core/livecanvas.js';   // 0.12 CL.11
import { mountFilesDrawing } from './core/filesdrawingui.js';   // 0.12 CL.12
import { mountPanels, PANELS_CSS } from './core/panels.js';   // 0.12 CL.10: the palettes around the main drawing
import { renderResult } from './core/resultsui.js';

const CSS = `
.cr-root{display:flex;flex-direction:column;gap:.45rem;font-size:.85em}
.cr-row{display:flex;flex-wrap:wrap;gap:.25rem;align-items:center}
.cr-group .cr-grouplabel{opacity:.7;min-width:4.5rem}
.cr-btn.is-many::after{content:' ×n';font-weight:400;opacity:.75}
.cr-caret{width:1.5rem;height:1.5rem;padding:0}
.cr-input{max-width:8rem}
.cr-input.is-bad{outline:2px solid #c2410c}
.cr-canvas{width:100%;height:22rem;border:1px solid var(--ws-line,rgba(127,127,127,.35));border-radius:.3rem;touch-action:none;background:transparent;color:inherit;cursor:crosshair}
.cr-dialog .cr-canvas{height:min(56vh,640px)}
@media (min-width:760px){.cr-dialog .cr-editor{display:grid;grid-template-columns:minmax(0,1fr) 17rem;gap:.45rem;align-items:start}.cr-dialog .cr-editor>.cr-palette{grid-column:1/-1}.cr-dialog .cr-editor>.cr-canvas,.cr-dialog .cr-editor>.cr-prompt,.cr-dialog .cr-editor>.cr-status{grid-column:1}.cr-dialog .cr-editor>.cr-inspector{grid-column:2;grid-row:2/span 3}}   /* CL.2: with 44 parts the palette is taller; the inspector sits beside the canvas so it is always in view and the dialog does not scroll to reach it */
.cr-gridpt{fill:currentColor;opacity:.35}
.cr-wire{stroke:#16a34a;stroke-width:1.8}.cr-wire.is-sel{stroke:#2563eb;stroke-width:3}.cr-wire.is-preview{stroke:#2563eb;stroke-dasharray:4 3}
.cr-glyph{stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}.cr-dot{fill:#16a34a}
.cr-hit{fill:transparent}.cr-sym.is-sel .cr-hit{stroke:#2563eb;stroke-dasharray:3 3;fill:rgba(37,99,235,.06)}
.cr-sym{cursor:move}
.cr-pin{fill:var(--ws-panel-bg,Canvas);stroke:#c2410c;stroke-width:1.2}.cr-pin.is-wired{fill:#16a34a;stroke:#16a34a}.cr-pin.is-from{stroke:#2563eb;fill:#2563eb}
.cr-tag{font-size:12px;font-weight:600;fill:currentColor}.cr-val{font-size:11px;fill:currentColor;opacity:.8}.cr-net{font-size:11px;fill:#7c3aed;font-weight:600}.cr-reading{font-size:11px;fill:#2563eb;font-weight:600}
.cr-note{margin:0;opacity:.85}.cr-status{margin:0;opacity:.85;min-height:1.2em}.cr-warn{color:#c2410c}
.cr-inspector{border:1px solid var(--ws-line,rgba(127,127,127,.3));border-radius:.3rem;padding:.35rem;display:flex;flex-direction:column;gap:.25rem}
.cr-inspector label{min-width:4rem}.cr-h{margin:0;font-size:1em}.cr-unit{opacity:.7}
.cr-results{display:flex;flex-direction:column;gap:.35rem}
.cr-table{border-collapse:collapse;width:100%}.cr-table th,.cr-table td{border-bottom:1px solid rgba(127,127,127,.25);padding:.1rem .3rem;text-align:left}.cr-table td.n{text-align:right;font-variant-numeric:tabular-nums}
.cr-chart{width:100%;max-width:42rem;height:auto;color:inherit}
.cr-dialog{width:min(96vw,1100px);height:min(94vh,900px);padding:.6rem;overflow:auto}
`;

export async function activate(api) {
  // 0.14 SZ.7: the Board design add-on reads the open circuit's sheet and parts list through this service, not by a path into this add-on's folder (it works the same when this add-on runs from the package store); an older CadCraft (API < 1.7) has no api.services and the Board add-on reads the path
  if (api.services && typeof api.services.provide === 'function') api.services.provide('circuit.modules', { sheet: S, netlist: NET, partsout: PARTSOUT });
  const t = api.t, doc = document;
  const words = (r) => t(r.key, r.vars || {});

  // ---------------------------------------------------------------- the sheet (kept in this browser)
  // i18n-ignore: log text for the developer console, never shown (words-11)
  const load = () => { try { const j = api.storage.get('sheet'); if (j) { const r = S.fromFile(j); if (r.sheet) return r.sheet; } } catch (e) { api.log('stored sheet unreadable', e); } return S.newSheet(''); };
  // i18n-ignore: log text for the developer console, never shown (words-11)
  const saveLocal = (sch) => { try { api.storage.set('sheet', S.toFile(sch)); } catch (e) { api.log('could not keep the sheet', e); } };

  // ---------------------------------------------------------------- Problems: one source, the rule check
  let src = null;
  if (typeof window !== 'undefined' && api.problems) {
    src = api.problems.source({ id: 'rules', kind: 'check', label: t('circuit.name') + ' · ' + t('circuit.rules') });
    api.onDeactivate(() => { try { src.dispose && src.dispose(); } catch { /* gone with the page */ } });
  }
  let rows = [], live = null, dlg = null;
  const recheck = (sch) => {
    rows = checkSheet(sch);
    if (src && dlg) src.set(rows.map((r) => ({ id: r.id, code: r.key, severity: r.severity, text: words(r), about: r.about, rule: r.rule })));
    summary.textContent = rows.length ? t('circuit.problems', { n: rows.length }) : (sch.symbols.length ? t('circuit.noproblems') : '');
    summary.classList.toggle('cr-warn', rows.length > 0);
    if (live) live.sync();   // 0.12 CL.1: Live mode takes the new values in, or starts again when the circuit itself changed
  };

  // ---------------------------------------------------------------- the panel
  if (!doc.getElementById('cr-addon-css')) { const s = Object.assign(doc.createElement('style'), { id: 'cr-addon-css', textContent: CSS + TOOLS_CSS + TAKEOFF_CSS + LIVE_CSS + PICK_CSS + LEARN_CSS + PANELS_CSS }); doc.head.append(s); api.onDeactivate(() => s.remove()); }
  const root = doc.createElement('div'); root.className = 'cr-root'; root.setAttribute('data-circuit-root', '1');
  const h = (tag, attrs = {}, kids = []) => { const e = doc.createElement(tag); for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); } e.append(...kids); return e; };
  const btn = (key, run, attrs = {}) => { const b = h('button', { type: 'button', class: 'cr-btn btn-line btn-xs-cc', text: t(key), ...attrs }); b.addEventListener('click', run); return b; };
  const summary = h('p', { class: 'cr-note', 'data-cr-summary': '1', role: 'status' });
  const results = h('div', { class: 'cr-results', 'data-cr-results': '1', 'aria-live': 'polite' });

  const ed = createEditor(doc, { t, sheet: load(), onChange: (sch) => { saveLocal(sch); recheck(sch); } });

  live = mountLive(doc, { t, ed, words });   // 0.12 CL.1
  api.onDeactivate(() => live.dispose());

  // analysis controls
  const num = (key, def, w) => { const id = 'cr-a-' + key; const i = h('input', { id, class: 'cr-input field-cc', value: def, 'data-cr-arg': key, size: w || 6, autocomplete: 'off' }); return [h('label', { for: id, text: t('run.' + key) }), i]; };
  const args = { tstop: num('tstop', '20m'), tstep: num('tstep', '100u'), fstart: num('fstart', '1'), fstop: num('fstop', '100k'), perDecade: num('perDecade', '20') };
  const val = (k) => args[k][1].value.trim();
  const show = (res, sch) => renderResult(doc, results, res, sch, { t, words, onReadings: (m) => ed.setReadings(m) });
  let lastResult = null;
  const run = (kind) => {
    const sch = ed.sheet;
    const res = kind === 'op' ? runOp(sch) : kind === 'tran' ? runTran(sch, { tstop: val('tstop'), tstep: val('tstep') }) : runAc(sch, { fstart: val('fstart'), fstop: val('fstop'), perDecade: val('perDecade') });
    lastResult = res; show(res, sch); return res;
  };
  const arow = (label, kind, fields) => h('div', { class: 'cr-row', 'data-cr-analysis': kind }, [btn(label, () => run(kind), { 'data-cr-run': kind, class: 'cr-btn is-primary btn-plot btn-xs-cc' }), ...fields.flat()]);
  const analyses = h('div', { class: 'cr-analyses' }, [
    arow('run.op', 'op', []),
    arow('run.tran', 'tran', [args.tstop, args.tstep]),
    arow('run.ac', 'ac', [args.fstart, args.fstop, args.perDecade]),
  ]);

  // files
  const download = (name, data, type) => {
    const url = URL.createObjectURL(new Blob([data], { type })), a = Object.assign(doc.createElement('a'), { href: url, download: name, hidden: true });
    doc.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const fname = () => ((ed.sheet.name || 'circuit').replace(/[^\w.-]+/g, '-') || 'circuit');
  const open = () => {
    const input = Object.assign(doc.createElement('input'), { type: 'file', accept: '.json,.circuit.json', hidden: true });
    input.addEventListener('change', async () => {
      const f = input.files && input.files[0]; input.remove(); if (!f) return;
      const r = S.fromFile(await f.text());
      if (!r.sheet) { results.textContent = ''; results.append(h('p', { class: 'cr-warn', text: r.problems.map(words).join(' ') })); return; }
      fresh(r.sheet);
      if (r.problems.length) results.append(h('p', { class: 'cr-warn', text: t('file.dropped', { n: r.problems.length }) }));
    });
    doc.body.append(input); input.click();
  };
  // owner 2026-11-28 ("I clicked the Example button and nothing happens"): in the narrow panel the sheet sits below the palette, out of sight, so a
  // loaded circuit changed nothing a person could see. A sheet that arrives with parts is now shown: the larger window opens when the sheet is not
  // in view, the drawing is fitted, and one line says what was loaded.
  const inView = (el) => {
    let r = el.getBoundingClientRect(); if (!r.width || !r.height) return false;
    let top = Math.max(0, r.top), bottom = Math.min(globalThis.innerHeight || 0, r.bottom);
    for (let p = el.parentElement; p; p = p.parentElement) { const q = p.getBoundingClientRect(); top = Math.max(top, q.top); bottom = Math.min(bottom, q.bottom); }
    return bottom - top >= Math.min(r.height, 160);
  };
  const reveal = (sch) => {
    if (!sch.symbols.length) return;
    const canvas = ed.el.querySelector('[data-cr-canvas]') || ed.el;
    if (!dlg && !inView(canvas)) toggleDialog();
    ed.fit();
    results.append(h('p', { class: 'cr-note', 'data-cr-loaded': '1', text: t('file.loaded', { name: sch.name || t('circuit.name'), n: sch.symbols.length }) }));
  };
  const fresh = (sch) => { ed.setSheet(sch); saveLocal(sch); recheck(sch); results.textContent = ''; reveal(sch); };
  const files = h('div', { class: 'cr-row' }, [
    // owner 2026-11-28: the question is asked in the app's own dialog (window.ccConfirm, app-shell.js); the browser's box only where the shell has none
    btn('file.new', async () => {
      if (ed.sheet.symbols.length) {
        const yes = typeof globalThis.ccConfirm === 'function' ? await globalThis.ccConfirm(t('file.newask'), { ok: t('file.new') }) : (!globalThis.confirm || globalThis.confirm(t('file.newask')));
        if (!yes) return;
      }
      fresh(S.newSheet(''));
    }, { 'data-cr-file': 'new' }),
    btn('file.example', () => fresh(exampleSheet()), { 'data-cr-file': 'example' }),
    btn('file.open', open, { 'data-cr-file': 'open' }),
    btn('file.save', () => download(fname() + '.circuit.json', JSON.stringify(S.toFile(ed.sheet), null, 1), 'application/json'), { 'data-cr-file': 'save' }),
    btn('file.deck', () => download(fname() + '.cir', toDeck(ed.sheet), 'text/plain'), { 'data-cr-file': 'deck' }),
  ]);
  const wide = btn('ui.wide', () => toggleDialog(), { 'data-cr-wide': '1' });
  const honesty = h('p', { class: 'cr-note', text: t('circuit.honesty') });
  const tools = mountTools(doc, { t, getSheet: () => ed.sheet, download, storage: api.storage });
  const tools2 = mountTools2(doc, { t, spice: tools.spice, download, storage: api.storage });
  const takeoff = mountTakeoff(doc, { t, getSheet: () => ed.sheet, download });   // 0.12 CL.6
  const pick = mountPick(doc, { t, editor: ed });   // 0.12 CL.5
  const interchange = mountFiles(doc, { t, getSheet: () => ed.sheet, setSheet: (s) => fresh(s), download, storage: api.storage });   // 0.12 CL.7
  const learn = mountLearn(doc, { t, ed, live, words, place: (s) => fresh(s), storage: api.storage, base: new URL('./lessons/', import.meta.url) });   // 0.12 CL.3
  api.onDeactivate(() => learn.dispose());
  mountDrawing(api, { t, getSheet: () => ed.sheet });   // 0.12 CL.8: the circuit on the main drawing (CRPART CRWIRE CRTODRAWING CRRUN)
  mountRoute(api, { t });   // MW.134: the add-on draws the wires
  if (globalThis.ccCircuitDrawing) globalThis.ccCircuitDrawing.live = mountLiveCanvas(api, { t });   // 0.12 CL.11: Live on the main drawing (CRLIVE)
  mountFilesDrawing(api, { t, getSheet: () => ed.sheet, base: new URL('./lessons/', import.meta.url) });   // 0.12 CL.12: CROPEN CRSAVE CRKEPT, file registry, lessons on the drawing
  const panels = mountPanels(api, { t, words, storage: api.storage, base: new URL('./lessons/', import.meta.url) });   // 0.12 CL.10: eight palettes and the Properties section
  const toDrawing = btn('circuit.win.todrawing', () => { if (dlg) dlg.close(); api.commands.run('CRKEPT'); }, { 'data-cr-win-todrawing': '1', class: 'cr-btn is-primary btn-plot btn-xs-cc' });
  const winNote = h('div', { class: 'cr-row', 'data-cr-win-note': '1' }, [h('span', { class: 'cr-note', text: t('circuit.win.note') }), toDrawing]);
  root.append(winNote, h('div', { class: 'cr-row' }, [files, wide]), learn.el, ed.el, pick.el, summary, live.el, analyses, results, tools.el, tools2.el, takeoff.el, honesty);
  tools2.el.after(interchange.el);   // 0.12 CL.7
  recheck(ed.sheet);

  // 0.12 CL.10: the add-on's working surface is the drawing and its palettes. The old window (this root) is parked, hidden, in the page and opens with CIRCUITWINDOW.
  const park = doc.createElement('div'); park.hidden = true; park.setAttribute('data-circuit-park', '1'); park.append(root); doc.body.prepend(park);   // before the palettes in the page, so a test or a script that looks up a data-cr-* attribute meets the window's own control first
  api.onDeactivate(() => park.remove());
  function toggleDialog() {
    if (dlg) { dlg.close(); return; }
    dlg = doc.createElement('dialog'); dlg.className = 'cr-dialog'; dlg.setAttribute('aria-label', t('circuit.name'));
    doc.body.prepend(dlg); dlg.append(root); wide.textContent = t('ui.narrow');
    dlg.addEventListener('cancel', (e) => e.preventDefault());   // Esc belongs to the editor (it ends a wire); "Back to the panel" closes
    dlg.addEventListener('close', () => { park.append(root); dlg.remove(); dlg = null; wide.textContent = t('ui.wide'); });
    dlg.showModal(); ed.fit();
  }
  api.onDeactivate(() => { if (dlg) dlg.close(); });

  api.commands.add('CIRCUITWINDOW', ['CIRCUIT'], (c) => {
    if (!dlg) toggleDialog();
    c.print(t('circuit.cmd.opened'));
  }, { help: () => t('circuit.cmd.help') });

  // for tests and other modules
  globalThis.ccCircuit = { panels, interchange, learn, pick, tools, tools2, live, editor: ed, run, recheck: () => { recheck(ed.sheet); return rows; }, problems: () => rows, last: () => lastResult, sheet: () => ed.sheet, fresh, example: exampleSheet, version: api.addon?.version };
  api.onDeactivate(() => { delete globalThis.ccCircuit; });
}
