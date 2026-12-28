/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: the script of a page shown inside an AI chat app (no language loader there). Its words are LABELS_3D below. */
/**
 * chat-viewer-3d.js (MW.1650): the page an AI chat app shows for model_show (tools/mcp/views.mjs): a building model in 3D to turn,
 * move and zoom, with levels and kinds to show or hide, a level cut and picking. Our own WebGL 1 drawing with no extension, no
 * library and nothing fetched; the same messages with the host as chat-viewer.js (MCP Apps, parent frame and its origin only).
 *
 *   chat3dPage() → the whole page as text. No DOM here: runs in Node.
 *
 * The data (modelParts in views.mjs): corners in whole millimetres from the model's lowest corner, Y up; drawn in metres around
 * the middle of the model. Everything from a file is written with textContent.
 */
import { CHAT_CSP, STYLE } from './chat-viewer.js';

export const LABELS_3D = {
  waiting: 'Waiting for the model', fit: 'Fit', view: 'View', iso: 'Corner', top: 'Top', bottom: 'Bottom', front: 'Front', back: 'Back', left: 'Left', right: 'Right',
  persp: 'Perspective', panel: 'Levels and kinds', levels: 'Levels', kinds: 'Kinds', only: 'Only this level', cut: 'Cut', cutAt: 'Cut height', ask: 'Ask about this',
  noLevel: 'Not on a level', loading: 'Loading part {i} of {n}', failed: 'Could not load: {why}', sent: 'Question sent to the chat', notSent: 'The chat did not take the question',
  large: 'Large model: {n} of {m} elements are shown as boxes.', picture: 'Picture of the model', noGl: '3D cannot be drawn here.', model: '3D model. Arrow keys turn, plus and minus zoom, F fits, Escape clears the pick.',
  info: '{kind}: {name}  \u00b7  {level}', askThis: 'Tell me about the {kind} "{name}" on {level} (element #{id})', askNoName: 'Tell me about the {kind} on {level} (element #{id})',
  Walls: 'Walls', Floors: 'Floors', Roofs: 'Roofs', Doors: 'Doors', Windows: 'Windows', Stairs: 'Stairs', Columns: 'Columns', Beams: 'Beams', Other: 'Other',
  one_Walls: 'Wall', one_Floors: 'Floor', one_Roofs: 'Roof', one_Doors: 'Door', one_Windows: 'Window', one_Stairs: 'Stair', one_Columns: 'Column', one_Beams: 'Beam', one_Other: 'Element',
};

