/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — errors carry a code ("svg.<code>"); the words a person sees go through t() in svgin-cmd.js. */
/**
 * svgread.js — an SVG file read as curves with their colors and layers (MW.310, SVGIN). Pure functions (no DOM), so the tests run in Node.
 * The reader of the same shapes is shared in idea with the sketch SVG reader of PartCraft (same rules: exact lines, circles, ellipses and
 * Bezier curves, affine transforms, <use>, units and the viewBox); this copy also keeps what CadCraft needs: stroke and fill colors and the
 * group each shape belongs to.
 *
 *   readSvg(text) → { items: [{ curves, stroke, fill, layer }], size: { w, h } (mm), unit: 'file' | 'px', skipped: { text, image, gradient, clip, pattern … }, count }
 *     curves are { k: 'line', a, b } · { k: 'bez', P } · { k: 'ell', c, u, v, t0, t1 }, in mm, y up, the lower-left corner of what is drawn at (0, 0)
 *     stroke / fill: '#rrggbb' | null (none); layer: the name of the nearest group with a name | null
 *   Throws Error('svg.not_svg' | 'svg.empty' | 'svg.too_many' | 'svg.bad_path')
 */
const err = (k) => new Error('svg.' + k);
export const MAX_CURVES = 50000;
export const MAX_BYTES = 20 * 1024 * 1024;
const MAX_USE_DEPTH = 8;

// ---------------------------------------------------------------- a small XML reader (elements and attributes only)

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescape = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, k) => {
  if (k[0] === '#') { const n = k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
  return ENT[k.toLowerCase()] ?? m;
});

/** The element tree: { name, attrs, children }. Comments, CDATA, processing instructions and the doctype are dropped. */
export function xmlTree(text) {
  const src = String(text).replace(/<!--[\s\S]*?-->/g, '').replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '').replace(/<\?[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[^>[]*(\[[\s\S]*?\])?\s*>/i, '');
  const root = { name: '#root', attrs: {}, children: [] };
  const stack = [root];
  const tag = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*(\/?)>/g;
  const attr = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = tag.exec(src))) {
    const [, close, rawName, rawAttrs, self] = m;
    const name = rawName.replace(/^[\w.-]+:/, '').toLowerCase();   // svg:path -> path
    if (close) {
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].name === name) { stack.length = i; break; }
      continue;
    }
    const attrs = {};
    let a;
    attr.lastIndex = 0;
    while ((a = attr.exec(rawAttrs))) attrs[a[1].replace(/^xlink:/, '').toLowerCase()] = unescape(a[2] ?? a[3] ?? '');
    const node = { name, attrs, children: [] };
    stack[stack.length - 1].children.push(node);
    if (!self) stack.push(node);
  }
  return root;
}

// ---------------------------------------------------------------- numbers, units, transforms

const NUM = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;
const nums = (s) => (String(s ?? '').match(NUM) || []).map(Number);

/** mm per unit of an SVG length; null for % or an unknown unit. */
const UNIT_MM = { '': 25.4 / 96, px: 25.4 / 96, pt: 25.4 / 72, pc: 25.4 / 6, mm: 1, cm: 10, in: 25.4, q: 0.25 };
export function lengthMm(v) {
  const m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*([a-z%]*)\s*$/i.exec(String(v ?? ''));
  if (!m) return null;
  const u = UNIT_MM[m[2].toLowerCase()];
  return u === undefined ? null : { mm: +m[1] * u, unit: m[2].toLowerCase() || 'px' };
}

/** A user length (x="12", r="3px"): units other than user units are converted as CSS pixels. */
const len = (v, dflt = 0) => {
  if (v === undefined || v === '') return dflt;
  const l = lengthMm(v);
  if (!l) { const n = parseFloat(v); return Number.isFinite(n) ? n : dflt; }
  return l.unit === 'px' ? parseFloat(v) : l.mm / UNIT_MM.px;
};

