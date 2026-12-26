/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — drawing internals; nothing here is read by a person. */
/**
 * glgeom.js — the picture's lines and fills as numbers for the graphics card. No page, no WebGL: glpaint.js draws what this makes, and
 * the Node tests read it.
 *
 * WHY. A canvas strokes a path on the processor, every redraw: a sheet with 130,000 segments on screen took 145 ms a frame, and a pan
 * or a wheel zoom showed the last picture stretched instead. The card draws the same segments from memory it already holds in a
 * millisecond, so every frame of a pan or zoom can be the real picture.
 *
 * WHAT IS KEPT. A RECORD is 8 numbers (two RGBA32F texels of a texture; glpaint.js reads them in the vertex shader):
 *   a line        x1, y1, dx, dy            x1 lo, y1 lo, look, 0
 *   an arc        cx, cy, r, start angle    cx lo, cy lo, look, sweep (> 0, at most a quarter turn: a longer arc is cut in pieces)
 *   a fill's edge x1, y1, x2, y2            x1 lo, y1 lo, x2 lo, y2 lo  (every ring closed), and a second record: its ring's box
 *                 (x0, y0, x1, y1, rounded outward) — the shader adds an edge's share to the pixels on its right only as far as the
 *                 ring reaches (beyond it the ring's edges cancel), so a batch of many small rings costs the card their boxes, not
 *                 the batch's. A fill batch starts at an even record.
 * PRECISION. A point is kept as two 32-bit numbers, `hi` (the number rounded to 32 bits) and `lo` (what the rounding lost). The
 * shader takes the view's own point away from each part first ((hi − eye hi) + (lo − eye lo)), so what is on screen is right to a
 * fraction of a pixel however far the drawing is from its origin and however deep the zoom: a picture never has to be built again
 * around the view (view.js FAR_PX is for the canvas pictures only). An arc stays an arc (the shader measures the distance to the
 * circle), so it is round at any zoom.
 *
 * GeoPath stands in for Path2D in blockforms.js's RunList (moveTo, lineTo, arc: the calls RunList makes), so a picture is built by
 * the same code either way. packGeo lays the batches of one list (a picture or a block's form) end to end in PAGES (one texture
 * each) and gives each batch its place: `g` = { page, first, count, box, subs }. A long batch of lines is put in order along a
 * space-filling curve and cut into SUBs of SUB records with a box each, so a redraw zoomed in on a heavy block hands the card only
 * the parts near the screen.
 */

export const REC = 8;            // numbers per record
export const ROW = 1024;         // records per texture row (the texture is 2 · ROW texels wide)
export const PAGE_ROWS = 4096;   // rows per page at most (4.2 million records, 134 MB)
export const SUB = 256;          // records per sub-batch
export const SUB_FROM = 512;     // batches at least this long are sorted and cut into sub-batches
const TAU = Math.PI * 2, QUARTER = Math.PI / 2;

// ---- looks: colour × lineweight × alpha, one number each (a record names its look; glpaint.js keeps a table of them for the shader) ----
const lookIds = new Map();
/** Every look ever asked for: id → { color, lw (mm; below 0 = default), alpha }. */
export const looks = [];
export function lookId(color, lw, alpha) {
  const k = color + '|' + lw + '|' + alpha;
  let id = lookIds.get(k);
  if (id === undefined) { id = looks.length; looks.push({ color, lw, alpha }); lookIds.set(k, id); }
  return id;
}

/** The sweep of canvas arc(…, start, end, counterclockwise) → [start of the same arc going up in angle, sweep in 0…2π]. */
export function arcSweep(s, e, ccw = false) {
  let sw = ccw ? s - e : e - s;
  if (sw >= TAU) sw = TAU; else { sw %= TAU; if (sw < 0) sw += TAU; }
  return [ccw ? s - sw : s, sw];
}

/**
 * What RunList writes a batch into when the card draws it: the Path2D calls it makes, kept as records. `fill`: the batch is the
 * rings of a fill (each closed, edges only); else lines and arcs with the batch's `look`.
 */
