/* SPDX-License-Identifier: Apache-2.0 */
/**
 * liveoverlay.js — Live mode on the MAIN drawing, the page half (0.12 CL.11). The picture is an SVG laid over CadCraft's canvas, kept in step with the
 * canvas's own view (pan, zoom, turn) every frame; it is NOT part of the drawing: nothing is added to the drawing or to the undo stack while it runs.
 *
 * What is drawn: each drawn wire in the colour of its net's voltage (thicker with more current), small dots moving along it the way the current flows,
 * the state of lamps, LEDs, the seven-segment display, buzzer, relay and fuse on the part, a small knob under each part that has a number to turn, a
 * legend and the clock with run / step / keep / stop in a small bar, and a hover reading for the part or wire under the pointer.
 * Pointer: the overlay does not take the pointer (it is pointer-events: none). A capture listener on the canvas takes ONLY a press on a part that has a
 * control (a switch or push button: click flips it, a push button is held while the pointer is down; a part with a number: drag the part or its knob);
 * everything else goes to CadCraft as always.
 */
import { PARTS } from './parts.js';
import { INDICATED } from './liveind.js';
import { insertM, applyM } from './drawblocks.js';
import { voltageColor, COLOR_STOPS } from './live.js';
import { eng } from './charts.js';

const NS = 'http://www.w3.org/2000/svg';
const LIT = '#facc15', LED_ON = '#f97316', SEG_ON = '#ef4444', ALERT = '#dc2626';
const SEG_LINES = { a: [-10, -42, 10, -42], b: [12, -38, 12, -18], c: [12, -12, 12, 8], d: [-10, 14, 10, 14], e: [-12, -12, -12, 8], f: [-12, -38, -12, -18], g: [-10, -15, 10, -15] };

export const OVERLAY_CSS = `
.cr-lc{position:absolute;pointer-events:none;overflow:hidden;z-index:6;font:12px/1.35 system-ui,sans-serif}
.cr-lc svg{position:absolute;inset:0;width:100%;height:100%;overflow:hidden}
.cr-lc-hud{position:absolute;left:8px;top:8px;pointer-events:auto;background:var(--ws-panel-bg,Canvas);color:CanvasText;border:1px solid rgba(127,127,127,.5);border-radius:6px;padding:6px 8px;display:flex;flex-direction:column;gap:4px;max-width:260px;box-shadow:0 2px 8px rgba(0,0,0,.2)}
.cr-lc-hud button{font:inherit;padding:2px 8px;border:1px solid rgba(127,127,127,.6);border-radius:4px;background:transparent;color:inherit;cursor:pointer}
.cr-lc-hud button:hover{background:rgba(37,99,235,.14)}
.cr-lc-row{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
.cr-lc-bar{height:8px;border-radius:4px;border:1px solid rgba(127,127,127,.35)}
.cr-lc-ends{display:flex;justify-content:space-between;font-variant-numeric:tabular-nums}
.cr-lc-tip{position:absolute;pointer-events:none;background:var(--ws-panel-bg,Canvas);color:CanvasText;border:1px solid rgba(127,127,127,.5);border-radius:5px;padding:4px 7px;max-width:280px;box-shadow:0 2px 8px rgba(0,0,0,.2)}
.cr-lc-note{opacity:.8}
.cr-lc-clock{font-variant-numeric:tabular-nums;font-weight:600}
`;

const sv = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, String(attrs[k])); if (parent) parent.append(e); return e; };
const hh = (tag, attrs = {}, kids = []) => { const e = document.createElement(tag); for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); } e.append(...kids); return e; };

