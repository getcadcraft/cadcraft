/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: file-format words (DXF section and group names, image formats); no text a person reads. */
/**
 * thumbnail.js — the preview picture a saved drawing carries (0.12 ORS.19 step 1, lane pack). DOM-free; thumbnail-ui.js takes the picture
 * from the canvas, the writers put it in the file, the readers here take it out again.
 *
 *   fitSize(w, h, max = 256) → { w, h }                 the picture's size: the view's shape, the long side at most `max`
 *   dibFromRGBA(rgba, w, h) → Uint8Array                a Windows DIB (BITMAPINFOHEADER and 24-bit rows, bottom-up, no file header): what a DWG
 *                                                      (image code 2) and a DXF THUMBNAILIMAGE hold
 *   pngFromRGBA(rgba, w, h) → Uint8Array                a PNG (stored deflate blocks, no compression: small pictures): DWG R2013 and later (code 6)
 *   previewOf(rgba, w, h) → { bmp, png, w, h }          both, for doc.previewImage; dwg-save.js hands { code, bytes } to cc-dwg (png from 2013, else bmp)
 *   dxfThumbnailLines(dib) → [text lines]               "0 SECTION / 2 THUMBNAILIMAGE / 90 size / 310 hex … / 0 ENDSEC"
 *   addThumbnailToDxf(text, dib) → text                 the section before the final EOF (a DXF 2000 or later; one already there is replaced)
 *   readDxfThumbnail(text) → Uint8Array | null          the DIB of a THUMBNAILIMAGE section
 *   readDwgPreview(bytes) → { kind: 'bmp' | 'png' | 'wmf', bytes } | null        the picture in a DWG's preview section (R2000 and later except R2007, whose
 *                                                      pages are encoded: null); the entries are read in order, so another program's file reads too
 *   toImage(preview) → { type: 'image/png' | 'image/bmp', bytes } | null          what a page can show (a DIB gets its file header)
 */
import { crc32 } from './sheetset-archive.js';

export function fitSize(w, h, max = 256) {
  if (!(w > 0) || !(h > 0)) return { w: 0, h: 0 };
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

export function dibFromRGBA(rgba, w, h) {
  const row = (w * 3 + 3) & ~3, size = row * h;
  const out = new Uint8Array(40 + size), v = new DataView(out.buffer);
  v.setUint32(0, 40, true); v.setInt32(4, w, true); v.setInt32(8, h, true); v.setUint16(12, 1, true); v.setUint16(14, 24, true);
  v.setUint32(20, size, true); v.setInt32(24, 2835, true); v.setInt32(28, 2835, true);
  for (let y = 0; y < h; y++) {
    const src = (h - 1 - y) * w * 4;   // bottom-up
    let o = 40 + y * row;
    for (let x = 0; x < w; x++, o += 3) { const i = src + x * 4; out[o] = rgba[i + 2]; out[o + 1] = rgba[i + 1]; out[o + 2] = rgba[i]; }
  }
  return out;
}

function adler32(b) { let a = 1, c = 0; for (let i = 0; i < b.length; i++) { a = (a + b[i]) % 65521; c = (c + a) % 65521; } return ((c << 16) | a) >>> 0; }
export function pngFromRGBA(rgba, w, h) {
  const raw = new Uint8Array((w * 3 + 1) * h);
  for (let y = 0, o = 0; y < h; y++) { raw[o++] = 0; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; raw[o++] = rgba[i]; raw[o++] = rgba[i + 1]; raw[o++] = rgba[i + 2]; } }
  const blocks = Math.max(1, Math.ceil(raw.length / 65535));
  const z = new Uint8Array(2 + raw.length + blocks * 5 + 4);
  z[0] = 0x78; z[1] = 0x01;
  let p = 2;
  for (let s = 0; s < raw.length || s === 0; s += 65535) {
    const n = Math.min(65535, raw.length - s), last = s + n >= raw.length;
    z[p++] = last ? 1 : 0; z[p++] = n & 255; z[p++] = n >> 8; z[p++] = ~n & 255; z[p++] = (~n >> 8) & 255;
    z.set(raw.subarray(s, s + n), p); p += n;
    if (last) break;
  }
  const ad = adler32(raw);
  z[p++] = ad >>> 24; z[p++] = (ad >>> 16) & 255; z[p++] = (ad >>> 8) & 255; z[p++] = ad & 255;
  const chunk = (type, data) => {
    const c = new Uint8Array(12 + data.length), v = new DataView(c.buffer);
    v.setUint32(0, data.length); for (let i = 0; i < 4; i++) c[4 + i] = type.charCodeAt(i);
    c.set(data, 8); v.setUint32(8 + data.length, crc32(c.subarray(4, 8 + data.length)));
    return c;
  };
  const ihdr = new Uint8Array(13), iv = new DataView(ihdr.buffer);
  iv.setUint32(0, w); iv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 2;   // 8 bits, RGB
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', z.subarray(0, p)), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((s, x) => s + x.length, 0));
  let at = 0; for (const x of parts) { out.set(x, at); at += x.length; }
  return out;
}

export function previewOf(rgba, w, h) { return { bmp: dibFromRGBA(rgba, w, h), png: pngFromRGBA(rgba, w, h), w, h }; }

// ---------------------------------------------------------------------------- DXF

