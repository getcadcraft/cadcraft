/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pictures-cmd.js — the picture commands (0.5 WL.14; pictures.js has the model). Registered through commands.js's
 * command registry when this module is imported (cadcraft.js imports it; Node tests too):
 *
 *   IMAGEATTACH (IAT)  pick a PNG or JPEG (host.pickPictures), then its lower-left corner, its width and its angle
 *                      A JPEG 2000 file (MW.1520) may be linked or embedded, and a file that carries its place on the map is
 *                      offered there first (jp2-place.js; a world file and .prj picked with it count).
 *   IMAGE (IM)         give CadCraft the files the drawing's pictures use (host.pickPictures, several at once; matched
 *                      by file name, as BimCraft does) — a DWG stores only where a picture was
 *   IMAGECLIP (ICL)    a picture's clip: R rectangle (two corners), P polygon (points, Enter ends), D delete the clip
 *   PASTEAREA (PAREA)  an area copied in MarkupCraft (Copy area; pastepic.js, areaclip.js) at its true size: the
 *                      lower-left corner, then — the sheet had a drawing scale — nothing more: it lands at real size in
 *                      the drawing's units; else at its paper size times a typed scale (100 for a 1:100 sheet), or P: two
 *                      points on the pasted picture and the distance between them (as SCANSCALE), scaled about the corner.
 *                      An overlay keeps its see-through paper and starts at its fade. PASTECLIP (Ctrl+V) runs it when the
 *                      area is the newer copy (`takesPaste`, pastepic.js areaTakesPaste); cadcraft.js runs it when the
 *                      picture on the system clipboard is the area's (areaclip.js sameImage).
 *
 * Each is one undo step. The files stay with the drawing while it is open (doc.pictures); they are not undoable.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { addPicture, freePictureName, pictureBlock, pictureFrame, picCorners, findPicture, picturesOf, pictureKey, addPickedPictures, loadPicturesFrom, missingPictures, jp2Notes, shrink } from './pictures.js';
import { JP2_EXT, SIDECAR_EXT, sidecarsFor } from './jp2-read.js';   // MW.1520
import { cacheLimitMB, setCacheLimitMB, MIN_CACHE_MB, MAX_CACHE_MB } from './tiled-picture.js';   // MW.1432
import { adjustOf, checkValue, withAdjust, isNeutral, KEYS, RANGES, NEUTRAL } from './picture-adjust.js';   // MW.87
import { adjustViewports } from './viewport-adjust.js';   // MW.87
import { loadPsd, placePsd, psdPageSize, PSD_NAME } from './psd-cad.js';   // MW.1344 (PSDOUT is registered there)
import { insertMatrix, mApply } from './geom.js';
import { layerForNew } from './kind-layers.js';   // MW.71
import { mmPerUnit, unitWord } from './blockcopy.js';   // 0.10 BK.8: a picture's remembered width is kept in mm
import { placePastedPicture, placeEmbeddedPicture, EMBED_MAX_PIXELS, readAreaClip, areaTakesPaste, areaSize, areaPlacement, areaBytes } from './pastepic.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const isPicture = (doc, e) => e && e.type === 'insert' && !!pictureFrame(doc.blocks.get(e.block));
const invert = (m) => {
  const d = m[0] * m[3] - m[1] * m[2];
  return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d];
};

async function pickFiles(c, multiple) {
  if (!c.host.pickPictures) { c.print(t('pic.nobrowser')); return []; }
  return (await c.host.pickPictures({ multiple })) || [];
}

/** MW.1401: a picture brought from another drawing is offered beside "a file" → { name, bytes } | null (a file) | false (stop). */
async function pickBrought(c) {
  const brought = [...picturesOf(c.doc).values()].filter((p) => p.fromContent).slice(0, 30);
  if (!brought.length) return null;
  const k = await c.keyword(t('content.pic.which'), { options: [opt('F', t('content.pic.opt.file')), ...brought.map((p, i) => opt(String(i + 1), p.name))], default: 'F' });
  const o = k?.option ?? k;
  if (!o) return false;
  return brought[+o - 1] || null;
}

