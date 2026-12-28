/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: the script of a page shown inside an AI chat app (no language loader there). Its words are LABELS below. */
/**
 * chat-viewer.js (MW.1614): the two pages an AI chat app shows for plan_show and drawing_show (tools/mcp/views.mjs), built from
 * htmlpage-viewer.js: viewerKit()'s own pan, zoom, snap and measure functions, with chatKit() around them for what a tool view
 * needs (the MCP Apps messages with the host, drawing data instead of an inline SVG, levels, picking and asking).
 *
 *   chatPage('plan' | 'drawing') → the whole page as text. No DOM here: runs in Node.
 *
 * The page fetches nothing and stores nothing. It listens only to its parent frame, and writes everything that comes from a
 * file with textContent or setAttribute on SVG geometry, never as markup.
 */
import { viewerKit } from './htmlpage-viewer.js';

export const CHAT_CSP = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:";

export const LABELS = {
  fit: 'Fit', measure: 'Measure', layers: 'Layers', level: 'Level', ask: 'Ask about this', waiting: 'Waiting for the plan', waitingDrawing: 'Waiting for the drawing',
  pickFirst: 'Click the first point', pickSecond: 'Click the second point', distance: 'Distance {d} {u}   dx {dx}   dy {dy}',
  loading: 'Loading part {i} of {n}', failed: 'Could not load: {why}', sent: 'Question sent to the chat', notSent: 'The chat did not take the question',
  leftOut: '{n} very small item(s) left out', wall: 'Wall', door: 'Door', window: 'Window', opening: 'Opening', stair: 'Stair', column: 'Column', room: 'Room',
  line: 'Line', polyline: 'Polyline', closed: 'Closed polyline', arc: 'Arc', circle: 'Circle', text: 'Text', area: 'Filled area',
  length: 'Length', radius: 'Radius', size: 'Size', layer: 'Layer', askThis: 'Tell me about {what}',
};

