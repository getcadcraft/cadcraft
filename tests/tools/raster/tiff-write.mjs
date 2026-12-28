// SPDX-License-Identifier: Apache-2.0
/**
 * tiff-write.mjs — writes TIFF files for the tests only (not shipped): strips or tiles, none / PackBits / LZW / JPEG, the
 * horizontal predictor, separate planes, 64-bit offsets, reduced copies. So the reader needs no outside sample.
 *
 *   writeTiff(pages, { big }) → Uint8Array
 *     page = { w, h, spp = 3, tile = 0 (tile side; 0 = strips), rps = 64, compression = 1 | 5 | 7 | 32773, predictor = 1,
 *              planar = false, reduced = false, fill(x, y, w, h) → Uint8Array (w×h×spp, the pixels of that window),
 *              key?(col, row, plane) → string: segments with the same key are stored once }
 */

const COS = [];
for (let x = 0; x < 8; x++) for (let u = 0; u < 8; u++) COS[x * 8 + u] = (u === 0 ? Math.SQRT1_2 : 1) / 2 * Math.cos((2 * x + 1) * u * Math.PI / 16);
const ZZ = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];

/** A baseline JPEG (RGB stored as YCbCr 4:4:4, or gray) with fixed-length Huffman tables and unit quantizers. */
export function writeJpegTile(rgb, w, h, nc) {
  const out = [0xff, 0xd8];
  const seg = (m, data) => out.push(0xff, m, (data.length + 2) >> 8, (data.length + 2) & 255, ...data);
  seg(0xdb, [0, ...new Array(64).fill(1)]);
  seg(0xc0, [8, h >> 8, h & 255, w >> 8, w & 255, nc, ...[1, 2, 3].slice(0, nc).flatMap((id) => [id, 0x11, 0])]);
  const acSyms = [0, 0xf0];
  for (let r = 0; r < 16; r++) for (let s = 1; s <= 11; s++) acSyms.push((r << 4) | s);
  const counts = (len, n) => Array.from({ length: 16 }, (_, i) => (i === len - 1 ? n : 0));
  seg(0xc4, [0x00, ...counts(5, 12), ...Array.from({ length: 12 }, (_, i) => i)]);
  seg(0xc4, [0x10, ...counts(8, acSyms.length), ...acSyms]);
  seg(0xda, [nc, ...[1, 2, 3].slice(0, nc).flatMap((id) => [id, 0x00]), 0, 63, 0]);
  let acc = 0, n = 0;
  const put = (v, len) => { for (let i = len - 1; i >= 0; i--) { acc = (acc << 1) | ((v >> i) & 1); if (++n === 8) { out.push(acc); if (acc === 0xff) out.push(0); acc = 0; n = 0; } } };
  const size = (v) => { let s = 0, a = Math.abs(v); while (a) { a >>= 1; s++; } return s; };
  const planes = Array.from({ length: nc }, () => new Float64Array(w * h));
  for (let i = 0; i < w * h; i++) {
    if (nc === 1) { planes[0][i] = rgb[i] - 128; continue; }
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    planes[0][i] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
    planes[1][i] = -0.168736 * r - 0.331264 * g + 0.5 * b;
    planes[2][i] = 0.5 * r - 0.418688 * g - 0.081312 * b;
  }
  const pred = new Array(nc).fill(0), blk = new Float64Array(64), tmp = new Float64Array(64), q = new Int32Array(64);
  for (let by = 0; by < h; by += 8) for (let bx = 0; bx < w; bx += 8) for (let c = 0; c < nc; c++) {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) blk[y * 8 + x] = planes[c][Math.min(h - 1, by + y) * w + Math.min(w - 1, bx + x)];
    for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) { let s = 0; for (let x = 0; x < 8; x++) s += COS[x * 8 + u] * blk[y * 8 + x]; tmp[y * 8 + u] = s; }
    for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) { let s = 0; for (let y = 0; y < 8; y++) s += COS[y * 8 + v] * tmp[y * 8 + u]; q[v * 8 + u] = Math.round(s); }
    const d = q[0] - pred[c]; pred[c] = q[0];
    const s = size(d);
    put(s, 5); put(d < 0 ? d + (1 << s) - 1 : d, s);
    let run = 0;
    for (let k = 1; k < 64; k++) {
      const v = q[ZZ[k]];
      if (!v) { run++; continue; }
      while (run > 15) { put(1, 8); run -= 16; }
      const sz = size(v);
      put(2 + run * 11 + sz - 1, 8); put(v < 0 ? v + (1 << sz) - 1 : v, sz);
      run = 0;
    }
    if (run) put(0, 8);
  }
  if (n) put((1 << (8 - n)) - 1, 8 - n);
  out.push(0xff, 0xd9);
  return Uint8Array.from(out);
}