export class GeoPath {
  constructor(fill = false) {
    this.fill = fill; this.look = 0;
    this.tags = null; this.aside = null; this.lys = null; this.spare = null;   // PERF.28: whose records these are (tag, setAside, apart)
    this.a = new Float32Array(REC * 16); this.n = 0;
    this.x = NaN; this.y = NaN; this.sx = NaN; this.sy = NaN;   // the current point, and where the ring began
    this.r0 = 0; this.bx0 = Infinity; this.by0 = Infinity; this.bx1 = -Infinity; this.by1 = -Infinity;   // a fill's open ring: its first record, its box
    this.x0 = Infinity; this.y0 = Infinity; this.x1 = -Infinity; this.y1 = -Infinity;
  }
  /** PERF.28: what is written from here on is layer `id`'s (0 … 65534; 65535: no layer's), so cutLayers can leave it out again. */
  tag(id) {
    if (this.fill) this.endRing();   // (the closing edge is the ring's before it)
    const t = this.tags ||= [];
    if (!t.length || t[t.length - 1] !== id) t.push(this.n, id);
  }
  /** The records written since there were `from` are not in the picture: layer `of` has drawn the same there (`group`: which one). */
  setAside(from, of, group) { const s = this.aside ||= []; for (let j = from; j < this.n; j++) s.push(j, of, group); }
  /** done(), tagged: `lys` (a record's layer, when there are several) and `spare` (the records left out of the picture, for cutLayers). */
  apart() {
    const t = this.tags, aside = this.aside, a = this.a, all = this.n;
    this.tags = this.aside = null;
    if (t.length === 2 && !aside) { if (!this.fill) this.n = dropTwins(a, all); return; }
    const lys = new Uint16Array(all), spare = { a: new Float32Array(0), n: 0, ly: [], of: [], group: [] };   // (one buffer: thousands of records are kept aside)
    for (let i = 0; i < t.length; i += 2) lys.fill(t[i + 1], t[i], i + 2 < t.length ? t[i + 2] : all);
    const keep = (j, of, group) => {
      const at = spare.n++ * REC;
      if (at + REC > spare.a.length) { const b = new Float32Array(Math.max(REC * 8, spare.a.length * 2)); b.set(spare.a); spare.a = b; }
      for (let k = 0; k < REC; k++) spare.a[at + k] = a[j * REC + k];
      spare.ly.push(lys[j]); spare.of.push(of); spare.group.push(group);
    };
    if (!this.fill) {
      let n = 0;
      for (let j = 0, k = 0; j < all; j++) {
        if (aside && aside[k] === j) { keep(j, aside[k + 1], aside[k + 2]); k += 3; continue; }
        if (n !== j) { a.copyWithin(n * REC, j * REC, (j + 1) * REC); lys[n] = lys[j]; }
        n++;
      }
      // a double of another layer's record is dropped as any double is, and kept aside: it shows when that layer goes
      const groups = new Map();
      this.n = dropTwins(a, n, lys, (j, k) => { if (!groups.has(k)) groups.set(k, ++twinGroups); keep(j, lys[k], groups.get(k)); });
    }
    this.lys = lys; this.spare = spare;
  }
  room() {
    if ((this.n + 2) * REC <= this.a.length) return;
    const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b;
  }
  grow(x, y) { if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y; }
  seg(x1, y1, x2, y2) {
    this.room();
    const a = this.a, i = this.n++ * REC, xh = Math.fround(x1), yh = Math.fround(y1);
    a[i] = xh; a[i + 1] = yh; a[i + 4] = x1 - xh; a[i + 5] = y1 - yh;
    if (this.fill) {   // both ends whole: an end two edges share is the same numbers in both; then room for the ring's box (endRing)
      const x2h = Math.fround(x2), y2h = Math.fround(y2);
      a[i + 2] = x2h; a[i + 3] = y2h; a[i + 6] = x2 - x2h; a[i + 7] = y2 - y2h;
      this.n++;
      if (x1 < this.bx0) this.bx0 = x1; if (x1 > this.bx1) this.bx1 = x1; if (y1 < this.by0) this.by0 = y1; if (y1 > this.by1) this.by1 = y1;
      if (x2 < this.bx0) this.bx0 = x2; if (x2 > this.bx1) this.bx1 = x2; if (y2 < this.by0) this.by0 = y2; if (y2 > this.by1) this.by1 = y2;
    } else if (x2 < x1 || (x2 === x1 && y2 < y1)) {   // a line is kept from its lesser end: the same line the other way round is the same record (dropTwins)
      const x2h = Math.fround(x2), y2h = Math.fround(y2);
      a[i] = x2h; a[i + 1] = y2h; a[i + 4] = x2 - x2h; a[i + 5] = y2 - y2h; a[i + 2] = x1 - x2; a[i + 3] = y1 - y2; a[i + 6] = this.look; a[i + 7] = 0;
    } else { a[i + 2] = x2 - x1; a[i + 3] = y2 - y1; a[i + 6] = this.look; a[i + 7] = 0; }
  }
  moveTo(x, y) {
    if (this.fill) this.endRing();
    this.x = this.sx = x; this.y = this.sy = y;
    if (this.fill) this.grow(x, y);
  }
  lineTo(x, y) {
    if (this.x !== this.x) { this.moveTo(x, y); return; }   // (no current point: as a canvas path, it begins here)
    if (this.fill) { if (x === this.x && y === this.y) return; }   // an edge of no length encloses nothing
    else { this.grow(this.x, this.y); }
    this.grow(x, y);
    this.seg(this.x, this.y, x, y);
    this.x = x; this.y = y;
  }
  /** A fill's ring is closed (a canvas fill closes each ring itself), and each of its edges told the ring's box. */
  endRing() {
    if (this.fill && this.x === this.x && (this.x !== this.sx || this.y !== this.sy)) this.seg(this.x, this.y, this.sx, this.sy);
    this.x = this.sx = NaN; this.y = this.sy = NaN;
    if (!this.fill || this.n === this.r0) return;
    const a = this.a, x0 = down32(this.bx0), y0 = down32(this.by0), x1 = up32(this.bx1), y1 = up32(this.by1);
    for (let i = (this.r0 + 1) * REC; i < this.n * REC; i += 2 * REC) { a[i] = x0; a[i + 1] = y0; a[i + 2] = x1; a[i + 3] = y1; a[i + 4] = a[i + 5] = a[i + 6] = a[i + 7] = 0; }
    this.r0 = this.n; this.bx0 = this.by0 = Infinity; this.bx1 = this.by1 = -Infinity;
  }
  /** As canvas arc(): from angle s to e round (cx, cy), going up in angle unless ccw. No line from the current point (RunList moves there first). */
  arc(cx, cy, r, s, e, ccw = false) {
    if (this.fill || !(r > 0)) return;
    const [a0, sw] = arcSweep(s, e, ccw);
    this.x = cx + r * Math.cos(e); this.y = cy + r * Math.sin(e);
    if (!(sw > 0)) return;
    this.grow(cx - r, cy - r); this.grow(cx + r, cy + r);
    const n = Math.max(1, Math.ceil(sw / QUARTER - 1e-9)), st = sw / n, xh = Math.fround(cx), yh = Math.fround(cy);
    for (let j = 0; j < n; j++) {
      this.room();
      const a = this.a, i = this.n++ * REC;
      let t = (a0 + j * st) % TAU; if (t > Math.PI) t -= TAU; else if (t < -Math.PI) t += TAU;   // a small angle keeps its digits in 32 bits
      a[i] = xh; a[i + 1] = yh; a[i + 2] = r; a[i + 3] = t; a[i + 4] = cx - xh; a[i + 5] = cy - yh; a[i + 6] = this.look; a[i + 7] = st;
    }
  }
  /** Nothing more comes: the last ring of a fill is closed, a line batch loses its doubles. → this */
  done() {
    if (this.fill) this.endRing();
    if (this.twinsAt !== this.n) {
      if (this.tags) this.apart(); else if (!this.fill) this.n = dropTwins(this.a, this.n);
      this.twinsAt = this.n;
    }
    return this;
  }
}