// a 2D affine map [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f (SVG's order)
const ID = [1, 0, 0, 1, 0, 0];
export const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
export const ap = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
const apv = (m, v) => [m[0] * v[0] + m[2] * v[1], m[1] * v[0] + m[3] * v[1]];   // a direction: no move
const rad = (deg) => deg * Math.PI / 180;

/** The transform attribute as one map (left to right, as SVG applies them). */
export function parseTransform(s) {
  let m = ID;
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/gi;
  let q;
  while ((q = re.exec(String(s ?? '')))) {
    const v = nums(q[2]), k = q[1].toLowerCase();
    let n = ID;
    if (k === 'matrix' && v.length === 6) n = v;
    else if (k === 'translate' && v.length) n = [1, 0, 0, 1, v[0], v[1] ?? 0];
    else if (k === 'scale' && v.length) n = [v[0], 0, 0, v[1] ?? v[0], 0, 0];
    else if (k === 'rotate' && v.length) {
      const a = rad(v[0]), co = Math.cos(a), si = Math.sin(a);
      n = [co, si, -si, co, 0, 0];
      if (v.length >= 3) n = mul(mul([1, 0, 0, 1, v[1], v[2]], n), [1, 0, 0, 1, -v[1], -v[2]]);
    } else if (k === 'skewx' && v.length) n = [1, 0, Math.tan(rad(v[0])), 1, 0, 0];
    else if (k === 'skewy' && v.length) n = [1, Math.tan(rad(v[0])), 0, 1, 0, 0];
    m = mul(m, n);
  }
  return m;
}

const styleOf = (attrs) => {
  const out = {};
  for (const part of String(attrs.style || '').split(';')) { const i = part.indexOf(':'); if (i > 0) out[part.slice(0, i).trim().toLowerCase()] = part.slice(i + 1).trim(); }
  return out;
};
const hidden = (attrs) => { const st = styleOf(attrs); const d = (st.display ?? attrs.display ?? '').toLowerCase(), v = (st.visibility ?? attrs.visibility ?? '').toLowerCase(); return d === 'none' || v === 'hidden' || v === 'collapse'; };

// ---------------------------------------------------------------- curves (in the coordinates they are collected in)
// { k: 'line', a, b } · { k: 'bez', P: [..] } (degree P.length - 1) · { k: 'ell', c, u, v, t0, t1 } (c + u cos t + v sin t, t0 < t1)

function mapCurve(m, q) {
  if (q.k === 'line') return { k: 'line', a: ap(m, q.a), b: ap(m, q.b) };
  if (q.k === 'bez') return { k: 'bez', P: q.P.map((p) => ap(m, p)) };
  return { k: 'ell', c: ap(m, q.c), u: apv(m, q.u), v: apv(m, q.v), t0: q.t0, t1: q.t1 };
}

