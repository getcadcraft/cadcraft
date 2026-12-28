/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — box names, XML element names and reason keys, no words a person reads. */
/**
 * jp2-read.js — the parts of a JPEG 2000 file CadCraft reads itself (MW.1520). DOM-free, imports nothing: the pixels are
 * decoded elsewhere (jp2-decode.js), the place in a drawing is worked out in jp2-place.js. File data is untrusted.
 *
 *   isJpeg2000(bytes)  a JP2 file (boxes) or a bare codestream (.j2k)
 *   readJp2(bytes)     → { kind: 'jp2'|'j2k', w, h, channels, depth, levels, geo: Uint8Array|null, xml: [text] } or null
 *   geotiffTags(bytes) the location tags of the tiny TIFF in a GeoJP2 box (no pixels are read)
 *   geoJp2Location(tiff) / gmlLocation(xmlTexts) → { gt, code, geographic, linear, source } or null
 *
 * `gt` is a six-number affine from pixel to map with (0, 0) at the outer corner of the top-left pixel:
 * x = gt[0] + u·gt[1] + v·gt[2], y = gt[3] + u·gt[4] + v·gt[5] (u along the width, v down).
 */
export const JP2_EXT = /\.(jp2|j2k|jpx)$/i;
/** The box id of the georeferencing `uuid` box. */
export const GEO_UUID = [0xb1, 0x4b, 0xf8, 0xbd, 0x08, 0x3d, 0x4b, 0x43, 0xa5, 0xae, 0x8c, 0xd7, 0xd5, 0xa6, 0xce, 0x03];
const SIGNATURE = [0, 0, 0, 12, 0x6a, 0x50, 0x20, 0x20, 0x0d, 0x0a, 0x87, 0x0a];

const bytesOf = (b) => (b instanceof Uint8Array ? b : new Uint8Array(b || []));
const isCodestream = (b, at = 0) => b[at] === 0xff && b[at + 1] === 0x4f && b[at + 2] === 0xff && b[at + 3] === 0x51;
export function isJpeg2000(bytes) {
  const b = bytesOf(bytes);
  return b.length > 12 && (SIGNATURE.every((v, i) => b[i] === v) || isCodestream(b));
}

/** The main header of a codestream starting at `at`: size, components and the number of halvings it holds. */
function codestream(b, at) {
  if (!isCodestream(b, at) || at + 42 > b.length) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const s = at + 2;   // the SIZ marker
  const xsiz = dv.getUint32(s + 6), ysiz = dv.getUint32(s + 10), x0 = dv.getUint32(s + 14), y0 = dv.getUint32(s + 18), comps = dv.getUint16(s + 38);
  if (!(xsiz > x0 && ysiz > y0) || !comps) return null;
  const out = { w: xsiz - x0, h: ysiz - y0, x0, y0, channels: comps, depth: s + 40 < b.length ? (b[s + 40] & 127) + 1 : 8, levels: 0 };
  let p = s + 2 + dv.getUint16(s + 2);
  while (p + 4 <= b.length && b[p] === 0xff && b[p + 1] !== 0x90 && b[p + 1] !== 0xd9) {
    if (b[p + 1] === 0x52 && p + 9 < b.length) { out.levels = Math.min(32, b[p + 9]); break; }   // COD: decomposition levels
    p += 2 + dv.getUint16(p + 2);
  }
  return out;
}

export function readJp2(bytes) {
  const b = bytesOf(bytes);
  if (isCodestream(b)) { const c = codestream(b, 0); return c ? { kind: 'j2k', ...c, geo: null, xml: [] } : null; }
  if (!isJpeg2000(b)) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out = { kind: 'jp2', geo: null, xml: [] };
  let header = null, stream = null, boxes = 0;
  const walk = (from, to, deep) => {
    let p = from;
    while (p + 8 <= to && boxes++ < 4000) {
      let len = dv.getUint32(p), head = 8;
      const type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
      if (len === 1) { if (p + 16 > to) return; len = dv.getUint32(p + 8) * 4294967296 + dv.getUint32(p + 12); head = 16; }
      else if (len === 0) len = to - p;
      if (len < head) return;
      const end = Math.min(to, p + len), at = p + head;
      if (type === 'jp2h' || type === 'asoc') { if (deep < 6) walk(at, end, deep + 1); }
      else if (type === 'ihdr' && at + 11 <= end) header = { h: dv.getUint32(at), w: dv.getUint32(at + 4), channels: dv.getUint16(at + 8), depth: b[at + 10] === 255 ? 0 : (b[at + 10] & 127) + 1 };
      else if (type === 'jp2c' && !stream) stream = codestream(b, at);
      else if (type === 'uuid' && at + 16 < end && GEO_UUID.every((v, i) => b[at + i] === v)) out.geo ||= b.subarray(at + 16, end);
      else if (type === 'xml ' && end - at < 2e6) out.xml.push(new TextDecoder().decode(b.subarray(at, end)));
      p += len;
    }
  };
  walk(0, b.length, 0);
  const size = stream || header;
  if (!size || !(size.w > 0 && size.h > 0)) return null;
  return { ...out, w: size.w, h: size.h, x0: stream?.x0 || 0, y0: stream?.y0 || 0, channels: header?.channels || size.channels, depth: header?.depth || size.depth, levels: stream?.levels || 0, broken: !stream };
}

/** Halvings needed to bring w × h under `max` pixels. */
export function reductionFor(w, h, max) {
  let r = 0;
  while (r < 30 && Math.ceil(w / 2 ** r) * Math.ceil(h / 2 ** r) > max) r++;
  return r;
}