let twinTab = new Int32Array(64);
let twinGroups = 0x80000000;   // (above the numbers RunList gives its marks' groups)
/**
 * A line batch without its doubles. A canvas strokes a batch as one shape, so a line drawn twice (a frame over a frame: drawings
 * are full of them) is no heavier there than one drawn once; the card blends every record, and a doubled hairline would come out
 * bolder. Records that say again a line or arc piece the batch already has (GeoPath keeps a line from its lesser end, so either way
 * round) are dropped, the others keep their order. The same: every 32-bit number alike, the `lo` parts within a millionth of what
 * 32 bits tell apart (two frames worked out differently differ in the last digits). → how many are left.
 */
export function dropTwins(a, n, lys = null, other = null) {   // lys: a record's layer; other(j, k): j doubles record k of another one
  if (n < 2) return n;
  let cap = 64; while (cap < n * 2) cap <<= 1;
  if (twinTab.length < cap) twinTab = new Int32Array(cap);
  const tab = twinTab.fill(0, 0, cap), bits = new Int32Array(a.buffer, a.byteOffset, n * REC), mask = cap - 1;
  let m = 0;
  for (let j = 0; j < n; j++) {
    const i = j * REC;
    let h = Math.imul(bits[i], 0x9e3779b1) ^ Math.imul(bits[i + 1], 0x85ebca6b) ^ Math.imul(bits[i + 2], 0xc2b2ae35) ^ Math.imul(bits[i + 3], 0x27d4eb2f) ^ bits[i + 7];
    h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 7) & mask;
    let twin = false;
    for (let k = tab[h]; k; k = tab[h = (h + 1) & mask]) {
      const o = (k - 1) * REC;
      if (a[o] === a[i] && a[o + 1] === a[i + 1] && a[o + 2] === a[i + 2] && a[o + 3] === a[i + 3] && a[o + 6] === a[i + 6] && a[o + 7] === a[i + 7]
        && Math.abs(a[o + 4] - a[i + 4]) <= Math.abs(a[i]) * 1e-13 + 1e-30 && Math.abs(a[o + 5] - a[i + 5]) <= Math.abs(a[i + 1]) * 1e-13 + 1e-30) { twin = true; break; }
    }
    if (twin) { const k = tab[h] - 1; if (lys && lys[k] !== lys[j]) other(j, k); continue; }
    if (m !== j) { a.copyWithin(m * REC, i, i + REC); if (lys) lys[m] = lys[j]; }
    tab[h] = ++m;
  }
  return m;
}

