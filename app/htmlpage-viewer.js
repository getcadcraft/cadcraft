/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: the fallback English of a script embedded in the saved web page (viewerKit().toString()); the page's words come from htmlpage.js labels, which the app fills from plot.html.* keys. A comment inside the function would be written into every saved page. */
/**
 * htmlpage-viewer.js (MW.49): the viewer that sits inside a drawing saved as one web page (htmlpage.js writes the page).
 *
 * viewerKit() is ONE self-contained function: no outside names, so `viewerKit.toString()` is the page's script as it is
 * (htmlpage.js embeds `VIEWER_SOURCE`). It returns the pure functions (tested in Node: zoom at a point, nearest snap point,
 * distance) and `boot()`, which builds the buttons, the layer list and the pan / zoom / measure behaviour in the page.
 * Everything that comes from the drawing (layer names, the drawing name) is written with textContent, never innerHTML.
 * Coordinates: the page's own SVG units (millimetres on the sheet, y down); a view is { x, y, w, h } of the SVG box.
 */
export function viewerKit() {
  /** The view that shows the whole sheet (w × h) in a box of rw × rh pixels, with a margin. */
  function fitView(w, h, rw, rh, pad) {
    const p = pad == null ? 0.03 : pad;
    const k = Math.min(rw / (w * (1 + 2 * p)), rh / (h * (1 + 2 * p)));
    const vw = rw / k, vh = rh / k;
    return { x: (w - vw) / 2, y: (h - vh) / 2, w: vw, h: vh };
  }
  /** The sheet point under a pixel of the box. */
  function toWorld(v, rw, rh, px, py) { return { x: v.x + (px * v.w) / rw, y: v.y + (py * v.h) / rh }; }
  /** Zoom by `f` keeping the sheet point under the pixel (px, py) where it is; the view's width stays within [minW, maxW]. */
  function zoomAt(v, rw, rh, px, py, f, minW, maxW) {
    let nw = v.w / f;
    if (minW > 0 && nw < minW) nw = minW;
    if (maxW > 0 && nw > maxW) nw = maxW;
    const g = v.w / nw, nh = v.h / g, wp = toWorld(v, rw, rh, px, py);
    return { x: wp.x - (px * nw) / rw, y: wp.y - (py * nh) / rh, w: nw, h: nh };
  }
  /** Move the picture by a drag of (dx, dy) pixels. */
  function panBy(v, rw, rh, dx, dy) { return { x: v.x - (dx * v.w) / rw, y: v.y - (dy * v.h) / rh, w: v.w, h: v.h }; }
  /** The snap point nearest (wx, wy) within `r` (sheet units) among those on a layer that is on: its number, or -1.
   *  pts is flat: x, y, layer, x, y, layer … */
  function nearestSnap(pts, on, wx, wy, r) {
    let best = -1, bd = r * r;
    for (let i = 0; i + 2 < pts.length; i += 3) {
      if (!on[pts[i + 2]]) continue;
      const dx = pts[i] - wx;
      if (dx > r || dx < -r) continue;
      const dy = pts[i + 1] - wy;
      const d = dx * dx + dy * dy;
      if (d <= bd) { bd = d; best = i / 3; }
    }
    return best;
  }
  /** Distance and the two parts, in drawing units, between two sheet points (the sheet is y down, the drawing y up). */
  function measure(a, b, mmPerUnit) {
    const k = mmPerUnit > 0 ? mmPerUnit : 1;
    const dx = (b.x - a.x) / k, dy = -(b.y - a.y) / k;
    return { d: Math.hypot(dx, dy), dx, dy };
  }
  /** A number as people read it: at most 4 decimals, no trailing zeros, no "-0". */
  function fmtNum(n) {
    if (!Number.isFinite(n)) return '0';
    let s = n.toFixed(4);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s === '-0' ? '0' : s;
  }
  function say(s, o) { return String(s).replace(/\{(\w+)\}/g, (m, k) => (o && k in o ? String(o[k]) : m)); }

  function boot() {
    const doc = document;
    const data = JSON.parse(doc.getElementById('cc-data').textContent);
    const L = data.labels || {};
    const svg = doc.getElementById('cc-svg'), stage = doc.getElementById('cc-stage');
    const SVGNS = svg.namespaceURI;
    const names = data.layers || [], pts = data.snap || [];
    const on = names.map(() => true);
    let view = null, rect = { w: 1, h: 1 };
    const sheet = { w: data.sheet.w, h: data.sheet.h };

    // line weights: the lines keep their screen width while zooming (the style sheet sets vector-effect), so a weight is pixels
    for (const p of svg.querySelectorAll('path[stroke-width]')) {
      const mm = parseFloat(p.getAttribute('stroke-width')) || 0.25;
      p.style.strokeWidth = Math.max(1, Math.min(3, mm * 4)) + 'px';
    }
    const groups = names.map(() => []), index = new Map(names.map((n, i) => [n, i]));
    for (const g of svg.querySelectorAll('g[data-layer]')) { const i = index.get(g.getAttribute('data-layer')); if (i != null) groups[i].push(g); }

    function mk(tag, text, attrs) {
      const e = doc.createElement(tag);
      if (text != null) e.textContent = text;
      if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
      return e;
    }
    // the bar
    const bar = doc.getElementById('cc-bar'), out = doc.getElementById('cc-read');
    const btn = (label, fn, extra) => { const b = mk('button', label, Object.assign({ type: 'button' }, extra || {})); b.addEventListener('click', fn); bar.insertBefore(b, out); return b; };
    btn(L.fit || 'Fit', () => fit());
    btn(L.zoomIn || 'Zoom in', () => zoomCentre(1.25), { 'aria-keyshortcuts': '+' });
    btn(L.zoomOut || 'Zoom out', () => zoomCentre(0.8), { 'aria-keyshortcuts': '-' });
    const mbtn = btn(L.measure || 'Measure', () => setMeasure(!measuring), { 'aria-pressed': 'false' });

    // the layer list
    const lp = doc.getElementById('cc-layers');
    lp.appendChild(mk('h2', L.layers || 'Layers'));
    const row = mk('div');
    const boxes = [];
    const setAll = (v) => { names.forEach((n, i) => setLayer(i, v)); boxes.forEach((b) => { b.checked = v; }); };
    const ba = mk('button', L.all || 'All', { type: 'button' }), bn = mk('button', L.none || 'None', { type: 'button' });
    ba.addEventListener('click', () => setAll(true)); bn.addEventListener('click', () => setAll(false));
    row.append(ba, bn); lp.appendChild(row);
    const ul = mk('ul');
    names.forEach((n, i) => {
      const li = mk('li'), lab = mk('label'), cb = mk('input', null, { type: 'checkbox', checked: 'checked' }), sp = mk('span', n);
      cb.addEventListener('change', () => setLayer(i, cb.checked));
      boxes.push(cb); lab.append(cb, sp); li.appendChild(lab); ul.appendChild(li);
    });
    lp.appendChild(ul);
    function setLayer(i, v) { on[i] = !!v; for (const g of groups[i]) g.style.display = v ? '' : 'none'; if (measuring) drawOver(); }

    // the footer
    const f = [data.name, data.date, say(L.units || 'Units: {u}', { u: data.units }), say(L.scale || 'Scale {s}', { s: data.scale })];
    if (data.mixed) f.push(L.mixed || 'Viewports differ in scale: distances use the first');
    if (data.leftOut && data.leftOut.pictures) f.push(say(L.pictures || '{n} picture(s) left out', { n: data.leftOut.pictures }));
    if (data.snapCap) f.push(say(L.cap || 'Measuring snaps to the first {n} points only', { n: data.snapN }));
    f.push(L.made || 'Made with CadCraft');
    doc.getElementById('cc-foot').textContent = f.filter(Boolean).join('  ·  ');

    // view
    function size() { const r = stage.getBoundingClientRect(); rect = { w: Math.max(r.width, 1), h: Math.max(r.height, 1), l: r.left, t: r.top }; }
    function apply() { svg.setAttribute('viewBox', view.x + ' ' + view.y + ' ' + view.w + ' ' + view.h); if (measuring) drawOver(); }
    function fit() { size(); view = fitView(sheet.w, sheet.h, rect.w, rect.h); fit.w = view.w; apply(); }
    function limits() { return { min: (fit.w || view.w) / 4000, max: (fit.w || view.w) * 8 }; }
    function zoomCentre(f2) { const l = limits(); view = zoomAt(view, rect.w, rect.h, rect.w / 2, rect.h / 2, f2, l.min, l.max); apply(); }
    function panKey(dx, dy) { view = panBy(view, rect.w, rect.h, dx * rect.w, dy * rect.h); apply(); }

    // measuring
    let measuring = false, first = null, last = null, hover = null;
    const over = doc.getElementById('cc-over');
    const ln = doc.createElementNS(SVGNS, 'line'), c1 = doc.createElementNS(SVGNS, 'circle'), c2 = doc.createElementNS(SVGNS, 'circle'), cs = doc.createElementNS(SVGNS, 'circle');
    for (const e of [ln, c1, c2, cs]) { e.setAttribute('class', 'ov'); e.style.display = 'none'; over.appendChild(e); }
    cs.setAttribute('class', 'ov snap');
    function snapAt(px, py) {
      const wp = toWorld(view, rect.w, rect.h, px, py), r = (10 * view.w) / rect.w;
      const i = nearestSnap(pts, on, wp.x, wp.y, r);
      return i >= 0 ? { x: pts[i * 3], y: pts[i * 3 + 1], snapped: true } : { x: wp.x, y: wp.y, snapped: false };
    }
    function place(c, p) { const r = (4 * view.w) / rect.w; c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); c.setAttribute('r', r); c.style.display = ''; }
    function drawOver() {
      for (const e of [ln, c1, c2, cs]) e.style.display = 'none';
      if (!measuring) return;
      const a = first || (last && last.a), b = first ? hover : last && last.b;
      if (a) place(c1, a);
      if (a && b) { ln.setAttribute('x1', a.x); ln.setAttribute('y1', a.y); ln.setAttribute('x2', b.x); ln.setAttribute('y2', b.y); ln.style.display = ''; place(c2, b); }
      if (hover && hover.snapped) place(cs, hover);
    }
    function readout(a, b) {
      const m = measure(a, b, data.mmPerUnit), u = data.units;
      out.textContent = say(L.distance || 'Distance {d} {u}   dx {dx}   dy {dy}', { d: fmtNum(m.d), dx: fmtNum(m.dx), dy: fmtNum(m.dy), u });
    }
    function setMeasure(v) {
      measuring = v; first = null; last = null; hover = null;
      mbtn.setAttribute('aria-pressed', v ? 'true' : 'false');
      stage.classList.toggle('measuring', v);
      out.textContent = v ? (L.pickFirst || 'Click the first point') : '';
      drawOver();
    }
    function click(px, py) {
      const p = snapAt(px, py);
      if (!first) { first = p; last = null; out.textContent = L.pickSecond || 'Click the second point'; }
      else { last = { a: first, b: p }; readout(first, p); first = null; }
      hover = p; drawOver();
    }

    // pointer: drag pans, a still click measures, two fingers pinch, wheel zooms at the pointer
    const ptrs = new Map();
    let moved = 0, pinch = null;
    stage.addEventListener('pointerdown', (e) => {
      size();
      stage.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, { x: e.clientX - rect.l, y: e.clientY - rect.t });
      moved = 0;
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; moved = 99; }
    });
    stage.addEventListener('pointermove', (e) => {
      const px = e.clientX - rect.l, py = e.clientY - rect.t, p = ptrs.get(e.pointerId);
      if (!p) { if (measuring) { hover = snapAt(px, py); drawOver(); } return; }
      if (ptrs.size === 2 && pinch) {
        ptrs.set(e.pointerId, { x: px, y: py });
        const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, l = limits();
        view = panBy(view, rect.w, rect.h, cx - pinch.cx, cy - pinch.cy);
        if (pinch.d > 0 && d > 0) view = zoomAt(view, rect.w, rect.h, cx, cy, d / pinch.d, l.min, l.max);
        pinch = { d, cx, cy }; apply(); return;
      }
      const dx = px - p.x, dy = py - p.y;
      moved += Math.abs(dx) + Math.abs(dy);
      ptrs.set(e.pointerId, { x: px, y: py });
      if (moved > 4) { view = panBy(view, rect.w, rect.h, dx, dy); apply(); }
    });
    const up = (e) => {
      const p = ptrs.get(e.pointerId);
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (p && e.type === 'pointerup' && moved <= 4 && measuring && ptrs.size === 0) click(e.clientX - rect.l, e.clientY - rect.t);
    };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', (e) => {
      e.preventDefault(); size();
      const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1, l = limits();
      view = zoomAt(view, rect.w, rect.h, e.clientX - rect.l, e.clientY - rect.t, Math.exp((-e.deltaY * k) * 0.0015), l.min, l.max);
      apply();
    }, { passive: false });
    doc.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (k === '+' || k === '=') zoomCentre(1.25);
      else if (k === '-' || k === '_') zoomCentre(0.8);
      else if (k === '0') fit();
      else if (k === 'ArrowLeft') panKey(0.1, 0);
      else if (k === 'ArrowRight') panKey(-0.1, 0);
      else if (k === 'ArrowUp') panKey(0, 0.1);
      else if (k === 'ArrowDown') panKey(0, -0.1);
      else if (k === 'Escape') { if (measuring) setMeasure(false); }
      else return;
      e.preventDefault();
    });
    window.addEventListener('resize', () => { const c = toWorld(view, rect.w, rect.h, rect.w / 2, rect.h / 2); size(); const h = (view.w * rect.h) / rect.w; view = { x: c.x - view.w / 2, y: c.y - h / 2, w: view.w, h }; apply(); });
    fit();
    stage.setAttribute('data-ready', '1');
  }
  return { fitView, toWorld, zoomAt, panBy, nearestSnap, measure, fmtNum, boot };
}

/** The script text a saved page carries. */
export const VIEWER_SOURCE = '(' + viewerKit.toString() + ')().boot();';
