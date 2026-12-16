/* SPDX-License-Identifier: Apache-2.0 */
/**
 * api-images.js — api.images for add-ons (0.15 VX.7, add-on API 1.8; docs/ADDONS-SPEC.md §5.4 "Pictures"): raster pictures in the drawing.
 *
 *   await api.images.place({ data: Uint8Array | ArrayBuffer | Blob, name?, at?: {x, y}, width?, height?, layer? }) → id
 *   api.images.get(id)  → { id, name, mime, pixels: {w, h}, width, height, at: {x, y}, layer, embedded } | null
 *   api.images.data(id) → Uint8Array | null     the picture's bytes as the drawing holds them (get().mime says which kind)
 *   api.images.list()   → [get …]               every picture of the open space
 *
 * `at` is the picture's lower-left corner, in drawing units (default 0, 0). `width` / `height` are in drawing units; one of them alone keeps the
 * proportions, both given = the width rules and the proportions are kept; none = one drawing unit per pixel. PNG and JPEG are read by their content;
 * GIF, BMP and TIFF by the app's readers; WebP (and anything else the browser can draw) is turned into a PNG first. The picture is kept INSIDE the
 * drawing (the way a picture pasted from the clipboard is, pastepic.js placeEmbeddedPicture) so the file holds everything; one too big for that
 * (over 9 million pixels), or a page that cannot unpack pixels (no canvas), keeps the original bytes with the drawing as an attached picture
 * instead (placePastedPicture: DWG and DXF then also write the picture file beside the drawing). One call = one undo step (or joins the change you are in).
 */
import { sniffImage, pictureFrame, picturesOf, pictureKey, picturePixels } from '../pictures.js';
import { placePastedPicture, placeEmbeddedPicture, EMBED_MAX_PIXELS } from '../pastepic.js';

/** Bytes from what an add-on hands over. */
export async function bytesOf(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (data && typeof data.arrayBuffer === 'function') return new Uint8Array(await data.arrayBuffer());
  throw new Error('images.place: data is a Uint8Array, an ArrayBuffer or a Blob');   // i18n-ignore (developer error)
}

/** A picture the page can draw but the app has no reader for (WebP, AVIF …) → PNG bytes, or null. */
async function toPng(bytes) {
  try {
    if (typeof createImageBitmap !== 'function') return null;
    const bm = await createImageBitmap(new Blob([bytes]));
    const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(bm.width, bm.height) : Object.assign(document.createElement('canvas'), { width: bm.width, height: bm.height });
    cv.getContext('2d').drawImage(bm, 0, 0); bm.close?.();
    const blob = cv.convertToBlob ? await cv.convertToBlob({ type: 'image/png' }) : await new Promise((r) => cv.toBlob(r, 'image/png'));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  } catch { return null; }
}

/** Place one picture. → { id, w, h, width, embedded } or throws a plain sentence. Used by api.images.place and by the app's own default picture reader. */
export async function placeImage(doc, { data, name = '', at = { x: 0, y: 0 }, width = null, height = null, layer = null, label = 'IMAGE' } = {}) {
  let bytes = await bytesOf(data);
  let s = sniffImage(bytes);
  if (!s) { const png = await toPng(bytes); if (png) { bytes = png; s = sniffImage(bytes); } }
  if (!s) throw new Error('images.place: not a picture this page can read (PNG, JPEG, GIF, BMP, TIFF, WebP)');   // i18n-ignore (developer error)
  const num = (v) => Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null;
  const W = num(width) ?? (num(height) ? num(height) * s.w / s.h : s.w);
  if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.y)) throw new Error('images.place: at is { x, y }');   // i18n-ignore (developer error)
  const lay = layer && doc.layers.has(layer) ? layer : null;
  if (layer && !lay) throw new Error('images.place: no layer named ' + layer);   // i18n-ignore (developer error)
  let r = null;
  if (s.w * s.h <= EMBED_MAX_PIXELS && (s.mime === 'image/png' || s.mime === 'image/jpeg')) {
    const img = await picturePixels(new Blob([bytes], { type: s.mime }));
    if (img) r = placeEmbeddedPicture(doc, img, { at, width: W, layer: lay, label });
  }
  if (!r?.ok) r = placePastedPicture(doc, bytes, { at, width: W, layer: lay, label, stem: String(name || '').replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-').slice(0, 60) || undefined });
  if (r.error) throw new Error('images.place: ' + (r.why || r.error));   // i18n-ignore (developer error)
  if (r.embedded && name) {   // the add-on's name for it rides in the picture's frame
    const e = doc.space.get(r.id), fr = e && pictureFrame(doc.blocks.get(e.block));
    const ole = fr?.ole || doc.blocks.get(e?.block)?.entities?.find((x) => x.ole)?.ole;
    if (ole) ole.name = String(name).slice(0, 120);
  }
  return { id: r.id, w: r.w, h: r.h, width: r.width, embedded: !!r.embedded };
}

function frameOf(doc, e) {
  if (!e || e.type !== 'insert') return null;
  const blk = doc.blocks.get(e.block);
  const fr = blk && (pictureFrame(blk) || blk.entities?.find((x) => x.type === 'poly' && x.ole && x.pic));
  return fr?.pic ? fr : null;
}

export function makeImagesApi({ ctx }) {
  const doc = () => ctx.doc;
  const describe = (id) => {
    const d = doc(), e = d.space.get(id), fr = frameOf(d, e);
    if (!fr) return null;
    const p = fr.pic, rec = picturesOf(d).get(pictureKey(p.file));
    const sx = Math.abs(e.sx ?? 1), sy = Math.abs(e.sy ?? e.sx ?? 1);
    return { id, name: String(fr.ole?.name || rec?.name || p.file), mime: rec?.mime || 'image/png', pixels: { w: p.w, h: p.h },
      width: Math.hypot(p.ux, p.uy) * p.w * sx, height: Math.hypot(p.vx, p.vy) * p.h * sy, at: { x: e.x, y: e.y }, layer: e.layer, embedded: !!fr.ole };
  };
  return {
    async place(o = {}) { return (await placeImage(doc(), { ...o, label: 'IMAGE' })).id; },
    get: (id) => describe(id),
    data(id) {
      const d = doc(), fr = frameOf(d, d.space.get(id));
      const rec = fr && picturesOf(d).get(pictureKey(fr.pic.file));
      return rec?.bytes ? new Uint8Array(rec.bytes) : null;
    },
    list: () => [...doc().space.keys()].map(describe).filter(Boolean),
  };
}
