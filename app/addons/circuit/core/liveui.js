/* SPDX-License-Identifier: Apache-2.0 */
/**
 * liveui.js — Live mode of the Circuit add-on (0.12 CL.1), the panel half: the Live switch, run / pause / step / restart, the speed, the colour legend,
 * the list of controls, a rolling scope per scope on the sheet, and the loop that moves the solver forward between paints.
 *
 * The loop runs on requestAnimationFrame but keeps its own budget: at most about 8 ms of solving in a frame, the rest is left to the page. When the
 * circuit cannot be solved as fast as the chosen speed asks, the clock slows (what is owed beyond a quarter second of wall time is let go), the steps
 * keep their size, and the panel says so with the speed it really reached. Nothing is thinned out to catch up.
 */
import * as S from './sheet.js';
import { PARTS } from './parts.js';
import { parseValue } from '../lib/em/index.js';
import { eng, lineChart } from './charts.js';
import { activeFault } from './learncore.js';   // 0.12 round 2: a find-the-fault exercise locks the controls
import { createLive, controlsOf, valueToFrac, fracToValue, fmtSpice, structureKey, COLOR_STOPS } from './live.js';

export const LIVE_CSS = `
.cr-editor{position:relative}
.cr-flow{stroke:#fff;stroke-linecap:round;opacity:.95}
.cr-knob{cursor:grab}.cr-knob:active{cursor:grabbing}.cr-knob:focus{outline:none}
.cr-knob-body{fill:var(--ws-panel-bg,Canvas);stroke:currentColor;stroke-width:1.6}.cr-knob:focus .cr-knob-body{stroke:#2563eb;stroke-width:2.6}
.cr-knob-hand{stroke:#c2410c;stroke-width:2.4;stroke-linecap:round}
.cr-tip{position:absolute;z-index:3;pointer-events:none;background:var(--ws-panel-bg,Canvas);color:inherit;border:1px solid var(--ws-line,rgba(127,127,127,.5));border-radius:.3rem;padding:.25rem .45rem;max-width:18rem;box-shadow:0 2px 8px rgba(0,0,0,.18);font-size:.9em;line-height:1.35}
.cr-live{display:flex;flex-direction:column;gap:.4rem}
.cr-live[hidden]{display:none}
.cr-legend{display:flex;flex-direction:column;gap:.15rem;max-width:26rem}
.cr-legend-bar{height:.6rem;border-radius:.3rem;border:1px solid rgba(127,127,127,.35)}
.cr-legend-ends{display:flex;justify-content:space-between;font-variant-numeric:tabular-nums}
.cr-controls{display:flex;flex-direction:column;gap:.2rem}
.cr-ctl{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center}
.cr-ctl label{min-width:9rem}.cr-ctl input[type=range]{flex:1 1 8rem;min-width:6rem;max-width:16rem}
.cr-clock{font-variant-numeric:tabular-nums;font-weight:600}
.cr-scopes{display:flex;flex-direction:column;gap:.3rem}
`;

const FRAME_BUDGET_MS = 8, BACKLOG_S = 0.25;

