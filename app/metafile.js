/* SPDX-License-Identifier: Apache-2.0 */
/**
 * metafile.js — Windows metafiles drawn by CadCraft itself (FX.613). No DOM: bin/test-cadcraft-ole-images.mjs runs it in Node.
 *
 * What a Word, Excel or Visio object cached as its picture is usually a metafile that DRAWS (lines, shapes, text, fills, now
 * and then a bitmap), not one bitmap. This reads the two formats from their published descriptions — [MS-WMF] (the 16-bit
 * metafile, with or without the "placeable" header) and [MS-EMF] (the enhanced one) — and turns the drawing records into a
 * list of plain items in the picture's own pixels (y down):
 *
 *   { t: 'poly', pts: [[x, y]…], closed, pen: { c: '#rrggbb', w } | null, fill: '#rrggbb' | null }
 *   { t: 'text', s, x, y, em (font size), ang (radians, counter-clockwise), c, ha: 'left'|'center'|'right', bold, italic,
 *     rx, ry (the record's own point), va: 'top'|'bottom'|'base', size, font (the face's name), ul, so, adv (the width the
 *     record gives the text), tclip }
 *   { t: 'grad', x0, y0, x1, y1, c0, c1, vert }   a rectangle shaded from one colour to another (GradientFill)
 *   any item may carry `clip`: [[left, top, right, bottom]…] the rectangles it is clipped to (IntersectClipRect, ExtSelectClipRgn)
 *   { t: 'img', x, y, w, h (destination), bmp: { mime, bytes, w, h } }
 *
 *   readMetafile(bytes)  → { kind, rect: { x0, y0, x1, y1 } (the picture's own extent), items, drawn, skipped: { name: n }, skippedCount }
 *                          or null when the bytes are not a metafile or it draws nothing we can show
 *   metafileParts(mf, corners, key, picture) → CadCraft entities for a frame: { entities, pictures, drawn, skippedCount }
 *                          (what Node and a page without a canvas draw; each names `picture`, the key of the picture below)
 *   paintMetafile(ctx, mf, { px, bitmapOf }) paints the items on a canvas as the program that made the metafile drew them:
 *                          white ground, its own colours, fonts by name (metafileFontFamily: the face, its metric twin, a
 *                          generic), text fitted to the width the record gives, clips and shading. Sharp at any zoom.
 *
 * What is handled: pens, brushes, fonts, the object table and stock objects, window / viewport and the fixed map modes, the
 * enhanced world transform, save / restore of the device context, paths (BeginPath … FillPath / StrokePath), lines, polylines,
 * polygons, poly-polygons, Béziers (flattened), rectangles, round rectangles, ellipses, arcs, pies, chords, text (ANSI and
 * Unicode, alignment, angle), opaque text boxes, bitmaps (StretchDIBits, BitBlt and the 16-bit equivalents), clips to
 * rectangles and rectangles shaded between two colours. A device whose pixels are not square is scaled on each axis. Everything
 * else (clips to a path, shaded triangles, patterned brushes, alpha, GDI+ only files …) is NOT drawn and is counted by name in
 * `skipped`: the caller says so and keeps the labelled frame when nothing at all could be drawn. Input is untrusted: sizes,
 * counts and offsets are checked before they are used.
 */
import { dibToBmp } from './ole.js';

const MAX_RECORDS = 400000, MAX_ITEMS = 20000, MAX_POINTS = 50000, MAX_BITMAPS = 24, MAX_BITMAP_BYTES = 48e6;
const FLAT_STEPS = 16;   // segments for each Bézier piece and per quarter of an ellipse

const EMF_NAMES = { 2: 'PolyBezier', 3: 'Polygon', 4: 'Polyline', 5: 'PolyBezierTo', 6: 'PolylineTo', 7: 'PolyPolyline', 8: 'PolyPolygon', 15: 'SetPixel', 28: 'SetMetaRgn', 29: 'ExcludeClipRect', 30: 'IntersectClipRect', 41: 'AngleArc', 42: 'Ellipse', 43: 'Rectangle', 44: 'RoundRect', 45: 'Arc', 46: 'Chord', 47: 'Pie', 55: 'ArcTo', 56: 'PolyDraw', 62: 'FillPath', 63: 'StrokeAndFillPath', 64: 'StrokePath', 65: 'FlattenPath', 66: 'WidenPath', 67: 'SelectClipPath', 70: 'GdiComment', 71: 'FillRgn', 72: 'FrameRgn', 73: 'InvertRgn', 74: 'PaintRgn', 75: 'ExtSelectClipRgn', 76: 'BitBlt', 77: 'StretchBlt', 78: 'MaskBlt', 79: 'PlgBlt', 80: 'SetDIBitsToDevice', 81: 'StretchDIBits', 83: 'ExtTextOutA', 84: 'ExtTextOutW', 85: 'PolyBezier16', 86: 'Polygon16', 87: 'Polyline16', 88: 'PolyBezierTo16', 89: 'PolylineTo16', 90: 'PolyPolyline16', 91: 'PolyPolygon16', 92: 'PolyDraw16', 93: 'CreateMonoBrush', 94: 'CreateDIBPatternBrush', 96: 'PolyTextOutA', 97: 'PolyTextOutW', 108: 'SmallTextOut', 114: 'AlphaBlend', 116: 'TransparentBlt', 118: 'GradientFill' };
const WMF_NAMES = { 0x0324: 'Polygon', 0x0325: 'Polyline', 0x0538: 'PolyPolygon', 0x041b: 'Rectangle', 0x061c: 'RoundRect', 0x0418: 'Ellipse', 0x0817: 'Arc', 0x081a: 'Pie', 0x0830: 'Chord', 0x0521: 'TextOut', 0x0a32: 'ExtTextOut', 0x0940: 'DibBitBlt', 0x0b41: 'DibStretchBlt', 0x0f43: 'StretchDib', 0x0d33: 'SetDibToDev', 0x0415: 'ExcludeClipRect', 0x0416: 'IntersectClipRect', 0x012c: 'SelectClipRegion', 0x0626: 'Escape', 0x0142: 'DibCreatePatternBrush', 0x01f9: 'CreatePatternBrush', 0x0228: 'FillRegion', 0x0419: 'FloodFill', 0x0548: 'ExtFloodFill', 0x041f: 'SetPixel', 0x012b: 'PaintRegion' };

const hex2 = (n) => (n & 255).toString(16).padStart(2, '0');
const rgb = (c) => '#' + hex2(c) + hex2(c >> 8) + hex2(c >> 16);   // a COLORREF is 0x00BBGGRR
const STOCK_BRUSH = { 0: '#ffffff', 1: '#c0c0c0', 2: '#808080', 3: '#404040', 4: '#000000', 5: null };
const finite = (...v) => v.every(Number.isFinite);

/** The device context a metafile draws through (kept as a stack for SaveDC / RestoreDC). */
function newDc() {
  return { mode: 1, wo: [0, 0], we: [1, 1], vo: [0, 0], ve: [1, 1], weSet: false, veSet: false, xf: [1, 0, 0, 1, 0, 0],
    pen: { c: '#000000', w: 1, none: false }, brush: '#ffffff', font: { em: 12, ang: 0, bold: false, italic: false },
    tc: '#000000', bc: '#ffffff', bk: 2, align: 0, fill: 1, cp: [0, 0], arcCw: false,
    clip: null };   // the clip region: null (none) or device rectangles [x0, y0, x1, y1] whose union shows (never changed in place: SaveDC keeps the same list)
}
const cloneDc = (d) => ({ ...d, wo: [...d.wo], we: [...d.we], vo: [...d.vo], ve: [...d.ve], xf: [...d.xf], pen: { ...d.pen }, font: { ...d.font }, cp: [...d.cp] });

/** Logical → device scale of the current map mode. `k`, `ky` are device pixels per millimetre across and down (a reference
 *  device's pixels need not be square: 1920 × 1080 px on 520 × 310 mm is 3.69 by 3.48). */
