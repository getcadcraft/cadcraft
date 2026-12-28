/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pictures.js — pictures in drawings (0.5 WL.14, WL.13; session cad-files). DOM-free except `pictureBitmap` (screen).
 *
 * A picture is an unnamed block "*I<n>" placed by an insert, as dwg-import.js has made them since 0.4 C6: its entities
 * are the frame (a closed poly: the clip boundary, or the whole picture) and the file's name as text. The frame carries
 * where the picture lies, in block coordinates:
 *
 *   frame.pic = { file, x, y (the picture's lower-left corner), ux, uy (one pixel along its width), vx, vy (one pixel up),
 *                 w, h (pixels), clipped?: true (the frame is a clip boundary), fade? (0–100), transparent?: true (its
 *                 see-through pixels show what is under it in other programs too: IMAGE display flag 8; 0.8 D8.15) }
 *   name text: picName: true (left out when the picture's file is loaded)
 *
 * So moving, rotating, scaling, picking, copying and erasing a picture is what CadCraft does with any block reference.
 * The files themselves live with the drawing while it is open: doc.pictures = Map(key → { name, bytes, mime, w, h })
 * (key = the file's base name, lower case; a DWG stores only the path). walk.js reports each picture to its output
 * (`out.picture`), plot.js puts it in the PDF at its own resolution (`pdfImage`, a cap optional), dwg-save.js writes
 * IMAGE + IMAGEDEF, and view.js draws it (`drawPictures`). PNG, JPEG, BMP, GIF and TIFF are read; where the host lets
 * the page read the drawing's folder, missing files are taken from it (loadPicturesFrom). The plot preview, PNG and SVG
 * draw pictures too (plot.js).
 *
 * Commands (registered by `installPictures`): IMAGEATTACH (IAT) place a picture from a file; IMAGE (IM) give CadCraft the
 * files a drawing's pictures use; IMAGECLIP (ICL) clip a picture to a rectangle or polygon, or remove its clip.
 */
import { t } from './i18n.js';
import { texturePictures } from './materials.js';   // MW.1670
import { insertMatrix, mApply } from './geom.js';
import { readTiff, isTiff, tiffLayout } from './raster/tiff.js';
import { isTiledLayout, tiledOf, drawTiled } from './tiled-picture.js';   // MW.1432: large TIFFs are read by their tiles
import { readMetafile, paintMetafile } from './metafile.js';   // an OLE object's metafile, shown as its picture
import { adjustKey, adjustPixels, colourNeutral, colourFn } from './picture-adjust.js';   // MW.87
import { drawnBlend } from './picture-blend.js';   // MW.1344
import { isJpeg2000, readJp2 } from './jp2-read.js';   // MW.1520
import { decodeJp2 } from './jp2-decode.js';

export const PIC_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', bmp: 'image/bmp', gif: 'image/gif', tif: 'image/tiff', tiff: 'image/tiff', jp2: 'image/jp2', j2k: 'image/jp2', jpx: 'image/jp2' };
const MAX_BYTES = 64 * 1024 * 1024, MAX_PIXELS = 100e6;
export const MAX_WHOLE_BYTES = MAX_BYTES;   // a larger TIFF is handed over as its file and read by pieces
const MAX_JP2_BYTES = 256 * 1024 * 1024, MAX_JP2_PIXELS = 4e9;   // MW.1520: decoded at a reduced resolution above JP2_MAX_SHOWN
const MAX_TILED_BYTES = 2 * 1024 * 1024 * 1024;   // held whole in memory, read by its tiles

/** The key a picture file is known by: its base name, lower case ("C:\\Logos\\Logo.PNG" → "logo.png"). */
export function pictureKey(file) { return String(file || '').split(/[\\/]/).pop().toLowerCase(); }

/** The picture store of a drawing (made on first use). */
export function picturesOf(doc) { if (!(doc.pictures instanceof Map)) doc.pictures = new Map(); return doc.pictures; }

/** The frame entity of a picture block (the poly carrying `pic`), or null. */
export function pictureFrame(block) { return block?.entities?.find((e) => e.type === 'poly' && e.pic && !e.mfpic) || null; }   // (mfpic: a bitmap inside a drawn OLE metafile, FX.613)

/** A picture's four corners in its block's coordinates (lower-left, lower-right, upper-right, upper-left). */
export function picCorners(pic) {
  const W = { x: pic.ux * pic.w, y: pic.uy * pic.w }, H = { x: pic.vx * pic.h, y: pic.vy * pic.h };
  return [{ x: pic.x, y: pic.y }, { x: pic.x + W.x, y: pic.y + W.y }, { x: pic.x + W.x + H.x, y: pic.y + W.y + H.y }, { x: pic.x + H.x, y: pic.y + H.y }];
}

/**
 * Corner grips on a picture (and an OLE object's preview), as AutoCAD's: besides the insertion point, each corner of the
 * picture has a grip; dragging one scales the picture, the same in x and y, about the opposite corner (the distance along the
 * diagonal sets the scale, so the picture keeps its proportions and nothing but the reference's scale and point changes).
 * For geom.js gripHooks: cadcraft.js adds pictureGripHook(doc).
 */
export function pictureGripHook(doc) {
  const cornersOf = (e) => {
    if (e?.type !== 'insert' || e.cols > 1 || e.rows > 1) return null;
    const blk = doc.blocks.get(e.block), fr = pictureFrame(blk);
    if (!fr) return null;
    const m = insertMatrix(e, blk);
    return picCorners(fr.pic).map((q) => mApply(m, q));
  };
  return {
    grips(e) {
      const cs = cornersOf(e);
      if (!cs) return null;
      const tol = 1e-9 * Math.max(1, Math.hypot(cs[2].x - cs[0].x, cs[2].y - cs[0].y));
      return [{ x: e.x, y: e.y, key: 'p' }, ...cs.map((q, i) => ({ ...q, key: 'pic' + i })).filter((q) => Math.hypot(q.x - e.x, q.y - e.y) > tol)];
    },
    gripMove(e, key, to) {
      if (!/^pic[0-3]$/.test(String(key))) return null;
      const cs = cornersOf(e);
      if (!cs) return null;
      const i = +key.slice(3), o = cs[(i + 2) % 4], d = { x: cs[i].x - o.x, y: cs[i].y - o.y }, dd = d.x * d.x + d.y * d.y;
      if (!(dd > 0)) return null;
      const k = Math.max(1e-6, ((to.x - o.x) * d.x + (to.y - o.y) * d.y) / dd);   // along the diagonal; never through the fixed corner
      return { ...e, x: o.x + (e.x - o.x) * k, y: o.y + (e.y - o.y) * k, sx: (e.sx ?? 1) * k, sy: (e.sy ?? 1) * k, ...(e.sz !== undefined ? { sz: e.sz * k } : {}) };
    },
  };
}

/**
 * The block for a picture: frame (the clip polygon in block coordinates, or the picture's own rectangle) + the name.
 * → { name, base, entities }
 */
export function pictureBlock(name, pic, clip = null) {
  const pts = (clip && clip.length >= 3 ? clip : picCorners(pic)).map((p) => ({ x: p.x, y: p.y, b: 0 }));
  const c = picCorners(pic);
  const wLen = Math.hypot(c[1].x - c[0].x, c[1].y - c[0].y), hLen = Math.hypot(c[3].x - c[0].x, c[3].y - c[0].y);
  const rot = Math.atan2(c[1].y - c[0].y, c[1].x - c[0].x), file = String(pic.file || '').split(/[\\/]/).pop() || 'image';
  const th = Math.max(1e-9, Math.min(hLen / 8, wLen / Math.max(4, file.length)));
  const k = th * 0.5;
  return { name, base: { x: 0, y: 0 }, entities: [
    { type: 'poly', layer: '0', color: 0, closed: true, pts, pic: { ...pic, ...(clip && clip.length >= 3 ? { clipped: true } : {}) } },
    { type: 'text', layer: '0', color: 0, x: c[0].x + (Math.cos(rot) - Math.sin(rot)) * k, y: c[0].y + (Math.sin(rot) + Math.cos(rot)) * k, h: th, rot: ((rot % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), s: file, ha: 'left', va: 'baseline', picName: true },
  ] };
}

/** How many references to picture blocks a drawing has (model, sheets, blocks). */
export function pictureRefs(doc) {
  const pic = new Set([...doc.blocks.values()].filter((b) => pictureFrame(b)).map((b) => b.name));
  if (!pic.size) return 0;
  let n = 0;
  for (const m of [doc.model, ...doc.layouts.map((l) => l.entities)]) for (const e of m.values()) if (e.type === 'insert' && pic.has(e.block)) n++;
  return n;
}

/** A free "*I<n>" block name in a drawing. */
export function freePictureName(doc) {
  let n = 1;
  while (doc.blocks.has('*I' + n)) n++;
  return '*I' + n;
}

/**
 * A reference to a picture block → what a DWG's IMAGE holds: { file, insert, u, v, size, clip? (pixel coordinates, y down
 * from the top-left pixel's centre, as the file keeps them), fade, transparent? } in the reference's space, or null when the block is
 * not a picture (anything besides its frame and name in it).
 */
export function picturePlacement(ref, block) {
  const fr = pictureFrame(block);
  if (!fr || fr.ole || block.entities.some((e) => e !== fr && !e.picName)) return null;   // an OLE object's preview is drawn like a picture but is no IMAGE (ole.js, 0.7 D7.23)
  const p = fr.pic, m = insertMatrix(ref, block);
  const at = mApply(m, { x: p.x, y: p.y });
  const vec = (x, y) => ({ x: m[0] * x + m[2] * y, y: m[1] * x + m[3] * y });
  const u = vec(p.ux, p.uy), v = vec(p.vx, p.vy);
  const layer = Object.fromEntries([['lname', p.lname], ['blend', p.blend], ['hidden', p.hidden], ['lgroups', p.lgroups], ['canvas', p.canvas]].filter(([, x]) => x !== undefined));   // MW.1344
  const out = { ...(Object.keys(layer).length ? { layer } : {}), file: p.file, insert: at, u, v, size: { x: p.w, y: p.h }, fade: Number.isFinite(p.fade) ? p.fade : 0, ...Object.fromEntries(['brightness', 'contrast', 'saturation', 'hue'].filter((k) => Number.isFinite(p[k])).map((k) => [k, p[k]])), ...(p.transparent ? { transparent: true } : {}) };
  if (p.clipped) {
    const det = u.x * v.y - u.y * v.x;
    if (Math.abs(det) > 1e-300) {
      out.clip = fr.pts.map((q) => {
        const w = mApply(m, q), dx = w.x - at.x, dy = w.y - at.y;
        const a = (dx * v.y - dy * v.x) / det, b = (u.x * dy - u.y * dx) / det;   // along the width, up, in pixels
        return { x: a - 0.5, y: p.h - 0.5 - b };
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------- reading picture files

/** A file's bytes → { mime, w, h } when it is a PNG or a JPEG we can read, else null (checked by content, not by name). */
export function sniffPicture(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const w = dv.getUint32(16), h = dv.getUint32(20);
    return w > 0 && h > 0 && w * h <= MAX_PIXELS ? { mime: 'image/png', w, h } : null;
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    const s = jpegInfo(b);
    return s && s.w * s.h <= MAX_PIXELS ? { mime: 'image/jpeg', w: s.w, h: s.h } : null;
  }
  return null;
}

/** JPEG: the frame header (SOF0–SOF2) → { w, h, components } or null. */
export function jpegInfo(b) {
  let i = 2, adobe = false;   // adobe: the file carries Adobe's APP14 marker (its four-component files are stored inverted)
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) { i += 2; continue; }
    if (m === 0xff) { i++; continue; }   // fill bytes
    const len = (b[i + 2] << 8) | b[i + 3];
    if (m === 0xee && len >= 7 && b[i + 4] === 0x41 && b[i + 5] === 0x64 && b[i + 6] === 0x6f && b[i + 7] === 0x62 && b[i + 8] === 0x65) adobe = true;
    if (m >= 0xc0 && m <= 0xc2) return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], components: b[i + 9], adobe };
    if (m === 0xda || len < 2) return null;
    i += 2 + len;
  }
  return null;
}

/** Any picture CadCraft shows → { mime, w, h } or null: PNG and JPEG (sniffPicture), and BMP, GIF and TIFF, which a
 *  drawing's IMAGE may name and an OLE object may cache. */
export function sniffImage(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const ok = (mime, w, h) => (w > 0 && h > 0 && w * h <= MAX_PIXELS ? { mime, w, h } : null);
  const png = sniffPicture(b);
  if (png) return png;
  if (isJpeg2000(b)) { const i = readJp2(b); return i && i.w * i.h <= MAX_JP2_PIXELS ? { mime: 'image/jp2', w: i.w, h: i.h } : null; }
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length > 26 && b[0] === 0x42 && b[1] === 0x4d) { const old = dv.getUint32(14, true) === 12; return ok('image/bmp', old ? dv.getUint16(18, true) : dv.getInt32(18, true), old ? dv.getUint16(20, true) : Math.abs(dv.getInt32(22, true))); }
  if (b.length > 13 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return ok('image/gif', dv.getUint16(6, true), dv.getUint16(8, true));
  if (isTiff(b)) {
    const big = tiledInfo(b);
    if (big) return big;
    const t6 = decodeRaster({ mime: 'image/tiff', bytes: b }); return t6 ? ok('image/tiff', t6.w, t6.h) : null;   // only a TIFF our reader can read
  }
  return null;
}

/** MW.1432: a TIFF that is read by its tiles (large, or tiled with reduced copies) → its record's fields, else null. */
function tiledInfo(b) {
  try {
    const p = tiffLayout(b).pages[0];
    return isTiledLayout(p) ? { mime: 'image/tiff', w: p.w, h: p.h, tiled: true } : null;
  } catch { return null; }
}

/**
 * Keep a picture file with the drawing. → the stored record, or { error } (not a picture we read, too big).
 * `big` = { file (a Blob), info (its first page, openTiff) }: a large TIFF that is not read into memory (MW.1432).
 */
export function addPicture(doc, name, bytes, big = null) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  let s;
  if (big?.file) {
    if (!big.info) return { error: t('pic.not_picture', { file: name }) };
    s = { mime: 'image/tiff', w: big.info.w, h: big.info.h, tiled: true };
  } else {
    if (b.length > (isJpeg2000(b) ? MAX_JP2_BYTES : isTiff(b) && tiledInfo(b) ? MAX_TILED_BYTES : MAX_BYTES)) return { error: t('pic.too_big', { file: name }) };
    s = sniffImage(b);
  }
  if (!s) return { error: t('pic.not_picture', { file: name }) };
  const rec = { name: String(name).split(/[\\/]/).pop(), bytes: b, mime: s.mime, w: s.w, h: s.h, ...(s.tiled ? { tiled: true } : {}), ...(big?.file ? { blob: big.file } : {}) };
  picturesOf(doc).set(pictureKey(name), rec);
  doc.pictureVersion = (doc.pictureVersion || 0) + 1;
  if (rec.mime === 'image/jp2') startJp2(doc, rec);   // MW.1520: its pixels come later (rec.decoding)
  if (rec.tiled && typeof ImageData === 'function') tiledOf(rec).overview();   // MW.1432: made as it is attached, so there is always something to show
  return rec;
}

/**
 * MW.1520: a JPEG 2000 record is decoded off the page's thread; w and h stay the file's own (what a DWG stores), the
 * pixels may be fewer (rec.shown). A file that cannot be decoded keeps rec.failed, the reason in words: its frame stays.
 */
function startJp2(doc, rec) {
  rec.decoding = decodeJp2(rec.bytes).then((out) => {
    const { reduced, ...raster } = out;
    rec.raster = raster;
    if (reduced) rec.shown = reduced;
  }, (err) => { rec.failed = err.message; }).then(() => { doc.pictureVersion = (doc.pictureVersion || 0) + 1; });
}

/** MW.1520: waits for every picture of a drawing that is still being decoded; → the lines to say about them. */
export async function jp2Notes(doc) {
  const out = [], seen = new Set();
  for (const rec of picturesOf(doc).values()) {
    if (!rec.decoding || seen.has(rec)) continue;
    seen.add(rec);
    await rec.decoding;
    if (rec.failed) out.push(t('jp2.failed', { file: rec.name, why: rec.failed }));
    else if (rec.shown) out.push(t('jp2.reduced', { file: rec.name, w: rec.w, h: rec.h, sw: rec.shown.w, sh: rec.shown.h }));
  }
  return out;
}

/** The picture files a drawing's pictures name that it does not have yet (an OLE object's preview travels inside it). */
export function missingPictures(doc) {
  const out = new Map();
  for (const b of doc.blocks.values()) { const fr = pictureFrame(b); if (fr && !fr.ole && !findPicture(doc, fr.pic.file)) out.set(pictureKey(fr.pic.file), fr.pic.file); }
  for (const file of texturePictures(doc)) if (!findPicture(doc, file)) out.set(pictureKey(file), file);   // MW.1670: a material's texture
  return [...out.values()];
}

/**
 * Which of a folder's own files (relative paths, as its listing gives them) is the picture a drawing names → one of
 * `listing`, or null. The drawing's path is untrusted text: nothing is built from it to be read. Only its last one to three
 * parts are compared (without regard to case) with the listing, longest first ("…\job\images\logo.png" finds
 * "images/logo.png", else "logo.png"), so no absolute, network or ".." path is ever opened.
 */
export function pictureInListing(file, listing) {
  const parts = String(file || '').split(/[\\/]+/).filter(Boolean).map((p) => p.toLowerCase());
  if (!parts.length || !/\.(png|jpe?g|bmp|gif|tiff?|jp2|j2k|jpx)$/.test(parts[parts.length - 1])) return null;
  const low = listing.map((r) => r.toLowerCase());
  for (let k = Math.min(3, parts.length); k > 0; k--) {
    const i = low.indexOf(parts.slice(-k).join('/'));
    if (i >= 0) return listing[i];
  }
  const name = '/' + parts[parts.length - 1];   // else the same name in a folder below (images/, textures/ …): the first listed
  const i = low.findIndex((r) => r.endsWith(name));
  return i >= 0 ? listing[i] : null;
}

/** Loads a drawing's missing pictures from a folder the host lets the page read (host.js HostFolder). → how many. A folder
 *  the page may not list or a file it cannot read is left as missing (IMAGE asks for it). */
export async function loadPicturesFrom(doc, folder) {
  const missing = missingPictures(doc);
  if (!folder || !missing.length) return 0;
  let listing;
  try { listing = await folder.list({ depth: 2 }); } catch { return 0; }
  let n = 0;
  for (const file of missing) {
    const rel = pictureInListing(file, listing);
    if (!rel) continue;
    let rec;
    try { rec = addPicture(doc, rel, new Uint8Array(await folder.read(rel))); } catch { continue; }
    if (rec.error) continue;
    picturesOf(doc).set(pictureKey(file), rec);   // known by the drawing's name for it
    n++;
  }
  return n;
}

/** Raster formats other programs put in an IMAGE that CadCraft does not read (by the drawing's file name). → the extension, or ''. */
export function unreadPictureFormat(file) {
  const ext = (String(file || '').match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
  return !ext || PIC_TYPES[ext] ? '' : /^(pcx|tga|ecw|sid|psd|webp|dds|pgm|ppm|pbm|cal|cals|rlc|ras|sgi|pct|pic|mrsid|jpeg2000)$/.test(ext) ? ext : '';
}

/**
 * Files the person gave ({ name, bytes } each: picked files, or a folder's) → kept with the drawing where a picture the drawing
 * names is still missing. A file matches by its exact name, else when its name contains the one the drawing names (eTransmit
 * and other exports add a prefix). → { n (pictures now found), unused (names no picture uses), errors (texts) }
 */
export function addPickedPictures(doc, files) {
  const missing = missingPictures(doc), out = { n: 0, unused: [], errors: [] };
  for (const f of files) {
    const k = pictureKey(f.name), stem = k.replace(/\.[a-z0-9]+$/, '');
    const target = missing.find((m) => pictureKey(m) === k) || missing.find((m) => { const s = pictureKey(m).replace(/\.[a-z0-9]+$/, ''); return s.length >= 3 && stem.includes(s); });
    if (!target) { out.unused.push(f.name); continue; }
    const rec = addPicture(doc, f.name, f.bytes, f.file ? f : null);
    if (rec.error) { out.errors.push(rec.error); continue; }
    if (pictureKey(target) !== k) picturesOf(doc).set(pictureKey(target), rec);   // known by the drawing's name too
    out.n++;
  }
  if (out.n) doc.pictureVersion = (doc.pictureVersion || 0) + 1;
  return out;
}

/** The stored file for a picture: exact name, else a stored file whose name contains it (exports prefix the project). */
export function findPicture(doc, file) {
  const m = picturesOf(doc), k = pictureKey(file);
  if (!k) return null;
  if (m.has(k)) return m.get(k);
  const stem = k.replace(/\.[a-z0-9]+$/, '');
  for (const [key, rec] of m) if (stem.length >= 3 && key.includes(stem)) return rec;
  return null;
}

// ---------------------------------------------------------------------------------------------- BMP, GIF, TIFF
// All three are decoded to { w, h, rgb, alpha | null } (rows top first). The stored file is never rewritten: what a PDF, an
// SVG or the screen needs is made from it. File data is untrusted; anything unexpected gives null.

/** MS BMP: 1, 4, 8, 16, 24 and 32 bits, uncompressed or bit fields, and RLE8 / RLE4. */
export function decodeBmp(b) {
  if (b.length < 26 || b[0] !== 0x42 || b[1] !== 0x4d) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const off = dv.getUint32(10, true), hdr = dv.getUint32(14, true), core = hdr === 12;
  if (!core && (hdr < 40 || 14 + hdr > b.length)) return null;
  const w = core ? dv.getUint16(18, true) : dv.getInt32(18, true), sh = core ? dv.getUint16(20, true) : dv.getInt32(22, true), h = Math.abs(sh);
  const bits = dv.getUint16(core ? 24 : 28, true), comp = core ? 0 : dv.getUint32(30, true);
  if (!(w > 0 && h > 0) || w * h > MAX_PIXELS || ![1, 4, 8, 16, 24, 32].includes(bits) || ![0, 1, 2, 3].includes(comp)) return null;
  if ((comp === 1 && bits !== 8) || (comp === 2 && bits !== 4) || (comp === 3 && bits !== 16 && bits !== 32)) return null;
  // colour masks: BI_BITFIELDS has them after a 40-byte header (inside a longer one); alpha only where the header has the field
  let masks = bits === 16 ? [0x7c00, 0x3e0, 0x1f, 0] : [0xff0000, 0xff00, 0xff, 0];
  if (comp === 3) { if (b.length < 66) return null; masks = [dv.getUint32(54, true), dv.getUint32(58, true), dv.getUint32(62, true), hdr >= 56 ? dv.getUint32(66, true) : 0]; }
  const pal = [], entry = core ? 3 : 4;
  if (bits <= 8) {
    let n = core ? 0 : dv.getUint32(46, true);
    if (!n || n > 1 << bits) n = 1 << bits;
    for (let i = 0, p = 14 + hdr; i < n && p + 3 <= Math.min(off, b.length); i++, p += entry) pal.push([b[p + 2], b[p + 1], b[p]]);
  }
  const rgb = new Uint8Array(w * h * 3), alpha = masks[3] && comp === 3 ? new Uint8Array(w * h) : null;
  const row = (y) => (sh > 0 ? h - 1 - y : y);   // a positive height: the bottom row comes first
  const put = (x, y, i) => { const c = pal[i] || [0, 0, 0], k = (row(y) * w + x) * 3; rgb[k] = c[0]; rgb[k + 1] = c[1]; rgb[k + 2] = c[2]; };
  if (comp === 1 || comp === 2) {
    for (let k = 0; k < w * h; k++) { const c = pal[0] || [0, 0, 0]; rgb.set(c, k * 3); }
    let p = off, x = 0, y = 0;
    const dot = (v) => { if (x < w && y < h) put(x, y, v); x++; };
    while (p + 1 < b.length && y < h) {
      const n = b[p++], v = b[p++];
      if (n) { for (let i = 0; i < n; i++) dot(bits === 8 ? v : i & 1 ? v & 15 : v >> 4); continue; }
      if (v === 0) { x = 0; y++; } else if (v === 1) break; else if (v === 2) { x += b[p++] || 0; y += b[p++] || 0; }
      else {
        const bytes = bits === 8 ? v : (v + 1) >> 1;
        for (let i = 0; i < v; i++) dot(bits === 8 ? b[p + i] : i & 1 ? b[p + (i >> 1)] & 15 : b[p + (i >> 1)] >> 4);
        p += bytes + (bytes & 1);
      }
    }
    return { w, h, rgb, alpha: null };
  }
  const stride = Math.floor((w * bits + 31) / 32) * 4;
  if (off < 26 || off + stride * (h - 1) + Math.ceil(w * bits / 8) > b.length) return null;
  const channel = (v, m) => { if (!m) return 0; let s = 0; while (!((m >>> s) & 1)) s++; const max = m >>> s; return Math.round((((v & m) >>> s) * 255) / max); };
  for (let y = 0; y < h; y++) {
    const at = off + y * stride;
    for (let x = 0; x < w; x++) {
      if (bits <= 8) { const per = 8 / bits; put(x, y, (b[at + Math.floor(x / per)] >> (8 - bits * ((x % per) + 1))) & ((1 << bits) - 1)); continue; }
      const k = row(y) * w + x;
      if (bits === 24) { rgb[k * 3] = b[at + x * 3 + 2]; rgb[k * 3 + 1] = b[at + x * 3 + 1]; rgb[k * 3 + 2] = b[at + x * 3]; continue; }
      const v = bits === 16 ? dv.getUint16(at + x * 2, true) : dv.getUint32(at + x * 4, true);
      rgb[k * 3] = channel(v, masks[0]); rgb[k * 3 + 1] = channel(v, masks[1]); rgb[k * 3 + 2] = channel(v, masks[2]);
      if (alpha) alpha[k] = channel(v, masks[3]);
    }
  }
  return { w, h, rgb, alpha: alpha && alpha.every((a) => a === 0) ? null : alpha };
}

/** GIF 89a: the first image (variable-length LZW, interlace, a transparent colour). */
export function decodeGif(b) {
  if (b.length < 14 || b[0] !== 0x47 || b[1] !== 0x49 || b[2] !== 0x46) return null;
  const u16 = (o) => b[o] | (b[o + 1] << 8);
  const w = u16(6), h = u16(8);
  if (!(w > 0 && h > 0) || w * h > MAX_PIXELS) return null;
  let p = 13, global = null, clear = -1;
  if (b[10] & 0x80) { const n = 3 * (2 << (b[10] & 7)); global = b.subarray(p, p + n); p += n; }
  const blocks = () => { const parts = []; while (p < b.length && b[p]) { parts.push(b.subarray(p + 1, p + 1 + b[p])); p += b[p] + 1; } p++; return parts; };
  while (p < b.length) {
    const kind = b[p++];
    if (kind === 0x21) { const label = b[p++]; if (label === 0xf9 && b[p] >= 4 && b[p + 1] & 1) clear = b[p + 4]; blocks(); continue; }
    if (kind !== 0x2c || p + 9 > b.length) return null;
    const ix = u16(p), iy = u16(p + 2), iw = u16(p + 4), ih = u16(p + 6), flags = b[p + 8];
    p += 9;
    let pal = global;
    if (flags & 0x80) { const n = 3 * (2 << (flags & 7)); pal = b.subarray(p, p + n); p += n; }
    const min = b[p++];
    if (!pal || !(iw > 0 && ih > 0) || iw * ih > MAX_PIXELS || min < 2 || min > 8) return null;
    const data = concat(blocks()), out = new Uint8Array(iw * ih);
    const prefix = new Int32Array(4096), suffix = new Uint8Array(4096), stack = new Uint8Array(4097);
    const CLEAR = 1 << min, END = CLEAR + 1;
    let size = min + 1, next = END + 1, prev = -1, first = 0, acc = 0, nbits = 0, at = 0, n = 0;
    for (let i = 0; i < CLEAR; i++) suffix[i] = i;
    while (n < out.length) {
      while (nbits < size && at < data.length) { acc |= data[at++] << nbits; nbits += 8; }
      if (nbits < size) break;
      let code = acc & ((1 << size) - 1);
      acc >>>= size; nbits -= size;
      if (code === CLEAR) { size = min + 1; next = END + 1; prev = -1; continue; }
      if (code === END) break;
      if (prev < 0) { if (code >= CLEAR) return null; out[n++] = first = code; prev = code; continue; }
      const given = code;
      let sp = 0;
      if (code > next) return null;
      if (code === next) { stack[sp++] = first; code = prev; }
      while (code > END && sp < 4096) { stack[sp++] = suffix[code]; code = prefix[code]; }
      stack[sp++] = first = code;
      while (sp && n < out.length) out[n++] = stack[--sp];
      if (next < 4096) { prefix[next] = prev; suffix[next] = first; next++; if (next === 1 << size && size < 12) size++; }
      prev = given;
    }
    const rows = [];
    if (flags & 0x40) for (const [from, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let y = from; y < ih; y += step) rows.push(y);
    const rgb = new Uint8Array(w * h * 3), alpha = new Uint8Array(w * h);
    for (let r = 0; r < ih; r++) {
      const y = iy + (flags & 0x40 ? rows[r] : r);
      for (let x = 0; x < iw; x++) {
        const i = out[r * iw + x];
        if (y >= h || ix + x >= w || i === clear) continue;
        const k = y * w + ix + x;
        rgb[k * 3] = pal[i * 3]; rgb[k * 3 + 1] = pal[i * 3 + 1]; rgb[k * 3 + 2] = pal[i * 3 + 2]; alpha[k] = 255;
      }
    }
    return { w, h, rgb, alpha: alpha.every((a) => a === 255) ? null : alpha };
  }
  return null;
}

const rasters = new WeakMap();   // stored record → its decoded pixels | null
/** A stored BMP, GIF or TIFF record's pixels ({ w, h, rgb, alpha }), or null (another kind, damaged, a form not read). */
export function decodeRaster(rec) {
  if (rec.mime === 'image/jp2') return rec.raster || null;   // MW.1520: made by startJp2; not yet here is not a failure
  if (rasters.has(rec)) return rasters.get(rec);
  if (rec.tiled && (rec.w * rec.h > MAX_PIXELS || rec.blob)) return null;   // MW.1432: too large to hold whole (screen and plot read its tiles)
  let img = null;
  try {
    if (rec.mime === 'image/x-raster') img = rec.raster;   // MW.504: a picture made in the app (a viewport's shaded view): { w, h, rgb, alpha }
    else if (rec.mime === 'image/bmp') img = decodeBmp(rec.bytes);
    else if (rec.mime === 'image/gif') img = decodeGif(rec.bytes);
    else if (rec.mime === 'image/tiff') {
      const r = readTiff(rec.bytes, 0);   // the first page
      if (r.w * r.h <= MAX_PIXELS) {
        let rgb = r.data;
        if (r.channels === 1) { rgb = new Uint8Array(r.w * r.h * 3); for (let k = 0; k < r.w * r.h; k++) rgb[k * 3] = rgb[k * 3 + 1] = rgb[k * 3 + 2] = r.data[k]; }
        img = { w: r.w, h: r.h, rgb, alpha: null };
      }
    }
  } catch { img = null; }   // the reader refuses what it cannot read
  rasters.set(rec, img);
  return img;
}

/** Decoded pixels → a PNG file, stored (not compressed) so it can be made without waiting: for an SVG, which takes no TIFF. */
export function pngFromPixels({ w, h, rgb, alpha }) {
  const ch = alpha ? 4 : 3, raw = new Uint8Array(h * (w * ch + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, o = y * (w * ch + 1) + 1 + x * ch;
    raw[o] = rgb[k * 3]; raw[o + 1] = rgb[k * 3 + 1]; raw[o + 2] = rgb[k * 3 + 2];
    if (alpha) raw[o + 3] = alpha[k];
  }
  const n = Math.max(1, Math.ceil(raw.length / 65535)), z = new Uint8Array(2 + raw.length + 5 * n + 4);
  z[0] = 0x78; z[1] = 0x01;
  let at = 2;
  for (let i = 0; i < n; i++) {
    const part = raw.subarray(i * 65535, (i + 1) * 65535);
    z[at++] = i === n - 1 ? 1 : 0; z[at++] = part.length & 255; z[at++] = part.length >> 8; z[at++] = ~part.length & 255; z[at++] = (~part.length >> 8) & 255;
    z.set(part, at); at += part.length;
  }
  let s1 = 1, s2 = 0;
  for (let i = 0; i < raw.length; i++) { s1 = (s1 + raw[i]) % 65521; s2 = (s2 + s1) % 65521; }
  new DataView(z.buffer).setUint32(at, ((s2 << 16) | s1) >>> 0);
  const crcT = Array.from({ length: 256 }, (_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const chunk = (type, d) => {
    const o = new Uint8Array(12 + d.length), v = new DataView(o.buffer);
    v.setUint32(0, d.length); for (let i = 0; i < 4; i++) o[4 + i] = type.charCodeAt(i); o.set(d, 8);
    let c = 0xffffffff; for (let i = 4; i < 8 + d.length; i++) c = crcT[(c ^ o[i]) & 255] ^ (c >>> 8);
    v.setUint32(8 + d.length, (c ^ 0xffffffff) >>> 0);
    return o;
  };
  const ihdr = new Uint8Array(13), hv = new DataView(ihdr.buffer);
  hv.setUint32(0, w); hv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2;
  return concat([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', z), chunk('IEND', new Uint8Array(0))]);
}

// ---------------------------------------------------------------------------------------------- PNG decoding (PDF)

async function inflate(bytes) {
  const ds = new DecompressionStream('deflate');
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer());
}
async function deflate(bytes) {
  const cs = new CompressionStream('deflate');
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(cs)).arrayBuffer());
}

/**
 * PNG → { w, h, rgb (Uint8Array w×h×3), alpha (Uint8Array w×h) | null }. Every PNG colour type and bit depth: grey (1, 2,
 * 4, 8, 16 bits), RGB, palette (1, 2, 4, 8 bits), grey+alpha, RGBA; transparency by tRNS (palette, or a grey / RGB key);
 * Adam7 interlaced files; 16-bit taken to 8. Anything damaged gives null. File data is untrusted.
 * (Before FX.613 only 8-bit and 16-bit, not interlaced, files were read: a scanned line drawing saved as a 1-bit PNG, an
 * indexed 4-bit logo or a web-saved interlaced picture showed on screen and was left out of the PDF.)
 */
const ADAM7 = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];   // first column, first row, column step, row step
export async function decodePng(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let i = 8, w = 0, h = 0, depth = 0, ct = 0, inter = 0, pal = null, trns = null;
  const idat = [];
  while (i + 12 <= b.length) {
    const len = dv.getUint32(i), type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    if (i + 12 + len > b.length) return null;
    const d = b.subarray(i + 8, i + 8 + len);
    if (type === 'IHDR') { w = dv.getUint32(i + 8); h = dv.getUint32(i + 12); depth = d[8]; ct = d[9]; inter = d[12]; }
    else if (type === 'PLTE') pal = d;
    else if (type === 'tRNS') trns = d;
    else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    i += 12 + len;
  }
  const okDepth = ct === 0 ? [1, 2, 4, 8, 16].includes(depth) : ct === 3 ? [1, 2, 4, 8].includes(depth) : [8, 16].includes(depth);
  if (!w || !h || w * h > MAX_PIXELS || (inter !== 0 && inter !== 1) || !okDepth || ![0, 2, 3, 4, 6].includes(ct)) return null;
  const chans = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct], bits = chans * depth, bpp = Math.max(1, bits >> 3);   // bpp: bytes the filters look back
  let raw;
  try { raw = await inflate(concat(idat)); } catch { return null; }
  const passes = (inter ? ADAM7 : [[0, 0, 1, 1]]).map(([x0, y0, dx, dy]) => ({ x0, y0, dx, dy, pw: Math.ceil((w - x0) / dx), ph: Math.ceil((h - y0) / dy) })).filter((p) => p.pw > 0 && p.ph > 0);
  const rgb = new Uint8Array(w * h * 3);
  let alpha = ct === 4 || ct === 6 || trns ? new Uint8Array(w * h).fill(255) : null;
  const key = ct === 0 && trns && trns.length >= 2 ? [(trns[0] << 8) | trns[1]] : ct === 2 && trns && trns.length >= 6 ? [(trns[0] << 8) | trns[1], (trns[2] << 8) | trns[3], (trns[4] << 8) | trns[5]] : null;
  const top = (1 << Math.min(depth, 8)) - 1;
  let at = 0;
  for (const p of passes) {
    const stride = Math.ceil(p.pw * bits / 8);
    if (raw.length < at + p.ph * (stride + 1)) return null;
    const px = new Uint8Array(p.ph * stride);
    for (let y = 0; y < p.ph; y++) {
      const f = raw[at + y * (stride + 1)], src = raw.subarray(at + y * (stride + 1) + 1, at + (y + 1) * (stride + 1)), out = px.subarray(y * stride, (y + 1) * stride), up = y ? px.subarray((y - 1) * stride, y * stride) : null;
      for (let x = 0; x < stride; x++) {
        const a = x >= bpp ? out[x - bpp] : 0, u = up ? up[x] : 0, c = up && x >= bpp ? up[x - bpp] : 0;
        let v = src[x];
        if (f === 1) v += a; else if (f === 2) v += u; else if (f === 3) v += (a + u) >> 1;
        else if (f === 4) { const q = a + u - c, pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
        else if (f !== 0) return null;
        out[x] = v & 0xff;
      }
    }
    at += p.ph * (stride + 1);
    // sample n of a row: the whole value as the file has it (up to 16 bits)
    const sample = (row, n) => {
      if (depth === 8) return px[row + n];
      if (depth === 16) return (px[row + 2 * n] << 8) | px[row + 2 * n + 1];
      const bit = n * depth;
      return (px[row + (bit >> 3)] >> (8 - depth - (bit & 7))) & top;
    };
    for (let y = 0; y < p.ph; y++) {
      for (let x = 0; x < p.pw; x++) {
        const k = (p.y0 + y * p.dy) * w + p.x0 + x * p.dx, row = y * stride, s = (j) => sample(row, x * chans + j);
        const eight = (v) => (depth === 16 ? v >> 8 : depth < 8 ? Math.round(v * 255 / top) : v);
        if (ct === 3) {
          const ix = s(0);
          rgb[k * 3] = pal?.[ix * 3] ?? 0; rgb[k * 3 + 1] = pal?.[ix * 3 + 1] ?? 0; rgb[k * 3 + 2] = pal?.[ix * 3 + 2] ?? 0;
          if (alpha) alpha[k] = trns && ix < trns.length ? trns[ix] : 255;
        } else if (ct === 0 || ct === 4) {
          const g = s(0);
          rgb[k * 3] = rgb[k * 3 + 1] = rgb[k * 3 + 2] = eight(g);
          if (ct === 4) alpha[k] = eight(s(1)); else if (key && g === key[0]) alpha[k] = 0;
        } else {
          const r = s(0), g = s(1), bl = s(2);
          rgb[k * 3] = eight(r); rgb[k * 3 + 1] = eight(g); rgb[k * 3 + 2] = eight(bl);
          if (ct === 6) alpha[k] = eight(s(3)); else if (key && r === key[0] && g === key[1] && bl === key[2]) alpha[k] = 0;
        }
      }
    }
  }
  if (alpha && alpha.every((v) => v === 255)) alpha = null;
  return { w, h, rgb, alpha };
}
function concat(list) { const n = list.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let at = 0; for (const x of list) { o.set(x, at); at += x.length; } return o; }

/** Box-filter a decoded picture down to at most w2 × h2 pixels. */
export function shrink(img, w2, h2) {
  const { w, h } = img, rgb = new Uint8Array(w2 * h2 * 3), alpha = img.alpha ? new Uint8Array(w2 * h2) : null;
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
    const x0 = Math.floor(x * w / w2), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / w2)), y0 = Math.floor(y * h / h2), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / h2));
    let r = 0, g = 0, bl = 0, a = 0, n = 0;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const k = yy * w + xx; r += img.rgb[k * 3]; g += img.rgb[k * 3 + 1]; bl += img.rgb[k * 3 + 2]; if (alpha) a += img.alpha[k]; n++; }
    const o = y * w2 + x;
    rgb[o * 3] = r / n; rgb[o * 3 + 1] = g / n; rgb[o * 3 + 2] = bl / n; if (alpha) alpha[o] = a / n;
  }
  return { w: w2, h: h2, rgb, alpha };
}