def('IMAGEATTACH', ['IAT', 'IMAGEATT'], async (c) => {
  const dropped = c.host.droppedPictures; c.host.droppedPictures = null;   // MW.1520: a JPEG 2000 file dropped on the drawing
  const had = dropped ? null : await pickBrought(c);
  if (had === false) return;
  // several may be chosen: the picture, and beside a JPEG 2000 file its world file and .prj
  const picked = dropped || (had ? [{ name: had.name, bytes: had.bytes, ...(had.blob ? { file: had.blob, info: { w: had.w, h: had.h } } : {}) }] : await pickFiles(c, true));
  const f = picked.find((x) => !SIDECAR_EXT.test(x.name));
  if (!f) return;
  if (!f.file && PSD_NAME.test(f.name)) return attachPsd(c, f);   // MW.1344: a layered picture file: a picture a layer, or one
  const rec = had || addPicture(c.doc, f.name, f.bytes, f.file ? f : null);
  if (rec.error) { c.print(rec.error); return; }
  if (rec.mime === 'image/jp2' || JP2_EXT.test(rec.name)) return attachJp2(c, rec, sidecarsFor(rec.name, picked));
  const at = await c.point(t('pic.prompt.corner', { file: rec.name }));
  if (!at || at.option) return;
  // 0.10 BK.8 (units on import): a picture has no units; the width typed here IS the question. The width given to this file before is
  // offered (the shell's per-file memory, in mm, so it holds in a drawing of any units); nothing is placed at a size nobody gave.
  const IU = typeof window !== 'undefined' ? window.ccImportUnits : null, mmU = mmPerUnit(c.doc.meta?.units), kept = IU && mmU ? IU.recallSize(f.name) : null;
  const offer = kept ? Number((kept / mmU).toPrecision(9)) : rec.w;
  const width = await c.distance(kept ? t('pic.prompt.width.kept', { w: rec.w, h: rec.h, width: offer }) : t('pic.prompt.width', { w: rec.w, h: rec.h }), { base: at, default: offer });
  const W = typeof width === 'number' && width > 0 ? width : offer;
  if (IU && mmU) IU.rememberSize(f.name, W * mmU);
  const ang = await c.angle(t('pic.prompt.angle'), { base: at, default: 0 });
  const a = typeof ang === 'number' ? ang : 0;
  const px = W / rec.w;
  const pic = { file: rec.name, x: 0, y: 0, ux: px, uy: 0, vx: 0, vy: px, w: rec.w, h: rec.h };
  const name = freePictureName(c.doc);
  c.doc.change('IMAGEATTACH', () => {
    c.doc.defineBlock(pictureBlock(name, pic));
    c.doc.add({ type: 'insert', layer: layerForNew(c.doc, 'picture'), color: null, block: name, x: at.x, y: at.y, sx: 1, sy: 1, rot: a });
  });
  c.print(t('pic.attached', { file: rec.name, w: rec.w, h: rec.h }));
}, { help: () => t('pic.help.attach') });

const fmt9 = (v) => String(+v.toFixed(3));

/** MW.1520: pixels as an embedded picture takes them: no more than it holds, see-through parts on white. */
function embeddable(raster) {
  let img = raster;
  if (img.w * img.h > EMBED_MAX_PIXELS) {
    const k = Math.sqrt(EMBED_MAX_PIXELS / (img.w * img.h));
    img = shrink(img, Math.max(1, Math.floor(img.w * k)), Math.max(1, Math.floor(img.h * k)));
  }
  if (!img.alpha) return { w: img.w, h: img.h, rgb: img.rgb };
  const rgb = new Uint8Array(img.w * img.h * 3);
  for (let k = 0; k < img.w * img.h; k++) for (let i = 0; i < 3; i++) rgb[k * 3 + i] = Math.round((img.rgb[k * 3 + i] * img.alpha[k] + 255 * (255 - img.alpha[k])) / 255);
  return { w: img.w, h: img.h, rgb };
}