function scaleOf(dc, k, ky = k) {
  const m = dc.mode;
  const fixed = { 2: [0.1, -0.1], 3: [0.01, -0.01], 4: [0.254, -0.254], 5: [0.0254, -0.0254], 6: [25.4 / 1440, -25.4 / 1440] }[m];
  if (fixed) return [fixed[0] * k, fixed[1] * ky];
  if (m === 1) return [1, 1];
  const wx = dc.we[0] || 1, wy = dc.we[1] || 1;
  const vx = dc.veSet ? dc.ve[0] : Math.abs(wx), vy = dc.veSet ? dc.ve[1] : Math.abs(wy);
  return [vx / wx, vy / wy];
}

/** Both formats feed the same drawer. */
function newDrawer(k, ky = k) {
  const items = [], skipped = {}, objs = new Map(), stack = [];
  let dc = newDc(), path = null, bitmaps = 0, bitmapBytes = 0, skippedCount = 0, drawn = 0;
  let rect0 = null;   // the picture's rectangle: the window as the first drawing sees it
  const skip = (name) => { skipped[name] = (skipped[name] || 0) + 1; skippedCount++; };
  const dev = (x, y) => {
    const [sx, sy] = scaleOf(dc, k, ky);
    const w = dc.xf, X = w[0] * x + w[2] * y + w[4], Y = w[1] * x + w[3] * y + w[5];
    return [(X - dc.wo[0]) * sx + dc.vo[0], (Y - dc.wo[1]) * sy + dc.vo[1]];
  };
  const scaleY = () => Math.abs(scaleOf(dc, k, ky)[1] * Math.hypot(dc.xf[2], dc.xf[3]));
  const noteRect = () => {
    if (rect0 || !dc.weSet) return;
    const a = dev(dc.wo[0], dc.wo[1]), b = dev(dc.wo[0] + dc.we[0], dc.wo[1] + dc.we[1]);
    rect0 = { x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]) };
  };
  const push = (it) => {
    if (items.length >= MAX_ITEMS) { skip('too many items'); return; }   // i18n-ignore: skip-reason key of a diagnostic map; only counts reach the report
    if (dc.clip) { if (!dc.clip.length) return; it.clip = dc.clip; }   // drawn where nothing shows: not an item; else the item carries its clip (paintMetafile)
    noteRect(); items.push(it); drawn++;
  };
  const penOf = () => (dc.pen.none ? null : { c: dc.pen.c, w: Math.max(0, dc.pen.w * Math.abs(scaleOf(dc, k, ky)[0])) });
  // ---- the clip region (rectangles only: what spreadsheets, documents and charts use round each cell and text box) ----
  const boxOf = (l, t, r, b) => { const p = dev(l, t), q = dev(r, b); return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]; };
  const cut = (a, c) => { const o = [Math.max(a[0], c[0]), Math.max(a[1], c[1]), Math.min(a[2], c[2]), Math.min(a[3], c[3])]; return o[2] > o[0] && o[3] > o[1] ? o : null; };
  /** IntersectClipRect: only what is inside the logical rectangle still shows. */
  const clipRect = (l, t, r, b) => {
    const box = boxOf(l, t, r, b);
    if (!box.every(Number.isFinite)) return;
    dc.clip = dc.clip ? dc.clip.map((c) => cut(c, box)).filter(Boolean) : (box[2] > box[0] && box[3] > box[1] ? [box] : []);
  };
  /** SelectClipRgn / ExtSelectClipRgn: `rects` in device units (null: no clip), `mode` 1 and, 5 copy (the others are not read). */
  const clipRegion = (rects, mode) => {
    if (mode === 5) { dc.clip = rects ? rects.slice(0, 256) : null; return true; }
    if (mode === 1 && rects) { dc.clip = dc.clip ? dc.clip.flatMap((c) => rects.map((q) => cut(c, q)).filter(Boolean)).slice(0, 256) : rects.slice(0, 256); return true; }
    return false;
  };
  /** Draw a logical polygon / polyline through the pen and the brush. */
  const shape = (pts, closed, { fill = true, stroke = true } = {}) => {
    if (pts.length < 2 || pts.length > MAX_POINTS) return;
    const dv = pts.map(([x, y]) => dev(x, y));
    if (!dv.every((p) => finite(p[0], p[1]))) return;
    push({ t: 'poly', pts: dv, closed, pen: stroke ? penOf() : null, fill: fill && closed ? dc.brush : null, ...(dc.fill === 2 ? { wind: true } : {}) });
  };
  /** GradientFill over a logical rectangle: colour `c0` at its left (or top, `vert`) edge to `c1` at the other. */
  const gradient = (l, t, r, b, c0, c1, vert) => {
    const box = boxOf(l, t, r, b);
    if (!box.every(Number.isFinite) || !(box[2] > box[0]) || !(box[3] > box[1])) return;
    const flip = vert ? dev(l, t)[1] > dev(r, b)[1] : dev(l, t)[0] > dev(r, b)[0];
    push({ t: 'grad', x0: box[0], y0: box[1], x1: box[2], y1: box[3], c0: flip ? c1 : c0, c1: flip ? c0 : c1, vert: !!vert });
  };
  /** Several rings filled together (a poly-polygon), each also stroked. */
  const rings = (list, closed, { stroke = true } = {}) => {
    const dvp = list.filter((r) => r.length > 1 && r.length <= MAX_POINTS).map((r) => r.map(([x, y]) => dev(x, y))).filter((r) => r.every((q) => finite(q[0], q[1])));
    if (!dvp.length) return;
    if (!closed || dvp.length === 1) { for (const r of dvp) push({ t: 'poly', pts: r, closed, pen: stroke ? penOf() : null, fill: closed ? dc.brush : null }); return; }
    push({ t: 'poly', pts: dvp[0], rings: dvp.slice(1), closed: true, pen: stroke ? penOf() : null, fill: dc.brush, ...(dc.fill === 2 ? { wind: true } : {}) });
  };
  const bez = (p0, c1, c2, p3, out) => {
    for (let i = 1; i <= FLAT_STEPS; i++) {
      const t = i / FLAT_STEPS, u = 1 - t;
      out.push([u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1]]);
    }
  };
  const bezier = (start, pts) => {
    const out = [start];
    for (let i = 0; i + 2 < pts.length; i += 3) bez(out[out.length - 1], pts[i], pts[i + 1], pts[i + 2], out);
    return out;
  };
  const ellipsePts = (l, t, r, b, a0 = 0, a1 = Math.PI * 2) => {
    const cx = (l + r) / 2, cy = (t + b) / 2, rx = Math.abs(r - l) / 2, ry = Math.abs(b - t) / 2;
    let sweep = a1 - a0;
    if (sweep <= 0) sweep += Math.PI * 2;
    const n = Math.max(4, Math.ceil(FLAT_STEPS * 4 * sweep / (Math.PI * 2)));
    const o = [];
    for (let i = 0; i <= n; i++) { const a = a0 + sweep * i / n; o.push([cx + rx * Math.cos(a), cy - ry * Math.sin(a)]); }
    return { pts: o, cx, cy };
  };
  const angleTo = (l, t, r, b, x, y) => { const cx = (l + r) / 2, cy = (t + b) / 2, rx = Math.abs(r - l) / 2 || 1, ry = Math.abs(b - t) / 2 || 1; return Math.atan2(-(y - cy) / ry, (x - cx) / rx); };
  const roundRect = (l, t, r, b, cw, ch) => {
    const rx = Math.min(Math.abs(cw) / 2, Math.abs(r - l) / 2), ry = Math.min(Math.abs(ch) / 2, Math.abs(b - t) / 2);
    const x0 = Math.min(l, r), x1 = Math.max(l, r), y0 = Math.min(t, b), y1 = Math.max(t, b), o = [];
    const arc = (cx, cy, a) => { for (let i = 0; i <= 6; i++) { const q = a + Math.PI / 2 * i / 6; o.push([cx + rx * Math.cos(q), cy - ry * Math.sin(q)]); } };
    arc(x1 - rx, y0 + ry, 0); arc(x0 + rx, y0 + ry, Math.PI / 2); arc(x0 + rx, y1 - ry, Math.PI); arc(x1 - rx, y1 - ry, Math.PI * 1.5);
    return o;
  };
  const arcShape = (kind, l, t, r, b, sx, sy, ex, ey) => {
    let a0 = angleTo(l, t, r, b, sx, sy), a1 = angleTo(l, t, r, b, ex, ey);
    if (dc.arcCw) [a0, a1] = [a1, a0];
    const { pts, cx, cy } = ellipsePts(l, t, r, b, a0, a1);
    if (kind === 'arc') shape(pts, false, { fill: false });
    else if (kind === 'chord') shape(pts, true);
    else shape([[cx, cy], ...pts], true);
  };
  const text = (s, x, y, o = {}) => {
    s = String(s || '').replace(/\0.*$/s, '');
    if (!s.trim()) return;
    const f = dc.font, em = f.em * scaleY(), al = dc.align;
    if (!(em > 0) || !Number.isFinite(em)) return;
    const [dx, dy] = dev(x, y);
    const ang = f.ang;
    // the reference point is the top, the bottom or the baseline of the text cell: move it to the baseline
    const v = al & 24, down = v === 24 ? 0 : v === 8 ? -0.21 * em : 0.9 * em;
    const bx = dx + Math.sin(ang) * down, by = dy + Math.cos(ang) * down;
    if (o.rect && dc.bk === 2) {   // an opaque text box (ETO_OPAQUE)
      const [l, t, r, b] = o.rect, p = [dev(l, t), dev(r, t), dev(r, b), dev(l, b)];
      if (p.every((q) => finite(q[0], q[1]))) push({ t: 'poly', pts: p, closed: true, pen: null, fill: dc.bc });
    }
    // x, y, em: the baseline and the size as metafileParts wants them (a guess at the font's ascent). paintMetafile asks the font itself:
    // it gets the reference point as the record gave it (rx, ry: `va` says which line of the text cell it is on), the font's height
    // (`size`: of the cell when `cell`, else of the letters), its name, and how wide the record's own spacing makes the text (`adv`).
    const sxy = scaleOf(dc, k, ky), kx = Math.abs(sxy[0] * Math.hypot(dc.xf[0], dc.xf[1]));
    const raw = (f.raw || f.em) * scaleY(), adv = o.adv > 0 && Number.isFinite(o.adv * kx) ? o.adv * kx : 0;
    let tclip = null;
    if (o.clipRect) { const b = boxOf(...o.clipRect); if (b.every(Number.isFinite) && b[2] > b[0] && b[3] > b[1]) tclip = b; }
    push({ t: 'text', s, x: bx, y: by, em, ang, c: dc.tc, ha: (al & 6) === 6 ? 'center' : (al & 6) === 2 ? 'right' : 'left', bold: f.bold, italic: f.italic,
      rx: dx, ry: dy, va: v === 24 ? 'base' : v === 8 ? 'bottom' : 'top', size: raw, ...(f.cell ? { cell: true } : {}), ...(f.name ? { font: f.name } : {}),
      ...(f.ul ? { ul: true } : {}), ...(f.so ? { so: true } : {}), ...(adv ? { adv } : {}), ...(tclip ? { tclip } : {}) });
  };
  const image = (info, destX, destY, destW, destH) => {
    if (!info || bitmaps >= MAX_BITMAPS) { skip('bitmap (too many)'); return; }   // i18n-ignore: skip-reason key of a diagnostic map; only counts reach the report
    bitmapBytes += info.bytes.length;
    if (bitmapBytes > MAX_BITMAP_BYTES) { skip('bitmap (too big)'); return; }   // i18n-ignore: skip-reason key of a diagnostic map; only counts reach the report
    bitmaps++;
    const a = dev(destX, destY), b = dev(destX + destW, destY + destH);
    if (![...a, ...b].every(Number.isFinite)) return;
    push({ t: 'img', x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]), flipX: b[0] < a[0], flipY: b[1] < a[1], bmp: info });
  };
  return {
    items, skipped, objs, skip, shape, rings, text, image, ellipsePts, roundRect, arcShape, bezier, noteRect, angleTo, clipRect, clipRegion, gradient,
    get dc() { return dc; }, set dc(v) { dc = v; }, get path() { return path; }, set path(v) { path = v; },
    save() { stack.push(cloneDc(dc)); }, restore(n) { let c = n < 0 ? -n : 1; if (n > 0) c = stack.length - n + 1; while (c-- > 0 && stack.length) dc = stack.pop(); },
    dev, pen: penOf, k,
    result() { return { items, skipped, skippedCount, drawn, rect0 }; },
  };
}

