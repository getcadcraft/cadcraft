/* SPDX-License-Identifier: Apache-2.0 */
/**
 * psd-read.js (MW.1344): layered picture files (.psd, version 1; .psb, version 2), our own reader from the file format's
 * published description. No DOM. All numbers are big-endian. The file is untrusted: every read is bounds checked.
 *
 *   await readPsd(bytes, { budget? }) → {
 *     version, width, height, depth, mode, dpi (72 when the file says nothing),
 *     layers: [{ name, left, top, width, height, rgba, opacity (0–255), blend, visible, groupPath: [names, outermost first] }],
 *       (bottom layer first)
 *     merged: { width, height, rgba } | null,       the flattened picture stored at the end of the file
 *     report: { adjustments: {key: n}, effects: {key: n}, empty: n, masks: n, clipped: n, groupSettings: n, noMerged: bool }
 *   }
 * A failure throws PsdError: .code ('notpsd' | 'short' | 'unsupported' | 'toobig' | 'bad') and .detail.
 * opt.budget = the most pixels unpacked in all (PIXEL_BUDGET); opt.merged = false skips the flattened picture,
 * opt.layers = false skips the layers' pixels (the flattened picture only).
 */
export const PIXEL_BUDGET = 120e6;

export class PsdError extends Error {
  constructor(code, detail = '') { super(code + (detail ? ': ' + detail : '')); this.name = 'PsdError'; this.code = code; this.detail = detail; }
}

/** The file's blend keys ↔ the names CadCraft keeps (the canvas composite names where it has one). */
export const BLEND_KEYS = {
  norm: 'normal', 'mul ': 'multiply', scrn: 'screen', over: 'overlay', dark: 'darken', lite: 'lighten', diff: 'difference', smud: 'exclusion',
  'div ': 'color-dodge', idiv: 'color-burn', hLit: 'hard-light', sLit: 'soft-light', 'hue ': 'hue', 'sat ': 'saturation', colr: 'color', 'lum ': 'luminosity',
  lddg: 'linear-dodge', lbrn: 'linear-burn', diss: 'dissolve', pass: 'pass-through', dkCl: 'darker-color', lgCl: 'lighter-color', vLit: 'vivid-light',
  lLit: 'linear-light', pLit: 'pin-light', hMix: 'hard-mix', fsub: 'subtract', fdiv: 'divide',
};

// additional-information blocks whose length takes 8 bytes in version 2
const WIDE = new Set(['LMsk', 'Lr16', 'Lr32', 'Layr', 'Mt16', 'Mt32', 'Mtrn', 'Alph', 'FMsk', 'lnk2', 'FEid', 'FXid', 'PxSD']);
const ADJUST = new Set(['levl', 'curv', 'brit', 'blnc', 'hue ', 'hue2', 'selc', 'thrs', 'nvrt', 'post', 'mixr', 'grdm', 'phfl', 'expA', 'vibA', 'blwh', 'clrL', 'CgEd', 'SoCo', 'GdFl', 'PtFl']);
const EFFECT = new Set(['lrFX', 'lfx2', 'lmfx']);

class Cursor {
  constructor(b) { this.b = b; this.v = new DataView(b.buffer, b.byteOffset, b.byteLength); this.at = 0; }
  need(n) { if (!(n >= 0) || this.at + n > this.b.length) throw new PsdError('short'); }
  u8() { this.need(1); return this.b[this.at++]; }
  u16() { this.need(2); const x = this.v.getUint16(this.at); this.at += 2; return x; }
  i16() { this.need(2); const x = this.v.getInt16(this.at); this.at += 2; return x; }
  u32() { this.need(4); const x = this.v.getUint32(this.at); this.at += 4; return x; }
  i32() { this.need(4); const x = this.v.getInt32(this.at); this.at += 4; return x; }
  /** A length: 4 bytes, or 8 when `wide`. */
  len(wide) { if (!wide) return this.u32(); const hi = this.u32(), lo = this.u32(), n = hi * 4294967296 + lo; if (n > Number.MAX_SAFE_INTEGER) throw new PsdError('bad', 'length'); return n; }
  str(n) { this.need(n); let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(this.b[this.at++]); return s; }
  take(n) { this.need(n); const out = this.b.subarray(this.at, this.at + n); this.at += n; return out; }
  skip(n) { this.need(n); this.at += n; }
}

async function inflate(bytes) {
  try {
    const ds = new DecompressionStream('deflate');
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer());
  } catch { throw new PsdError('bad', 'zip'); }
}