/** The extra picture a lamp, LED, display, buzzer, relay or fuse gets, in the part's own coordinates (as the add-on window draws it). → { update(state) } */
function makeIndicator(type, ov) {
  const def = PARTS[type];
  if (type === 'LLAMP' || type === 'LAMP') {
    const r = def.circle || 14, halo = sv('circle', { cx: 0, cy: 0, r: r + 7, fill: LIT, opacity: 0 }, ov), body = sv('circle', { cx: 0, cy: 0, r: r - 1, fill: LIT, opacity: 0 }, ov);
    return { update(x) { const k = x ? x.glow : 0; body.setAttribute('opacity', String(k ? 0.25 + 0.75 * k : 0)); halo.setAttribute('opacity', String(0.45 * k)); ov.setAttribute('data-lit', x && x.on ? '1' : '0'); ov.setAttribute('data-glow', k.toFixed(3)); body.setAttribute('fill', x && x.over ? ALERT : LIT); } };
  }
  if (type === 'LED') {
    const halo = sv('circle', { cx: 0, cy: 0, r: 22, fill: LED_ON, opacity: 0 }, ov), tri = sv('path', { d: 'M-10-12V12L10 0Z', fill: LED_ON, opacity: 0 }, ov);
    return { update(x) { const k = x ? x.glow : 0; tri.setAttribute('opacity', String(k ? 0.3 + 0.7 * k : 0)); halo.setAttribute('opacity', String(0.4 * k)); ov.setAttribute('data-lit', x && x.on ? '1' : '0'); ov.setAttribute('data-glow', k.toFixed(3)); tri.setAttribute('fill', x && x.over ? ALERT : LED_ON); } };
  }
  if (type === 'SEG7') {
    const segs = {};
    for (const [k, [x1, y1, x2, y2]] of Object.entries(SEG_LINES)) segs[k] = sv('line', { x1, y1, x2, y2, stroke: SEG_ON, 'stroke-width': 4.5, 'stroke-linecap': 'round', opacity: 0.12 }, ov);
    return { update(x) { const on = x ? x.segments : ''; for (const k in segs) segs[k].setAttribute('opacity', on.includes(k) ? '1' : '0.12'); ov.setAttribute('data-segments', on); ov.setAttribute('data-value', x && x.segments ? String(x.value) : ''); } };
  }
  if (type === 'BUZZER') {
    const body = sv('circle', { cx: 0, cy: 0, r: 15, fill: LED_ON, opacity: 0 }, ov), waves = sv('path', { d: 'M-22-8q-6 8 0 16M-28-12q-10 12 0 24', fill: 'none', stroke: LED_ON, 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: 0 }, ov);
    return { update(x) { const on = !!(x && x.on); body.setAttribute('opacity', on ? '0.55' : '0'); waves.setAttribute('opacity', on ? '1' : '0'); ov.setAttribute('data-lit', on ? '1' : '0'); } };
  }
  if (type === 'RELAY') {
    const coil = sv('rect', { x: -24, y: -16, width: 16, height: 32, fill: LIT, opacity: 0 }, ov), arm = sv('path', { d: 'M28 0L22-26', fill: 'none', stroke: LED_ON, 'stroke-width': 2.6, 'stroke-linecap': 'round', opacity: 0 }, ov);
    return { update(x) { const on = !!(x && x.on); coil.setAttribute('opacity', on ? '0.8' : '0'); arm.setAttribute('opacity', on ? '1' : '0'); ov.setAttribute('data-lit', on ? '1' : '0'); } };
  }
  const x1 = sv('path', { d: 'M-20-10L20 10M-20 10L20-10', fill: 'none', stroke: ALERT, 'stroke-width': 3, 'stroke-linecap': 'round', display: 'none' }, ov);   // FUSE
  return { update(x) { const b = !!(x && x.blown); x1.setAttribute('display', b ? '' : 'none'); ov.setAttribute('data-lit', b ? '1' : '0'); } };
}

/**
 * mountOverlay({ view, session, t, actions }) → overlay
 *   actions = { pause(), step(), keep(), stop(), speed(log10), isRunning(), speedLog(), setControl(id, key, kind, v) }
 *   overlay: paint(frame, wall, force), layout(), say(text), clock(text), hit(sx, sy), el, destroy()
 */
