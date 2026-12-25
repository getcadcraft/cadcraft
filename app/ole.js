/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ole.js — OLE objects in drawings (0.7 D7.23). No DOM: bin/test-cadcraft.mjs runs it in Node.
 *
 * A drawing keeps an embedded object (a picture from a paint program, a spreadsheet, a document …) as an OLE2FRAME: the
 * object's own OLE2 data, which is a compound file (MS-CFB). The file also usually holds a cached picture of how the object
 * looked, which is what can be shown without the program that made it. This module reads the compound file and finds that
 * picture; CadCraft never runs or edits OLE objects. It writes one kind: a picture pasted into the drawing, kept inside it as
 * a static "Picture (Enhanced Metafile)" object (what a picture pasted in other CAD programs is).
 *
 *   readCfb(bytes)                   → Map(path → Uint8Array) of the streams, or null (not a compound file; cut off)
 *   findCfb(bytes)                   → the compound file inside a blob (it may follow a small header of the drawing program's)
 *   olePreview(bytes)                → { mime, bytes, w, h, how } | null: the object's own picture. Looked for, in order: a
 *                                      PNG / JPEG / GIF / BMP file inside any stream (what a packaged picture is), and the
 *                                      presentation streams "\x02OlePres000…" when they hold a device-independent bitmap
 *                                      (clipboard format 8; it is wrapped as a BMP file) or a metafile that only wraps one
 *                                      bitmap (metafileBitmap).
 *   oleMetafile(bytes) / olePicture(data)  a metafile that DRAWS (a spreadsheet range, a chart): olePicture gives it as the
 *                                      object's picture ({ key "….emf", bytes, mime, w, h, mf }); a page paints it as it is
 *                                      (pictures.js, metafile.js paintMetafile), Node draws the entities made of it
 *   writeCfb(streams, { clsid })     → a compound file with those streams
 *   bitmapEmf(img)                   → an enhanced metafile that is one bitmap ({ w, h, rgb })
 *   olePictureData(img, corners)     → the data of an OLE2FRAME for that picture
 *   metafileBitmap(bytes)            → that bitmap from a WMF / EMF, or null
 *   oleCorners(bytes) / oleWithCorners(bytes, pts)  where an OLE2FRAME's data says the frame lies, and the same moved
 *   oleTitle(bytes)                  → the object's type name from its "\x01CompObj" stream ("Bitmap Image"), or ''
 *
 * Sizes are checked before anything is read (a drawing is untrusted input): at most 64 MB of data, 4096 directory entries,
 * a chain longer than the file is a loop.
 */
import { jpegInfo } from './pictures.js';
import { readMetafile, metafileParts } from './metafile.js';   // FX.613: a metafile that draws is drawn

const MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const ENDOFCHAIN = 0xfffffffe, FREESECT = 0xffffffff;
const MAX_BYTES = 64 * 1024 * 1024, MAX_ENTRIES = 4096, MAX_PICTURE = 64e6;

/** Where the compound file starts in a blob, or -1. */
export function findCfb(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const lim = Math.min(b.length - 8, 4096);
  for (let i = 0; i <= lim; i++) {
    let k = 0;
    while (k < 8 && b[i + k] === MAGIC[k]) k++;
    if (k === 8) return i;
  }
  return -1;
}

export function readCfb(bytes) {
  let b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (b.length < 512 || b.length > MAX_BYTES) return null;
  const at = findCfb(b);
  if (at < 0) return null;
  if (at) b = b.subarray(at);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const major = dv.getUint16(26, true), sectorShift = dv.getUint16(30, true), miniShift = dv.getUint16(32, true);
  if (![3, 4].includes(major) || sectorShift !== (major === 3 ? 9 : 12) || miniShift !== 6) return null;
  const S = 1 << sectorShift, M = 1 << miniShift;
  const nFat = dv.getUint32(44, true), dirStart = dv.getUint32(48, true), cutoff = dv.getUint32(56, true);
  const miniStart = dv.getUint32(60, true), nMiniFat = dv.getUint32(64, true), difStart = dv.getUint32(68, true), nDif = dv.getUint32(72, true);
  const nSectors = Math.floor((b.length - S) / S) + 1;
  const sectorAt = (n) => (n + 1) * S;
  const readSector = (n) => (n >= 0 && n < nSectors && sectorAt(n) + S <= b.length ? b.subarray(sectorAt(n), sectorAt(n) + S) : null);
  // the FAT: sector numbers from the header's 109 slots, then the DIFAT chain
  const fatSectors = [];
  for (let i = 0; i < 109 && fatSectors.length < nFat; i++) { const n = dv.getUint32(76 + 4 * i, true); if (n !== FREESECT) fatSectors.push(n); }
  let d = difStart, guard = 0;
  while (d !== ENDOFCHAIN && d !== FREESECT && fatSectors.length < nFat && guard++ <= nDif) {
    const s = readSector(d);
    if (!s) return null;
    const sv = new DataView(s.buffer, s.byteOffset, s.byteLength);
    for (let i = 0; i < S / 4 - 1 && fatSectors.length < nFat; i++) { const n = sv.getUint32(4 * i, true); if (n !== FREESECT) fatSectors.push(n); }
    d = sv.getUint32(S - 4, true);
  }
  const fat = [];
  for (const n of fatSectors) {
    const s = readSector(n);
    if (!s) return null;
    const sv = new DataView(s.buffer, s.byteOffset, s.byteLength);
    for (let i = 0; i < S / 4; i++) fat.push(sv.getUint32(4 * i, true));
  }
  const chain = (start, table, limit) => {
    const out = [];
    let n = start;
    while (n !== ENDOFCHAIN && n !== FREESECT) {
      if (n >= table.length || out.length > limit) return null;   // outside the table, or a loop
      out.push(n);
      n = table[n];
    }
    return out;
  };
  const bigStream = (start, size) => {
    const ch = chain(start, fat, nSectors);
    if (!ch) return null;
    const out = new Uint8Array(ch.length * S);
    for (let i = 0; i < ch.length; i++) { const s = readSector(ch[i]); if (!s) return null; out.set(s, i * S); }
    return out.subarray(0, Math.min(size, out.length));
  };
  const dirBytes = bigStream(dirStart, nSectors * S);
  if (!dirBytes) return null;
  const entries = [];
  const dd = new DataView(dirBytes.buffer, dirBytes.byteOffset, dirBytes.byteLength);
  for (let o = 0; o + 128 <= dirBytes.length && entries.length < MAX_ENTRIES; o += 128) {
    const nlen = dd.getUint16(o + 64, true);
    let name = '';
    for (let i = 0; i + 2 <= Math.max(0, nlen - 2); i += 2) name += String.fromCharCode(dd.getUint16(o + i, true));
    entries.push({ name, type: dirBytes[o + 66], left: dd.getUint32(o + 68, true), right: dd.getUint32(o + 72, true), child: dd.getUint32(o + 76, true),
      start: dd.getUint32(o + 116, true), size: major === 3 ? dd.getUint32(o + 120, true) : Number(dd.getBigUint64(o + 120, true)) });
  }
  if (!entries.length || entries[0].type !== 5) return null;
  // the mini stream (small streams) lives in the root entry's stream
  let mini = null, miniFat = null;
  const loadMini = () => {
    if (mini) return true;
    const root = bigStream(entries[0].start, entries[0].size);
    const mf = nMiniFat ? bigStream(miniStart, nMiniFat * S) : new Uint8Array(0);
    if (!root || !mf) return false;
    mini = root;
    miniFat = [];
    const mv = new DataView(mf.buffer, mf.byteOffset, mf.byteLength);
    for (let i = 0; i + 4 <= mf.length; i += 4) miniFat.push(mv.getUint32(i, true));
    return true;
  };
  const streamOf = (e) => {
    if (e.size > MAX_BYTES) return null;
    if (e.size >= cutoff) return bigStream(e.start, e.size);
    if (!loadMini()) return null;
    const ch = chain(e.start, miniFat, Math.ceil(mini.length / M));
    if (!ch) return null;
    const out = new Uint8Array(ch.length * M);
    for (let i = 0; i < ch.length; i++) { if ((ch[i] + 1) * M > mini.length) return null; out.set(mini.subarray(ch[i] * M, (ch[i] + 1) * M), i * M); }
    return out.subarray(0, e.size);
  };
  // walk the red-black tree of each storage (any order is fine: names are joined with "/")
  const streams = new Map();
  const seen = new Set();
  const walk = (id, prefix) => {
    if (id === FREESECT || id >= entries.length || seen.has(id)) return;
    seen.add(id);
    const e = entries[id];
    walk(e.left, prefix); walk(e.right, prefix);
    const path = prefix + e.name;
    if (e.type === 2) { const s = streamOf(e); if (s) streams.set(path, s); } else if (e.type === 1) walk(e.child, path + '/');
  };
  walk(entries[0].child, '');
  return streams;
}

const sig = (b, o, ...v) => v.every((x, i) => b[o + i] === x);
/** The first picture file (PNG, JPEG, GIF, BMP) found inside a stream's bytes, or null. */
function pictureIn(b) {
  const lim = Math.min(b.length - 24, 4096);
  for (let o = 0; o <= lim; o++) {
    if (sig(b, o, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) {
      const dv = new DataView(b.buffer, b.byteOffset + o, b.length - o);
      const w = dv.getUint32(16), h = dv.getUint32(20);
      return w > 0 && h > 0 && w * h <= MAX_PICTURE ? { mime: 'image/png', bytes: b.subarray(o), w, h } : null;
    }
    if (sig(b, o, 0xff, 0xd8, 0xff)) return { mime: 'image/jpeg', bytes: b.subarray(o), w: 0, h: 0 };
    if (sig(b, o, 0x47, 0x49, 0x46, 0x38) && (b[o + 4] === 0x37 || b[o + 4] === 0x39) && b[o + 5] === 0x61) {
      const dv = new DataView(b.buffer, b.byteOffset + o, b.length - o);
      return { mime: 'image/gif', bytes: b.subarray(o), w: dv.getUint16(6, true), h: dv.getUint16(8, true) };
    }
    if (sig(b, o, 0x42, 0x4d) && o + 26 <= b.length) {
      const dv = new DataView(b.buffer, b.byteOffset + o, b.length - o);
      const size = dv.getUint32(2, true), off = dv.getUint32(10, true), hdr = dv.getUint32(14, true);
      if (hdr >= 12 && hdr <= 124 && off >= 14 + hdr && size > off && o + size <= b.length) {
        const w = hdr === 12 ? dv.getUint16(18, true) : dv.getInt32(18, true), h = hdr === 12 ? dv.getUint16(20, true) : Math.abs(dv.getInt32(22, true));
        if (w > 0 && h > 0) return { mime: 'image/bmp', bytes: b.subarray(o, o + size), w, h };
      }
    }
  }
  return null;
}

/** A device-independent bitmap (a BITMAPINFOHEADER and its pixels, no file header) → a BMP file, with its size. */
export function dibToBmp(dib) {
  if (dib.length < 40) return null;
  const dv = new DataView(dib.buffer, dib.byteOffset, dib.byteLength);
  const hdr = dv.getUint32(0, true);
  if (hdr < 40 || hdr > 124) return null;
  const w = dv.getInt32(4, true), h = Math.abs(dv.getInt32(8, true)), bits = dv.getUint16(14, true), comp = dv.getUint32(16, true);
  if (!(w > 0 && h > 0) || w * h > MAX_PICTURE || ![1, 4, 8, 16, 24, 32].includes(bits)) return null;
  let colors = dv.getUint32(32, true);
  if (!colors && bits <= 8) colors = 1 << bits;
  const masks = comp === 3 ? 12 : 0;   // BI_BITFIELDS: three masks follow the header
  const off = 14 + hdr + masks + colors * 4;
  if (off > 14 + dib.length) return null;
  const out = new Uint8Array(14 + dib.length);
  const ov = new DataView(out.buffer);
  out[0] = 0x42; out[1] = 0x4d;
  ov.setUint32(2, out.length, true); ov.setUint32(10, off, true);
  out.set(dib, 14);
  return { mime: 'image/bmp', bytes: out, w, h };
}

/** A bitmap's header (+ masks, palette) and its pixel bytes, kept apart as a metafile record keeps them → a BMP file. */
function bmpFromParts(info, bits) {
  const dib = new Uint8Array(info.length + bits.length);
  dib.set(info); dib.set(bits, info.length);
  const bmp = dibToBmp(dib);
  if (bmp) new DataView(bmp.bytes.buffer).setUint32(10, 14 + info.length, true);   // the pixels start where the header part ends
  return bmp;
}

// MS-WMF record functions. The four that carry a device-independent bitmap, with where the bitmap starts in the record
// (bytes from the record's start: 6 of RecordSize + RecordFunction, then the record's own parameters):
const WMF_DIB = { 0x0940: 22, 0x0b41: 26, 0x0f43: 28, 0x0d33: 24 };   // META_DIBBITBLT, META_DIBSTRETCHBLT, META_STRETCHDIB, META_SETDIBTODEV
// records that put ink of their own on the picture: lines, shapes, text, pixels, regions, old-style bitmaps
const WMF_INK = new Set([0x0213, 0x041b, 0x061c, 0x0418, 0x0817, 0x081a, 0x0830, 0x0324, 0x0325, 0x0538, 0x0521, 0x0a32, 0x062f, 0x0419, 0x0548, 0x041f, 0x012b, 0x0228, 0x0429, 0x0922, 0x0b23]);
// MS-EMF record types that carry a bitmap, and those that draw something of their own
const EMF_DIB = { 76: 84, 77: 84, 80: 48, 81: 48 };   // BITBLT, STRETCHBLT, SETDIBITSTODEVICE, STRETCHDIBITS → offset of offBmiSrc
const EMF_INK = new Set([2, 3, 4, 5, 6, 7, 8, 15, 41, 42, 43, 44, 45, 46, 47, 53, 54, 55, 56, 62, 63, 64, 71, 72, 73, 74, 78, 79, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 96, 97, 108, 114, 116, 117, 118]);

/**
 * A Windows metafile (MS-WMF, with or without the placeable header; or an enhanced one, MS-EMF) that is only a wrapper
 * round one bitmap, which is what a pasted picture's cached view often is → that bitmap as a BMP file, else null. A
 * metafile that also draws lines, shapes or text, or holds several bitmaps (bands, masks), is not drawn: showing one
 * piece of it as the whole object would show the wrong thing.
 */
export function metafileBitmap(b) {
  if (!b || b.length < 24) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const found = [];
  if (b.length >= 88 && dv.getUint32(0, true) === 1 && dv.getUint32(40, true) === 0x464d4520) {   // EMR_HEADER, " EMF"
    let p = 0, ended = false;
    while (p + 8 <= b.length) {
      const type = dv.getUint32(p, true), size = dv.getUint32(p + 4, true);
      if (size < 8 || size % 4 || p + size > b.length) return null;
      if (type === 14) { ended = true; break; }   // EMR_EOF
      if (EMF_INK.has(type)) return null;
      const at = EMF_DIB[type];
      if (at && size >= at + 16) {
        const offBmi = dv.getUint32(p + at, true), cbBmi = dv.getUint32(p + at + 4, true), offBits = dv.getUint32(p + at + 8, true), cbBits = dv.getUint32(p + at + 12, true);
        if (cbBmi && cbBits) {   // (a BITBLT without a bitmap only paints a background)
          if (offBmi + cbBmi > size || offBits + cbBits > size) return null;
          const info = b.subarray(p + offBmi, p + offBmi + cbBmi), bits = b.subarray(p + offBits, p + offBits + cbBits);
          found.push(() => bmpFromParts(info, bits));
        }
      }
      p += size;
    }
    return ended && found.length === 1 ? found[0]() : null;
  }
  let p = dv.getUint32(0, true) === 0x9ac6cdd7 ? 22 : 0;   // the placeable header
  if (p + 18 > b.length || ![1, 2].includes(dv.getUint16(p, true)) || dv.getUint16(p + 2, true) !== 9) return null;
  p += 18;
  let ended = false;
  while (p + 6 <= b.length) {
    const size = dv.getUint32(p, true) * 2, fn = dv.getUint16(p + 4, true);
    if (size < 6 || p + size > b.length) return null;
    if (fn === 0) { ended = true; break; }   // META_EOF
    if (WMF_INK.has(fn)) return null;
    const at = WMF_DIB[fn];
    if (at && size > at + 40 && size / 2 !== (fn >> 8) + 3) {   // (the short form of the two BLT records has no bitmap)
      const dib = b.subarray(p + at, p + size);
      found.push(() => dibToBmp(dib));
    }
    p += size;
  }
  return ended && found.length === 1 ? found[0]() : null;
}

/** From a presentation stream ("\x02OlePres000", MS-OLEDS): the bitmap the object cached: clipboard format 8 (a DIB), or a
 *  metafile (3, 14) that only wraps one bitmap. */
function presentationBitmap(s) {
  if (s.length < 40) return null;
  const dv = new DataView(s.buffer, s.byteOffset, s.byteLength);
  let p = 0;
  const marker = dv.getUint32(p, true); p += 4;
  let fmt;
  if (marker === 0xffffffff) { fmt = dv.getUint32(p, true); p += 4; } else return null;   // a named format: not a bitmap
  if (![3, 8, 14].includes(fmt)) return null;
  const dev = dv.getUint32(p, true); p += 4;
  if (dev > 4) p += dev - 4;                                                                // a target device description
  p += 4 * 4 + 4 * 2;                                                                       // aspect, lindex, advf, reserved; width, height
  if (p + 4 > s.length) return null;
  const size = dv.getUint32(p, true); p += 4;
  if (!(size > 0) || p + size > s.length) return null;
  const body = s.subarray(p, p + size);
  return fmt === 8 ? dibToBmp(body) : metafileBitmap(body);
}

export function olePreview(bytes) {
  const streams = readCfb(bytes);
  if (!streams) return null;
  const names = [...streams.keys()];
  for (const n of names.filter((x) => /OlePres\d*$/i.test(x)).sort()) {
    const bmp = presentationBitmap(streams.get(n));
    if (bmp) return { ...bmp, how: n };
  }
  for (const n of names) {
    if (/OlePres/i.test(n)) continue;
    const s = streams.get(n);
    const pic = pictureIn(s) || (/(^|\/)CONTENTS$/i.test(n) && s.length > 40 && s[0] === 40 && !s[1] && !s[2] && !s[3] ? dibToBmp(s) : null)   // a static "Device Independent Bitmap" object
      || metafileBitmap(s) || (s.length > 28 ? metafileBitmap(s.subarray(4)) : null);   // FX.613: a metafile that is a stream of its own (a pasted "Picture"), or follows a 4-byte length (Ole10Native)
    if (pic) return { ...pic, how: n };
  }
  return null;
}

/** The body of a presentation stream when the object cached a metafile (clipboard format 3 or 14), else null. */
function presentationMetafile(s) {
  if (s.length < 40) return null;
  const dv = new DataView(s.buffer, s.byteOffset, s.byteLength);
  if (dv.getUint32(0, true) !== 0xffffffff || ![3, 14].includes(dv.getUint32(4, true))) return null;
  let p = 8;
  const dev = dv.getUint32(p, true); p += 4;
  if (dev > 4) p += dev - 4;
  p += 4 * 4 + 4 * 2;
  if (p + 4 > s.length) return null;
  const size = dv.getUint32(p, true); p += 4;
  return size > 0 && p + size <= s.length ? s.subarray(p, p + size) : null;
}

/**
 * FX.613: the metafile an object cached when it DRAWS (lines, text, fills: what Word, Excel and Visio objects keep), read by
 * metafile.js → { mf (what it draws), how (the stream) } or null. Looked for in the presentation streams first, then in any
 * other stream (a pasted "Picture" is one), also after a 4-byte length or the 8-byte header of a metafile picture.
 */
export function oleMetafile(bytes) {
  const streams = readCfb(bytes);
  if (!streams) return null;
  const names = [...streams.keys()];
  const order = [...names.filter((x) => /OlePres\d*$/i.test(x)).sort(), ...names.filter((x) => !/OlePres/i.test(x))];
  for (const n of order) {
    const s = streams.get(n);
    const body = /OlePres/i.test(n) ? presentationMetafile(s) : s;
    if (!body) continue;
    for (const cand of [body, body.length > 28 ? body.subarray(4) : null, body.length > 36 ? body.subarray(8) : null]) {
      const mf = cand && readMetafile(cand);
      if (mf) return { mf, how: n, bytes: cand };
    }
  }
  return null;
}

export function oleTitle(bytes) {
  const streams = readCfb(bytes);
  const s = streams && [...streams].find(([n]) => /CompObj$/i.test(n))?.[1];
  if (!s || s.length < 32) return '';
  // CompObj: 28 bytes of header, then length-prefixed strings (user type first); ANSI text
  const dv = new DataView(s.buffer, s.byteOffset, s.byteLength);
  const len = dv.getUint32(28, true);
  if (len < 1 || len > 256 || 32 + len > s.length) return '';
  return new TextDecoder('windows-1252').decode(s.subarray(32, 32 + len)).replace(/\0.*$/s, '').trim();
}

// ---------------------------------------------------------------------------------------------- writing an object
// A picture pasted into a drawing is kept INSIDE the drawing, as other CAD programs keep one: an OLE2FRAME whose data is a
// compound file with a static picture — the class "Picture (Enhanced Metafile)", the same three streams a picture pasted
// in AutoCAD has ("\x01Ole", "\x01CompObj", "CONTENTS") — and the metafile is one StretchDIBits of the bitmap. Written
// from [MS-CFB], [MS-OLEDS] and [MS-EMF]; what the reader above reads back is the same bitmap (olePreview → metafileBitmap).

const u32le = (...v) => { const o = new Uint8Array(4 * v.length), dv = new DataView(o.buffer); v.forEach((x, i) => dv.setUint32(4 * i, x >>> 0, true)); return o; };
const joinBytes = (...l) => { const o = new Uint8Array(l.reduce((s, x) => s + x.length, 0)); let at = 0; for (const x of l) { o.set(x, at); at += x.length; } return o; };

/**
 * A compound file ([MS-CFB] version 3, 512-byte sectors) with `streams` = [{ path (a name, no folders), data }] in its root
 * storage; `clsid` (16 bytes) is the root's class. Streams under 4096 bytes go in the mini stream, as the format wants.
 */
export function writeCfb(streams, { clsid = null } = {}) {
  const S = 512, M = 64, CUT = 4096, FATSECT = 0xfffffffd, DIFSECT = 0xfffffffc;
  const list = streams.map((s) => ({ name: String(s.path).slice(0, 31), data: s.data instanceof Uint8Array ? s.data : new Uint8Array(s.data || []) }));
  // the directory is a tree ordered by name length, then by upper-case name: built balanced from the sorted list
  const up = (s) => s.toUpperCase();
  const order = list.map((_, i) => i).sort((a, b) => list[a].name.length - list[b].name.length || (up(list[a].name) < up(list[b].name) ? -1 : up(list[a].name) > up(list[b].name) ? 1 : 0));
  const left = new Array(list.length).fill(FREESECT), right = new Array(list.length).fill(FREESECT), red = new Array(list.length).fill(false);
  const depthMax = Math.floor(Math.log2(Math.max(1, list.length)));
  const build = (lo, hi, depth) => {   // → the entry (1-based id) at the root of order[lo..hi]
    if (lo > hi) return FREESECT;
    const mid = (lo + hi) >> 1, i = order[mid];
    left[i] = build(lo, mid - 1, depth + 1); right[i] = build(mid + 1, hi, depth + 1);
    red[i] = depth === depthMax && depth > 0 && list.length !== (2 << depthMax) - 1;   // the last, incomplete level is red: every path then has as many black entries
    return i + 1;
  };
  const rootChild = build(0, list.length - 1, 0);
  // the mini stream (small streams, 64-byte sectors) and the big streams (512-byte sectors)
  const small = list.filter((s) => s.data.length < CUT), big = list.filter((s) => s.data.length >= CUT);
  const miniFat = [];
  let miniLen = 0;
  for (const s of small) {
    const n = Math.ceil(s.data.length / M);
    s.start = n ? miniLen / M : ENDOFCHAIN;
    for (let i = 0; i < n; i++) miniFat.push(i === n - 1 ? ENDOFCHAIN : miniLen / M + i + 1);
    miniLen += n * M;
  }
  const nDir = Math.ceil((list.length + 1) / 4), nMiniFat = Math.ceil(miniFat.length / 128), nMini = Math.ceil(miniLen / S);
  const nBig = big.reduce((n, s) => n + Math.ceil(s.data.length / S), 0), nData = nDir + nMiniFat + nMini + nBig;
  let nFat = 1, nDif = 0;
  for (;;) { const f = Math.ceil((nData + nFat + nDif) / 128), d = f > 109 ? Math.ceil((f - 109) / 127) : 0; if (f === nFat && d === nDif) break; nFat = f; nDif = d; }
  const total = nFat + nDif + nData, out = new Uint8Array((total + 1) * S), dv = new DataView(out.buffer);
  const fat = new Uint32Array(nFat * 128).fill(FREESECT);
  for (let i = 0; i < nFat; i++) fat[i] = FATSECT;
  for (let i = 0; i < nDif; i++) fat[nFat + i] = DIFSECT;
  let at = nFat + nDif;
  const run = (n) => { const first = at; for (let i = 0; i < n; i++) fat[at + i] = i === n - 1 ? ENDOFCHAIN : at + i + 1; at += n; return n ? first : ENDOFCHAIN; };
  const dirStart = run(nDir), miniFatStart = run(nMiniFat), miniStart = run(nMini);
  for (const s of big) { s.start = run(Math.ceil(s.data.length / S)); out.set(s.data, (s.start + 1) * S); }
  // the header
  out.set(MAGIC, 0);
  dv.setUint16(24, 0x3e, true); dv.setUint16(26, 3, true); dv.setUint16(28, 0xfffe, true); dv.setUint16(30, 9, true); dv.setUint16(32, 6, true);
  dv.setUint32(44, nFat, true); dv.setUint32(48, dirStart, true); dv.setUint32(56, CUT, true);
  dv.setUint32(60, miniFatStart, true); dv.setUint32(64, nMiniFat, true); dv.setUint32(68, nDif ? nFat : ENDOFCHAIN, true); dv.setUint32(72, nDif, true);
  for (let i = 0; i < 109; i++) dv.setUint32(76 + 4 * i, i < nFat ? i : FREESECT, true);
  for (let d = 0; d < nDif; d++) {   // the sector numbers of the FAT past the header's 109, 127 a sector, then the next sector of this list
    const o = (nFat + d + 1) * S;
    for (let i = 0; i < 127; i++) { const k = 109 + d * 127 + i; dv.setUint32(o + 4 * i, k < nFat ? k : FREESECT, true); }
    dv.setUint32(o + 508, d + 1 < nDif ? nFat + d + 1 : ENDOFCHAIN, true);
  }
  for (let i = 0; i < fat.length; i++) dv.setUint32(S + 4 * i, fat[i], true);
  // the directory: the root entry (it owns the mini stream), then the streams
  const entry = (id, name, type, o) => {
    const p = (dirStart + 1) * S + 128 * id;
    for (let i = 0; i < name.length; i++) dv.setUint16(p + 2 * i, name.charCodeAt(i), true);
    dv.setUint16(p + 64, 2 * name.length + 2, true); out[p + 66] = type; out[p + 67] = o.red ? 0 : 1;
    dv.setUint32(p + 68, o.left ?? FREESECT, true); dv.setUint32(p + 72, o.right ?? FREESECT, true); dv.setUint32(p + 76, o.child ?? FREESECT, true);
    if (o.clsid) out.set(o.clsid.subarray(0, 16), p + 80);
    dv.setUint32(p + 116, o.start, true); dv.setUint32(p + 120, o.size, true);
  };
  for (let id = 0; id < nDir * 4; id++) { const p = (dirStart + 1) * S + 128 * id; dv.setUint32(p + 68, FREESECT, true); dv.setUint32(p + 72, FREESECT, true); dv.setUint32(p + 76, FREESECT, true); }
  // i18n-ignore: the OLE storage's root entry name (file format)
  entry(0, 'Root Entry', 5, { child: rootChild, clsid, start: miniStart, size: miniLen });
  list.forEach((s, i) => entry(i + 1, s.name, 2, { left: left[i], right: right[i], red: red[i], start: s.start, size: s.data.length }));
  for (let i = 0; i < miniFat.length; i++) dv.setUint32((miniFatStart + 1) * S + 4 * i, miniFat[i], true);
  for (let i = miniFat.length; i < nMiniFat * 128; i++) dv.setUint32((miniFatStart + 1) * S + 4 * i, FREESECT, true);
  let mo = 0;
  for (const s of small) { out.set(s.data, (miniStart + 1) * S + mo); mo += Math.ceil(s.data.length / M) * M; }
  return out;
}

/**
 * An enhanced metafile that is one bitmap: `img` = { w, h, rgb (rows top first, 3 bytes a pixel) }. Its natural size is the
 * bitmap at 96 pixels an inch, or smaller when that would pass 600 mm (the frame in the drawing gives the size shown).
 */
export function bitmapEmf(img) {
  const { w, h, rgb } = img, stride = (w * 3 + 3) & ~3;
  const dib = new Uint8Array(40 + stride * h), dd = new DataView(dib.buffer);
  dd.setUint32(0, 40, true); dd.setInt32(4, w, true); dd.setInt32(8, h, true); dd.setUint16(12, 1, true); dd.setUint16(14, 24, true); dd.setUint32(20, stride * h, true);
  dd.setInt32(24, 3780, true); dd.setInt32(28, 3780, true);   // 96 a inch, in pixels a metre
  for (let y = 0; y < h; y++) {   // a bitmap's rows go bottom first, each pixel blue, green, red
    let o = 40 + (h - 1 - y) * stride, i = y * w * 3;
    for (let x = 0; x < w; x++, o += 3, i += 3) { dib[o] = rgb[i + 2]; dib[o + 1] = rgb[i + 1]; dib[o + 2] = rgb[i]; }
  }
  // the reference device: 1920 × 1080 pixels at 96 a inch, unless the picture would then be over 600 mm
  const pxMm = Math.max(96 / 25.4, Math.max(w, h) / 600), devW = 1920, devH = 1080, mmW = Math.round(devW / pxMm), mmH = Math.round(devH / pxMm);
  const hdr = new Uint8Array(108), hv = new DataView(hdr.buffer);
  const bits = 8 + 72 + dib.length, size = 108 + bits + 20;
  hv.setUint32(0, 1, true); hv.setUint32(4, 108, true);
  hv.setInt32(16, w - 1, true); hv.setInt32(20, h - 1, true);                                             // bounds (device units, inclusive)
  hv.setInt32(32, Math.round(w * 100 * mmW / devW), true); hv.setInt32(36, Math.round(h * 100 * mmH / devH), true);   // frame, 0.01 mm
  hv.setUint32(40, 0x464d4520, true); hv.setUint32(44, 0x10000, true); hv.setUint32(48, size, true); hv.setUint32(52, 3, true); hv.setUint16(56, 1, true);
  hv.setInt32(72, devW, true); hv.setInt32(76, devH, true); hv.setInt32(80, mmW, true); hv.setInt32(84, mmH, true);
  hv.setInt32(100, mmW * 1000, true); hv.setInt32(104, mmH * 1000, true);
  // StretchDIBits: bounds, destination, source, where the bitmap's header and bits are in the record, colours as they are, copy, size
  const rec = joinBytes(u32le(81, bits, 0, 0, w - 1, h - 1, 0, 0, 0, 0, w, h, 80, 40, 120, dib.length - 40, 0, 0x00cc0020, w, h), dib);
  return joinBytes(hdr, rec, u32le(14, 20, 0, 16, 20));
}

const CLSID_STATIC_METAFILE = Uint8Array.from([0x19, 3, 0, 0, 0, 0, 0, 0, 0xc0, 0, 0, 0, 0, 0, 0, 0x46]);   // {00000319-0000-0000-C000-000000000046}

/**
 * The data of an OLE2FRAME for a picture: a static "Picture (Enhanced Metafile)" object holding `img` ({ w, h, rgb }) with
 * its frame at `corners` ([upper left, upper right, lower right, lower left], drawing units). `item`: its number among the
 * drawing's objects (1 for the first). The 128 bytes before the compound file are as a drawing written by AutoCAD 2018 or
 * later has them for such a picture: 81 55, the corners, the frame's width and height in 0.01 of a unit (two 16-bit numbers), the
 * item number, and the length of the compound file; the bytes between are the ones those files have.
 */
export function olePictureData(img, corners, { item = 1 } = {}) {
  const emf = bitmapEmf(img);
  // i18n-ignore: OLE user-type name written into the object stream (file format)
  const user = new TextEncoder().encode('Picture (Enhanced Metafile)\0');
  const compObj = joinBytes(Uint8Array.from([1, 0, 0xfe, 0xff, 3, 10, 0, 0, 0xff, 0xff, 0xff, 0xff]), CLSID_STATIC_METAFILE, u32le(user.length), user,
    u32le(0xffffffff, 14, 0, 0x71b239f4, 0, 0, 0));   // the clipboard format 14 (an enhanced metafile), no reserved text; the same three in Unicode: none
  const cfb = writeCfb([
    { path: '\x01Ole', data: u32le(0x02000001, 0, 0, 0, 0) },
    { path: 'CONTENTS', data: joinBytes(u32le(108), emf.subarray(0, 108), emf) },   // the size of the metafile's header, that header, then the whole metafile
    { path: '\x01CompObj', data: compObj },
  ], { clsid: CLSID_STATIC_METAFILE });
  const head = new Uint8Array(128), dv = new DataView(head.buffer);
  head[0] = 0x81; head[1] = 0x55;
  corners.forEach((p, i) => { dv.setFloat64(2 + 24 * i, p.x, true); dv.setFloat64(10 + 24 * i, p.y, true); dv.setFloat64(18 + 24 * i, p.z || 0, true); });
  const side = (a, b) => Math.min(65535, Math.max(1, Math.round(100 * Math.hypot(b.x - a.x, b.y - a.y))));
  dv.setUint16(98, side(corners[0], corners[1]), true); dv.setUint16(100, side(corners[0], corners[3]), true);
  head[107] = 1; dv.setUint32(110, Math.max(1, item | 0), true); head[120] = 1;
  dv.setUint32(124, cfb.length, true);
  return joinBytes(head, cfb);
}

// ---------------------------------------------------------------------------------------------- the object in the drawing

const b64chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function toB64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 3) {
    const n = (u8[i] << 16) | ((u8[i + 1] ?? 0) << 8) | (u8[i + 2] ?? 0);
    s += b64chars[n >> 18 & 63] + b64chars[n >> 12 & 63] + (i + 1 < u8.length ? b64chars[n >> 6 & 63] : '=') + (i + 2 < u8.length ? b64chars[n & 63] : '=');
  }
  return s;
}
export function fromB64(s) {
  const clean = String(s || '').replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor(clean.length * 3 / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n = [0, 1, 2, 3].map((k) => (i + k < clean.length ? b64chars.indexOf(clean[i + k]) : 0));
    const v = (n[0] << 18) | (n[1] << 12) | (n[2] << 6) | n[3];
    if (o < out.length) out[o++] = v >> 16 & 255;
    if (o < out.length) out[o++] = v >> 8 & 255;
    if (o < out.length) out[o++] = v & 255;
  }
  return out;
}

