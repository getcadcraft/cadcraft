/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — file-format writer. */
/**
 * wmf-write.js — a picture written as a Windows Metafile (.wmf) with the "placeable" Aldus header, from the public [MS-WMF] record layout. DOM-free.
 *
 *   writeWmf(pic) → { bytes, unitsPerInch, reduced }
 *
 * pic is emf-write.js's picture (millimeters, y down). There are no curves and no fonts here: curves are chords (tolerance 1/20 of the line
 * width or 0.01 mm, whichever is larger) and a text item must carry its letters as `outlines: [[x0, y0, x1, y1, …]]` (filled, non-zero).
 * Coordinates are 16-bit: units per inch are chosen so the longer side is near 30000 units (at most 14400 per inch). A picture longer than
 * 30000 inches cannot be held at one unit per inch and is written smaller: `reduced` is the factor (1 = true size).
 */
const LIMIT = 30000, MAX_PTS = 16000;

/** A Bezier as chords within `tol` of it, appended (without its first point) to `out` as flat x, y. */
export function chords(out, x0, y0, x1, y1, x2, y2, x3, y3, tol) {
  // Wang's bound: the chord error of n equal steps is at most 3·d/(4n²), d the larger second difference
  const d = Math.max(Math.hypot(x0 - 2 * x1 + x2, y0 - 2 * y1 + y2), Math.hypot(x1 - 2 * x2 + x3, y1 - 2 * y2 + y3));
  const n = Math.max(1, Math.min(4096, Math.ceil(Math.sqrt(0.75 * d / tol))));
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
    out.push(a * x0 + b * x1 + c * x2 + e * x3, a * y0 + b * y1 + c * y2 + e * y3);
  }
}