/** The page's script. Self-contained (its source text is written into the page): no outside names but `kit` and `boot`. */
export function chatKit(kit, boot) {
  const L = boot.labels, KIND = boot.kind;
  const doc = document, say = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (o && k in o ? String(o[k]) : m));
  const $ = (id) => doc.getElementById(id);
  const svg = $('cc-svg'), stage = $('cc-stage'), bar = $('cc-bar'), read = $('cc-read'), info = $('cc-info'), panel = $('cc-layers'), note = $('cc-note');
  const NS = svg.namespaceURI;
  const el = (tag, attrs, text) => { const e = doc.createElement(tag); if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
  const sv = (tag, attrs, parent) => { const e = doc.createElementNS(NS, tag); if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

  // ---------------------------------------------------------------- the host (MCP Apps: JSON-RPC over postMessage, parent only)
  let nextId = 1, hostOrigin = null, hostCanMessage = true;
  const waiting = new Map();
  const post = (msg) => window.parent.postMessage(msg, '*');
  const request = (method, params) => new Promise((ok, no) => { const id = nextId++; waiting.set(id, { ok, no }); post({ jsonrpc: '2.0', id, method, params }); });
  const notify = (method, params) => post({ jsonrpc: '2.0', method, params });
  window.addEventListener('message', (ev) => {
    if (ev.source !== window.parent || (hostOrigin !== null && ev.origin !== hostOrigin)) return;
    const m = ev.data;
    if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0') return;
    if (m.method === undefined) {
      const w = waiting.get(m.id);
      if (!w) return;
      waiting.delete(m.id);
      if (hostOrigin === null) hostOrigin = ev.origin;
      if (m.error) w.no(new Error(String(m.error.message || 'error'))); else w.ok(m.result || {});
      return;
    }
    const p = m.params || {};
    if (m.method === 'ui/notifications/tool-result') onResult(p);
    else if (m.method === 'ui/notifications/host-context-changed') context(p);
    else if ((m.method === 'ui/resource-teardown' || m.method === 'ping') && m.id !== undefined) post({ jsonrpc: '2.0', id: m.id, result: {} });
    else if (m.id !== undefined) post({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Method not found' } });
  });
  function context(c) { if (c && (c.theme === 'dark' || c.theme === 'light')) doc.documentElement.setAttribute('data-theme', c.theme); }

  // ---------------------------------------------------------------- state
  let data = null, viewId = null, level = null, view = null, fitW = 1, run = 0;
  let rect = { w: 1, h: 1, l: 0, t: 0 };
  let groups = [], on = [], objects = [], prims = [], snap = [], labels = [], picked = null;
  let measuring = false, first = null, last = null, hover = null;
  let clipBase = null;

  const undelta = (a) => { const o = [a[0], a[1]]; for (let i = 2; i < a.length; i += 2) o.push(o[i - 2] + a[i], o[i - 1] + a[i + 1]); return o; };
  const pathOf = (p, close) => { let s = 'M' + p[0] + ' ' + p[1]; for (let i = 2; i < p.length; i += 2) s += 'L' + p[i] + ' ' + p[i + 1]; return close ? s + 'Z' : s; };
  const arcPts = (a) => {   // [cx, cy, r, start, sweep] with tenths of degrees, y up angles on a y down sheet
    const a0 = (a[3] * Math.PI) / 1800, sw = (a[4] * Math.PI) / 1800, n = Math.max(2, Math.ceil(Math.abs(sw) / (Math.PI / 36))), o = [];
    for (let i = 0; i <= n; i++) { const t = a0 + (sw * i) / n; o.push(a[0] + a[2] * Math.cos(t), a[1] - a[2] * Math.sin(t)); }
    return o;
  };

  function addPrims(list) {
    for (const q of list || []) {
      const l = q[0], type = q[1] % 8, clip = Math.floor(q[1] / 8);
      let host = groups[l];
      if (!host) continue;
      if (clip) { let c = host.querySelector('g[data-clip="' + clip + '"]'); if (!c) c = sv('g', { 'data-clip': String(clip), 'clip-path': 'url(#cc-clip' + clip + ')' }, host); host = c; }
      if (type === 4) {
        const t = q[2], e = sv('text', { class: 'tx', 'font-size': t[2], transform: 'translate(' + t[0] + ' ' + t[1] + ') rotate(' + -t[3] / 10 + ')', 'text-anchor': t[4] === 1 ? 'middle' : t[4] === 2 ? 'end' : 'start' }, host);
        e.textContent = String(q[3]);
        prims.push({ l, type, pts: [t[0], t[1]], h: t[2], text: String(q[3]) });
        continue;
      }
      let pts, d, loops = null;
      if (type === 3) {
        const a = q[2];
        pts = arcPts([a[0], a[1], a[2], a[3], a[4]]);
        d = pathOf(pts, false);
        snap.push(pts[0], pts[1], l, pts[pts.length - 2], pts[pts.length - 1], l, a[0], a[1], l);
        prims.push({ l, type, pts, r: a[2], sweep: a[4] });
      } else {
        pts = undelta(q[2]);
        d = pathOf(pts, type !== 0);
        if (type === 2) { loops = [pts, ...q.slice(3).map(undelta)]; d = loops.map((p) => pathOf(p, true)).join(''); }
        for (let i = 0; i < pts.length; i += 2) snap.push(pts[i], pts[i + 1], l);
        prims.push({ l, type, pts });
      }
      sv('path', { d, class: type === 2 ? 'fl' : 'ln', ...(type === 2 ? { 'fill-rule': 'evenodd' } : {}) }, host);
    }
  }
  function addObjects(list) { for (const o of list || []) objects.push({ ...o, pts: undelta(o.p) }); }

  function setLayer(i, v) { on[i] = !!v; if (groups[i]) groups[i].style.display = v ? '' : 'none'; if (i === data.layers.indexOf('Rooms') && KIND === 'plan') for (const t of labels) t.e.style.display = v ? '' : 'none'; if (picked && picked.l === i && !v) pick(null); drawOver(); }

  function build(d) {
    data = d; prims = []; objects = []; snap = []; labels = []; picked = null; first = last = hover = null;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const defs = sv('defs', null, svg);
    (d.clips || []).forEach((c, i) => { const cp = sv('clipPath', { id: 'cc-clip' + (i + 1) }, defs); sv('path', { d: pathOf(undelta(c), true) }, cp); });
    const keepOn = on.length === d.layers.length ? on.slice() : d.layers.map((n, i) => !(d.off || []).includes(i));
    groups = d.layers.map((n) => sv('g', { 'data-layer': n }, svg));
    on = keepOn;
    const lab = sv('g', { id: 'cc-labels' }, svg);
    for (const r of d.rooms || []) {
      const t = sv('text', { class: 'rl', x: r.at[0], y: r.at[1], 'text-anchor': 'middle' }, lab);
      const a = sv('tspan', { x: r.at[0] }, t); a.textContent = [r.number, r.name].filter(Boolean).join(' ');
      const b = sv('tspan', { x: r.at[0], dy: '1.2em' }, t); b.textContent = r.area.toFixed(1) + ' m\u00b2';
      labels.push({ e: t });
    }
    sv('g', { id: 'cc-over' }, svg);
    addPrims(d.g); addObjects(d.o);
    while (panel.firstChild) panel.removeChild(panel.firstChild);
    d.layers.forEach((n, i) => {
      const row = el('label'), cb = el('input', { type: 'checkbox' });
      cb.checked = on[i];
      cb.addEventListener('change', () => setLayer(i, cb.checked));
      row.append(cb, el('span', null, n));
      panel.appendChild(row);
      setLayer(i, on[i]);
    });
    if (KIND === 'plan') {
      while (lvl.firstChild) lvl.removeChild(lvl.firstChild);
      for (const l of d.levels || []) { const o = el('option', { value: l.name }, l.name); lvl.appendChild(o); }
      lvl.value = d.level;
      level = d.level;
    }
    note.textContent = d.leftOut ? say(L.leftOut, { n: d.leftOut }) : '';
    show(); fit();
  }

  async function view_data(what) {
    const r = await request('tools/call', { name: 'view_data', arguments: { token: viewId, what } });
    if (r.isError || !r.structuredContent) throw new Error((r.content && r.content[0] && r.content[0].text) || 'error');
    return r.structuredContent;
  }
  async function tiles(mine) {
    const n = data.tiles || 1;
    for (let i = 1; i < n; i++) {
      read.textContent = say(L.loading, { i: i + 1, n });
      const t = await view_data(KIND === 'plan' ? { level, tile: i } : { tile: i });
      if (mine !== run) return;
      addPrims(t.g); addObjects(t.o);
    }
    if (n > 1) read.textContent = '';
    stage.setAttribute('data-ready', '1');
  }
  async function load(d) {
    const mine = ++run;
    stage.removeAttribute('data-ready');
    build(d);
    read.textContent = '';
    try { await tiles(mine); } catch (e) { read.textContent = say(L.failed, { why: e.message }); }
  }
  function onResult(r) {
    const d = r && r.structuredContent;
    if (!d || d.v !== 1 || d.kind !== KIND || !Array.isArray(d.g)) {
      const t = r && r.content && r.content.find((c) => c.type === 'text');
      if (t) note.textContent = String(t.text).slice(0, 600);
      return;
    }
    viewId = d.view; on = [];
    load(d);
  }

  // ---------------------------------------------------------------- view
  function size() { const r = stage.getBoundingClientRect(); rect = { w: Math.max(r.width, 1), h: Math.max(r.height, 1), l: r.left, t: r.top }; }
  function apply() {
    svg.setAttribute('viewBox', view.x + ' ' + view.y + ' ' + view.w + ' ' + view.h);
    const px = view.w / rect.w, f = Math.min(12, Math.max(8, rect.w / 55)) * px;
    for (const t of labels) t.e.setAttribute('font-size', f);
    drawOver();
  }
  function fit() {
    if (!data) return;
    size();
    const b = data.box, w = Math.max(b[2] - b[0], 1), h = Math.max(b[3] - b[1], 1), v = kit.fitView(w, h, rect.w, rect.h);
    view = { x: v.x + b[0], y: v.y + b[1], w: v.w, h: v.h }; fitW = v.w; apply();
  }
  const zoom = (px, py, f) => { view = kit.zoomAt(view, rect.w, rect.h, px, py, f, fitW / 4000, fitW * 8); apply(); };
  function show() { $('cc-main').hidden = false; $('cc-wait').hidden = true; }

  // ---------------------------------------------------------------- measuring and picking
  function world(px, py) { return kit.toWorld(view, rect.w, rect.h, px, py); }
  function snapAt(px, py) {
    const wp = world(px, py), i = kit.nearestSnap(snap, on, wp.x, wp.y, (10 * view.w) / rect.w);
    return i >= 0 ? { x: snap[i * 3], y: snap[i * 3 + 1], snapped: true } : { x: wp.x, y: wp.y, snapped: false };
  }
  function drawOver() {
    const over = svg.querySelector('#cc-over');
    if (!over || !view) return;
    while (over.firstChild) over.removeChild(over.firstChild);
    const r = (4 * view.w) / rect.w;
    if (picked) sv('path', { class: 'sel', d: pathOf(picked.pts, picked.closed) }, over);
    if (!measuring) return;
    const a = first || (last && last.a), b = first ? hover : last && last.b;
    const dot = (p, c) => sv('circle', { class: c, cx: p.x, cy: p.y, r }, over);
    if (a) dot(a, 'ov');
    if (a && b) { sv('line', { class: 'ov', x1: a.x, y1: a.y, x2: b.x, y2: b.y }, over); dot(b, 'ov'); }
    if (hover && hover.snapped) dot(hover, 'ov snap');
  }
  function setMeasure(v) {
    measuring = v; first = last = hover = null;
    mbtn.setAttribute('aria-pressed', v ? 'true' : 'false');
    stage.classList.toggle('measuring', v);
    read.textContent = v ? L.pickFirst : '';
    if (v) pick(null);
    drawOver();
  }
  function measureClick(px, py) {
    const p = snapAt(px, py);
    if (!first) { first = p; last = null; read.textContent = L.pickSecond; }
    else {
      last = { a: first, b: p };
      const m = kit.measure(first, p, data.perUnit);
      read.textContent = say(L.distance, { d: kit.fmtNum(Math.round(m.d * 100) / 100), dx: kit.fmtNum(Math.round(m.dx * 100) / 100), dy: kit.fmtNum(Math.round(m.dy * 100) / 100), u: data.units });
      first = null;
    }
    hover = p; drawOver();
  }
  const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > y) !== (p[j + 1] > y) && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
  const areaOf = (p) => { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(s) / 2; };
  const distTo = (p, x, y, closed) => {
    let best = Infinity;
    const n = closed ? p.length : p.length - 2;
    for (let i = 0; i < n; i += 2) {
      const ax = p[i], ay = p[i + 1], bx = p[(i + 2) % p.length], by = p[(i + 3) % p.length], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
      best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    }
    return best;
  };
  const unitText = (v) => kit.fmtNum(Math.round((v / data.perUnit) * 100) / 100) + ' ' + data.units;
  const lengthOf = (p, closed) => { let s = 0; const n = closed ? p.length : p.length - 2; for (let i = 0; i < n; i += 2) s += Math.hypot(p[(i + 2) % p.length] - p[i], p[(i + 3) % p.length] - p[i + 1]); return s; };

  function objectAt(x, y, near) {
    let best = null, ba = Infinity;
    for (const o of objects) if (on[o.l] && o.k !== 'room' && distTo(o.pts, x, y, true) <= near) { const a = areaOf(o.pts); if (a < ba) { ba = a; best = o; } }
    if (!best) for (const o of objects) if (on[o.l] && inside(o.pts, x, y)) { const a = areaOf(o.pts); if (a < ba) { ba = a; best = o; } }
    return best && { l: best.l, pts: best.pts, closed: true, kind: L[best.k] || best.k, name: best.n, facts: best.f, ask: best.ask };
  }
  function primAt(x, y, near) {
    let best = null, bd = near;
    for (const p of prims) {
      if (!on[p.l]) continue;
      const d = p.type === 4 ? Math.hypot(x - p.pts[0], y - p.pts[1]) - p.h : distTo(p.pts, x, y, p.type === 1 || p.type === 2);
      if (d <= bd) { bd = d; best = p; }
    }
    if (!best) return null;
    const layer = data.layers[best.l], p = best.pts, closed = best.type === 1 || best.type === 2 || (p.length > 6 && p[0] === p[p.length - 2] && p[1] === p[p.length - 1]), facts = [[L.layer, layer]];
    let kind;
    if (best.type === 4) kind = L.text;
    else if (best.type === 3) { kind = Math.abs(best.sweep) >= 3600 ? L.circle : L.arc; facts.push([L.radius, unitText(best.r)], [L.length, unitText((best.r * Math.abs(best.sweep) * Math.PI) / 1800)]); }
    else {
      kind = best.type === 2 ? L.area : closed ? L.closed : p.length === 4 ? L.line : L.polyline;
      const xs = p.filter((v, i) => !(i % 2)), ys = p.filter((v, i) => i % 2);
      facts.push([L.length, unitText(lengthOf(p, closed))], [L.size, unitText(Math.max(...xs) - Math.min(...xs)) + ' x ' + unitText(Math.max(...ys) - Math.min(...ys))]);
    }
    const name = best.type === 4 ? best.text : layer;
    const ask = 'the ' + kind.toLowerCase() + (best.type === 4 ? ' "' + best.text + '"' : '') + ' on layer ' + layer + (facts[1] ? ', ' + facts[1][0].toLowerCase() + ' ' + facts[1][1] : '');
    return { l: best.l, pts: best.type === 4 ? [p[0], p[1], p[0], p[1]] : p, closed, kind, name, facts, ask };
  }
  function pick(o) {
    picked = o;
    askBtn.disabled = !o || !hostCanMessage;
    while (info.firstChild) info.removeChild(info.firstChild);
    info.hidden = !o;
    if (o) {
      info.appendChild(el('b', null, o.kind + (o.name ? ': ' + o.name : '')));
      for (const [k, v] of o.facts) info.appendChild(el('span', null, k + ': ' + v));
    }
    drawOver();
  }
  function click(px, py) {
    if (!data) return;
    if (measuring) return measureClick(px, py);
    const w = world(px, py), near = (6 * view.w) / rect.w;
    pick(data.kind === 'plan' ? objectAt(w.x, w.y, near) : primAt(w.x, w.y, near));
  }

  // ---------------------------------------------------------------- controls
  const btn = (label, fn, attrs) => { const b = el('button', { type: 'button', ...(attrs || {}) }, label); b.addEventListener('click', fn); bar.insertBefore(b, read); return b; };
  let lvl = null;
  btn(L.fit, () => fit(), { 'data-do': 'fit' });
  if (KIND === 'plan') {
    const wrap = el('label', null, L.level + ' ');
    lvl = el('select', { 'data-do': 'level' });
    wrap.appendChild(lvl);
    bar.insertBefore(wrap, read);
    lvl.addEventListener('change', async () => {
      const want = lvl.value;
      ++run;
      try { const d = await view_data({ level: want }); load(d); } catch (e) { lvl.value = level; read.textContent = say(L.failed, { why: e.message }); }
    });
  }
  const lbtn = btn(L.layers, () => { panel.hidden = !panel.hidden; lbtn.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true'); }, { 'data-do': 'layers', 'aria-expanded': 'false' });
  const mbtn = btn(L.measure, () => { if (data) setMeasure(!measuring); }, { 'data-do': 'measure', 'aria-pressed': 'false' });
  const askBtn = btn(L.ask, async () => {
    if (!picked) return;
    try {
      const r = await request('ui/message', { role: 'user', content: [{ type: 'text', text: say(L.askThis, { what: picked.ask }) }] });
      read.textContent = r.isError ? L.notSent : L.sent;
    } catch (e) { read.textContent = L.notSent; }
  }, { 'data-do': 'ask' });
  askBtn.disabled = true;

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
    if (!view) return;
    const px = e.clientX - rect.l, py = e.clientY - rect.t, p = ptrs.get(e.pointerId);
    if (!p) { if (measuring) { hover = snapAt(px, py); drawOver(); } return; }
    if (ptrs.size === 2 && pinch) {
      ptrs.set(e.pointerId, { x: px, y: py });
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      view = kit.panBy(view, rect.w, rect.h, cx - pinch.cx, cy - pinch.cy);
      if (pinch.d > 0 && d > 0) zoom(cx, cy, d / pinch.d); else apply();
      pinch = { d, cx, cy };
      return;
    }
    const dx = px - p.x, dy = py - p.y;
    moved += Math.abs(dx) + Math.abs(dy);
    ptrs.set(e.pointerId, { x: px, y: py });
    if (moved > 4) { view = kit.panBy(view, rect.w, rect.h, dx, dy); apply(); }
  });
  const up = (e) => {
    const p = ptrs.get(e.pointerId);
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (p && e.type === 'pointerup' && moved <= 4 && ptrs.size === 0 && view) click(e.clientX - rect.l, e.clientY - rect.t);
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', (e) => {
    if (!view) return;
    e.preventDefault(); size();
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    zoom(e.clientX - rect.l, e.clientY - rect.t, Math.exp(-e.deltaY * k * 0.0015));
  }, { passive: false });
  doc.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !view || e.target.tagName === 'SELECT') return;
    if (e.key === 'Escape') { if (measuring) setMeasure(false); else pick(null); }
    else if (e.key === '+' || e.key === '=') zoom(rect.w / 2, rect.h / 2, 1.25);
    else if (e.key === '-') zoom(rect.w / 2, rect.h / 2, 0.8);
    else if (e.key === '0') fit();
    else return;
    e.preventDefault();
  });
  window.addEventListener('resize', () => { if (!view) return; const c = world(rect.w / 2, rect.h / 2); size(); const h = (view.w * rect.h) / rect.w; view = { x: c.x - view.w / 2, y: c.y - h / 2, w: view.w, h }; apply(); });

  // the wished size, and again when the width changes
  let told = '';
  const tell = () => { const w = Math.round(Math.max(320, doc.documentElement.clientWidth)), h = Math.round(Math.min(640, Math.max(420, w * 0.7))); if (told !== w + 'x' + h) { told = w + 'x' + h; notify('ui/notifications/size-changed', { width: w, height: h }); } };
  request('ui/initialize', { appInfo: { name: 'cadcraft-' + KIND + '-viewer', version: '1.0.0' }, appCapabilities: {}, protocolVersion: '2026-01-26' }).then((r) => {
    context(r.hostContext);
    hostCanMessage = !r.hostCapabilities || !!r.hostCapabilities.message;
    askBtn.hidden = !hostCanMessage;
    notify('ui/notifications/initialized', {});
    tell();
    window.addEventListener('resize', tell);
  }, () => {});
}

