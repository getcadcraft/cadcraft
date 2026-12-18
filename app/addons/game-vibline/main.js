/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the Vib-Line add-on (add-on API 1.0, CadCraft). A one-line rhythm game for fun:
 *   VIBLINE   a one-line rhythm game, two modes: Classic (white line on black, four shapes and pairs) and Thread. Our own songs, or a music file of yours
 *   VIBPATH   draw the run you just played into the drawing: the line, each shape green when cleared and red when missed
 * The music is made in the page; a music file you choose is read in the page and never sent. lib/ has the rules (no DOM).
 * Off until the person switches it on (Settings › Add-ons).
 */
import { SONGS, CLASSIC, render, analyse } from './lib/music.js';
import { draw as drawClassic } from './lib/classic.js';
import { createRun, press, tick, WINDOW } from './lib/game.js';
import { drawFrame } from './lib/render.js';
import { drawRun } from './lib/ents.js';

const KEYS = { ArrowUp: 'jump', Space: 'jump', ArrowDown: 'duck', ArrowRight: 'dash', ArrowLeft: 'twirl' };
const MM = { millimeters: 1, centimeters: 10, meters: 1000, inches: 25.4, feet: 304.8 };
const CSS = `
.vib-dlg { width: min(96vw, 60rem); max-height: 96vh; padding: 0; overflow: hidden; }
.vib-dlg .vib-body { padding: 0; position: relative; }
.vib-dlg canvas { display: block; width: 100%; height: min(56vh, 30rem); }
.vib-card { position: absolute; inset: 0; margin: auto; width: min(30rem, 94%); height: fit-content; max-height: 100%; overflow: auto; padding: 1rem 1.25rem; display: flex; flex-direction: column; gap: .5rem; }
.vib-card[hidden] { display: none; }
.vib-card p { margin: 0; white-space: pre-line; }
.vib-modes button[aria-pressed="true"] { background: var(--ink); color: var(--sheet); }
.vib-row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.vib-score { margin-right: auto; font-variant-numeric: tabular-nums; }
.vib-pads { display: grid; grid-template-columns: repeat(4, 1fr); gap: .4rem; padding: .4rem; }
.vib-pads button { touch-action: none; }
`;

