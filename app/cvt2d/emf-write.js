/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — file-format writer. */
/**
 * emf-write.js — a picture written as a Windows Enhanced Metafile (.emf), from the public [MS-EMF] record layout. DOM-free.
 *
 *   writeEmf(pic, { title }) → Uint8Array
 *
 * pic = { width, height, items } in millimeters, origin at the picture's top-left corner, y DOWN (cadcraft's metafile-out.js):
 *   { k: 'stroke', color: '#rrggbb', width, paths: [{ start: [x, y], segs: [['L', x, y] | ['C', x1, y1, x2, y2, x, y]] }] }
 *   { k: 'circle', color, width, cx, cy, r }
 *   { k: 'fill', color, rule: 'evenodd' | 'nonzero', loops: [[x0, y0, x1, y1, …]] }
 *   { k: 'text', color, x, y (baseline start), em, rot (radians, counter-clockwise on screen), str, dx: [advance per UTF-16 unit], face, bold, italic }
 *
 * One logical unit is 0.01 mm (the unit of the header's frame) with the reference device at 100 dots per mm, so window and viewport are equal.
 * Records are 4-byte aligned; the header's byte count, record count and handle count are filled in last.
 */
const UNIT = 100;   // logical units per mm

export function writeEmf(pic, { title = '' } = {}) {
  let buf = new Uint8Array(1 << 16), dv = new DataView(buf.buffer), n = 0, records = 0;
  const room = (k) => { if (n + k <= buf.length) return; let len = buf.length; while (n + k > len) len *= 2; const b = new Uint8Array(len); b.set(buf); buf = b; dv = new DataView(b.buffer); };
  const u32 = (v) => { room(4); dv.setUint32(n, v >>> 0, true); n += 4; };
  const i32 = (v) => { room(4); dv.setInt32(n, v, true); n += 4; };
  const i16 = (v) => { room(2); dv.setInt16(n, v, true); n += 2; };
  const u16 = (v) => { room(2); dv.setUint16(n, v, true); n += 2; };
  const f32 = (v) => { room(4); dv.setFloat32(n, v, true); n += 4; };
  /** One record: type, size (filled in after the body, padded to 4 bytes). */
  const rec = (type, body) => { const at = n; u32(type); u32(0); if (body) body(); while (n % 4) { room(1); buf[n++] = 0; } dv.setUint32(at + 4, n - at, true); records++; };

  const X = (v) => Math.round(v * UNIT);
  const W = Math.max(1, X(pic.width)), H = Math.max(1, X(pic.height));
  const color = (hex) => { let h = String(hex || '#000000').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const v = parseInt(h.slice(0, 6), 16) || 0; return ((v >> 16) & 255) | (v & 0xff00) | ((v & 255) << 16); };

  // ---- header (108 bytes: the version 3 header with the micrometer size), then the description
  const desc = 'CadCraft\0' + String(title).replace(/\0/g, '') + '\0\0';
  u32(1); u32(0);
  i32(0); i32(0); i32(W - 1); i32(H - 1);            // bounds, device units, inclusive
  i32(0); i32(0); i32(W); i32(H);                    // frame, 0.01 mm
  u32(0x464d4520); u32(0x00010000);                  // " EMF", version
  const atBytes = n; u32(0);
  const atRecords = n; u32(0);
  const atHandles = n; u16(0); u16(0);
  u32(desc.length); u32(108);
  u32(0);                                            // palette entries
  i32(100000); i32(100000);                          // reference device, pixels
  i32(1000); i32(1000);                              // and millimeters (100 pixels per mm)
  u32(0); u32(0); u32(0);                            // no pixel format, no OpenGL
  i32(1000000); i32(1000000);                        // micrometers
  for (let i = 0; i < desc.length; i++) u16(desc.charCodeAt(i));
  while (n % 4) buf[n++] = 0;
  dv.setUint32(4, n, true); records++;

  rec(17, () => u32(8));                             // SETMAPMODE MM_ANISOTROPIC
  rec(9, () => { i32(W); i32(H); });                 // SETWINDOWEXTEX
  rec(10, () => { i32(0); i32(0); });                // SETWINDOWORGEX
  rec(11, () => { i32(W); i32(H); });                // SETVIEWPORTEXTEX
  rec(12, () => { i32(0); i32(0); });                // SETVIEWPORTORGEX
  rec(18, () => u32(1));                             // SETBKMODE TRANSPARENT
  rec(22, () => u32(24));                            // SETTEXTALIGN TA_BASELINE | TA_LEFT

  // ---- objects: one per distinct pen, brush and font; all stay selected-able until EOF
  let handles = 0;
  const pens = new Map(), brushes = new Map(), fonts = new Map();
  let selPen = null, selBrush = null, selFont = null, fillMode = 0, textColor = null;
  const select = (h) => rec(37, () => u32(h));
  const pen = (col, width) => {
    const w = Math.max(1, X(width)), key = col + '|' + w;
    let h = pens.get(key);
    if (h === undefined) {
      h = ++handles; pens.set(key, h);
      rec(95, () => { u32(h); u32(0); u32(0); u32(0); u32(0); u32(0x00010000); u32(w); u32(0); u32(color(col)); u32(0); u32(0); });   // EXTCREATEPEN: geometric, solid, round
    }
    if (selPen !== h) { select(h); selPen = h; }
  };
  const nullPen = () => { if (selPen !== 'null') { select(0x80000008); selPen = 'null'; } };
  const nullBrush = () => { if (selBrush !== 'null') { select(0x80000005); selBrush = 'null'; } };
  const brush = (col) => {
    let h = brushes.get(col);
    if (h === undefined) { h = ++handles; brushes.set(col, h); rec(39, () => { u32(h); u32(0); u32(color(col)); u32(0); }); }
    if (selBrush !== h) { select(h); selBrush = h; }
  };
  const font = (it) => {
    const height = -Math.max(1, X(it.em)), esc = Math.round((((it.rot || 0) * 180 / Math.PI) % 360) * 10), face = String(it.face || 'Arial').slice(0, 31);
    const key = [height, esc, face, !!it.bold, !!it.italic].join('|');
    let h = fonts.get(key);
    if (h === undefined) {
      h = ++handles; fonts.set(key, h);
      rec(82, () => {   // EXTCREATEFONTINDIRECTW with a LOGFONTW
        u32(h); i32(height); i32(0); i32(esc); i32(esc); i32(it.bold ? 700 : 400);
        room(8); buf[n++] = it.italic ? 1 : 0; buf[n++] = 0; buf[n++] = 0; buf[n++] = 1; buf[n++] = 0; buf[n++] = 0; buf[n++] = 0; buf[n++] = 0;
        for (let i = 0; i < 32; i++) u16(i < face.length ? face.charCodeAt(i) : 0);
      });
    }
    if (selFont !== h) { select(h); selFont = h; }
  };

  // ---- geometry
  const box = (pts) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < pts.length; i += 2) { a = Math.min(a, pts[i]); b = Math.min(b, pts[i + 1]); c = Math.max(c, pts[i]); d = Math.max(d, pts[i + 1]); } return pts.length ? [a, b, c, d] : [0, 0, -1, -1]; };
  /** A record of bounds, count and points (flat, logical units); 16-bit when every point fits, else 32-bit. */
  const poly = (type32, type16, pts) => {
    const small = pts.every((v) => v >= -32768 && v <= 32767);
    rec(small ? type16 : type32, () => { for (const v of box(pts)) i32(v); u32(pts.length / 2); if (small) for (const v of pts) i16(v); else for (const v of pts) i32(v); });
  };
  const strokePath = (p) => {
    const curves = p.segs.filter((s) => s[0] === 'C').length, start = [X(p.start[0]), X(p.start[1])];
    if (!curves) { const pts = start.slice(); for (const s of p.segs) pts.push(X(s[1]), X(s[2])); poly(4, 87, pts); return; }   // POLYLINE
    if (curves === p.segs.length) { const pts = start.slice(); for (const s of p.segs) for (let i = 1; i < 7; i++) pts.push(X(s[i])); poly(2, 85, pts); return; }   // POLYBEZIER
    rec(59);                                                    // BEGINPATH
    rec(27, () => { i32(start[0]); i32(start[1]); });           // MOVETOEX
    let run = [], kind = '';
    const flush = () => { if (run.length) poly(kind === 'C' ? 5 : 6, kind === 'C' ? 88 : 89, run); run = []; };   // POLYBEZIERTO / POLYLINETO
    for (const s of p.segs) { if (s[0] !== kind) { flush(); kind = s[0]; } for (let i = 1; i < s.length; i++) run.push(X(s[i])); }
    flush();
    rec(60);                                                    // ENDPATH
    rec(64, () => { i32(0); i32(0); i32(W - 1); i32(H - 1); }); // STROKEPATH
  };

  for (const it of pic.items) {
    if (it.k === 'stroke') {
      pen(it.color, it.width); nullBrush();
      for (const p of it.paths) if (p.segs.length) strokePath(p);
    } else if (it.k === 'circle') {
      pen(it.color, it.width); nullBrush();
      rec(42, () => { i32(X(it.cx - it.r)); i32(X(it.cy - it.r)); i32(X(it.cx + it.r)); i32(X(it.cy + it.r)); });   // ELLIPSE
    } else if (it.k === 'fill') {
      const loops = it.loops.filter((l) => l.length >= 6);
      if (!loops.length) continue;
      nullPen(); brush(it.color);
      const mode = it.rule === 'nonzero' ? 2 : 1;
      if (mode !== fillMode) { rec(19, () => u32(mode)); fillMode = mode; }   // SETPOLYFILLMODE
      rec(59);
      const all = [];
      for (const l of loops) {
        const pts = l.map(X);
        for (const v of pts) all.push(v);
        rec(27, () => { i32(pts[0]); i32(pts[1]); });
        poly(6, 89, pts.slice(2));
        rec(61);                                                // CLOSEFIGURE
      }
      rec(60);
      rec(62, () => { for (const v of box(all)) i32(v); });     // FILLPATH
    } else if (it.k === 'text') {
      const s = String(it.str);
      if (!s) continue;
      font(it);
      if (textColor !== it.color) { rec(24, () => u32(color(it.color))); textColor = it.color; }
      const at = [X(it.x), X(it.y)], dx = [];
      let done = 0, sum = 0;   // each advance rounded against the running total, so a long line does not drift
      for (let i = 0; i < s.length; i++) { sum += it.dx?.[i] ?? it.em * 0.55; const to = X(sum); dx.push(to - done); done = to; }
      const strLen = (s.length * 2 + 3) & ~3;
      rec(84, () => {   // EXTTEXTOUTW
        const c = Math.cos(it.rot || 0), sn = Math.sin(it.rot || 0), up = X(it.em), w = done;
        const corners = [[0, up * 0.25], [0, -up], [w, up * 0.25], [w, -up]].flatMap(([x, y]) => [Math.round(at[0] + x * c + y * sn), Math.round(at[1] - x * sn + y * c)]);
        for (const v of box(corners)) i32(v);
        u32(1); f32(1); f32(1);                                 // GM_COMPATIBLE and its scales
        i32(at[0]); i32(at[1]); u32(s.length); u32(76); u32(0);
        i32(0); i32(0); i32(-1); i32(-1);                       // no clip rectangle
        u32(76 + strLen);
        for (let i = 0; i < s.length; i++) u16(s.charCodeAt(i));
        while (n % 4) { room(1); buf[n++] = 0; }
        for (const v of dx) i32(v);
      });
    }
  }
  rec(14, () => { u32(0); u32(16); u32(20); });      // EOF: no palette
  dv.setUint32(atBytes, n, true);
  dv.setUint32(atRecords, records, true);
  dv.setUint16(atHandles, Math.min(0xffff, handles + 1), true);
  return buf.slice(0, n);
}
