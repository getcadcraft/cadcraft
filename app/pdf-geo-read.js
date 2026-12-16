/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — PDF syntax, no words a person reads. */
/**
 * pdf-geo-read.js — the location block of a PDF page (MW.793; ISO 32000-2 geospatial features; plot-geo.js writes it).
 * pdf.js, which the app reads pages with, gives no way to a page's /VP, so this small reader follows the file itself:
 * Root → Pages → the page → /VP → the one viewport with a GEO measure. Only plainly stored objects are read (not object
 * streams or encrypted files). The file is untrusted: depth, counts and number of pages walked are bounded. No imports.
 *
 *   readPdfLocation(bytes, page = 1) → null (the file says nothing of a location)
 *                                    | { unreadable: true } (it does, in a form this cannot read)
 *                                    | { epsg | wkt, points: [{ px, py (the underlay's page points), lat, lon }] }
 */

const WS = /[\x00\t\n\f\r ]/, DELIM = /[\x00\t\n\f\r ()<>[\]{}/%]/;

/** One PDF value at s[at] → [value, end]. Dictionaries are Maps, names '/x', references { ref }. */
function value(s, at, depth = 0) {
  if (depth > 40) throw new Error('too deep');
  let i = at;
  for (;;) {
    while (i < s.length && WS.test(s[i])) i++;
    if (s[i] !== '%') break;
    while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i++;
  }
  const c = s[i];
  if (c === undefined) throw new Error('end');
  if (c === '<' && s[i + 1] === '<') {
    const d = new Map();
    i += 2;
    for (let n = 0; n < 5000; n++) {
      while (WS.test(s[i] || '')) i++;
      if (s[i] === '>' && s[i + 1] === '>') return [d, i + 2];
      const [k, j] = value(s, i, depth + 1);
      const [v, m] = value(s, j, depth + 1);
      if (typeof k !== 'string' || k[0] !== '/') throw new Error('key');
      d.set(k.slice(1), v);
      i = m;
    }
    throw new Error('too long');
  }
  if (c === '[') {
    const a = [];
    i++;
    while (a.length < 100000) {
      while (WS.test(s[i] || '')) i++;
      if (s[i] === ']') return [a, i + 1];
      const [v, j] = value(s, i, depth + 1);
      a.push(v);
      i = j;
    }
    throw new Error('too long');
  }
  if (c === '<') {
    const e = s.indexOf('>', i);
    if (e < 0) throw new Error('string');
    const hex = s.slice(i + 1, e).replace(/\s/g, '');
    let out = '';
    for (let k = 0; k < hex.length; k += 2) out += String.fromCharCode(parseInt(hex.slice(k, k + 2).padEnd(2, '0'), 16));
    return [{ str: text(out) }, e + 1];
  }
  if (c === '(') {
    let out = '', open = 1;
    const esc = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };
    for (i++; i < s.length && out.length < 200000; i++) {
      const ch = s[i];
      if (ch === '\\') {
        const nx = s[++i];
        const oct = /^[0-7]{1,3}/.exec(s.slice(i, i + 3));
        if (oct) { out += String.fromCharCode(parseInt(oct[0], 8)); i += oct[0].length - 1; }
        else if (nx === '\r' || nx === '\n') { if (nx === '\r' && s[i + 1] === '\n') i++; }
        else out += esc[nx] ?? nx;
      } else if (ch === '(') { open++; out += ch; }
      else if (ch === ')') { if (--open === 0) return [{ str: text(out) }, i + 1]; out += ch; }
      else out += ch;
    }
    throw new Error('string');
  }
  if (c === '/') {
    let j = i + 1;
    while (j < s.length && !DELIM.test(s[j])) j++;
    return [s.slice(i, j), j];
  }
  const ref = /^(\d{1,10})\s+(\d{1,5})\s+R(?![A-Za-z0-9])/.exec(s.slice(i, i + 40));
  if (ref) return [{ ref: +ref[1] }, i + ref[0].length];
  let j = i;
  while (j < s.length && !DELIM.test(s[j])) j++;
  if (j === i) throw new Error('syntax');
  const w = s.slice(i, j);
  return [/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w) ? Number(w) : w === 'true' ? true : w === 'false' ? false : null, j];
}
/** A PDF text string's characters (UTF-16BE when it starts with its mark). */
function text(raw) {
  if (raw.charCodeAt(0) !== 0xfe || raw.charCodeAt(1) !== 0xff) return raw;
  let out = '';
  for (let i = 2; i + 1 < raw.length; i += 2) out += String.fromCharCode((raw.charCodeAt(i) << 8) | raw.charCodeAt(i + 1));
  return out;
}