/** The OLE frame of a block: the closed poly carrying `ole`, or null. */
export const oleFrame = (block) => block?.entities?.find((e) => e.type === 'poly' && e.ole) || null;

// ---------------------------------------------------------------------------------------------- where a frame lies
// The data of an OLE2FRAME (a DWG's "OLE2 data", a DXF's groups 310) starts, before the compound file, with the drawing
// program's own header: the bytes 80 55 (81 55 in the 2018 files of a drawing from the reporter of FX.613), then the frame's four corners in the drawing — upper left, upper right, lower
// right, lower left — each three little-endian doubles (98 bytes so far). The DXF's groups 10 and 11 are the first and the
// third of them. Autodesk documents groups 10 / 11 but not this header; the layout was checked against published bytes of
// a DXF the other program wrote (its 10 / 11 equal corners 1 and 3 to the last bit). So it is believed only when every
// test below holds; data that fails one is kept as it is and the object is said not to be shown: no position is made up.

const CORNERS_END = 98;

/** → [upper left, upper right, lower right, lower left] as {x, y, z}, or null when the data does not clearly say. */
export function oleCorners(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (b.length < CORNERS_END || (b[0] !== 0x80 && b[0] !== 0x81) || b[1] !== 0x55) return null;   // FX.613: AutoCAD 2018 files put 81 55 here (the other bits of that byte are not known: only 80 and 81 are believed)
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const c = [0, 1, 2, 3].map((i) => ({ x: dv.getFloat64(2 + 24 * i, true), y: dv.getFloat64(10 + 24 * i, true), z: dv.getFloat64(18 + 24 * i, true) }));
  if (!c.every((p) => [p.x, p.y, p.z].every((v) => Number.isFinite(v) && Math.abs(v) < 1e15))) return null;
  const [ul, ur, lr, ll] = c;
  const ax = lr.x - ll.x, ay = lr.y - ll.y, bx = ul.x - ll.x, by = ul.y - ll.y;
  const w = Math.hypot(ax, ay), h = Math.hypot(bx, by), size = Math.max(w, h);
  if (!(Math.min(w, h) > 1e-9) || !(Math.abs(ax * by - ay * bx) > 1e-3 * w * h)) return null;   // a frame with an area
  if (Math.hypot(ul.x + lr.x - ur.x - ll.x, ul.y + lr.y - ur.y - ll.y) > 1e-6 * size) return null;   // opposite sides equal
  return c;
}