/** PackBits: `src` into exactly `out`. */
export function unpackBits(src, out) {
  let i = 0, o = 0;
  while (o < out.length) {
    if (i >= src.length) throw new PsdError('short', 'packbits');
    const n = src[i++];
    if (n < 128) { const c = n + 1; if (i + c > src.length || o + c > out.length) throw new PsdError('bad', 'packbits'); out.set(src.subarray(i, i + c), o); i += c; o += c; }
    else if (n > 128) { const c = 257 - n; if (i >= src.length || o + c > out.length) throw new PsdError('bad', 'packbits'); out.fill(src[i++], o, o + c); o += c; }
  }
  return out;
}

const rowBytes = (w, depth) => (depth === 1 ? Math.ceil(w / 8) : w * (depth / 8));

/** Zip with prediction, undone in place. 8 and 16 bit: each sample is a step from the one before; 32 bit: byte steps over the row, then the four byte planes back together. */
function unpredict(raw, w, h, depth) {
  const stride = rowBytes(w, depth);
  for (let y = 0; y < h; y++) {
    const at = y * stride;
    if (depth === 16) {
      let prev = 0;
      for (let x = 0; x < w; x++) { const o = at + 2 * x; prev = (prev + ((raw[o] << 8) | raw[o + 1])) & 0xffff; raw[o] = prev >> 8; raw[o + 1] = prev & 255; }
    } else {
      for (let x = 1; x < stride; x++) raw[at + x] = (raw[at + x] + raw[at + x - 1]) & 255;
      if (depth === 32) {
        const row = raw.slice(at, at + stride);
        for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) raw[at + 4 * x + k] = row[k * w + x];
      }
    }
  }
  return raw;
}

/** One channel's data (its 2-byte compression first) → the raw samples of a w × h plane. */
async function channelData(bytes, w, h, depth, wide) {
  const c = new Cursor(bytes), size = rowBytes(w, depth) * h;
  if (!size) return new Uint8Array(0);
  const comp = c.u16();
  if (comp === 0) return c.take(size);
  if (comp === 1) {
    const stride = rowBytes(w, depth), counts = [];
    c.need((wide ? 4 : 2) * h);
    for (let y = 0; y < h; y++) counts.push(wide ? c.u32() : c.u16());
    const out = new Uint8Array(size);
    for (let y = 0; y < h; y++) unpackBits(c.take(counts[y]), out.subarray(y * stride, (y + 1) * stride));
    return out;
  }
  if (comp === 2 || comp === 3) {
    const raw = await inflate(bytes.subarray(2));
    if (raw.length < size) throw new PsdError('short', 'zip');
    return comp === 3 ? unpredict(raw.slice(0, size), w, h, depth) : raw.subarray(0, size);
  }
  throw new PsdError('unsupported', 'compression ' + comp);
}

/** A plane of samples → 8-bit values. `gamma`: a 32-bit colour channel (linear light). */
function to8(raw, n, w, depth, gamma) {
  if (depth === 8) return raw;
  const out = new Uint8Array(n);
  if (depth === 16) { for (let i = 0; i < n; i++) out[i] = raw[2 * i]; return out; }
  if (depth === 32) {
    const v = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    for (let i = 0; i < n; i++) { let x = v.getFloat32(4 * i); x = x > 0 ? Math.min(1, x) : 0; out[i] = Math.round((gamma ? Math.pow(x, 1 / 2.2) : x) * 255); }
    return out;
  }
  const stride = Math.ceil(w / 8);   // 1 bit: a set bit is black
  for (let i = 0; i < n; i++) { const x = i % w, y = (i - x) / w; out[i] = (raw[y * stride + (x >> 3)] >> (7 - (x & 7))) & 1 ? 0 : 255; }
  return out;
}

function labToRgb(L8, a8, b8) {
  const L = L8 * 100 / 255, a = a8 - 128, b = b8 - 128;
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const inv = (f) => (f > 6 / 29 ? f * f * f : 3 * (6 / 29) ** 2 * (f - 4 / 29));
  const X = 0.96422 * inv(fx), Y = inv(fy), Z = 0.82521 * inv(fz);   // D50, adapted to sRGB's white (Bradford)
  const lin = [3.1338561 * X - 1.6168667 * Y - 0.4906146 * Z, -0.9787684 * X + 1.9161415 * Y + 0.033454 * Z, 0.0719453 * X - 0.2289914 * Y + 1.4052427 * Z];
  return lin.map((c) => Math.round(255 * Math.max(0, Math.min(1, c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055))));
}