/**
 * A picture as a PDF image (WL.13): its own pixels — a JPEG goes in as it is (DCTDecode), a PNG decoded and deflated (its
 * transparency as a soft mask) — unless `maxDpi` (pixels per inch on the paper) is set and the picture is printed
 * denser than that: then a PNG is shrunk to it (a JPEG stays as it is, said in `kept`). `mmW`, `mmH` = its printed size.
 * → { w, h, filter, data, colors, smask?: { data }, shrunk?, kept? } | null
 */
export async function pdfImage(rec, { maxDpi = 0, mmW = 0, mmH = 0, adj = null } = {}) {
  if (!rec) return null;
  if (metafileOf(rec)) {   // a metafile picture (an OLE object's): painted at the plot's resolution, 600 a inch unless a lower cap is set
    const [w, h] = metafileSize(rec, Math.min(maxDpi > 0 ? maxDpi : 600, 600), mmW, mmH);
    await readyBitmaps(metafileBitmaps(rec));
    const cv = metafileCanvas(rec, w, h);
    const px = cv ? cv.getContext('2d').getImageData(0, 0, w, h).data : null;
    if (!px) return null;   // no canvas here (Node): left out, and the report says so
    const rgb = new Uint8Array(w * h * 3);
    for (let i = 0, o = 0; i < px.length; i += 4) { rgb[o++] = px[i]; rgb[o++] = px[i + 1]; rgb[o++] = px[i + 2]; }
    return { w, h, filter: 'FlateDecode', data: await deflate(rgb), colors: 3 };
  }
  const tone = adj && !colourNeutral(adj) ? adj : null;   // MW.87: only a picture with a colour change is decoded and re-encoded
  if (rec.mime === 'image/jpeg' && !tone) {
    const s = jpegInfo(rec.bytes);
    if (!s || ![1, 3, 4].includes(s.components)) return null;
    const dense = maxDpi > 0 && mmW > 0 && s.w / (mmW / 25.4) > maxDpi * 1.01;
    // four components = CMYK, printed as the PDF's DeviceCMYK (no profile); a file with Adobe's marker holds inverted values (FX.613)
    return { w: s.w, h: s.h, filter: 'DCTDecode', data: rec.bytes, colors: s.components, ...(s.components === 4 && s.adobe ? { invert: true } : {}), ...(dense ? { kept: true } : {}) };
  }
  if (rec.decoding) await rec.decoding;   // MW.1520
  let img = rec.mime === 'image/png' ? await decodePng(rec.bytes) : rec.mime === 'image/jpeg' ? await decodeJpegPixels(rec) : decodeRaster(rec);   // BMP, GIF, TIFF go in as their pixels
  if (!img) return null;
  if (tone) img = toned(img, tone);
  let shrunk = false;
  if (maxDpi > 0 && mmW > 0 && mmH > 0) {
    const w2 = Math.max(1, Math.round(maxDpi * mmW / 25.4)), h2 = Math.max(1, Math.round(maxDpi * mmH / 25.4));
    if (w2 < img.w && h2 < img.h) { img = shrink(img, w2, h2); shrunk = true; }
  }
  return { w: img.w, h: img.h, filter: 'FlateDecode', data: await deflate(img.rgb), colors: 3, ...(img.alpha ? { smask: { data: await deflate(img.alpha) } } : {}), ...(shrunk ? { shrunk } : {}) };
}

