/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rulers-cad.js — rulers and guide lines in CadCraft's drawing area (VX.1). The page side of lib/rulers (dev/rulers/, one copy for
 * every app): the shared library works out ticks, labels, guide data and snap points; this file does the DOM, the pointer and the View.
 *
 *   installRulers({ root, ui, doc, view, host, settings, persist, engine }) → host.rulers (also returned)
 *
 * Where things live:
 *   - the rulers are two strips and a corner box inside the stage (`ui.stage`), beside the drawing: while they are on the drawing canvases'
 *     box shrinks by one strip (a CSS margin on .cc-canvases, so the classic layout and the PRO-cad1 regions both keep working) and
 *     goes back to its exact size when they are off. The strips are measured from the canvases' own box, never from a layout's numbers.
 *   - the guides are doc.meta.guides (lib/rulers/guides.js; saved by guides-file.js; every change one undo step through doc.setMeta).
 *     They are drawn on the overlay canvas by chaining view.extraOverlay, and snap through a wrap of view.snap.
 *   - the person's choices (rulers on, guides shown, units, snap to guides) are settings (localStorage 'cadcraft.settings');
 *     an add-on's `show` / `units` are held apart (force / release) and never reach the person's settings.
 * With the view turned (tw != 0), inside an entered viewport, or on the 3D tab the numbers would be wrong, so the strips say so in a
 * plain sentence instead. Split screen: the strips follow the active pane.
 */
import { t } from './i18n.js';
import { typedCommas } from './decimalcomma.js';
import * as R from './rulers/index.js';

const SIZE = 22;   // the strips' thickness in CSS pixels

const CSS = `
.cc-stage.cc-rulers-on > .cc-canvases { margin: ${SIZE}px 0 0 ${SIZE}px; }
.cc-rulers { position: absolute; inset: 0; pointer-events: none; z-index: 6; }
.cc-rulers[hidden] { display: none; }
.cc-ruler { position: absolute; display: block; pointer-events: auto; touch-action: none; user-select: none; }
.cc-ruler-h { cursor: ns-resize; }
.cc-ruler-v { cursor: ew-resize; }
.cc-ruler-corner { position: absolute; pointer-events: auto; width: ${SIZE}px; height: ${SIZE}px; padding: 0; margin: 0; display: grid; place-items: center; font: inherit; font-size: 10px; font-weight: 700; line-height: 1;
  color: var(--ink-2); background: var(--sheet-2, var(--sheet)); border: 0; border-right: var(--pen-1, 1px) solid var(--line, var(--grid)); border-bottom: var(--pen-1, 1px) solid var(--line, var(--grid)); border-radius: 0; cursor: pointer; touch-action: none; }
.cc-ruler-corner:hover, .cc-ruler-corner[aria-expanded="true"] { color: var(--ink); background: var(--sheet); }
.cc-ruler-corner:focus-visible { outline: 2px solid var(--action); outline-offset: -2px; }
.cc-ruler-ghost { position: absolute; pointer-events: none; background: var(--layer-cyan, var(--action)); z-index: 7; }
.cc-ruler-tag { position: absolute; pointer-events: none; z-index: 8; font-size: 11px; font-weight: 600; padding: 1px 6px; color: var(--ink); background: var(--sheet-2, var(--sheet)); border: var(--pen-1, 1px) solid var(--ink); border-radius: var(--radius, 2px); white-space: nowrap; }
.cc-ruler-menu { position: absolute; z-index: 30; min-width: 16rem; max-height: calc(100% - ${SIZE + 8}px); overflow-y: auto; display: flex; flex-direction: column; padding: .25rem 0; background: var(--sheet-2, var(--sheet)); border: var(--pen-2, 2px) solid var(--ink); border-radius: var(--radius, 2px); pointer-events: auto; }
.cc-ruler-menu[hidden] { display: none; }
.cc-ruler-menu button { display: flex; align-items: center; gap: .5rem; font: inherit; font-size: .875rem; font-weight: 500; text-align: left; color: var(--ink); background: none; border: 0; padding: .3rem .8rem; cursor: pointer; }
.cc-ruler-menu button:hover, .cc-ruler-menu button:focus-visible { background: var(--sheet); outline: none; }
.cc-ruler-menu button[disabled] { color: var(--ink-2); cursor: default; opacity: .6; }
.cc-ruler-menu .cc-rm-ck { width: 1rem; flex: 0 0 1rem; text-align: center; }
.cc-ruler-menu hr { margin: .25rem 0; border: 0; border-top: var(--pen-1, 1px) solid var(--line, var(--grid)); }
.cc-ruler-menu .cc-rm-h { margin: 0; padding: .25rem .8rem; font-size: .75rem; font-weight: 700; color: var(--ink-2); }
.cc-ruler-ask { position: absolute; z-index: 31; display: flex; gap: .4rem; align-items: center; padding: .4rem .5rem; background: var(--sheet-2, var(--sheet)); border: var(--pen-2, 2px) solid var(--ink); border-radius: var(--radius, 2px); pointer-events: auto; }
.cc-ruler-ask[hidden] { display: none; }
.cc-ruler-ask input { width: 8rem; font: inherit; font-size: .875rem; padding: .15rem .4rem; color: var(--ink); background: var(--sheet); border: var(--pen-1, 1px) solid var(--ink-2); border-radius: var(--radius, 2px); }
.cc-over.cc-guide-hover-h { cursor: ns-resize !important; }
.cc-over.cc-guide-hover-v { cursor: ew-resize !important; }
`;