export function packBits(src, rowBytes) {
  const out = [];
  for (let r = 0; r < src.length; r += rowBytes) {
    const row = src.subarray(r, Math.min(src.length, r + rowBytes));
    for (let i = 0; i < row.length;) {
      let n = 1;
      while (i + n < row.length && n < 128 && row[i + n] === row[i]) n++;
      if (n > 1) { out.push((1 - n) & 255, row[i]); i += n; continue; }
      let m = 1;
      while (i + m < row.length && m < 128 && row[i + m] !== row[i + m - 1]) m++;
      out.push(m - 1, ...row.subarray(i, i + m)); i += m;
    }
  }
  return Uint8Array.from(out);
}

/** TIFF LZW, MSB first, with the early change the format asks for. */
export function lzwEncode(src) {
  const out = [];
  let acc = 0, nb = 0, width = 9, next = 258;
  const table = new Map();
  const put = (code) => { acc = (acc << width) | code; nb += width; while (nb >= 8) { out.push((acc >>> (nb - 8)) & 255); nb -= 8; } acc &= (1 << nb) - 1; };
  put(256);
  let w = -1;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (w < 0) { w = c; continue; }
    const key = w * 256 + c, got = table.get(key);
    if (got !== undefined) { w = got; continue; }
    put(w);
    table.set(key, next++);
    if (next === (1 << width) && width < 12) width++;
    if (next >= 4094) { put(256); table.clear(); next = 258; width = 9; }
    w = c;
  }
  if (w >= 0) { put(w); next++; if (next === (1 << width) && width < 12) width++; }
  put(257);
  if (nb) out.push((acc << (8 - nb)) & 255);
  return Uint8Array.from(out);
}