/** The page's script. Self-contained: its source text is written into the page. */
export function chat3dKit(boot) {
  const L = boot.labels, doc = document, say = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (o && k in o ? String(o[k]) : m));
  const $ = (id) => doc.getElementById(id);
  const stage = $('cc-stage'), canvas = $('cc-gl'), bar = $('cc-bar'), read = $('cc-read'), info = $('cc-info'), side = $('cc-side'), note = $('cc-note');
  const el = (tag, attrs, text) => { const e = doc.createElement(tag); if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };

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
  function context(c) { if (c && (c.theme === 'dark' || c.theme === 'light')) { doc.documentElement.setAttribute('data-theme', c.theme); redraw(); } }

  // ---------------------------------------------------------------- state
  const FOV = (35 * Math.PI) / 180, TAN = Math.tan(FOV / 2);
  let head = null, viewId = null, picture = '', run = 0;
  let elements = new Map(), groups = [], levelOn = [], kindOn = [], picked = null, ground = new Set();
  let cutOn = false, cutAt = 0.5;
  const cam = { target: [0, 0, 0], yaw: Math.PI / 4, pitch: Math.atan(0.8 / Math.SQRT2), half: 10, persp: true };
  let center = [0, 0, 0], radius = 10, height = 1;

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  function basis() {
    const cp = Math.cos(cam.pitch), dir = [cp * Math.sin(cam.yaw), Math.sin(cam.pitch), cp * Math.cos(cam.yaw)];
    const fwd = [-dir[0], -dir[1], -dir[2]], right = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)], up = cross(right, fwd);
    const dist = cam.persp ? cam.half / TAN : Math.max(radius * 4, cam.half * 2);
    return { fwd, right, up, dist, eye: add(cam.target, fwd, -dist) };
  }
  const size = () => { const r = stage.getBoundingClientRect(); return { w: Math.max(r.width, 1), h: Math.max(r.height, 1), l: r.left, t: r.top }; };
  const visible = (e) => levelOn[e.l] && kindOn[e.k];
  const cutY = () => (cutOn ? -height / 2 + cutAt * height : 1e9);

  // ---------------------------------------------------------------- data
  function addRecords(list) {
    for (const r of list || []) {
      let e = elements.get(r.i);
      if (!e) elements.set(r.i, (e = { id: r.i, l: r.l, k: r.k, name: r.n, parts: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }));
      let p = r.p, t = r.t;
      if (r.b) {
        const [x0, y0, z0, x1, y1, z1] = r.b;
        p = [x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1];
        t = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];
      }
      const pos = new Float32Array(p.length);
      for (let i = 0; i < p.length; i++) { const a = i % 3, v = p[i] / 1000 - head.box[a] / 2000; pos[i] = v; if (v < e.lo[a]) e.lo[a] = v; if (v > e.hi[a]) e.hi[a] = v; }
      e.parts.push({ pos, t, col: [r.r[0] / 255, r.r[1] / 255, r.r[2] / 255, r.r[3] / 255] });
    }
  }
  /** Vertices of one element: triangles (position, normal, color) and the edges where faces meet at more than 30 degrees. */
  function geometry(e, solid, glass, edges) {
    for (const part of e.parts) {
      const { pos, t, col } = part, out = col[3] < 0.99 ? glass : solid, first = new Map(), dark = [col[0] * 0.45, col[1] * 0.45, col[2] * 0.45, 1];
      const at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
      for (let f = 0; f < t.length; f += 3) {
        const a = at(t[f]), b = at(t[f + 1]), c = at(t[f + 2]), n = norm(cross(sub(b, a), sub(c, a)));
        for (const v of [a, b, c]) out.push(v[0], v[1], v[2], n[0], n[1], n[2], col[0], col[1], col[2], col[3]);
        for (let k = 0; k < 3; k++) {
          const i = t[f + k], j = t[f + (k + 1) % 3], key = i < j ? i + ':' + j : j + ':' + i, other = first.get(key);
          if (other === undefined) first.set(key, n);
          else if (other && Math.abs(dot(other, n)) < 0.866) { for (const v of [at(i), at(j)]) edges.push(v[0], v[1], v[2], 0, 0, 0, dark[0], dark[1], dark[2], 1); first.set(key, null); }
        }
      }
    }
  }
  const buffer = (data) => { if (!data.length) return null; const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); return { b, n: data.length / 10 }; };
  const free = (x) => { if (x) gl.deleteBuffer(x.b); };
  function rebuild() {
    for (const g of groups) { free(g.solid); free(g.glass); free(g.edges); }
    const by = new Map();
    for (const e of elements.values()) {
      const key = e.l + ':' + e.k;
      let g = by.get(key);
      if (!g) by.set(key, (g = { l: e.l, k: e.k, s: [], g: [], e: [] }));
      geometry(e, g.s, g.g, g.e);
    }
    groups = [...by.values()].map((g) => ({ l: g.l, k: g.k, solid: buffer(g.s), glass: buffer(g.g), edges: buffer(g.e) }));
    pick(picked && elements.get(picked.id));
  }

  // ---------------------------------------------------------------- WebGL
  let gl = null, prog = null, loc = {}, mark = null, asked = false, lost = false;
  const VS = 'attribute vec3 p;attribute vec3 n;attribute vec4 c;uniform mat4 m;uniform vec3 eye;uniform vec3 dir;uniform float ortho;uniform float lit;varying vec4 col;varying float y;'
    + 'void main(){vec4 k=c;if(lit>0.5){vec3 v=ortho>0.5?dir:eye-p;vec3 q=dot(n,v)<0.0?-n:n;k.rgb*=0.38+0.62*max(0.0,dot(q,normalize(vec3(-0.35,0.85,0.4))));}col=k;y=p.y;gl_Position=m*vec4(p,1.0);}';
  const FS = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform float cut;uniform vec4 tint;varying vec4 col;varying float y;'
    + 'void main(){if(y>cut)discard;gl_FragColor=vec4(mix(col.rgb,tint.rgb,tint.a),col.a);}';
  function setup() {
    try { gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true, alpha: false }) || null; } catch { gl = null; }
    if (!gl) return false;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS);
    if (!v || !f) { gl = null; return false; }
    prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(prog);
    for (const n of ['p', 'n', 'c']) { loc[n] = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(loc[n]); }
    for (const n of ['m', 'eye', 'dir', 'ortho', 'lit', 'cut', 'tint']) loc[n] = gl.getUniformLocation(prog, n);
    canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); lost = true; fallback(); });
    return true;
  }
  function fallback() {
    $('cc-wait').hidden = true; $('cc-main').hidden = true; bar.hidden = true; info.hidden = true;
    const box = $('cc-flat'); box.hidden = false;
    if (picture) $('cc-pic').src = picture;
    $('cc-pic').hidden = !picture;
  }
  function matrix(B, aspect) {
    const D = B.dist, near = cam.persp ? Math.max(D - radius * 4, D / 500, 0.01) : D - radius * 4, far = D + radius * 4 + 1;
    const rows = [B.right, B.up, [-B.fwd[0], -B.fwd[1], -B.fwd[2]]].map((a) => [a[0], a[1], a[2], -dot(a, B.eye)]);
    rows.push([0, 0, 0, 1]);
    const P = cam.persp
      ? [[1 / (TAN * aspect), 0, 0, 0], [0, 1 / TAN, 0, 0], [0, 0, -(far + near) / (far - near), (-2 * far * near) / (far - near)], [0, 0, -1, 0]]
      : [[1 / (cam.half * aspect), 0, 0, 0], [0, 1 / cam.half, 0, 0], [0, 0, -2 / (far - near), -(far + near) / (far - near)], [0, 0, 0, 1]];
    const out = new Float32Array(16);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out[c * 4 + r] = P[r][0] * rows[0][c] + P[r][1] * rows[1][c] + P[r][2] * rows[2][c] + P[r][3] * rows[3][c];
    return out;
  }
  function paint(x, mode) {
    if (!x) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, x.b);
    gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(loc.n, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(loc.c, 4, gl.FLOAT, false, 40, 24);
    gl.drawArrays(mode, 0, x.n);
  }
  let draws = 0;
  function draw() {
    asked = false;
    if (!gl || lost || !head) return;
    const s = size(), ratio = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(s.w * ratio), h = Math.round(s.h * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const bg = (getComputedStyle(doc.body).backgroundColor.match(/[\d.]+/g) || [255, 255, 255]).map(Number);
    gl.viewport(0, 0, w, h); gl.clearColor(bg[0] / 255, bg[1] / 255, bg[2] / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const B = basis();
    gl.uniformMatrix4fv(loc.m, false, matrix(B, s.w / s.h));
    gl.uniform3fv(loc.eye, B.eye); gl.uniform3f(loc.dir, -B.fwd[0], -B.fwd[1], -B.fwd[2]); gl.uniform1f(loc.ortho, cam.persp ? 0 : 1);
    gl.uniform1f(loc.cut, cutY()); gl.uniform4f(loc.tint, 0, 0, 0, 0);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
    const shown = groups.filter((g) => visible(g));
    gl.uniform1f(loc.lit, 1); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    for (const g of shown) paint(g.solid, gl.TRIANGLES);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.uniform1f(loc.lit, 0);
    for (const g of shown) paint(g.edges, gl.LINES);
    gl.uniform1f(loc.lit, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (const g of shown) paint(g.glass, gl.TRIANGLES);
    if (mark) { gl.disable(gl.BLEND); gl.depthMask(true); gl.uniform4f(loc.tint, 0.04, 0.45, 0.95, 0.65); paint(mark, gl.TRIANGLES); }
    gl.depthMask(true);
    stage.setAttribute('data-draws', String(++draws));
  }
  /** One frame for any number of changes; nothing runs while nothing changes. */
  function redraw() { if (!asked && gl) { asked = true; requestAnimationFrame(draw); } }

  // ---------------------------------------------------------------- the camera
  function fit() {
    if (!head) return;
    const all = [...elements.values()].filter(visible), near = all.filter((e) => !ground.has(e.id)), list = near.length ? near : all.length ? all : [...elements.values()];
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const e of list) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], e.lo[a]); hi[a] = Math.max(hi[a], e.hi[a]); }
    if (!(hi[0] >= lo[0])) return;
    cam.target = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    const B = basis(), s = size(), aspect = s.w / s.h;
    let half = 0.1, dist = 0.1;
    for (let i = 0; i < 8; i++) {
      const c = sub([i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]], cam.target);
      const u = Math.abs(dot(c, B.right)), v = Math.abs(dot(c, B.up)), w = dot(c, B.fwd);
      half = Math.max(half, v, u / aspect);
      dist = Math.max(dist, v / TAN - w, u / (TAN * aspect) - w);
    }
    cam.half = 1.08 * (cam.persp ? dist * TAN : half);
    redraw();
  }
  const VIEW_ANGLES = { iso: [Math.PI / 4, Math.atan(0.8 / Math.SQRT2)], top: [0, Math.PI / 2], bottom: [0, -Math.PI / 2], front: [0, 0], back: [Math.PI, 0], left: [-Math.PI / 2, 0], right: [Math.PI / 2, 0] };
  function setView(name) { const a = VIEW_ANGLES[name]; if (!a) return; cam.yaw = a[0]; cam.pitch = a[1]; vsel.value = name; fit(); }
  function turn(dx, dy) { cam.yaw -= dx; cam.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, cam.pitch + dy)); redraw(); }
  /** The ray under a point of the stage. */
  function ray(px, py) {
    const s = size(), B = basis(), x = ((2 * px) / s.w - 1) * (s.w / s.h), y = 1 - (2 * py) / s.h;
    if (cam.persp) return { o: B.eye, d: norm(add(add(B.fwd, B.right, x * TAN), B.up, y * TAN)), B };
    return { o: add(add(B.eye, B.right, x * cam.half), B.up, y * cam.half), d: B.fwd, B };
  }
  /** The nearest visible element on the ray, below the cut → { e, at } or null. */
  function hit(px, py) {
    const { o, d } = ray(px, py), top = cutY();
    let best = null, bt = Infinity;
    for (const e of elements.values()) {
      if (!visible(e)) continue;
      let t0 = 0, t1 = bt;
      for (let a = 0; a < 3 && t0 <= t1; a++) {
        const inv = 1 / (d[a] || 1e-12), u = (e.lo[a] - 1e-4 - o[a]) * inv, v = (e.hi[a] + 1e-4 - o[a]) * inv;
        t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      }
      if (t0 > t1) continue;
      for (const { pos, t } of e.parts) {
        for (let f = 0; f < t.length; f += 3) {
          const i = t[f] * 3, j = t[f + 1] * 3, k = t[f + 2] * 3;
          const e1 = [pos[j] - pos[i], pos[j + 1] - pos[i + 1], pos[j + 2] - pos[i + 2]], e2 = [pos[k] - pos[i], pos[k + 1] - pos[i + 1], pos[k + 2] - pos[i + 2]];
          const h = cross(d, e2), det = dot(e1, h);
          if (Math.abs(det) < 1e-12) continue;
          const s = [o[0] - pos[i], o[1] - pos[i + 1], o[2] - pos[i + 2]], u = dot(s, h) / det;
          if (u < -1e-6 || u > 1 + 1e-6) continue;
          const q = cross(s, e1), v = dot(d, q) / det;
          if (v < -1e-6 || u + v > 1 + 1e-6) continue;
          const dist = dot(e2, q) / det;
          if (dist > 1e-6 && dist < bt && o[1] + d[1] * dist <= top) { bt = dist; best = e; }
        }
      }
    }
    return best && { e: best, at: add(o, d, bt) };
  }
  /** Zoom by f keeping the point under the pointer where it is (the model's surface there, else the plane of the target). */
  function zoom(px, py, f) {
    if (!head) return;
    const found = hit(px, py);
    let at = found && found.at;
    if (!at) { const r = ray(px, py), along = dot(r.d, r.B.fwd); at = add(r.o, r.d, dot(sub(cam.target, r.o), r.B.fwd) / (along || 1)); }
    const half = Math.max(radius / 500, Math.min(radius * 20, cam.half / f)), k = half / cam.half;
    cam.target = add(at, sub(cam.target, at), k); cam.half = half;
    redraw();
  }
  function move(dx, dy) {
    const s = size(), B = basis(), per = (2 * cam.half) / s.h;
    cam.target = add(add(cam.target, B.right, -dx * per), B.up, dy * per);
    redraw();
  }

  // ---------------------------------------------------------------- picking
  const levelName = (l) => (head.levels[l] && head.levels[l].name) || L.noLevel;
  function pick(e) {
    if (e && !visible(e)) e = null;
    picked = e || null;
    askBtn.disabled = !picked || !hostCanMessage;
    info.hidden = !picked;
    info.textContent = picked ? say(L.info, { kind: L['one_' + head.kinds[picked.k]], name: picked.name || '#' + picked.id, level: levelName(picked.l) }) : '';
    if (mark) { free(mark); mark = null; }
    if (picked && gl) { const all = []; geometry(picked, all, all, []); mark = buffer(all); }
    redraw();
  }
  function count() {
    const n = [...elements.values()].filter(visible).length;
    stage.setAttribute('data-shown', String(n));
  }
  function filtered() { count(); if (picked && !visible(picked)) pick(null); redraw(); }

  // ---------------------------------------------------------------- the lists
  let levelBoxes = [], kindBoxes = [];
  function lists() {
    while (side.firstChild) side.removeChild(side.firstChild);
    const set = (title) => { const f = el('fieldset'); f.appendChild(el('legend', null, title)); side.appendChild(f); return f; };
    const check = (host, text, on, fn) => { const row = el('label'), cb = el('input', { type: 'checkbox' }); cb.checked = on; cb.addEventListener('change', () => fn(cb.checked)); row.append(cb, el('span', null, text)); host.appendChild(row); return cb; };
    const lf = set(L.levels);
    levelBoxes = [];
    // the highest level first; what the file puts on no level comes last
    const order = head.levels.map((l, i) => i).sort((a, c) => (!head.levels[a].name - !head.levels[c].name) || c - a);
    for (const i of order) {
      const name = levelName(i), row = el('div', { class: 'lv' });
      lf.appendChild(row);
      levelBoxes[i] = check(row, name, levelOn[i], (v) => { levelOn[i] = v; filtered(); });
      const only = el('button', { type: 'button', 'data-only': String(i), 'aria-label': L.only + ': ' + name }, L.only);
      only.addEventListener('click', () => { levelOn = levelOn.map((v, j) => j === i); levelBoxes.forEach((b, j) => { b.checked = j === i; }); filtered(); });
      row.appendChild(only);
    }
    const kf = set(L.kinds);
    kindBoxes = [];
    const have = new Set([...elements.values()].map((e) => e.k));
    head.kinds.forEach((k, i) => { if (have.has(i)) kindBoxes[i] = check(kf, L[k] || k, kindOn[i], (v) => { kindOn[i] = v; filtered(); }); });
  }

  // ---------------------------------------------------------------- loading
  async function view_data(what) {
    const r = await request('tools/call', { name: 'view_data', arguments: { token: viewId, what } });
    if (r.isError || !r.structuredContent) throw new Error((r.content && r.content[0] && r.content[0].text) || 'error');
    return r.structuredContent;
  }
  async function load(d) {
    const mine = ++run;
    stage.removeAttribute('data-ready');
    head = d; elements = new Map(); picked = null; ground = new Set(d.ground || []);
    const [w, h, depth] = d.box.map((v) => v / 1000);
    height = h || 1; radius = Math.max(Math.hypot(w, h, depth) / 2, 0.5);
    levelOn = d.levels.map((l, i) => d.startLevels.includes(i));
    kindOn = d.kinds.map((k, i) => d.startKinds.includes(i));
    addRecords(d.g);
    $('cc-main').hidden = false; $('cc-wait').hidden = true;
    note.textContent = d.simplified ? say(L.large, { n: d.simplified, m: d.elements }) : '';
    const n = d.tiles || 1;
    try {
      for (let i = 1; i < n; i++) {
        read.textContent = say(L.loading, { i: i + 1, n });
        const t = await view_data({ tile: i });
        if (mine !== run) return;
        addRecords(t.g);
      }
      read.textContent = '';
    } catch (e) { read.textContent = say(L.failed, { why: e.message }); }
    if (window.innerWidth >= 600) openPanel(true);
    lists(); rebuild(); count(); setView(d.start || 'iso'); tell();
    stage.setAttribute('data-ready', '1');
  }
  function onResult(r) {
    const d = r && r.structuredContent;
    const img = r && r.content && r.content.find((c) => c.type === 'image');
    if (img && /^image\/png$/.test(img.mimeType)) picture = 'data:image/png;base64,' + img.data;
    if (!gl) { fallback(); return; }
    if (!d || d.v !== 1 || d.kind !== 'model' || !Array.isArray(d.g)) {
      const t = r && r.content && r.content.find((c) => c.type === 'text');
      if (t) note.textContent = String(t.text).slice(0, 600);
      if (picture) { fallback(); $('cc-nogl').hidden = true; $('cc-flat').appendChild(note); }
      return;
    }
    viewId = d.view;
    load(d);
  }

  // ---------------------------------------------------------------- controls
  const btn = (label, fn, attrs) => { const b = el('button', { type: 'button', ...(attrs || {}) }, label); b.addEventListener('click', fn); bar.insertBefore(b, read); return b; };
  btn(L.fit, () => setView(vsel.value), { 'data-do': 'fit' });
  const vwrap = el('label', null, L.view + ' ');
  const vsel = el('select', { 'data-do': 'view' });
  for (const k of Object.keys(VIEW_ANGLES)) vsel.appendChild(el('option', { value: k }, L[k]));
  vwrap.appendChild(vsel); bar.insertBefore(vwrap, read);
  vsel.addEventListener('change', () => setView(vsel.value));
  const pbtn = btn(L.persp, () => { cam.persp = !cam.persp; pbtn.setAttribute('aria-pressed', String(cam.persp)); redraw(); }, { 'data-do': 'persp', 'aria-pressed': 'true' });
  function openPanel(v) { side.hidden = !v; lbtn.setAttribute('aria-expanded', String(v)); redraw(); }
  const lbtn = btn(L.panel, () => openPanel(side.hidden), { 'data-do': 'panel', 'aria-expanded': 'false' });
  const cwrap = el('label', null), cbox = el('input', { type: 'checkbox', 'data-do': 'cut' });
  cwrap.append(cbox, doc.createTextNode(' ' + L.cut));
  const range = el('input', { type: 'range', min: '0', max: '1000', value: '500', 'data-do': 'cutat', 'aria-label': L.cutAt });
  range.disabled = true;
  bar.insertBefore(cwrap, read); bar.insertBefore(range, read);
  cbox.addEventListener('change', () => { cutOn = cbox.checked; range.disabled = !cutOn; redraw(); });
  range.addEventListener('input', () => { cutAt = range.value / 1000; redraw(); });
  const askBtn = btn(L.ask, async () => {
    if (!picked) return;
    const o = { kind: L['one_' + head.kinds[picked.k]].toLowerCase(), name: picked.name, level: levelName(picked.l), id: picked.id };
    try {
      const r = await request('ui/message', { role: 'user', content: [{ type: 'text', text: say(picked.name ? L.askThis : L.askNoName, o) }] });
      read.textContent = r.isError ? L.notSent : L.sent;
    } catch (e) { read.textContent = L.notSent; }
  }, { 'data-do': 'ask' });
  askBtn.disabled = true;

  const ptrs = new Map();
  let moved = 0, pinch = null, moving = false;
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  stage.addEventListener('pointerdown', (e) => {
    const s = size();
    stage.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX - s.l, y: e.clientY - s.t });
    moved = 0; moving = e.button === 2 || e.button === 1 || e.shiftKey;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; moved = 99; }
  });
  stage.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p || !head) return;
    const s = size(), px = e.clientX - s.l, py = e.clientY - s.t;
    if (ptrs.size === 2 && pinch) {
      ptrs.set(e.pointerId, { x: px, y: py });
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      move(cx - pinch.cx, cy - pinch.cy);
      if (pinch.d > 0 && d > 0) zoom(cx, cy, d / pinch.d);
      pinch = { d, cx, cy };
      return;
    }
    const dx = px - p.x, dy = py - p.y;
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved <= 4) return;
    ptrs.set(e.pointerId, { x: px, y: py });
    if (moving) move(dx, dy); else turn(dx * 0.008, dy * 0.008);
  });
  const up = (e) => {
    const p = ptrs.get(e.pointerId);
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (p && head && e.type === 'pointerup' && moved <= 4 && ptrs.size === 0 && !moving) { const s = size(), f = hit(e.clientX - s.l, e.clientY - s.t); pick(f && f.e); }
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', (e) => {
    if (!head) return;
    e.preventDefault();
    const s = size(), k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    zoom(e.clientX - s.l, e.clientY - s.t, Math.exp(-e.deltaY * k * 0.0015));
  }, { passive: false });
  doc.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !head || e.target.tagName === 'SELECT') return;
    const arrows = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] };
    const s = size();
    if (arrows[e.key]) { if (e.target.type === 'range') return; turn(...arrows[e.key]); }
    else if (e.key === '+' || e.key === '=') zoom(s.w / 2, s.h / 2, 1.25);
    else if (e.key === '-') zoom(s.w / 2, s.h / 2, 0.8);
    else if (e.key === 'f' || e.key === 'F') setView(vsel.value);
    else if (e.key === 'Escape') pick(null);
    else return;
    e.preventDefault();
  });
  window.addEventListener('resize', redraw);
  if (window.ResizeObserver) new ResizeObserver(redraw).observe(stage);

  let told = '';
  const tell = () => { const w = Math.round(Math.max(320, doc.documentElement.clientWidth)), h = Math.round(Math.min(640, Math.max(460, w * 0.7))); if (told !== w + 'x' + h) { told = w + 'x' + h; notify('ui/notifications/size-changed', { width: w, height: h }); } };
  if (!setup()) { bar.hidden = true; }
  request('ui/initialize', { appInfo: { name: 'cadcraft-model-viewer', version: '1.0.0' }, appCapabilities: {}, protocolVersion: '2026-01-26' }).then((r) => {
    context(r.hostContext);
    hostCanMessage = !r.hostCapabilities || !!r.hostCapabilities.message;
    askBtn.hidden = !hostCanMessage;
    notify('ui/notifications/initialized', {});
    tell();
    window.addEventListener('resize', tell);
  }, () => {});
}