/** The same data with the frame's corners at `pts` (upper left, upper right, lower right, lower left; z is kept). Unchanged
 *  corners give back the very same bytes. */
export function oleWithCorners(bytes, pts) {
  const was = oleCorners(bytes);
  if (!was) return bytes;
  const size = Math.hypot(was[2].x - was[0].x, was[2].y - was[0].y);
  if (was.every((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y) <= 1e-9 * size)) return bytes;
  const out = new Uint8Array(bytes);
  const dv = new DataView(out.buffer);
  pts.forEach((p, i) => { dv.setFloat64(2 + 24 * i, p.x, true); dv.setFloat64(10 + 24 * i, p.y, true); });
  return out;
}

/** A picture's name in doc.pictures: from the picture's own bytes, so two drawings' objects never take each other's. */
function previewKey(prev) {
  let h = 0x811c9dc5;
  for (let i = 0; i < prev.bytes.length; i++) h = Math.imul(h ^ prev.bytes[i], 0x01000193);
  return 'ole-' + (h >>> 0).toString(16) + '-' + prev.bytes.length + '.' + ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/bmp': 'bmp', 'image/emf': 'emf', 'image/wmf': 'wmf' }[prev.mime] || 'bin');
}

/**
 * An object's data → its preview as doc.pictures keeps it ({ key, name, bytes, mime, w, h }), or null. The picture is the
 * bitmap the object cached, else the metafile it cached (what a spreadsheet range, a document or a chart keeps): then `mf`
 * is what the metafile draws (metafile.js readMetafile) and `w` × `h` its size in the metafile's own pixels; pictures.js
 * paints it from that at any zoom (paintMetafile), so it shows as the program that made it drew it.
 */