/** v as a 32-bit number not above / not below it (a box kept in 32 bits must still hold what it boxes). */
const down32 = (v) => { const f = Math.fround(v); return f <= v ? f : Math.fround(f - Math.abs(f) * 1.2e-7 - 1e-37); };
const up32 = (v) => { const f = Math.fround(v); return f >= v ? f : Math.fround(f + Math.abs(f) * 1.2e-7 + 1e-37); };
const part = (v) => { v &= 0xffff; v = (v | (v << 8)) & 0x00ff00ff; v = (v | (v << 4)) & 0x0f0f0f0f; v = (v | (v << 2)) & 0x33333333; v = (v | (v << 1)) & 0x55555555; return v; };
/** The box of record i of `a` into b[k…k+3] (an arc piece: its two ends and the quarter points between them). */
function recBox(a, i, b, k) {
  let x0, y0, x1, y1;
  const x = a[i] + a[i + 4], y = a[i + 1] + a[i + 5];
  if (a[i + 7] > 0) {
    const r = a[i + 2], s = a[i + 3], e = s + a[i + 7];
    const xa = x + r * Math.cos(s), ya = y + r * Math.sin(s), xb = x + r * Math.cos(e), yb = y + r * Math.sin(e);
    x0 = Math.min(xa, xb); x1 = Math.max(xa, xb); y0 = Math.min(ya, yb); y1 = Math.max(ya, yb);
    for (let q = Math.ceil(s / QUARTER); q * QUARTER <= e; q++) {
      const m = ((q % 4) + 4) % 4;
      if (m === 0) x1 = x + r; else if (m === 1) y1 = y + r; else if (m === 2) x0 = x - r; else y0 = y - r;
    }
  } else {
    const xe = x + a[i + 2], ye = y + a[i + 3];
    x0 = Math.min(x, xe); x1 = Math.max(x, xe); y0 = Math.min(y, ye); y1 = Math.max(y, ye);
  }
  if (x0 < b[k]) b[k] = x0; if (y0 < b[k + 1]) b[k + 1] = y0; if (x1 > b[k + 2]) b[k + 2] = x1; if (y1 > b[k + 3]) b[k + 3] = y1;
}

/**
 * The batches of one list laid end to end in pages. `items`: [{ path: GeoPath }] in the order they are to lie; each gets
 * `g` = { page, first, count, box: [x0, y0, x1, y1], subs: Float32Array of a box per SUB records, or null } (null when it holds
 * nothing; a fill's count is two records an edge). → the pages [{ data: Float32Array (rows · ROW · REC), rows, n (records used) }].
 */