const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v === false || v == null) continue; if (k === 'class') n.className = v; else n.setAttribute(k, v === true ? '' : v); }
  for (const k of kids) if (k != null) n.append(k);
  return n;
};

const FRACTION = /^(\d+)\s*\/\s*(\d+)$/;
const SUFFIX = /\s*(mm|cm|m|in|inch|inches|ft|feet|foot|pt|"|')\s*$/i;

export function installRulers({ root, ui, doc, view, host, settings, persist, engine, status }) {
  const stage = ui.stage, cont = ui.over.parentElement;
  if (!stage || !cont) return null;
  const hasSettingDefaults = () => {
    settings.rulers ??= false; settings.guides ??= true; settings.guideSnap ??= true; settings.rulerUnit ??= 'follow'; settings.rulerFraction ??= true;
  };
  hasSettingDefaults();

  // ---- DOM ----
  document.head.append(el('style', { 'data-rulers-css': '' }, CSS));
  const hCv = el('canvas', { class: 'cc-ruler cc-ruler-h', 'aria-hidden': 'true', 'data-ruler-h': '' });
  const vCv = el('canvas', { class: 'cc-ruler cc-ruler-v', 'aria-hidden': 'true', 'data-ruler-v': '' });
  const corner = el('button', { type: 'button', class: 'cc-ruler-corner', 'data-ruler-corner': '', 'aria-haspopup': 'menu', 'aria-expanded': 'false', title: t('rulers.corner.title'), 'aria-label': t('rulers.corner.title') });
  const ghost = el('div', { class: 'cc-ruler-ghost', hidden: true });
  const tag = el('div', { class: 'cc-ruler-tag', hidden: true });
  const menu = el('div', { class: 'cc-ruler-menu', role: 'menu', 'data-ruler-menu': '', hidden: true });
  const ask = el('form', { class: 'cc-ruler-ask', 'data-guide-ask': '', hidden: true });
  const askText = el('span', {}, '');
  const askIn = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-guide-ask-input': '' });
  const askLab = el('label', {}, askText, ' ', askIn);
  ask.append(askLab, el('button', { type: 'submit', class: 'btn-line btn-sm-cc' }, t('rulers.ask.ok')));
  const wrap = el('div', { class: 'cc-rulers', 'data-rulers': '', hidden: true }, hCv, vCv, corner, ghost, tag, menu, ask);
  stage.append(wrap);
  hCv.title = t('rulers.strip.title'); vCv.title = t('rulers.strip.title');

  // ---- state ----
  const forced = new Map();            // add-on id → { shown?, unit? }   (put back when the add-on goes)
  const listeners = new Set();
  let selId = null, drag = null, create = null, pointer = null, raf = 0, lastSet = doc.meta.guides, askFor = null, pickOrigin = null;
  let lastEffective = false, pal = null, palSrc = null, selCache = { key: '', box: null };
  const guideCss = { color: '#17a2b8' };

  const effOn = () => { for (const [, f] of [...forced].reverse()) if (f.shown !== undefined) return !!f.shown; return !!settings.rulers; };
  const effUnit = () => { for (const [, f] of [...forced].reverse()) if (f.unit !== undefined) return f.unit || 'follow'; return settings.rulerUnit || 'follow'; };
  const set = () => doc.meta.guides || R.emptySet();
  const blocked = () => (cont.classList.contains('is-3d') ? '3d' : view.entered ? 'entered' : view.tw ? 'twist' : null);

  function space() {
    const lay = doc.layout;
    if (!lay) return { key: 'model', sheet: false, unit: doc.meta?.units || '', lay: null };
    const p = lay.paper || {};
    return { key: lay.name, sheet: true, unit: p.unit === 'in' ? 'in' : 'mm', lay, paper: p };
  }
  const originOfSpace = (sp = space()) => { const o = set().origins?.[sp.key]; return o || (sp.sheet ? { x: sp.paper.x0 || 0, y: sp.paper.y0 || 0 } : { x: 0, y: 0 }); };
  function scaleInfo(sp = space()) {
    const want = effUnit();
    let f = R.rulerFactor(sp.unit, want);
    const follow = f === null || !want || want === 'follow';
    if (f === null) f = 1;
    const ukey = follow ? R.unitKey(sp.unit) : R.unitKey(want);
    return { f, ukey, follow, fraction: ukey === 'in' && settings.rulerFraction !== false };
  }
  const unitWord = (k) => t('rulers.unit.' + k);

  const guidesOn = () => settings.guides !== false;
  const guideList = (sp = space()) => R.listOf(set(), sp.key);
  const locked = () => !!set().locked;

  // ---- writes (every one is one undo step) ----
  function commit(label, next, quiet = false) {
    const before = doc.meta.guides;
    const clean = R.cleanSet(next);
    if (clean === null && !before) return;
    if (quiet) { if (clean) doc.meta.guides = clean; else delete doc.meta.guides; doc.touch(); }   // VX.8: view state (a ruler zero point moved by an add-on with { undo: false }): no undo step, the drawing still counts as changed
    else doc.change(label, () => doc.setMeta({ guides: clean || undefined }));
    afterChange();
  }
  function afterChange() { schedule(); view.invalidate(); fire(); }
  function fire() { const s = doc.meta.guides; if (s === lastSet) return; lastSet = s; for (const fn of [...listeners]) { try { fn(); } catch (err) { console.warn('rulers listener:', err); } } }

  const api = {
    // ---- rulers
    shown: () => effOn(),
    show(on) { settings.rulers = !!on; persist(); refresh(); },
    unit: () => effUnit(),
    setUnit(u) { settings.rulerUnit = u && u !== 'follow' ? u : 'follow'; persist(); refresh(); },
    force(owner, o) { const cur = forced.get(owner) || {}; forced.set(owner, { ...cur, ...o }); refresh(); },
    release(owner) { if (forced.delete(owner)) refresh(); },
    origin: () => ({ ...originOfSpace() }),
    setOrigin(pt, o) { const sp = space(); commit('RULERS ZERO', R.setOrigin(set(), sp.key, pt ? { x: +pt.x, y: +pt.y } : null), !!(o && o.undo === false)); },
    // ---- guides
    spaceKey: () => space().key,
    list(key) { const s = set(); const k = key == null ? space().key : key; return R.listOf(s, k).map((g) => ({ ...g })); },
    add(axis, at, key) {
      if (locked()) return null;
      const sp = space(), k = key == null ? sp.key : key, r = R.addGuide(set(), k, axis, +at);
      if (r.id) commit('GUIDE', r.set);
      return r.id;
    },
    move(id, at) { if (locked() || !R.findGuide(set(), id)) return false; commit('GUIDE', R.moveGuide(set(), id, +at)); return true; },
    remove(id) { if (locked() || !R.findGuide(set(), id)) return false; if (selId === id) selId = null; commit('GUIDE', R.removeGuide(set(), id)); return true; },
    clear(all = false) { if (locked()) return false; commit('GUIDES CLEAR', R.clearGuides(set(), all ? null : space().key)); selId = null; return true; },
    lock(on) { commit(on ? 'GUIDES LOCK' : 'GUIDES UNLOCK', R.setLocked(set(), !!on)); },
    locked,
    showGuides(on) { if (guidesOn() !== !!on) { if (host.setToggle) host.setToggle('guides', !!on); else { settings.guides = !!on; persist(); } } refresh(); },
    guidesShown: guidesOn,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** A typed number in the ruler's own unit (or with a unit written after it) → a world coordinate along `axis`, or null. */
    parseAt(axis, text) {
      let s = typedCommas(text);
      if (!s) return null;
      const sp = space(), sc = scaleInfo(sp);
      let f = sc.f;
      const m = SUFFIX.exec(s);
      if (m) { const u = R.unitKey(m[1] === "'" ? 'ft' : m[1]); const g = R.rulerFactor(sp.unit, u); if (g === null) return null; f = g; s = s.slice(0, m.index); }
      let v;
      const mixed = /^(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(s), fr = FRACTION.exec(s.replace(/^-/, ''));
      if (mixed && +mixed[4]) v = (mixed[1] ? -1 : 1) * (+mixed[2] + mixed[3] / mixed[4]);
      else if (fr && +fr[2]) v = (s.startsWith('-') ? -1 : 1) * (fr[1] / fr[2]);
      else if (/^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) v = parseFloat(s);
      else return null;
      if (!Number.isFinite(v)) return null;
      const o = originOfSpace(sp);
      return (axis === 'v' ? o.x : o.y) + v / f;
    },
    /** A world coordinate along `axis` → the text the rulers show for it ("12.5 mm"). */
    textAt(axis, at) {
      const sp = space(), sc = scaleInfo(sp), o = originOfSpace(sp), v = (at - (axis === 'v' ? o.x : o.y)) * sc.f;
      const s = sc.fraction && Math.abs(v * 64 - Math.round(v * 64)) < 1e-6 ? R.formatValue(v, { step: 1 / 64, unit: 'in', fraction: true }) : String(+v.toFixed(4));
      return s + (sc.ukey === 'unit' ? '' : ' ' + unitWord(sc.ukey));
    },
    /** Every guide point near p (world), for the snap wrap and for tests. */
    snapNear(p, r) { return guidesOn() && settings.guideSnap !== false && !blocked() ? R.snapPoints(guideList(), p, r) : []; },
    layout: () => layout(),
    paintNow: () => paint(),
    sync: () => refresh(),
    state: () => ({ on: effOn(), blocked: blocked(), sizeCss: SIZE, unit: effUnit(), selected: selId, space: space().key }),
  };

  // ---- toggles in the status bar ----
  function syncButtons() {
    for (const n of ['rulers', 'guides']) {
      const b = root.querySelector('[data-toggle="' + n + '"]');
      if (b) b.setAttribute('aria-pressed', String(n === 'rulers' ? effOn() : guidesOn()));
    }
  }
  /** The person pressed Rulers while an add-on holds it: the person wins, and the add-on's hold ends. */
  api.pressed = (name) => {
    if (name === 'rulers' && forced.size) { for (const f of forced.values()) delete f.shown; settings.rulers = !lastEffective; persist(); }
    refresh();
  };

  function refresh() {
    const on = effOn();
    lastEffective = on;
    settings.guides ??= true;
    stage.classList.toggle('cc-rulers-on', on && !cont.classList.contains('is-3d'));
    wrap.hidden = !(on && !cont.classList.contains('is-3d'));
    if (wrap.hidden) { menu.hidden = true; ask.hidden = true; corner.setAttribute('aria-expanded', 'false'); }
    syncButtons();
    if (!wrap.hidden) layout();
    schedule();
    view.invalidate();
  }

  // ---- layout (measured from the drawing canvases' own box) ----
  let lastBox = '', cornerKey = '';
  function layout() {
    if (wrap.hidden) return;
    const cr = cont.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const left = cr.left - sr.left, top = cr.top - sr.top, W = Math.max(1, Math.round(cr.width)), H = Math.max(1, Math.round(cr.height)), d = view.dpr || 1;
    const key = [left, top, W, H, d].join();
    if (key === lastBox) return;
    lastBox = key;
    Object.assign(hCv.style, { left: left + 'px', top: top - SIZE + 'px', width: W + 'px', height: SIZE + 'px' });
    Object.assign(vCv.style, { left: left - SIZE + 'px', top: top + 'px', width: SIZE + 'px', height: H + 'px' });
    Object.assign(corner.style, { left: left - SIZE + 'px', top: top - SIZE + 'px' });
    hCv.width = Math.round(W * d); hCv.height = Math.round(SIZE * d);
    vCv.width = Math.round(SIZE * d); vCv.height = Math.round(H * d);
  }

  // ---- painting ----
  function colors() {
    const src = view.colors;
    if (pal && palSrc === src) return pal;
    const cs = getComputedStyle(document.documentElement), g = (n, dflt) => cs.getPropertyValue(n).trim() || dflt;
    palSrc = src;
    pal = { bg: g('--sheet-2', g('--sheet', '#f3f6f8')), ink: g('--ink', '#17202b'), ink2: g('--ink-2', '#34404e'), line: g('--line', g('--grid', '#d5dde5')), action: g('--action', '#1e48c8'), font: g('--font', 'system-ui, sans-serif'), guide: g('--layer-cyan', '#17a2b8') };
    guideCss.color = pal.guide;
    return pal;
  }
  function schedule() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; paint(); }); }

  function selectionBox() {
    const sel = view.state?.selection;
    if (!sel || !sel.size) return null;
    const key = doc.version + ':' + sel.size + ':' + doc.space.size + ':' + [...sel].slice(-1);
    if (selCache.key === key) return selCache.box;
    let b = null;
    try {
      const bounds = view.ensureCache().bounds; let n = 0;
      for (const id of sel) {
        const eb = bounds.get(id); if (!eb || !Number.isFinite(eb.minX) || !Number.isFinite(eb.maxX)) continue;
        b = b ? { minX: Math.min(b.minX, eb.minX), minY: Math.min(b.minY, eb.minY), maxX: Math.max(b.maxX, eb.maxX), maxY: Math.max(b.maxY, eb.maxY) } : { ...eb };
        if (++n > 5000) break;
      }
    } catch { b = null; }
    selCache = { key, box: b };
    return b;
  }

  function message(ctx, w, h, text, c) {
    ctx.fillStyle = c.ink2; ctx.font = '600 11px ' + c.font; ctx.textBaseline = 'middle';
    ctx.fillText(text, 8, h / 2);
  }

  function paint() {
    if (wrap.hidden) return;
    layout();
    const c = colors(), d = view.dpr || 1, sp = space(), blk = blocked();
    const W = hCv.width / d, H = vCv.height / d;
    const hc = hCv.getContext('2d'), vc = vCv.getContext('2d');
    for (const [ctx, w, h] of [[hc, W, SIZE], [vc, SIZE, H]]) {
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = c.bg; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c.line;
      if (w === W && h === SIZE) ctx.fillRect(0, h - 1, w, 1); else ctx.fillRect(w - 1, 0, 1, h);
    }
    const sc = scaleInfo(sp);
    if (cornerKey !== sc.ukey) { cornerKey = sc.ukey; corner.textContent = ''; if (sc.ukey === 'unit') corner.append(el('i', { class: 'bi bi-rulers', 'aria-hidden': 'true' })); else corner.textContent = unitWord(sc.ukey); }
    if (blk) { message(hc, W, SIZE, t('rulers.blocked.' + blk), c); return; }
    const o = originOfSpace(sp), zoom = view.zoom, ppu = zoom * sc.f, x0 = view.x0 || 0, y0 = view.y0 || 0;
    const sx = (wx) => x0 + view.w / 2 + (wx - view.cx) * zoom;
    const sy = (wy) => y0 + view.h / 2 - (wy - view.cy) * zoom;
    const px = (v) => Math.floor(v * d) / d;   // the device pixel the position falls in; a 1-device-pixel line is drawn at its centre (+ 0.5 / d): never more than half a device pixel off
    const box = selectionBox();
    const font = '10px ' + c.font;
    // horizontal ruler
    {
      const ctx = hc; ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, view.w, SIZE); ctx.clip();
      const vmin = (view.cx - view.w / 2 / zoom - o.x) * sc.f, vmax = (view.cx + view.w / 2 / zoom - o.x) * sc.f;
      if (box) { const a = sx(box.minX), b = sx(box.maxX); ctx.globalAlpha = 0.28; ctx.fillStyle = c.action; ctx.fillRect(Math.min(a, b), 0, Math.max(Math.abs(b - a), 1), SIZE - 1); ctx.globalAlpha = 1; }
      const tk = R.rulerTicks({ min: vmin, max: vmax, ppu, unit: sc.ukey, fraction: sc.fraction });
      ctx.fillStyle = c.ink2; ctx.font = font; ctx.textBaseline = 'top'; ctx.beginPath();
      for (const k of tk.ticks) {
        const x = px(sx(o.x + k.v / sc.f)) + 0.5 / d, len = k.level === 0 ? SIZE - 1 : k.level === 1 ? 9 : 5;
        ctx.moveTo(x, SIZE - 1 - len); ctx.lineTo(x, SIZE - 1);
      }
      ctx.strokeStyle = c.ink2; ctx.lineWidth = 1 / d; ctx.stroke();
      for (const k of tk.ticks) if (k.label) ctx.fillText(k.label, sx(o.x + k.v / sc.f) + 3, 2);
      ctx.restore();
    }
    // vertical ruler
    {
      const ctx = vc; ctx.save(); ctx.beginPath(); ctx.rect(0, y0, SIZE, view.h); ctx.clip();
      const vmin = (view.cy - view.h / 2 / zoom - o.y) * sc.f, vmax = (view.cy + view.h / 2 / zoom - o.y) * sc.f;
      if (box) { const a = sy(box.minY), b = sy(box.maxY); ctx.globalAlpha = 0.28; ctx.fillStyle = c.action; ctx.fillRect(0, Math.min(a, b), SIZE - 1, Math.max(Math.abs(b - a), 1)); ctx.globalAlpha = 1; }
      const tk = R.rulerTicks({ min: vmin, max: vmax, ppu, unit: sc.ukey, fraction: sc.fraction });
      ctx.beginPath();
      for (const k of tk.ticks) {
        const y = px(sy(o.y + k.v / sc.f)) + 0.5 / d, len = k.level === 0 ? SIZE - 1 : k.level === 1 ? 9 : 5;
        ctx.moveTo(SIZE - 1 - len, y); ctx.lineTo(SIZE - 1, y);
      }
      ctx.strokeStyle = c.ink2; ctx.lineWidth = 1 / d; ctx.stroke();
      ctx.fillStyle = c.ink2; ctx.font = font; ctx.textBaseline = 'alphabetic';
      for (const k of tk.ticks) if (k.label) { ctx.save(); ctx.translate(11, sy(o.y + k.v / sc.f) - 3); ctx.rotate(-Math.PI / 2); ctx.fillText(k.label, 0, 0); ctx.restore(); }
      ctx.restore();
    }
    // the pointer
    if (pointer) {
      const cr = cont.getBoundingClientRect(), x = pointer.x - cr.left, y = pointer.y - cr.top;
      hc.fillStyle = c.action; vc.fillStyle = c.action;
      if (x >= x0 && x <= x0 + view.w) { hc.fillRect(px(x), 0, 1, SIZE); hc.beginPath(); hc.moveTo(px(x) - 3, SIZE - 1); hc.lineTo(px(x) + 4, SIZE - 1); hc.lineTo(px(x) + 0.5, SIZE - 6); hc.fill(); }
      if (y >= y0 && y <= y0 + view.h) { vc.fillRect(0, px(y), SIZE, 1); vc.beginPath(); vc.moveTo(SIZE - 1, px(y) - 3); vc.lineTo(SIZE - 1, px(y) + 4); vc.lineTo(SIZE - 6, px(y) + 0.5); vc.fill(); }
    }
  }

  // ---- the guides on the overlay canvas ----
  const shownAt = (g) => (drag && drag.id === g.id && drag.at != null ? drag.at : g.at);
  function drawGuides(ctx, v) {
    if (!guidesOn() || blocked()) return;
    const sp = space(), list = guideList(sp);
    if (!list.length && !create) return;
    colors();
    const L = (v.w + v.h) / v.zoom * 2;
    ctx.save();
    ctx.strokeStyle = guideCss.color; ctx.globalAlpha = 0.95; ctx.setLineDash([]); ctx.lineCap = 'butt';
    const line = (g, at) => {
      const A = g.axis === 'h' ? v.toScreen(v.cx - L, at) : v.toScreen(at, v.cy - L), B = g.axis === 'h' ? v.toScreen(v.cx + L, at) : v.toScreen(at, v.cy + L);
      ctx.lineWidth = g.id === selId ? 2 : 1;
      ctx.beginPath();
      if (!v.tw) { if (g.axis === 'h') { const y = Math.floor(A.y) + 0.5; ctx.moveTo(0, y); ctx.lineTo(v.w, y); } else { const x = Math.floor(A.x) + 0.5; ctx.moveTo(x, 0); ctx.lineTo(x, v.h); } } else { ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); }
      ctx.stroke();
    };
    for (const g of list) line(g, shownAt(g));
    ctx.restore();
  }
  const prevOverlay = view.extraOverlay;
  view.extraOverlay = (ctx, v) => { if (prevOverlay) prevOverlay(ctx, v); drawGuides(ctx, v); };

  // ---- snap to guides (object snap must be on: view.snap only runs then) ----
  const baseSnap = view.snap.bind(view);
  view.snap = (p, o) => {
    const best = baseSnap(p, o);
    if (!o || !o.kinds || !guidesOn() || settings.guideSnap === false || blocked()) return best;
    const list = guideList(); if (!list.length) return best;
    const r = (o.px ?? 10) / view.zoom;
    let pick = best;
    for (const c of R.snapPoints(list, p, r)) {
      const d = Math.hypot(c.x - p.x, c.y - p.y), pr = c.kind === 'gint' ? 3 : 6;
      if (!pick || pr < pick.pr || (pr === pick.pr && d < pick.d)) pick = { kind: c.kind, x: c.x, y: c.y, d, pr, label: t(c.kind === 'gint' ? 'rulers.snap.cross' : 'rulers.snap.guide') };
    }
    return pick;
  };

  // ---- keep the strips in step with the view (no view event exists: the redraw request is the signal) ----
  const baseInvalidate = view.invalidate.bind(view);
  view.invalidate = (...a) => { const r = baseInvalidate(...a); if (!wrap.hidden) schedule(); return r; };
  new ResizeObserver(() => { if (!wrap.hidden) { layout(); schedule(); } }).observe(cont);
  new ResizeObserver(() => { if (!wrap.hidden) { layout(); schedule(); } }).observe(stage);
  new MutationObserver(() => refresh()).observe(cont, { attributes: true, attributeFilter: ['class'] });
  doc.on(() => { fire(); if (!wrap.hidden) schedule(); });
  stage.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY }; if (!wrap.hidden) schedule(); }, { passive: true });
  stage.addEventListener('pointerleave', () => { pointer = null; if (!wrap.hidden) schedule(); });

  // ---- pointer helpers ----
  function inCanvas(e) { const r = cont.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }
  function worldAt(e) { const r = cont.getBoundingClientRect(); return view.toWorld(e.clientX - r.left - (view.x0 || 0), e.clientY - r.top - (view.y0 || 0)); }
  const stageXY = (e) => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function roundAt(w) { const q = R.niceStep(0.5 / view.zoom); return Math.round(w / q) * q; }
  function showGhost(axis, at, e, text) {
    const cr = cont.getBoundingClientRect(), sr = stage.getBoundingClientRect(), p = stageXY(e);
    ghost.hidden = false;
    if (axis === 'h') Object.assign(ghost.style, { left: cr.left - sr.left + 'px', width: cr.width + 'px', top: p.y + 'px', height: '1px' });
    else Object.assign(ghost.style, { top: cr.top - sr.top + 'px', height: cr.height + 'px', left: p.x + 'px', width: '1px' });
    tag.hidden = false; tag.textContent = text; Object.assign(tag.style, { left: p.x + 14 + 'px', top: p.y + 14 + 'px' });
  }
  const hideGhost = () => { ghost.hidden = true; tag.hidden = true; };

  // ---- make a guide: press on a ruler and drag into the drawing ----
  for (const [cv, axis] of [[hCv, 'h'], [vCv, 'v']]) {
    cv.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || blocked()) return;
      if (locked()) { status?.(t('rulers.locked')); return; }
      e.preventDefault(); cv.setPointerCapture(e.pointerId);
      create = { axis, id: e.pointerId };
      closeMenu();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!create || create.id !== e.pointerId) return;
      const ax = e.altKey ? (create.axis === 'h' ? 'v' : 'h') : create.axis;
      if (!inCanvas(e)) { hideGhost(); create.over = false; return; }
      const w = worldAt(e), at = roundAt(ax === 'h' ? w.y : w.x);
      create.over = true; showGhost(ax, at, e, api.textAt(ax === 'h' ? 'h' : 'v', at));
    });
    const end = (e, cancel) => {
      if (!create || create.id !== e.pointerId) return;
      const was = create; create = null; hideGhost();
      try { cv.releasePointerCapture(e.pointerId); } catch { /* gone */ }
      if (cancel || !inCanvas(e)) return;
      const ax = e.altKey ? (was.axis === 'h' ? 'v' : 'h') : was.axis, w = worldAt(e), id = api.add(ax, roundAt(ax === 'h' ? w.y : w.x));
      if (id) selId = id;
      schedule(); view.invalidate();
    };
    cv.addEventListener('pointerup', (e) => end(e, false));
    cv.addEventListener('pointercancel', (e) => end(e, true));
  }

  // ---- the corner box: a click opens the menu; a drag onto the drawing sets the zero point; a double-click puts it back ----
  let cdrag = null;
  corner.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    corner.setPointerCapture(e.pointerId); cdrag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  });
  corner.addEventListener('pointermove', (e) => {
    if (!cdrag || cdrag.id !== e.pointerId) return;
    if (!cdrag.moved && Math.hypot(e.clientX - cdrag.x, e.clientY - cdrag.y) > 4) { cdrag.moved = true; closeMenu(); }
    if (!cdrag.moved) return;
    if (!inCanvas(e)) { hideGhost(); return; }
    const p = stageXY(e), cr = cont.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    hideGhost(); ghost.hidden = false; Object.assign(ghost.style, { left: cr.left - sr.left + 'px', width: cr.width + 'px', top: p.y + 'px', height: '1px' });
    tag.hidden = false; tag.textContent = t('rulers.zero.here'); Object.assign(tag.style, { left: p.x + 14 + 'px', top: p.y + 14 + 'px' });
  });
  const cend = (e, cancel) => {
    if (!cdrag || cdrag.id !== e.pointerId) return;
    const was = cdrag; cdrag = null; hideGhost();
    try { corner.releasePointerCapture(e.pointerId); } catch { /* gone */ }
    if (cancel) return;
    if (was.moved) { if (inCanvas(e)) { const w = worldAt(e); api.setOrigin({ x: roundAt(w.x), y: roundAt(w.y) }); } return; }
    toggleMenu();
  };
  corner.addEventListener('pointerup', (e) => cend(e, false));
  corner.addEventListener('pointercancel', (e) => cend(e, true));
  corner.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMenu(true); } });
  corner.addEventListener('dblclick', () => { closeMenu(); api.setOrigin(null); status?.(t('rulers.zero.reset')); });

  // ---- the corner menu ----
  function closeMenu() { menu.hidden = true; corner.setAttribute('aria-expanded', 'false'); }
  function toggleMenu(focus = false) {
    if (!menu.hidden) { closeMenu(); return; }
    buildMenu();
    menu.hidden = false; corner.setAttribute('aria-expanded', 'true');
    const sr = stage.getBoundingClientRect(), cr = corner.getBoundingClientRect();
    Object.assign(menu.style, { left: cr.right - sr.left + 2 + 'px', top: cr.top - sr.top + 'px' });
    if (focus) menu.querySelector('button:not([disabled])')?.focus();
  }
  function buildMenu() {
    const sp = space(), sc = scaleInfo(sp), unit = effUnit(), lk = locked(), n = guideList(sp).length;
    menu.textContent = '';
    const item = (label, run, { checked = null, disabled = false, keep = false } = {}) => {
      const b = el('button', { type: 'button', role: checked === null ? 'menuitem' : 'menuitemcheckbox', disabled, 'data-rm': '' });
      if (checked !== null) b.setAttribute('aria-checked', String(checked));
      b.append(el('span', { class: 'cc-rm-ck', 'aria-hidden': 'true' }, checked ? '✓' : ''), label);
      b.addEventListener('click', () => { if (!keep) closeMenu(); run(); if (keep) buildMenu(); });
      menu.append(b); return b;
    };
    menu.append(el('p', { class: 'cc-rm-h' }, t('rulers.menu.units')));
    for (const k of R.unitChoices(sp.unit, sp.sheet)) {
      const lab = k === 'follow' ? t('rulers.unit.follow', { unit: sc.ukey === 'unit' && sc.follow ? t('rulers.unit.unit') : unitWord(R.unitKey(sp.unit)) }) : t('rulers.unit.name.' + k);
      item(lab, () => { settings.rulerUnit = k; persist(); refresh(); }, { checked: unit === k || (k === 'follow' && !unit) });
    }
    if (sc.ukey === 'in') item(t('rulers.menu.fraction'), () => { settings.rulerFraction = !(settings.rulerFraction !== false); persist(); refresh(); }, { checked: settings.rulerFraction !== false, keep: true });
    menu.append(el('hr'));
    item(t('rulers.menu.zero'), () => { startPickOrigin(); });
    item(t('rulers.menu.zero.reset'), () => api.setOrigin(null), { disabled: !set().origins?.[sp.key] });
    menu.append(el('hr'));
    item(t('rulers.menu.guides.show'), () => api.showGuides(!guidesOn()), { checked: guidesOn(), keep: true });
    item(t('rulers.menu.guides.lock'), () => api.lock(!lk), { checked: lk, keep: true });
    item(t('rulers.menu.guides.snap'), () => { settings.guideSnap = settings.guideSnap === false; persist(); }, { checked: settings.guideSnap !== false, keep: true });
    item(t('rulers.menu.guides.clear', { n }), () => api.clear(false), { disabled: !n || lk });
    menu.append(el('hr'));
    item(t('rulers.menu.hide'), () => { if (forced.size) { for (const f of forced.values()) delete f.shown; } api.show(false); });
  }
  menu.addEventListener('keydown', (e) => {
    const items = [...menu.querySelectorAll('button:not([disabled])')], i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); closeMenu(); corner.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
  });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && e.target !== corner) closeMenu(); if (!ask.hidden && !ask.contains(e.target)) closeAsk(); }, true);

  function startPickOrigin() {
    status?.(t('rulers.zero.pick'));
    const stop = () => { document.removeEventListener('pointerdown', on, true); document.removeEventListener('keydown', key, true); pickOrigin = null; };
    const on = (e) => { if (!inCanvas(e)) return; e.preventDefault(); e.stopPropagation(); const w = worldAt(e); stop(); api.setOrigin({ x: roundAt(w.x), y: roundAt(w.y) }); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); stop(); } };
    pickOrigin?.(); pickOrigin = stop;
    setTimeout(() => { document.addEventListener('pointerdown', on, true); document.addEventListener('keydown', key, true); }, 0);
  }

  // ---- work with the guides that are there: grab, move, remove (only while no command is running) ----
  function hitAt(e) {
    if (!guidesOn() || locked() || blocked() || engine?.running) return null;
    const list = guideList(); if (!list.length) return null;
    return R.hitGuide(list, worldAt(e), 4 / view.zoom);
  }
  let hoverCls = '';
  function setHover(g) {
    const cls = g ? 'cc-guide-hover-' + g.axis : '';
    if (cls === hoverCls) return;
    if (hoverCls) ui.over.classList.remove(hoverCls);
    if (cls) ui.over.classList.add(cls);
    hoverCls = cls;
  }
  cont.addEventListener('pointermove', (e) => {
    if (drag) {
      if (e.pointerId !== drag.pid) return;
      e.stopPropagation();
      const g = R.findGuide(set(), drag.id)?.guide; if (!g) return;
      const cr = cont.getBoundingClientRect();
      const offRuler = g.axis === 'v' ? e.clientX < cr.left : e.clientY < cr.top;
      const w = worldAt(e); drag.at = roundAt(g.axis === 'h' ? w.y : w.x); drag.remove = offRuler;
      showGhost(g.axis, drag.at, e, offRuler ? t('rulers.drag.remove') : api.textAt(g.axis, drag.at)); ghost.hidden = true;
      schedule(); view.invalidate();
      return;
    }
    if (e.buttons) return;
    setHover(hitAt(e));
  }, true);
  cont.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const g = hitAt(e);
    if (!g) { if (selId) { selId = null; schedule(); view.invalidate(); } return; }
    e.stopPropagation(); e.preventDefault();
    selId = g.id; drag = { id: g.id, pid: e.pointerId, at: null, remove: false, x: e.clientX, y: e.clientY, moved: false };
    try { ui.over.setPointerCapture(e.pointerId); } catch { /* fine */ }
    view.invalidate();
  }, true);
  const dragEnd = (e, cancel) => {
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag; drag = null; hideGhost();
    try { ui.over.releasePointerCapture(e.pointerId); } catch { /* gone */ }
    e.stopPropagation();
    if (cancel || (!d.moved && d.at == null)) { view.invalidate(); return; }
    if (d.remove) { api.remove(d.id); return; }
    if (d.at != null && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 2) api.move(d.id, d.at); else view.invalidate();
  };
  cont.addEventListener('pointerup', (e) => dragEnd(e, false), true);
  cont.addEventListener('pointercancel', (e) => dragEnd(e, true), true);
  cont.addEventListener('dblclick', (e) => {
    const g = hitAt(e); if (!g) return;
    e.stopPropagation(); e.preventDefault(); selId = g.id; openAsk(g, e);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (!selId) return;
    const tg = e.target;
    if (e.key === 'Escape' && !drag) { selId = null; view.invalidate(); return; }
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    if (tg && /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) && tg.value !== '') return;
    if (tg?.isContentEditable || engine?.running || locked()) return;
    if (!R.findGuide(set(), selId)) { selId = null; return; }
    e.preventDefault(); e.stopPropagation(); api.remove(selId);
  }, true);

  // ---- type an exact position ----
  function closeAsk() { ask.hidden = true; askFor = null; }
  function openAsk(g, e) {
    askFor = g.id;
    askText.textContent = t(g.axis === 'h' ? 'rulers.ask.h' : 'rulers.ask.v');
    const p = stageXY(e);
    ask.hidden = false; Object.assign(ask.style, { left: Math.max(4, p.x + 12) + 'px', top: Math.max(4, p.y + 12) + 'px' });
    askIn.value = api.textAt(g.axis, g.at).replace(/ \S+$/, '');
    askIn.select(); askIn.focus();
  }
  ask.addEventListener('submit', (e) => {
    e.preventDefault();
    const g = askFor && R.findGuide(set(), askFor)?.guide; if (!g) { closeAsk(); return; }
    const at = api.parseAt(g.axis, askIn.value);
    if (at === null) { status?.(t('rulers.ask.bad')); askIn.select(); return; }
    closeAsk(); api.move(g.id, at);
  });
  ask.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeAsk(); } });

  host.rulers = api;
  refresh();
  return api;
}