const HEX = '0123456789ABCDEF';
const hex = (b) => { let s = ''; for (let i = 0; i < b.length; i++) s += HEX[b[i] >> 4] + HEX[b[i] & 15]; return s; };
export function dxfThumbnailLines(dib) {
  const out = ['  0', 'SECTION', '  2', 'THUMBNAILIMAGE', ' 90', String(dib.length)];
  for (let i = 0; i < dib.length; i += 128) out.push('310', hex(dib.subarray(i, i + 128)));
  out.push('  0', 'ENDSEC');
  return out;
}
export function addThumbnailToDxf(text, dib) {
  if (!dib || !dib.length) return text;
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(nl);
  // drop a section already there
  for (let i = 0; i + 3 < lines.length; i += 2) {
    if (lines[i].trim() === '0' && lines[i + 1].trim() === 'SECTION' && lines[i + 2].trim() === '2' && lines[i + 3].trim() === 'THUMBNAILIMAGE') {
      let j = i + 4; while (j + 1 < lines.length && !(lines[j].trim() === '0' && lines[j + 1].trim() === 'ENDSEC')) j += 2;
      lines.splice(i, j + 2 - i); break;
    }
  }
  let eof = -1;
  for (let i = lines.length - 2; i >= 0; i--) if (lines[i].trim() === '0' && lines[i + 1].trim() === 'EOF') { eof = i; break; }
  if (eof < 0) return text;
  lines.splice(eof, 0, ...dxfThumbnailLines(dib));
  return lines.join(nl);
}
export function readDxfThumbnail(text) {
  const lines = String(text).split(/\r?\n/);
  for (let i = 0; i + 3 < lines.length; i += 2) {
    if (lines[i].trim() === '0' && lines[i + 1].trim() === 'SECTION' && lines[i + 2].trim() === '2' && lines[i + 3].trim() === 'THUMBNAILIMAGE') {
      let size = 0, h = '';
      for (let j = i + 4; j + 1 < lines.length; j += 2) {
        const code = lines[j].trim();
        if (code === '0') break;
        if (code === '90') size = parseInt(lines[j + 1], 10) || 0;
        else if (code === '310') h += lines[j + 1].trim();
      }
      const out = new Uint8Array(h.length >> 1);
      for (let k = 0; k < out.length; k++) out[k] = parseInt(h.substr(k * 2, 2), 16);
      return size && out.length >= size ? out.subarray(0, size) : out.length ? out : null;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------- DWG

const SENTINEL = [0x1F, 0x25, 0x6D, 0x07, 0xD4, 0x36, 0x28, 0x28, 0x9D, 0x57, 0xCA, 0x3F, 0x9D, 0x44, 0x10, 0x2B];
const KIND = { 2: 'bmp', 3: 'wmf', 6: 'png' };
export function readDwgPreview(bytes) {
  const n = bytes.length;
  let at = -1;
  outer: for (let i = 0; i + 16 < n; i++) {
    if (bytes[i] !== SENTINEL[0]) continue;
    for (let k = 1; k < 16; k++) if (bytes[i + k] !== SENTINEL[k]) continue outer;
    at = i; break;
  }
  if (at < 0) return null;
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = at + 16 + 4;
  const count = bytes[p++];
  if (!count || count > 8) return null;
  const ent = [];
  for (let k = 0; k < count; k++) { ent.push({ code: bytes[p], start: v.getUint32(p + 1, true), size: v.getUint32(p + 5, true) }); p += 9; }
  let q = p, found = null;
  for (const e of ent) {
    if (q + e.size > n) return null;
    if (KIND[e.code] && !found) found = { kind: KIND[e.code], bytes: bytes.subarray(q, q + e.size) };
    q += e.size;
  }
  return found;
}

export function toImage(pv) {
  if (!pv || !pv.bytes?.length) return null;
  if (pv.kind === 'png') return { type: 'image/png', bytes: pv.bytes };
  if (pv.kind !== 'bmp') return null;
  const d = pv.bytes, v = new DataView(d.buffer, d.byteOffset, d.byteLength);
  const hdr = v.getUint32(0, true);
  if (hdr < 12 || hdr > 124) return null;
  const bpp = v.getUint16(14, true), used = hdr >= 36 ? v.getUint32(32, true) : 0;
  const pal = bpp <= 8 ? (used || 1 << bpp) * 4 : 0;
  const out = new Uint8Array(14 + d.length), o = new DataView(out.buffer);
  out[0] = 0x42; out[1] = 0x4D; o.setUint32(2, out.length, true); o.setUint32(10, 14 + hdr + pal, true);
  out.set(d, 14);
  return { type: 'image/bmp', bytes: out };
}

/** The picture of a file's bytes, whichever kind of drawing: DWG, or DXF text (a binary DXF: not read). → { type, bytes } | null */
export function previewOfFile(bytes, name = '') {
  if (!bytes || bytes.length < 16) return null;
  if (/\.dxf$/i.test(name) || (bytes[0] === 0x20 || bytes[0] === 0x30 || bytes[0] === 0x0D || bytes[0] === 0x0A)) {
    let text; try { text = new TextDecoder().decode(bytes); } catch { return null; }
    const dib = readDxfThumbnail(text);
    return dib ? toImage({ kind: 'bmp', bytes: dib }) : null;
  }
  return toImage(readDwgPreview(bytes));
}