// ------------------------------------------------------------------------------------------------------------- EMF

const EMF_PEN_STYLE_NULL = 5;
/** [MS-EMF] → items. */
function readEmf(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 88 || dv.getUint32(0, true) !== 1 || dv.getUint32(40, true) !== 0x464d4520) return null;
  const hdrSize = dv.getUint32(4, true);
  const devW = dv.getInt32(72, true), mmW = dv.getInt32(80, true), devH = dv.getInt32(76, true), mmH = dv.getInt32(84, true);
  const k = devW > 0 && mmW > 0 ? devW / mmW : 3.7795;   // device pixels per millimetre of the reference device, across
  const ky = devH > 0 && mmH > 0 ? devH / mmH : k;       // and down: its pixels need not be square (the frame below is in millimetres)
  const frame = [dv.getInt32(24, true), dv.getInt32(28, true), dv.getInt32(32, true), dv.getInt32(36, true)];   // 0.01 mm
  const bounds = [dv.getInt32(8, true), dv.getInt32(12, true), dv.getInt32(16, true), dv.getInt32(20, true)];
  const D = newDrawer(k, ky);
  const i32 = (p) => dv.getInt32(p, true), u32 = (p) => dv.getUint32(p, true), f32 = (p) => dv.getFloat32(p, true);
  const pts32 = (p, n) => { const o = []; for (let i = 0; i < n; i++) o.push([i32(p + 8 * i), i32(p + 8 * i + 4)]); return o; };
  const pts16 = (p, n) => { const o = []; for (let i = 0; i < n; i++) o.push([dv.getInt16(p + 4 * i, true), dv.getInt16(p + 4 * i + 2, true)]); return o; };
  const stockPen = (n) => (n === 6 ? { c: '#ffffff', w: 0, none: false } : n === 7 ? { c: '#000000', w: 0, none: false } : n === 8 ? { c: '#000000', w: 0, none: true } : null);
  const fontOf = (p) => {   // a LOGFONTW at p
    const h = i32(p), esc = i32(p + 8), weight = i32(p + 16);
    let name = '';
    for (let i = 0; i < 32 && p + 28 + 2 * i + 2 <= b.length; i++) { const c = dv.getUint16(p + 28 + 2 * i, true); if (!c) break; name += String.fromCharCode(c); }
    return { h, ang: esc / 10 * Math.PI / 180, bold: weight >= 600, italic: !!b[p + 20], ul: !!b[p + 21], so: !!b[p + 22], name };
  };
  const wideText = (p, size, wide) => {
    const n = u32(p + 44), off = u32(p + 48), opt = u32(p + 52), offDx = u32(p + 72);
    const len = wide ? n * 2 : n;
    if (n > 20000 || off < 8 || off + len > size) return null;
    const bytes = b.subarray(p0 + off, p0 + off + len);
    const s = wide ? new TextDecoder('utf-16le').decode(bytes) : new TextDecoder('windows-1252').decode(bytes);
    // the record's own spacing (one advance a character; with ETO_PDY a pair, across then down): how wide the program that made the
    // picture laid the text out, in logical units
    let adv = 0;
    const step = opt & 0x2000 ? 8 : 4;
    if (offDx >= 76 && offDx + step * n <= size) for (let i = 0; i < n; i++) adv += i32(p + offDx + step * i);
    return { s, x: i32(p + 36), y: i32(p + 40), opt, rect: [i32(p + 56), i32(p + 60), i32(p + 64), i32(p + 68)], adv: adv > 0 ? adv : 0 };
  };
  let p0 = 0;
  const dibAt = (p, offBmi, cbBmi, offBits, cbBits, size) => {
    if (!cbBmi || !cbBits || offBmi + cbBmi > size || offBits + cbBits > size) return null;
    const info = b.subarray(p + offBmi, p + offBmi + cbBmi), bits = b.subarray(p + offBits, p + offBits + cbBits);
    const dib = new Uint8Array(info.length + bits.length);
    dib.set(info); dib.set(bits, info.length);
    const bmp = dibToBmp(dib);
    if (bmp) new DataView(bmp.bytes.buffer).setUint32(10, 14 + info.length, true);
    return bmp;
  };
  let p = 0, n = 0, ended = false;
  while (p + 8 <= b.length && n++ < MAX_RECORDS) {
    const type = u32(p), size = u32(p + 4);
    if (size < 8 || size % 4 || p + size > b.length) return null;
    p0 = p;
    const d = D.dc;
    try {
      switch (type) {
        case 1: break;
        case 14: ended = true; break;
        case 9: d.we = [i32(p + 8) || 1, i32(p + 12) || 1]; d.weSet = true; break;
        case 10: d.wo = [i32(p + 8), i32(p + 12)]; break;
        case 11: d.ve = [i32(p + 8) || 1, i32(p + 12) || 1]; d.veSet = true; break;
        case 12: d.vo = [i32(p + 8), i32(p + 12)]; break;
        case 17: d.mode = u32(p + 8); break;
        case 18: d.bk = u32(p + 8); break;
        case 19: d.fill = u32(p + 8); break;
        case 22: d.align = u32(p + 8); break;
        case 24: d.tc = rgb(u32(p + 8)); break;
        case 25: d.bc = rgb(u32(p + 8)); break;
        case 57: D.dc.arcCw = u32(p + 8) === 2; break;
        case 27: d.cp = [i32(p + 8), i32(p + 12)]; D.path?.flush(); break;
        case 33: D.save(); break;
        case 34: D.restore(i32(p + 8)); break;
        case 35: if (size >= 32) d.xf = [f32(p + 8), f32(p + 12), f32(p + 16), f32(p + 20), f32(p + 24), f32(p + 28)]; break;
        case 36: {
          const m = [f32(p + 8), f32(p + 12), f32(p + 16), f32(p + 20), f32(p + 24), f32(p + 28)], mode = u32(p + 32), o = d.xf;
          const mul = (a, c) => [a[0] * c[0] + a[1] * c[2], a[0] * c[1] + a[1] * c[3], a[2] * c[0] + a[3] * c[2], a[2] * c[1] + a[3] * c[3], a[4] * c[0] + a[5] * c[2] + c[4], a[4] * c[1] + a[5] * c[3] + c[5]];
          if (mode === 1) d.xf = [1, 0, 0, 1, 0, 0]; else if (mode === 2) d.xf = mul(m, o); else if (mode === 3) d.xf = mul(o, m); else if (mode === 4) d.xf = m;
          break;
        }
        case 38: { const ih = u32(p + 8), style = u32(p + 12) & 15; D.objs.set(ih, { pen: { c: rgb(u32(p + 24)), w: Math.abs(i32(p + 16)), none: style === EMF_PEN_STYLE_NULL } }); break; }
        case 95: { const ih = u32(p + 8), style = u32(p + 28) & 15; D.objs.set(ih, { pen: { c: rgb(u32(p + 40)), w: u32(p + 32), none: style === EMF_PEN_STYLE_NULL } }); break; }
        case 39: {
          const ih = u32(p + 8), style = u32(p + 12), c = rgb(u32(p + 16));
          D.objs.set(ih, { brush: style === 1 ? null : style === 0 || style === 2 ? c : undefined, brushStyle: style });
          break;
        }
        case 82: { const ih = u32(p + 8); if (size >= 12 + 28 + 64) D.objs.set(ih, { font: fontOf(p + 12) }); break; }
        case 37: {
          const h = u32(p + 8);
          if (h & 0x80000000) {
            const s = h & 0x7fffffff;
            if (s <= 5) d.brush = STOCK_BRUSH[s]; else { const pn = stockPen(s); if (pn) d.pen = pn; }
          } else {
            const o = D.objs.get(h);
            if (o?.pen) d.pen = { ...o.pen };
            else if (o && 'brush' in o) { if (o.brush === undefined) { D.skip('patterned brush'); d.brush = null; } else d.brush = o.brush; }   // i18n-ignore: skip-reason key of a diagnostic map; only counts reach the report
            else if (o?.font) d.font = { em: Math.abs(o.font.h) * (o.font.h > 0 ? 0.8 : 1) || 12, ang: o.font.ang, bold: o.font.bold, italic: o.font.italic,
              raw: Math.abs(o.font.h) || 12, cell: o.font.h > 0, name: o.font.name, ul: o.font.ul, so: o.font.so };
          }
          break;
        }
        case 40: D.objs.delete(u32(p + 8)); break;
        case 54: { const to = [i32(p + 8), i32(p + 12)]; if (D.path) { (D.path.cur ||= [d.cp]).push(to); } else D.shape([d.cp, to], false, { fill: false }); d.cp = to; break; }
        case 6: case 89: { const cnt = u32(p + 24), pts = (type === 6 ? pts32 : pts16)(p + 28, cnt); if (28 + cnt * (type === 6 ? 8 : 4) > size) break; if (D.path) (D.path.cur ||= [d.cp]).push(...pts); else D.shape([d.cp, ...pts], false, { fill: false }); if (pts.length) d.cp = pts[pts.length - 1]; break; }
        case 4: case 87: case 3: case 86: case 2: case 85: {
          const w = type === 4 || type === 3 || type === 2, cnt = u32(p + 24);
          if (28 + cnt * (w ? 8 : 4) > size) break;
          const pts = (w ? pts32 : pts16)(p + 28, cnt);
          const kind = type === 4 || type === 87 ? 'line' : type === 3 || type === 86 ? 'gon' : 'bez';
          if (D.path) { const c = (D.path.cur ||= []); if (kind === 'bez') c.push(...D.bezier(pts[0], pts.slice(1))); else c.push(...pts); if (kind === 'gon') D.path.closeLast(); }
          else if (kind === 'line') D.shape(pts, false, { fill: false });
          else if (kind === 'gon') D.shape(pts, true);
          else if (pts.length) D.shape(D.bezier(pts[0], pts.slice(1)), false, { fill: false });
          break;
        }
        case 5: case 88: { const cnt = u32(p + 24), w = type === 5; if (28 + cnt * (w ? 8 : 4) > size) break; const pts = (w ? pts32 : pts16)(p + 28, cnt); const c = D.bezier(d.cp, pts); if (D.path) (D.path.cur ||= [d.cp]).push(...c.slice(1)); else D.shape(c, false, { fill: false }); if (pts.length) d.cp = pts[pts.length - 1]; break; }
        case 7: case 90: case 8: case 91: {
          const w = type === 7 || type === 8, closed = type === 8 || type === 91, np = u32(p + 24), tot = u32(p + 28);
          if (np > 20000 || tot > MAX_POINTS || 32 + np * 4 + tot * (w ? 8 : 4) > size) break;
          const pts = (w ? pts32 : pts16)(p + 32 + np * 4, tot);
          let at = 0;
          const rings = [];
          for (let i = 0; i < np; i++) { const c = u32(p + 32 + 4 * i); rings.push(pts.slice(at, at + c)); at += c; }
          if (D.path) { for (const r of rings) D.path.rings.push({ pts: r, closed }); }
          else D.rings(rings, closed);
          break;
        }
        case 43: case 42: case 44: case 45: case 46: case 47: {
          const [l, t, r, bt] = [i32(p + 8), i32(p + 12), i32(p + 16), i32(p + 20)];
          const sub = type === 43 ? 'rect' : type === 42 ? 'ell' : type === 44 ? 'rr' : type === 45 ? 'arc' : type === 46 ? 'chord' : 'pie';
          let pts, closed = true, fill = true;
          if (sub === 'rect') pts = [[l, t], [r, t], [r, bt], [l, bt]];
          else if (sub === 'ell') pts = D.ellipsePts(l, t, r, bt).pts.slice(0, -1);
          else if (sub === 'rr') pts = D.roundRect(l, t, r, bt, i32(p + 24), i32(p + 28));
          else {
            const a0 = D.angleTo(l, t, r, bt, i32(p + 24), i32(p + 28)), a1 = D.angleTo(l, t, r, bt, i32(p + 32), i32(p + 36));
            const e = D.ellipsePts(l, t, r, bt, d.arcCw ? a1 : a0, d.arcCw ? a0 : a1);
            pts = sub === 'pie' ? [[e.cx, e.cy], ...e.pts] : e.pts; closed = sub !== 'arc'; fill = sub !== 'arc';
          }
          if (D.path) { (D.path.cur ||= []).push(...pts); if (closed) D.path.closeLast(); } else D.shape(pts, closed, { fill });
          break;
        }
        case 59: D.path = { rings: [], cur: null, closeLast() { if (this.cur?.length) { this.rings.push({ pts: this.cur, closed: true }); this.cur = null; } }, flush() { if (this.cur?.length > 1) { this.rings.push({ pts: this.cur, closed: false }); } this.cur = null; } }; break;
        case 61: D.path?.closeLast(); break;
        case 60: D.path?.flush(); break;
        case 62: case 63: case 64: {
          const pa = D.path;
          if (pa) {
            pa.flush();
            // MW.1326: a filled path's figures fill together (a figure inside another is a hole), not one by one
            if (type !== 64 && pa.rings.length > 1 && (type === 62 || pa.rings.every((r) => r.closed))) D.rings(pa.rings.map((r) => r.pts), true, { stroke: type !== 62 });
            else for (const r of pa.rings) if (r.pts.length > 1) D.shape(r.pts, r.closed || type === 62, { fill: type !== 64, stroke: type !== 62 });
            D.path = null;
          }
          break;
        }
        case 68: D.path = null; break;
        case 83: case 84: {
          const t = wideText(p, size, type === 84);
          if (t) { const ref = d.align & 1 ? d.cp : [t.x, t.y]; D.text(t.s, ref[0], ref[1], { ...(t.opt & 2 ? { rect: t.rect } : {}), ...(t.opt & 4 ? { clipRect: t.rect } : {}), adv: t.adv }); }
          break;
        }
        case 30: if (size >= 24) D.clipRect(i32(p + 8), i32(p + 12), i32(p + 16), i32(p + 20)); break;   // IntersectClipRect
        case 75: {   // ExtSelectClipRgn: no data = no clip; else a region as its rectangles, in device units
          const cb = u32(p + 8), mode = u32(p + 12);
          let rects = null;
          if (cb >= 32 && 16 + cb <= size) {
            const n = u32(p + 16 + 8), at = p + 16 + u32(p + 16);
            if (u32(p + 16 + 4) !== 1 || n > 4096 || at + 16 * n > p + size) { D.skip('ExtSelectClipRgn (clipping)'); break; }
            rects = [];
            for (let i = 0; i < n; i++) { const q = at + 16 * i, r4 = [i32(q), i32(q + 4), i32(q + 8), i32(q + 12)]; if (r4[2] > r4[0] && r4[3] > r4[1]) rects.push(r4); }
          }
          if (!D.clipRegion(rects, mode)) D.skip('ExtSelectClipRgn (clipping)');
          break;
        }
        case 118: {   // GradientFill: rectangles shaded left to right (mode 0) or top to bottom (1); triangles are not drawn
          const nv = u32(p + 24), nt = u32(p + 28), mode = u32(p + 32);
          if (mode > 1 || nv > 4096 || nt > 4096 || 36 + 16 * nv + 8 * nt > size) { D.skip('GradientFill'); break; }
          const vtx = (i) => { const q = p + 36 + 16 * i; return { x: i32(q), y: i32(q + 4), c: '#' + hex2(dv.getUint16(q + 8, true) >> 8) + hex2(dv.getUint16(q + 10, true) >> 8) + hex2(dv.getUint16(q + 12, true) >> 8) }; };
          for (let i = 0; i < nt; i++) {
            const q = p + 36 + 16 * nv + 8 * i, ia = u32(q), ib = u32(q + 4);
            if (ia >= nv || ib >= nv) continue;
            const a = vtx(ia), c = vtx(ib);
            D.gradient(a.x, a.y, c.x, c.y, a.c, c.c, mode === 1);
          }
          break;
        }
        case 108: {   // SmallTextOut
          const x = i32(p + 8), y = i32(p + 12), cc = u32(p + 16), fu = u32(p + 20), at = (fu & 0x100 ? 36 : 52), small = !!(fu & 0x200);
          if (cc > 20000 || at + cc * (small ? 1 : 2) > size) break;
          const bytes = b.subarray(p + at, p + at + cc * (small ? 1 : 2));
          D.text(new TextDecoder(small ? 'windows-1252' : 'utf-16le').decode(bytes), x, y);
          break;
        }
        case 81: case 80: {   // StretchDIBits (81) / SetDIBitsToDevice (80)
          if (size < 80) break;
          const bmp = dibAt(p, u32(p + 48), u32(p + 52), u32(p + 56), u32(p + 60), size);
          if (type === 81) D.image(bmp, i32(p + 24), i32(p + 28), i32(p + 72), i32(p + 76));
          else D.image(bmp, i32(p + 24), i32(p + 28), i32(p + 40), i32(p + 44));
          break;
        }
        case 76: case 77: {   // BitBlt / StretchBlt
          if (size < 100) break;
          const bmp = dibAt(p, u32(p + 84), u32(p + 88), u32(p + 92), u32(p + 96), size);
          if (bmp) D.image(bmp, i32(p + 24), i32(p + 28), i32(p + 32), i32(p + 36));
          else if (u32(p + 40) === 0xf00021 && d.brush) D.shape([[i32(p + 24), i32(p + 28)], [i32(p + 24) + i32(p + 32), i32(p + 28)], [i32(p + 24) + i32(p + 32), i32(p + 28) + i32(p + 36)], [i32(p + 24), i32(p + 28) + i32(p + 36)]], true, { stroke: false });
          else D.skip(EMF_NAMES[type] + ' without a bitmap');   // i18n-ignore: skip-reason key of a diagnostic map; only counts reach the report
          break;
        }
        // records with no drawing effect we need
        case 13: case 20: case 21: case 48: case 58: case 98: case 115: case 70: case 31: case 32: case 29: case 67: case 28: case 100: case 101: case 102: case 103: case 104: case 105: case 106: case 107: case 109: case 110: case 111: case 112: case 113: case 119: case 120: case 121: case 122:
          if ([29, 67, 28].includes(type)) D.skip(EMF_NAMES[type] + ' (clipping)');   // (IntersectClipRect and ExtSelectClipRgn are read above)
          break;
        default: D.skip(EMF_NAMES[type] || ('record ' + type));
      }
    } catch (err) { D.skip('damaged record ' + type); }   // i18n-ignore: skip-reason key of a diagnostic map; only counts reach the report
    p += size;
    if (ended) break;
  }
  if (!ended) return null;
  const r = D.result();
  // the picture's rectangle: the reference device's frame, else the drawing's own bounds
  let rect = null;
  const fx = (v) => v / 100 * k, fy = (v) => v / 100 * ky;
  if (frame[2] > frame[0] && frame[3] > frame[1]) rect = { x0: fx(frame[0]), y0: fy(frame[1]), x1: fx(frame[2]), y1: fy(frame[3]) };
  else if (bounds[2] > bounds[0] && bounds[3] > bounds[1]) rect = { x0: bounds[0], y0: bounds[1], x1: bounds[2] + 1, y1: bounds[3] + 1 };
  return { kind: 'emf', ...r, rect: rect || r.rect0, hdrSize };
}