/** MW.87: a JPEG as pixels (the browser decodes it; no decoder of our own), or null where there is no browser. */
async function decodeJpegPixels(rec) {
  if (typeof createImageBitmap !== 'function') return null;
  try {
    const bm = await createImageBitmap(new Blob([rec.bytes], { type: rec.mime })), w = bm.width, h = bm.height;
    const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(bm, 0, 0);
    const d = cx.getImageData(0, 0, w, h).data, rgb = new Uint8Array(w * h * 3);
    for (let k = 0; k < w * h; k++) { rgb[k * 3] = d[k * 4]; rgb[k * 3 + 1] = d[k * 4 + 1]; rgb[k * 3 + 2] = d[k * 4 + 2]; }
    return { w, h, rgb, alpha: null };
  } catch { return null; }
}
/** MW.87: decoded pixels with the colour adjustment (the same matrix as the screen); alpha untouched. */
function toned(img, adj) {
  const fn = colourFn(adj), rgb = new Uint8Array(img.rgb.length);
  for (let k = 0; k < img.w * img.h; k++) { const o = fn(img.rgb[k * 3], img.rgb[k * 3 + 1], img.rgb[k * 3 + 2]); rgb[k * 3] = o[0]; rgb[k * 3 + 1] = o[1]; rgb[k * 3 + 2] = o[2]; }
  return { ...img, rgb };
}

