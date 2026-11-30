/* SPDX-License-Identifier: Apache-2.0 */
/**
 * livecanvas.js — Live mode on the MAIN drawing: the command CRLIVE and the functions on globalThis.ccCircuitDrawing.live (0.12 CL.11).
 *
 *   CRLIVE         not running: reads the circuit from the drawing and starts Live (the overlay appears over the canvas).
 *                  running: asks  Pause / Step / Speed / Keep / Stop  (Enter = Stop, the drawing is exactly as it was).
 *   ccCircuitDrawing.live = { start(opts), pause(), resume(), step(), speed(secondsPerSecond), stop({ keep }), state(), advance(seconds), ... }
 *
 * The drawing is never edited while Live runs, and the overlay is not part of it (never saved, never in undo). A switch flipped or a value turned lives in
 * the session only. Stop discards those changes; Keep (the bar's Keep button, `stop({ keep: true })`, or K at the prompt) writes the changed controls into
 * the blocks' attributes (CLOSED for a switch, VALUE and the like for numbers) in ONE undo step "CRLIVE keep", and the switch picture follows (the keeper
 * of core/drawkeep.js runs inside that same step). Live stops by itself when the add-on is switched off, and when the drawing in the window is replaced
 * (another drawing tab, a file opened, the drawing closed) or a layout is opened. A change made on the drawing while Live runs (a part moved, a value typed,
 * a wire added) starts the run again from its operating point with the person's own switch and knob changes kept.
 */
import { attTag } from './drawblocks.js';
import { createLiveDrawing } from './livedrawing.js';
import { mountOverlay } from './liveoverlay.js';
import { eng } from './charts.js';
import { activeFault } from './learncore.js';   // 0.12 CL.10: a find-the-fault exercise locks the switches, knobs and Keep, as the window's Live does

const FRAME_BUDGET_MS = 8, BACKLOG_S = 0.25;
const defaultSpeed = (tau) => Math.max(-9, Math.min(3, Math.round(Math.log10(tau * 2) * 4) / 4));