// ------------------------------------------------------------------------------------------------------------- WMF

/** [MS-WMF] → items. */
function readWmf(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let p = 0, bbox = null;
  if (dv.getUint32(0, true) === 0x9ac6cdd7) { if (b.length < 40) return null; bbox = [dv.getInt16(6, true), dv.getInt16(8, true), dv.getInt16(10, true), dv.getInt16(12, true)]; p = 22; }
  if (p + 18 > b.length || ![1, 2].includes(dv.getUint16(p, true)) || dv.getUint16(p + 2, true) !== 9) return null;
  p += 18;
  const D = newDrawer(3.7795);
  const i16 = (o) => dv.getInt16(o, true), u16 = (o) => dv.getUint16(o, true), u32 = (o) => dv.getUint32(o, true);
  const objs = []; const slot = () => { let i = 0; while (objs[i] !== undefined) i++; return i; };
  let ended = false, n = 0;
  const colorAt = (o) => rgb(u32(o));
  const ansi = (o, len) => new TextDecoder('windows-1252').decode(b.subarray(o, o + len));
  const dibAt = (o, end) => { const dib = b.subarray(o, end); return dib.length > 40 ? dibToBmp(dib) : null; };
  while (p + 6 <= b.length && n++ < MAX_RECORDS) {
    const size = u32(p) * 2, fn = u16(p + 4);
    if (size < 6 || p + size > b.length) return null;
    const d = D.dc, q = p + 6;   // parameters
    const pointsAt = (o, cnt) => { const out = []; for (let i = 0; i < cnt; i++) out.push([i16(o + 4 * i), i16(o + 4 * i + 2)]); return out; };
    try {
      switch (fn) {
        case 0: ended = true; break;
        case 0x0103: d.mode = u16(q); break;
        case 0x0102: d.bk = u16(q); break;
        case 0x0106: d.fill = u16(q); break;
        case 0x012e: d.align = u16(q); break;
        case 0x0209: d.tc = colorAt(q); break;
        case 0x0201: d.bc = colorAt(q); break;
        case 0x020b: d.wo = [i16(q + 2), i16(q)]; break;
        case 0x020c: d.we = [i16(q + 2) || 1, i16(q) || 1]; d.weSet = true; break;
        case 0x020d: d.vo = [i16(q + 2), i16(q)]; break;
        case 0x020e: d.ve = [i16(q + 2) || 1, i16(q) || 1]; d.veSet = true; break;
        case 0x001e: D.save(); break;
        case 0x0127: D.restore(i16(q)); break;
        case 0x0214: d.cp = [i16(q + 2), i16(q)]; break;
        case 0x0213: { const to = [i16(q + 2), i16(q)]; D.shape([d.cp, to], false, { fill: false }); d.cp = to; break; }
        case 0x02fa: { const st = u16(q) & 15; objs[slot()] = { pen: { c: colorAt(q + 6), w: Math.abs(i16(q + 2)), none: st === 5 } }; break; }
        case 0x02fc: { const st = u16(q); objs[slot()] = { brush: st === 1 ? null : st === 0 || st === 2 ? colorAt(q + 2) : undefined }; break; }
        case 0x02fb: {
          if (size < 6 + 18) break;
          const h = i16(q), esc = i16(q + 4), weight = i16(q + 8);
          const face = ansi(q + 18, Math.max(0, Math.min(32, p + size - q - 18))).replace(/\0.*$/s, '');
          objs[slot()] = { font: { em: Math.abs(h) * (h > 0 ? 0.8 : 1) || 12, ang: esc / 10 * Math.PI / 180, bold: weight >= 600, italic: !!b[q + 10],
            raw: Math.abs(h) || 12, cell: h > 0, name: face, ul: !!b[q + 11], so: !!b[q + 12] } };
          break;
        }
        case 0x00f7: case 0x0142: case 0x01f9: objs[slot()] = { brush: undefined, other: true }; break;
        case 0x012d: {
          const o = objs[u16(q)];
          if (!o) break;
          if (o.pen) d.pen = { ...o.pen };
          else if ('brush' in o && !o.other) { if (o.brush === undefined) { D.skip('patterned brush'); d.brush = null; } else d.brush = o.brush; }   // i18n-ignore: skip-reason key of a diagnostic map; only counts reach the report
          else if (o.font) d.font = { ...o.font };
          break;
        }
        case 0x01f0: objs[u16(q)] = undefined; break;
        case 0x0325: case 0x0324: { const cnt = u16(q); if (q + 2 + cnt * 4 > p + size) break; const pts = pointsAt(q + 2, cnt); D.shape(pts, fn === 0x0324, fn === 0x0324 ? {} : { fill: false }); break; }
        case 0x0538: {
          const np = u16(q), counts = []; for (let i = 0; i < np; i++) counts.push(u16(q + 2 + 2 * i));
          let at = q + 2 + 2 * np; const rings = [];
          for (const c of counts) { if (at + c * 4 > p + size) break; rings.push(pointsAt(at, c)); at += c * 4; }
          D.rings(rings, true);
          break;
        }
        case 0x041b: case 0x0418: {
          const bt = i16(q), r = i16(q + 2), t = i16(q + 4), l = i16(q + 6);
          D.shape(fn === 0x041b ? [[l, t], [r, t], [r, bt], [l, bt]] : D.ellipsePts(l, t, r, bt).pts.slice(0, -1), true);
          break;
        }
        case 0x061c: { const bt = i16(q + 4), r = i16(q + 6), t = i16(q + 8), l = i16(q + 10); D.shape(D.roundRect(l, t, r, bt, i16(q + 2), i16(q)), true); break; }
        case 0x0817: case 0x081a: case 0x0830: {
          const ey = i16(q), ex = i16(q + 2), sy = i16(q + 4), sx = i16(q + 6), bt = i16(q + 8), r = i16(q + 10), t = i16(q + 12), l = i16(q + 14);
          D.arcShape(fn === 0x0817 ? 'arc' : fn === 0x081a ? 'pie' : 'chord', l, t, r, bt, sx, sy, ex, ey);
          break;
        }
        case 0x0521: {   // TextOut: length, string (padded to an even size), y, x
          const len = u16(q), at = q + 2, pad = len + (len & 1);
          if (at + pad + 4 > p + size) break;
          D.text(ansi(at, len), i16(at + pad + 2), i16(at + pad));
          break;
        }
        case 0x0a32: {   // ExtTextOut: y, x, length, options, [rect], string, dx
          const y = i16(q), x = i16(q + 2), len = u16(q + 4), opt = u16(q + 6);
          let at = q + 8, rect = null;
          if (opt & 6) { rect = [i16(at), i16(at + 2), i16(at + 4), i16(at + 6)]; at += 8; }
          if (at + len > p + size) break;
          let adv = 0;
          const dxAt = at + len + (len & 1);   // the spacing follows the string (padded to an even size), one 16-bit advance a character
          if (dxAt + 2 * len <= p + size) for (let i = 0; i < len; i++) adv += i16(dxAt + 2 * i);
          D.text(ansi(at, len), x, y, { ...(opt & 2 && rect ? { rect } : {}), ...(opt & 4 && rect ? { clipRect: rect } : {}), adv: adv > 0 ? adv : 0 });
          break;
        }
        case 0x0f43: { if (size < 28 + 40) break; D.image(dibAt(p + 28, p + size), i16(p + 26), i16(p + 24), i16(p + 22), i16(p + 20)); break; }
        case 0x0b41: { if (size < 26 + 40) break; D.image(dibAt(p + 26, p + size), i16(p + 24), i16(p + 22), i16(p + 20), i16(p + 18)); break; }
        case 0x0940: {
          if (size <= 22 + 40) {   // no bitmap: a raster operation on a rectangle (rop, ySrc, xSrc, reserved, h, w, yDest, xDest): spreadsheets fill cells with the brush so
            const rop = u32(p + 6), h = i16(p + 16), w = i16(p + 18), y = i16(p + 20), x = i16(p + 22);
            const fill = rop === 0xf00021 ? d.brush : rop === 0x000042 ? rgb(0) : rop === 0xff0062 ? rgb(0xffffff) : undefined;
            if (fill === undefined) { D.skip('DibBitBlt without a bitmap'); break; }   // i18n-ignore: skip-reason key of a diagnostic map; only counts reach the report
            if (fill && w && h) { const keep = d.brush; d.brush = fill; D.shape([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true, { stroke: false }); d.brush = keep; }
            break;
          } D.image(dibAt(p + 22, p + size), i16(p + 20), i16(p + 18), i16(p + 16), i16(p + 14)); break; }   // i18n-ignore: skip-reason key of a diagnostic map; only counts reach the report
        case 0x0d33: { if (size < 24 + 40) break; D.image(dibAt(p + 24, p + size), i16(p + 22), i16(p + 20), i16(p + 18), i16(p + 16)); break; }
        case 0x0104: case 0x0107: case 0x0035: case 0x0234: case 0x0626: case 0x0410: case 0x0412: case 0x0211: case 0x020f: case 0x0105: case 0x0231: case 0x0108: case 0x020a: case 0x0149:
          break;
        case 0x0416: D.clipRect(i16(q + 6), i16(q + 4), i16(q + 2), i16(q)); break;   // IntersectClipRect: bottom, right, top, left
        case 0x06ff: objs[slot()] = { region: true, other: true }; break;   // CreateRegion: takes its place in the object table (its shape is not read)
        case 0x012c: { const o = objs[u16(q)]; if (o && o.region) D.skip('SelectClipRegion (clipping)'); else D.clipRegion(null, 5); break; }   // i18n-ignore: skip-reason key. With no region there (spreadsheets select 0 to reset the clip): the whole page
        case 0x0415: D.skip((WMF_NAMES[fn] || 'clip') + ' (clipping)'); break;
        default: D.skip(WMF_NAMES[fn] || ('record 0x' + fn.toString(16)));
      }
    } catch (err) { D.skip('damaged record 0x' + fn.toString(16)); }   // i18n-ignore: skip-reason key of a diagnostic map; only counts reach the report
    p += size;
    if (ended) break;
  }
  if (!ended) return null;
  const r = D.result();
  let rect = r.rect0;
  if (!rect && bbox && bbox[2] !== bbox[0] && bbox[3] !== bbox[1]) rect = { x0: Math.min(bbox[0], bbox[2]), y0: Math.min(bbox[1], bbox[3]), x1: Math.max(bbox[0], bbox[2]), y1: Math.max(bbox[1], bbox[3]) };
  return { kind: 'wmf', ...r, rect };
}

/** A metafile (WMF, with or without the placeable header, or EMF) → what it draws, or null. */
export function readMetafile(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (b.length < 24 || b.length > 64 * 1024 * 1024) return null;
  let mf = null;
  try { mf = readEmf(b) || readWmf(b); } catch (err) { return null; }
  if (!mf || !mf.items.length) return null;
  let rect = mf.rect;
  if (!rect || !(rect.x1 - rect.x0 > 1e-9) || !(rect.y1 - rect.y0 > 1e-9) || !finite(rect.x0, rect.y0, rect.x1, rect.y1)) {
    // no usable picture rectangle: the bounds of what was drawn
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const grow = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
    for (const it of mf.items) { if (it.t === 'poly') for (const [x, y] of it.pts) grow(x, y); else if (it.t === 'img') { grow(it.x, it.y); grow(it.x + it.w, it.y + it.h); } else if (it.t === 'grad') { grow(it.x0, it.y0); grow(it.x1, it.y1); } else grow(it.x, it.y); }
    if (!(x1 - x0 > 1e-9 && y1 - y0 > 1e-9)) return null;
    rect = { x0, y0, x1, y1 };
  }
  return { kind: mf.kind, rect, items: mf.items, drawn: mf.drawn, skipped: mf.skipped, skippedCount: mf.skippedCount };
}

/** A stable short name for a bitmap kept from a metafile. */
function bitmapKey(key, i, bmp) {
  let h = 0x811c9dc5;
  for (let j = 0; j < bmp.bytes.length; j += Math.max(1, bmp.bytes.length >> 12)) h = Math.imul(h ^ bmp.bytes[j], 0x01000193);
  return `${key}-${i}-${(h >>> 0).toString(16)}.bmp`;   // i18n-ignore: a file name of an extracted picture
}

/**
 * The drawing as CadCraft entities that fill a frame: `corners` = [upper left, upper right, lower right, lower left] in
 * the block's coordinates. Every entity carries `mf: true` (the OLE frame is still the object; these only show it).
 * → { entities, pictures: [{ key, name, bytes, mime, w, h }], drawn, skippedCount, skipped }
 */
export function metafileParts(mf, corners, key = 'mf', picture = '') {
  const [ul, ur, lr, ll] = corners;
  const r = mf.rect, rw = r.x1 - r.x0, rh = r.y1 - r.y0;
  const ex = { x: lr.x - ll.x, y: lr.y - ll.y }, ey = { x: ul.x - ll.x, y: ul.y - ll.y };
  const sx = Math.hypot(ex.x, ex.y) / rw, sy = Math.hypot(ey.x, ey.y) / rh;
  const W = (x, y) => { const u = (x - r.x0) / rw, v = 1 - (y - r.y0) / rh; return { x: ll.x + u * ex.x + v * ey.x, y: ll.y + u * ex.y + v * ey.y }; };
  const entities = [], pictures = [];
  const base = { layer: '0', mf: true, ...(picture ? { mfp: picture } : {}) };   // mfp: the picture that shows the whole metafile where a page can paint it (walk.js leaves these out then)
  const flat = (pts) => pts.flatMap(([x, y]) => { const w = W(x, y); return [w.x, w.y]; });
  let i = 0;
  for (const it of mf.items) {
    if (it.t === 'poly') {
      if (it.fill) entities.push({ type: 'hatch', ...base, color: it.fill, solid: true, pattern: '', loops: [flat(it.pts), ...(it.rings || []).map(flat)] });
      if (it.pen) {
        const w = it.pen.w * (sx + sy) / 2, line = (pts, closed) => ({ type: 'poly', ...base, color: it.pen.c, closed, ...(w > 0 && it.pen.w > 1.2 ? { w } : {}), pts: pts.map(([x, y]) => ({ ...W(x, y), b: 0 })) });
        entities.push(line(it.pts, it.closed));
        for (const ring of it.rings || []) entities.push(line(ring, true));
      }
    } else if (it.t === 'text') {
      const a = W(it.x, it.y), d = W(it.x + Math.cos(it.ang), it.y - Math.sin(it.ang));
      const rot = Math.atan2(d.y - a.y, d.x - a.x);
      const h = it.em * 0.72 * sy;
      entities.push({ type: 'text', ...base, color: it.c, x: a.x, y: a.y, h, rot: (rot + 2 * Math.PI) % (2 * Math.PI), s: it.s, ha: it.ha, va: 'baseline', ...(Math.abs(sx / sy - 1) > 0.02 ? { wf: sx / sy } : {}) });
    } else if (it.t === 'img') {
      const name = bitmapKey(key, i++, it.bmp);
      pictures.push({ key: name, name, bytes: it.bmp.bytes, mime: it.bmp.mime, w: it.bmp.w, h: it.bmp.h });
      const a = W(it.x, it.y + it.h), b2 = W(it.x + it.w, it.y + it.h), c = W(it.x, it.y);   // lower-left, lower-right, upper-left
      const fx = it.flipX ? -1 : 1, fy = it.flipY ? -1 : 1;
      // the picture's own lower-left pixel and its two steps; a mirrored destination starts at the opposite edge
      const pic = { file: name, x: a.x + (fx < 0 ? b2.x - a.x : 0) + (fy < 0 ? c.x - a.x : 0), y: a.y + (fx < 0 ? b2.y - a.y : 0) + (fy < 0 ? c.y - a.y : 0),
        ux: fx * (b2.x - a.x) / it.bmp.w, uy: fx * (b2.y - a.y) / it.bmp.w, vx: fy * (c.x - a.x) / it.bmp.h, vy: fy * (c.y - a.y) / it.bmp.h, w: it.bmp.w, h: it.bmp.h };
      const ps = [a, b2, W(it.x + it.w, it.y), c];
      entities.push({ type: 'poly', ...base, color: 0, closed: true, pts: ps.map((q) => ({ x: q.x, y: q.y, b: 0 })), pic, mfpic: true });
    } else if (it.t === 'grad') {   // entities have no shading of this kind: the colour halfway
      const mid = '#' + [1, 3, 5].map((o) => hex2(Math.round((parseInt(it.c0.slice(o, o + 2), 16) + parseInt(it.c1.slice(o, o + 2), 16)) / 2))).join('');
      entities.push({ type: 'hatch', ...base, color: mid, solid: true, pattern: '', loops: [flat([[it.x0, it.y0], [it.x1, it.y0], [it.x1, it.y1], [it.x0, it.y1]])] });
    }
  }
  return { entities, pictures, drawn: mf.drawn, skippedCount: mf.skippedCount, skipped: mf.skipped };
}

// ------------------------------------------------------------------------------------------------ the picture itself
// What a metafile draws, painted as its own picture: every item in the file's order with its own colours, its fonts (by name;
// the browser's fallback when the machine does not have one), its clip and its shading, on white — the way the program that
// made it and other CAD programs show an embedded object. It is what pictures.js draws for an OLE object that cached a
// metafile, at any zoom (the items are replayed, so text and lines stay sharp), and what it makes a bitmap from for a plot.

const SERIF = /times|georgia|cambria|garamond|palatino|book antiqua|bookman|century|minion|serif(?!.*sans)/i, MONO = /courier|consolas|lucida console|monospace|fixedsys|terminal|menlo|monaco/i;
/** A CSS font family for a metafile's font name: the font itself, a metric-compatible stand-in where one is known, a generic one. */
export function metafileFontFamily(name) {
  const n = String(name || '').replace(/["'\\;{}<>]/g, '').trim().slice(0, 64);
  const generic = MONO.test(n) ? 'monospace' : SERIF.test(n) ? 'serif' : 'sans-serif';
  // i18n-ignore: font family names
  const twin = { calibri: 'Carlito', cambria: 'Caladea', arial: 'Liberation Sans', 'times new roman': 'Liberation Serif', 'courier new': 'Liberation Mono' }[n.toLowerCase()];
  // i18n-ignore: font family names (CSS)
  return (n ? '"' + n + '", ' : '') + (twin ? '"' + twin + '", ' : '') + (generic === 'sans-serif' ? 'Arial, Helvetica, ' : '') + generic;
}

const fontMetrics = new Map();   // font string at 100 px → { asc, desc } in em (the canvas's own numbers for that font)
function metricsOf(ctx, face) {
  let m = fontMetrics.get(face);
  if (m) return m;
  m = { asc: 0.9, desc: 0.22 };
  try {
    ctx.font = face.replace('SIZE', '100px');
    const t = ctx.measureText('Hg');
    if (t && t.fontBoundingBoxAscent > 0) m = { asc: t.fontBoundingBoxAscent / 100, desc: Math.max(0, t.fontBoundingBoxDescent || 0) / 100 };
  } catch { /* a canvas without text metrics: the usual proportions */ }
  if (fontMetrics.size > 256) fontMetrics.clear();
  fontMetrics.set(face, m);
  return m;
}

/**
 * Paint a metafile on a 2D canvas context. The caller has set the transform so that the picture's rectangle `mf.rect` (in the
 * metafile's own device pixels, y down) lies where the picture goes. opts: `px` = canvas pixels per metafile pixel (hairlines
 * are kept at least `minLine` canvas pixels wide, default 0.7), `bitmapOf(bmp)` → something drawImage takes for a bitmap inside
 * the metafile, or null while it is not ready, `background` (default white; '' for none).
 * → { texts, bitmapsWaiting }
 */
export function paintMetafile(ctx, mf, { px = 1, minLine = 0.7, bitmapOf = null, background = '#ffffff' } = {}) {
  const r = mf.rect, out = { texts: 0, bitmapsWaiting: 0 };
  const k = px > 0 && Number.isFinite(px) ? px : 1;
  ctx.save();
  ctx.beginPath(); ctx.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); ctx.clip();
  ctx.globalAlpha = 1; ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
  if (ctx.setLineDash) ctx.setLineDash([]);
  if (background) { ctx.fillStyle = background; ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); }
  let cur = null, clipped = false;
  const setClip = (c) => {
    if (c === cur) return;
    if (clipped) { ctx.restore(); clipped = false; }
    cur = c;
    if (!c) return;
    ctx.save(); ctx.beginPath();
    for (const q of c) ctx.rect(q[0], q[1], q[2] - q[0], q[3] - q[1]);
    ctx.clip(); clipped = true;
  };
  const ring = (pts, closed, o) => { ctx.moveTo(pts[0][0] + o, pts[0][1] + o); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + o, pts[i][1] + o); if (closed) ctx.closePath(); };
  for (const it of mf.items) {
    setClip(it.clip || null);
    if (it.t === 'poly') {
      if (it.fill) {
        ctx.beginPath(); ring(it.pts, true, 0);
        for (const g of it.rings || []) ring(g, true, 0);
        ctx.fillStyle = it.fill; ctx.fill(it.wind ? 'nonzero' : 'evenodd');
      }
      if (it.pen) {
        // a pen one pixel wide (or "as thin as the device draws") colours the pixels its points name: their middles are half a pixel on
        const thin = !(it.pen.w > 1.5), o = thin ? 0.5 : 0;
        ctx.beginPath(); ring(it.pts, it.closed, o);
        for (const g of it.rings || []) ring(g, true, o);
        ctx.strokeStyle = it.pen.c; ctx.lineWidth = Math.max(it.pen.w, 1, minLine / k); ctx.stroke();
      }
    } else if (it.t === 'grad') {
      const g = it.vert ? ctx.createLinearGradient(0, it.y0, 0, it.y1) : ctx.createLinearGradient(it.x0, 0, it.x1, 0);
      g.addColorStop(0, it.c0); g.addColorStop(1, it.c1);
      ctx.fillStyle = g; ctx.fillRect(it.x0, it.y0, it.x1 - it.x0, it.y1 - it.y0);
    } else if (it.t === 'text') {
      const size = it.size > 0 ? it.size : it.em;
      if (!(size > 0)) continue;
      const face = (it.italic ? 'italic ' : '') + (it.bold ? 'bold ' : '') + 'SIZE ' + metafileFontFamily(it.font);
      const m = metricsOf(ctx, face);
      const em = it.cell ? size / Math.max(0.5, m.asc + m.desc) : size;   // a cell height is the font's whole line; else the letters' own size
      ctx.save();
      if (it.tclip) { ctx.beginPath(); ctx.rect(it.tclip[0], it.tclip[1], it.tclip[2] - it.tclip[0], it.tclip[3] - it.tclip[1]); ctx.clip(); }
      ctx.translate(it.rx ?? it.x, it.ry ?? it.y);
      if (it.ang) ctx.rotate(-it.ang);
      ctx.font = face.replace('SIZE', em.toFixed(3) + 'px');
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      ctx.fillStyle = it.c;
      const w = ctx.measureText(it.s).width;
      // as wide as the file's own spacing made it (the program that made the picture placed centred and right-aligned text by that width)
      const fit = it.adv > 0 && w > 0 ? it.adv / w : 1, sx = fit > 0.6 && fit < 1.6 ? fit : 1, W = w * sx;
      const x0 = it.ha === 'center' ? -W / 2 : it.ha === 'right' ? -W : 0;
      const y0 = it.rx === undefined ? 0 : it.va === 'top' ? m.asc * em : it.va === 'bottom' ? -m.desc * em : 0;
      if (sx !== 1) { ctx.translate(x0, 0); ctx.scale(sx, 1); ctx.fillText(it.s, 0, y0); ctx.scale(1 / sx, 1); ctx.translate(-x0, 0); } else ctx.fillText(it.s, x0, y0);
      if (it.ul) ctx.fillRect(x0, y0 + em * 0.08, W, Math.max(em / 16, minLine / k));
      if (it.so) ctx.fillRect(x0, y0 - em * 0.27, W, Math.max(em / 16, minLine / k));
      ctx.restore();
      out.texts++;
    } else if (it.t === 'img') {
      const bm = bitmapOf ? bitmapOf(it.bmp) : null;
      if (!bm) { out.bitmapsWaiting++; continue; }
      ctx.save();
      ctx.translate(it.x + (it.flipX ? it.w : 0), it.y + (it.flipY ? it.h : 0));
      ctx.scale(it.flipX ? -1 : 1, it.flipY ? -1 : 1);
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bm, 0, 0, it.w, it.h);
      ctx.restore();
    }
  }
  if (clipped) ctx.restore();
  ctx.restore();
  return out;
}