export function olePicture(data) {
  const prev = olePreview(data);
  if (!prev) {
    const found = oleMetafile(data);
    if (!found) return null;
    const { mf } = found, mime = mf.kind === 'emf' ? 'image/emf' : 'image/wmf';
    const rec = { bytes: found.bytes, mime, w: Math.max(1, Math.round(mf.rect.x1 - mf.rect.x0)), h: Math.max(1, Math.round(mf.rect.y1 - mf.rect.y0)), mf };
    const key = previewKey(rec);
    return { key, name: key, ...rec };
  }
  let w = prev.w, h = prev.h;
  if (prev.mime === 'image/jpeg') { const j = jpegInfo(prev.bytes); w = j?.w || 0; h = j?.h || 0; }
  if (!(w > 0 && h > 0)) return null;
  const key = previewKey(prev);
  return { key, name: key, bytes: prev.bytes, mime: prev.mime, w, h };
}

/**
 * An OLE object as the drawing holds it: an unnamed block `name` (frame + label) and a reference to it. The frame carries the
 * object's data (`ole`, base64) and, when the object cached a picture, where that picture goes (`pic`, like a picture block:
 * it is drawn the same way and the label shows only until it is). Where it lies: the data's own four corners (oleCorners;
 * a turned frame stays turned) — for a DXF only when they agree with its groups 10 / 11 — else `p1` / `p2`, the corners as
 * a DXF gives them (upper left, lower right). `o.dwg` ({ flags, mode }) marks an object read from a DWG.
 * → { block, insert, picture (the preview as doc.pictures wants it) | null }
 */
