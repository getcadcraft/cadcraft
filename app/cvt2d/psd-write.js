/* SPDX-License-Identifier: Apache-2.0 */
/**
 * psd-write.js (MW.1344): write layered picture files, RGB 8 bit: .psd (version 1), or .psb (version 2) above 30,000
 * pixels a side. Our own writer from the file format's published description. No DOM.
 *
 *   writePsd({ width, height, dpi, layers }) → { bytes, version, merged }   merged = { width, height, rgba }
 *     layers (bottom first): { name, left, top, width, height, rgba, opacity (0–255), blend, visible, groupPath? }
 *   composePsd(width, height, layers) → RGBA of the visible layers, with their opacity and blend modes
 *
 * Each channel is PackBits-packed. Groups are written as their end marker, their layers, then the folder record.
 */
import { BLEND_KEYS } from './psd-read.js';

const KEY_OF = Object.fromEntries(Object.entries(BLEND_KEYS).map(([k, v]) => [v, k]));

// ---------------------------------------------------------------------------------------------- blending
const sep = {
  normal: (b, s) => s, dissolve: (b, s) => s, 'pass-through': (b, s) => s,
  multiply: (b, s) => b * s,
  screen: (b, s) => b + s - b * s,
  darken: (b, s) => Math.min(b, s),
  lighten: (b, s) => Math.max(b, s),
  difference: (b, s) => Math.abs(b - s),
  exclusion: (b, s) => b + s - 2 * b * s,
  'color-dodge': (b, s) => (b === 0 ? 0 : s >= 1 ? 1 : Math.min(1, b / (1 - s))),
  'color-burn': (b, s) => (b >= 1 ? 1 : s <= 0 ? 0 : 1 - Math.min(1, (1 - b) / s)),
  'hard-light': (b, s) => (s <= 0.5 ? b * 2 * s : b + (2 * s - 1) - b * (2 * s - 1)),
  overlay: (b, s) => sep['hard-light'](s, b),
  'soft-light': (b, s) => (s <= 0.5 ? b - (1 - 2 * s) * b * (1 - b) : b + (2 * s - 1) * ((b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b)) - b)),
  'linear-dodge': (b, s) => Math.min(1, b + s),
  'linear-burn': (b, s) => Math.max(0, b + s - 1),
  'vivid-light': (b, s) => (s <= 0.5 ? sep['color-burn'](b, 2 * s) : sep['color-dodge'](b, 2 * s - 1)),
  'linear-light': (b, s) => Math.max(0, Math.min(1, b + 2 * s - 1)),
  'pin-light': (b, s) => (s <= 0.5 ? Math.min(b, 2 * s) : Math.max(b, 2 * s - 1)),
  'hard-mix': (b, s) => (b + s >= 1 ? 1 : 0),
  subtract: (b, s) => Math.max(0, b - s),
  divide: (b, s) => (s <= 0 ? 1 : Math.min(1, b / s)),
};
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const clipColor = (c) => {
  const l = lum(c), n = Math.min(...c), x = Math.max(...c);
  if (n < 0) c = c.map((v) => l + ((v - l) * l) / (l - n));
  if (x > 1) c = c.map((v) => l + ((v - l) * (1 - l)) / (x - l));
  return c;
};
const setLum = (c, l) => clipColor(c.map((v) => v + l - lum(c)));
const sat = (c) => Math.max(...c) - Math.min(...c);
const setSat = (c, s) => {
  const mx = Math.max(...c), mn = Math.min(...c);
  return c.map((v) => (mx > mn ? ((v - mn) * s) / (mx - mn) : 0));
};
const whole = {
  hue: (b, s) => setLum(setSat(s, sat(b)), lum(b)),
  saturation: (b, s) => setLum(setSat(b, sat(s)), lum(b)),
  color: (b, s) => setLum(s, lum(b)),
  luminosity: (b, s) => setLum(b, lum(s)),
  'darker-color': (b, s) => (lum(s) < lum(b) ? s : b),
  'lighter-color': (b, s) => (lum(s) > lum(b) ? s : b),
};