export function readPdfLocation(bytes, pageNo = 1) {
  // one character for each byte (latin1 decoders map 0x80–0x9F elsewhere, which only matters inside non-ASCII strings)
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  if (!/\/GPTS(?![A-Za-z])|\/Subtype\s*\/GEO(?![A-Za-z])/.test(s)) return null;
  const bad = { unreadable: true };
  try {
    const where = new Map();   // object number → where its value starts (the last definition wins: later updates)
    for (const m of s.matchAll(/(?<![0-9])(\d{1,10})[\x00\t\n\f\r ]+\d{1,5}[\x00\t\n\f\r ]+obj(?![A-Za-z])/g)) where.set(+m[1], m.index + m[0].length);
    const get = (v) => {
      for (let n = 0; v && typeof v === 'object' && 'ref' in v && n < 20; n++) v = where.has(v.ref) ? value(s, where.get(v.ref))[0] : null;
      return v;
    };
    const dict = (v) => { const d = get(v); return d instanceof Map ? d : null; };
    const nums = (v) => { const a = get(v); const out = Array.isArray(a) ? a.map(get) : null; return out && out.every((x) => Number.isFinite(x)) ? out : null; };
    const roots = [...s.matchAll(/\/Root\s+(\d{1,10})\s+\d{1,5}\s+R/g)];
    if (!roots.length) return bad;
    // the page: the tree in order; MediaBox, CropBox and Rotate come down from above
    let seen = 0, left = pageNo, found = null;
    const walk = (node, inherit, depth) => {
      if (found || !node || depth > 40 || ++seen > 20000) return;
      const own = { ...inherit };
      for (const k of ['MediaBox', 'CropBox', 'Rotate']) if (node.has(k)) own[k] = node.get(k);
      if (node.get('Type') === '/Page') { if (--left === 0) found = { page: node, ...own }; return; }
      const count = get(node.get('Count'));
      if (Number.isInteger(count) && count < left) { left -= count; return; }
      for (const kid of get(node.get('Kids')) || []) walk(dict(kid), own, depth + 1);
    };
    walk(dict(dict({ ref: +roots[roots.length - 1][1] })?.get('Pages')), {}, 0);
    if (!found) return bad;
    const vps = get(found.page.get('VP'));
    if (!vps) return null;   // the location is on another page
    const geo = (Array.isArray(vps) ? vps : []).map(dict).filter((v) => v && dict(v.get('Measure'))?.get('Subtype') === '/GEO');
    if (geo.length !== 1) return bad;
    const media = nums(found.CropBox) || nums(found.MediaBox), bbox = nums(geo[0].get('BBox'));
    if (!media || bbox?.length !== 4 || (get(found.Rotate) || 0) % 360 !== 0 || (get(found.page.get('UserUnit')) ?? 1) !== 1) return bad;
    const measure = dict(geo[0].get('Measure'));
    const gpts = nums(measure.get('GPTS')), bounds = nums(measure.get('Bounds'));
    const lpts = nums(measure.get('LPTS')) || bounds || [0, 0, 0, 1, 1, 1, 1, 0];
    if (!gpts || gpts.length < 4 || gpts.length % 2 || lpts.length !== gpts.length) return bad;
    const gcs = dict(measure.get('GCS'));
    const epsg = get(gcs?.get('EPSG')), wkt = get(gcs?.get('WKT'))?.str;
    if (!(Number.isInteger(epsg) && epsg > 0) && !wkt) return bad;
    const x0 = Math.min(bbox[0], bbox[2]), y0 = Math.min(bbox[1], bbox[3]), w = Math.abs(bbox[2] - bbox[0]), h = Math.abs(bbox[3] - bbox[1]);
    const ox = Math.min(media[0], media[2]), oy = Math.min(media[1], media[3]);
    const points = [];
    for (let i = 0; i < gpts.length; i += 2) {
      const lat = gpts[i], lon = gpts[i + 1];
      if (Math.abs(lat) > 90 || Math.abs(lon) > 360) return bad;
      points.push({ px: x0 + lpts[i] * w - ox, py: y0 + lpts[i + 1] * h - oy, lat, lon });
    }
    return { ...(Number.isInteger(epsg) && epsg > 0 ? { epsg } : { wkt }), points };
  } catch { return bad; }
}
