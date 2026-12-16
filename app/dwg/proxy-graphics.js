/* SPDX-License-Identifier: Apache-2.0 */
/**
 * proxy-graphics.js — the picture an object of another program is saved with (no DOM; the picture's bytes are never changed).
 *
 * readProxyGraphics(bytes) → { items, skipped: { <type>: n }, truncated }
 * proxyBytesFromDxf(groups) → Uint8Array   (groups = [[code, value], ...]; the 310 chunks are hex)
 *
 * The picture is a list of records: a 4-byte length (counting its own 8-byte head), a 4-byte type, then the body, padded to
 * four bytes. A record of a type we do not know is skipped by its length. An optional head in front of the list holds the
 * total length and the number of records. Numbers inside are little-endian: int32 and double.
 *
 * Items (plain shapes, all points [x, y, z]):
 *   circle {center, r}  arc {center, r, a0, a1}  line {a, b}  polyline {pts}  polygon {pts, filled}
 *   text {pos, height, rotation, widthFactor, oblique, text}  xline / ray {a, b}
 * and each carries what the trait records set before it: color, layer, linetype, lineweight, trueColor (only when set),
 * `clip` (a polygon [[x, y], ...] or null) and the pushed transform already applied.
 *
 * Counts in the stream are untrusted: every count is checked against the bytes left before anything is allocated.
 */

/** Record type numbers of the published description of the picture. */
export const REC = {
  EXTENTS: 1, CIRCLE: 2, CIRCLE3: 3, ARC3: 4, ARC: 5, POLYLINE: 6, POLYGON: 7, MESH: 8, SHELL: 9, TEXT: 10, TEXT2: 11,
  XLINE: 12, RAY: 13, COLOR: 14, LAYER: 15, LINETYPE: 16, MARKER: 17, FILL: 18, TRUECOLOR: 20, LINEWEIGHT: 21, LTSCALE: 22,
  THICKNESS: 23, PUSH_CLIP: 25, POP_CLIP: 26, PUSH_XFORM: 27, POP_XFORM: 29,
};

const MAX_ITEMS = 200000;
const pad4 = (n) => (n + 3) & ~3;

/** The 310 chunks of a DXF object (hex text) as one byte array. */
export function proxyBytesFromDxf(groups) {
  const hex = [];
  // the picture's chunks end where the object's own data starts (group 93); the length groups are not trusted
  for (const g of groups || []) {
    if (!g) continue;
    const c = Number(g[0]);
    if (c === 93 && hex.length) break;
    if (c === 310) hex.push(String(g[1]).replace(/[^0-9a-fA-F]/g, ''));
  }
  const s = hex.join('');
  const out = new Uint8Array(s.length >> 1);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
  return out;
}

class Body {
  constructor(dv, o, end) { this.dv = dv; this.o = o; this.end = end; }
  left() { return this.end - this.o; }
  need(n) { if (n < 0 || this.o + n > this.end) throw new RangeError('short record'); }
  i() { this.need(4); const v = this.dv.getInt32(this.o, true); this.o += 4; return v; }
  d() { this.need(8); const v = this.dv.getFloat64(this.o, true); this.o += 8; return v; }
  p() { return [this.d(), this.d(), this.d()]; }
  /** A count of items of `size` bytes each: it must fit in what is left. */
  count(size) { const n = this.i(); if (n < 0 || n * size > this.left()) throw new RangeError('count too large'); return n; }
  pts(n) { const a = []; for (let k = 0; k < n; k++) a.push(this.p()); return a; }
  skip(n) { this.need(n); this.o += n; }
}

const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
/** m (row-major 4x4) after n, so n applies first. */
const mul = (m, n) => { const r = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[i * 4 + j] = m[i * 4] * n[j] + m[i * 4 + 1] * n[4 + j] + m[i * 4 + 2] * n[8 + j] + m[i * 4 + 3] * n[12 + j]; return r; };
const xp = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];