/** The visible layers composed bottom first over a clear canvas → RGBA (straight alpha). */
export function composePsd(width, height, layers) {
  const out = new Uint8Array(width * height * 4);
  for (const l of layers) {
    if (l.visible === false || !l.rgba) continue;
    const op = (l.opacity ?? 255) / 255;
    if (!op) continue;
    const f = sep[l.blend], g = whole[l.blend], src = l.rgba;
    const x0 = Math.max(0, -l.left), x1 = Math.min(l.width, width - l.left), y0 = Math.max(0, -l.top), y1 = Math.min(l.height, height - l.top);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * l.width + x) * 4, o = ((y + l.top) * width + x + l.left) * 4;
      const as = (src[i + 3] / 255) * op;
      if (!as) continue;
      const ab = out[o + 3] / 255;
      if (ab === 0 || (!g && (!f || f === sep.normal))) {
        if (as === 1 || ab === 0) { out[o] = src[i]; out[o + 1] = src[i + 1]; out[o + 2] = src[i + 2]; out[o + 3] = Math.round(as * 255); continue; }
      }
      const ar = as + ab * (1 - as);
      let mix = null;
      if (g && ab) mix = g([out[o] / 255, out[o + 1] / 255, out[o + 2] / 255], [src[i] / 255, src[i + 1] / 255, src[i + 2] / 255]);
      for (let k = 0; k < 3; k++) {
        const cb = out[o + k] / 255, cs = src[i + k] / 255;
        const blended = !ab ? cs : mix ? mix[k] : f ? f(cb, cs) : cs;
        const c = ((1 - as) * ab * cb + (1 - ab) * as * cs + as * ab * blended) / ar;
        out[o + k] = Math.round(Math.max(0, Math.min(1, c)) * 255);
      }
      out[o + 3] = Math.round(ar * 255);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------- writing
class Out {
  constructor() { this.parts = []; this.n = 0; }
  bytes(b) { this.parts.push(b); this.n += b.length; return this; }
  u8(v) { return this.bytes(Uint8Array.of(v & 255)); }
  u16(v) { return this.bytes(Uint8Array.of((v >> 8) & 255, v & 255)); }
  u32(v) { return this.bytes(Uint8Array.of((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255)); }
  len(v, wide) { if (wide) this.u32(Math.floor(v / 4294967296)); return this.u32(v % 4294967296); }
  str(s) { return this.bytes(Uint8Array.from(s, (c) => c.charCodeAt(0) & 255)); }
  done() { const o = new Uint8Array(this.n); let at = 0; for (const p of this.parts) { o.set(p, at); at += p.length; } return o; }
}

/** One row PackBits-packed. */
export function packBits(row) {
  const out = new Uint8Array(row.length + Math.ceil(row.length / 128) + 1);
  let o = 0, i = 0;
  const n = row.length;
  while (i < n) {
    let run = 1;
    while (run < 128 && i + run < n && row[i + run] === row[i]) run++;
    if (run >= 3 || (run === 2 && i + 2 === n)) { out[o++] = 257 - run; out[o++] = row[i]; i += run; continue; }
    let j = i;
    while (j < n && j - i < 128 && !(j + 2 < n && row[j] === row[j + 1] && row[j] === row[j + 2])) j++;
    out[o++] = j - i - 1;
    out.set(row.subarray(i, j), o); o += j - i; i = j;
  }
  return out.subarray(0, o);
}

/** A channel of an RGBA buffer → { counts: Out, rows: Out } (PackBits rows). */
function packPlane(rgba, w, h, ch, wide) {
  const counts = new Out(), rows = new Out(), row = new Uint8Array(w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) row[x] = rgba[(y * w + x) * 4 + ch];
    const p = packBits(row);
    if (wide) counts.u32(p.length); else counts.u16(p.length);
    rows.bytes(p.slice());
  }
  return { counts: counts.done(), rows: rows.done() };
}

function block(out, key, data) {
  out.str('8BIM').str(key).u32(data.length + (data.length & 1));
  out.bytes(data);
  if (data.length & 1) out.u8(0);
}

function recordExtra(rec) {
  const x = new Out();
  x.u32(0);   // no mask
  x.u32(0);   // no blending ranges
  const short = new TextEncoder().encode(rec.name).slice(0, 255);
  x.u8(short.length).bytes(short).bytes(new Uint8Array((4 - ((short.length + 1) % 4)) % 4));
  const u = new Out();
  u.u32(rec.name.length);
  for (let i = 0; i < rec.name.length; i++) u.u16(rec.name.charCodeAt(i));
  block(x, 'luni', u.done());
  block(x, 'lyid', new Out().u32(rec.id).done());
  if (rec.section) block(x, 'lsct', new Out().u32(rec.section).str('8BIM').str(rec.section === 3 ? 'norm' : 'pass').done());
  return x.done();
}

/** The layers with their group markers, bottom first. */
function records(layers) {
  const out = [], open = [];
  const close = () => { const name = open.pop(); out.push({ name, section: 1, blend: 'pass-through', opacity: 255, visible: true }); };
  for (const l of layers) {
    const path = l.groupPath || [];
    let same = 0;
    while (same < open.length && same < path.length && open[same] === path[same]) same++;
    while (open.length > same) close();
    for (const g of path.slice(same)) { open.push(g); out.push({ name: '</group>', section: 3, blend: 'normal', opacity: 255, visible: true }); }
    out.push({ ...l });
  }
  while (open.length) close();
  out.forEach((r, i) => { r.id = i + 1; });
  return out;
}

export function writePsd({ width, height, dpi = 72, layers }) {
  const wide = width > 30000 || height > 30000;
  const version = wide ? 2 : 1;
  const recs = records(layers);
  const merged = composePsd(width, height, layers);
  let clear = false;
  for (let i = 3; i < merged.length; i += 4) if (merged[i] !== 255) { clear = true; break; }

  const info = new Out(), pixels = new Out();
  info.u16(clear ? (-recs.length) & 0xffff : recs.length);
  for (const r of recs) {
    const w = r.section ? 0 : r.width, h = r.section ? 0 : r.height, left = r.section ? 0 : r.left, top = r.section ? 0 : r.top;
    const chans = [];
    for (const [id, k] of [[-1, 3], [0, 0], [1, 1], [2, 2]]) {
      const data = new Out();
      data.u16(w && h ? 1 : 0);
      if (w && h) { const p = packPlane(r.rgba, w, h, k, wide); data.bytes(p.counts).bytes(p.rows); }
      const d = data.done();
      chans.push({ id, n: d.length });
      pixels.bytes(d);
    }
    info.u32(top >>> 0).u32(left >>> 0).u32((top + h) >>> 0).u32((left + w) >>> 0).u16(chans.length);
    for (const ch of chans) info.u16(ch.id & 0xffff).len(ch.n, wide);
    const key = r.section === 1 ? 'pass' : KEY_OF[r.blend] || (String(r.blend || 'normal').length <= 4 ? String(r.blend).padEnd(4) : 'norm');
    info.str('8BIM').str(key).u8(r.opacity ?? 255).u8(0).u8(r.visible === false ? 2 : 0).u8(0);
    const extra = recordExtra(r);
    info.u32(extra.length).bytes(extra);
  }
  const body = pixels.done();
  info.bytes(body);
  if (info.n & 1) info.u8(0);
  const layerInfo = info.done();

  const out = new Out();
  const nch = clear ? 4 : 3;
  out.str('8BPS').u16(version).bytes(new Uint8Array(6)).u16(nch).u32(height).u32(width).u16(8).u16(3);
  out.u32(0);   // no color mode data
  const res = new Out();
  const fixed = Math.round(dpi * 65536) >>> 0;
  res.str('8BIM').u16(1005).u16(0).u32(16).u32(fixed).u16(1).u16(1).u32(fixed).u16(1).u16(1);
  const resData = res.done();
  out.u32(resData.length).bytes(resData);
  const lw = wide ? 8 : 4;
  out.len(lw + layerInfo.length + 4, wide).len(layerInfo.length, wide).bytes(layerInfo).u32(0);
  out.u16(1);
  const planes = [];
  for (let k = 0; k < nch; k++) planes.push(packPlane(merged, width, height, k, wide));
  for (const p of planes) out.bytes(p.counts);
  for (const p of planes) out.bytes(p.rows);
  return { bytes: out.done(), version, merged: { width, height, rgba: merged } };
}