/** SVG's endpoint arc (F.6.5 of the SVG spec) as an ellipse piece; a straight line when a radius is 0. */
function arcTo(p0, rx, ry, phiDeg, large, sweep, p1) {
  if (p0[0] === p1[0] && p0[1] === p1[1]) return null;
  rx = Math.abs(rx); ry = Math.abs(ry);
  if (!(rx > 0) || !(ry > 0)) return { k: 'line', a: p0, b: p1 };
  const phi = rad(phiDeg % 360), co = Math.cos(phi), si = Math.sin(phi);
  const dx = (p0[0] - p1[0]) / 2, dy = (p0[1] - p1[1]) / 2;
  const x1 = co * dx + si * dy, y1 = -si * dx + co * dy;
  const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1, den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  let k = Math.sqrt(Math.max(0, num / den));
  if (!!large === !!sweep) k = -k;
  const cx1 = k * rx * y1 / ry, cy1 = -k * ry * x1 / rx;
  const c = [co * cx1 - si * cy1 + (p0[0] + p1[0]) / 2, si * cx1 + co * cy1 + (p0[1] + p1[1]) / 2];
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let dt = ang((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI; else if (sweep && dt < 0) dt += 2 * Math.PI;
  const u = [rx * co, rx * si], v = [-ry * si, ry * co];
  return dt >= 0 ? { k: 'ell', c, u, v, t0: t1, t1: t1 + dt } : { k: 'ell', c, u, v, t0: t1 + dt, t1 };
}

/** A path's d attribute as curves (user units of the path). */
export function pathCurves(d) {
  const out = [];
  const toks = String(d ?? '').match(/[MmLlHhVvCcSsQqTtAaZz]|[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g) || [];
  let i = 0, cmd = '', cur = [0, 0], start = [0, 0], lastC = null, lastQ = null;
  const num = () => { const v = Number(toks[i++]); if (!Number.isFinite(v)) throw err('bad_path'); return v; };
  const flag = () => {   // arc flags may run together: "a1 1 0 01 5 5"
    const s = toks[i];
    if (s === '0' || s === '1') { i++; return +s; }
    if (/^[01]/.test(s)) { toks[i] = s.slice(1); return +s[0]; }
    throw err('bad_path');
  };
  const isNum = () => i < toks.length && !/^[A-Za-z]$/.test(toks[i]);
  const line = (b) => { if (b[0] !== cur[0] || b[1] !== cur[1]) out.push({ k: 'line', a: cur, b }); cur = b; };
  while (i < toks.length) {
    if (/^[A-Za-z]$/.test(toks[i])) cmd = toks[i++];
    else if (!cmd) throw err('bad_path');
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    const pt = () => { const x = num(), y = num(); return rel ? [cur[0] + x, cur[1] + y] : [x, y]; };
    if (C === 'Z') { line(start); lastC = lastQ = null; cmd = ''; continue; }
    if (C === 'M') { cur = pt(); start = cur; cmd = rel ? 'l' : 'L'; lastC = lastQ = null; continue; }
    if (C === 'L') { line(pt()); lastC = lastQ = null; }
    else if (C === 'H') { const x = num(); line([rel ? cur[0] + x : x, cur[1]]); lastC = lastQ = null; }
    else if (C === 'V') { const y = num(); line([cur[0], rel ? cur[1] + y : y]); lastC = lastQ = null; }
    else if (C === 'C' || C === 'S') {
      const p1 = C === 'C' ? pt() : (lastC ? [2 * cur[0] - lastC[0], 2 * cur[1] - lastC[1]] : cur);
      const p2 = pt(), p3 = pt();
      out.push({ k: 'bez', P: [cur, p1, p2, p3] });
      lastC = p2; lastQ = null; cur = p3;
    } else if (C === 'Q' || C === 'T') {
      const p1 = C === 'Q' ? pt() : (lastQ ? [2 * cur[0] - lastQ[0], 2 * cur[1] - lastQ[1]] : cur);
      const p2 = pt();
      out.push({ k: 'bez', P: [cur, p1, p2] });
      lastQ = p1; lastC = null; cur = p2;
    } else if (C === 'A') {
      const rx = num(), ry = num(), phi = num(), la = flag(), sw = flag(), p1 = pt();
      const q = arcTo(cur, rx, ry, phi, la, sw, p1);
      if (q) out.push(q);
      cur = p1; lastC = lastQ = null;
    } else throw err('bad_path');
    // the command repeats while numbers follow (the loop reads the next set with the same `cmd`)
    if (!isNum()) continue;
  }
  return out;
}

const ellipseWhole = (cx, cy, rx, ry) => ({ k: 'ell', c: [cx, cy], u: [rx, 0], v: [0, ry], t0: 0, t1: 2 * Math.PI });

/** One drawing element's curves in its own user units; null for an element that is not geometry. */
function shapeCurves(n) {
  const a = n.attrs;
  switch (n.name) {
    case 'path': return pathCurves(a.d);
    case 'line': return [{ k: 'line', a: [len(a.x1), len(a.y1)], b: [len(a.x2), len(a.y2)] }];
    case 'polyline': case 'polygon': {
      const v = nums(a.points), pts = [];
      for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]]);
      if (n.name === 'polygon' && pts.length > 2) pts.push(pts[0]);
      const out = [];
      for (let i = 1; i < pts.length; i++) if (pts[i][0] !== pts[i - 1][0] || pts[i][1] !== pts[i - 1][1]) out.push({ k: 'line', a: pts[i - 1], b: pts[i] });
      return out;
    }
    case 'rect': {
      const x = len(a.x), y = len(a.y), w = len(a.width), h = len(a.height);
      if (!(w > 0) || !(h > 0)) return [];
      let rx = a.rx !== undefined ? len(a.rx) : undefined, ry = a.ry !== undefined ? len(a.ry) : undefined;
      if (rx === undefined) rx = ry ?? 0; if (ry === undefined) ry = rx;
      rx = Math.min(Math.max(0, rx), w / 2); ry = Math.min(Math.max(0, ry), h / 2);
      if (!(rx > 0) || !(ry > 0)) return pathCurves(`M${x},${y}H${x + w}V${y + h}H${x}Z`);
      return pathCurves(`M${x + rx},${y}H${x + w - rx}A${rx},${ry} 0 0 1 ${x + w},${y + ry}V${y + h - ry}A${rx},${ry} 0 0 1 ${x + w - rx},${y + h}H${x + rx}A${rx},${ry} 0 0 1 ${x},${y + h - ry}V${y + ry}A${rx},${ry} 0 0 1 ${x + rx},${y}Z`);
    }
    case 'circle': { const r = len(a.r); return r > 0 ? [ellipseWhole(len(a.cx), len(a.cy), r, r)] : []; }
    case 'ellipse': { const rx = len(a.rx), ry = len(a.ry); return rx > 0 && ry > 0 ? [ellipseWhole(len(a.cx), len(a.cy), rx, ry)] : []; }
    default: return null;
  }
}