const STYLE_3D = `#cc-gl{display:block;position:absolute;inset:0;width:100%;height:100%}
#cc-stage:focus-visible{outline:2px solid var(--sel);outline-offset:-2px}
#cc-side{width:190px;overflow:auto;padding:6px;background:var(--bar);border-left:1px solid var(--edge);box-sizing:border-box}
#cc-side fieldset{border:0;margin:0 0 8px;padding:0;min-width:0}
#cc-side legend{font-weight:600;padding:0}
#cc-side label{display:block;padding:2px 0;word-break:break-word}
#cc-side .lv button{margin:0 0 4px 20px;padding:1px 6px;font-size:12px}
#cc-bar input[type=range]{width:110px}
#cc-bar[hidden],#cc-side[hidden],#cc-flat[hidden]{display:none}
#cc-flat{padding:8px;overflow:auto}
#cc-pic{max-width:100%;height:auto;display:block;background:#fff}
@media (max-width:520px){#cc-side{position:absolute;right:0;top:0;bottom:0;width:170px}}`;

/** The page of the 3D view. */
export function chat3dPage() {
  const boot = JSON.stringify({ labels: LABELS_3D }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta http-equiv="Content-Security-Policy" content="${CHAT_CSP}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>3D model</title>
<style>${STYLE}
${STYLE_3D}</style>
</head>
<body>
<div id="cc-bar" role="toolbar"><span id="cc-read" role="status" aria-live="polite"></span></div>
<div id="cc-wait">${LABELS_3D.waiting}</div>
<div id="cc-main" hidden>
<div id="cc-stage" tabindex="0" role="application" aria-label="${LABELS_3D.model}"><canvas id="cc-gl"></canvas></div>
<aside id="cc-side" aria-label="${LABELS_3D.panel}" hidden></aside>
</div>
<div id="cc-flat" hidden><p id="cc-nogl">${LABELS_3D.noGl}</p><img id="cc-pic" alt="${LABELS_3D.picture}" hidden></div>
<div id="cc-info" role="status" hidden></div>
<div id="cc-note"></div>
<script>(${chat3dKit.toString()})(${boot});</script>
</body>
</html>
`;
}
