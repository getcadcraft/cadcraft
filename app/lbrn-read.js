/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — no words for people here: errors and notes are codes that lbrn-open.js puts through t(). */
/**
 * lbrn-read.js — reads a laser project file (.lbrn, .lbrn2; MW.1341). No DOM. Our own reader of the XML layout:
 * root LightBurnProject, CutSetting elements (one per layer) and Shape elements (Rect, Ellipse, Path, Text, Bitmap, Group), each with a
 * CutIndex and an XForm "a b c d e f" (x' = a·x + c·y + e, y' = b·x + d·y + f); shapes are centered on their own origin, groups nest.
 *
 *   readLbrn(text, { hasFont, groupName }) →
 *     { formatVersion, layers: [{ index, name, color, op, priority }], job (the Laser panel's plain object), entities, blocks, pictures,
 *       shapes (number drawn), used (layer names that hold shapes), counts: { rect, ellipse, path, text, picture, group },
 *       skipped: [{ what, n, name? }] }
 *   Throws Error('lbrn.big' | 'lbrn.read' | 'lbrn.kind'): too big, not readable XML (cut off), XML of another kind.
 *
 * Curves stay exact: a path with Bezier parts is one cubic spline on the file's own control points (straight parts in it raised to
 * cubics on the same line), an ellipse is an ellipse, rounded corners are arcs (bulges), or a rational quadratic spline when the
 * shape is stretched unevenly. Speed is mm per second and power percent in the file; the panel holds mm per minute.
 */
import { parseXml } from './xml.js';
import { sniffImage, pictureBlock, pictureKey } from './pictures.js';
import { withGroups } from './groups.js';

export const MAX_TEXT = 200 * 1024 * 1024;
const MAX_SHAPES = 200000, MAX_DEPTH = 64, TAU = Math.PI * 2;

/** Our own colors for the layer numbers 0 to 29 (AutoCAD color numbers); tool layers 30 and 31 are gray. */
export const LAYER_COLORS = [7, 5, 1, 3, 30, 4, 6, 2, 8, 150, 94, 14, 200, 40, 130, 240, 60, 170, 12, 110, 220, 50, 140, 9, 190, 70, 230, 20, 120, 250];
export const layerName = (i) => (i === 30 ? 'T1' : i === 31 ? 'T2' : 'C' + String(i).padStart(2, '0'));

const MODE_OF = { Cut: 'cut', Scan: 'fill', 'Offset Fill': 'offsetfill', OffsetFill: 'offsetfill', Image: 'image' };
// the settings the Laser panel has a place for; every other child of a CutSetting is listed by name as left out
const READ = new Set(['index', 'name', 'priority', 'maxPower', 'minPower', 'speed', 'numPasses', 'zOffset', 'kerf', 'interval', 'angle', 'crossHatch', 'bidir', 'doOutput', 'SubLayer']);

const num = (v, d = NaN) => { const n = typeof v === 'string' && v.trim() ? Number(v) : NaN; return Number.isFinite(n) && Math.abs(n) <= 1e9 ? n : d; };
const kid = (el, name) => el.children.find((c) => c.name === name) || null;
const val = (el, name) => { const c = kid(el, name); return c ? (c.attrs.Value ?? c.text.trim()) : undefined; };
const clean = (s, max = 80) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>/\\":;?*|,=`]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const r6 = (v) => Math.round(v * 1e6) / 1e6;
const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); };   // FNV-1a