/**
 * The "ACAD" xdata AutoCAD attaches to an OLE (OLEBEGIN … OLEEND: plot quality, original size…), as it came, to write
 * back. Only [code, number|text] pairs.
 */
export function oleAcadXd(list) {
  if (!Array.isArray(list) || !list.length || list.length > 256) return null;
  const out = [];
  for (const it of list) {
    if (!Array.isArray(it) || it.length < 2) return null;
    const c = +it[0], v = it[1];
    if (!Number.isInteger(c) || c < 1000 || c > 1071 || !((typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 255))) return null;
    out.push([c, v]);
  }
  return out[0]?.[1] === 'OLEBEGIN' ? out : null;
}

export function oleParts(o, name) {
  const data = o.data instanceof Uint8Array ? o.data : new Uint8Array(o.data || []);
  let c = oleCorners(data);
  if (c && o.p1 && o.p2) {
    const near = 1e-6 * Math.hypot(c[2].x - c[0].x, c[2].y - c[0].y);
    if (Math.hypot(c[0].x - o.p1.x, c[0].y - o.p1.y) > near || Math.hypot(c[2].x - o.p2.x, c[2].y - o.p2.y) > near) c = null;   // the file's groups say elsewhere
  }
  if (!c) {
    const x0 = Math.min(o.p1.x, o.p2.x), x1 = Math.max(o.p1.x, o.p2.x), y0 = Math.min(o.p1.y, o.p2.y), y1 = Math.max(o.p1.y, o.p2.y);
    c = [{ x: x0, y: y1 }, { x: x1, y: y1 }, { x: x1, y: y0 }, { x: x0, y: y0 }];
  }
  const [ul, ur, lr, ll] = c;
  const w = Math.max(Math.hypot(lr.x - ll.x, lr.y - ll.y), 1e-9), h = Math.max(Math.hypot(ul.x - ll.x, ul.y - ll.y), 1e-9);
  const rot = Math.atan2(lr.y - ll.y, lr.x - ll.x);
  const title = oleTitle(data) || String(o.title || '').trim() || 'OLE';
  // the object's own picture: the bitmap it cached, or (FX.613) the metafile it cached. A page paints the metafile as it is — its
  // colours, fonts, clips and shading on white (pictures.js, metafile.js paintMetafile) — so the frame shows what the program that
  // made the object drew. Where nothing can paint (Node: the tests, the tools without a screen) the entities made of it are drawn
  // instead: they are in the block too, each naming the picture that stands for them (`mfp`; walk.js draws one or the other).
  const picture = olePicture(data);
  const mf = picture?.mf || null;
  const vec = mf ? metafileParts(mf, c, 'olemf', picture.key) : null;
  const drawn = vec && vec.entities.length ? vec : null;
  const th = Math.max(1e-9, Math.min(h / 6, w / Math.max(6, title.length + 6)));
  const frame = { type: 'poly', layer: '0', color: 0, closed: true, pts: [ll, lr, ur, ul].map((p) => ({ x: p.x, y: p.y, b: 0 })),
    ole: { data: toB64(data), title, kind: o.kind | 0, tile: o.tile | 0, ...(o.name ? { name: String(o.name) } : {}), ...(o.dwg ? { dwg: { flags: o.dwg.flags | 0, mode: o.dwg.mode | 0, ...(o.dwg.lock ? { lock: o.dwg.lock & 0xFF } : {}), ...(oleAcadXd(o.dwg.acad) ? { acad: oleAcadXd(o.dwg.acad) } : {}) } } : {}) },
    ...(picture ? { pic: { file: picture.key, x: ll.x, y: ll.y, ux: (lr.x - ll.x) / picture.w, uy: (lr.y - ll.y) / picture.w, vx: (ul.x - ll.x) / picture.h, vy: (ul.y - ll.y) / picture.h, w: picture.w, h: picture.h } } : {}) };
  const k = th * 0.4, k2 = th * 0.5;
  const label = { type: 'text', layer: '0', color: 0, x: ll.x + Math.cos(rot) * k - Math.sin(rot) * k2, y: ll.y + Math.sin(rot) * k + Math.cos(rot) * k2, h: th, rot: (rot + 2 * Math.PI) % (2 * Math.PI),
    s: picture ? title : title + ' (OLE)', ha: 'left', va: 'baseline', ...(picture ? { picName: true, picKey: picture.key } : {}) };
  if (drawn) return { block: { name, base: { x: 0, y: 0 }, entities: [frame, ...drawn.entities] }, insert: { type: 'insert', block: name, x: 0, y: 0, sx: 1, sy: 1, rot: 0 }, picture, pictures: drawn.pictures, vector: { drawn: drawn.drawn, skipped: drawn.skippedCount, names: drawn.skipped } };
  return { block: { name, base: { x: 0, y: 0 }, entities: [frame, label] }, pictures: [], vector: mf ? { drawn: 0, skipped: mf.skippedCount, names: mf.skipped } : null, insert: { type: 'insert', block: name, x: 0, y: 0, sx: 1, sy: 1, rot: 0 }, picture };
}