export function mountLiveCanvas(api, { t }) {
  let live = null;   // the running Live: { doc, session, overlay, running, speedLog, raf, ... }
  const say = (s) => api.print(s);
  const hasDom = () => typeof document !== 'undefined' && typeof window !== 'undefined';
  const srcOf = (doc) => ({ map: doc.space, blocks: doc.blocks });
  const viewOf = () => (hasDom() && window.cadcraft && window.cadcraft.doc === api.doc ? window.cadcraft.view : null);

  function state() {
    if (!live) return { on: false };
    const s = live.session, sim = s.sim;
    return {
      on: true, running: live.running, paused: !live.running, t: sim.t, steps: sim.steps, dt: sim.dt, speed: Math.pow(10, live.speedLog), tau: sim.tau, failed: sim.failed,
      parts: s.model.parts.length, wires: s.model.wires.length, changes: s.changes().length, overlay: !!live.overlay, behind: live.behind, restarts: live.restarts,
      frameMs: live.frameMs,
    };
  }

  function start(opts = {}) {
    if (live) return { ok: true, already: true, ...state() };
    const doc = api.doc;
    const session = createLiveDrawing(srcOf(doc), { dt: opts.dt });
    if (!session.ok) { for (const p of [...(session.read || []), ...session.problems]) say(t(p.key, p.vars || {})); return { ok: false, problems: session.problems }; }
    live = { doc, session, overlay: null, running: !opts.paused, speedLog: Number.isFinite(opts.speed) && opts.speed > 0 ? Math.log10(opts.speed) : defaultSpeed(session.sim.tau), raf: 0, last: 0, owed: 0, advA: 0, advW: 0, droppedAt: -1e9, behind: false,
      lastFrame: null, dirty: true, restartAt: 0, restarts: 0, frameMs: 0, pending: false, pointer: null, drag: null, hold: null, hoverKey: '', viewKey: '', offs: [] };
    const view = viewOf();
    if (view && !opts.headless) {
      live.view = view;
      live.overlay = mountOverlay({
        view, getSession: () => live?.session, t,
        actions: { pause: () => (live.running ? pause() : resume()), step: () => step(), keep: () => stop({ keep: true }), stop: () => stop({ keep: false }), speed: (v) => speed(Math.pow(10, v)) },
      });
      live.overlay.build();
      attachPointer(view);
    }
    live.offs.push(api.doc.on((kind) => {
      if (!live) return;
      if (kind === 'load' || kind === 'space') { stopWith('circuit.live.draw.left'); return; }   // another drawing tab, a file opened, the drawing closed, a layout opened
      if (kind === 'layers') return;
      live.pending = true;                                                                       // an edit on the drawing: read it again at the next frame
    }));
    if (hasDom()) live.raf = requestAnimationFrame(loop);
    say(t('circuit.live.draw.started', { tau: eng(session.sim.tau, 's'), dt: eng(session.sim.dt, 's'), parts: session.model.parts.length }));
    paintNow();
    return { ok: true, ...state() };
  }

  function stopWith(key) { const r = stop({ keep: false, quiet: true }); if (key) say(t(key)); return r; }

  function stop({ keep = false, quiet = false } = {}) {
    if (!live) return { stopped: false };
    if (keep && activeFault()) keep = false;   // locked during an exercise
    const L = live, changes = L.session.changes();
    live = null;
    if (L.raf) cancelAnimationFrame(L.raf);
    for (const off of L.offs) { try { off(); } catch { /* gone */ } }
    for (const fn of L.detach || []) { try { fn(); } catch { /* gone */ } }
    if (L.hold) { /* a held push button just lets go with the session */ }
    L.overlay?.destroy();
    let kept = 0;
    if (keep && changes.length) {
      const doc = L.doc;
      doc.change('CRLIVE keep', () => {
        for (const ch of changes) {
          const e = doc.space.get(ch.id); if (!e || e.type !== 'insert') continue;
          doc.update(ch.id, { ...e, attrs: { ...(e.attrs || {}), [attTag(ch.key)]: ch.to } }, doc.space); kept++;
        }
      });
    }
    if (!quiet) say(keep ? t('circuit.live.draw.kept', { n: kept }) : t(changes.length ? 'circuit.live.draw.discarded' : 'circuit.live.draw.stopped', { n: changes.length }));
    return { stopped: true, kept, changes };
  }

  function pause() { if (!live) return state(); live.running = false; paintNow(); return state(); }
  function resume() { if (!live) return state(); if (live.session.sim.failed) restart(); live.running = true; live.last = performance.now(); return state(); }
  function step() { if (!live) return state(); live.running = false; live.session.sim.step(); paintNow(); return state(); }
  /** Seconds of circuit time per second of real time. */
  function speed(v) { if (!live || !(v > 0)) return state(); live.speedLog = Math.max(-9, Math.min(3, Math.log10(v))); live.overlay?.syncUi({ running: live.running, speedLog: live.speedLog }); return state(); }
  /** Move the circuit forward by `seconds` at once (whole steps), as the tests do; the overlay follows. */
  function advance(seconds) { if (!live) return state(); live.session.sim.advance(seconds); paintNow(); return state(); }

  /** Read the drawing again (it changed) or after a change the solver cannot take in place; the person's own control changes are kept. */
  function restart() {
    const L = live; if (!L) return;
    const old = L.session, ns = createLiveDrawing(srcOf(L.doc), { overrides: old.overrides, oldBase: old.base });
    if (!ns.ok) { for (const p of ns.problems) say(t(p.key, p.vars || {})); stopWith('circuit.live.draw.cannot'); return; }
    L.session = ns; L.restarts++; L.owed = 0; L.lastFrame = null;
    L.overlay?.build();
    say(t('circuit.live.restarted'));
    paintNow();
  }

  function paintNow() {
    const L = live; if (!L) return;
    L.lastFrame = L.session.frame();
    L.overlay?.paint(L.lastFrame, 0);
    L.overlay?.clock(t('circuit.live.time', { t: eng(L.session.sim.t, 's') }));
    L.overlay?.syncUi({ running: L.running, speedLog: L.speedLog });
  }

  function loop(now) {
    const L = live; if (!L) return;
    L.raf = requestAnimationFrame(loop);
    const t0 = performance.now(), wall = Math.min(0.1, Math.max(0, (now - L.last) / 1000)); L.last = now;
    if (L.pending) { L.pending = false; restart(); if (!live) return; }
    const sim = L.session.sim;
    let stepped = false;
    if (L.running) {
      L.owed += wall * Math.pow(10, L.speedLog);
      let did = 0;
      while (L.owed >= sim.dt * 0.999 && performance.now() - t0 < FRAME_BUDGET_MS) { if (!sim.step()) break; L.owed -= sim.dt; did += sim.dt; stepped = true; }
      if (sim.failed) { L.running = false; say(t(sim.failed.key, sim.failed.vars) + ' ' + t('circuit.live.nosolve.fix')); stepped = true; }
      const cap = Math.max(BACKLOG_S * Math.pow(10, L.speedLog), sim.dt * 2);
      if (L.owed > cap) { L.owed = cap; L.droppedAt = now; }
      L.advA = L.advA * 0.94 + did; L.advW = L.advW * 0.94 + wall * Math.pow(10, L.speedLog);
      L.behind = now - L.droppedAt < 1500;
      if (L.behind) L.overlay?.say(t('circuit.live.behind', { ratio: Math.round(Math.min(1, L.advW > 0 ? L.advA / L.advW : 1) * 100) + '%', speed: eng(Math.pow(10, L.speedLog) * Math.min(1, L.advW > 0 ? L.advA / L.advW : 1), 's') })); else L.overlay?.say('');
    }
    const ov = L.overlay;
    if (ov) {
      const v = L.view, key = [v.cx, v.cy, v.zoom, v.tw, v.w, v.h, v.x0, v.y0, v.dpr].join(',');
      if (key !== L.viewKey) { L.viewKey = key; ov.layout(); }
      if (stepped || L.dirty || L.running) { L.dirty = false; L.lastFrame = L.session.frame(); ov.paint(L.lastFrame, L.running ? wall : 0); ov.clock(t('circuit.live.time', { t: eng(sim.t, 's') })); ov.syncUi({ running: L.running, speedLog: L.speedLog }); }
      if (L.pointer && L.lastFrame) hover();
    }
    L.frameMs = L.frameMs * 0.9 + (performance.now() - t0) * 0.1;
  }

  /** A hover reading for the part or wire under the pointer. */
  function hover() {
    const L = live, p = L.pointer, ov = L.overlay; if (!p) return;
    const h = ov.hit(p.x, p.y);
    if (!h || h.kind === 'knob') { ov.hideTip(); L.hoverKey = ''; if (h) { const part = L.session.model.parts.find((q) => q.id === h.id); showFor(part, p); } return; }
    if (h.kind === 'part') showFor(L.session.model.parts.find((q) => q.id === h.id), p);
    else { const rows = L.session.hoverRows('wire', h.id, L.lastFrame).map((r) => t(r.key, r.vars)); ov.showTip(p.x, p.y, rows); }
  }
  function showFor(part, p) {
    const L = live, rows = L.session.hoverRows('part', part.id, L.lastFrame).map((r) => t(r.key, r.vars));
    const ctl = L.session.controls().find((c) => c.id === part.id);
    const head = (part.tag ? part.tag + '  ' : '') + t('part.' + part.type);
    L.overlay.showTip(p.x, p.y, [head, ...rows, ...(ctl ? [t(ctl.kind === 'bool' ? (ctl.momentary ? 'circuit.live.draw.hint.hold' : 'circuit.live.draw.hint.click') : 'circuit.live.draw.hint.drag')] : [])]);
  }

  // ---- the pointer: only a press on a control is taken; everything else is CadCraft's
  function attachPointer(view) {
    const el = view.over, rel = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const apply = (id, key, text) => { const L = live; if (!L) return; const r = L.session.set(id, key, text); L.dirty = true; if (r === 'rebuild') L.pending = true; };
    const down = (e) => {
      const L = live; if (!L || e.button !== 0 || activeFault()) return;
      const p = rel(e), h = L.overlay.hit(p.x, p.y); if (!h) return;
      const ctls = L.session.controls().filter((c) => c.id === h.id);
      if (!ctls.length) return;
      let c;
      if (h.kind === 'knob') c = ctls.find((q) => q.key === h.key);
      else c = ctls.find((q) => q.kind === 'bool') || ctls.find((q) => q.kind === 'num');
      if (!c) return;
      e.preventDefault(); e.stopImmediatePropagation();
      try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
      L.owns = e.pointerId;
      if (c.kind === 'bool') {
        if (c.momentary) { L.hold = { id: c.id, key: c.key }; apply(c.id, c.key, 'yes'); }
        else L.session.toggle(c.id, c.key), (L.dirty = true);
      } else L.drag = { id: c.id, key: c.key, f0: c.frac, x0: e.clientX, y0: e.clientY };
      if (L.running === false) paintNow();
    };
    const move = (e) => {
      const L = live; if (!L) return;
      L.pointer = rel(e);
      if (L.drag) {
        e.stopImmediatePropagation();
        const d = L.drag; L.session.knob(d.id, d.key, Math.max(0, Math.min(1, d.f0 + ((e.clientX - d.x0) - (e.clientY - d.y0)) / 180))); L.dirty = true;
        if (!L.running) paintNow();
      } else if (L.owns !== undefined) e.stopImmediatePropagation();
    };
    const up = (e) => {
      const L = live; if (!L || L.owns === undefined || e.pointerId !== L.owns) return;
      e.stopImmediatePropagation(); L.owns = undefined;
      if (L.hold) { const hd = L.hold; L.hold = null; apply(hd.id, hd.key, 'no'); }
      L.drag = null; L.dirty = true;
      if (!L.running) paintNow();
    };
    const leave = () => { const L = live; if (L) { L.pointer = null; L.overlay?.hideTip(); } };
    el.addEventListener('pointerdown', down, true); el.addEventListener('pointermove', move, true);
    el.addEventListener('pointerup', up, true); el.addEventListener('pointercancel', up, true); el.addEventListener('pointerleave', leave);
    live.detach = [() => el.removeEventListener('pointerdown', down, true), () => el.removeEventListener('pointermove', move, true), () => el.removeEventListener('pointerup', up, true), () => el.removeEventListener('pointercancel', up, true), () => el.removeEventListener('pointerleave', leave)];
  }

  // ---- the command
  const opt = (k, l) => api.commands.option(k, l);
  api.commands.add('CRLIVE', [], async (c) => {
    if (!live) { start(); return; }
    const r = await c.keyword(t('circuit.live.draw.ask'), { options: [opt('P', t('circuit.live.draw.opt.pause')), opt('S', t('circuit.live.step')), opt('V', t('circuit.live.speed')), opt('K', t('circuit.live.draw.opt.keep')), opt('X', t('circuit.live.draw.opt.stop'))], default: 'X' });
    const k = String(r?.option ?? r ?? '').toUpperCase();
    if (k === 'P') { live?.running ? pause() : resume(); say(t(live?.running ? 'circuit.live.run' : 'circuit.live.pause')); }
    else if (k === 'S') step();
    else if (k === 'V') { const n = await c.number(t('circuit.live.draw.ask.speed'), { default: live ? Math.pow(10, live.speedLog) : 1 }); const v = Number(n?.value ?? n); if (v > 0) speed(v); }
    else if (k === 'K') stop({ keep: true });
    else if (k === 'X') stop({ keep: false });
  }, { help: () => t('circuit.live.draw.cmd.help') });

  api.onDeactivate(() => { stop({ keep: false, quiet: true }); if (globalThis.ccCircuitDrawing) delete globalThis.ccCircuitDrawing.live; });

  /** How long one frame of work takes for the circuit on the drawing now: n x (one solver step, the frame's currents and states, the overlay paint). */
  function probe(n = 30) {
    if (!live) return null;
    const L = live, was = L.running; L.running = false;
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { L.session.sim.step(); L.lastFrame = L.session.frame(); L.overlay?.paint(L.lastFrame, 0.016); }
    const ms = (performance.now() - t0) / n; L.running = was;
    return { ms, parts: L.session.model.parts.length, wires: L.session.model.wires.length, n };
  }

  const liveApi = {
    start, stop, pause, resume, step, speed, advance, state, probe,
    session: () => live?.session ?? null, overlay: () => live?.overlay?.el ?? null,
    /** Where a part is on the screen (CSS pixels of the page), for tests and for the palette lane. */
    screenOf(tag) {
      const L = live; if (!L?.view) return null;
      const p = L.session.model.parts.find((q) => q.tag === tag); if (!p) return null;
      const s = L.view.toScreen((p.box.x0 + p.box.x1) / 2, (p.box.y0 + p.box.y1) / 2), r = L.view.over.getBoundingClientRect();
      return { x: r.left + s.x + (L.view.x0 || 0), y: r.top + s.y + (L.view.y0 || 0) };
    },
  };
  return liveApi;
}