// ---------------------------------------------------------------------------------------------- the screen

const bitmaps = new WeakMap();   // stored record → ImageBitmap | 'loading' | 'failed'
/** What createImageBitmap takes for a record: the file itself, or (a TIFF, which browsers do not decode) its pixels. */
function bitmapSource(rec) {
  if (rec.mime !== 'image/tiff' && rec.mime !== 'image/x-raster' && rec.mime !== 'image/jp2') return new Blob([rec.bytes], { type: rec.mime });   // (MW.504: a viewport's shaded picture is raw pixels too)
  const img = decodeRaster(rec);
  if (!img) return null;
  const rgba = new Uint8ClampedArray(img.w * img.h * 4);
  for (let k = 0; k < img.w * img.h; k++) { rgba[k * 4] = img.rgb[k * 3]; rgba[k * 4 + 1] = img.rgb[k * 3 + 1]; rgba[k * 4 + 2] = img.rgb[k * 3 + 2]; rgba[k * 4 + 3] = img.alpha ? img.alpha[k] : 255; }
  return new ImageData(rgba, img.w, img.h);
}
const pending = new WeakMap();   // stored record → the promise of its bitmap
function startBitmap(rec) {
  if (rec.tiled) return tiledOf(rec).overview();   // MW.1432: never decoded whole
  let p = pending.get(rec);
  if (!p) {
    bitmaps.set(rec, 'loading');
    if (metafileOf(rec)) {   // a metafile picture: the bitmaps inside it first, then the whole picture painted once (for what wants a bitmap: a faded picture, a DWF)
      p = Promise.all(metafileBitmaps(rec).map(startBitmap)).then(() => { const cv = metafileCanvas(rec, ...metafileSize(rec, 0, 0, 0)); bitmaps.set(rec, cv || 'failed'); return cv; }, () => { bitmaps.set(rec, 'failed'); return null; });
      pending.set(rec, p);
      return p;
    }
    // MW.1520: a JPEG 2000 picture's pixels may still be on their way
    p = Promise.resolve(rec.decoding).then(() => { const src = bitmapSource(rec); return src ? createImageBitmap(src) : Promise.reject(new Error('picture')); }).then((bm) => { bitmaps.set(rec, bm); return bm; }, () => { bitmaps.set(rec, 'failed'); return null; });
    pending.set(rec, p);
  }
  return p;
}