/** MW.1520: the file's own place in this drawing → { pl, fields } when there is one the person can take, else null (why is said). */
async function jp2Location(c, rec, side) {
  const P = await import('./jp2-place.js');
  try { await c.host.maps?.ensure(); } catch { /* without the list a system is not named */ }
  const loc = P.findLocation(rec.bytes, side);
  if (!loc) return null;
  if (loc.error) { c.print(t('jp2.geo.unread', { file: rec.name, why: loc.error })); return null; }
  let drawing = null;
  if (c.doc.meta.geo?.crs) {
    drawing = c.host.maps?.crs() || null;
    if (!drawing) { c.print(t('jp2.geo.nodrawingsystem', { file: rec.name })); return null; }
  }
  const nameOf = (x, code) => x?.name || (code ? 'EPSG:' + code : t('jp2.geo.unknown'));
  const pl = P.placeInDrawing(loc, rec.w, rec.h, drawing);
  if (pl.error) { c.print(t(pl.error === 'shear' ? 'jp2.geo.shear' : 'jp2.geo.systems', { file: rec.name, from: nameOf(loc.crs, loc.code), to: nameOf(drawing, drawing?.code) })); return null; }
  const note = pl.note ? t('jp2.geo.' + pl.note, { file: rec.name, from: nameOf(loc.crs, loc.code), to: nameOf(drawing, drawing?.code) }) : '';
  return { pl, fields: P.picFields(pl), note };
}

/** MW.1520: a JPEG 2000 picture: linked or embedded; at the place the file carries, else by corner, width and angle. */
async function attachJp2(c, rec, side) {
  await rec.decoding;
  if (rec.failed) c.print(t('jp2.failed', { file: rec.name, why: rec.failed }));
  else if (rec.shown) c.print(t('jp2.reduced', { file: rec.name, w: rec.w, h: rec.h, sw: rec.shown.w, sh: rec.shown.h }));
  let embed = false;
  if (!rec.failed) {
    const k = await c.keyword(t('jp2.prompt.keep'), { options: [opt('L', t('jp2.opt.link')), opt('E', t('jp2.opt.embed'))], default: 'L' });
    const o = k?.option ?? k;
    if (!o) return;
    embed = o === 'E';
  }
  const found = await jp2Location(c, rec, side);
  let at = null, fields = null, rot = 0;
  if (found) {
    const k = await c.keyword(t('jp2.geo.ask', { file: rec.name }), { options: [opt('A', t('jp2.geo.opt.there')), opt('P', t('jp2.geo.opt.pick'))], default: 'A' });
    const o = k?.option ?? k;
    if (!o) return;
    if (o === 'A') {
      at = { x: found.pl.x, y: found.pl.y };
      ({ rot, ...fields } = found.fields);
    }
  }
  const located = !!at;
  if (!at) {
    at = await c.point(t('pic.prompt.corner', { file: rec.name }));
    if (!at || at.option) return;
    const width = await c.distance(t('pic.prompt.width', { w: rec.w, h: rec.h }), { base: at, default: rec.w });
    const W = typeof width === 'number' && width > 0 ? width : rec.w;
    const ang = await c.angle(t('pic.prompt.angle'), { base: at, default: 0 });
    rot = typeof ang === 'number' ? ang : 0;
    fields = { ux: W / rec.w, uy: 0, vx: 0, vy: W / rec.w };
  }
  // an embedded picture keeps one scale both ways: pixels that are not square (or mirrored) stay linked
  if (embed && !(fields.vy > 0 && Math.abs(fields.vy - fields.ux) <= fields.ux / 1000 && Math.abs(fields.vx) <= fields.ux / 1000)) {
    c.print(t('jp2.embed.shape', { file: rec.name }));
    embed = false;
  }
  if (embed) {
    const img = embeddable(rec.raster);
    const r = placeEmbeddedPicture(c.doc, img, { at, width: fields.ux * rec.w, rot, layer: layerForNew(c.doc, 'picture'), label: 'IMAGEATTACH' });
    if (r.error) { c.print(t(r.error)); return; }
    c.print(t('jp2.embedded', { file: rec.name, w: img.w, h: img.h }));
  } else {
    const name = freePictureName(c.doc);
    c.doc.change('IMAGEATTACH', () => {
      c.doc.defineBlock(pictureBlock(name, { file: rec.name, x: 0, y: 0, ...fields, w: rec.w, h: rec.h }));
      c.doc.add({ type: 'insert', layer: layerForNew(c.doc, 'picture'), color: null, block: name, x: at.x, y: at.y, sx: 1, sy: 1, rot });
    });
    c.print(t('pic.attached', { file: rec.name, w: rec.w, h: rec.h }));
  }
  if (located) {
    if (found.note) c.print(found.note);
    c.print(t('jp2.geo.placed', { x: fmt9(at.x), y: fmt9(at.y), w: fmt9(fields.ux * rec.w), h: fmt9(Math.abs(fields.vy) * rec.h) }));
  }
  c.host.redraw?.();
}