export function geotiffTags(bytes) {
  const b = bytesOf(bytes);
  if (b.length < 8 || !((b[0] === 0x49 && b[1] === 0x49) || (b[0] === 0x4d && b[1] === 0x4d))) return null;
  const le = b[0] === 0x49, dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (dv.getUint16(2, le) !== 42) return null;
  const ifd = dv.getUint32(4, le);
  if (ifd + 2 > b.length) return null;
  const n = dv.getUint16(ifd, le), tags = {};
  const SIZE = { 2: 1, 3: 2, 4: 4, 12: 8 };
  for (let i = 0; i < n && ifd + 14 + i * 12 <= b.length; i++) {
    const e = ifd + 2 + i * 12, tag = dv.getUint16(e, le), type = dv.getUint16(e + 2, le), count = dv.getUint32(e + 4, le);
    const size = SIZE[type];
    if (!size || count > 4096) continue;
    const at = size * count <= 4 ? e + 8 : dv.getUint32(e + 8, le);
    if (at + size * count > b.length) continue;
    if (type === 2) { tags[tag] = new TextDecoder('latin1').decode(b.subarray(at, at + count)).replace(/\0+$/, ''); continue; }
    tags[tag] = Array.from({ length: count }, (_, k) => (type === 3 ? dv.getUint16(at + k * 2, le) : type === 4 ? dv.getUint32(at + k * 4, le) : dv.getFloat64(at + k * 8, le)));
  }
  return { scale: tags[33550] || null, tie: tags[33922] || null, matrix: tags[34264] || null, keys: geoKeys(tags[34735]) };
}

/** The GeoKey directory → { id: value } for the keys kept as short numbers. */
function geoKeys(dir) {
  if (!dir || dir.length < 4) return null;
  const out = {};
  for (let i = 4; i + 3 < dir.length && (i - 4) / 4 < dir[3]; i += 4) if (dir[i + 1] === 0) out[dir[i]] = dir[i + 3];
  return out;
}

const usable = (gt) => gt.every(Number.isFinite) && Math.abs(gt[1] * gt[5] - gt[2] * gt[4]) > 1e-30;

export function geoJp2Location(tiff) {
  const t = tiff ? geotiffTags(tiff) : null;
  if (!t) return null;
  let gt = null;
  const m = t.matrix;
  if (m?.length >= 8) gt = [m[3], m[0], m[1], m[7], m[4], m[5]];
  else if (t.scale?.length >= 2 && t.tie?.length >= 6) {
    const [i, j, , x, y] = t.tie, [sx, sy] = t.scale;
    gt = [x - i * sx, sx, 0, y + j * sy, 0, -sy];
  }
  if (!gt || !usable(gt)) return null;
  const k = t.keys || {};
  if (k[1025] === 2) { gt[0] -= (gt[1] + gt[2]) / 2; gt[3] -= (gt[4] + gt[5]) / 2; }   // a value stands for a point: the pixel's middle
  return { gt, keys: t.keys, source: 'geojp2' };
}

export function gmlLocation(texts) {
  for (const x of texts || []) {
    const grid = x.match(/<(?:[\w-]+:)?RectifiedGrid\b[\s\S]*?<\/(?:[\w-]+:)?RectifiedGrid\s*>/)?.[0];
    if (!grid) continue;
    const nums = (s) => String(s || '').trim().split(/[\s,]+/).map(Number);
    const origin = nums(grid.match(/<(?:[\w-]+:)?pos\b[^>]*>([^<]*)</)?.[1]);
    const off = [...grid.matchAll(/<(?:[\w-]+:)?offsetVector\b[^>]*>([^<]*)</g)].map((m) => nums(m[1]));
    if (origin.length < 2 || off.length < 2) continue;
    const srs = grid.match(/srsName\s*=\s*["']([^"']*)["']/)?.[1] || x.match(/srsName\s*=\s*["']([^"']*)["']/)?.[1] || '';
    const code = +(srs.match(/EPSG\D+(?:[\d.]+\D+)?(\d{4,6})\s*$/i)?.[1] || 0) || null;
    const geographic = !!code && code >= 4000 && code < 5000;
    // the long form of a latitude / longitude system's name gives latitude first
    const swap = geographic && /^urn:/i.test(srs), p = (v) => (swap ? [v[1], v[0]] : v);
    const o = p(origin), a = p(off[0]), c = p(off[1]);
    const gt = [o[0] - (a[0] + c[0]) / 2, a[0], c[0], o[1] - (a[1] + c[1]) / 2, a[1], c[1]];   // the origin is the first pixel's middle
    if (usable(gt)) return { gt, code, source: 'gml' };
  }
  return null;
}

export const SIDECAR_EXT = /\.(j2w|jpw|jp2w|jkw|jxw|jpxw|j2kw|wld|prj)$/i;
const stem = (n) => String(n).split(/[\\/]/).pop().replace(/\.[^.]+$/, '').toLowerCase();

/** The world file and .prj among `files` ({ name, bytes }) that belong to the picture `name` → { world, prj } (texts). */
export function sidecarsFor(name, files) {
  const out = {};
  for (const f of files || []) {
    if (!SIDECAR_EXT.test(f.name) || stem(f.name.replace(/\.(jp2|j2k|jpx)(?=\.wld$)/i, '')) !== stem(name)) continue;
    const text = new TextDecoder().decode(f.bytes);
    if (/\.prj$/i.test(f.name)) out.prj ||= text; else out.world ||= text;
  }
  return out;
}