// ---- metafile pictures (an OLE object that cached a metafile: ole.js olePicture; metafile.js reads and paints it) ----

const isMetafile = (rec) => !!rec && (rec.mime === 'image/emf' || rec.mime === 'image/wmf');
/** What a metafile picture draws (metafile.js readMetafile), or null: another kind of picture, or a metafile that cannot be read. */
export function metafileOf(rec) {
  if (!isMetafile(rec)) return null;
  if (rec.mf === undefined) { try { rec.mf = readMetafile(rec.bytes); } catch { rec.mf = null; } }   // a record that came with only its bytes
  return rec.mf || null;
}
/** The bitmaps inside a metafile picture, as records the bitmap store takes. */
function metafileBitmaps(rec) { return (metafileOf(rec)?.items || []).filter((it) => it.t === 'img' && it.bmp).map((it) => it.bmp); }
/** Pixels for a metafile picture: `dpi` on a print `mmW` × `mmH`, else five times its own pixels; never over 4096 a side or 16 million. */
function metafileSize(rec, dpi, mmW, mmH) {
  const r = metafileOf(rec).rect, rw = r.x1 - r.x0, rh = r.y1 - r.y0;
  let w = dpi > 0 && mmW > 0 && mmH > 0 ? dpi * mmW / 25.4 : rw * 5, h = dpi > 0 && mmW > 0 && mmH > 0 ? dpi * mmH / 25.4 : rh * 5;
  const cap = Math.min(1, (dpi > 0 ? 8192 : 4096) / Math.max(w, h), Math.sqrt((dpi > 0 ? 40e6 : 16e6) / (w * h)));
  return [Math.max(1, Math.round(w * cap)), Math.max(1, Math.round(h * cap))];
}
let paints;
/** Can this page paint a metafile picture? It needs a canvas with text and clipping. Without one (Node: the tests, tools with no screen)
 *  an OLE object's metafile is drawn from the entities made of it (walk.js; metafile.js metafileParts). */