/** MW.1344: IMAGEATTACH with a layered picture file: each layer or one picture, the page's lower-left corner, width and angle. */
async function attachPsd(c, f) {
  let psd;
  try { psd = await loadPsd(f.bytes); } catch (err) { c.print(t('app.open.failed', { file: f.name, why: err.message })); return; }
  let one = false;
  if (psd.layers.length > 1) {
    const k = await c.keyword(t('psd.prompt.how', { n: psd.layers.length }), { options: [opt('L', t('psd.ask.layers')), opt('O', t('psd.ask.one'))], default: 'L' });
    const o = k?.option ?? k;
    if (!o) return;
    one = o === 'O';
  }
  const at = await c.point(t('pic.prompt.corner', { file: f.name }));
  if (!at || at.option) return;
  const offer = Number(psdPageSize(c.doc, psd).w.toPrecision(9));
  const width = await c.distance(t('psd.prompt.width', { w: psd.width, h: psd.height, width: offer }), { base: at, default: offer });
  const ang = await c.angle(t('pic.prompt.angle'), { base: at, default: 0 });
  try {
    const r = await placePsd(c.doc, psd, { name: f.name, at, width: typeof width === 'number' && width > 0 ? width : offer, rot: typeof ang === 'number' ? ang : 0, one });
    c.print(t('psd.placed', { file: f.name, n: r.ids.length, w: psd.width, h: psd.height }));
    for (const n of r.notes) c.print('  ' + n);
    c.host.redraw?.();
  } catch (err) { c.print(t('app.open.failed', { file: f.name, why: err.message })); }
}

def('IMAGE', ['IM'], async (c) => {
  const used = new Map();   // key → [file as the drawing names it]
  for (const b of c.doc.blocks.values()) { const fr = pictureFrame(b); if (fr) used.set(pictureKey(fr.pic.file), fr.pic.file); }
  if (!used.size) { c.print(t('pic.none')); return; }
  const missing = [...used.values()].filter((f) => !findPicture(c.doc, f));
  c.print(t('pic.list', { n: used.size, missing: missing.length }));
  for (const f of used.values()) c.print('  ' + t(findPicture(c.doc, f) ? 'pic.row.loaded' : 'pic.row.missing', { file: f }));
  if (!missing.length) return;
  // FX.613: the files themselves, or the folder that holds them (where the window can open a folder)
  let how = 'F';
  if (c.host.pickPictureFolder) {
    const k = await c.keyword(t('pic.prompt.source'), { options: [opt('F', t('pic.opt.files')), opt('O', t('pic.opt.folder'))], default: 'F' });
    const o = k?.option ?? k;
    if (!o) return;
    how = o;
  }
  let n = 0;
  if (how === 'O') {
    const folder = await c.host.pickPictureFolder();
    if (folder) n = await loadPicturesFrom(c.doc, folder);
    if (!n && folder) c.print(t('pic.folder.none'));
  } else {
    const r = addPickedPictures(c.doc, await pickFiles(c, true));
    n = r.n;
    for (const f of r.unused) c.print(t('pic.unused', { file: f }));
    for (const e of r.errors) c.print(e);
  }
  if (n) { c.doc.pictureVersion = (c.doc.pictureVersion || 0) + 1; c.host.redraw?.(); }
  c.print(t('pic.added', { n }));
  for (const line of await jp2Notes(c.doc)) c.print(line);   // MW.1520
  const left = missingPictures(c.doc);
  if (left.length) c.print(t('pic.open.still', { n: left.length, list: left.slice(0, 8).map((f) => f.split(/[\\/]/).pop()).join(', ') }));
}, { noRepeat: true, help: () => t('pic.help.image') });