const NOT_DRAWN = new Set(['defs', 'symbol', 'clippath', 'mask', 'pattern', 'marker', 'lineargradient', 'radialgradient', 'filter', 'style', 'script', 'title', 'desc', 'metadata']);
const SKIP_COUNT = new Set(['text', 'image', 'foreignobject', 'textpath', 'tspan']);

/** The root's mm per user unit and the viewBox shift: [scale map, size in mm or null, how it was found]. */
function rootMap(svg) {
  const a = svg.attrs;
  const W = lengthMm(a.width), H = lengthMm(a.height);
  const vb = nums(a.viewbox);
  const hasVb = vb.length === 4 && vb[2] > 0 && vb[3] > 0;
  if (hasVb && (W || H)) {
    const wmm = W ? W.mm : H.mm * vb[2] / vb[3], hmm = H ? H.mm : W.mm * vb[3] / vb[2];
    const par = String(a.preserveaspectratio || '').trim().toLowerCase();
    let sx = wmm / vb[2], sy = hmm / vb[3], dx = 0, dy = 0;
    if (!par.startsWith('none')) {
      const slice = /\bslice\b/.test(par), s = slice ? Math.max(sx, sy) : Math.min(sx, sy);
      const al = par.split(/\s+/)[0] || 'xmidymid';
      const fx = /xmin/.test(al) ? 0 : /xmax/.test(al) ? 1 : 0.5, fy = /ymin/.test(al) ? 0 : /ymax/.test(al) ? 1 : 0.5;
      dx = (wmm - vb[2] * s) * fx; dy = (hmm - vb[3] * s) * fy; sx = sy = s;
    }
    return [[sx, 0, 0, sy, dx - vb[0] * sx, dy - vb[1] * sy], { w: wmm, h: hmm }, 'file'];
  }
  if (!hasVb && W && W.unit !== 'px') return [[UNIT_MM.px, 0, 0, UNIT_MM.px, 0, 0], null, 'file'];   // width in mm etc., no viewBox: user units are CSS px
  if (hasVb) return [[UNIT_MM.px, 0, 0, UNIT_MM.px, -vb[0] * UNIT_MM.px, -vb[1] * UNIT_MM.px], null, 'px'];
  return [[UNIT_MM.px, 0, 0, UNIT_MM.px, 0, 0], null, 'px'];
}

// ---------------------------------------------------------------- colors and groups