export function paintsMetafiles() {
  if (paints === undefined) {
    paints = false;
    try {
      const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(1, 1) : typeof document !== 'undefined' && document.createElement ? document.createElement('canvas') : null;
      paints = canPaint(cv?.getContext?.('2d'));
    } catch { paints = false; }
  }
  return paints;
}
const canPaint = (ctx) => !!ctx && typeof ctx.clip === 'function' && typeof ctx.fillText === 'function' && typeof ctx.measureText === 'function' && typeof ctx.createLinearGradient === 'function';
/**
 * A picture file's pixels, unpacked by the page: a Blob (PNG, JPEG) → { w, h, rgb } (rows top first, 3 bytes a pixel; see-through
 * parts on white), or null where there is no canvas or the picture cannot be read. For a picture kept inside the drawing
 * (pastepic.js placeEmbeddedPicture).
 */
export async function picturePixels(blob) {
  try {
    if (typeof createImageBitmap !== 'function') return null;
    const bm = await createImageBitmap(blob), w = bm.width, h = bm.height;
    const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(bm, 0, 0); bm.close?.();
    const px = ctx.getImageData(0, 0, w, h).data, rgb = new Uint8Array(w * h * 3);
    for (let i = 0, o = 0; o < rgb.length; i += 4, o += 3) { rgb[o] = px[i]; rgb[o + 1] = px[i + 1]; rgb[o + 2] = px[i + 2]; }
    return { w, h, rgb };
  } catch { return null; }
}