// MW.1432: how much memory the tiles of large pictures may take (this browser's setting, not the drawing's)
def('IMAGECACHE', [], async (c) => {
  const now = cacheLimitMB();
  const v = await c.number(t('pic.cache.prompt', { mb: now, min: MIN_CACHE_MB, max: MAX_CACHE_MB }), { default: now });
  if (typeof v !== 'number') return;
  c.print(t('pic.cache.set', { mb: setCacheLimitMB(v) }));
}, { help: () => t('pic.help.cache') });

def('IMAGECLIP', ['ICL'], async (c) => {
  // one picture already selected is the one to clip (the object menu's Clip); else it is picked
  let ref = c.host.selection?.size === 1 ? c.doc.get([...c.host.selection][0]) : null;
  if (!isPicture(c.doc, ref) || !c.doc.editable(ref)) {
    const p = await c.entity(t('pic.prompt.pick'));
    if (!p || p.option) return;
    ref = c.doc.get(p.id ?? p);
  }
  if (!isPicture(c.doc, ref)) { c.print(t('pic.notpicture')); return; }
  const blk = c.doc.blocks.get(ref.block), fr = pictureFrame(blk);
  const k = await c.keyword(t('pic.prompt.clip'), { options: [opt('R', t('opt.rectangular')), opt('P', t('opt.polygonal')), opt('D', t('opt.delete'))], default: 'R' });
  const o = k?.option ?? k;
  if (!o) return;
  let pts = null;
  if (o === 'R') {
    const a = await c.point(t('pic.prompt.corner1'));
    if (!a || a.option) return;
    const b = await c.point(t('pic.prompt.corner2'), { base: a });
    if (!b || b.option) return;
    pts = [{ x: a.x, y: a.y }, { x: b.x, y: a.y }, { x: b.x, y: b.y }, { x: a.x, y: b.y }];
  } else if (o === 'P') {
    pts = [];
    for (;;) {
      const q = await c.point(t(pts.length < 3 ? 'pic.prompt.vertex' : 'pic.prompt.vertex_or_enter'), { base: pts[pts.length - 1], none: pts.length >= 3 });
      if (!q) break;
      if (q.option) return;
      pts.push({ x: q.x, y: q.y });
    }
    if (pts.length < 3) return;
  }
  // the clip in the block's own coordinates (the reference may be moved, turned and scaled)
  const inv = invert(insertMatrix(ref, blk));
  const local = pts ? pts.map((q) => mApply(inv, q)) : null;
  // a picture block other references share gets a copy of its own first (a clip belongs to one picture, as in the file)
  let shared = 0;
  for (const m of [c.doc.model, ...c.doc.layouts.map((l) => l.entities)]) for (const e of m.values()) if (e.type === 'insert' && e.block === blk.name) shared++;
  for (const b of c.doc.blocks.values()) for (const e of b.entities) if (e.type === 'insert' && e.block === blk.name) shared++;
  const name = shared > 1 ? freePictureName(c.doc) : blk.name;
  const { clipped, ...plainPic } = fr.pic;   // eslint-disable-line no-unused-vars
  c.doc.change('IMAGECLIP', () => {
    const nb = pictureBlock(name, plainPic, local);
    // keep the name text as it was (its place and size)
    c.doc.defineBlock({ ...nb, entities: [nb.entities[0], ...blk.entities.filter((e) => e !== fr)] });
    if (name !== blk.name) c.doc.update(ref.id, { ...ref, block: name });
  });
  c.print(t(pts ? 'pic.clipped' : 'pic.unclipped'));
}, { help: () => t('pic.help.clip') });

// ---- PASTEAREA (0.8 D8.15): a copied area at its true size ----

