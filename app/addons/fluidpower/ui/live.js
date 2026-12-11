/* SPDX-License-Identifier: Apache-2.0 */
/**
 * live.js: movement on the diagram (FX.760), the way the Circuit Simulator's Live shows a result. The picture is an SVG laid over CadCraft's canvas, kept in step
 * with the canvas's own view (pan, zoom, turn) every frame; it is NOT part of the drawing: nothing is added to the drawing or to the undo stack while it runs, so
 * switching it off leaves the drawing exactly as it was. At the cursor time it draws: each cylinder's piston and rod at its position, each valve's active square
 * shaded, each line coloured by the pressure of its net (with a legend), and arrows for the direction of flow at the ends of lines. A change made to the
 * drawing while it runs stops it.
 *   const L = mountLive(ctx);  L.start() -> { ok, message }   L.stop() -> { message }   L.play()   L.pause()   L.step()   L.state()
 */
import { h, icon } from './dom.js';
import { buildModel, frameAt } from '../core/liveframe.js';
import { seriesUnit, fmt } from '../core/units.js';

const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, String(attrs[k])); if (parent) parent.append(e); return e; };
export const COLOR_STOPS = ['#2c7bb6', '#00a6ca', '#4daf4a', '#f2c230', '#d7191c'];
export function pressureColor(level) {
  const x = Math.max(0, Math.min(1, level)) * (COLOR_STOPS.length - 1), i = Math.min(COLOR_STOPS.length - 2, Math.floor(x)), f = x - i;
  const p = (c) => [1, 3, 5].map((o) => parseInt(c.slice(o, o + 2), 16));
  const a = p(COLOR_STOPS[i]), b = p(COLOR_STOPS[i + 1]);
  return 'rgb(' + a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(',') + ')';
}
const SPEEDS = [0.1, 0.25, 0.5, 1, 2];

