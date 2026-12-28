/* SPDX-License-Identifier: Apache-2.0 */
/**
 * psd-cad.js (MW.1344): layered picture files (.psd, .psb) in a drawing. cvt2d/psd-read.js and psd-write.js (lib/cvt2d) read
 * and write the files; here each layer becomes a picture (pictures.js) and pictures become layers again. No DOM except
 * decoding a JPEG when one is saved as a layer.
 *
 * A picture that came from a layer keeps, beside what every picture has (frame.pic):
 *   lname    the layer's name              blend    its blend mode (left out when normal)
 *   hidden   true: not shown or plotted    lgroups  the names of the groups it was in, outermost first
 *   canvas   [left, top, width, height]: where it sat in the file's page, in pixels
 * Its opacity is the picture's `fade` (opacity = 1 − fade / 100), so IMAGEADJUST, Properties, the plot and a DWG all see it.
 *
 *   loadPsd(bytes, opt)          → readPsd's result, or throws an Error whose message is the words to show
 *   placePsd(doc, psd, opt)      one undo step → { ids, names, notes: [text] }; opt { name, at, width, rot, one, layer }
 *   psdPageSize(doc, psd)        → { w, h } of the page in drawing units, at the file's resolution
 *   buildPsd(doc, ids)           → { bytes, name, version, n, notes } | { error }
 *   PSDOUT                       save the picked pictures (or all) as a layered picture file
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { readPsd, PsdError, PIXEL_BUDGET } from './cvt2d/psd-read.js';
import { writePsd, composePsd } from './cvt2d/psd-write.js';
import { addPicture, freePictureName, pictureBlock, pictureFrame, picturePlacement, picturesOf, pictureKey, findPicture, decodePng, decodeRaster, metafileOf } from './pictures.js';
import { adjustOf, adjustPixels, colourNeutral } from './picture-adjust.js';
import { makeGroup, groupsOf, listGroups } from './groups.js';
import { layerForNew } from './kind-layers.js';
import { mmPerUnit } from './blockcopy.js';
import { drawingStem } from './pastepic.js';
import { DRAWN_BLENDS, PSD_BLENDS, drawnBlend } from './picture-blend.js';
export { DRAWN_BLENDS, PSD_BLENDS, drawnBlend };

export const PSD_NAME = /\.ps[db]$/i;
export const PSD_MIME = 'image/vnd.adobe.photoshop';   // i18n-ignore: a MIME type
export const blendLabel = (b) => t('psd.blend.' + b);
/** The most pixels of one saved page (the file is built in memory). */
export const MAX_CANVAS_PIXELS = 40e6;

export async function loadPsd(bytes, opt = {}) {
  try { return await readPsd(bytes, opt); }
  catch (err) {
    if (!(err instanceof PsdError)) throw err;
    throw new Error(t('psd.err.' + err.code, { detail: err.detail, max: String(Math.round((opt.budget || PIXEL_BUDGET) / 1e6)) }));
  }
}

const crcTable = Array.from({ length: 256 }, (_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function chunk(type, d) {
  const o = new Uint8Array(12 + d.length), v = new DataView(o.buffer);
  v.setUint32(0, d.length);
  for (let i = 0; i < 4; i++) o[4 + i] = type.charCodeAt(i);
  o.set(d, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + d.length; i++) c = crcTable[(c ^ o[i]) & 255] ^ (c >>> 8);
  v.setUint32(8 + d.length, (c ^ 0xffffffff) >>> 0);
  return o;
}
/** RGBA → a deflated PNG (RGB when every pixel is opaque). → { bytes, alpha } */
export async function pngOfRgba(rgba, w, h) {
  let alpha = false;
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] !== 255) { alpha = true; break; }
  const ch = alpha ? 4 : 3, stride = w * ch + 1, raw = new Uint8Array(stride * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, o = y * stride + 1 + x * ch;
    raw[o] = rgba[i]; raw[o + 1] = rgba[i + 1]; raw[o + 2] = rgba[i + 2];
    if (alpha) raw[o + 3] = rgba[i + 3];
  }
  const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const ihdr = new Uint8Array(13), hv = new DataView(ihdr.buffer);
  hv.setUint32(0, w); hv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2;
  const parts = [Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), chunk('IHDR', ihdr), chunk('IDAT', z), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return { bytes: out, alpha };
}

