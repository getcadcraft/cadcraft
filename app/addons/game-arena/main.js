/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the Blueprint Arena add-on (add-on API 1.0, CadCraft). A game for fun and a showcase of what an add-on can do:
 *   ARENA        play against bots in the walls of the open drawing (lines, polylines, circles and arcs are walls)
 *   ARENAMAP     draw a demo level (hall, warehouse, courtyard) into the drawing, as ordinary entities on layers ARENA-*
 *   ARENATRAIL   draw your last match into the drawing: your path, a ring where each of your frags fell, the score
 *   ARENASHEET   map your last match on a NEW SHEET (an A3 layout): the plan, every path and shot, the frags, the scoreboard
 * The game is drawn on a canvas laid exactly over the drawing area ("on the drawing"), or in a window of its own; first person, or
 * top-down laid over your real drawing (Tab). Everything runs in the page; nothing is sent anywhere. The engine is lib/ (no DOM, tested
 * by bin/test-arena.mjs), the pictures are lib/render.js. Off until the person switches it on (Settings › Add-ons).
 */
import { buildWorld } from './lib/world.js';
import { createGame, step, summary, WEAPON_KEYS } from './lib/game.js';
import { drawFrame, drawPlan } from './lib/render.js';
import { drawDemo, drawTrail, drawSheet, demoEntities, MAP_NAMES } from './lib/ents.js';

const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const DEFAULTS = { mode: 'dm', level: 'drawing', bots: 5, allies: 2, difficulty: 'normal', first: 10, display: 'canvas', view: 'fp', sens: 5, sound: true, minimap: true };
const CSS = `
.arena-dlg { width: min(96vw, 31rem); max-height: 96vh; padding: 0; overflow: hidden; }
.arena-dlg[data-display="window"] { width: min(96vw, 1180px, calc((96vh - 9rem) * 1.6)); }
.arena-dlg .arena-body { padding: 0; }
.arena-stage { position: static; line-height: 1.4; }
.arena-dlg[data-display="window"] .arena-stage { position: relative; background: #06142c; line-height: 0; }
.arena-stage canvas { display: none; width: 100%; height: auto; aspect-ratio: 16 / 10; outline: none; cursor: crosshair; }
.arena-dlg[data-display="window"] .arena-stage canvas { display: block; }
.arena-card { position: static; margin: 0; padding: 1rem 1.25rem; display: flex; flex-direction: column; gap: .55rem; max-height: calc(96vh - 7rem); overflow: auto; }
.arena-dlg[data-display="window"] .arena-card { position: absolute; inset: 0; margin: auto; width: min(29rem, 92%); height: fit-content; max-height: 96%; }
.arena-card[hidden] { display: none; }
.arena-card p { margin: 0; }
.arena-row { display: flex; align-items: center; justify-content: space-between; gap: .75rem; }
.arena-row[hidden] { display: none; }
.arena-row > label { flex: 1 1 auto; }
.arena-row .field-cc { flex: 0 0 11rem; }
.arena-row input[type="range"] { flex: 0 0 11rem; }
.arena-controls { font-size: .75rem; opacity: .8; }
.arena-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: .5rem; }
.arena-stats { font-size: .8125rem; }
.arena-over { position: fixed; z-index: 20; touch-action: none; outline: none; background: transparent; }
`;