/** A metafile picture painted `w` × `h` pixels on a canvas of its own, or null where there is no canvas (Node). */
export function metafileCanvas(rec, w, h, { onReady = null, html = false } = {}) {
  const mf = metafileOf(rec);
  if (!mf) return null;
  let cv = null;
  if (!html && typeof OffscreenCanvas === 'function') cv = new OffscreenCanvas(w, h);
  else if (typeof document !== 'undefined') cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = cv?.getContext('2d');
  if (!canPaint(ctx)) return null;
  const r = mf.rect, sx = w / (r.x1 - r.x0), sy = h / (r.y1 - r.y0);
  ctx.setTransform(sx, 0, 0, sy, -r.x0 * sx, -r.y0 * sy);
  paintMetafile(ctx, mf, { px: Math.min(sx, sy), bitmapOf: (bmp) => pictureBitmap(bmp, onReady) });
  return cv;
}
/** A metafile picture as a PNG data URI (an SVG carries it so), or null. */
export function metafileDataUri(rec) {
  if (!metafileOf(rec) || typeof document === 'undefined') return null;
  const [w, h] = metafileSize(rec, 0, 0, 0);
  try { return metafileCanvas(rec, w, h, { html: true })?.toDataURL('image/png') || null; } catch { return null; }
}
/** Decodes records' bitmaps before a picture is made in one go (the PNG export). */
export async function readyBitmaps(records) {
  if (typeof createImageBitmap !== 'function') return;
  for (const rec of records) await startBitmap(rec);
}