export function writeWmf(pic) {
  const long = Math.max(pic.width, pic.height, 1e-3);
  const fit = Math.floor(LIMIT * 25.4 / long);
  const inch = Math.max(1, Math.min(14400, fit));
  const reduced = fit >= 1 ? 1 : LIMIT * 25.4 / long;
  const k = inch / 25.4 * reduced;   // units per mm
  const X = (v) => Math.max(-32768, Math.min(32767, Math.round(v * k)));
  const W = Math.max(1, X(pic.width)), H = Math.max(1, X(pic.height));
  const colorRef = (hex) => { let h = String(hex || '#000000').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const v = parseInt(h.slice(0, 6), 16) || 0; return [(v >> 16 & 255) | (v & 0xff00), v & 255]; };   // two words

  const records = [];
  let maxRecord = 0, words = 0;
  const rec = (fn, params) => { const size = 3 + params.length; records.push([fn, params]); words += size; if (size > maxRecord) maxRecord = size; };

  rec(0x0103, [8]);                       // SETMAPMODE MM_ANISOTROPIC
  rec(0x020b, [0, 0]);                    // SETWINDOWORG (y, x)
  rec(0x020c, [H, W]);                    // SETWINDOWEXT (y, x)
  rec(0x0102, [1]);                       // SETBKMODE TRANSPARENT

  let objects = 0;
  const pens = new Map(), brushes = new Map();
  let selPen = null, selBrush = null, fillMode = 0;
  const select = (h) => rec(0x012d, [h]);
  const penObj = (key, style, width, col) => { let h = pens.get(key); if (h === undefined) { h = objects++; pens.set(key, h); rec(0x02fa, [style, width, 0, ...colorRef(col)]); } if (selPen !== h) { select(h); selPen = h; } };
  const pen = (col, width) => { const w = Math.min(32767, Math.max(1, Math.round(width * k))); penObj(col + '|' + w, 0, w, col); };
  const nullPen = () => penObj('null', 5, 0, '#000000');
  const brushObj = (key, style, col) => { let h = brushes.get(key); if (h === undefined) { h = objects++; brushes.set(key, h); rec(0x02fc, [style, ...colorRef(col), 0]); } if (selBrush !== h) { select(h); selBrush = h; } };
  const brush = (col) => brushObj(col, 0, col);
  const nullBrush = () => brushObj('null', 1, '#000000');

  const words16 = (pts) => pts.map(X);
  const polyline = (pts) => {   // flat mm; long runs in pieces that share their end point
    const q = words16(pts);
    for (let i = 0; i + 3 < q.length; i += (MAX_PTS - 1) * 2) { const part = q.slice(i, i + MAX_PTS * 2); rec(0x0325, [part.length / 2, ...part]); }
  };
  /** Loops (flat mm) filled together: POLYPOLYGON, so holes stay holes. */
  const polyPolygon = (loops, rule) => {
    const mode = rule === 'nonzero' ? 2 : 1;
    if (mode !== fillMode) { rec(0x0106, [mode]); fillMode = mode; }   // SETPOLYFILLMODE
    const qs = loops.filter((l) => l.length >= 6).map((l) => {
      let q = words16(l);
      if (q.length / 2 > MAX_PTS) { const step = Math.ceil(q.length / 2 / MAX_PTS), thin = []; for (let i = 0; i < q.length / 2; i += step) thin.push(q[i * 2], q[i * 2 + 1]); q = thin; }
      return q;
    });
    for (let i = 0; i < qs.length; i += 4000) {
      const group = qs.slice(i, i + 4000);
      const params = [group.length]; for (const q of group) params.push(q.length / 2); for (const q of group) for (const v of q) params.push(v);
      rec(0x0538, params);
    }
  };

  for (const it of pic.items) {
    if (it.k === 'stroke') {
      pen(it.color, it.width); nullBrush();
      const tol = Math.max(it.width / 20, 0.01);
      for (const p of it.paths) {
        if (!p.segs.length) continue;
        const pts = [p.start[0], p.start[1]];
        for (const s of p.segs) { if (s[0] === 'L') pts.push(s[1], s[2]); else chords(pts, pts[pts.length - 2], pts[pts.length - 1], s[1], s[2], s[3], s[4], s[5], s[6], tol); }
        polyline(pts);
      }
    } else if (it.k === 'circle') {
      pen(it.color, it.width); nullBrush();
      const tol = Math.max(it.width / 20, 0.01), step = 2 * Math.acos(Math.max(0, 1 - tol / Math.max(it.r, tol)));
      const n = Math.max(8, Math.min(8192, Math.ceil(2 * Math.PI / step / 4) * 4)), pts = [];   // a multiple of 4: the four extreme points are exact
      for (let i = 0; i <= n; i++) { const a = 2 * Math.PI * i / n; pts.push(it.cx + it.r * Math.cos(a), it.cy + it.r * Math.sin(a)); }
      polyline(pts);
    } else if (it.k === 'fill') {
      if (!it.loops.some((l) => l.length >= 6)) continue;
      nullPen(); brush(it.color); polyPolygon(it.loops, it.rule);
    } else if (it.k === 'text') {
      if (!it.outlines?.length) continue;
      nullPen(); brush(it.color); polyPolygon(it.outlines, 'nonzero');
    }
  }
  rec(0, []);

  const bytes = new Uint8Array(22 + 18 + words * 2), dv = new DataView(bytes.buffer);
  dv.setUint32(0, 0x9ac6cdd7, true);
  dv.setInt16(10, W, true); dv.setInt16(12, H, true);   // bounding box 0,0 – W,H
  dv.setUint16(14, inch, true);
  let sum = 0; for (let i = 0; i < 20; i += 2) sum ^= dv.getUint16(i, true);
  dv.setUint16(20, sum, true);
  let o = 22;
  dv.setUint16(o, 1, true); dv.setUint16(o + 2, 9, true); dv.setUint16(o + 4, 0x0300, true);
  dv.setUint32(o + 6, 9 + words, true); dv.setUint16(o + 10, objects, true); dv.setUint32(o + 12, maxRecord, true);
  o += 18;
  for (const [fn, params] of records) {
    dv.setUint32(o, 3 + params.length, true); dv.setUint16(o + 4, fn, true); o += 6;
    for (const v of params) { dv.setUint16(o, v & 0xffff, true); o += 2; }
  }
  return { bytes, unitsPerInch: inch, reduced };
}