// ---- matrices [a, b, c, d, e, f] ----
const ID = [1, 0, 0, 1, 0, 0];
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const at = (m, x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
const det = (m) => m[0] * m[3] - m[1] * m[2];
/** Turns, mirrors, moves and scales evenly: circles stay circles. */
const even = (m) => { const p = m[0] * m[0] + m[1] * m[1], q = m[2] * m[2] + m[3] * m[3]; return Math.abs(p - q) <= 1e-7 * (p + q) && Math.abs(m[0] * m[2] + m[1] * m[3]) <= 1e-7 * (p + q); };
function xform(el) {
  const c = kid(el, 'XForm');
  if (!c) return ID;
  const v = c.text.trim().split(/\s+/).map((s) => num(s));
  return v.length === 6 && v.every(Number.isFinite) ? v : ID;
}

// ---- paths ----
const N = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?';
/** "V10 20c0x1c0y2c1x3c1y4V…" → [{ x, y, c0?, c1? }] or null. A control point counts only when both its numbers are there. */
export function parseVertList(s) {
  const out = [], re = new RegExp('\\s*V\\s*(' + N + ')\\s+(' + N + ')((?:\\s*c[01][xy]\\s*' + N + ')*)\\s*', 'y');
  const text = String(s).trim();
  let i = 0;
  while (i < text.length) {
    re.lastIndex = i;
    const m = re.exec(text);
    if (!m) return null;
    const v = {};
    for (const q of m[3].matchAll(new RegExp('(c[01][xy])\\s*(' + N + ')', 'g'))) v[q[1]] = Number(q[2]);
    out.push(vertex(Number(m[1]), Number(m[2]), v));
    i = re.lastIndex;
  }
  return out;
}
function vertex(x, y, v) {
  const p = { x, y };
  if (Number.isFinite(v.c0x) && Number.isFinite(v.c0y)) p.c0 = { x: v.c0x, y: v.c0y };
  if (Number.isFinite(v.c1x) && Number.isFinite(v.c1y)) p.c1 = { x: v.c1x, y: v.c1y };
  return p;
}
/** "L0 1B1 2…" → [{ t, p0, p1 }]; "LineClosed" → the lines through all vertices and back; "Line" / "PrimPolyline" → through all in order. */
export function parsePrimList(s, nVerts) {
  const text = String(s).trim();
  const all = /^(LineClosed|Line|PrimPolyline)$/.exec(text);
  if (all) {
    const out = [];
    for (let i = 0; i + 1 < nVerts; i++) out.push({ t: 'L', p0: i, p1: i + 1 });
    if (all[1] === 'LineClosed' && nVerts > 2) out.push({ t: 'L', p0: nVerts - 1, p1: 0 });
    return out;
  }
  const out = [], re = /\s*([LB])\s*(\d+)\s+(\d+)\s*/y;
  let i = 0;
  while (i < text.length) {
    re.lastIndex = i;
    const m = re.exec(text);
    if (!m) return null;
    out.push({ t: m[1], p0: +m[2], p1: +m[3] });
    i = re.lastIndex;
  }
  return out;
}

const vertsOf = (el) => {
  const list = kid(el, 'VertList');
  if (list) return parseVertList(list.text);
  const vs = el.children.filter((c) => c.name === 'V');
  if (!vs.length) return undefined;
  const out = vs.map((c) => { const a = c.attrs; return vertex(num(a.vx), num(a.vy), { c0x: num(a.c0x), c0y: num(a.c0y), c1x: num(a.c1x), c1y: num(a.c1y) }); });
  return out.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)) ? out : null;
};
const primsOf = (el) => {
  const list = kid(el, 'PrimList');
  if (list) return { text: list.text };
  const ps = el.children.filter((c) => c.name === 'P');
  return ps.length ? { list: ps.map((c) => ({ t: c.attrs.T === 'B' ? 'B' : 'L', p0: num(c.attrs.p0, -1), p1: num(c.attrs.p1, -1) })) } : undefined;
};

/** Clamped knots of n Bezier pieces of degree p joined end to end. */
const bezierKnots = (n, p) => { const k = [0]; for (let i = 0; i <= n; i++) for (let j = 0; j < p; j++) k.push(i); k.push(n); return k; };
const lerp = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });

/** The drawing objects of a path (its vertices and pieces, already checked) through matrix m. */
export function pathObjects(verts, prims, m) {
  const runs = [];
  for (const p of prims) {
    const run = runs[runs.length - 1];
    if (run && run[run.length - 1].p1 === p.p0) run.push(p); else runs.push([p]);
  }
  const out = [];
  for (const run of runs) {
    const closed = run.length > 1 && run[run.length - 1].p1 === run[0].p0;
    const P = (i) => at(m, verts[i].x, verts[i].y);
    if (run.every((q) => q.t === 'L')) {
      if (run.length === 1) { const a = P(run[0].p0), b = P(run[0].p1); out.push({ type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y }); continue; }
      const pts = run.map((q) => ({ ...P(q.p0), b: 0 }));
      if (!closed) pts.push({ ...P(run[run.length - 1].p1), b: 0 });
      out.push({ type: 'poly', closed, pts });
      continue;
    }
    const ctrl = [P(run[0].p0)];
    for (const q of run) {
      const a = verts[q.p0], b = verts[q.p1];
      if (q.t === 'B') {
        const c1 = a.c0 || a, c2 = b.c1 || b;
        ctrl.push(at(m, c1.x, c1.y), at(m, c2.x, c2.y), P(q.p1));
      } else {
        const s = P(q.p0), e = P(q.p1);
        ctrl.push(lerp(s, e, 1 / 3), lerp(s, e, 2 / 3), e);
      }
    }
    out.push({ type: 'spline', degree: 3, closed: false, ctrl, knots: bezierKnots(run.length, 3) });
  }
  return out;
}