/** What a saved OLE2FRAME needs from a reference to an OLE block: corners (upper left, lower right) in world coordinates, and
 *  the data — with the corners inside it moved to where the reference now puts the frame, when the data holds them. */
export function oleForDxf(ref, block, mApply, insertMatrix) {
  const fr = oleFrame(block);
  if (!fr) return null;
  const m = insertMatrix(ref, block);
  const ps = fr.pts.map((p) => mApply(m, p));
  let data = fromB64(fr.ole.data), p1, p2, placed = false;
  if (oleCorners(data) && ps.length === 4) {
    const [ll, lr, ur, ul] = ps;   // the order oleParts made the frame in
    data = oleWithCorners(data, [ul, ur, lr, ll]);
    p1 = { x: ul.x, y: ul.y }; p2 = { x: lr.x, y: lr.y }; placed = true;
  } else {
    const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y);
    p1 = { x: Math.min(...xs), y: Math.max(...ys) }; p2 = { x: Math.max(...xs), y: Math.min(...ys) };
  }
  return { p1, p2, data, placed, dwg: fr.ole.dwg || null, title: fr.ole.title || '', kind: fr.ole.dwg ? 2 : fr.ole.kind || 2, tile: fr.ole.dwg ? 0 : fr.ole.tile || 0 };
}