export const STYLE = `:root{--bg:#fff;--fg:#222;--bar:#f4f4f4;--edge:#bbb;--fill:#999;--sel:#0a62c9}
:root[data-theme=dark]{--bg:#1d1f23;--fg:#e6e6e6;--bar:#2a2d33;--edge:#555;--fill:#6b6f76;--sel:#6cb2ff}
html,body{margin:0;height:100%;min-height:420px;font:13px system-ui,sans-serif;color:var(--fg);background:var(--bg)}
body{display:flex;flex-direction:column;min-width:320px}
#cc-bar{display:flex;gap:6px;align-items:center;padding:6px;background:var(--bar);border-bottom:1px solid var(--edge);flex-wrap:wrap}
button,select{font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--edge);border-radius:4px;padding:3px 8px;cursor:pointer}
button[aria-pressed=true]{border-color:var(--sel);color:var(--sel)}
button:disabled{opacity:.45;cursor:default}
button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid var(--sel);outline-offset:1px}
#cc-read{min-height:1.2em;margin-left:4px}
#cc-wait{padding:16px}
#cc-main{flex:1;display:flex;min-height:0;position:relative}
#cc-main[hidden],#cc-layers[hidden],#cc-info[hidden]{display:none}
#cc-stage{flex:1;position:relative;overflow:hidden;touch-action:none;cursor:grab;min-width:0}
#cc-stage.measuring{cursor:crosshair}
#cc-svg{display:block;position:absolute;inset:0;width:100%;height:100%;user-select:none}
#cc-svg .ln{fill:none;stroke:var(--fg);stroke-width:1px;vector-effect:non-scaling-stroke;stroke-linecap:round}
#cc-svg .fl{fill:var(--fill);stroke:none}
#cc-svg .tx{fill:var(--fg);font-family:Helvetica,Arial,sans-serif;white-space:pre}
#cc-svg .rl{fill:var(--sel);pointer-events:none;paint-order:stroke;stroke:var(--bg);stroke-width:3px;vector-effect:non-scaling-stroke}
#cc-svg .sel{fill:none;stroke:var(--sel);stroke-width:3px;vector-effect:non-scaling-stroke}
#cc-svg .ov{fill:none;stroke:#d22;stroke-width:1.5px;vector-effect:non-scaling-stroke}
#cc-svg .ov.snap{stroke:#090}
#cc-layers{position:absolute;right:0;top:0;bottom:0;width:170px;overflow:auto;padding:8px;background:var(--bar);border-left:1px solid var(--edge)}
#cc-layers label{display:block;padding:2px 0;word-break:break-word}
#cc-info{display:flex;gap:4px 14px;flex-wrap:wrap;padding:5px 8px;background:var(--bar);border-top:1px solid var(--edge);word-break:break-word}
#cc-note{padding:0 8px;font-size:12px;white-space:pre-wrap;max-height:8em;overflow:auto}`;

/** The page of one view. kind: 'plan' | 'drawing'. */
export function chatPage(kind) {
  const plan = kind === 'plan';
  const boot = JSON.stringify({ kind: plan ? 'plan' : 'drawing', labels: LABELS }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta http-equiv="Content-Security-Policy" content="${CHAT_CSP}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${plan ? 'Floor plan' : 'Drawing'}</title>
<style>${STYLE}</style>
</head>
<body>
<div id="cc-bar" role="toolbar"><span id="cc-read" role="status" aria-live="polite"></span></div>
<div id="cc-wait">${plan ? LABELS.waiting : LABELS.waitingDrawing}</div>
<div id="cc-main" hidden>
<div id="cc-stage"><svg id="cc-svg" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${plan ? 'Floor plan' : 'Drawing'}"></svg></div>
<aside id="cc-layers" aria-label="${LABELS.layers}" hidden></aside>
</div>
<div id="cc-info" hidden></div>
<div id="cc-note"></div>
<script>(${chatKit.toString()})((${viewerKit.toString()})(), ${boot});</script>
</body>
</html>
`;
}