// ---- rectangles and ellipses ----
function rectObject(W, H, Cr, m) {
  const w = Math.abs(W) / 2, h = Math.abs(H) / 2, r = Math.min(Math.abs(Cr) || 0, w, h);
  if (!(w > 0) || !(h > 0)) return null;
  if (!(r > 0)) return { type: 'poly', closed: true, pts: [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => ({ ...at(m, x, y), b: 0 })) };
  // counter-clockwise from the left end of the bottom side: [from, to, corner] for each side and the corner after it
  const sides = [
    [[-w + r, -h], [w - r, -h], [w, -h], [w, -h + r]], [[w, -h + r], [w, h - r], [w, h], [w - r, h]],
    [[w - r, h], [-w + r, h], [-w, h], [-w, h - r]], [[-w, h - r], [-w, -h + r], [-w, -h], [-w + r, -h]],
  ];
  const flat = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) <= 1e-9 * (w + h);
  if (even(m)) {
    const bulge = Math.tan(Math.PI / 8) * (det(m) < 0 ? -1 : 1), pts = [];
    for (const [a, b] of sides) {
      if (!flat(a, b)) pts.push({ ...at(m, a[0], a[1]), b: 0 });
      pts.push({ ...at(m, b[0], b[1]), b: bulge });
    }
    return { type: 'poly', closed: true, pts };
  }
  const ctrl = [at(m, sides[0][0][0], sides[0][0][1])], weights = [1];
  let n = 0;
  for (const [a, b, c, e] of sides) {
    if (!flat(a, b)) { ctrl.push(at(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), at(m, b[0], b[1])); weights.push(1, 1); n++; }
    ctrl.push(at(m, c[0], c[1]), at(m, e[0], e[1])); weights.push(Math.SQRT1_2, 1); n++;
  }
  return { type: 'spline', degree: 2, closed: false, ctrl, weights, knots: bezierKnots(n, 2) };
}

function ellipseObject(Rx, Ry, m) {
  const u = [m[0] * Rx, m[1] * Rx], v = [m[2] * Ry, m[3] * Ry];
  const uu = u[0] * u[0] + u[1] * u[1], vv = v[0] * v[0] + v[1] * v[1], uv = u[0] * v[0] + u[1] * v[1];
  if (!(uu > 0) || !(vv > 0)) return null;
  if (Math.abs(uu - vv) <= 1e-9 * uu && Math.abs(uv) <= 1e-9 * uu) return { type: 'circle', cx: m[4], cy: m[5], r: Math.sqrt(uu) };
  const s = 0.5 * Math.atan2(2 * uv, uu - vv), c = Math.cos(s), n = Math.sin(s);
  const mx = u[0] * c + v[0] * n, my = u[1] * c + v[1] * n;
  const ratio = Math.hypot(-u[0] * n + v[0] * c, -u[1] * n + v[1] * c) / Math.hypot(mx, my);
  if (!(ratio > 1e-9)) return null;
  return { type: 'ellipse', cx: m[4], cy: m[5], mx, my, ratio: Math.min(1, ratio), t0: 0, t1: TAU };
}

