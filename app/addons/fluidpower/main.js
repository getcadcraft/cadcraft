/* SPDX-License-Identifier: Apache-2.0 */
/**
 * Fluid power add-on for CadCraft (FX.760): ISO 1219-1 style symbols on the MAIN drawing, lines that connect ports, the drawing read into the neutral circuit
 * description of lib/fluidpower, a Run palette, checks to Problems, the run in a Web Worker, a Results palette with plots, events, a cursor and CSV, movement on the
 * diagram, three example circuits. The circuit is the drawing (blocks FP_<TYPE> on FP-PART, lines on FP-LINE and FP-PILOT) and is read back from it for every
 * check and run, so it saves and opens as DWG / DXF with or without this add-on. An engineering aid, not an approval: have a licensed engineer review the result.
 * The symbols follow the usual ISO 1219-1 conventions and are not checked against the standard (we have not read it in the original).
 *
 * Module API for other add-ons (the OpenModelica link): globalThis.ccFluidPower, see docs/fluid-power/diagram.md and help topic "fluidpower-api".
 */
import { makeHost } from './host.js';
import { PARTS, validate, FORMAT, VERSION } from './lib/fluidpower/circuit.js';
import { OIL_DEFAULTS, AIR_DEFAULTS } from './lib/fluidpower/media.js';
import { createRunner } from './core/runner.js';
import { createStore } from './core/store.js';
import { readCircuit } from './core/fromdrawing.js';
import { relevant, keepUp } from './core/keep.js';
import { buildContent, placeContent, clearCircuit, holdsCircuit, circuitIds } from './core/todrawing.js';
import { EXAMPLES, exampleSpec } from './core/examples.js';
import { checkRows, hasErrors, noteLines } from './core/check.js';
import { propDefs } from './core/props.js';
import { makeResult, defaultSeries, toCsv, eventsCsv, exportResult } from './core/results.js';
import * as UNITS from './core/units.js';
import { readSettings } from './core/edits.js';
import { readMeta } from './core/blocks.js';
import { CSS } from './ui/dom.js';
import { mountCommands } from './ui/commands.js';
import { mountPartsPalette } from './ui/partspal.js';
import { mountRunPalette } from './ui/runpal.js';
import { mountResultsPalette } from './ui/respal.js';
import { mountLive } from './ui/live.js';
import { registerWhatCan } from './whatcan.js';   // SG-2463: entries for the "What can I do here?" bubble (dev builds with the shell's whatcan flag)

const PALETTES = [{ id: 'parts', icon: 'bi-diagram-3', side: 'left' }, { id: 'run', icon: 'bi-play-circle', side: 'right' }, { id: 'results', icon: 'bi-graph-up', side: 'right' }];