export function packGeo(items, { pageRows = PAGE_ROWS } = {}) {
  let left = 0;
  for (const it of items) left += it.path.done().n + (it.path.spare?.n || 0) + (it.path.fill ? 1 : 0);
  const pages = [];
  let cur = null;
  for (const it of items) {
    const p = it.path, n = p.n, spare = p.spare, ns = spare?.n || 0, all = n + ns;
    if (!all) { it.g = null; continue; }
    if (cur && p.fill && (cur.n & 1)) { cur.n++; left--; }   // a fill's edges are pairs of records: from an even one
    if (!cur || cur.n + all > cur.rows * ROW) {
      const rows = Math.max(Math.ceil(all / ROW), Math.min(pageRows, Math.ceil(left / ROW)));
      cur = { data: new Float32Array(rows * ROW * REC), rows, n: 0 };
      pages.push(cur);
    }
    const at = cur.n * REC, src = p.a;
    let subs = null;
    if (!p.fill && n >= SUB_FROM && n < 2097152) {
      // along a space-filling curve (the middles of the records, 16 bits a side over the batch's box), then a box per SUB of them
      const w = Math.max(p.x1 - p.x0, 1e-300), h = Math.max(p.y1 - p.y0, 1e-300), fx = 65535 / w, fy = 65535 / h;
      const keys = new Float64Array(n);
      for (let j = 0; j < n; j++) {
        const i = j * REC;
        let mx, my;
        if (src[i + 7] > 0) { const t = src[i + 3] + src[i + 7] / 2; mx = src[i] + src[i + 2] * Math.cos(t); my = src[i + 1] + src[i + 2] * Math.sin(t); }
        else { mx = src[i] + src[i + 2] / 2; my = src[i + 1] + src[i + 3] / 2; }
        const qx = Math.max(0, Math.min(65535, (mx - p.x0) * fx)) | 0, qy = Math.max(0, Math.min(65535, (my - p.y0) * fy)) | 0;
        keys[j] = ((part(qx) | (part(qy) << 1)) >>> 0) * 2097152 + j;
      }
      keys.sort();
      const ns = Math.ceil(n / SUB);
      subs = new Float32Array(ns * 4);
      for (let s = 0; s < ns; s++) { subs[s * 4] = subs[s * 4 + 1] = Infinity; subs[s * 4 + 2] = subs[s * 4 + 3] = -Infinity; }
      const dst = cur.data;
      if (p.lys) { cur.lys ||= new Uint16Array(cur.rows * ROW); for (let j = 0; j < n; j++) cur.lys[cur.n + j] = p.lys[keys[j] % 2097152]; }
      for (let j = 0; j < n; j++) {
        const i = (keys[j] % 2097152) * REC, o = at + j * REC;
        dst[o] = src[i]; dst[o + 1] = src[i + 1]; dst[o + 2] = src[i + 2]; dst[o + 3] = src[i + 3]; dst[o + 4] = src[i + 4]; dst[o + 5] = src[i + 5]; dst[o + 6] = src[i + 6]; dst[o + 7] = src[i + 7];
        recBox(dst, o, subs, ((j / SUB) | 0) * 4);
      }
    } else {
      cur.data.set(src.subarray(0, n * REC), at);
      if (p.lys) (cur.lys ||= new Uint16Array(cur.rows * ROW)).set(p.lys.subarray(0, n), cur.n);
    }
    it.g = { page: cur, first: cur.n, count: n, box: [p.x0, p.y0, p.x1, p.y1], subs };
    if (p.fill) it.g.fill = true;
    if (p.lys) {   // of several layers: the spare records stand after the batch's own, with whose they are and in whose place
      it.g.mixed = true; it.g.spare = ns;
      if (ns) {
        const o = cur.n + n;
        cur.data.set(spare.a.subarray(0, ns * REC), o * REC); cur.lys.set(spare.ly, o);
        (cur.of ||= new Uint16Array(cur.rows * ROW)).set(spare.of, o); (cur.group ||= new Uint32Array(cur.rows * ROW)).set(spare.group, o);
      }
    }
    cur.n += all; left -= all;
  }
  return pages;
}

/**
 * PERF.28: the batches of packGeo that hold several layers' records, without the layers `off` marks (off[id] = 1). → Map of the
 * batches that change → the batch as it is then (g: null when nothing is left). What stays is copied into pages of its own, in the
 * same order; a spare record comes in when the layer drawn in its place goes (the first of its group only).
 */
