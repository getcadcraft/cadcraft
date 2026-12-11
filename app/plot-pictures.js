/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plot-pictures.js (MW.192): the picture files a plot is saved as, beside PNG. DOM-free: plot.js draws the sheet once and
 * these write the bytes. BMP (Windows bitmap) and TIFF 6.0 baseline are our own writers; JPEG comes from the canvas and
 * only gets its resolution written into its JFIF header.
 *
 *   bmpParts(w, h, dpi, read)    → [Uint8Array…]  24-bit uncompressed, bottom row first, rows padded to 4 bytes
 *   tiffParts(w, h, dpi, read)   → [Uint8Array…]  little-endian RGB, one uncompressed strip, resolution in dots per inch
 *     read(y, n) → the RGBA bytes of rows y … y + n − 1 (top row first); see-through is laid over white
 *   pictureFileSize(kind, w, h)  → bytes of a BMP or TIFF of that size (0 for a compressed kind)
 *   jfifDensity(bytes, dpi)      → the JPEG with its resolution set (unchanged when it has no JFIF header)
 */
export const PICTURE_KINDS = { png: { ext: 'png', mime: 'image/png' }, jpg: { ext: 'jpg', mime: 'image/jpeg' }, bmp: { ext: 'bmp', mime: 'image/bmp' }, tiff: { ext: 'tif', mime: 'image/tiff' } };
/** A BMP or TIFF is not compressed; past this it is refused instead of built. */
export const MAX_PICTURE_BYTES = 1e9;
const BMP_HEAD = 54, TIFF_HEAD = 192, BAND = 256;

const whole = (v, lo, hi, dflt) => { const n = String(v ?? '').trim() === '' ? NaN : Math.round(+v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt; };
export const pictureDpi = (v) => whole(v, 72, 1200, 300);
export const jpegQuality = (v) => whole(v, 1, 100, 90);

const bmpStride = (w) => Math.floor((w * 24 + 31) / 32) * 4;
export function pictureFileSize(kind, w, h) {
  return kind === 'bmp' ? BMP_HEAD + bmpStride(w) * h : kind === 'tiff' ? TIFF_HEAD + w * h * 3 : 0;
}

/** One row of RGBA (at `at`) laid over white into out[o…] as RGB, or BGR when `bgr`. */
function putRow(rgba, at, w, out, o, bgr) {
  const r = bgr ? 2 : 0, b = bgr ? 0 : 2;
  for (let x = 0; x < w; x++, at += 4, o += 3) {
    const a = rgba[at + 3];
    if (a === 255) { out[o + r] = rgba[at]; out[o + 1] = rgba[at + 1]; out[o + b] = rgba[at + 2]; continue; }
    const over = (c) => Math.round((c * a + 255 * (255 - a)) / 255);
    out[o + r] = over(rgba[at]); out[o + 1] = over(rgba[at + 1]); out[o + b] = over(rgba[at + 2]);
  }
}

export function bmpParts(w, h, dpi, read) {
  const stride = bmpStride(w), head = new Uint8Array(BMP_HEAD), dv = new DataView(head.buffer), ppm = Math.round(dpi / 0.0254);
  head[0] = 0x42; head[1] = 0x4d;
  dv.setUint32(2, BMP_HEAD + stride * h, true); dv.setUint32(10, BMP_HEAD, true);
  dv.setUint32(14, 40, true); dv.setInt32(18, w, true); dv.setInt32(22, h, true);   // positive height: bottom row first
  dv.setUint16(26, 1, true); dv.setUint16(28, 24, true); dv.setUint32(34, stride * h, true);
  dv.setInt32(38, ppm, true); dv.setInt32(42, ppm, true);
  const parts = [head];
  for (let end = h; end > 0; end -= BAND) {   // bands from the bottom up, so the canvas is read a piece at a time
    const y0 = Math.max(0, end - BAND), n = end - y0, rgba = read(y0, n), out = new Uint8Array(stride * n);
    for (let k = 0; k < n; k++) putRow(rgba, (n - 1 - k) * w * 4, w, out, k * stride, true);
    parts.push(out);
  }
  return parts;
}

export function tiffParts(w, h, dpi, read) {
  const head = new Uint8Array(TIFF_HEAD), dv = new DataView(head.buffer), SHORT = 3, LONG = 4, RATIONAL = 5;
  // header 8, one directory of 13 entries (8 … 170), BitsPerSample at 170, the two resolutions at 176 and 184, pixels at 192
  const entries = [
    [256, LONG, 1, w], [257, LONG, 1, h], [258, SHORT, 3, 170], [259, SHORT, 1, 1], [262, SHORT, 1, 2], [273, LONG, 1, TIFF_HEAD], [277, SHORT, 1, 3],
    [278, LONG, 1, h], [279, LONG, 1, w * h * 3], [282, RATIONAL, 1, 176], [283, RATIONAL, 1, 184], [284, SHORT, 1, 1], [296, SHORT, 1, 2],
  ];
  head[0] = head[1] = 0x49; dv.setUint16(2, 42, true); dv.setUint32(4, 8, true); dv.setUint16(8, entries.length, true);
  entries.forEach(([tag, type, count, value], i) => {
    const at = 10 + i * 12;
    dv.setUint16(at, tag, true); dv.setUint16(at + 2, type, true); dv.setUint32(at + 4, count, true);
    if (type === SHORT && count === 1) dv.setUint16(at + 8, value, true); else dv.setUint32(at + 8, value, true);
  });
  for (const at of [170, 172, 174]) dv.setUint16(at, 8, true);
  for (const at of [176, 184]) { dv.setUint32(at, dpi, true); dv.setUint32(at + 4, 1, true); }
  const parts = [head];
  for (let y0 = 0; y0 < h; y0 += BAND) {
    const n = Math.min(BAND, h - y0), rgba = read(y0, n), out = new Uint8Array(w * n * 3);
    for (let k = 0; k < n; k++) putRow(rgba, k * w * 4, w, out, k * w * 3, false);
    parts.push(out);
  }
  return parts;
}

export function jfifDensity(bytes, dpi) {
  const jfif = bytes.length > 20 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes[3] === 0xe0 && String.fromCharCode(...bytes.subarray(6, 11)) === 'JFIF\0';
  if (!jfif) return bytes;
  const out = bytes.slice();
  out[13] = 1;   // units: dots per inch
  out[14] = out[16] = dpi >> 8; out[15] = out[17] = dpi & 255;
  return out;
}