/** Channel planes (8 bit) → RGBA. `ch` = the colour planes in order, `alpha` = a plane or null. */
function toRgba(mode, n, ch, alpha, palette) {
  const out = new Uint8Array(n * 4), zero = new Uint8Array(n), c = (i) => ch[i] || zero;
  const c0 = c(0), c1 = c(1), c2 = c(2), c3 = ch[3] || null;
  for (let i = 0, o = 0; i < n; i++, o += 4) {
    let r, g, b;
    if (mode === 3 || mode === 7) { r = c0[i]; g = ch[1] ? c1[i] : r; b = ch[2] ? c2[i] : r; }
    else if (mode === 4) { const k = c3 ? c3[i] : 255; r = Math.round(c0[i] * k / 255); g = Math.round(c1[i] * k / 255); b = Math.round(c2[i] * k / 255); }
    else if (mode === 2) { const p = c0[i]; r = palette[p] ?? 0; g = palette[256 + p] ?? 0; b = palette[512 + p] ?? 0; }
    else if (mode === 9) { [r, g, b] = labToRgb(c0[i], c1[i], c2[i]); }
    else { r = g = b = c0[i]; }   // bitmap, gray, duotone (as gray)
    out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = alpha ? alpha[i] : 255;
  }
  return out;
}
const COLOR_CHANNELS = { 0: 1, 1: 1, 2: 1, 3: 3, 4: 4, 7: 3, 8: 1, 9: 3 };

/** The additional-information blocks from c.at to `end`: f(key, data). */
function blocks(c, end, wide, f) {
  while (c.at + 12 <= end) {
    const sig = String.fromCharCode(c.b[c.at], c.b[c.at + 1], c.b[c.at + 2], c.b[c.at + 3]);
    if (sig !== '8BIM' && sig !== '8B64') { c.at++; continue; }   // padding between blocks
    c.at += 4;
    const key = c.str(4), n = c.len(wide && WIDE.has(key));
    if (c.at + n > end) throw new PsdError('short', key);
    f(key, c.take(n));
    if (n & 1 && c.at < end) c.at++;
  }
}

function unicodeName(d) {
  if (d.length < 4) return null;
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength), n = v.getUint32(0);
  if (4 + 2 * n > d.length) return null;
  let s = '';
  for (let i = 0; i < n; i++) { const u = v.getUint16(4 + 2 * i); if (u) s += String.fromCharCode(u); }
  return s;
}

/** The layer records and their channel data (a layer info block without its length). */
function layerRecords(c, end, wide) {
  if (c.at + 2 > end) return { records: [], transparency: false };
  const count = c.i16(), records = [];
  for (let i = 0; i < Math.abs(count); i++) {
    const top = c.i32(), left = c.i32(), bottom = c.i32(), right = c.i32(), nch = c.u16();
    if (nch > 64) throw new PsdError('bad', 'channels');
    const channels = [];
    for (let k = 0; k < nch; k++) channels.push({ id: c.i16(), n: c.len(wide) });
    if (c.str(4) !== '8BIM') throw new PsdError('bad', 'layer');
    const key = c.str(4), opacity = c.u8(), clipping = c.u8(), flags = c.u8();
    c.u8();
    const extra = c.u32(), stop = c.at + extra;
    if (stop > end) throw new PsdError('short', 'layer');
    let mask = null;
    const ml = c.u32();
    if (ml) {
      const at = c.at;
      if (ml >= 18) { const mt = c.i32(), mleft = c.i32(), mb = c.i32(), mr = c.i32(), def = c.u8(), mf = c.u8(); mask = { top: mt, left: mleft, bottom: mb, right: mr, def, disabled: !!(mf & 2) }; }
      c.at = at; c.skip(ml);
    }
    c.skip(c.u32());   // blending ranges
    const nlen = c.u8(), raw = c.take(nlen);
    c.skip((4 - ((nlen + 1) % 4)) % 4);
    let name;
    try { name = new TextDecoder('utf-8', { fatal: true }).decode(raw); } catch { name = [...raw].map((x) => String.fromCharCode(x)).join(''); }
    const rec = { top, left, bottom, right, channels, key, opacity, clipping: !!clipping, hidden: !!(flags & 2), mask, name, section: 0, adjust: [], effects: [] };
    blocks(c, stop, wide, (k, d) => {
      if (k === 'luni') rec.name = unicodeName(d) ?? rec.name;
      else if ((k === 'lsct' || k === 'lsdk') && d.length >= 4) rec.section = new DataView(d.buffer, d.byteOffset).getUint32(0);
      else if (ADJUST.has(k)) rec.adjust.push(k);
      else if (EFFECT.has(k)) rec.effects.push(k);
    });
    c.at = stop;
    records.push(rec);
  }
  for (const rec of records) for (const ch of rec.channels) { if (c.at + ch.n > end) throw new PsdError('short', 'pixels'); ch.data = c.take(ch.n); }
  return { records, transparency: count < 0 };
}

