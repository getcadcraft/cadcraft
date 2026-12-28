/* SPDX-License-Identifier: Apache-2.0 */
/**
 * make-publish-list.mjs — the three drawings the PUBLISH sheet list tests use (MW.1343), made here (nothing copied): two with two
 * sheets and one with one, the same title block and logo picture in each, a gradient hatch and two linked texts on the first sheet.
 *   await makePublishDrawings(appDir) → { files: [{ name, bytes (DXF 2000), doc }], logo: { name, bytes (PNG) } }
 */
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

export function noisePng(w = 240, h = 160, seed = 7) {
  let s = seed >>> 0;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 24;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w * 3; x++) raw[y * (w * 3 + 1) + 1 + x] = rnd();
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32 ? zlib.crc32(body) : crc32(body)); return Buffer.concat([len, body, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
function crc32(b) { let c = ~0; for (const x of b) { c ^= x; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; }

export async function makePublishDrawings(appDir) {
  const load = (f) => import(pathToFileURL(path.join(appDir, f)).href);
  const { Doc } = await load('doc.js');
  const { pictureBlock } = await load('pictures.js');
  const { writeDxf2000 } = await load('dxf2000.js');
  const { withGradient, DEFAULT_GRADIENT } = await load('hatch-gradient.js');
  const logo = { name: 'logo.png', bytes: noisePng() };
  const paper = { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0 };
  const line = (x1, y1, x2, y2) => ({ type: 'line', layer: '0', color: null, x1, y1, x2, y2 });
  const text = (x, y, h, s, more = {}) => ({ type: 'text', layer: '0', color: null, x, y, h, rot: 0, s, ha: 'left', va: 'baseline', ...more });
  const make = (name, layouts) => {
    const d = new Doc();
    for (const l of layouts) d.layouts.push({ name: l, paper: { ...paper }, entities: new Map(), plotStyle: 'colour' });
    d.change('make', () => {
      d.defineBlock(pictureBlock('LOGO', { file: 'logo.png', x: 0, y: 0, ux: 0.25, uy: 0, vx: 0, vy: 0.25, w: 240, h: 160 }));
      const title = [];
      for (let i = 0; i < 12; i++) title.push(line(0, i * 4, 180, i * 4), line(i * 16, 0, i * 16, 44));
      title.push(text(4, 46, 6, 'EXAMPLE PROJECT'));
      title.push({ type: 'insert', layer: '0', color: null, block: 'LOGO', x: 116, y: 2, sx: 1, sy: 1, rot: 0 });
      d.defineBlock({ name: 'TITLE', base: { x: 0, y: 0 }, entities: title });
      for (const l of d.layouts) {
        d.add({ type: 'insert', layer: '0', color: null, block: 'TITLE', x: 230, y: 10, sx: 1, sy: 1, rot: 0 }, l.entities);
        d.add(text(20, 270, 8, 'Sheet ' + l.name), l.entities);
      }
    });
    return d;
  };
  const a = make('architecture', ['A-101 Plan', 'A-102 Elevations']);
  a.change('a', () => {
    const at = a.layouts[0].entities;
    a.add(withGradient({ type: 'hatch', layer: '0', color: null, pattern: 'SOLID', solid: true, loops: [[30, 100, 130, 100, 130, 180, 30, 180], [60, 120, 100, 120, 100, 160, 60, 160]] }, { ...DEFAULT_GRADIENT }), at);
    a.add(text(150, 200, 7, 'Open the specification', { url: 'https://example.com/spec' }), at);
    a.add(text(150, 180, 7, 'See the frame sheet', { url: '#S-101 Frame' }), at);
  });
  const b = make('structure', ['S-101 Frame', 'S-102 Details']);
  const c = make('services', ['M-101 Services']);
  const files = [['architecture.dxf', a], ['structure.dxf', b], ['services.dxf', c]].map(([n, doc]) => ({ name: n, doc, bytes: new TextEncoder().encode(writeDxf2000(doc, { version: '2000' }).text) }));
  return { files, logo };
}