export function activate(api) {
  const t = api.t;
  const settings = () => ({ ...DEFAULTS, ...(api.storage.get('settings') || {}) });
  const save = (s) => api.storage.set('settings', s);
  const style = document.createElement('style'); style.setAttribute('data-arena-style', ''); style.textContent = CSS; document.head.append(style);
  let ui = null, last = null, lastMeta = null;   // the open window, the last match played, and what it was

  const upm = (doc) => 1000 / (MM[String(doc?.meta?.units || '').toLowerCase()] || 1000);   // drawing units in a meter; a drawing with no units is in meters
  const worldOf = (doc) => buildWorld(doc.model.values(), { layers: doc.layers });
  const zoomTo = (doc) => { try { api.zoomTo({ min: { x: 0, y: 0 }, max: { x: 60 * upm(doc), y: 44 * upm(doc) } }); } catch { /* the view stays */ } };

  /** The level for a match: the drawing's walls, or a demo (drawn into an empty drawing, else played from memory). → { world, virtual, name } */
  function level(doc, s, note) {
    let world = worldOf(doc);
    if (s.level === 'drawing' || !MAP_NAMES.includes(s.level)) {
      if (!world) { const n = drawDemo(doc, upm(doc), 'hall'); note(t('demo.drawn', { n })); zoomTo(doc); world = worldOf(doc); }
      return { world, virtual: false, name: world ? t('level.drawing') : '' };
    }
    if (!world) { const n = drawDemo(doc, upm(doc), s.level); note(t('demo.drawn', { n })); zoomTo(doc); return { world: worldOf(doc), virtual: false, name: t('level.' + s.level) }; }
    note(t('level.virtual', { name: t('level.' + s.level) }));
    return { world: buildWorld(demoEntities(1, s.level)), virtual: true, name: t('level.' + s.level) };
  }

  // ---- sound: a few short sounds made on the spot ----------------------------------------------------------------------------------
  function makeAudio() {
    let ac = null;
    const ctx = () => { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) ac = new C(); } return ac; };
    const beep = (f0, f1, d, type = 'square', v = 0.05) => {
      const a = ctx(); if (!a) return;
      const o = a.createOscillator(), g = a.createGain(), n = a.currentTime;
      o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), n + d);
      g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.0001, n + d);
      o.connect(g); g.connect(a.destination); o.start(n); o.stop(n + d + 0.02);
    };
    const noise = (d, v = 0.12) => {
      const a = ctx(); if (!a) return;
      const buf = a.createBuffer(1, Math.floor(a.sampleRate * d), a.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
      const src = a.createBufferSource(), g = a.createGain(); g.gain.value = v; src.buffer = buf; src.connect(g); g.connect(a.destination); src.start();
    };
    const shot = (e) => {
      const mine = !e.bot, v = mine ? 1 : 0.4;
      if (e.weapon === 'knife') return noise(0.06, 0.05 * v);
      if (e.weapon === 'shotgun') return (noise(0.18, 0.14 * v), beep(120, 40, 0.15, 'sawtooth', 0.05 * v));
      if (e.weapon === 'sniper') return (noise(0.3, 0.16 * v), beep(90, 30, 0.3, 'sawtooth', 0.07 * v));
      if (e.weapon === 'smg') return beep(300, 90, 0.05, 'square', 0.04 * v);
      return beep(e.weapon === 'pistol' ? 240 : 200, 60, 0.09, 'sawtooth', 0.06 * v);
    };
    const by = {
      shot, hit: () => beep(900, 700, 0.04, 'triangle', 0.05), hurt: () => beep(120, 60, 0.15, 'sawtooth', 0.07),
      kill: () => beep(500, 900, 0.12, 'triangle', 0.06), die: () => beep(300, 40, 0.5, 'sawtooth', 0.08),
      reload: () => beep(400, 300, 0.06, 'square', 0.03), reloaded: () => beep(300, 500, 0.06, 'square', 0.03), empty: () => beep(180, 160, 0.04, 'square', 0.03),
      pickup: () => (beep(600, 900, 0.07, 'triangle', 0.05), setTimeout(() => beep(900, 1200, 0.07, 'triangle', 0.05), 70)), throw: () => beep(200, 120, 0.1, 'triangle', 0.04),
      explode: () => (noise(0.5, 0.25), beep(80, 30, 0.45, 'sawtooth', 0.09)), wave: () => beep(300, 600, 0.3, 'triangle', 0.06), over: () => beep(440, 880, 0.3, 'triangle', 0.07),
    };
    return { play(e) { try { (by[e.type] || (() => {}))(e); } catch { /* no sound is fine */ } }, close() { try { ac && ac.close(); } catch { /* gone */ } ac = null; } };
  }

  // ---- the window: settings, pause and results; and, in "window" display, the picture too -----------------------------------------
  function open() {
    if (ui) { ui.show(); return; }
    const doc = api.doc, s = settings();
    const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'class') n.className = v; else if (k === 'dataset') Object.assign(n.dataset, v); else if (k.includes('-')) n.setAttribute(k, v); else if (v !== undefined) n[k] = v; } n.append(...kids.filter((k) => k !== null && k !== undefined)); return n; };
    const select = (id, opts, value) => { const x = el('select', { id, class: 'field-cc select-cc' }); for (const [v, label] of opts) x.append(el('option', { value: String(v), textContent: label, selected: String(v) === String(value) })); return x; };
    const row = (label, ctl, id) => el('div', { class: 'arena-row', dataset: { for: id } }, el('label', { htmlFor: id, textContent: label }), ctl);

    const canvas = el('canvas', { width: 1280, height: 800, tabIndex: 0 });
    canvas.setAttribute('aria-label', t('title'));
    const f = {
      mode: select('arena-mode', [['dm', t('mode.dm')], ['tdm', t('mode.tdm')], ['survival', t('mode.survival')]], s.mode),
      level: select('arena-level', [['drawing', t('level.drawing')], ...MAP_NAMES.map((n) => [n, t('level.' + n)])], s.level),
      bots: select('arena-bots', Array.from({ length: 12 }, (_, i) => [i + 1, String(i + 1)]), s.bots),
      allies: select('arena-allies', Array.from({ length: 7 }, (_, i) => [i, String(i)]), s.allies),
      skill: select('arena-skill', [['easy', t('start.skill.easy')], ['normal', t('start.skill.normal')], ['hard', t('start.skill.hard')]], s.difficulty),
      first: select('arena-first', [5, 10, 20, 30].map((n) => [n, t('start.first.n', { n })]), s.first),
      display: select('arena-display', [['canvas', t('display.canvas')], ['window', t('display.window')]], s.display),
      view: select('arena-view', [['fp', t('view.fp')], ['plan', t('view.plan')]], s.view),
      sens: el('input', { id: 'arena-sens', type: 'range', min: 1, max: 10, step: 1, value: String(s.sens) }),
      sound: el('input', { id: 'arena-sound', type: 'checkbox', checked: !!s.sound }),
      mini: el('input', { id: 'arena-mini', type: 'checkbox', checked: !!s.minimap }),
    };
    const info = el('p', { class: 'arena-stats' }), note = el('p', { class: 'arena-controls' });
    const play = el('button', { type: 'button', class: 'btn-plot btn-sm-cc', textContent: t('start.play') });
    const again = el('button', { type: 'button', class: 'btn-line btn-sm-cc', textContent: t('start.again'), hidden: true });
    const sheetBtn = el('button', { type: 'button', class: 'btn-line btn-sm-cc', textContent: t('draw.sheet'), disabled: true });
    const pathBtn = el('button', { type: 'button', class: 'btn-line btn-sm-cc', textContent: t('draw.match'), disabled: true });
    const closeBtn = el('button', { type: 'button', class: 'btn-line btn-sm-cc', textContent: t('close') });
    const xBtn = el('button', { type: 'button', 'aria-label': t('close') }, el('i', { class: 'bi bi-x-lg', 'aria-hidden': 'true' }));
    const card = el('div', { class: 'arena-card dlg-cc', role: 'group' },
      el('p', { textContent: t('start.lead') }), info,
      row(t('start.mode'), f.mode, 'arena-mode'), row(t('start.level'), f.level, 'arena-level'), row(t('start.bots'), f.bots, 'arena-bots'), row(t('start.allies'), f.allies, 'arena-allies'),
      row(t('start.skill'), f.skill, 'arena-skill'), row(t('start.first'), f.first, 'arena-first'), row(t('start.display'), f.display, 'arena-display'), row(t('start.view'), f.view, 'arena-view'),
      row(t('start.sens'), f.sens, 'arena-sens'), row(t('start.sound'), f.sound, 'arena-sound'), row(t('start.minimap'), f.mini, 'arena-mini'),
      el('p', { class: 'arena-controls', textContent: t('start.controls') }), note,
      el('div', { class: 'arena-actions' }, pathBtn, sheetBtn, again, play));
    const dlg = el('dialog', { class: 'arena-dlg', 'aria-labelledby': 'arena-title', dataset: { display: s.display } },
      el('div', { class: 'dlg-head-cc' }, el('h2', { id: 'arena-title', class: 'cc-h', textContent: t('title') }), xBtn),
      el('div', { class: 'dlg-body-cc arena-body' }, el('div', { class: 'arena-stage' }, canvas, card)),
      el('div', { class: 'dlg-foot-cc' }, el('span', { class: 'cc-note', textContent: t('hint') }), closeBtn));
    document.body.append(dlg);

    const audio = makeAudio();
    const st = { game: null, world: null, virtual: false, name: '', paused: true, playing: false, menu: true, over: false, quit: false, surface: null, view: s.view, keys: new Set(), input: { look: 0, wheel: 0 }, nadeLatch: false, raf: 0, prev: 0,
      wasLocked: false, lockOk: true, mouse: null, mouseFire: false, zoomHeld: false, fireLatch: false, reloadLatch: false, weaponLatch: null, minimap: !!s.minimap, sens: s.sens, sound: !!s.sound, board: false,
      res: 1, slow: 0, banner: '', bannerUntil: 0, display: s.display, ms: 16 };
    ui = { dlg, st, card, canvas };
    window.ccArena = { game: () => st.game, world: () => st.world, state: st, open, step: (secs, input) => { for (let x = 0; x < secs; x += 0.05) step(st.game, 0.05, { ...(input || {}) }); st.game.events.length = 0; }, surface: () => st.surface };

    const cur = () => ({ mode: f.mode.value, level: f.level.value, bots: Number(f.bots.value), allies: Number(f.allies.value), difficulty: f.skill.value, first: Number(f.first.value), display: f.display.value, view: f.view.value, sens: Number(f.sens.value), sound: f.sound.checked, minimap: f.mini.checked });
    const syncRows = () => {
      const m = f.mode.value;
      card.querySelector('[data-for="arena-allies"]').hidden = m === 'dm';
      card.querySelector('[data-for="arena-first"]').hidden = m === 'survival';
      card.querySelector('[data-for="arena-bots"] label').textContent = m === 'survival' ? t('start.bots.survival') : t('start.bots');
      dlg.dataset.display = f.display.value;
    };
    for (const k of ['mode', 'display']) f[k].addEventListener('change', syncRows);
    syncRows();

    // -- the picture's surface: a canvas laid exactly over the drawing area, or the window's own
    const base = document.querySelector('[data-base]');
    function makeSurface(kind) {
      if (kind === 'canvas' && base) {
        const cv = document.createElement('canvas'); cv.className = 'arena-over'; cv.tabIndex = 0; cv.setAttribute('aria-label', t('title'));
        document.body.append(cv);
        const sf = { kind, canvas: cv, ctx: cv.getContext('2d'), w: 1, h: 1, scale: 1, rect: null };
        sf.place = () => {
          const r = base.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2) * st.res;
          cv.style.left = r.left + 'px'; cv.style.top = r.top + 'px'; cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
          const w = Math.max(320, Math.floor(r.width * dpr)), h = Math.max(200, Math.floor(r.height * dpr));
          if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
          sf.w = w; sf.h = h; sf.scale = w / Math.max(1, r.width); sf.rect = r;
        };
        sf.place();
        sf.ro = new ResizeObserver(sf.place); sf.ro.observe(base); window.addEventListener('resize', sf.place);
        sf.dispose = () => { sf.ro.disconnect(); window.removeEventListener('resize', sf.place); cv.remove(); };
        return sf;
      }
      const sf = { kind: 'window', canvas, ctx: canvas.getContext('2d'), w: canvas.width, h: canvas.height, scale: 1, rect: null };
      sf.place = () => { const r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2) * st.res; const w = Math.max(320, Math.floor(r.width * dpr)), h = Math.floor(w / 1.6); if (canvas.width !== w) { canvas.width = w; canvas.height = h; } sf.w = canvas.width; sf.h = canvas.height; sf.scale = canvas.width / Math.max(1, r.width); sf.rect = r; };
      sf.place(); window.addEventListener('resize', sf.place);
      sf.dispose = () => window.removeEventListener('resize', sf.place);
      return sf;
    }
    const dropSurface = () => { if (st.surface) { for (const [ev, fn] of st.surface.listeners || []) st.surface.canvas.removeEventListener(ev, fn); st.surface.dispose(); st.surface = null; } };

    // -- input
    const angle = (px, py) => Math.atan2(py, px);
    const mouseDown = (e) => {
      if (!st.playing || st.paused) return;
      if (e.button === 2) { st.zoomHeld = true; e.preventDefault(); return; }
      if (e.button !== 0) return;
      if (st.view === 'fp' && document.pointerLockElement !== st.surface.canvas) lock();
      st.mouseFire = true; st.fireLatch = true; e.preventDefault();
    };
    const mouseUp = (e) => { if (e.button === 2) st.zoomHeld = false; if (e.button === 0) st.mouseFire = false; };
    const mouseMove = (e) => {
      if (!st.surface) return;
      const r = st.surface.canvas.getBoundingClientRect();
      st.mouse = { x: (e.clientX - r.left) * (st.surface.canvas.width / Math.max(1, r.width)), y: (e.clientY - r.top) * (st.surface.canvas.height / Math.max(1, r.height)), cssX: e.clientX - r.left, cssY: e.clientY - r.top };
      if (st.view === 'fp' && document.pointerLockElement === st.surface.canvas && !st.paused) st.input.look += e.movementX * st.sens * 0.00045;
    };
    const wheel = (e) => { if (!st.playing || st.paused) return; st.input.wheel += Math.sign(e.deltaY); e.preventDefault(); };
    const lock = () => { if (!st.lockOk || !st.surface) return; try { const r = st.surface.canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { st.lockOk = false; }); } catch { st.lockOk = false; } };
    const lockChange = () => {
      const on = !!st.surface && document.pointerLockElement === st.surface.canvas;
      if (!on && st.wasLocked && st.playing && !st.over && !st.menu) pause();
      st.wasLocked = on;
    };
    const blur = () => { if (st.playing && !st.over && !st.menu && !st.paused) pause(); };
    const keyDown = (e) => {
      if (!st.playing || st.menu || e.ctrlKey || e.metaKey || e.altKey) return;
      const c = e.code;
      if (c === 'Escape') { e.preventDefault(); e.stopPropagation(); pause(); return; }
      const mine = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyR', 'KeyG', 'KeyZ', 'KeyM', 'KeyP', 'KeyB', 'Tab', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'];
      if (!mine.includes(c)) return;
      e.preventDefault(); e.stopPropagation();
      if (c === 'Space') { st.keys.add(c); if (!e.repeat) st.fireLatch = true; return; }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyZ', 'KeyB'].includes(c)) { st.keys.add(c); return; }
      if (e.repeat) return;
      if (c === 'KeyR') st.reloadLatch = true;
      else if (c === 'KeyG') st.nadeLatch = true;
      else if (c === 'KeyM') st.minimap = !st.minimap;
      else if (c === 'KeyP') pause();
      else if (c === 'Tab') toggleView();
      else st.weaponLatch = WEAPON_KEYS[Number(c.slice(5)) - 1];
    };
    const keyUp = (e) => { st.keys.delete(e.code); };
    const toggleView = () => { st.view = st.view === 'fp' ? 'plan' : 'fp'; st.wasLocked = false; if (st.view === 'plan') { try { document.exitPointerLock?.(); } catch { /* none */ } } else lock(); };

    const readInput = () => {
      const k = st.keys, g = st.game, p = g.player, i = {};
      const kx = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), ky = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      if (st.view === 'plan') {
        // top-down: WASD move along the screen's own right and up, the mouse says where you face
        const v = window.cadcraft?.view, w = st.world;
        let rx = 1, ry = 0, ux = 0, uy = 1, aim;
        if (!st.virtual && v && st.surface && st.surface.kind === 'canvas') {
          const o = v.toWorld(0, 0), r = v.toWorld(1, 0), d = v.toWorld(0, -1);
          let a = Math.hypot(r.x - o.x, r.y - o.y) || 1, b = Math.hypot(d.x - o.x, d.y - o.y) || 1;
          rx = (r.x - o.x) / a; ry = (r.y - o.y) / a; ux = (d.x - o.x) / b; uy = (d.y - o.y) / b;
          if (st.mouse && st.surface.rect) { const mw = v.toWorld(st.mouse.cssX, st.mouse.cssY), m = w.fromDrawing(mw.x, mw.y); aim = angle(m.x - p.x, m.y - p.y); }
        } else if (st.mouse && st.surface) { const m = st.planFit; if (m) aim = angle((st.mouse.x - m.ox) / m.k - p.x, (m.oy - st.mouse.y) / m.k - p.y); }
        const vx = rx * kx + ux * ky, vy = ry * kx + uy * ky;
        i.fwd = vx * Math.cos(p.a) + vy * Math.sin(p.a); i.strafe = vx * Math.sin(p.a) - vy * Math.cos(p.a);
        if (aim !== undefined) i.aim = aim;
      } else {
        i.fwd = ky; i.strafe = kx; i.turn = (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0); i.look = st.input.look;
      }
      i.walk = k.has('ShiftLeft') || k.has('ShiftRight');
      i.fire = st.mouseFire || k.has('Space') || st.fireLatch; i.reload = st.reloadLatch; i.weapon = st.weaponLatch || undefined; i.cycle = st.input.wheel || undefined;
      i.zoom = st.zoomHeld || k.has('KeyZ'); i.grenade = st.nadeLatch; st.nadeLatch = false;
      st.board = k.has('KeyB');
      st.input.look = 0; st.input.wheel = 0; st.fireLatch = false; st.reloadLatch = false; st.weaponLatch = null;
      return i;
    };

    // -- the match
    function say(text, secs = 2.2) { st.banner = text; st.bannerUntil = performance.now() + secs * 1000; }
    function showMenu(title) {
      st.menu = true;
      if (st.playing && !st.over) st.paused = true;
      const over = st.over, running = !!st.game && st.playing && !over;
      play.textContent = running ? t('start.resume') : over ? t('start.again') : t('start.play');
      again.hidden = !running; again.textContent = t('start.new');
      sheetBtn.disabled = pathBtn.disabled = !last;
      card.hidden = false;
      if (title !== undefined) info.textContent = title;
      if (!dlg.open) dlg.showModal();
      play.focus();
    }
    function hideMenu() { st.menu = false; if (f.display.value === 'canvas' || !dlg.open) { if (dlg.open) dlg.close(); } else card.hidden = true; }
    function pause() {
      if (!st.playing || st.over || st.menu) return;
      st.paused = true; st.keys.clear(); st.mouseFire = false; st.zoomHeld = false;
      try { document.exitPointerLock?.(); } catch { /* none */ }
      showMenu(t('paused'));
    }
    function resume() {
      st.paused = false; st.prev = 0; hideMenu();
      (st.surface?.canvas || canvas).focus(); if (st.view === 'fp') lock();
    }
    function begin() {
      const s2 = cur(); save(s2);
      st.sens = s2.sens; st.sound = s2.sound; st.minimap = s2.minimap; st.view = s2.view; st.display = s2.display;
      const notes = [];
      let lv;
      try { lv = level(doc, s2, (m) => { notes.push(m); api.print(m); }); } catch (err) { api.print(t('loading.err', { why: String(err && err.message || err) })); return; }
      if (!lv.world) { api.print(t('loading.err', { why: t('loading.no-walls') })); return; }
      st.world = lv.world; st.virtual = lv.virtual; st.name = lv.name;
      st.game = createGame(lv.world, { mode: s2.mode, bots: s2.bots, allies: s2.allies, difficulty: s2.difficulty, fragLimit: s2.first, seed: (Date.now() & 0xffff) || 1 });
      last = st.game; lastMeta = { mapName: lv.name };
      dropSurface(); st.surface = makeSurface(s2.display);
      const sf = st.surface; sf.listeners = [['mousedown', mouseDown], ['mousemove', mouseMove], ['wheel', wheel], ['contextmenu', (e) => e.preventDefault()]];
      for (const [ev, fn] of sf.listeners) sf.canvas.addEventListener(ev, fn, { passive: false });
      st.playing = true; st.over = false; st.paused = false; st.prev = 0; st.keys.clear(); st.mouse = null;
      info.textContent = ''; note.textContent = notes.join(' ');
      dlg.dataset.display = s2.display; hideMenu(); (document.activeElement && document.activeElement.blur) && document.activeElement.blur();
      sf.canvas.focus(); if (st.view === 'fp') lock();
    }
    function finish() {
      const S = summary(st.game);
      const text = S.winner === 'player' ? t(S.mode === 'survival' ? 'win.survival' : 'win', { you: S.you, bots: S.bots, wave: S.wave }) : t(S.mode === 'survival' ? 'lose.survival' : 'lose', { you: S.you, bots: S.bots, wave: S.wave });
      st.over = true; st.playing = false; st.keys.clear(); st.mouseFire = false;
      try { document.exitPointerLock?.(); } catch { /* none */ }
      showMenu(`${text}  ${t('stats', { shots: st.game.shots, hits: st.game.hits, pct: Math.round(S.accuracy * 100), time: Math.round(S.time) + ' s' })}`);
    }
    function mapSheet() {
      if (!last) { api.print(t('draw.none')); return; }
      const when = new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'long' });
      const r = drawSheet(doc, last, { when, t, ...(lastMeta || {}) });
      api.print(t('sheet.done', { name: r.name, n: r.count }));
      endSurface(); doc.setSpace(r.layout);
      if (ui) ui.close();
    }
    function endSurface() { st.playing = false; st.paused = true; st.keys.clear(); try { document.exitPointerLock?.(); } catch { /* none */ } dropSurface(); }

    const frame = (now) => {
      st.raf = requestAnimationFrame(frame);
      const g = st.game, sf = st.surface;
      if (!sf) return;
      const dt = st.prev ? Math.min(0.1, (now - st.prev) / 1000) : 0; st.prev = now;
      st.ms = st.ms * 0.95 + dt * 1000 * 0.05;
      if (g && st.playing && !st.paused && !st.menu) {
        const inp = readInput();
        step(g, dt, inp);
        if (st.sound) for (const e of g.events) audio.play(e);
        for (const e of g.events) { if (e.type === 'wave') say(t('wave', { n: e.wave })); if (e.type === 'pickup') say(t('pickup.' + e.kind), 1.1); }
        g.events.length = 0;
        if (g.over) finish();
      } else if (g) g.events.length = 0;
      // keep the frame rate: draw a little smaller when the machine is slow
      if (st.ms > 26) { st.slow++; if (st.slow > 90 && st.res > 0.5) { st.res = Math.max(0.5, st.res * 0.8); st.slow = 0; sf.place(); } } else st.slow = 0;
      const c2 = sf.ctx;
      let message = performance.now() < st.bannerUntil ? st.banner : '';
      if (g && !g.player.alive && !g.over) message = g.mode === 'survival' && g.lives < 0 ? '' : t('down', { s: Math.max(0, Math.ceil(g.player.respawnAt - g.t)) });
      if (g) {
        if (st.view === 'plan') {
          c2.clearRect(0, 0, sf.w, sf.h);
          let toScreen;
          const v = window.cadcraft?.view;
          if (!st.virtual && v && sf.kind === 'canvas') toScreen = (x, y) => { const q = v.toScreen(x, y); return { x: q.x * sf.scale, y: q.y * sf.scale }; };
          else { const w = st.world, k = Math.min((sf.w - 40) / w.width, (sf.h - 40) / w.height), ox = (sf.w - w.width * k) / 2, oy = (sf.h + w.height * k) / 2; st.planFit = { k, ox, oy }; toScreen = (x, y) => ({ x: ox + x * k, y: oy - y * k }); st.virtualPlan = true; }
          const virtual = st.virtual || !(v && sf.kind === 'canvas');
          // in a virtual plan the drawing's units are metres (unit 1): the game's own toDrawing would scale them, so use the fit directly
          const world = st.world, view = { t, width: sf.w, height: sf.h, mouse: st.mouse, paused: st.paused && st.playing, message, virtual };
          if (virtual && st.planFit) { const fit = st.planFit; const shim = { ...world, toDrawing: (x, y) => ({ x, y }) }; drawPlan(c2, { ...g, world: shim }, view, (x, y) => ({ x: fit.ox + x * fit.k, y: fit.oy - y * fit.k })); }
          else drawPlan(c2, g, view, toScreen);
        } else drawFrame(c2, g, { t, width: sf.w, height: sf.h, paused: st.paused && st.playing, minimap: st.minimap, message, board: st.board });
      } else { c2.fillStyle = '#0c2f63'; c2.fillRect(0, 0, sf.w, sf.h); }
    };

    play.addEventListener('click', () => { if (st.game && st.playing && !st.over && st.paused) resume(); else begin(); });
    again.addEventListener('click', begin);
    sheetBtn.addEventListener('click', mapSheet);
    pathBtn.addEventListener('click', () => { if (!last) { api.print(t('draw.none')); return; } api.print(t('draw.done', { n: drawTrail(doc, last) })); });
    const quit = () => { st.quit = true; if (dlg.open) dlg.close(); else cleanup(); };
    closeBtn.addEventListener('click', quit); xBtn.addEventListener('click', quit);
    window.addEventListener('keydown', keyDown, true); window.addEventListener('keyup', keyUp, true);
    window.addEventListener('mouseup', mouseUp); document.addEventListener('mousemove', mouseMove);
    document.addEventListener('pointerlockchange', lockChange); window.addEventListener('blur', blur);
    function cleanup() {
      cancelAnimationFrame(st.raf); audio.close(); dropSurface();
      window.removeEventListener('keydown', keyDown, true); window.removeEventListener('keyup', keyUp, true); window.removeEventListener('mouseup', mouseUp);
      document.removeEventListener('mousemove', mouseMove); document.removeEventListener('pointerlockchange', lockChange); window.removeEventListener('blur', blur);
      try { document.exitPointerLock?.(); } catch { /* none */ }
      dlg.remove(); ui = null; if (window.ccArena && window.ccArena.state === st) delete window.ccArena;
    }
    // Esc in the window closes it the usual way, which ends the game; the Close button and x say so too. While a match runs the menu's
    // own close is "hide": only Close, the x or a second Esc on the settings screen end it.
    dlg.addEventListener('cancel', (e) => { if (st.playing && !st.over && st.paused) { e.preventDefault(); resume(); } });
    // the window closing while a match is not running (the settings, or the results) ends the add-on's session; closing it to play just hides it
    dlg.addEventListener('close', () => { if (st.quit || !st.playing) cleanup(); });
    ui.close = () => { st.quit = true; if (dlg.open) dlg.close(); else cleanup(); };
    ui.show = () => { if (st.playing && !st.over && !st.menu) pause(); else showMenu(); };
    showMenu();
    st.raf = requestAnimationFrame(frame);
  }

  const cmd = (name, aliases, fn, extra = {}) => api.commands.add(name, aliases.filter((a) => !api.commands.has(a)), fn, { ...extra, help: () => t('cmd.' + name.toLowerCase() + '.help') });
  const yes = (r) => (r?.option ?? r);
  cmd('ARENA', ['PLAYARENA'], async () => { open(); }, { noRepeat: true });
  cmd('ARENAMAP', [], async (c) => {
    const opt = (k, l) => api.commands.option(k, l);
    const k = String(yes(await c.keyword(t('ask.map'), { options: [opt('H', t('level.hall')), opt('W', t('level.warehouse')), opt('C', t('level.courtyard'))], default: 'H' })) || 'H').toUpperCase();
    const name = k === 'W' ? 'warehouse' : k === 'C' ? 'courtyard' : 'hall';
    const n = drawDemo(api.doc, upm(api.doc), name);
    try { api.zoomTo({ min: { x: 0, y: 0 }, max: { x: 60 * upm(api.doc), y: 44 * upm(api.doc) } }); } catch { /* the view stays */ }
    api.print(t('demo.drawn', { n }));
  }, { noRepeat: true });
  cmd('ARENATRAIL', [], async () => { if (!last) { api.print(t('draw.none')); return; } api.print(t('draw.done', { n: drawTrail(api.doc, last) })); }, { noRepeat: true });
  cmd('ARENASHEET', [], async () => {
    if (!last) { api.print(t('draw.none')); return; }
    if (ui) { ui.close(); }
    const when = new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'long' });
    const r = drawSheet(api.doc, last, { when, t, ...(lastMeta || {}) });
    api.doc.setSpace(r.layout);
    api.print(t('sheet.done', { name: r.name, n: r.count }));
  }, { noRepeat: true });
  api.toolbar.group({ id: 'arena', label: t('ui.group'), tools: [{ id: 'arena', label: t('ui.play'), icon: 'bi-bullseye', title: t('cmd.arena.help'), command: 'ARENA' }] });
  api.onDeactivate(() => { try { ui && ui.close && ui.close(); } catch { /* gone */ } style.remove(); });
}