const fmt = (v) => String(+v.toPrecision(5));
const rectAt = (p, w, h) => ({ type: 'poly', layer: '0', closed: true, pts: [{ x: p.x, y: p.y, b: 0 }, { x: p.x + w, y: p.y, b: 0 }, { x: p.x + w, y: p.y + h, b: 0 }, { x: p.x, y: p.y + h, b: 0 }] });
const areaStore = (c) => c.engine.clipboard?.storage ?? null;   // the localStorage CadCraft's own clipboard shares (null in a memory-only tab)

def('PASTEAREA', ['PAREA'], async (c) => {
  const clip = readAreaClip(areaStore(c));
  if (!clip) { c.print(t('area.none')); return; }
  const real = areaSize(c.doc, clip, 'real'), paper = areaSize(c.doc, clip, 'paper');
  const units = unitWord(c.doc.meta?.units) || t('area.units.none');
  const what = clip.label || clip.sheet || clip.source || t('area.unnamed');
  c.print(real ? t('area.found.real', { what, w: fmt(real[0]), h: fmt(real[1]), units }) : t('area.found.paper', { what, w: fmt(paper[0]), h: fmt(paper[1]), units }));
  const [w0, h0] = real || paper;
  c.preview((cur) => [rectAt(cur, w0, h0)]);
  const at = await c.point(t('area.prompt.corner'));
  c.preview(null);
  if (!at || at.option) return;
  let width = w0, byPoints = false;
  if (!real) {
    const v = await c.number(t('area.prompt.scale'), { default: 1, options: [opt('P', 'Points')] });
    if (v?.option === 'P') byPoints = true;
    else if (typeof v === 'number' && v > 0) width = w0 * v;
  }
  const r = placePastedPicture(c.doc, areaBytes(clip), { at, width, label: 'PASTEAREA', ...areaPlacement(clip) });
  if (r.error) { c.print(r.why || t(r.error)); return; }
  c.host.redraw?.();
  if (byPoints) {
    // as SCANSCALE: two points on the picture, then how far apart they really are; the corner stays where it was put
    const a = await c.point(t('area.prompt.point1'));
    const b = a && !a.option ? await c.point(t('area.prompt.point2'), { base: a }) : null;
    const cur = b && !b.option ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
    if (b && !b.option && !(cur > 1e-9)) c.print(t('scan.scale.same'));
    const want = cur > 1e-9 ? await c.distance(t('scan.prompt.scale3', { d: fmt(cur) }), { base: a }) : null;
    const ref = c.doc.get(r.id);
    if (ref && typeof want === 'number' && want > 0) {
      const f = want / cur;
      c.doc.change('PASTEAREA', () => c.doc.update(ref.id, { ...ref, sx: ref.sx * f, sy: ref.sy * f }));
      width *= f;
    }
  }
  c.host.setSelection?.(new Set([r.id]));
  const wh = { w: fmt(width), h: fmt(width * clip.px[1] / clip.px[0]), units, file: r.name };
  c.print(t(clip.overlay ? 'area.pasted.overlay' : 'area.pasted', { ...wh, fade: areaPlacement(clip).fade }));
}, { keepSelection: true, help: () => t('area.help'), takesPaste: (c, cadClip) => areaTakesPaste(readAreaClip(areaStore(c)), cadClip) });

// ---- IMAGEADJUST (MW.87): brightness, contrast, fade, saturation, hue — each with its own reset ----

/** Sets (or, with `patch[key] = NEUTRAL[key]`, resets) the adjustments of the pictures `refs`: one undo step. Returns how many changed. */
export function adjustPictures(doc, refs, patch, label = 'IMAGEADJUST') {
  const list = refs.filter((ref) => isPicture(doc, ref));
  if (!list.length) return 0;
  const users = new Map();   // block name → how many references use it
  const count = (m) => { for (const e of m.values()) if (e.type === 'insert') users.set(e.block, (users.get(e.block) || 0) + 1); };
  count(doc.model); for (const l of doc.layouts) count(l.entities);
  for (const b of doc.blocks.values()) for (const e of b.entities) if (e.type === 'insert') users.set(e.block, (users.get(e.block) || 0) + 1);
  doc.change(label, () => {
    for (const ref of list) {
      const blk = doc.blocks.get(ref.block), fr = pictureFrame(blk);
      const name = (users.get(blk.name) || 0) > 1 ? freePictureName(doc) : blk.name;   // a block other references share gets its own copy first
      const nf = { ...fr, pic: withAdjust(fr.pic, patch) };
      doc.defineBlock({ ...blk, name, entities: blk.entities.map((e) => (e === fr ? nf : e)) });
      if (name !== blk.name) { users.set(blk.name, users.get(blk.name) - 1); doc.update(ref.id, { ...ref, block: name }); }
    }
  });
  doc.pictureVersion = (doc.pictureVersion || 0) + 1;
  return list.length;
}