/** The picture's bitmap for drawing on screen, or null while it decodes (`onReady` is called once it can be drawn). */
export function pictureBitmap(rec, onReady) {
  if (!rec || typeof createImageBitmap !== 'function') return null;
  if (rec.tiled) {   // MW.1432: its coarsest level stands for it where one bitmap is wanted
    const big = tiledOf(rec);
    if (!big.over) big.overview().then((got) => { if (got) onReady?.(); });
    return big.over;
  }
  const got = bitmaps.get(rec);
  if (got && got !== 'loading' && got !== 'failed') return got;
  if (!got) startBitmap(rec).then((bm) => { if (bm) onReady?.(); });
  else if (got === 'loading' && onReady) pending.get(rec)?.then((bm) => { if (bm) onReady(); });
  return null;
}

/** MW.87: the bitmap with the colour adjustment applied (cached per picture; the last setting only, so dragging a slider holds one copy). */
const adjusted = new WeakMap();
const MAX_ADJ_PX = 4e6;   // beyond this the adjusted copy for the screen is made smaller
export function adjustedBitmap(rec, bm, adj) {
  const key = adjustKey(adj);
  let looks = adjusted.get(rec);
  if (!looks) adjusted.set(rec, (looks = new Map()));
  const got = looks.get(key);
  if (got && got.src === bm) return got.canvas;
  const k = Math.min(1, Math.sqrt(MAX_ADJ_PX / (bm.width * bm.height))), w = Math.max(1, Math.round(bm.width * k)), h = Math.max(1, Math.round(bm.height * k));
  const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(bm, 0, 0, w, h);
  const id = cx.getImageData(0, 0, w, h);
  adjustPixels(id.data, adj);
  cx.putImageData(id, 0, 0);
  if (looks.size >= 8) looks.delete(looks.keys().next().value);   // dragging a slider makes many: the oldest goes
  looks.set(key, { src: bm, canvas: cv });
  return cv;
}

/**
 * Draw pictures on a canvas: `list` = what walk.js reported ([{ file, place: {x, y, ux, uy, vx, vy, w, h}, clip: [x, y, …],
 * alpha }] in drawing coordinates), T = drawing → CSS px ([a b c d e f]), (ox, oy) the pane's offset, dpr the device
 * pixel ratio. For view.js (cad-draw): call it in drawCache after the fills, with doc and its redraw.
 */
export function drawPictures(ctx, list, T, { doc, files, dpr = 1, ox = 0, oy = 0, onReady } = {}) {
  for (const p of list || []) {
    const rec = files ? files.get(p.file) : findPicture(doc, p.file);   // `files`: a plot's display list brings its own
    const alpha = Number.isFinite(p.alpha) ? p.alpha : 1;
    // a metafile picture (an OLE object's) is painted from what it draws, so it is sharp at any zoom; a faded one goes through a bitmap,
    // so its parts do not show through one another
    const mf = alpha > 0.999 && !p.adj && canPaint(ctx) ? metafileOf(rec) : null;   // (MW.87: one with a colour change goes through a bitmap too)
    const tiled = !p.shot && !!rec?.tiled;   // MW.1432: drawn from its tiles (a plot's `shot` = the piece already read for it)
    let bm = mf || tiled ? null : p.shot ? p.shot.cv : pictureBitmap(rec, onReady);
    if (!bm && !mf && !tiled) continue;
    if (bm && p.adj && !p.shot) bm = adjustedBitmap(rec, bm, p.adj);   // MW.87
    const q = p.shot?.place || p.place, M = (x, y) => [T[0] * x + T[2] * y + T[4] + ox, T[1] * x + T[3] * y + T[5] + oy];
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (p.clip && p.clip.length >= 6) {
      ctx.beginPath();
      for (let i = 0; i + 1 < p.clip.length; i += 2) { const [sx, sy] = M(p.clip[i], p.clip[i + 1]); if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); }
      ctx.closePath(); ctx.clip();
    }
    // the bitmap's unit square: x along the width, y down from the top row — onto the picture's corners on screen
    const top = M(q.x + q.vx * q.h, q.y + q.vy * q.h);
    const a = T[0] * q.ux * q.w + T[2] * q.uy * q.w, b = T[1] * q.ux * q.w + T[3] * q.uy * q.w;
    const c = -(T[0] * q.vx * q.h + T[2] * q.vy * q.h), d = -(T[1] * q.vx * q.h + T[3] * q.vy * q.h);
    if (mf) {
      const r = mf.rect, rw = r.x1 - r.x0, rh = r.y1 - r.y0;
      ctx.transform(a / rw, b / rw, c / rh, d / rh, top[0], top[1]);
      ctx.translate(-r.x0, -r.y0);
      paintMetafile(ctx, mf, { px: dpr * Math.min(Math.hypot(a, b) / rw, Math.hypot(c, d) / rh), bitmapOf: (bmp) => pictureBitmap(bmp, onReady) });
      ctx.restore();
      continue;
    }
    ctx.globalAlpha = alpha;
    const op = p.blend && drawnBlend(p.blend);   // MW.1344: a layer picture's blend mode (save / restore puts it back)
    if (op) ctx.globalCompositeOperation = op;
    if (tiled) drawTiled(ctx, rec, [a / q.w, b / q.w, c / q.h, d / q.h, top[0], top[1]], { dpr, adj: p.adj, onReady });
    else {
      ctx.transform(a / bm.width, b / bm.width, c / bm.height, d / bm.height, top[0], top[1]);
      ctx.drawImage(bm, 0, 0);
    }
    ctx.restore();
  }
}