export function mountLive(doc, { t, ed, words }) {
  const h = (tag, attrs = {}, kids = []) => { const e = doc.createElement(tag); for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); } e.append(...kids); return e; };
  const icon = (name) => h('i', { class: 'bi bi-' + name, 'aria-hidden': 'true' });   // i18n-ignore: icon class name

  let boundSheet = null, on = false, running = false, sim = null, skey = '', scales = new Map(), speedLog = -3, dtTyped = 0;
  let raf = 0, last = 0, owed = 0, advA = 0, advW = 0, droppedAt = -1e9, lastF = null, scopes = [], scopeAt = 0, lastRange = '';

  // ------------------------------------------------------------------ the panel
  const toggle = h('button', { type: 'button', class: 'cr-btn is-primary btn-plot btn-xs-cc', 'data-cr-live': 'toggle', 'aria-pressed': 'false' }, [icon('activity'), doc.createTextNode(' ' + t('circuit.live.name'))]);
  const clock = h('span', { class: 'cr-clock', 'data-cr-live-clock': '1', role: 'timer' });
  const runBtn = h('button', { type: 'button', class: 'cr-btn btn-line btn-xs-cc', 'data-cr-live': 'run' });
  const stepBtn = h('button', { type: 'button', class: 'cr-btn btn-line btn-xs-cc', 'data-cr-live': 'step' }, [icon('skip-end-fill'), doc.createTextNode(' ' + t('circuit.live.step'))]);
  const resetBtn = h('button', { type: 'button', class: 'cr-btn btn-line btn-xs-cc', 'data-cr-live': 'reset' }, [icon('arrow-counterclockwise'), doc.createTextNode(' ' + t('circuit.live.restart'))]);
  const speedId = 'cr-live-speed';
  const speed = h('input', { id: speedId, type: 'range', min: '-9', max: '3', step: '0.25', value: String(speedLog), 'data-cr-live-speed': '1' });
  const speedText = h('span', { class: 'cr-unit', 'data-cr-live-speedtext': '1' });
  const realBtn = h('button', { type: 'button', class: 'cr-btn btn-line btn-xs-cc', 'data-cr-live': 'realtime', text: t('circuit.live.realtime') });
  const stepId = 'cr-live-dt';
  const dtInput = h('input', { id: stepId, class: 'cr-input field-cc', size: '6', value: '', placeholder: t('circuit.live.auto'), autocomplete: 'off', 'data-cr-live-dt': '1' });
  const status = h('p', { class: 'cr-status', role: 'status', 'data-cr-live-status': '1' });
  const behindNote = h('p', { class: 'cr-note cr-warn', 'data-cr-live-behind': '1', hidden: '' });
  const legend = h('div', { class: 'cr-legend', 'data-cr-live-legend': '1' });
  const legendBar = h('div', { class: 'cr-legend-bar', style: `background:linear-gradient(90deg,${COLOR_STOPS.join(',')})` });   // i18n-ignore: CSS
  const legendLo = h('span', { 'data-cr-live-lo': '1' }), legendHi = h('span', { 'data-cr-live-hi': '1' }), legendMid = h('span', { class: 'cr-unit', text: t('circuit.live.legend.ground') });
  legend.append(h('span', { class: 'cr-unit', text: t('circuit.live.legend') }), legendBar, h('div', { class: 'cr-legend-ends' }, [legendLo, legendMid, legendHi]), h('span', { class: 'cr-unit', text: t('circuit.live.legend.current') }));
  const controlsBox = h('div', { class: 'cr-controls', 'data-cr-live-controls': '1' });
  const scopeBox = h('div', { class: 'cr-scopes', 'data-cr-live-scopes': '1' });
  const bar = h('div', { class: 'cr-row' }, [runBtn, stepBtn, resetBtn, clock]);
  const speedRow = h('div', { class: 'cr-row' }, [h('label', { for: speedId, text: t('circuit.live.speed') }), speed, speedText, realBtn, h('label', { for: stepId, text: t('circuit.live.dt') }), dtInput]);
  const panel = h('div', { class: 'cr-live', hidden: '', 'data-cr-live-panel': '1' }, [bar, speedRow, status, behindNote, legend, controlsBox, scopeBox, h('p', { class: 'cr-note', text: t('circuit.live.note') })]);
  const el = h('div', { class: 'cr-live-root' }, [h('div', { class: 'cr-row' }, [toggle]), panel]);

  const setRunLabel = () => { runBtn.textContent = ''; runBtn.append(icon(running ? 'pause-fill' : 'play-fill'), doc.createTextNode(' ' + t(running ? 'circuit.live.pause' : 'circuit.live.run'))); runBtn.setAttribute('aria-pressed', String(running)); };
  const speedValue = () => Math.pow(10, speedLog);
  const showSpeed = () => { speedText.textContent = t('circuit.live.persecond', { t: eng(speedValue(), 's') }); };
  const say = (s) => { status.textContent = s; };

  // ------------------------------------------------------------------ controls (the list under the legend, and the knobs on the sheet)
  const scaleKey = (c) => c.sym + '|' + c.key;
  const liveControls = () => {
    const sch = ed.sheet, out = [];
    for (const c of controlsOf(sch)) {
      const k = scaleKey(c); let sc = scales.get(k);
      if (!sc) { sc = { min: c.min, max: c.max, log: c.log }; scales.set(k, sc); }
      if (c.kind === 'num') {
        const v = parseValue(c.value);
        if (Number.isFinite(v)) { if (v < sc.min) sc.min = sc.log ? v : v - Math.abs(sc.max - sc.min) * 0.1; if (v > sc.max) sc.max = sc.log ? v : v + Math.abs(sc.max - sc.min) * 0.1; }
        const cc = { ...c, ...sc }; cc.frac = Number.isFinite(v) ? valueToFrac(cc, v) : 0.5; cc.text = eng(v, c.unit && c.unit !== 'Ω' ? c.unit : c.unit); cc.label = t('param.' + c.key); out.push(cc);
      } else out.push({ ...c, label: t('param.' + c.key), text: c.value === 'yes' ? t('circuit.live.on') : t('circuit.live.off'), frac: c.value === 'yes' ? 1 : 0 });
    }
    return out;
  };
  /** While a find-the-fault exercise is on, no knob, slider, switch or typed value of ANY part acts: a control on the faulted part would repair it, and locking only that part would show which one it is. */
  const locked = () => !!activeFault();
  const attrOf = (symId, key) => String(ed.sheet.symbol(symId)?.attrs[key] ?? '');
  const apply = (symId, key, text) => {
    if (locked()) return;
    if (!S.setValue(ed.sheet, symId, key, text)) return;
    if (sim && sim.setParam(symId, key, text) === 'rebuild') restart(running);
    ed.redraw();
    if (!running) paintOnce();
  };
  const host = {
    wire(id) {
      if (!sim || !lastF) return null;
      const w = ed.sheet.wires.find((q) => q.id === id); if (!w) return null;
      const node = sim.nodeOfWire(w); if (node === undefined) return null;
      return { color: sim.colorOf(lastF.nodeV.get(node) ?? 0, lastF), flow: lastF.wireFlow.get(id) || 0 };
    },
    indicator: (symId) => (sim && lastF && lastF.ind ? lastF.ind.get(symId) || null : null),   // lamp, LED, display, buzzer, relay, fuse state (liveind.js)
    controls: (symId) => (on && sim && !locked() ? liveControls().filter((c) => c.sym === symId) : []),
    set(symId, key, text) { apply(symId, key, text); },
    toggle(symId, key) { apply(symId, key, attrOf(symId, key) === 'yes' ? 'no' : 'yes'); },
    knob(symId, key, frac) {
      const c = liveControls().find((q) => q.sym === symId && q.key === key); if (!c) return;
      apply(symId, key, fmtSpice(fracToValue(c, frac)));
    },
    hover(kind, id) {
      if (!sim || !lastF) return null;
      const rows = kind === 'sym' ? sim.readings(id, lastF) : sim.wireReading(id, lastF);
      const s = kind === 'sym' ? ed.sheet.symbol(id) : null;
      const head = s && (s.tag || s.type) ? [s.tag + (s.type !== 'GND' ? '  ' + (PARTS[s.type] ? t('part.' + s.type) : '') : '')] : [];
      return [...head, ...rows.map((r) => t(r.key, r.vars))];
    },
  };

  let listKey = '';
  function renderControls() {
    const lk = locked(), cs = on && sim && !lk ? liveControls() : [], key = (lk ? 'locked|' : '') + JSON.stringify(cs.map((c) => [c.sym, c.key, c.value]));
    if (key === listKey) return; listKey = key;
    if (doc.activeElement && controlsBox.contains(doc.activeElement) && doc.activeElement.type === 'text') return;   // do not pull a field out from under a typist
    controlsBox.textContent = '';
    if (lk) { controlsBox.append(h('p', { class: 'cr-note', 'data-cr-live-locked': '1', text: t('circuit.live.locked') })); return; }
    if (!cs.length) { controlsBox.append(h('p', { class: 'cr-note', text: t('circuit.live.nocontrols') })); return; }
    for (const c of cs) {
      const id = 'cr-lc-' + c.sym + '-' + c.key, row = h('div', { class: 'cr-ctl', 'data-cr-live-ctl': c.sym + '|' + c.key });
      row.append(h('label', { for: id, text: (c.tag || c.type) + ' ' + c.label }));
      if (c.kind === 'bool') {
        const cb = h('input', { id, type: 'checkbox', 'data-cr-live-field': c.key }); cb.checked = c.value === 'yes';
        cb.addEventListener('change', () => { apply(c.sym, c.key, cb.checked ? 'yes' : 'no'); ed.commit(); });
        row.append(cb);
      } else {
        const rg = h('input', { id, type: 'range', min: '0', max: '1000', step: '1', value: String(Math.round(c.frac * 1000)), 'data-cr-live-slider': c.key });
        const tx = h('input', { class: 'cr-input field-cc', size: '7', value: c.value, 'aria-label': (c.tag || c.type) + ' ' + c.label, autocomplete: 'off', 'data-cr-live-field': c.key });
        rg.addEventListener('input', () => { const cur = liveControls().find((q) => q.sym === c.sym && q.key === c.key); if (!cur) return; const txt = fmtSpice(fracToValue(cur, rg.value / 1000)); tx.value = txt; apply(c.sym, c.key, txt); });
        rg.addEventListener('change', () => ed.commit());
        const fin = () => { const v = parseValue(tx.value); tx.classList.toggle('is-bad', !Number.isFinite(v)); apply(c.sym, c.key, tx.value.trim()); ed.commit(); };
        tx.addEventListener('change', fin);
        row.append(rg, tx, h('span', { class: 'cr-unit', text: c.unit }));
      }
      controlsBox.append(row);
    }
  }

  // ------------------------------------------------------------------ the session
  function drawScopes(force) {
    const now = performance.now(); if (!force && now - scopeAt < 150) return; scopeAt = now;
    if (!sim) return;
    scopeBox.textContent = '';
    for (const sc of scopes) {
      const tr = sim.trace(sc.node); if (!tr || tr.t.length < 2) continue;
      const win = Math.max(sim.tau * 12, sim.dt * 40), t1 = tr.t[tr.t.length - 1], t0 = t1 - win;
      let i0 = 0; while (i0 < tr.t.length - 2 && tr.t[i0] < t0) i0++;
      const n = tr.t.length - i0, stride = Math.max(1, Math.floor(n / 500)), xs = [], ys = [];
      for (let i = i0; i < tr.t.length; i += stride) { xs.push(tr.t[i] - t1); ys.push(tr.v[i]); }
      scopeBox.append(lineChart(doc, { x: xs, series: [{ name: sc.tag + ' (' + (sc.node === '0' ? t('res.ground') : sc.node) + ')', y: ys }], xlabel: t('circuit.live.scope.x'), ylabel: t('res.volts'), label: t('res.scope'), height: 150 }));
    }
  }
  function paintOnce() {
    if (!sim) return;
    lastF = sim.frame(); ed.liveFrame(0); readout();
  }
  function readout() {
    clock.textContent = sim ? t('circuit.live.time', { t: eng(sim.t, 's') }) : '';
    if (lastF) {
      const r = lastF.lo + ',' + lastF.hi;
      if (r !== lastRange) { lastRange = r; legendLo.textContent = eng(lastF.lo, 'V'); legendHi.textContent = eng(lastF.hi, 'V'); }
    }
  }
  function restart(keepRunning, why) {
    stopLoop();
    sim = null; lastF = null; owed = 0; advA = 0; advW = 0; droppedAt = -1e9; lastRange = '';
    const r = createLive(ed.sheet, { dt: dtTyped > 0 ? dtTyped : undefined });
    scopeBox.textContent = ''; scopes = [];
    if (!r.ok) {
      running = false; setRunLabel(); ed.setLive(null); listKey = ''; controlsBox.textContent = ''; behindNote.hidden = true;
      status.textContent = ''; for (const p of r.problems) status.append(h('div', { class: 'cr-warn', text: words(p) }));
      clock.textContent = ''; return false;
    }
    sim = r; boundSheet = ed.sheet; sim.resetScale(); scales = new Map();
    scopes = r.net.instruments.filter((i) => i.type === 'SCOPE').map((i) => ({ ...i })); for (const sc of scopes) if (sc.node !== '0') sim.watch(sc.node);
    ed.setLive(host);
    skey = structureKey(ed.sheet); listKey = '';
    running = !!keepRunning;
    say(why ? t(why) : '');
    ed.setLive(host); paintOnce(); renderControls(); setRunLabel(); showSpeed();
    if (running) startLoop();
    return true;
  }
  const defaultSpeed = (tau) => Math.max(-9, Math.min(3, Math.round(Math.log10(tau * 2) * 4) / 4));

  function frame(now) {
    raf = 0; if (!on || !sim || !running) return;
    const wall = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    const want = wall * speedValue(); owed += want;
    const t0 = performance.now(); let did = 0;
    while (owed >= sim.dt * 0.999 && performance.now() - t0 < FRAME_BUDGET_MS) { if (!sim.step()) break; owed -= sim.dt; did += sim.dt; }
    if (sim.failed) { running = false; setRunLabel(); say(t(sim.failed.key, sim.failed.vars) + ' ' + t('circuit.live.nosolve.fix')); paintOnce(); return; }
    const cap = Math.max(BACKLOG_S * speedValue(), sim.dt * 2);
    if (owed > cap) { owed = cap; droppedAt = now; }   // the clock slows; the steps keep their size
    advA = advA * 0.94 + did; advW = advW * 0.94 + want;
    const behind = now - droppedAt < 1500, ratio = advW > 0 ? Math.min(1, advA / advW) : 1;
    behindNote.hidden = !behind;
    if (behind) behindNote.textContent = t('circuit.live.behind', { ratio: ratio < 0.01 ? '<1%' : Math.round(ratio * 100) + '%', speed: eng(speedValue() * ratio, 's') });
    lastF = sim.frame(); ed.liveFrame(wall); readout(); renderControls(); drawScopes(false);
    raf = requestAnimationFrame(frame);
  }
  function startLoop() { if (raf || !on) return; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  const setRunning = (v) => { if (!sim) return; running = v; setRunLabel(); if (v) { if (sim.failed) restart(true); else startLoop(); } else { stopLoop(); paintOnce(); drawScopes(true); } };
  runBtn.addEventListener('click', () => setRunning(!running));
  stepBtn.addEventListener('click', () => { if (!sim) return; running = false; setRunLabel(); stopLoop(); sim.step(); paintOnce(); renderControls(); drawScopes(true); if (sim.failed) say(t(sim.failed.key, sim.failed.vars) + ' ' + t('circuit.live.nosolve.fix')); });
  resetBtn.addEventListener('click', () => { restart(running); });
  speed.addEventListener('input', () => { speedLog = Number(speed.value); showSpeed(); });
  realBtn.addEventListener('click', () => { speedLog = 0; speed.value = '0'; showSpeed(); });
  dtInput.addEventListener('change', () => { const v = parseValue(dtInput.value); dtTyped = Number.isFinite(v) && v > 0 ? v : 0; dtInput.classList.toggle('is-bad', dtInput.value.trim() !== '' && !dtTyped); if (sim) { if (dtTyped) sim.setStep(dtTyped); else restart(running); } });

  function setOn(v) {
    if (v === on) return; on = v; toggle.setAttribute('aria-pressed', String(v)); panel.hidden = !v;
    if (!v) { stopLoop(); running = false; sim = null; lastF = null; ed.setLive(null); scopeBox.textContent = ''; controlsBox.textContent = ''; listKey = ''; say(''); return; }
    const ok = restart(true);
    if (ok) { speedLog = defaultSpeed(sim.tau); speed.value = String(speedLog); showSpeed(); say(t('circuit.live.started', { tau: eng(sim.tau, 's'), dt: eng(sim.dt, 's') })); }
  }
  toggle.addEventListener('click', () => setOn(!on));

  /** The sheet changed (a value typed, a part added): take the values into the run, or start it again from the operating point. */
  function sync() {
    if (!on) return;
    if (!sim) { restart(running); return; }
    if (structureKey(ed.sheet) !== skey) { restart(running, 'circuit.live.restarted'); return; }
    if (ed.sheet !== boundSheet) { sim.rebind(ed.sheet); boundSheet = ed.sheet; }
    for (const s of ed.sheet.symbols) {
      const prev = sim.attrs.get(s.id); if (!prev) { restart(running, 'circuit.live.restarted'); return; }
      for (const k of Object.keys(s.attrs)) {
        if (k === 'x' || k === 'y' || k === 'rot') continue;
        if (String(s.attrs[k]) !== String(prev[k])) { if (locked() || sim.setParam(s.id, k, s.attrs[k]) === 'rebuild') { restart(running, 'circuit.live.restarted'); return; } }   // locked: a value typed in the inspector starts the run again through the faulted netlist, whichever part it is
      }
    }
    if (!running) paintOnce();
    renderControls();
  }

  return {
    el, sync, isOn: () => on, setOn,
    state: () => ({ on, running, t: sim ? sim.t : 0, steps: sim ? sim.steps : 0, dt: sim ? sim.dt : 0, speed: speedValue(), failed: sim ? sim.failed : null, behind: !behindNote.hidden }),
    sim: () => sim, run: setRunning, step: () => stepBtn.click(),
    setSpeed(log10) { speedLog = log10; speed.value = String(log10); showSpeed(); },
    dispose() { setOn(false); },
  };
}