export function writeTiff(pages, { big = false } = {}) {
  const parts = [], offLen = big ? 8 : 4;
  let at = big ? 16 : 8;
  const add = (u) => { const o = at; parts.push(u); at += u.length; if (at & 1) { parts.push(new Uint8Array(1)); at++; } return o; };
  const set64 = (dv, o, v) => { dv.setUint32(o, v % 4294967296, true); dv.setUint32(o + 4, Math.floor(v / 4294967296), true); };
  const dirs = [];
  for (const p of pages) {
    const { w, h, spp = 3, tile = 0, rps = 64, compression = 1, predictor = 1, planar = false, reduced = false } = p;
    const sw = tile || w, sh = tile || Math.min(rps, h), nx = Math.ceil(w / sw), ny = Math.ceil(h / sh), planes = planar ? spp : 1, n = planar ? 1 : spp;
    const offsets = [], counts = [], same = new Map();
    for (let pl = 0; pl < planes; pl++) for (let row = 0; row < ny; row++) for (let col = 0; col < nx; col++) {
      const key = p.key?.(col, row, pl);
      if (key !== undefined && same.has(key)) { offsets.push(same.get(key)[0]); counts.push(same.get(key)[1]); continue; }
      const rows = tile ? sh : Math.min(sh, h - row * sh);
      const cw = Math.min(sw, w - col * sw), ch = Math.min(rows, h - row * sh);
      const win = p.fill(col * sw, row * sh, cw, ch);
      let data = new Uint8Array(sw * rows * n);
      for (let y = 0; y < ch; y++) {
        if (!planar) data.set(win.subarray(y * cw * spp, (y + 1) * cw * spp), y * sw * spp);
        else for (let x = 0; x < cw; x++) data[y * sw + x] = win[(y * cw + x) * spp + pl];
      }
      if (compression === 7) data = writeJpegTile(data, sw, rows, n);
      else {
        if (predictor === 2) for (let y = 0; y < rows; y++) { const o = y * sw * n; for (let x = sw * n - 1; x >= n; x--) data[o + x] = (data[o + x] - data[o + x - n]) & 255; }
        if (compression === 5) data = lzwEncode(data); else if (compression === 32773) data = packBits(data, sw * n);
      }
      const o = add(data);
      offsets.push(o); counts.push(data.length);
      if (key !== undefined) same.set(key, [o, data.length]);
    }
    const e = [[254, 4, [reduced ? 1 : 0]], [256, 4, [w]], [257, 4, [h]], [258, 3, new Array(spp).fill(8)], [259, 3, [compression]], [262, 3, [spp >= 3 ? (compression === 7 && !planar ? 6 : 2) : 1]], [277, 3, [spp]], [284, 3, [planar ? 2 : 1]]];
    if (predictor !== 1) e.push([317, 3, [predictor]]);
    if (spp === 4) e.push([338, 3, [2]]);
    const lt = big ? 16 : 4;
    if (tile) e.push([322, 3, [tile]], [323, 3, [tile]], [324, lt, offsets], [325, lt, counts]);
    else e.push([273, lt, offsets], [278, 4, [sh]], [279, lt, counts]);
    dirs.push(e.sort((a, b) => a[0] - b[0]));
  }
  // the directories after the data, each pointing at the next
  const built = [];
  for (const e of dirs) {
    const vals = e.map(([, type, v]) => {
      const each = type === 3 ? 2 : type === 16 ? 8 : 4, u = new Uint8Array(each * v.length), dv = new DataView(u.buffer);
      v.forEach((x, i) => (type === 3 ? dv.setUint16(i * 2, x, true) : type === 16 ? set64(dv, i * 8, x) : dv.setUint32(i * 4, x, true)));
      return u.length > offLen ? { off: add(u) } : { inline: u };
    });
    built.push({ e, vals });
  }
  const nLen = big ? 8 : 2, entry = big ? 20 : 12;
  const starts = [];
  let next = at;
  for (const { e } of built) { starts.push(next); next += nLen + e.length * entry + offLen; if (next & 1) next++; }
  built.forEach(({ e, vals }, i) => {
    const u = new Uint8Array(nLen + e.length * entry + offLen), dv = new DataView(u.buffer);
    if (big) set64(dv, 0, e.length); else dv.setUint16(0, e.length, true);
    e.forEach(([tag, type, v], k) => {
      const o = nLen + k * entry, vo = o + (big ? 12 : 8);
      dv.setUint16(o, tag, true); dv.setUint16(o + 2, type, true);
      if (big) set64(dv, o + 4, v.length); else dv.setUint32(o + 4, v.length, true);
      if (vals[k].inline) u.set(vals[k].inline, vo); else if (big) set64(dv, vo, vals[k].off); else dv.setUint32(vo, vals[k].off, true);
    });
    const nx = i + 1 < starts.length ? starts[i + 1] : 0, o = nLen + e.length * entry;
    if (big) set64(dv, o, nx); else dv.setUint32(o, nx, true);
    add(u);
  });
  const head = new Uint8Array(big ? 16 : 8), dv = new DataView(head.buffer);
  head[0] = head[1] = 0x49;
  if (big) { dv.setUint16(2, 43, true); dv.setUint16(4, 8, true); set64(dv, 8, starts[0]); } else { dv.setUint16(2, 42, true); dv.setUint32(4, starts[0], true); }
  const out = new Uint8Array(at);
  out.set(head, 0);
  let o = head.length;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