export async function readPsd(input, { budget = PIXEL_BUDGET, merged: wantMerged = true, layers: wantLayers = true } = {}) {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input || []);
  const c = new Cursor(b);
  if (b.length < 4 || c.str(4) !== '8BPS') throw new PsdError('notpsd');
  const version = c.u16();
  if (version !== 1 && version !== 2) throw new PsdError('unsupported', 'version ' + version);
  const wide = version === 2;
  c.skip(6);
  const channels = c.u16(), height = c.u32(), width = c.u32(), depth = c.u16(), mode = c.u16();
  const side = wide ? 300000 : 30000;
  if (!(channels >= 1 && channels <= 56) || !width || !height || width > side || height > side) throw new PsdError('bad', 'header');
  if (![1, 8, 16, 32].includes(depth) || !(mode in COLOR_CHANNELS)) throw new PsdError('unsupported', 'depth ' + depth + ', mode ' + mode);
  const modeData = c.take(c.u32());
  let palette = null;
  if (mode === 2) { if (modeData.length < 768) throw new PsdError('bad', 'palette'); palette = modeData; }

  // image resources: only the resolution (1005) is read
  let dpi = 72;
  const resLen = c.u32(), resEnd = c.at + resLen;
  if (resEnd > b.length) throw new PsdError('short', 'resources');
  while (c.at + 12 <= resEnd) {
    if (c.str(4) !== '8BIM') break;
    const id = c.u16(), nlen = c.u8();
    c.skip(nlen + ((nlen + 1) & 1));
    const size = c.u32(), data = c.take(size);
    if (size & 1 && c.at < resEnd) c.skip(1);
    if (id === 1005 && data.length >= 4) { const v = new DataView(data.buffer, data.byteOffset).getUint32(0) / 65536; if (v > 0) dpi = v; }
  }
  c.at = resEnd;

  // layers
  const lmLen = c.len(wide), lmEnd = c.at + lmLen;
  if (lmEnd > b.length) throw new PsdError('short', 'layers');
  let info = { records: [], transparency: false };
  if (lmLen) {
    const liLen = c.len(wide), liEnd = c.at + liLen;
    if (liEnd > lmEnd) throw new PsdError('short', 'layers');
    if (liLen) info = layerRecords(c, liEnd, wide);
    c.at = liEnd;
    if (c.at + 4 <= lmEnd) { const gm = c.u32(); c.skip(Math.min(gm, lmEnd - c.at)); }
    blocks(c, lmEnd, wide, (key, data) => {
      if (/^(Lr16|Lr32|Layr)$/.test(key) && !info.records.length && data.length) {   // 16 and 32 bit files keep the layers here
        const inner = new Cursor(data);
        info = layerRecords(inner, data.length, wide);
      }
    });
  }
  c.at = lmEnd;

  const report = { adjustments: {}, effects: {}, empty: 0, masks: 0, clipped: 0, groupSettings: 0, noMerged: false };
  let spent = 0;
  const spend = (n) => { spent += n; if (spent > budget) throw new PsdError('toobig', String(Math.round(budget / 1e6))); };

  // groups: the records run bottom first, so a group's end marker (3) comes before its layers and the folder record (1, 2) after them
  const stack = [[]];
  for (const rec of info.records) {
    if (rec.section === 3) { stack.push([]); continue; }
    if (rec.section === 1 || rec.section === 2) {
      const inside = stack.length > 1 ? stack.pop() : [];
      for (const l of inside) {
        l.groupPath.unshift(rec.name);
        if (rec.hidden) l.visible = false;   // a hidden group hides its layers
        if (rec.opacity < 255) l.opacity = Math.round(l.opacity * rec.opacity / 255);
      }
      if (rec.opacity < 255 || (rec.key !== 'pass' && rec.key !== 'norm')) report.groupSettings++;
      stack[stack.length - 1].push(...inside);
      continue;
    }
    for (const k of rec.adjust) report.adjustments[k] = (report.adjustments[k] || 0) + 1;
    for (const k of rec.effects) report.effects[k] = (report.effects[k] || 0) + 1;
    const w = rec.right - rec.left, h = rec.bottom - rec.top;
    if (!(w > 0 && h > 0)) { report.empty++; continue; }
    if (w > 300000 || h > 300000) throw new PsdError('bad', 'layer-size');
    if (rec.clipping) report.clipped++;
    const layer = { name: rec.name, left: rec.left, top: rec.top, width: w, height: h, rgba: null, opacity: rec.opacity, blend: BLEND_KEYS[rec.key] || rec.key.trim(), visible: !rec.hidden, groupPath: [] };
    stack[stack.length - 1].push(layer);
    if (!wantLayers) continue;
    spend(w * h);
    const n = w * h, planes = [];
    let alpha = null, maskPlane = null;
    for (const ch of rec.channels) {
      if (ch.id >= 0 && ch.id < 4) planes[ch.id] = to8(await channelData(ch.data, w, h, depth, wide), n, w, depth, true);
      else if (ch.id === -1) alpha = to8(await channelData(ch.data, w, h, depth, wide), n, w, depth, false);
      else if (ch.id === -2 && rec.mask && !rec.mask.disabled) {
        const mw = rec.mask.right - rec.mask.left, mh = rec.mask.bottom - rec.mask.top;
        if (mw > 0 && mh > 0) { spend(mw * mh); maskPlane = { ...rec.mask, w: mw, h: mh, data: to8(await channelData(ch.data, mw, mh, depth, wide), mw * mh, mw, depth, false) }; }
        else maskPlane = { ...rec.mask, w: 0, h: 0, data: null };
      }
    }
    if (maskPlane) {   // the layer's mask cuts its transparency, as it looks
      report.masks++;
      const a = alpha ? Uint8Array.from(alpha) : new Uint8Array(n).fill(255);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const mx = x + rec.left - maskPlane.left, my = y + rec.top - maskPlane.top;
        const m = mx >= 0 && my >= 0 && mx < maskPlane.w && my < maskPlane.h ? maskPlane.data[my * maskPlane.w + mx] : maskPlane.def;
        if (m !== 255) a[y * w + x] = Math.round(a[y * w + x] * m / 255);
      }
      alpha = a;
    }
    layer.rgba = toRgba(mode, n, planes, alpha, palette);
  }
  const layers = stack.flat();

  // the flattened picture
  let merged = null;
  if (wantMerged && c.at + 2 <= b.length && width * height <= budget) {
    const n = width * height, comp = c.u16(), stride = rowBytes(width, depth), size = stride * height;
    const nc = COLOR_CHANNELS[mode];
    const hasAlpha = info.transparency && channels > nc;
    const used = Math.min(channels, nc + (hasAlpha ? 1 : 0)), planes = [];
    if (comp === 0) {
      for (let k = 0; k < used; k++) { c.at = Math.min(c.at, b.length); planes.push(c.take(size)); }
    } else if (comp === 1) {
      const counts = [];
      c.need((wide ? 4 : 2) * height * channels);
      for (let i = 0; i < height * channels; i++) counts.push(wide ? c.u32() : c.u16());
      for (let k = 0; k < used; k++) {
        const out = new Uint8Array(size);
        for (let y = 0; y < height; y++) unpackBits(c.take(counts[k * height + y]), out.subarray(y * stride, (y + 1) * stride));
        planes.push(out);
      }
    } else if (comp === 2 || comp === 3) {
      const raw = await inflate(b.subarray(c.at));
      if (raw.length < size * used) throw new PsdError('short', 'merged');
      for (let k = 0; k < used; k++) planes.push(comp === 3 ? unpredict(raw.slice(k * size, (k + 1) * size), width, height, depth) : raw.subarray(k * size, (k + 1) * size));
    } else throw new PsdError('unsupported', 'compression ' + comp);
    const p8 = planes.map((p, k) => to8(p, n, width, depth, k < nc));
    merged = { width, height, rgba: toRgba(mode, n, p8.slice(0, nc), hasAlpha ? p8[nc] : null, palette) };
  } else report.noMerged = true;
  // the flattened picture ends the file: a file cut before it is not whole, even when every layer came through
  if (wantMerged && !merged && width * height <= budget) throw new PsdError('short', 'merged');
  if (!layers.length && !merged) {
    if (width * height > budget) throw new PsdError('toobig', String(Math.round(budget / 1e6)));
    if (wantMerged) throw new PsdError('short', 'merged');
  }
  return { version, width, height, depth, mode, dpi, layers, merged, report };
}