const NAMED = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', lime: '#00ff00', blue: '#0000ff', yellow: '#ffff00', cyan: '#00ffff', aqua: '#00ffff', magenta: '#ff00ff', fuchsia: '#ff00ff', gray: '#808080', grey: '#808080', silver: '#c0c0c0', maroon: '#800000', olive: '#808000', purple: '#800080', teal: '#008080', navy: '#000080', orange: '#ffa500', brown: '#a52a2a', pink: '#ffc0cb' };
const hex2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
/** A paint → { color: '#rrggbb' | null (none), special: 'gradient' | 'pattern' | null, inherit: bool }. */
export function paintOf(v) {
  const s = String(v ?? '').trim().toLowerCase();
  if (!s || s === 'inherit') return { inherit: true };
  if (s === 'none' || s === 'transparent') return { color: null };
  if (s === 'currentcolor') return { currentColor: true };
  if (/^url\(/.test(s)) return { color: null, special: 'gradient' };
  let m = /^#([0-9a-f]{3})$/.exec(s); if (m) return { color: '#' + [...m[1]].map((c) => c + c).join('') };
  m = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/.exec(s); if (m) return { color: '#' + m[1] };
  m = /^rgba?\(\s*([\d.]+)(%?)\s*[, ]\s*([\d.]+)(%?)\s*[, ]\s*([\d.]+)(%?)/.exec(s);
  if (m) { const f = (x, p) => (p ? (+x * 255) / 100 : +x); return { color: '#' + hex2(f(m[1], m[2])) + hex2(f(m[3], m[4])) + hex2(f(m[5], m[6])) }; }
  if (NAMED[s]) return { color: NAMED[s] };
  return { color: null };
}
const cleanLayerName = (s) => String(s ?? '').replace(/[<>/\\":;?*|=`\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 64);
const nameOf = (a) => cleanLayerName(a['inkscape:label'] || a.id || '');

const mapItemCurves = (m, curves) => curves.map((q) => mapCurve(m, q));

/** Read an SVG file's text (see the header). */
export function readSvg(text) {
  const tree = xmlTree(text);
  const svg = (function find(n) { if (n.name === 'svg') return n; for (const c of n.children) { const f = find(c); if (f) return f; } return null; })(tree);
  if (!svg) throw err('not_svg');
  const ids = new Map();
  (function index(n) { if (n.attrs.id) ids.set(n.attrs.id, n); for (const c of n.children) index(c); })(svg);
  const [base, , unit] = rootMap(svg);
  const flip = mul([1, 0, 0, -1, 0, 0], base);
  const items = [], skipped = {};
  let count = 0;
  const skip = (k) => { skipped[k] = (skipped[k] || 0) + 1; };
  // style: stroke, fill, color and the layer inherit down the tree
  const styleFor = (n, up) => {
    const st = styleOf(n.attrs), get = (k) => (st[k] !== undefined ? st[k] : n.attrs[k]);
    const out = { ...up };
    const col = paintOf(get('color')); if (col.color) out.color = col.color;
    for (const k of ['stroke', 'fill']) {
      const p = paintOf(get(k));
      if (p.inherit) continue;
      if (p.currentColor) out[k] = out.color || '#000000';
      else { out[k] = p.color; out[k + 'Special'] = p.special || null; }
    }
    if (n.name === 'g' || n.name === 'a' || n.name === 'svg') { const nm = nameOf(n.attrs); if (nm && n.name === 'g') out.layer = nm; }
    return out;
  };
  const walk = (n, m, depth, up) => {
    for (const c of n.children) {
      if (hidden(c.attrs)) continue;
      if (NOT_DRAWN.has(c.name)) continue;
      if (SKIP_COUNT.has(c.name)) { skip(c.name === 'tspan' || c.name === 'textpath' ? 'text' : c.name === 'foreignobject' ? 'image' : c.name); continue; }
      const mc = c.attrs.transform ? mul(m, parseTransform(c.attrs.transform)) : m;
      const us = styleFor(c, up);
      if (c.name === 'g' || c.name === 'a' || c.name === 'switch') { if (c.attrs['clip-path'] || styleOf(c.attrs)['clip-path']) skip('clip'); walk(c, mc, depth, us); continue; }
      if (c.name === 'svg') {
        const vb = nums(c.attrs.viewbox), x = len(c.attrs.x), y = len(c.attrs.y);
        let mn = mul(mc, [1, 0, 0, 1, x, y]);
        const w = len(c.attrs.width, NaN), h = len(c.attrs.height, NaN);
        if (vb.length === 4 && vb[2] > 0 && vb[3] > 0 && w > 0 && h > 0) { const s = Math.min(w / vb[2], h / vb[3]); mn = mul(mn, [s, 0, 0, s, -vb[0] * s, -vb[1] * s]); }
        walk(c, mn, depth, us);
        continue;
      }
      if (c.name === 'use') {
        const ref = ids.get(String(c.attrs.href || '').replace(/^#/, ''));
        if (!ref || depth >= MAX_USE_DEPTH) { skip('use'); continue; }
        const mu = mul(mc, [1, 0, 0, 1, len(c.attrs.x), len(c.attrs.y)]);
        walk({ name: 'g', attrs: {}, children: ref.name === 'symbol' ? ref.children : [ref] }, mu, depth + 1, us);
        continue;
      }
      let own;
      try { own = shapeCurves(c); } catch { skip(c.name); continue; }
      if (own === null) { if (c.children.length) walk(c, mc, depth, us); continue; }
      if (!own.length) continue;
      if (c.attrs['clip-path'] || styleOf(c.attrs)['clip-path']) skip('clip');
      if (us.fillSpecial || us.strokeSpecial) skip(us.fillSpecial === 'pattern' || us.strokeSpecial === 'pattern' ? 'pattern' : 'gradient');
      count += own.length;
      if (count > MAX_CURVES) throw err('too_many');
      // SVG paints black fill and no stroke when nothing says otherwise
      const fill = us.fill === undefined ? '#000000' : us.fill, stroke = us.stroke === undefined ? null : us.stroke;
      items.push({ curves: mapItemCurves(mul(flip, mc), own), stroke, fill, layer: us.layer || null });
    }
  };
  walk(svg, ID, 0, {});
  if (!items.length) throw err('empty');
  const all = items.flatMap((i) => i.curves);
  const b = boundsOf(all);
  const shift = [1, 0, 0, 1, -b.x0, -b.y0];
  for (const it of items) it.curves = mapItemCurves(shift, it.curves);
  return { items, size: { w: b.x1 - b.x0, h: b.y1 - b.y0 }, unit, skipped, count };
}

// ---------------------------------------------------------------- size

const ellAt = (q, t) => [q.c[0] + q.u[0] * Math.cos(t) + q.v[0] * Math.sin(t), q.c[1] + q.u[1] * Math.cos(t) + q.v[1] * Math.sin(t)];
export function bezAt(P, t) {
  let Q = P.map((p) => p.slice());
  while (Q.length > 1) Q = Q.slice(1).map((p, i) => [Q[i][0] + (p[0] - Q[i][0]) * t, Q[i][1] + (p[1] - Q[i][1]) * t]);
  return Q[0];
}
export { ellAt };
/** Points along a curve (for the bounding box: exact at the ends and at the extremes of an ellipse; 64 steps on curves). */
export function samples(q, n = 64) {
  if (q.k === 'line') return [q.a, q.b];
  const out = [];
  for (let i = 0; i <= n; i++) out.push(q.k === 'bez' ? bezAt(q.P, i / n) : ellAt(q, q.t0 + (q.t1 - q.t0) * i / n));
  if (q.k === 'ell') {
    for (const d of [0, 1]) {
      const t = Math.atan2(q.v[d], q.u[d]);
      for (let k = -4; k <= 4; k++) { const tt = t + k * Math.PI; if (tt > q.t0 && tt < q.t1) out.push(ellAt(q, tt)); }
    }
  }
  return out;
}
export function boundsOf(curves) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of curves) for (const p of samples(q)) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  return { x0, y0, x1, y1 };
}