// ---- layer settings ----
/** One CutSetting or SubLayer → the panel's operation; `note(code, name)` records what the panel has no place for. */
function operation(el, note, name) {
  const mode = MODE_OF[el.attrs.type] || null;
  if (!mode) note('layertype', clean(el.attrs.type || '?', 40));
  const op = { mode: mode || 'off' };
  const has = (k) => val(el, k) !== undefined && Number.isFinite(num(val(el, k)));
  const get = (k) => num(val(el, k));
  if (has('maxPower')) op.power = r6(Math.max(0, Math.min(100, get('maxPower'))));
  if (has('speed')) op.speed = r6(get('speed') * 60);
  if (has('numPasses')) op.passes = Math.max(1, Math.round(get('numPasses')));
  if (mode && op.power === undefined) note('nopower', name);
  if (mode && op.speed === undefined) note('nospeed', name);
  if (mode === 'fill' || mode === 'image' || mode === 'offsetfill') if (has('interval')) op.interval = r6(get('interval'));
  if (mode === 'fill' || mode === 'image') {
    if (has('angle')) op.angle = r6(get('angle'));
    if (has('bidir')) op.bidirectional = get('bidir') !== 0;
  }
  if (mode === 'fill' && has('crossHatch')) op.crosshatch = get('crossHatch') !== 0;
  if (mode === 'image' && has('minPower')) op.minPower = r6(get('minPower'));
  else if (has('minPower') && op.power !== undefined && Math.abs(get('minPower') - get('maxPower')) > 1e-9) note('setting', 'minPower');
  if (has('zOffset') && get('zOffset') !== 0) { op.zOffset = get('zOffset'); note('zoffset', name); }
  if (has('kerf') && get('kerf') !== 0) {
    if (mode === 'cut') { op.kerf = r6(Math.min(2, Math.abs(get('kerf')) * 2)); op.kerfSide = get('kerf') > 0 ? 'outside' : 'inside'; if (Math.abs(get('kerf')) > 1) note('kerfbig', name); } else note('setting', 'kerf');
  }
  for (const c of el.children) if (!READ.has(c.name)) note('setting', clean(c.name, 40));
  return op;
}

function readLayers(root, note) {
  const layers = [], byIndex = new Map(), names = new Set();
  for (const el of root.children) {
    if (el.name !== 'CutSetting' && el.name !== 'CutSetting_Img') continue;
    const index = Math.round(num(val(el, 'index'), -1));
    if (index < 0 || index > 999 || byIndex.has(index)) continue;
    let name = clean(val(el, 'name')) || layerName(index);
    if (names.has(name.toLowerCase())) name = layerName(index) + ' ' + name;
    while (names.has(name.toLowerCase())) name += ' 2';
    names.add(name.toLowerCase());
    const proto = el.name === 'CutSetting_Img' ? { ...el, attrs: { ...el.attrs, type: el.attrs.type || 'Image' } } : el;
    const op = operation(proto, note, name);
    const offInFile = val(el, 'doOutput') !== undefined && num(val(el, 'doOutput'), 1) === 0;
    if (index >= 30) { op.mode = 'off'; note('toollayer', name); }
    const more = el.children.filter((c) => c.name === 'SubLayer').map((c) => operation(c, note, name)).filter((q) => q.mode !== 'off' && q.mode !== 'image');
    if (more.length && op.mode !== 'off' && op.mode !== 'image') { op.more = more.slice(0, 3); if (more.length > 3) note('sublayers', name); }
    else if (el.children.some((c) => c.name === 'SubLayer')) note('sublayers', name);
    // output switched off: not sent, the numbers stay on the layer, and choosing its mode again brings the whole operation back
    if (offInFile && op.mode !== 'off') { const { more: _, ...main } = op; op.kept = main; op.mode = 'off'; }
    const layer = { index, name, color: LAYER_COLORS[index % LAYER_COLORS.length], op, priority: num(val(el, 'priority'), 0) };
    layers.push(layer); byIndex.set(index, layer);
  }
  return { layers, byIndex, names };
}