const unitsPerPixel = (doc, dpi) => 25.4 / dpi / (mmPerUnit(doc.meta?.units) || 1);
export function psdPageSize(doc, psd) {
  const k = unitsPerPixel(doc, psd.dpi);
  return { w: psd.width * k, h: psd.height * k };
}

const safeName = (s) => String(s || '').replace(/[<>:"/\\|?*;,=`\u0000-\u001f]+/g, '-').replace(/\s+/g, '_').replace(/^[._-]+/, '').slice(0, 60);
function freeFile(doc, taken, base) {
  let name = base + '.png', n = 2;   // i18n-ignore: a file name
  while (picturesOf(doc).has(pictureKey(name)) || taken.has(pictureKey(name))) name = base + '-' + n++ + '.png';   // i18n-ignore: a file name
  taken.add(pictureKey(name));
  return name;
}
const groupKey = (s) => String(s || '').replace(/[<>/\\":;?*|,=`\s]+/g, '_').slice(0, 200) || 'group';   // i18n-ignore: a group's name

export function psdNotes(psd) {
  const notes = [], r = psd.report, odd = new Set(), list = (o) => Object.entries(o).map(([k, n]) => k.trim() + ' × ' + n).join(', ');
  for (const l of psd.layers) if (l.blend !== 'normal' && l.blend !== 'pass-through' && !drawnBlend(l.blend)) odd.add(PSD_BLENDS.includes(l.blend) ? blendLabel(l.blend) : l.blend);
  const hidden = psd.layers.filter((l) => !l.visible).length;
  if (hidden) notes.push(t('psd.note.hidden', { n: hidden }));
  if (odd.size) notes.push(t('psd.note.blend', { list: [...odd].join(', ') }));
  if (Object.keys(r.adjustments).length) notes.push(t('psd.note.adjustments', { list: list(r.adjustments) }));
  if (Object.keys(r.effects).length) notes.push(t('psd.note.effects', { list: list(r.effects) }));
  if (r.masks) notes.push(t('psd.note.masks', { n: r.masks }));
  if (r.clipped) notes.push(t('psd.note.clipped', { n: r.clipped }));
  if (r.groupSettings) notes.push(t('psd.note.groups', { n: r.groupSettings }));
  return notes;
}

/**
 * Put a read file into the drawing: a picture a layer (bottom layer first), or `one` flattened picture. `at` = the page's
 * lower-left corner, `width` = the page's width in drawing units (the file's resolution when not given), `rot` in radians.
 */
export async function placePsd(doc, psd, { name = 'picture.psd', at = { x: 0, y: 0 }, width = null, rot = 0, one = false, layer = null } = {}) {
  const stem = safeName(name.replace(/\.[^.]+$/, '')) || 'picture';
  let layers = psd.layers;
  if (one || !layers.length) {
    let m = psd.merged;
    if (!m) m = { width: psd.width, height: psd.height, rgba: composePsd(psd.width, psd.height, layers) };
    layers = [{ name: stem, left: 0, top: 0, width: m.width, height: m.height, rgba: m.rgba, opacity: 255, blend: 'normal', visible: true, groupPath: [] }];
  }
  const k = width > 0 ? width / psd.width : unitsPerPixel(doc, psd.dpi), taken = new Set(), made = [];
  for (const l of layers) {
    const png = await pngOfRgba(l.rgba, l.width, l.height);
    made.push({ l, png, file: freeFile(doc, taken, stem + (layers.length > 1 || safeName(l.name) !== stem ? '-' + (safeName(l.name) || 'layer') : '')) });
  }
  // groups: one of ours for each folder of the file (a name already used gets a number)
  const groupName = new Map(), have = new Set([...listGroups(doc, doc.entities).keys()].map((s) => s.toUpperCase()));
  for (const { l } of made) for (let i = 0; i < l.groupPath.length; i++) {
    const key = JSON.stringify(l.groupPath.slice(0, i + 1));
    if (groupName.has(key)) continue;
    const base = groupKey(l.groupPath[i]);
    let g = base, n = 2;
    while (have.has(g.toUpperCase())) g = base + '_' + n++;
    have.add(g.toUpperCase());
    groupName.set(key, g);
  }
  for (const { png, file } of made) {
    const rec = addPicture(doc, file, png.bytes);
    if (rec.error) throw new Error(rec.error);
    rec.pasted = true;   // made here: saving the drawing writes the file beside it (pastepic.js picturesToSave), as a DWG names it but does not hold it
  }
  const cos = Math.cos(rot), sin = Math.sin(rot), ids = [], members = new Map();
  doc.change('PSD IMPORT', () => {
    for (const { l, png, file } of made) {
      const fade = l.opacity >= 255 ? 0 : (1 - l.opacity / 255) * 100;
      const pic = {
        file, x: 0, y: 0, ux: k, uy: 0, vx: 0, vy: k, w: l.width, h: l.height, ...(fade ? { fade } : {}), ...(png.alpha ? { transparent: true } : {}),
        lname: l.name.slice(0, 200), ...(l.blend !== 'normal' ? { blend: l.blend } : {}), ...(l.visible ? {} : { hidden: true }),
        ...(l.groupPath.length ? { lgroups: l.groupPath.map((g) => g.slice(0, 200)) } : {}), canvas: [l.left, l.top, psd.width, psd.height],
      };
      const block = freePictureName(doc), dx = l.left * k, dy = (psd.height - l.top - l.height) * k;
      doc.defineBlock(pictureBlock(block, pic));
      const ref = doc.add({ type: 'insert', layer: layer ?? layerForNew(doc, 'picture'), color: null, block, x: at.x + dx * cos - dy * sin, y: at.y + dx * sin + dy * cos, sx: 1, sy: 1, rot });
      ids.push(ref.id);
      for (let i = 0; i < l.groupPath.length; i++) {
        const g = groupName.get(JSON.stringify(l.groupPath.slice(0, i + 1)));
        if (!members.has(g)) members.set(g, []);
        members.get(g).push(ref.id);
      }
    }
    for (const [g, list] of members) makeGroup(doc, g, list, {}, doc.entities);
  });
  return { ids, names: made.map((m) => m.l.name), notes: one ? [] : psdNotes(psd) };
}

/** A picture record's own pixels as RGBA, or null. */
async function rgbaOf(rec) {
  if (metafileOf(rec)) return null;
  if (rec.mime === 'image/jpeg') {
    if (typeof createImageBitmap !== 'function') return null;
    const bm = await createImageBitmap(new Blob([rec.bytes], { type: rec.mime }));
    const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(bm.width, bm.height) : Object.assign(document.createElement('canvas'), { width: bm.width, height: bm.height });
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(bm, 0, 0);
    return { w: bm.width, h: bm.height, rgba: new Uint8Array(cx.getImageData(0, 0, bm.width, bm.height).data.buffer) };
  }
  const img = rec.mime === 'image/png' ? await decodePng(rec.bytes) : decodeRaster(rec);
  if (!img) return null;
  const n = img.w * img.h, rgba = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { rgba[i * 4] = img.rgb[i * 3]; rgba[i * 4 + 1] = img.rgb[i * 3 + 1]; rgba[i * 4 + 2] = img.rgb[i * 3 + 2]; rgba[i * 4 + 3] = img.alpha ? img.alpha[i] : 255; }
  return { w: img.w, h: img.h, rgba };
}

const inPoly = (x, y, p) => {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > y) !== (p[j].y > y) && x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) inside = !inside;
  return inside;
};

/** `src` drawn into a layer as it looks: canvas pixel → source pixel = inverse of (origin, u, v), bilinear. */
function resample(src, o, u, v, clip, left, top, w, h) {
  const out = new Uint8Array(w * h * 4), det = u.x * v.y - u.y * v.x, s = src.rgba;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = left + x + 0.5 - o.x, py = top + y + 0.5 - o.y;
    const a = (px * v.y - py * v.x) / det, b = (u.x * py - u.y * px) / det;   // source pixels: along the width, down from the top
    if (a < 0 || b < 0 || a > src.w || b > src.h || (clip && !inPoly(a, b, clip))) continue;
    const fx = Math.max(0, Math.min(src.w - 1, a - 0.5)), fy = Math.max(0, Math.min(src.h - 1, b - 0.5));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(src.w - 1, x0 + 1), y1 = Math.min(src.h - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
    const at = [(y0 * src.w + x0) * 4, (y0 * src.w + x1) * 4, (y1 * src.w + x0) * 4, (y1 * src.w + x1) * 4];
    const wt = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty];
    let al = 0, r = 0, g = 0, bl = 0;
    for (let i = 0; i < 4; i++) { const m = s[at[i] + 3] * wt[i]; al += m; r += s[at[i]] * m; g += s[at[i] + 1] * m; bl += s[at[i] + 2] * m; }
    if (!(al > 0)) continue;
    const d = (y * w + x) * 4;
    out[d] = Math.round(r / al); out[d + 1] = Math.round(g / al); out[d + 2] = Math.round(bl / al); out[d + 3] = Math.round(al);
  }
  return out;
}

/** The layer's groups, outermost first: the file's own names while the picture is still in the groups made for them. */
function groupPathOf(ref, pic) {
  const now = groupsOf(ref).map((g) => g.name), kept = pic.lgroups || [];
  if (kept.length === now.length && kept.every((g, i) => now[i] === groupKey(g) || now[i].startsWith(groupKey(g) + '_'))) return kept;
  return now;
}

/** The picture references of the space being worked in, in draw order; `ids` = only these. */
export function pictureRefsOf(doc, ids = null) {
  const out = [];
  for (const e of doc.entities.values()) if (e.type === 'insert' && pictureFrame(doc.blocks.get(e.block)) && (!ids || ids.has(e.id))) out.push(e);
  return out;
}

export async function buildPsd(doc, ids = null) {
  const items = [], notes = [];
  let skipped = 0;
  for (const ref of pictureRefsOf(doc, ids)) {
    const block = doc.blocks.get(ref.block), fr = pictureFrame(block), rec = findPicture(doc, fr.pic.file);
    const pl = picturePlacement(ref, block);
    const src = pl && rec ? await rgbaOf(rec) : null;
    if (!src) { skipped++; continue; }
    const adj = adjustOf({ ...fr.pic, fade: 0 });
    if (!colourNeutral(adj)) { src.rgba = src.rgba.slice(); adjustPixels(src.rgba, adj); }
    // the drawing's pixel steps of the stored picture (its file may have more or fewer pixels than the drawing's IMAGE says)
    const sx = fr.pic.w / src.w, sy = fr.pic.h / src.h;
    const u = { x: pl.u.x * sx, y: pl.u.y * sx }, v = { x: pl.v.x * sy, y: pl.v.y * sy };
    const topLeft = { x: pl.insert.x + v.x * src.h, y: pl.insert.y + v.y * src.h };
    const clip = pl.clip ? pl.clip.map((q) => ({ x: (q.x + 0.5) / sx, y: (q.y + 0.5) / sy })) : null;   // source pixels, y down
    const at = (a, b) => ({ x: topLeft.x + u.x * a - v.x * b, y: topLeft.y + u.y * a - v.y * b });
    const corners = clip ? clip.map((q) => at(q.x, q.y)) : [at(0, 0), at(src.w, 0), at(src.w, src.h), at(0, src.h)];
    items.push({ ref, pic: fr.pic, src, u, v, topLeft, clip, corners, file: rec.name });
  }
  if (!items.length) return { error: t('psd.out.none') };

  // the page: the finest picture resolution among them
  let ppu = 0;
  for (const it of items) ppu = Math.max(ppu, 1 / Math.hypot(it.u.x, it.u.y), 1 / Math.hypot(it.v.x, it.v.y));
  const all = items.flatMap((it) => it.corners), minX = Math.min(...all.map((p) => p.x)), maxX = Math.max(...all.map((p) => p.x)), minY = Math.min(...all.map((p) => p.y)), maxY = Math.max(...all.map((p) => p.y));
  const area = (maxX - minX) * (maxY - minY) * ppu * ppu;
  if (area > MAX_CANVAS_PIXELS) { ppu *= Math.sqrt(MAX_CANVAS_PIXELS / area) * 0.999; notes.push(t('psd.out.capped', { max: String(MAX_CANVAS_PIXELS / 1e6) })); }

  // the page the layers came from, when they still say so: the origin most of them agree on
  let origin = { x: minX, y: maxY }, width = Math.max(1, Math.round((maxX - minX) * ppu)), height = Math.max(1, Math.round((maxY - minY) * ppu));
  const sizes = new Set(items.map((it) => it.pic.canvas?.slice(2).join('x')).filter(Boolean));
  if (sizes.size === 1 && !notes.length) {
    const votes = new Map();
    for (const it of items) {
      if (!it.pic.canvas) continue;
      const o = { x: it.topLeft.x - it.pic.canvas[0] / ppu, y: it.topLeft.y + it.pic.canvas[1] / ppu }, key = Math.round(o.x * ppu) + ',' + Math.round(o.y * ppu);
      const got = votes.get(key) || { n: 0, o, canvas: it.pic.canvas };
      got.n++;
      votes.set(key, got);
    }
    const best = [...votes.values()].sort((a, b) => b.n - a.n)[0];
    if (best) {
      const [, , W, H] = best.canvas, o = best.o;
      const overlaps = items.every((it) => it.corners.some((p) => (p.x - o.x) * ppu < W && (o.y - p.y) * ppu < H) && it.corners.some((p) => (p.x - o.x) * ppu > 0 && (o.y - p.y) * ppu > 0));
      if (overlaps) { origin = o; width = W; height = H; }
    }
  }
  if (width > 300000 || height > 300000 || width * height > MAX_CANVAS_PIXELS * 1.01) return { error: t('psd.out.toobig', { max: String(MAX_CANVAS_PIXELS / 1e6) }) };

  const layers = [];
  for (const it of items) {
    const P = (p) => ({ x: (p.x - origin.x) * ppu, y: (origin.y - p.y) * ppu });   // canvas pixels, y down
    const o = P(it.topLeft), u = { x: it.u.x * ppu, y: -it.u.y * ppu }, v = { x: -it.v.x * ppu, y: it.v.y * ppu };   // canvas step of one source pixel right, and down
    const pts = it.corners.map(P);
    const near = (a, b) => Math.abs(a - b) < 1e-6;
    // a picture that sits square on the page at one pixel a pixel keeps its pixels exactly
    const exact = !it.clip && near(u.x, 1) && near(u.y, 0) && near(v.x, 0) && near(v.y, 1) && Math.abs(o.x - Math.round(o.x)) < 1e-4 && Math.abs(o.y - Math.round(o.y)) < 1e-4;
    let left, top, w, h, rgba;
    if (exact) { left = Math.round(o.x); top = Math.round(o.y); w = it.src.w; h = it.src.h; rgba = it.src.rgba; }
    else {
      left = Math.floor(Math.min(...pts.map((p) => p.x)) + 1e-6); top = Math.floor(Math.min(...pts.map((p) => p.y)) + 1e-6);
      w = Math.max(1, Math.ceil(Math.max(...pts.map((p) => p.x)) - 1e-6) - left); h = Math.max(1, Math.ceil(Math.max(...pts.map((p) => p.y)) - 1e-6) - top);
      if (w * h > MAX_CANVAS_PIXELS) return { error: t('psd.out.toobig', { max: String(MAX_CANVAS_PIXELS / 1e6) }) };
      rgba = resample(it.src, o, u, v, it.clip, left, top, w, h);
    }
    const fade = Number.isFinite(it.pic.fade) ? Math.max(0, Math.min(100, it.pic.fade)) : 0;
    layers.push({ name: it.pic.lname ?? it.file.replace(/\.[^.]+$/, ''), left, top, width: w, height: h, rgba, opacity: Math.round((1 - fade / 100) * 255), blend: it.pic.blend || 'normal', visible: !it.pic.hidden, groupPath: groupPathOf(it.ref, it.pic) });
  }
  const dpi = (25.4 * ppu) / (mmPerUnit(doc.meta?.units) || 1);
  const out = writePsd({ width, height, dpi, layers });
  if (skipped) notes.push(t('psd.out.skipped', { n: skipped }));
  if (out.version === 2) notes.push(t('psd.out.psb'));
  return { bytes: out.bytes, version: out.version, n: layers.length, width, height, name: drawingStem(doc) + (out.version === 2 ? '.psb' : '.psd'), notes };
}

commandRegistry.add('PSDOUT', [], async (c) => {
  const picked = new Set([...(c.host.selection || [])].filter((id) => pictureRefsOf(c.doc, new Set([id])).length));
  if (!c.host.downloadPsd) { c.print(t('pic.nobrowser')); return; }
  c.print(t('psd.out.working'));
  const r = await buildPsd(c.doc, picked.size ? picked : null);
  if (r.error) { c.print(r.error); return; }
  c.host.downloadPsd(r.name, r.bytes);
  c.print(t('psd.out.done', { file: r.name, n: r.n, w: r.width, h: r.height }));
  for (const n of r.notes) c.print('  ' + n);
}, { keepSelection: true, noRepeat: true, help: () => t('psd.help') });