export function cutLayers(batches, off) {
  const out = new Map(), taken = new Set(), todo = [];
  let left = 0;
  for (const e of batches) {
    const g = e.g, { lys, of, group } = g.page, end = g.first + g.count, keep = [];
    for (let j = g.first; j < end; j++) if (!off[lys[j]]) keep.push(j);
    const own = keep.length;
    for (let j = end; j < end + g.spare; j++) if (!off[lys[j]] && off[of[j]] && !taken.has(group[j])) { taken.add(group[j]); keep.push(j); }
    if (own === g.count && keep.length === own) continue;
    todo.push({ e, keep }); left += keep.length + (g.fill ? 1 : 0);
  }
  let cur = null;
  for (const { e, keep } of todo) {
    const g = e.g, n = keep.length;
    if (!n) { out.set(e, { ...e, g: null }); continue; }
    if (cur && g.fill && (cur.n & 1)) { cur.n++; left--; }
    if (!cur || cur.n + n > cur.rows * ROW) {
      const rows = Math.max(Math.ceil(n / ROW), Math.min(PAGE_ROWS, Math.ceil(left / ROW)));
      cur = { data: new Float32Array(rows * ROW * REC), rows, n: 0 };
    }
    const src = g.page.data, dst = cur.data, box = [Infinity, Infinity, -Infinity, -Infinity];
    const subs = !g.fill && n >= SUB_FROM ? new Float32Array(Math.ceil(n / SUB) * 4) : null;
    if (subs) for (let s = 0; s < subs.length; s += 4) { subs[s] = subs[s + 1] = Infinity; subs[s + 2] = subs[s + 3] = -Infinity; }
    for (let j = 0; j < n; j++) {
      const i = keep[j] * REC, o = (cur.n + j) * REC;
      for (let k = 0; k < REC; k++) dst[o + k] = src[i + k];
      if (!g.fill) { recBox(dst, o, box, 0); if (subs) recBox(dst, o, subs, ((j / SUB) | 0) * 4); }
      else if (j & 1) {   // a fill's second record of an edge is its ring's box (endRing)
        box[0] = Math.min(box[0], dst[o]); box[1] = Math.min(box[1], dst[o + 1]); box[2] = Math.max(box[2], dst[o + 2]); box[3] = Math.max(box[3], dst[o + 3]);
      }
    }
    out.set(e, { ...e, g: { page: cur, first: cur.n, count: n, box, subs, ...(g.fill ? { fill: true } : {}) } });
    cur.n += n; left -= n;
  }
  return out;
}

/**
 * Boxes filed with a number each (the draw-order run a text is in), in a coarse grid: `hit(b, seq)` → the highest number below `seq`
 * of a filed box that touches b, or −1; `hits(b, seq, set)` → all of them, added to `set`. RunList asks it of everything it draws:
 * a line or fill over a text of an earlier run means that text has to be on the canvas before the card's picture of this run is
 * laid over it (glpaint.js).
 */