const ADJ_OPTS = { B: 'brightness', C: 'contrast', F: 'fade', S: 'saturation', H: 'hue' };
def('IMAGEADJUST', ['IAD'], async (c) => {
  const ids = await c.select(t('pic.adj.select'));
  const refs = [...(ids || [])].map((id) => c.doc.get(id)).filter((e) => isPicture(c.doc, e) || e?.type === 'viewport');
  if (!refs.length) { c.print(t('pic.adj.nothing')); return; }
  const line = (key, rows) => {
    if (!rows.length) return;
    const val = (k) => (rows.every((a) => a[k] === rows[0][k]) ? String(rows[0][k]) : t('pic.adj.mixed'));
    c.print(t(key, { n: rows.length, brightness: val('brightness'), contrast: val('contrast'), fade: val('fade'), saturation: val('saturation'), hue: val('hue') }));
  };
  const show = () => {
    const now = refs.map((r) => c.doc.get(r.id)).filter(Boolean);
    line('pic.adj.now', now.filter((e) => isPicture(c.doc, e)).map((e) => adjustOf(pictureFrame(c.doc.blocks.get(e.block)).pic)));
    line('pic.adj.vp.now', now.filter((e) => e.type === 'viewport').map((e) => adjustOf(e.adj)));
  };
  // pictures and sheet viewports together are one undo step
  const adjust = (list, patch) => c.doc.change('IMAGEADJUST', () => { adjustPictures(c.doc, list, patch); adjustViewports(c.doc, list, patch); });
  const done = () => c.print(t(refs.some((r) => r.type === 'viewport') ? 'pic.adj.vp.done' : 'pic.adj.done'));
  show();
  for (;;) {
    const k = await c.keyword(t('pic.adj.prompt'), { options: [opt('B', t('pic.adj.brightness')), opt('C', t('pic.adj.contrast')), opt('F', t('pic.adj.fade')), opt('S', t('pic.adj.saturation')), opt('H', t('pic.adj.hue')), opt('R', t('pic.adj.reset'))], none: true });
    const o = k?.option ?? k;
    if (!o) return;
    const live = () => refs.map((r) => c.doc.get(r.id)).filter(Boolean);
    if (o === 'R') {
      const w = await c.keyword(t('pic.adj.reset.which'), { options: [opt('A', t('pic.adj.all')), opt('B', t('pic.adj.brightness')), opt('C', t('pic.adj.contrast')), opt('F', t('pic.adj.fade')), opt('S', t('pic.adj.saturation')), opt('H', t('pic.adj.hue'))], default: 'A' });
      const wo = w?.option ?? w;
      if (!wo) continue;
      const patch = {};
      for (const key of wo === 'A' ? KEYS : [ADJ_OPTS[wo]]) patch[key] = NEUTRAL[key];
      adjust(live(), patch);
      c.host.redraw?.();
      done(); show();
      continue;
    }
    const key = ADJ_OPTS[o], [lo, hi] = RANGES[key];
    const v = await c.number(t('pic.adj.value', { what: t('pic.adj.' + key), lo, hi, neutral: NEUTRAL[key] }), { default: NEUTRAL[key] });
    if (typeof v !== 'number') continue;
    if (checkValue(key, v) === null) { c.print(t('pic.adj.refused', { what: t('pic.adj.' + key), v: String(v), lo, hi })); continue; }
    adjust(live(), { [key]: v });
    c.host.redraw?.();
    done(); show();
  }
}, { keepSelection: true, help: () => t('pic.help.adjust') });

export { picCorners };