export function activate(api) {
  const t = api.t;
  const style = document.createElement('style'); style.setAttribute('data-vib-style', ''); style.textContent = CSS; document.head.append(style);
  let ui = null, last = null, lastTitle = '', lastMode = 'classic';
  const cache = {};

  function open() {
    if (ui) return;
    const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'class') n.className = v; else if (k.includes('-')) n.setAttribute(k, v); else n[k] = v; } n.append(...kids); return n; };
    const btn = (label, cls = 'btn-line btn-sm-cc') => el('button', { type: 'button', class: cls, textContent: label });
    const canvas = el('canvas', { tabIndex: 0 }); canvas.setAttribute('aria-label', t('title'));
    const songs = el('div', { class: 'vib-row' }), modes = el('div', { class: 'vib-row vib-modes' }), lead = el('p');
    let mode = api.storage.get('mode') === 'thread' ? 'thread' : 'classic';
    const file = el('input', { type: 'file', accept: 'audio/*', hidden: true, id: 'vib-file' });
    const own = btn(t('own'));
    const offset = el('input', { type: 'range', min: '-150', max: '150', step: '5', id: 'vib-offset', value: String(api.storage.get('offset') || 0) });
    const note = el('p', { 'aria-live': 'polite' }), stats = el('p');
    const drawBtn = btn(t('draw'), 'btn-line btn-sm-cc'); drawBtn.hidden = true;
    const card = el('div', { class: 'vib-card dlg-cc' }, modes, lead, stats, songs,
      el('div', { class: 'vib-row' }, own, file), el('p', { textContent: t('own.note') }),
      el('div', { class: 'vib-row' }, el('label', { htmlFor: 'vib-offset', textContent: t('offset') }), offset), note,
      el('div', { class: 'vib-row' }, drawBtn));
    const pads = el('div', { class: 'vib-pads' });
    const score = el('span', { class: 'vib-score cc-note' });
    const stopBtn = btn(t('stop')); stopBtn.hidden = true;
    const closeBtn = btn(t('close'));
    const xBtn = el('button', { type: 'button', 'aria-label': t('close') }, el('i', { class: 'bi bi-x-lg', 'aria-hidden': 'true' }));
    const dlg = el('dialog', { class: 'vib-dlg', 'aria-labelledby': 'vib-title' },
      el('div', { class: 'dlg-head-cc' }, el('h2', { id: 'vib-title', class: 'cc-h', textContent: t('title') }), xBtn),
      el('div', { class: 'dlg-body-cc vib-body' }, canvas, card),
      pads,
      el('div', { class: 'dlg-foot-cc' }, score, stopBtn, closeBtn));
    document.body.append(dlg);

    const g = canvas.getContext('2d');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ac = null, analyser = null, levels = null, src = null, run = null, raf = 0, t0 = 0, len = 0, auto = false, color = null;
    let act = null, actAt = -9, hurtAt = -9, word = null, W = 0, H = 0;

    function theme() {                                        // the app's own colors, read from the page
      const css = getComputedStyle(document.documentElement), v = (n, d) => css.getPropertyValue(n).trim() || d;
      const ink = v('--ink', '#17202B');
      return { sheet: v('--sheet', '#F3F6F8'), ink, grid: v('--grid', '#D5DDE5'), red: v('--layer-red', '#B3122E'), green: v('--layer-green', '#17703A'), cyan: v('--layer-cyan', '#00707E'), blue: v('--layer-blue', '#1E48C8'), orange: v('--layer-orange', '#A84A00'), violet: v('--layer-violet', '#5B3CC4'), font: v('--font', 'system-ui') };
    }
    function fit() {
      const d = Math.min(window.devicePixelRatio || 1, 2), r = canvas.getBoundingClientRect();
      W = r.width; H = r.height; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0);
    }
    const now = () => (ac ? ac.currentTime - t0 - Number(offset.value) / 1000 : 0);
    const level = () => { if (!analyser) return 0; analyser.getByteFrequencyData(levels); let s = 0; for (let i = 0; i < 12; i++) s += levels[i]; return s / (12 * 255); };
    function paint(state, time) {
      color = color || theme();
      if (mode === 'classic') {
        const s = Math.max(20, Math.min(56, W / 16, H / 8.5));
        drawClassic(g, { W, H, s, run: state, t: time, lvl: src ? level() : 0, calm, hurt: time - hurtAt < 0.3, window: WINDOW, font: color.font });
        return;
      }
      drawFrame(g, { W, H, run: state, t: time, level: src ? level() : 0, calm, act, actAt, hurtAt, word, color, font: color.font });
    }
    const still = () => { fit(); paint(run || { ...createRun([{ t: 1.2, a: 'jump' }, { t: 2.2, a: 'twirl' }]), len: 1 }, run ? now() : 0); };
    const word$ = (k) => t(mode === 'classic' ? `classic.word.${k}` : `word.${k}`, {});
    const shapeName = (i) => t((mode === 'classic' ? 'classic.form.' : 'form.') + ['thread', 'snail', 'fox', 'kite'][i]);
    function showMode(next) {
      mode = next; api.storage.set('mode', mode);
      for (const b of modes.children) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
      lead.textContent = t(mode === 'classic' ? 'classic.lead' : 'lead');
      for (const b of pads.children) b.textContent = t((mode === 'classic' ? 'classic.pad.' : 'pad.') + b.dataset.a);
      songs.replaceChildren(...(mode === 'classic' ? CLASSIC : SONGS).map((song) => {
        const b = btn(t('song.' + song.id), 'btn-plot btn-sm-cc'); b.dataset.song = song.id;
        b.addEventListener('click', () => playSong(song.id));
        return b;
      }));
      run = null; drawBtn.hidden = !last; stats.textContent = ''; still();
    }

    function events(list) {
      for (const e of list) {
        const at = now();
        if (e.type === 'snug' || e.type === 'held' || e.type === 'double') word = { text: word$(e.type), color: e.type === 'snug' ? 'green' : 'ink', at };
        if (e.type === 'snag') { word = { text: word$('snag'), color: 'red', at }; hurtAt = at; }
        if (e.type === 'up' || e.type === 'down') word = { text: t((mode === 'classic' ? 'classic.word.' : 'word.') + e.type, { shape: shapeName(['thread', 'snail', 'fox', 'kite'].indexOf(e.form)) }), color: e.type === 'up' ? 'blue' : 'red', at };
      }
      if (run) { run.words = word; score.textContent = t('score', { score: run.score, shape: shapeName(run.form), streak: run.streak }); }
    }
    function hit(a) { if (!src || !run) return; act = a; actAt = now(); run.act = a; run.actAt = actAt; events(press(run, a, actAt)); if (run.over) finish(); }
    function loop() {
      if (!src) return;
      const time = now();
      events(tick(run, time));
      if (auto) for (const n of run.notes) if (n.state === 0 && time >= n.t - 0.02) for (const a of n.need) hit(a);
      if (!src) return;
      paint(run, time);
      if (run.over || time > len) finish(); else raf = requestAnimationFrame(loop);
    }
    function silence() { cancelAnimationFrame(raf); for (const b of modes.children) b.disabled = false; if (src) { try { src.stop(); } catch { /* ended */ } src = null; } }
    function finish() {
      silence();
      const total = run.notes.length;
      stats.textContent = t((mode === 'classic' ? 'classic.' : '') + (run.over ? 'result.undone' : 'result.done'), { name: lastTitle, score: run.score, hit: run.hit, total, best: run.best });
      last = run; lastMode = mode; drawBtn.hidden = false; stopBtn.hidden = true; card.hidden = false;
    }
    function play(track, title) {
      silence();
      run = createRun(track.chart); run.len = track.buffer.duration; lastTitle = title; word = null; act = null; actAt = hurtAt = -9; color = null;
      src = ac.createBufferSource(); src.buffer = track.buffer; src.connect(analyser);
      len = track.buffer.duration; t0 = ac.currentTime + 0.1; src.start(t0);
      card.hidden = true; stopBtn.hidden = false; for (const b of modes.children) b.disabled = true; stats.textContent = note.textContent = ''; events([]);
      fit(); canvas.focus(); loop();
    }
    function audio() {
      if (!ac) { const C = window.AudioContext || window.webkitAudioContext; ac = new C(); analyser = ac.createAnalyser(); analyser.fftSize = 256; analyser.connect(ac.destination); levels = new Uint8Array(analyser.frequencyBinCount); }
      ac.resume();
    }
    async function playSong(id) {
      audio(); note.textContent = t('loading');
      const song = [...CLASSIC, ...SONGS].find((s) => s.id === id);
      const wanted = CLASSIC.includes(song) ? 'classic' : 'thread';
      if (wanted !== mode) { showMode(wanted); note.textContent = t('loading'); }
      cache[id] = cache[id] || await render(song);
      if (ui && mode === wanted) play(cache[id], song.name);
    }
    own.addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const f = file.files[0]; file.value = '';
      if (!f) return;
      audio(); note.textContent = t('listening');
      try {
        if (f.size > 40e6) { note.textContent = t('own.big'); return; }
        const buffer = await ac.decodeAudioData(await f.arrayBuffer());
        if (buffer.duration > 600) { note.textContent = t('own.long'); return; }
        const chart = analyse(buffer);
        if (chart.length < 8) { note.textContent = t('own.nobeats'); return; }
        if (mode === 'classic') chart.forEach((n, i) => {       // every sixth beat becomes a double
          if (i > 12 && i % 6 === 0) n.a += '+' + ['jump', 'duck', 'dash', 'twirl'].filter((a) => a !== n.a)[i % 3];
        });
        if (ui) play({ buffer, chart }, f.name);
      } catch { note.textContent = t('own.unreadable'); }
    });
    offset.addEventListener('change', () => api.storage.set('offset', Number(offset.value)));
    for (const a of ['twirl', 'duck', 'jump', 'dash']) {
      const b = btn(t('pad.' + a)); b.dataset.a = a;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(a); });
      pads.append(b);
    }
    for (const m of ['classic', 'thread']) {
      const b = btn(t('mode.' + m)); b.dataset.mode = m;
      b.addEventListener('click', () => showMode(m));
      modes.append(b);
    }
    const keyDown = (e) => {
      if (!src) return;
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); silence(); stopBtn.hidden = true; card.hidden = false; return; }
      const a = KEYS[e.code];
      if (!a) return;
      e.preventDefault(); e.stopPropagation();                 // the app's command line must not get the game's keys
      if (!e.repeat) hit(a);
    };
    window.addEventListener('keydown', keyDown, true);
    stopBtn.addEventListener('click', () => { silence(); stopBtn.hidden = true; card.hidden = false; still(); });
    drawBtn.addEventListener('click', () => { draw(); dlg.close(); });
    const cleanup = () => {
      silence(); window.removeEventListener('keydown', keyDown, true);
      if (ac) ac.close(); dlg.remove(); ui = null; if (window.ccVibline) delete window.ccVibline;
    };
    closeBtn.addEventListener('click', () => dlg.close()); xBtn.addEventListener('click', () => dlg.close());
    dlg.addEventListener('cancel', (e) => { if (src) e.preventDefault(); });
    dlg.addEventListener('close', cleanup);
    ui = { close: () => dlg.close() };
    window.ccVibline = { play: playSong, mode: showMode, autopilot: (on) => { auto = !!on; }, get run() { return run; }, get playing() { return !!src; } };   // for tests and pictures
    dlg.showModal(); showMode(mode);
  }

  function draw() {
    if (!last) { api.print(t('draw.none')); return; }
    const doc = api.doc, upm = 1000 / (MM[String(doc?.meta?.units || '').toLowerCase()] || 1000);
    const ents = drawRun(doc, last, t('draw.title', { name: lastTitle, score: last.score }), upm, lastMode);
    api.print(t('draw.done', { n: ents.length }));
    try { api.zoomTo({ min: { x: -40 * upm, y: -Math.ceil(last.notes.length / 12) * 90 * upm }, max: { x: 1000 * upm, y: 110 * upm } }); } catch { /* the view stays */ }
  }

  const cmd = (name, fn) => api.commands.add(name, [], fn, { help: () => t('cmd.' + name.toLowerCase() + '.help') });
  cmd('VIBLINE', () => open());
  cmd('VIBPATH', () => draw());
  api.toolbar.group({ id: 'vibline', label: t('ui.group'), tools: [{ id: 'vibline', label: t('ui.play'), icon: 'bi-music-note-beamed', title: t('cmd.vibline.help'), command: 'VIBLINE' }] });
  api.onDeactivate(() => { try { ui && ui.close(); } catch { /* gone */ } style.remove(); });
}
