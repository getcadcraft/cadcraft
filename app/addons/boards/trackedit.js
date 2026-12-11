/* SPDX-License-Identifier: Apache-2.0 */
/**
 * trackedit.js — the Draw track tool on the board picture (0.14 MW.207): pointer and keys over the panel's SVG, a live preview, selecting and deleting
 * tracks and vias, and Undo for those steps. What may be placed is decided in lib/handroute.js (the rule check's own rules); this file only draws and listens.
 * A track being drawn is held here until it is finished: it goes on the board in one step, which is one Undo.
 *
 * trackEditor({ t, el, sv, words, board(), changed(message), say(text) }) → { controls(svg) → nodes, reset(), state, history }
 */
import * as E from './lib/index.js';

const H = E.handroute, D = E.boarddraw, RED = '#e11d1d', SEL = '#f5b301';
const GRID = 0.05;   // corners are taken to 0.05 mm
const snap = (p) => [Math.round(p[0] / GRID) * GRID, Math.round(p[1] / GRID) * GRID].map((v) => +v.toFixed(6));

export function trackEditor({ t, el, sv, words, board, changed, say }) {
  const st = { on: false, run: null, sel: null, layer: '', width: '', view: null, hover: null, free: false, note: '', bad: false, focus: false };
  const history = [];
  let svg = null, over = null, noteEl = null, runRow = null, pan = null, frame = 0;

  const reset = () => { st.run = null; st.sel = null; st.view = null; st.hover = null; st.note = ''; history.length = 0; };
  const layerOf = (b) => (st.run ? st.run.layer : b.layers.includes(st.layer) ? st.layer : b.layers[0]);
  const widthOf = (b) => (Number(st.width) > 0 ? Number(st.width) : b.rules.trackWidth);
  const inkOf = (b, layer) => D.LAYERS[layer === b.layers[0] ? 'PCB-TOP' : layer === b.layers[b.layers.length - 1] ? 'PCB-BOTTOM' : 'PCB-INNER'].ink;
  const note = (text, bad = false) => { st.note = text || ''; st.bad = bad; if (noteEl) { noteEl.textContent = st.note; noteEl.className = 'bd-note ' + (bad ? 'bd-err' : ''); noteEl.setAttribute('data-dr-bad', bad ? '1' : '0'); } };
  const idle = () => note(st.on ? t('boards.draw.start') : '');
  const again = (message) => { st.focus = true; changed(message); };   // the picture is drawn anew: it takes the focus back, so the keys keep working

  /** The rule's own words, with the object names a person can read. */
  const ruleWords = (p) => {
    const b = board(), name = (id) => {
      let m = /^track(\d+)\./.exec(id); if (m) return b.tracks[+m[1]] ? t('boards.draw.trackof', { net: b.tracks[+m[1]].net }) : t('boards.draw.thistrack');
      m = /^via(\d+)$/.exec(id); if (m) return b.vias[+m[1]] ? t('boards.draw.viaof', { net: b.vias[+m[1]].net }) : t('boards.draw.thisvia');
      return id;
    };
    return words({ ...p, objects: (p.objects || []).map(name) });
  };

  // ---------------------------------------------------------------- pointer
  const toBoard = (e) => { const m = svg.getScreenCTM(); if (!m) return null; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, -p.y]; };
  const tolerance = () => { const m = svg.getScreenCTM(); return Math.max(0.1, m && m.a > 0 ? 4 / m.a : 0.3); };

  /** Where the pointer would take the run: onto copper of its net, else a corner. */
  function target(b, p) {
    const r = st.run, end = H.endAt(b, p, r.net, r.layer, { tol: tolerance() });
    if (end && end.onLayer && !(end.id === r.from && !r.pieces.length)) return { at: end.at, end };
    if (end && !end.onLayer) return { at: end.at, otherSide: end };
    return { at: snap(p), end: null };
  }
  const piecesTo = (b, at) => H.segment(b, st.run.at, at, { net: st.run.net, layer: st.run.layer, width: widthOf(b), free: st.free, pending: st.run.vias });

  function paint() {
    if (!over || !board()) return;
    const b = board(), lw = Math.max(0.05, (b.extent()[2] - b.extent()[0]) / 500), kids = [];
    const line = (a, c, w, ink, attrs = {}) => sv('line', { x1: a[0], y1: -a[1], x2: c[0], y2: -c[1], stroke: ink, 'stroke-width': w, 'stroke-linecap': 'round', ...attrs });
    const dot = (p, rad, attrs) => sv('circle', { cx: p[0], cy: -p[1], r: rad, ...attrs });
    if (st.sel) {
      if (st.sel.kind === 'track' && b.tracks[st.sel.index]) { const tr = b.tracks[st.sel.index]; for (let i = 1; i < tr.pts.length; i++) kids.push(line(tr.pts[i - 1], tr.pts[i], tr.width + 2 * lw, SEL, { 'data-dr': 'selected' })); }
      else if (st.sel.kind === 'via' && b.vias[st.sel.index]) { const v = b.vias[st.sel.index]; kids.push(dot([v.x, v.y], v.dia / 2 + lw, { fill: 'none', stroke: SEL, 'stroke-width': 2 * lw, 'data-dr': 'selected' })); }
    }
    const r = st.run;
    if (r) {
      for (const p of r.pieces) kids.push(line(p.a, p.b, p.width, inkOf(b, p.layer), { 'data-dr': 'placed', 'data-dr-layer': p.layer }));
      for (const v of r.vias) kids.push(dot([v.x, v.y], v.dia / 2, { fill: D.LAYERS['PCB-PADS'].ink, 'data-dr': 'via' }), dot([v.x, v.y], v.drill / 2, { fill: '#fff' }));
      kids.push(dot(r.at, Math.max(widthOf(b) / 2, 2 * lw), { fill: 'none', stroke: inkOf(b, r.layer), 'stroke-width': lw }));
      if (st.hover) {
        const to = target(b, st.hover), seg = piecesTo(b, to.at);
        for (const p of seg.pieces) kids.push(line(p.a, p.b, p.width, seg.ok ? inkOf(b, p.layer) : RED, { 'stroke-opacity': seg.ok ? 0.55 : 0.85, 'data-dr': 'preview', 'data-dr-ok': seg.ok ? '1' : '0', 'data-dr-layer': p.layer }));
        if (!seg.ok) note(ruleWords(seg.problems[0]), true);
        else if (to.end) note(t('boards.draw.toend', { net: r.net }));
        else if (to.otherSide) note(t('boards.draw.otherside'));
        else note(t('boards.draw.drawing', { net: r.net, layer: r.layer }));
      }
    }
    over.replaceChildren(...kids);
  }
  const later = () => { if (frame) return; frame = requestAnimationFrame(() => { frame = 0; paint(); }); };

  // ---------------------------------------------------------------- the steps of a run
  function finish() {
    const b = board(), r = st.run; st.run = null; st.hover = null;
    if (!r || (!r.pieces.length && !r.vias.length)) { runButtons(); idle(); paint(); return; }
    history.push({ tracks: b.tracks.slice(), vias: b.vias.slice() });
    H.commit(b, { net: r.net, pieces: r.pieces, vias: r.vias });
    const open = H.openNets(b).includes(r.net);
    st.note = t('boards.draw.start'); st.bad = false;
    again(t(open ? 'boards.draw.addedopen' : 'boards.draw.added', { net: r.net }));
  }
  const step = (pieces, via, layer, at) => { const r = st.run; r.steps.push({ pieces: r.pieces.length, vias: r.vias.length, at: r.at, layer: r.layer }); r.pieces.push(...pieces); if (via) r.vias.push(via); r.at = at; r.layer = layer; st.layer = layer; };
  function takeBack() {
    const r = st.run; if (!r) return;
    const s = r.steps.pop();
    if (!s) { st.run = null; runButtons(); idle(); paint(); return; }
    r.pieces.length = s.pieces; r.vias.length = s.vias; r.at = s.at; r.layer = s.layer; st.layer = s.layer; note(t('boards.draw.drawing', { net: r.net, layer: r.layer })); runButtons(); paint();
  }
  function viaHere() {
    const b = board(), r = st.run;
    if (b.layers.length < 2) { note(t('boards.draw.onelayer'), true); return; }
    const next = b.layers[(b.layers.indexOf(layerOf(b)) + 1) % b.layers.length];
    if (!r) { st.layer = next; idle(); again(''); return; }
    const to = st.hover ? target(b, st.hover) : { at: r.at }, seg = piecesTo(b, to.at);
    if (!seg.ok) { note(ruleWords(seg.problems[0]), true); return; }
    const v = H.viaCheck(b, to.at, { net: r.net, pending: r.vias });
    if (!v.ok) { note(ruleWords(v.problems[0]), true); return; }
    step(seg.pieces, v.via, next, to.at);
    note(t(v.needed ? 'boards.draw.via' : 'boards.draw.layer', { layer: next }));
    runButtons(); paint();
  }
  function click(p) {
    const b = board(); if (!b) return;
    const pick = () => H.pickAt(b, p, { tol: tolerance() });
    const select = (hit) => { st.sel = hit; note(hit ? t(hit.kind === 'via' ? 'boards.draw.selvia' : 'boards.draw.seltrack', { net: hit.net }) : ''); again(null); };
    if (!st.on) { const hit = pick(); if (hit || st.sel) select(hit); return; }
    if (!st.run) {
      const s = H.startAt(b, p, layerOf(b), { tol: tolerance() });
      if (!s.ok) { const hit = s.why === 'nothing' ? pick() : null; if (hit) { select(hit); return; } note(t(s.why === 'nonet' ? 'boards.draw.nonet' : 'boards.draw.nothing'), true); return; }
      st.sel = null; st.run = { net: s.net, layer: s.layer, at: s.at, from: s.id, pieces: [], vias: [], steps: [] }; st.layer = s.layer;
      note(t('boards.draw.drawing', { net: s.net, layer: s.layer })); runButtons(); paint(); return;
    }
    const to = target(b, p), seg = piecesTo(b, to.at);
    if (!seg.ok) { note(ruleWords(seg.problems[0]), true); return; }   // a red piece is not placed
    if (!seg.pieces.length) { if (to.end && (st.run.pieces.length || st.run.vias.length)) finish(); return; }
    step(seg.pieces, null, st.run.layer, to.at);
    if (to.end) { finish(); return; }
    note(to.otherSide ? t('boards.draw.otherside') : t('boards.draw.drawing', { net: st.run.net, layer: st.run.layer }));
    runButtons(); paint();
  }

  // ---------------------------------------------------------------- delete and undo
  function remove() {
    const b = board(), s = st.sel; if (!s) return;
    history.push({ tracks: b.tracks.slice(), vias: b.vias.slice() });
    const gone = s.kind === 'via' ? H.removeVia(b, s.index) : H.removeTrack(b, s.index);
    st.sel = null; st.note = st.on ? t('boards.draw.start') : ''; st.bad = false;
    if (!gone) { history.pop(); return; }
    again(t(s.kind === 'via' ? 'boards.draw.delvia' : 'boards.draw.deltrack', { net: gone.net }));
  }
  function undo() {
    const b = board(), h = history.pop(); if (!h) return;
    b.tracks = h.tracks; b.vias = h.vias; st.sel = null; st.run = null; st.note = st.on ? t('boards.draw.start') : ''; st.bad = false;
    again(t('boards.draw.undone'));
  }
  function toggle() {
    if (st.on && st.run) { st.on = false; finish(); again(null); return; }
    st.on = !st.on; st.sel = null; st.note = st.on ? t('boards.draw.start') : ''; st.bad = false; again(null);
  }

  // ---------------------------------------------------------------- keys and zoom
  function key(e) {
    if (e.key === 'Shift') { st.free = true; later(); return; }
    let done = true;
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) { if (st.run) takeBack(); else undo(); }
    else if (e.ctrlKey || e.metaKey || e.altKey) done = false;
    else if ((e.key === 'v' || e.key === 'V') && st.on) viaHere();
    else if (e.key === 'Backspace' && st.run) takeBack();
    else if ((e.key === 'Delete' || e.key === 'Backspace') && st.sel) remove();
    else if (e.key === 'Escape' && st.run) finish();
    else if (e.key === 'Escape' && (st.on || st.sel)) { st.on = false; st.sel = null; st.note = ''; again(null); }
    else done = false;
    if (done) { e.preventDefault(); e.stopPropagation(); }   // the drawing's own keys stay out while the board picture has the focus
  }
  function zoom(factor, about) {
    const vb = svg.viewBox.baseVal, full = svg.__full, w = Math.min(full[2], Math.max(full[2] / 16, vb.width * factor)), k = w / vb.width, h = vb.height * k;
    const cx = about ? about[0] : vb.x + vb.width / 2, cy = about ? -about[1] : vb.y + vb.height / 2;
    let x = cx - (cx - vb.x) * k, y = cy - (cy - vb.y) * k;
    x = Math.min(full[0] + full[2] - w, Math.max(full[0], x)); y = Math.min(full[1] + full[3] - h, Math.max(full[1], y));
    st.view = w >= full[2] - 1e-9 ? null : [x, y, w, h]; svg.setAttribute('viewBox', (st.view || full).join(' '));
  }

  function runButtons() {
    if (!runRow) return;
    for (const b of runRow.querySelectorAll('button')) b.disabled = !st.run;
  }

  /** Wire the picture and return what goes under it. Called every time the Board section is drawn. */
  function controls(picture) {
    const b = board();
    svg = picture; svg.__full = svg.getAttribute('viewBox').split(' ').map(Number);
    if (st.view) svg.setAttribute('viewBox', st.view.join(' '));
    if (st.sel && !(st.sel.kind === 'via' ? b.vias : b.tracks)[st.sel.index]) st.sel = null;
    over = sv('g', { 'data-boards-overlay': '', 'pointer-events': 'none' }); svg.append(over);
    svg.setAttribute('tabindex', '0'); svg.setAttribute('data-boards-pic', st.on ? 'draw' : 'select'); svg.setAttribute('role', 'application'); svg.setAttribute('aria-label', t('boards.draw.aria'));
    svg.style.cursor = st.on ? 'crosshair' : 'default'; svg.style.touchAction = st.on ? 'none' : '';
    if (st.on) svg.style.maxHeight = '30rem';
    svg.addEventListener('pointerdown', (e) => { if (e.button === 1) { e.preventDefault(); const m = svg.getScreenCTM(); pan = { x: e.clientX, y: e.clientY, k: m.a, vb: svg.getAttribute('viewBox').split(' ').map(Number) }; try { svg.setPointerCapture(e.pointerId); } catch { /* not needed */ } } });
    svg.addEventListener('pointermove', (e) => {
      if (pan) { const f = svg.__full, v = pan.vb; st.view = [Math.min(f[0] + f[2] - v[2], Math.max(f[0], v[0] - (e.clientX - pan.x) / pan.k)), Math.min(f[1] + f[3] - v[3], Math.max(f[1], v[1] - (e.clientY - pan.y) / pan.k)), v[2], v[3]]; svg.setAttribute('viewBox', st.view.join(' ')); return; }
      if (!st.run) return; st.hover = toBoard(e); st.free = e.shiftKey; later();
    });
    svg.addEventListener('pointerup', () => { pan = null; });
    svg.addEventListener('click', (e) => { const p = toBoard(e); if (!p) return; svg.focus({ preventScroll: true }); st.hover = p; st.free = e.shiftKey; click(p); });
    svg.addEventListener('keydown', key);
    svg.addEventListener('keyup', (e) => { if (e.key === 'Shift') { st.free = false; later(); } });
    svg.addEventListener('wheel', (e) => { if (!st.on) return; e.preventDefault(); zoom(e.deltaY < 0 ? 1 / 1.25 : 1.25, toBoard(e)); }, { passive: false });

    const button = (id, label, fn, attrs = {}) => el('button', { type: 'button', className: 'bd-btn btn-line btn-xs-cc' + (attrs['aria-pressed'] === 'true' ? ' is-on' : ''), 'data-boards-act': id, onclick: () => { fn(); if (svg.isConnected) svg.focus({ preventScroll: true }); }, ...attrs }, label);
    const tools = el('div', { className: 'bd-row' }, button('draw-track', t('boards.draw.tool'), toggle, { 'aria-pressed': String(st.on) }), button('draw-delete', t('boards.draw.delete'), remove, { disabled: !st.sel, className: 'bd-btn btn-line btn-danger btn-xs-cc' }), button('draw-undo', t('boards.draw.undo'), undo, { disabled: !history.length }),
      button('draw-zoomin', t('boards.draw.zoomin'), () => zoom(1 / 1.5)), button('draw-zoomout', t('boards.draw.zoomout'), () => zoom(1.5)), button('draw-fit', t('boards.draw.fit'), () => { st.view = null; svg.setAttribute('viewBox', svg.__full.join(' ')); }));
    noteEl = el('p', { className: 'bd-note', 'aria-live': 'polite', 'data-boards-out': 'draw' });
    note(st.note, st.bad);
    const out = [tools, noteEl];
    runRow = null;
    if (st.on) {
      const layer = el('select', { class: 'field-cc',  'data-boards': 'draw-layer' }, b.layers.map((l) => el('option', { value: l, selected: l === layerOf(b) }, l)));
      layer.addEventListener('change', () => { if (st.run) { layer.value = st.run.layer; note(t('boards.draw.usevia'), true); } else st.layer = layer.value; });
      const width = el('input', { class: 'field-cc',  type: 'number', step: 'any', min: '0.01', 'data-boards': 'draw-width', value: st.width, placeholder: String(b.rules.trackWidth) });
      width.addEventListener('change', () => { st.width = width.value.trim(); paint(); });
      runRow = el('div', { className: 'bd-row' }, button('draw-via', t('boards.draw.viabtn'), viaHere), button('draw-back', t('boards.draw.back'), takeBack), button('draw-finish', t('boards.draw.finish'), finish));
      out.push(el('div', { className: 'bd-grid' }, el('label', { className: 'bd-field' }, el('span', {}, t('boards.draw.layerfield')), layer), el('label', { className: 'bd-field' }, el('span', {}, t('boards.draw.widthfield')), width)), runRow, el('p', { className: 'bd-note' }, t('boards.draw.keys')));
      runButtons();
    }
    paint();
    if (st.focus) { st.focus = false; const me = svg; queueMicrotask(() => { if (me.isConnected) me.focus({ preventScroll: true }); }); }
    return out;
  }

  return { controls, reset, state: st, history };
}