export function mountLive(ctx) {
  const { api, t, store } = ctx;
  let live = null;
  const viewOf = () => (typeof window !== 'undefined' && window.cadcraft && window.cadcraft.doc === api.doc ? window.cadcraft.view : null);

  function state() {
    if (!live) return { on: false };
    return { on: true, playing: live.playing, t: store.cursor(), speed: live.speed, overlay: !!live.overlay, frame: live.frame };
  }
  function start() {
    if (live) return { ok: true, already: true, message: t('fluidpower.live.on') };
    // the result that moves the drawing: the one another add-on asked for (ctx.liveFrom, the OpenModelica link sets it), else ours, else the first good one in the list
    const res = (ctx.liveFrom && store.get(ctx.liveFrom)) || store.ours() || store.list().find((r) => r.ok) || null;
    if (!res || !res.ok) return { ok: false, message: t('fluidpower.live.nores') };
    if (res.stale) return { ok: false, message: t('fluidpower.live.stale') };
    const read = ctx.read(true), circuit = store.circuit() || read.circuit;
    const blocks = api.doc.blocks;
    const model = buildModel(read, ctx.PARTS, circuit, blocks);
    live = { model, res, playing: false, speed: 1, raf: 0, last: 0, key: '', overlay: null, frame: null, offs: [], read, circuit, dirty: true };
    const view = viewOf();
    if (view) mountOverlay(view);
    live.offs.push(store.onChange((e) => { if (e.what === 'cursor') live.dirty = true; }));
    live.offs.push(api.doc.on((kind) => { if (kind === 'layers' || !live) return; stopWith(t('fluidpower.live.changed')); }));
    store.setLive(true);
    live.raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(loop) : 0;
    paint();
    return { ok: true, message: t('fluidpower.live.started') };
  }
  function stopWith(msg) { const r = stop(); if (msg) ctx.say(msg); return r; }
  function stop() {
    if (!live) return { stopped: false, message: t('fluidpower.live.off') };
    const L = live; live = null;
    if (L.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(L.raf);
    for (const f of L.offs) { try { f(); } catch { /* gone */ } }
    if (L.overlay) L.overlay.destroy();
    store.setLive(false);
    return { stopped: true, message: t('fluidpower.live.stopped') };
  }
  function play() { if (!live) return; if (store.cursor() >= live.res.t[live.res.t.length - 1] - 1e-9) store.setCursor(0); live.playing = true; live.last = performance.now(); live.overlay?.sync(); }
  function pause() { if (live) { live.playing = false; live.overlay?.sync(); } }
  function step() { if (!live) return; live.playing = false; const dt = Math.max(1e-6, store.tEnd() / 200); store.setCursor(Math.min(store.tEnd(), store.cursor() + dt)); live.overlay?.sync(); }
  function paint() {
    if (!live) return;
    live.frame = frameAt(live.model, live.res, store.cursor(), { PARTS: ctx.PARTS });
    live.dirty = false;
    if (live.overlay) live.overlay.paint(live.frame);
  }
  function loop(now) {
    if (!live) return;
    live.raf = requestAnimationFrame(loop);
    if (live.playing) {
      const dt = Math.min(0.1, (now - live.last) / 1000) * live.speed; live.last = now;
      const nt = store.cursor() + dt, end = store.tEnd();
      if (nt >= end) { store.setCursor(end); live.playing = false; live.overlay?.sync(); } else store.setCursor(nt);
    }
    const v = live.overlay && live.overlay.view, key = v ? [v.cx, v.cy, v.zoom, v.tw, v.w, v.h].join(',') : '';
    if (live.dirty || key !== live.key) { live.key = key; paint(); }
  }

  function mountOverlay(view) {
    const over = view.over, host = over.parentElement;
    const root = h('div', { class: 'fp-lc', 'data-fp-live': '1' });
    const svg = sv('svg', { 'aria-hidden': 'true' }, null); root.append(svg);
    const gLines = sv('g', { 'data-fp-lc': 'lines' }, svg), gParts = sv('g', { 'data-fp-lc': 'parts' }, svg), gArrows = sv('g', { 'data-fp-lc': 'arrows' }, svg);
    const bPlay = h('button', { type: 'button', class: 'btn-line btn-xs-cc', 'data-fp-lc-btn': 'play' }, [icon('play-fill'), h('span', { text: ' ' + t('fluidpower.live.play') })]);
    const bStep = h('button', { type: 'button', class: 'btn-line btn-xs-cc', 'data-fp-lc-btn': 'step', text: t('fluidpower.live.step') });
    const bStop = h('button', { type: 'button', class: 'btn-line btn-danger btn-xs-cc', 'data-fp-lc-btn': 'stop', text: t('fluidpower.live.stop') });
    const spd = h('select', { class: 'field-cc',  'data-fp-lc-speed': '1', 'aria-label': t('fluidpower.live.speed') }, SPEEDS.map((s) => h('option', { value: String(s), text: s + 'x' })));
    spd.value = '1';
    const clock = h('span', { class: 'fp-lc-clock', 'data-fp-lc-clock': '1' });
    const lo = h('span'), hi = h('span');
    const hud = h('div', { class: 'fp-lc-hud dlg-cc', 'data-helper': '', 'data-fp-lc-hud': '1' }, [
      h('div', { class: 'fp-lc-row' }, [clock]),
      h('div', { class: 'fp-lc-bar', style: 'background:linear-gradient(90deg,' + COLOR_STOPS.join(',') + ')' }),
      h('div', { class: 'fp-lc-ends' }, [lo, h('span', { text: t('fluidpower.live.legend') }), hi]),
      h('div', { class: 'fp-lc-row' }, [bPlay, bStep, spd, bStop]),
    ]);
    root.append(hud); host.append(root);
    const stopEv = (e) => e.stopPropagation();
    hud.addEventListener('pointerdown', stopEv); hud.addEventListener('pointermove', stopEv);
    bPlay.addEventListener('click', () => { if (live.playing) pause(); else play(); });
    bStep.addEventListener('click', () => step());
    bStop.addEventListener('click', () => stopWith(t('fluidpower.live.stopped')));
    spd.addEventListener('change', () => { if (live) live.speed = Number(spd.value); });
    const P = (x, y) => { const s = view.toScreen(x, y); return { x: s.x + (view.x0 || 0), y: s.y + (view.y0 || 0) }; };
    const place = () => { root.style.left = over.offsetLeft + 'px'; root.style.top = over.offsetTop + 'px'; root.style.width = over.offsetWidth + 'px'; root.style.height = over.offsetHeight + 'px'; };
    const poly = (pts) => pts.map((q) => { const s = P(q.x ?? q[0], q.y ?? q[1]); return s.x.toFixed(1) + ',' + s.y.toFixed(1); }).join(' ');
    const bg = () => (view.colors && view.colors.bg) || '#fff', ink = () => (view.colors && view.colors.ink) || '#111';
    const ov = {
      view,
      sync() { bPlay.lastChild.textContent = ' ' + t(live && live.playing ? 'fluidpower.live.pause' : 'fluidpower.live.play'); bPlay.firstChild.className = 'bi bi-' + // i18n-ignore: CSS class prefix
         (live && live.playing ? 'pause-fill' : 'play-fill'); },
      paint(f) {
        place();
        gLines.textContent = ''; gParts.textContent = ''; gArrows.textContent = '';
        const u = seriesUnit('Pa', ctx.system());
        lo.textContent = '0 ' + u.label; hi.textContent = fmt(Number((f.pMax / u.k).toPrecision(3))) + ' ' + u.label;
        clock.textContent = 't = ' + fmt(f.t) + ' s';
        for (const w of f.lines) if (w.level !== null) sv('polyline', { points: poly(w.pts), fill: 'none', stroke: pressureColor(w.level), 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: 0.9, 'data-fp-line': w.id, 'data-fp-level': w.level.toFixed(3) }, gLines);
        for (const v of f.valves) for (const [i, sq] of v.squares.entries()) if (sq.alpha > 0.02) sv('polygon', { points: poly(sq.corners), fill: '#2563eb', 'fill-opacity': (0.1 + 0.35 * sq.alpha).toFixed(3), stroke: '#2563eb', 'stroke-width': 1 + 1.5 * sq.alpha, 'data-fp-square': v.tag + ':' + i, 'data-fp-alpha': sq.alpha.toFixed(3) }, gParts);
        for (const c of f.cylinders) {
          const g = sv('g', { 'data-fp-cyl': c.tag, 'data-fp-frac': c.frac.toFixed(4) }, gParts);
          sv('polygon', { points: poly(c.body), fill: bg(), stroke: 'none' }, g);
          const a = P(c.rod[0].x, c.rod[0].y), b = P(c.rod[1].x, c.rod[1].y), z = view.zoom || 1;
          sv('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: ink(), 'stroke-width': Math.max(2, 2 * c.rodHalf * z), 'stroke-linecap': 'butt' }, g);
          const p0 = P(c.piston[0].x, c.piston[0].y), p1 = P(c.piston[1].x, c.piston[1].y);
          sv('line', { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y, stroke: ink(), 'stroke-width': Math.max(3, 4 * z), 'stroke-linecap': 'butt' }, g);
        }
        for (const a of f.arrows) {
          const c = P(a.x, a.y), d = P(a.x + a.dx, a.y + a.dy), s = Math.max(5, 7 * (view.zoom || 1)), ang = Math.atan2(d.y - c.y, d.x - c.x);
          const tip2 = { x: c.x + Math.cos(ang) * s, y: c.y + Math.sin(ang) * s }, l = { x: c.x - Math.cos(ang) * s * 0.4 - Math.sin(ang) * s * 0.7, y: c.y - Math.sin(ang) * s * 0.4 + Math.cos(ang) * s * 0.7 }, r = { x: c.x - Math.cos(ang) * s * 0.4 + Math.sin(ang) * s * 0.7, y: c.y - Math.sin(ang) * s * 0.4 - Math.cos(ang) * s * 0.7 };
          sv('polygon', { points: [tip2, l, r].map((q) => q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(' '), fill: ink(), 'fill-opacity': (0.45 + 0.55 * a.level).toFixed(2), stroke: bg(), 'stroke-width': 0.8, 'data-fp-arrow': a.tag + '.' + a.port, 'data-fp-q': String(a.q) }, gArrows);
        }
        ov.sync();
      },
      destroy() { root.remove(); },
    };
    live.overlay = ov;
  }
  return { start, stop, play, pause, step, state, dispose: () => { if (live) stop(); } };
}