export class BoxIndex {
  // A cell holding more than SPLIT boxes becomes an 8 × 8 grid of its own (at most 4 levels): in a big drawing whose text sits in a
  // small part of its extents, nearly every box fell in one cell of the 64 × 64 grid and each query walked thousands of them (a
  // double-click in a sheet's view held the page for 7 s). The answers are the same: an overlap is still checked box by box.
  constructor(x0 = 0, y0 = 0, w = 1, h = 1, n = 64, depth = 0) {
    this.gx = x0; this.gy = y0; this.n = n; this.fw = n / Math.max(w, 1e-300); this.fh = n / Math.max(h, 1e-300);
    this.cw = Math.max(w, 1e-300) / n; this.ch = Math.max(h, 1e-300) / n; this.depth = depth;
    this.cells = new Array(n * n).fill(null);
    this.count = 0; this.minSeq = Infinity;
  }
  cell(v, o, f) { const c = Math.floor((v - o) * f); return c < 0 ? 0 : c >= this.n ? this.n - 1 : c; }
  add(b, seq) {
    if (!(b.x1 >= b.x0) || !(b.y1 >= b.y0)) return;
    this.file([b.x0, b.y0, b.x1, b.y1, seq]);
  }
  file(e) {
    const i0 = this.cell(e[0], this.gx, this.fw), i1 = this.cell(e[2], this.gx, this.fw), j0 = this.cell(e[1], this.gy, this.fh), j1 = this.cell(e[3], this.gy, this.fh);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * this.n + i, c = this.cells[k];
      if (c instanceof BoxIndex) { c.file(e); continue; }
      const list = c || (this.cells[k] = []);
      list.push(e);
      if (list.length > BoxIndex.SPLIT && this.depth < 4 && !list.wide) {
        const sub = new BoxIndex(this.gx + i * this.cw, this.gy + j * this.ch, this.cw, this.ch, 8, this.depth + 1);
        // boxes covering the whole cell would go into all 64 sub-cells: when nearly all are like that, splitting does not help.
        // Counted before the sub-grid is filled: filling it first let each of its cells try the same split, down to the last level
        if (sub.spread(list) > 32 * list.length) list.wide = true;
        else { for (const x of list) sub.file(x); this.cells[k] = sub; }
      }
    }
    this.count++; if (e[4] < this.minSeq) this.minSeq = e[4];
  }
  /** How many cells of this grid the boxes in `list` would go into, all told (a wide box counts once per cell). */
  spread(list) {
    let t = 0;
    for (const e of list) t += (this.cell(e[2], this.gx, this.fw) - this.cell(e[0], this.gx, this.fw) + 1) * (this.cell(e[3], this.gy, this.fh) - this.cell(e[1], this.gy, this.fh) + 1);
    return t;
  }
  hit(b, seq, best = -1) {
    if (!this.count || seq <= this.minSeq || !(b.x1 >= b.x0) || !(b.y1 >= b.y0)) return best;
    const i0 = this.cell(b.x0, this.gx, this.fw), i1 = this.cell(b.x1, this.gx, this.fw), j0 = this.cell(b.y0, this.gy, this.fh), j1 = this.cell(b.y1, this.gy, this.fh);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = this.cells[j * this.n + i];
      if (!c) continue;
      if (c instanceof BoxIndex) { best = c.hit(b, seq, best); if (best === seq - 1) return best; continue; }
      for (const e of c) if (e[4] < seq && e[4] > best && e[0] <= b.x1 && e[2] >= b.x0 && e[1] <= b.y1 && e[3] >= b.y0) { best = e[4]; if (best === seq - 1) return best; }
    }
    return best;
  }
  /** Every number below `seq` of a filed box that touches b, added to `set` (made when there is none yet) → set, or what was given. */
  hits(b, seq, set = null) {
    if (!this.count || seq <= this.minSeq || !(b.x1 >= b.x0) || !(b.y1 >= b.y0)) return set;
    const i0 = this.cell(b.x0, this.gx, this.fw), i1 = this.cell(b.x1, this.gx, this.fw), j0 = this.cell(b.y0, this.gy, this.fh), j1 = this.cell(b.y1, this.gy, this.fh);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = this.cells[j * this.n + i];
      if (!c) continue;
      if (c instanceof BoxIndex) { set = c.hits(b, seq, set); continue; }
      for (const e of c) if (e[4] < seq && e[0] <= b.x1 && e[2] >= b.x0 && e[1] <= b.y1 && e[3] >= b.y0 && !(set && set.has(e[4]))) (set ||= new Set()).add(e[4]);
    }
    return set;
  }
}
BoxIndex.SPLIT = 128;

// ---- what the painter works out per redraw (kept here so Node can test it) ----

/** The point of a list that matrix P (the list's kept coordinates → device px) puts at (sx, sy), as [x hi, y hi, x lo, y lo]. */
export function eyeOf(P, sx, sy, out = new Float32Array(4)) {
  const det = P[0] * P[3] - P[1] * P[2], u = sx - P[4], v = sy - P[5];
  const x = (P[3] * u - P[2] * v) / det, y = (P[0] * v - P[1] * u) / det;
  out[0] = x; out[1] = y; out[2] = x - out[0]; out[3] = y - out[1];
  return out;
}

/** Box b = [x0, y0, x1, y1] through P → its box on the canvas into o[0…3]. */
export function boxThroughP(b, P, o) {
  let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
  for (let i = 0; i < 4; i++) {
    const x = i & 1 ? b[2] : b[0], y = i & 2 ? b[3] : b[1], X = P[0] * x + P[2] * y + P[4], Y = P[1] * x + P[3] * y + P[5];
    if (X < X0) X0 = X; if (X > X1) X1 = X; if (Y < Y0) Y0 = Y; if (Y > Y1) Y1 = Y;
  }
  o[0] = X0; o[1] = Y0; o[2] = X1; o[3] = Y1;
  return o;
}

