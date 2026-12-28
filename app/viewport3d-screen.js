/* SPDX-License-Identifier: Apache-2.0 */
/**
 * viewport3d-screen.js — MW.504: a sheet viewport with a 3D view on screen. view.js calls paint3d inside the viewport's clip.
 * The edges and the picture are kept by viewport3d-draw.js until a solid, the view or the size changes; a pan of the sheet only
 * moves them. The picture is made at the next power of two of the screen's resolution, so a zoom does not remake it at each step.
 */
import { normStyle } from './viewport3d.js';
import { viewLines, viewPicture, flatPaper } from './viewport3d-draw.js';
import { flatOf, solidsShown } from './viewport3d-flat.js';
import { viewportOutline } from './vpclip.js';
import { usesRecord, styleOfViewport, styledLines, vectorOnly, lookOf, cssOf } from './vstyle-draw.js';   // MW.1373
import { findStyle } from './vstyles.js';

const canvases = new WeakMap();   // picture → its canvas
const SCREEN_CAP = 2048;

/** Paint the 3D solids as viewport `vp` shows them; `view` = the CadView (doc, T, toScreen, colors, dpr). Returns true when it drew. */
export function paint3d(ctx, view, vp) {
  const model = view.doc?.model3d, has = !!model && !model.empty, solids = has && solidsShown(vp);   // CC-3D frozen in this viewport: no solids
  const k = model?.k || 0.001, style = normStyle(vp.style);
  const own = solids && vp.vstyle ? findStyle(view.doc, vp.vstyle) : null, styled = solids && usesRecord(view.doc, model, vp);   // MW.1373
  const shaded = own ? !vectorOnly(own) : style === 'shaded' || style === 'shaded-edges';
  if (shaded && solids && typeof document !== 'undefined') {
    const o = viewportOutline(vp);
    const box = { x0: Math.min(...o.map((q) => q.x)), y0: Math.min(...o.map((q) => q.y)), x1: Math.max(...o.map((q) => q.x)), y1: Math.max(...o.map((q) => q.y)) };
    const sc = Math.max(1e-6, Math.hypot(view.T[0], view.T[1])) * (view.dpr || 1);
    const ppu = 2 ** Math.ceil(Math.log2(sc));
    const pic = viewPicture(model, vp, k, { box, pxPerUnit: ppu, maxPx: SCREEN_CAP, look: own ? lookOf(view.doc, model, own) : null });
    if (pic) {
      let cv = canvases.get(pic);
      if (!cv) {
        cv = document.createElement('canvas'); cv.width = pic.w; cv.height = pic.h;
        const c2 = cv.getContext('2d'), im = c2.createImageData(pic.w, pic.h);
        for (let i = 0, n = pic.w * pic.h; i < n; i++) { im.data[i * 4] = pic.rgb[i * 3]; im.data[i * 4 + 1] = pic.rgb[i * 3 + 1]; im.data[i * 4 + 2] = pic.rgb[i * 3 + 2]; im.data[i * 4 + 3] = pic.alpha[i]; }
        c2.putImageData(im, 0, 0); canvases.set(pic, cv);
      }
      const a = view.toScreen(pic.box.x0, pic.box.y1), b = view.toScreen(pic.box.x1, pic.box.y0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(cv, a.x, a.y, b.x - a.x, b.y - a.y);
    }
  }
  if (styled) {
    for (const pen of styledLines(view.doc, model, vp, k)) {
      ctx.strokeStyle = cssOf(pen.color, view.colors.ink); ctx.lineWidth = Math.max(1, pen.lw / 0.25); ctx.lineCap = 'butt'; ctx.beginPath();
      for (const l of pen.segs) { const a = view.toScreen(l[0], l[1]), b = view.toScreen(l[2], l[3]); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      ctx.stroke();
    }
  } else if (style !== 'shaded' && solids) {
    const L = viewLines(model, vp, k, { wire: style === 'wireframe', solids });
    ctx.strokeStyle = view.colors.ink; ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.beginPath();
    for (const l of [...L.visible, ...L.hidden]) { const a = view.toScreen(l[0], l[1]), b = view.toScreen(l[2], l[3]); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    ctx.stroke();
  }
  try {   // the flat objects at their elevations, in the same projection (lines and text; over the solids)
    const F = flatPaper(vp, k, flatOf(view.doc, vp));
    if (F.lines.length) {
      ctx.strokeStyle = view.colors.ink; ctx.lineWidth = 1; ctx.beginPath();
      for (const l of F.lines) { const a = view.toScreen(l[0], l[1]), b = view.toScreen(l[2], l[3]); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      ctx.stroke();
    }
    if (F.texts.length) {
      const px = Math.hypot(view.T[0], view.T[1]) * (vp.s > 0 ? vp.s : 1);   // screen pixels per drawing unit
      ctx.fillStyle = view.colors.ink; ctx.textBaseline = 'alphabetic';
      for (const tx of F.texts) {
        const h = Math.max(1, (Number(tx.e.h) || 2.5) * px);
        const a = view.toScreen(tx.x, tx.y); ctx.font = Math.min(400, h * 1.39) + 'px sans-serif'; ctx.fillText(String(tx.e.text ?? ''), a.x, a.y);
      }
    }
  } catch { /* a flat object that cannot be shown does not stop the solids */ }
  return has;
}
