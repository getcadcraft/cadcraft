/* SPDX-License-Identifier: Apache-2.0 */
/**
 * psd-sample.mjs (MW.1344): layered picture files made by hand from the published layout, apart from our writer, for the
 * tests. Three layers: a solid base (raw), one at 50 % Multiply (PackBits), one hidden inside a group "Folder A" (zip with
 * prediction). 8 or 16 bit; version 1 (.psd) or 2 (.psb). → { bytes, rgba: [per layer], merged }
 */
import zlib from 'node:zlib';

const u8 = (...v) => Buffer.from(v);
const u16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16BE(v & 0xffff); return b; };
const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32BE(v >>> 0); return b; };
const str = (s) => Buffer.from(s, 'latin1');
const cat = (...p) => Buffer.concat(p);

export function handMade({ version = 1, depth = 8 } = {}) {
  const wide = version === 2, len = (n) => (wide ? cat(u32(0), u32(n)) : u32(n));
  const W = 8, H = 6;
  // the value of a plane at (x, y); 16 bit keeps it in the high byte, with a low byte that must be dropped
  const sample = (v) => (depth === 8 ? u8(v) : u8(v, (v * 7) & 255));
  const plane = (w, h, f) => { const rows = []; for (let y = 0; y < h; y++) { const r = []; for (let x = 0; x < w; x++) r.push(sample(f(x, y))); rows.push(cat(...r)); } return rows; };
  const packRow = (row) => {   // PackBits: runs of 3 or more, else literals
    const out = [];
    let i = 0;
    while (i < row.length) {
      let n = 1;
      while (i + n < row.length && row[i + n] === row[i] && n < 128) n++;
      if (n >= 3) { out.push(u8(257 - n, row[i])); i += n; continue; }
      let j = i + 1;
      while (j < row.length && !(row[j] === row[j + 1] && row[j] === row[j + 2]) && j - i < 128) j++;
      out.push(u8(j - i - 1), row.subarray(i, j)); i = j;
    }
    return cat(...out);
  };
  const channel = (rows, comp, w) => {
    if (comp === 0) return cat(u16(0), ...rows);
    if (comp === 1) { const packed = rows.map(packRow); return cat(u16(1), ...packed.map((p) => (wide ? u32(p.length) : u16(p.length))), ...packed); }
    const pred = rows.map((r) => {   // zip with prediction: each sample a step from the one before
      const o = Buffer.from(r);
      for (let x = w - 1; x > 0; x--) {
        if (depth === 8) o[x] = (r[x] - r[x - 1]) & 255;
        else o.writeUInt16BE((r.readUInt16BE(x * 2) - r.readUInt16BE((x - 1) * 2)) & 0xffff, x * 2);
      }
      return o;
    });
    return cat(u16(3), zlib.deflateSync(cat(...pred)));
  };
  const block = (key, data) => cat(str('8BIM'), str(key), u32(data.length + (data.length & 1)), data, data.length & 1 ? u8(0) : u8());
  const uni = (name) => cat(u32(name.length), ...[...name].map((c) => u16(c.charCodeAt(0))));

  const layers = [
    { name: 'Base', rect: [0, 0, 6, 8], blend: 'norm', opacity: 255, flags: 8, comp: 0, col: (x, y) => [200, 180 - y * 10, 90 + x * 5, 255] },
    { name: 'Half multiply', rect: [1, 2, 4, 6], blend: 'mul ', opacity: 128, flags: 8, comp: 1, col: (x) => [100, 150, 200, x < 3 ? 255 : 128] },
    { end: true },
    { name: 'Hidden one é', rect: [2, 1, 4, 4], blend: 'norm', opacity: 255, flags: 8 | 2, comp: 3, col: (x, y) => [x * 40, y * 90, 30, 255] },
    { folder: true, name: 'Folder A' },
  ];
  const rgba = [], records = [], data = [];
  for (const l of layers) {
    const marker = l.end || l.folder;
    const [top, left, bottom, right] = marker ? [0, 0, 0, 0] : l.rect, w = right - left, h = bottom - top;
    const chans = [];
    if (!marker) {
      const px = new Uint8Array(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set(l.col(x, y), (y * w + x) * 4);
      rgba.push(px);
    }
    for (const [id, k] of [[-1, 3], [0, 0], [1, 1], [2, 2]]) {
      const d = marker ? u16(0) : channel(plane(w, h, (x, y) => l.col(x, y)[k]), l.comp, w);
      chans.push(cat(u16(id), len(d.length)));
      data.push(d);
    }
    const name = l.end ? '</Layer group>' : l.name, legacy = str(name.replace(/[^\x20-\x7e]/g, '?'));
    const extra = cat(u32(0), u32(0), u8(legacy.length), legacy, Buffer.alloc((4 - ((legacy.length + 1) % 4)) % 4),
      block('luni', uni(name)),
      marker ? block('lsct', cat(u32(l.end ? 3 : 1), str('8BIM'), str(l.end ? 'norm' : 'pass'))) : u8());
    records.push(cat(u32(top), u32(left), u32(bottom), u32(right), u16(chans.length), ...chans, str('8BIM'), str(l.folder ? 'pass' : l.blend || 'norm'), u8(l.opacity ?? 255, 0, l.flags ?? 8, 0), u32(extra.length), extra));
  }
  let info = cat(u16(layers.length), ...records, ...data);
  if (info.length & 1) info = cat(info, u8(0));
  // 16 bit files keep the layers in an Lr16 block after an empty layer info
  const section = depth === 8 ? cat(len(info.length), info, u32(0)) : cat(len(0), u32(0), str('8BIM'), str('Lr16'), len(info.length), info, Buffer.alloc((4 - (info.length % 4)) % 4));

  const merged = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) merged.set([200, (x * 13 + y) & 255, 90, 255], (y * W + x) * 4);
  const planes = [0, 1, 2].map((k) => plane(W, H, (x, y) => merged[(y * W + x) * 4 + k]).map(packRow));
  const flat = cat(u16(1), ...planes.flat().map((p) => (wide ? u32(p.length) : u16(p.length))), ...planes.flat());

  const res = cat(str('8BIM'), u16(1005), u16(0), u32(16), u32(144 * 65536), u16(1), u16(1), u32(144 * 65536), u16(1), u16(1));
  const out = cat(str('8BPS'), u16(version), Buffer.alloc(6), u16(3), u32(H), u32(W), u16(depth), u16(3), u32(0), u32(res.length), res, len(section.length), section, flat);
  return { bytes: new Uint8Array(out), rgba, merged };
}