/** Circle through three points (in space; the circle's plane is taken as the points' plane): { c, r } or null. */
function circum(a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const w2 = w[0] ** 2 + w[1] ** 2 + w[2] ** 2;
  if (!(w2 > 1e-24)) return null;
  const uu = u[0] ** 2 + u[1] ** 2 + u[2] ** 2, vv = v[0] ** 2 + v[1] ** 2 + v[2] ** 2;
  // centre = a + (|u|^2 (v x w) + |v|^2 (w x u)) / (2 |w|^2), w = u x v
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const vw = cross(v, w), wu = cross(w, u);
  const c0 = [0, 1, 2].map((k) => a[k] + (uu * vw[k] + vv * wu[k]) / (2 * w2));
  const r = Math.hypot(c0[0] - a[0], c0[1] - a[1], c0[2] - a[2]);
  return Number.isFinite(r) && r > 0 ? { c: c0, r } : null;
}
const TAU = Math.PI * 2;
const upTo = (a0, a1) => { while (a1 <= a0) a1 += TAU; return a1; };

export function readProxyGraphics(bytes) {
  const res = { items: [], skipped: {}, truncated: false };
  if (!bytes || bytes.length < 8) { res.truncated = !!(bytes && bytes.length); return res; }
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = bytes.length;
  let o = 0;
  // an optional head: total length, record count; the first record follows
  if (n >= 16 && dv.getUint32(0, true) === n) {
    const first = dv.getUint32(8, true);
    if (first >= 8 && first <= n - 8) o = 8;
  }
  let color = 256, layer, linetype, lineweight, trueColor, fill = false, matrix = IDENT;
  const xfStack = [], clipStack = [];
  const clipNow = () => clipStack.length ? clipStack[clipStack.length - 1] : null;
  const traits = () => {
    const t = { color };
    if (layer !== undefined) t.layer = layer;
    if (linetype !== undefined) t.linetype = linetype;
    if (lineweight !== undefined) t.lineweight = lineweight;
    if (trueColor !== undefined) t.trueColor = trueColor;
    return t;
  };
  const scale = () => Math.hypot(matrix[0], matrix[4]) || 1;
  const rotOf = () => Math.atan2(matrix[4], matrix[0]);
  const mirrored = () => matrix[0] * matrix[5] - matrix[1] * matrix[4] < 0;
  const push = (it) => { if (res.items.length < MAX_ITEMS) res.items.push({ ...it, ...traits(), clip: clipNow() }); };
  const arcOut = (c, r, a0, a1) => {
    const s = scale(), rot = rotOf();
    if (mirrored()) { const b0 = rot - a1, b1 = rot - a0; a0 = b0; a1 = b1; } else { a0 += rot; a1 += rot; }
    push({ kind: 'arc', center: xp(matrix, c), r: r * s, a0, a1: upTo(a0, a1) });
  };

  while (o + 8 <= n) {
    const len = dv.getUint32(o, true), type = dv.getUint32(o + 4, true);
    if (len < 8) { res.truncated = true; break; }
    if (o + len > n) { res.truncated = true; break; }
    const b = new Body(dv, o + 8, o + len);
    o += len;
    try {
      switch (type) {
        case REC.COLOR: color = b.i(); trueColor = undefined; break;
        case REC.TRUECOLOR: trueColor = b.i() >>> 0; break;
        case REC.LAYER: layer = b.i(); break;
        case REC.LINETYPE: linetype = b.i(); break;
        case REC.LINEWEIGHT: lineweight = b.i(); break;
        case REC.FILL: fill = b.i() !== 0; break;
        case REC.EXTENTS: case REC.MARKER: case REC.LTSCALE: case REC.THICKNESS: break;
        case REC.PUSH_XFORM: { const m = []; for (let k = 0; k < 16; k++) m.push(b.d()); xfStack.push(matrix); matrix = mul(matrix, m); break; }
        case REC.POP_XFORM: if (xfStack.length) matrix = xfStack.pop(); break;
        case REC.PUSH_CLIP: { const k = b.count(24); clipStack.push(b.pts(k).map((p) => { const q = xp(matrix, p); return [q[0], q[1]]; })); break; }
        case REC.POP_CLIP: clipStack.pop(); break;
        case REC.CIRCLE: { const c = b.p(), r = b.d(); push({ kind: 'circle', center: xp(matrix, c), r: r * scale() }); break; }
        case REC.CIRCLE3: { const [p1, p2, p3] = b.pts(3), k = circum(p1, p2, p3); if (!k) throw new RangeError('collinear'); push({ kind: 'circle', center: xp(matrix, k.c), r: k.r * scale() }); break; }
        case REC.ARC: {
          const c = b.p(), r = b.d(), nrm = b.p(), st = b.p(), sweep = b.d();
          const th = Math.atan2(st[1], st[0]);
          if (nrm[2] < 0) arcOut(c, r, th - sweep, th); else arcOut(c, r, th, th + sweep);
          break;
        }
        case REC.ARC3: {
          const [p1, p2, p3] = b.pts(3), k = circum(p1, p2, p3); if (!k) throw new RangeError('collinear');
          const ang = (p) => Math.atan2(p[1] - k.c[1], p[0] - k.c[0]);
          const turn = (p2[0] - p1[0]) * (p3[1] - p2[1]) - (p2[1] - p1[1]) * (p3[0] - p2[0]);
          if (turn >= 0) { const a0 = ang(p1); arcOut(k.c, k.r, a0, upTo(a0, ang(p3))); } else { const a0 = ang(p3); arcOut(k.c, k.r, a0, upTo(a0, ang(p1))); }
          break;
        }
        case REC.POLYLINE: case REC.POLYGON: {
          const k = b.count(24), pts = b.pts(k).map((p) => xp(matrix, p));
          if (type === REC.POLYGON) push({ kind: 'polygon', pts, filled: fill }); else push({ kind: 'polyline', pts });
          break;
        }
        case REC.XLINE: case REC.RAY: { const a = b.p(), c = b.p(); push({ kind: type === REC.XLINE ? 'xline' : 'ray', a: xp(matrix, a), b: xp(matrix, c) }); break; }
        case REC.TEXT: case REC.TEXT2: {
          const pos = b.p(); b.p(); const dir = b.p(), len2 = b.i();
          const wide = type === REC.TEXT2, size = wide ? 2 : 1;
          if (len2 < 0 || (len2 + 1) * size > b.left()) throw new RangeError('text too long');
          const at = b.o; b.skip(pad4((len2 + 1) * size));
          let text = '';
          if (wide) for (let k = 0; k < len2; k++) text += String.fromCharCode(dv.getUint16(at + k * 2, true));
          else for (let k = 0; k < len2; k++) text += String.fromCharCode(dv.getUint8(at + k));
          const height = b.d(), widthFactor = b.d(), oblique = b.d();
          push({ kind: 'text', pos: xp(matrix, pos), height: height * scale(), rotation: Math.atan2(dir[1], dir[0]) + rotOf(), widthFactor, oblique, text });
          break;
        }
        case REC.MESH: {
          const rows = b.i(), cols = b.i();
          if (rows < 0 || cols < 0 || rows * cols * 24 > b.left()) throw new RangeError('mesh too large');
          const g = b.pts(rows * cols).map((p) => xp(matrix, p));
          for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
            if (c + 1 < cols) push({ kind: 'line', a: g[r * cols + c], b: g[r * cols + c + 1] });
            if (r + 1 < rows) push({ kind: 'line', a: g[r * cols + c], b: g[(r + 1) * cols + c] });
          }
          break;
        }
        case REC.SHELL: {
          const k = b.count(24), v = b.pts(k).map((p) => xp(matrix, p)), m = b.count(4), seen = new Set();
          const list = []; for (let j = 0; j < m; j++) list.push(b.i());
          for (let j = 0; j < list.length;) {
            const cnt = Math.abs(list[j++]); if (cnt > list.length - j) throw new RangeError('face too long');
            const f = list.slice(j, j + cnt); j += cnt;
            if (f.some((x) => x < 0 || x >= k)) continue;
            for (let q = 0; q < cnt; q++) {
              const a = f[q], c = f[(q + 1) % cnt]; if (a === c) continue;
              const key = a < c ? a + ':' + c : c + ':' + a;
              if (!seen.has(key)) { seen.add(key); push({ kind: 'line', a: v[a], b: v[c] }); }
            }
          }
          break;
        }
        default: res.skipped[type] = (res.skipped[type] || 0) + 1;
      }
    } catch (e) {
      res.skipped[type] = (res.skipped[type] || 0) + 1;
    }
  }
  if (o < n && !res.truncated) res.truncated = true;
  return res;
}