/**
 * The record ranges of batch `g` that may show inside `clip` (device px { x0, y0, x1, y1 }) through P, pushed onto `out` as
 * pairs (first record, count); neighbours are joined. → how many records.
 */
const tb = [0, 0, 0, 0], sb = [0, 0, 0, 0];
export function seenRanges(g, P, clip, out) {
  boxThroughP(g.box, P, tb);
  if (!(tb[2] >= clip.x0 && tb[0] <= clip.x1 && tb[3] >= clip.y0 && tb[1] <= clip.y1)) return 0;
  if (!g.subs || (tb[0] >= clip.x0 && tb[2] <= clip.x1 && tb[1] >= clip.y0 && tb[3] <= clip.y1)) {
    const m = out.length;
    if (m && out[m - 2] + out[m - 1] === g.first) out[m - 1] += g.count; else out.push(g.first, g.count);
    return g.count;
  }
  const s = g.subs;
  let n = 0;
  for (let i = 0, k = 0; k < g.count; i += 4, k += SUB) {
    sb[0] = s[i]; sb[1] = s[i + 1]; sb[2] = s[i + 2]; sb[3] = s[i + 3];
    boxThroughP(sb, P, tb);
    if (!(tb[2] >= clip.x0 && tb[0] <= clip.x1 && tb[3] >= clip.y0 && tb[1] <= clip.y1)) continue;
    const c = Math.min(SUB, g.count - k), first = g.first + k, m = out.length;
    if (m && out[m - 2] + out[m - 1] === first) out[m - 1] += c; else out.push(first, c);
    n += c;
  }
  return n;
}

/** '#rgb', '#rrggbb', 'rgb(…)' or 'rgba(…)' → [r, g, b, a] in 0…1, or null (the painter asks a canvas about any other spelling). */
export function cssRgb(c) {
  c = String(c).trim();
  if (c[0] === '#') {
    const h = c.length === 4 || c.length === 5 ? c.slice(1).split('').map((x) => x + x).join('') : c.slice(1);
    if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) return null;
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255, h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  const m = c.match(/^rgba?\(([^)]+)\)$/i);
  if (!m) return null;
  const v = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
  if (v.length < 3 || v.slice(0, 3).some((x) => !Number.isFinite(x))) return null;
  return [v[0] / 255, v[1] / 255, v[2] / 255, Number.isFinite(v[3]) ? v[3] : 1];
}

// ---- the shaders' arithmetic, in JavaScript (glpaint.js's GLSL does the same; the tests check it here) ----

/** How much of a pixel a stroke of half width hw covers when the pixel's middle is d from the stroke's middle line (both px). */
export function lineCover(hw, d) { return Math.max(0, Math.min(1, Math.min(hw, d + 0.5) + Math.min(hw, 0.5 - d))); }

const ramp = (u) => (u <= 0 ? 0 : u >= 1 ? u - 0.5 : 0.5 * u * u);
/**
 * What the edge (x1, y1) → (x2, y2) adds to the pixel whose middle is (px, py): the signed height of the edge inside the pixel's
 * row times how much of the pixel lies to the right of it. Summed over a ring's edges it is the ring's winding number weighted by
 * the area covered: the exact cover of the pixel (0 outside, ±1 inside, between on an edge). Pixels to the left of an edge get 0.
 */
export function edgeCover(x1, y1, x2, y2, px, py) {
  const ya = Math.min(y1, y2), yb = Math.max(y1, y2), s0 = Math.max(ya, py - 0.5), s1 = Math.min(yb, py + 0.5);
  if (!(s1 > s0)) return 0;
  const inv = (x2 - x1) / (y2 - y1), xa = x1 + (s0 - y1) * inv, xb = x1 + (s1 - y1) * inv;
  const u0 = px + 0.5 - Math.max(xa, xb), u1 = px + 0.5 - Math.min(xa, xb);
  const cov = u1 - u0 < 1e-4 ? Math.max(0, Math.min(1, 0.5 * (u0 + u1))) : (ramp(u1) - ramp(u0)) / (u1 - u0);
  return (y2 > y1 ? 1 : -1) * (s1 - s0) * cov;
}

/** Distance (px) from frame point (x, y) to a circle of radius R whose point at the frame's origin has its outward normal along +y. No cancellation for a huge R. */
export function arcDist(x, y, R) { return Math.abs(x * x + y * y + 2 * R * y) / (Math.hypot(x, y + R) + R); }