export function mountOverlay({ view, getSession, t, actions }) {
  const over = view.over, host = over.parentElement;
  if (!document.getElementById('cr-lc-css')) { const st = document.createElement('style'); st.id = 'cr-lc-css'; st.textContent = OVERLAY_CSS; document.head.append(st); }
  const root = hh('div', { class: 'cr-lc', 'data-cr-live-canvas': '1' });
  const svg = sv('svg', { 'aria-hidden': 'true' }, null); root.append(svg);
  const gWires = sv('g', { 'data-cr-lc': 'wires' }, svg), gParts = sv('g', { 'data-cr-lc': 'parts' }, svg), gKnobs = sv('g', { 'data-cr-lc': 'knobs' }, svg);
  const tip = hh('div', { class: 'cr-lc-tip', hidden: '' }); root.append(tip);
  // ---- the bar: legend, clock, buttons
  const lo = hh('span', { 'data-cr-lc-lo': '1' }), hi = hh('span', { 'data-cr-lc-hi': '1' });
  const clockEl = hh('span', { class: 'cr-lc-clock', 'data-cr-lc-clock': '1' }), statusEl = hh('div', { class: 'cr-lc-note', 'data-cr-lc-status': '1', role: 'status' });
  const btn = (key, label) => hh('button', { type: 'button', 'data-cr-lc-btn': key, text: label });
  const bPause = btn('pause', t('circuit.live.pause')), bStep = btn('step', t('circuit.live.step')), bKeep = btn('keep', t('circuit.live.draw.opt.keep')), bStop = btn('stop', t('circuit.live.draw.opt.stop'));
  const speed = hh('input', { type: 'range', min: '-9', max: '3', step: '0.25', 'aria-label': t('circuit.live.speed'), 'data-cr-lc-speed': '1' });
  const hud = hh('div', { class: 'cr-lc-hud', 'data-cr-lc-hud': '1' }, [
    hh('div', { class: 'cr-lc-row' }, [clockEl]),
    hh('div', { class: 'cr-lc-bar', style: `background:linear-gradient(90deg,${COLOR_STOPS.join(',')})` }),   // i18n-ignore: CSS
    hh('div', { class: 'cr-lc-ends' }, [lo, hh('span', { text: t('circuit.live.legend.ground') }), hi]),
    hh('div', { class: 'cr-lc-note', text: t('circuit.live.draw.legend') }),
    hh('div', { class: 'cr-lc-row' }, [bPause, bStep, bKeep, bStop]),
    hh('div', { class: 'cr-lc-row' }, [speed]),
    statusEl,
  ]);
  root.append(hud);
  host.append(root);
  const stopEv = (e) => e.stopPropagation();
  hud.addEventListener('pointerdown', stopEv); hud.addEventListener('pointermove', stopEv);   // the bar is not the drawing
  bPause.addEventListener('click', () => actions.pause()); bStep.addEventListener('click', () => actions.step());
  bKeep.addEventListener('click', () => actions.keep()); bStop.addEventListener('click', () => actions.stop());
  speed.addEventListener('input', () => actions.speed(Number(speed.value)));

  const wireEls = new Map();   // entity id → { segs: [{ line, dots, d }] }
  const partEls = [];          // { id, g, ind, m, box }
  const knobEls = [];          // { id, key, g, hand, cx, cy, r, ctl }
  const lastStyle = new WeakMap();
  const setAttr = (el, k, v) => { let m = lastStyle.get(el); if (!m) lastStyle.set(el, (m = {})); if (m[k] !== v) { m[k] = v; el.setAttribute(k, v); } };
  const P = (x, y) => { const s = view.toScreen(x, y); return { x: s.x + (view.x0 || 0), y: s.y + (view.y0 || 0) }; };
  let built = null, frameWires = null;

  function place() { root.style.left = over.offsetLeft + 'px'; root.style.top = over.offsetTop + 'px'; root.style.width = over.offsetWidth + 'px'; root.style.height = over.offsetHeight + 'px'; }

  /** (Re)build the elements for a session: one line + dots per drawn segment, one group per indicated part, one knob per number control. */
  function build() {
    const s = getSession(); if (!s) return;
    built = s; wireEls.clear(); partEls.length = 0; knobEls.length = 0;
    gWires.textContent = ''; gParts.textContent = ''; gKnobs.textContent = '';
    for (const w of s.model.wires) {
      const n = (s.model.wireSegs.get(w.id) || []).length, segs = [];
      for (let i = 0; i < n; i++) {
        const line = sv('line', { 'stroke-linecap': 'round', stroke: '#9ca3af', 'stroke-width': 3 }, gWires);
        const dots = sv('line', { 'stroke-linecap': 'round', stroke: '#fff', 'stroke-dasharray': '0.01 14', display: 'none' }, gWires);
        segs.push({ line, dots, off: 0 });
      }
      wireEls.set(w.id, { segs });
    }
    for (const part of s.model.parts) {
      if (!INDICATED.has(part.type)) continue;
      const g = sv('g', { 'data-cr-ind': part.type, 'data-cr-part': part.tag || part.type }, gParts);
      partEls.push({ id: part.id, part, g, ind: makeIndicator(part.type, g) });
    }
    const nums = new Map();
    for (const c of s.controls()) if (c.kind === 'num') { const i = nums.get(c.id) || 0; nums.set(c.id, i + 1); knobEls.push({ id: c.id, key: c.key, i, part: s.model.parts.find((q) => q.id === c.id), ...mkKnob(c) }); }
    layout(true);
  }
  function mkKnob(c) {
    const g = sv('g', { 'data-cr-knob': c.id + '|' + c.key }, gKnobs);
    sv('circle', { r: 9, fill: 'var(--ws-panel-bg,#fff)', stroke: 'currentColor', 'stroke-width': 1.4, color: '#444' }, g);
    const hand = sv('line', { x1: 0, y1: 0, x2: 0, y2: -7, stroke: '#c2410c', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, g);
    return { g, hand, cx: 0, cy: 0, r: 11 };
  }

  /** Put every element where the canvas's view now has it. */
  function layout(force) {
    const s = built; if (!s) return;
    place();
    for (const w of s.model.wires) {
      const el = wireEls.get(w.id), ks = s.model.wireSegs.get(w.id) || [];
      ks.forEach((k, i) => { const ed = s.model.edges[k], a = P(ed.a.x, ed.a.y), b = P(ed.b.x, ed.b.y), sg = el.segs[i]; for (const e of [sg.line, sg.dots]) { setAttr(e, 'x1', a.x.toFixed(1)); setAttr(e, 'y1', a.y.toFixed(1)); setAttr(e, 'x2', b.x.toFixed(1)); setAttr(e, 'y2', b.y.toFixed(1)); } });
    }
    for (const pe of partEls) {
      const m = insertM(pe.part.e, pe.part.block), o = P(...Object.values(applyM(m, 0, 0))), ax = P(...Object.values(applyM(m, 1, 0))), ay = P(...Object.values(applyM(m, 0, 1)));
      pe.g.setAttribute('transform', `matrix(${ax.x - o.x} ${ax.y - o.y} ${-(ay.x - o.x)} ${-(ay.y - o.y)} ${o.x} ${o.y})`);
    }
    for (const ke of knobEls) {
      const b = ke.part.box, c = P((b.x0 + b.x1) / 2, b.y0);
      ke.cx = c.x + ke.i * 24; ke.cy = c.y + 16;
      ke.g.setAttribute('transform', `translate(${ke.cx.toFixed(1)} ${ke.cy.toFixed(1)})`);
    }
    void force;
  }

  /** The state of every part and wire, from the session's frame. wall = seconds since the last paint (moves the dots). */
  function paint(fr, wall) {
    if (!built) return;
    frameWires = fr.wires;
    for (const [id, w] of fr.wires) {
      const el = wireEls.get(id); if (!el) continue;
      w.segs.forEach((sg, i) => {
        const e = el.segs[i]; if (!e) return;
        const a = Math.abs(sg.flow), idle = !(a >= 1e-9), m = idle ? 0 : Math.max(0, Math.min(4, Math.log10(a / 1e-6))), ww = 2.4 + 0.9 * m;
        setAttr(e.line, 'stroke', w.color); setAttr(e.line, 'stroke-width', ww.toFixed(2));
        if (idle) { setAttr(e.dots, 'display', 'none'); return; }
        e.off = (e.off + (20 + 25 * m) * wall) % 14;
        setAttr(e.dots, 'display', ''); setAttr(e.dots, 'stroke-width', (ww * 0.55).toFixed(2));
        e.dots.setAttribute('stroke-dashoffset', String(sg.flow > 0 ? -e.off : e.off));
      });
    }
    for (const pe of partEls) pe.ind.update(fr.ind.get(pe.id) || null);
    const ctl = built.controls();
    for (const ke of knobEls) { const c = ctl.find((q) => q.id === ke.id && q.key === ke.key); if (!c) continue; const ang = (-135 + 270 * c.frac) * Math.PI / 180; ke.hand.setAttribute('x2', (7 * Math.sin(ang)).toFixed(2)); ke.hand.setAttribute('y2', (-7 * Math.cos(ang)).toFixed(2)); ke.g.setAttribute('data-frac', c.frac.toFixed(3)); }
    lo.textContent = eng(fr.f.lo, 'V'); hi.textContent = eng(fr.f.hi, 'V');
  }

  /** What is under a screen point (relative to the canvas): a knob, a part (smallest box wins), or a wire. */
  function hit(sx, sy) {
    const s = built; if (!s) return null;
    for (const ke of knobEls) if ((sx - ke.cx) ** 2 + (sy - ke.cy) ** 2 <= ke.r * ke.r) return { kind: 'knob', id: ke.id, key: ke.key };
    const wp = view.toWorld(sx - (view.x0 || 0), sy - (view.y0 || 0)), z = view.zoom || 1, pad = 5 / z;
    let best = null, area = Infinity;
    for (const p of s.model.parts) {
      const b = p.box; if (wp.x < b.x0 - pad || wp.x > b.x1 + pad || wp.y < b.y0 - pad || wp.y > b.y1 + pad) continue;
      const a = (b.x1 - b.x0 + 2 * pad) * (b.y1 - b.y0 + 2 * pad); if (a < area) { area = a; best = p; }
    }
    if (best) return { kind: 'part', id: best.id };
    const r2 = (6 / z) ** 2;
    for (const w of s.model.wires) for (const k of s.model.wireSegs.get(w.id) || []) {
      const ed = s.model.edges[k], dx = ed.b.x - ed.a.x, dy = ed.b.y - ed.a.y, l2 = dx * dx + dy * dy;
      const u = l2 ? Math.max(0, Math.min(1, ((wp.x - ed.a.x) * dx + (wp.y - ed.a.y) * dy) / l2)) : 0;
      if ((ed.a.x + u * dx - wp.x) ** 2 + (ed.a.y + u * dy - wp.y) ** 2 <= r2) return { kind: 'wire', id: w.id };
    }
    return null;
  }

  function showTip(sx, sy, lines) {
    if (!lines || !lines.length) { tip.hidden = true; return; }
    tip.textContent = '';
    lines.forEach((l, i) => tip.append(hh('div', i === 0 && lines.length > 1 ? { style: 'font-weight:600' } : {}, [document.createTextNode(l)])));
    tip.hidden = false;
    const w = root.clientWidth, h = root.clientHeight, tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.max(0, Math.min(w - tw - 2, sx + 14)) + 'px'; tip.style.top = Math.max(0, Math.min(h - th - 2, sy + 16)) + 'px';
  }

  return {
    el: root, build, layout, paint, hit, showTip,
    hideTip() { tip.hidden = true; },
    clock(text) { clockEl.textContent = text; },
    say(text) { statusEl.textContent = text; },
    syncUi({ running, speedLog }) { bPause.textContent = t(running ? 'circuit.live.pause' : 'circuit.live.run'); bPause.setAttribute('aria-pressed', String(!running)); if (document.activeElement !== speed) speed.value = String(speedLog); },
    wireColor: (id) => frameWires?.get(id)?.color,
    destroy() { root.remove(); },
  };
}
export { voltageColor };