export function activate(api) {
  const host = makeHost(api), t = host.t, doc0 = typeof document !== 'undefined' ? document : null;
  const dead = [];
  const storage = host.storage;
  const getS = (k, d) => { try { const v = storage.get(k); return v === null || v === undefined ? d : v; } catch { return d; } };
  if (doc0 && !doc0.getElementById('fp-addon-css')) { const s = Object.assign(doc0.createElement('style'), { id: 'fp-addon-css', textContent: CSS }); doc0.head.append(s); dead.push(() => s.remove()); }

  const store = createStore();
  const runner = createRunner({ url: host.Worker ? host.url('core/worker.js') : null, Worker: host.Worker });
  dead.push(() => runner.dispose());
  let system = getS('system', 'si');
  let editing = 0, cache = null, dirty = true, handles = {}, pal = {}, live = null, rows = [];
  const hearSystem = new Set();

  // ---- the drawing, read when needed (kept until the drawing changes)
  const read = (fresh = false) => { if (fresh || dirty || !cache) { cache = readCircuit({ map: host.doc.space, blocks: host.doc.blocks }, { PARTS, FORMAT, VERSION }); dirty = false; } return cache; };
  const box = () => holdsCircuit(host.doc, PARTS);
  const ctx = {
    api, host, t, PARTS, storage, store, runner, examples: EXAMPLES, engine: { OIL_DEFAULTS, AIR_DEFAULTS, validate }, UNITS,
    system: () => system,
    setSystem(s) { system = s === 'us' ? 'us' : 'si'; try { storage.set('system', system); } catch { /* none */ } for (const f of hearSystem) f(system); pal.run && pal.run.rebuild(); pal.results && pal.results.refresh(); },
    read,
    cmd: (n) => { try { host.commands.run(n); } catch (e) { host.log('command ' + n, e); } },   // i18n-ignore: developer log
    drawing: () => draw,
    edit(fn) { editing++; try { return fn(); } finally { editing--; } },
    settingsAt() { const b = box(); return b.box ? { x: b.box.x0, y: b.box.y0 - 100 } : { x: 0, y: -100 }; },
    say(s) { pal.parts && pal.parts.say(s); pal.run && pal.run.status(s); host.print(s); },
    live: null,
  };

  // ---- Problems
  const src = host.problemsSource({ id: 'checks', kind: 'check', label: t('fluidpower.name') + ' · ' + t('fluidpower.checks') });
  dead.push(() => { try { src && src.dispose && src.dispose(); } catch { /* gone with the page */ } });
  const setRows = (list) => { rows = list; if (src) src.set(list.map((r) => ({ id: r.id, code: r.code, severity: r.severity, text: r.text, about: r.about, rule: r.rule }))); pal.run && pal.run.paintRows(list); };
  const recheck = () => {
    const rd = read();
    const list = checkRows(rd, { validation: rd.circuit.parts.length ? validate(rd.circuit) : null }, t);
    setRows(list);
    pal.run && pal.run.paintNotes(noteLines(rd, t));
    return list;
  };

  // ---- actions
  const fmtS = (ms) => (ms / 1000).toFixed(ms < 10000 ? 2 : 1);
  const actions = {
    async run() {
      const rd = read(true), lines = [];
      if (!rd.circuit.parts.length) { const m = t('fluidpower.run.empty'); pal.run.status(m); lines.push(m); return { ok: false, lines }; }
      const list = recheck();
      if (hasErrors(list)) { const n = list.filter((r) => r.severity === 'error').length; const m = t('fluidpower.run.refused', { n }); pal.run.status(m, 'fp-err'); lines.push(m, ...list.filter((r) => r.severity === 'error').slice(0, 6).map((r) => r.text)); return { ok: false, lines, rows: list }; }
      const cfg = readSettings(host.doc), rtol = cfg.rtol || 1e-6, tEnd = rd.circuit.run.tEnd;
      pal.run.running(true); pal.run.progress(0); pal.run.status(t('fluidpower.run.running'));
      const out = await runner.run(rd.circuit, { rtol }, { onProgress: (m) => { pal.run.progress(m.t / m.tEnd); pal.run.status(t('fluidpower.run.progress', { pct: Math.round(100 * m.t / m.tEnd), t: UNITS.fmt(Number(m.t.toPrecision(3))), tEnd: UNITS.fmt(tEnd), s: fmtS(m.ms) })); } });
      pal.run.running(false);
      if (out.stopped) { const m = t('fluidpower.run.stopped'); pal.run.status(m); pal.run.progress(0); lines.push(m); return { ok: false, stopped: true, lines }; }
      if (!out.ok) { const m = t('fluidpower.run.failed', { why: String(out.error || t('fluidpower.run.worker_error')) }); pal.run.status(m, 'fp-err'); lines.push(m); return { ok: false, lines }; }
      const res = makeResult(out.result, { id: 'ours', label: t('fluidpower.res.ours'), source: t('fluidpower.name') });
      res.circuit = rd.circuit; res.ms = out.ms; res.stale = false;
      store.add(res, rd.circuit);
      try { if (window.ccStale) window.ccStale.mark('fluidpower:result', rd.circuit); } catch { /* no stale helper */ }   // SG-2463: what this result was made from
      store.setDefault(defaultSeries(res, rd.circuit));
      store.setCursor(0);
      pal.run.progress(1);
      const extra = checkRows({ ...rd, problems: [] }, { validation: { problems: res.problems } }, t);
      setRows([...list, ...extra.map((r) => ({ ...r, id: r.id.replace('validate', 'run') }))]);
      const m = res.ok ? t('fluidpower.run.done', { s: fmtS(out.ms), steps: res.stats.steps ?? 0, n: res.events.length }) : t('fluidpower.run.doneproblems', { s: fmtS(out.ms), n: res.problems.filter((p) => p.severity === 'error').length });
      pal.run.status(m, res.ok ? '' : 'fp-err'); lines.push(m);
      if (!res.ok) lines.push(...res.problems.filter((p) => p.severity === 'error').slice(0, 4).map((p) => p.text));
      try { handles.results && handles.results.show(); } catch { /* none */ }
      return { ok: res.ok, lines, result: res, ms: out.ms };
    },
    stop() { runner.stop(); },
    async check() {
      const rd = read(true);
      if (!rd.circuit.parts.length) { const m = t('fluidpower.run.empty'); pal.run.status(m); return m; }
      let list = recheck();
      let steady = null;
      if (!hasErrors(list)) {
        pal.run.running(true); pal.run.status(t('fluidpower.run.checking'));
        const out = await runner.run(rd.circuit, {}, { cmd: 'steady' });
        pal.run.running(false);
        if (out.ok) { steady = out.result; list = checkRows(rd, { validation: validate(rd.circuit), steady }, t); setRows(list); }
      }
      const n = list.length;
      let m = n ? t('fluidpower.run.checked.n', { n }) : t('fluidpower.run.checked.ok');
      if (steady && steady.ok && steady.p) { const pu = UNITS.seriesUnit('Pa', system), pk = Math.max(0, ...Object.values(steady.p)); m += ' ' + t('fluidpower.run.checked.op', { p: UNITS.fmt(Number((pk / pu.k).toPrecision(4))), unit: pu.label }); }
      pal.run.status(m, hasErrors(list) ? 'fp-err' : '');
      return m;
    },
    goto(row) {
      const ids = row.about.map((a) => Number(a.id)).filter((x) => Number.isFinite(x));
      if (!ids.length) return;
      host.select(ids);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const id of ids) { const e = host.doc.get(id); if (!e) continue; const pts = e.type === 'insert' ? [{ x: e.x - 60, y: e.y - 60 }, { x: e.x + 60, y: e.y + 60 }] : e.pts || [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }]; for (const q of pts) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); } }
      if (Number.isFinite(x0)) host.zoomTo({ x0: x0 - 40, y0: y0 - 40, x1: x1 + 40, y1: y1 + 40 });
    },
    async example(id) {
      const spec = exampleSpec(id);
      if (!spec) return t('fluidpower.cmd.unknown', { type: String(id).slice(0, 20) });
      const held = holdsCircuit(host.doc, PARTS);
      const content = buildContent(PARTS, spec);
      let off = { x: 0, y: 0 };
      if (held.holds && held.box) { off = { x: held.box.x0, y: held.box.y0 - 360 }; content.settings = null; }
      host.doc.change('FPEXAMPLE', () => { placeContent(host.doc, PARTS, content, { offset: off, label: 'FPEXAMPLE' }); });
      host.zoomAll();
      const m = t('fluidpower.example.placed', { name: t('fluidpower.example.' + id), parts: spec.parts.length });
      pal.parts && pal.parts.say(m);
      return m;
    },
    async newDrawing() {
      const held = holdsCircuit(host.doc, PARTS);
      if (held.holds && !(await host.confirm(t('fluidpower.pal.new.ask', { n: held.parts }), t('fluidpower.pal.new')))) return t('fluidpower.pal.new.kept');
      const n = clearCircuit(host.doc, PARTS);
      store.clear();
      const m = t('fluidpower.pal.new.done', { n });
      pal.parts && pal.parts.say(m);
      return m;
    },
    exportCsv(shown = false) {
      const list = store.list(); if (!list.length) { pal.run && pal.run.status(t('fluidpower.res.none')); return; }
      host.download('fluidpower-results.csv', toCsv(list, { keys: shown ? store.selected() : null }), 'text/csv');
    },
    exportEvents() { const r = store.ours() || store.list()[0]; if (r) host.download('fluidpower-events.csv', eventsCsv(r), 'text/csv'); },
  };
  ctx.actions = actions;

  // ---- commands, palettes, Properties
  const draw = mountCommands(api, ctx);
  live = mountLive(ctx); ctx.live = live;
  dead.push(() => live.dispose());
  host.afterChange((doc, ops) => { if (relevant(doc, ops)) keepUp(doc, ops, PARTS); });
  host.propsSection && host.propsSection({ key: 'fluidpower', label: t('fluidpower.props.title'), types: ['insert'], first: true, defs: (ents, c) => propDefs(ents, (c && c.doc) || host.doc, { PARTS, t, system }) });

  for (const p of PALETTES) {
    const mount = { parts: mountPartsPalette, run: mountRunPalette, results: mountResultsPalette }[p.id];
    let made = null;
    handles[p.id] = host.palette({ id: p.id, title: t('fluidpower.pal.title.' + p.id), icon: p.icon, side: p.side, render: (el) => { made = mount(ctx); pal[p.id] = made; el.append(made.el); } });
    if (made) pal[p.id] = made;
  }
  recheck();
  // the first time only: Parts and Run are shown (Results appears with the first run); after that the person's own layout holds
  try { if (!getS('pal.seeded', '')) { for (const id of ['parts', 'run']) handles[id] && handles[id].show && handles[id].show(); storage.set('pal.seeded', '1'); } } catch (e) { host.log('palette seed', e); }   // i18n-ignore: developer log

  // FX.812: a click anywhere inside a part's symbol selects it, not only a click on its lines (retried a few times: the view may not be up yet)
  const isPart = (e, d) => { const m = e.type === 'insert' ? readMeta(d.blocks.get(e.block)) : null; return !!(m && m.role === 'part' && PARTS[m.part]); };
  { let tries = 0, off = null; const hook = () => { const v = host.view && host.view(); if (v && v.addInsidePicker) { off = v.addInsidePicker(isPart); return; } if (++tries < 20) { const h = setTimeout(hook, 500); dead.push(() => clearTimeout(h)); } }; hook(); dead.push(() => { if (off) off(); }); }
  // the part selected on the drawing: what its model leaves out, in the Parts palette (Properties shows the same line cut short)
  let lastSel = '';
  const selTimer = setInterval(() => {
    try {
      const ids = [...host.selection()], key = ids.join(',');
      if (key === lastSel) return;
      lastSel = key;
      const e = ids.length === 1 ? host.doc.get(ids[0]) : null;
      const m = e && e.type === 'insert' ? readMeta(host.doc.blocks.get(e.block)) : null;
      if (m && m.role === 'part' && PARTS[m.part] && pal.parts) pal.parts.showInfo(m.part);
    } catch { /* a stale selection */ }
  }, 400);
  dead.push(() => clearInterval(selTimer));

  // ---- the drawing changed: read it again, check it, tell the palettes (after a short wait, so a drag is one read)
  let wait = 0;
  const afterEdit = () => {
    wait = 0; recheck(); const o = store.ours();
    // SG-2463: with the shell's ccStale, a result is out of date only when the circuit read from the drawing is not the one it was run on (a moved label or an undo back to the same circuit changes nothing)
    let same = null; try { if (window.ccStale) { const g = window.ccStale.check('fluidpower:result', read().circuit); same = g.known ? !g.stale : null; } } catch { same = null; }
    if (o && !o.stale && same !== true) { o.stale = true; pal.results && pal.results.refresh(); }
    else if (o && o.stale && same === true) { o.stale = false; pal.results && pal.results.refresh(); }
    if (pal.run && !pal.run.focused() && !editing) pal.run.rebuild(); };
  const offDoc = host.onDoc((kind) => {
    if (kind === 'layers') return;
    dirty = true;
    if (kind === 'load' || kind === 'space') { store.clear(); }
    clearTimeout(wait); wait = setTimeout(afterEdit, 120);
  });
  dead.push(offDoc, () => clearTimeout(wait));
  const offWhatCan = registerWhatCan(ctx, handles);
  dead.push(offWhatCan);
  host.toolbar({ id: 'fluidpower', label: t('fluidpower.name'), tools: [
    { id: 'part', label: t('fluidpower.tool.part'), icon: 'bi-diagram-3', title: t('fluidpower.tool.part.tip'), command: 'FPPART' },
    { id: 'line', label: t('fluidpower.tool.line'), icon: 'bi-bezier2', title: t('fluidpower.tool.line.tip'), command: 'FPLINE' },
    { id: 'run', label: t('fluidpower.tool.run'), icon: 'bi-play-circle', title: t('fluidpower.tool.run.tip'), command: 'FPRUN' },
  ] });

  // ---- the module API another add-on uses
  const moduleApi = {
    version: 1,
    format: FORMAT, formatVersion: VERSION,
    PARTS,
    /** the neutral circuit description of the open drawing: { circuit, problems, notes, info } (the drawing is not changed) */
    readCircuitFromDrawing(a = api) { const d = a && a.doc ? a.doc : host.doc; return readCircuit({ map: d.space, blocks: d.blocks }, { PARTS, FORMAT, VERSION }); },
    /** put a result from elsewhere in the Results palette, labelled with its source; it is drawn dashed over ours. -> its id */
    showResult(a, result, { source = '', label = '', id = '' } = {}) {
      const res = makeResult(result, { id: id || 'ext:' + (source || 'other'), label: label || source || t('fluidpower.res.other'), source });
      store.add(res, null);
      try { handles.results && handles.results.show(); } catch { /* none */ }
      return res.id;
    },
    removeResult: (id) => store.remove(id),
    /** every result in the Results palette, ours (the last run on this drawing) first, each WITH its data as plain arrays: { id, label, source, ok, stale, ms, t, series, units, events, problems, stats }. [] before a run (and after another drawing is opened). */
    results: () => store.list().map(exportResult),
    /** one result by id ('ours' = the last run on this drawing) with its data, or null when there is none (no run yet) */
    result: (id = 'ours') => { const r = store.get(id); return r ? exportResult(r) : null; },
    cursor: { get: () => store.cursor(), set: (x) => store.setCursor(x) },
    units: UNITS,
    run: (circuit, opts) => runner.run(circuit, opts || {}),
    validate,
    onResults: (fn) => store.onChange(fn),
    ctx,
  };
  globalThis.ccFluidPower = moduleApi;
  dead.push(() => { if (globalThis.ccFluidPower === moduleApi) delete globalThis.ccFluidPower; });
  api.onDeactivate(() => { for (const f of dead.splice(0).reverse()) { try { f(); } catch { /* gone */ } } for (const k in handles) { try { handles[k].remove(); } catch { /* gone */ } } pal.parts && pal.parts.dispose && pal.parts.dispose(); pal.results && pal.results.dispose && pal.results.dispose(); });
  return moduleApi;
}
export { PARTS };