export function readLbrn(text, { hasFont = () => null, groupName = (n) => 'Group ' + n } = {}) {   // i18n-ignore: a group's name in the drawing
  const s = String(text).replace(/^\uFEFF/, '');
  if (s.length > MAX_TEXT) throw new Error('lbrn.big');
  let doc;
  try { doc = parseXml(s); } catch { throw new Error('lbrn.read'); }
  const root = doc.name === '#doc' ? doc.children[0] : doc;
  if (!root) throw new Error('lbrn.read');
  if (root.name !== 'LightBurnProject') throw new Error('lbrn.kind');
  if (!/<\/LightBurnProject\s*>\s*(<!--[\s\S]*?-->\s*)*$/.test(s.slice(-4000)) && !/<LightBurnProject\b[^>]*\/>\s*$/.test(s)) throw new Error('lbrn.read');   // cut off

  const skips = new Map();
  const note = (what, name = '', n = 1) => { const k = what + '\n' + name; const g = skips.get(k); if (g) g.n += n; else skips.set(k, { what, n, ...(name ? { name } : {}) }); };
  const { layers, byIndex, names } = readLayers(root, note);
  const counts = { rect: 0, ellipse: 0, path: 0, text: 0, picture: 0, group: 0 };
  const entities = [], blocks = [], pictures = [], used = new Set();
  let shapes = 0, seen = 0, pics = 0;

  // the lists a path may borrow from an earlier one (VertID / PrimID), from anywhere in the file
  const vertIds = new Map(), primIds = new Map();
  (function collect(el, depth) {
    if (depth > MAX_DEPTH * 3) return;
    if (el.attrs.VertID !== undefined && !vertIds.has(el.attrs.VertID) && (kid(el, 'VertList') || kid(el, 'V'))) vertIds.set(el.attrs.VertID, el);
    if (el.attrs.PrimID !== undefined && !primIds.has(el.attrs.PrimID) && (kid(el, 'PrimList') || kid(el, 'P'))) primIds.set(el.attrs.PrimID, el);
    for (const c of el.children) collect(c, depth + 1);
  })(root, 0);

  const layerFor = (el) => {
    const i = Math.max(0, Math.min(999, Math.round(num(el.attrs.CutIndex, 0))));
    let L = byIndex.get(i);
    if (!L) {
      let name = layerName(i);
      while (names.has(name.toLowerCase())) name += ' 2';
      names.add(name.toLowerCase());
      L = { index: i, name, color: LAYER_COLORS[i % LAYER_COLORS.length], op: { mode: 'off' }, priority: 0 };
      layers.push(L); byIndex.set(i, L); note('nosetting', name);
    }
    return L;
  };

  function pathOf(el, m) {
    let verts = vertsOf(el), prims = primsOf(el);
    if (verts === undefined && vertIds.has(el.attrs.VertID)) verts = vertsOf(vertIds.get(el.attrs.VertID));
    if (prims === undefined && primIds.has(el.attrs.PrimID)) prims = primsOf(primIds.get(el.attrs.PrimID));
    if (!verts || !prims) return null;
    const list = prims.list || parsePrimList(prims.text, verts.length);
    if (!list || !list.length || list.some((p) => !(p.p0 >= 0 && p.p0 < verts.length && p.p1 >= 0 && p.p1 < verts.length))) return null;
    return pathObjects(verts, list, m);
  }

  function textOf(el, m, parent) {
    const words = String(el.attrs.Str ?? val(el, 'Str') ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ');
    const H = num(el.attrs.H, 0);
    const font = String(el.attrs.Font || '').split(',');
    const family = clean(font[0], 80);
    const backup = kid(el, 'BackupPath');
    const outline = () => (backup ? pathOf(backup, mul(parent, xform(backup))) : null);   // the outline sits where the text does
    const missing = family && hasFont(family) === false, mirrored = det(m) < 0;
    if (missing || mirrored || !words.trim() || !(H > 0)) {
      const o = outline();
      if (o) { note(missing ? 'fontoutline' : 'textoutline', missing ? family : ''); return o; }
      if (!words.trim() || !(H > 0)) return null;
      if (missing) note('fontmissing', family);
      if (mirrored) note('textmirror');
    }
    const sx = Math.hypot(m[0], m[1]), sy = Math.abs(det(m)) / (sx || 1);
    if (!(sx > 0) || !(sy > 0)) return null;
    const obl = Math.atan((m[0] * m[2] + m[1] * m[3]) / sx / sy);
    const p = at(m, 0, 0), ah = Math.round(num(el.attrs.Ah, 0)), av = Math.round(num(el.attrs.Av, 0));
    const e = { type: 'text', x: p.x, y: p.y, h: H * sy, rot: (Math.atan2(m[1], m[0]) + TAU) % TAU, s: words, ha: ah === 1 ? 'center' : ah === 2 ? 'right' : 'left', va: av === 0 ? 'top' : av === 1 ? 'middle' : 'bottom' };
    if (Math.abs(sx / sy - 1) > 1e-9) e.wf = sx / sy;
    if (Math.abs(obl) > 1e-9) e.obl = obl;
    if (family) e.font = family;
    if (num(el.attrs.LS, 0) !== 0) note('setting', 'LS');
    if (num(el.attrs.LnS, 0) !== 0) note('setting', 'LnS');
    if (Number(font[4]) >= 63 || Number(font[5]) > 0) note('boldtext');
    return [e];
  }

  function pictureOf(el, m) {
    const W = num(el.attrs.W, 0), H = num(el.attrs.H, 0);
    const data = String(el.attrs.Data ?? val(el, 'Data') ?? '').replace(/\s+/g, '');
    let bytes = null;
    try { if (data) bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)); } catch { bytes = null; }
    const info = bytes && sniffImage(bytes);
    if (!info || !(W > 0) || !(H > 0)) { note('badpicture'); return null; }
    pics++;
    const ext = info.mime === 'image/jpeg' ? 'jpg' : info.mime.replace(/^image\//, '').replace(/[^a-z]/g, '') || 'png';
    const file = 'laser-picture-' + hash(data) + '.' + ext;   // named by what is in it: two files inserted into one drawing do not take each other's pictures
    pictures.push({ key: pictureKey(file), name: file, bytes, mime: info.mime, w: info.w, h: info.h });
    const o = at(m, -W / 2, -H / 2);
    const pic = { file, x: 0, y: 0, ux: (m[0] * W) / info.w, uy: (m[1] * W) / info.w, vx: (m[2] * H) / info.h, vy: (m[3] * H) / info.h, w: info.w, h: info.h };
    const name = '*ILBRN' + hash(data + m.join(' ') + W + ' ' + H) + '-' + pics;
    blocks.push(pictureBlock(name, pic));
    for (const k of ['Gamma', 'Contrast', 'Brightness', 'EnhanceAmount', 'EnhanceRadius', 'EnhanceDenoise']) if (num(el.attrs[k], 0) !== (k === 'Gamma' ? 1 : 0) && el.attrs[k] !== undefined) note('setting', k);
    return [{ type: 'insert', block: name, x: o.x, y: o.y, sx: 1, sy: 1, rot: 0 }];
  }

  function walk(el, parent, groups, depth) {
    if (depth > MAX_DEPTH || seen++ > MAX_SHAPES) { note('toomany'); return; }
    const type = el.attrs.Type, m = mul(parent, xform(el));
    if (type === 'Group') {
      const children = kid(el, 'Children');
      if (!children) return;
      const g = { name: groupName(++counts.group), selectable: true, desc: '' };
      for (const c of children.children) if (c.name === 'Shape') walk(c, m, [...groups, g], depth + 1);
      return;
    }
    const layer = layerFor(el);
    let objs = null, kind = null;
    if (type === 'Rect') { kind = 'rect'; const o = rectObject(num(el.attrs.W, 0), num(el.attrs.H, 0), num(el.attrs.Cr, 0), m); objs = o && [o]; if (num(el.attrs.Cr, 0) < 0) note('inward'); }
    else if (type === 'Ellipse') { kind = 'ellipse'; const o = ellipseObject(num(el.attrs.Rx, 0), num(el.attrs.Ry, 0), m); objs = o && [o]; }
    else if (type === 'Path') { kind = 'path'; objs = pathOf(el, m); }
    else if (type === 'Text') { kind = 'text'; objs = textOf(el, m, parent); }
    else if (type === 'Bitmap') { kind = 'picture'; objs = pictureOf(el, m); }
    else { note('shapetype', clean(type || '?', 40)); return; }
    if (!objs || !objs.length) { note('empty', kind); return; }
    counts[kind]++; shapes++; used.add(layer.name);
    for (let e of objs) {
      e = { ...e, layer: layer.name, color: null };
      if (groups.length) e = withGroups(e, groups);
      entities.push(e);
    }
  }
  for (const el of root.children) if (el.name === 'Shape') walk(el, ID, [], 0);

  if (root.children.some((c) => c.name === 'Notes' && String(c.attrs.Notes ?? c.text).trim())) note('notes');
  if (root.children.some((c) => c.name === 'VariableText')) note('vartext');

  layers.sort((a, b) => a.index - b.index);
  const job = { format: 'cadcraft-laser', version: 1, layers: layers.map((L) => ({ name: L.name, ...L.op })), origin: 'job' };
  if (new Set(layers.map((L) => L.priority)).size > 1) job.order = [...layers].sort((a, b) => a.priority - b.priority || a.index - b.index).map((L) => L.name);
  return { formatVersion: root.attrs.FormatVersion ?? '', layers, job, entities, blocks, pictures, shapes, used: [...used], counts, skipped: [...skips.values()] };
}

/** The result as doc.load() input: a new drawing in millimeters. */
export function lbrnDrawing(data) {
  return {
    layers: data.layers.map((L) => ({ name: L.name, color: L.color })),
    entities: data.entities, blocks: data.blocks, pictures: data.pictures, laser: data.job,
    meta: { units: 'millimeters', askName: true },
  };
}
