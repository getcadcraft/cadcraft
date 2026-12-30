/* SPDX-License-Identifier: Apache-2.0 */
/**
 * viewport3d-draw.js — MW.504 lanes 2 and 3: what a sheet viewport with a 3D view shows. DOM-free (the screen, the plot and the
 * Node tests all use it); no graphics card is needed: the lines come from flatview.js (the code VIEWBASE uses) and the shaded
 * picture is drawn by a small z-buffer rasteriser of our own, so a machine without WebGL shows the same.
 *
 *   viewLines(model, vp, k, { wire })            → { visible, hidden }: [x1, y1, x2, y2] in PAPER units, at the viewport's scale, target, twist
 *                                                  and centre (the same mapping as viewport3d.js viewportProjection). `wire`: all edges (hidden ones too).
 *   viewPicture(model, vp, k, { box, pxPerUnit, maxPx }) → { w, h, rgb, alpha, box } | null: the shaded solids over `box` (paper units),
 *                                                  rows top first, transparent where there is nothing. `pxPerUnit` is capped so neither side passes `maxPx`.
 *   viewKey(vp)                                  → what a kept picture depends on (view, direction, scale, centre, twist)
 *
 * `k` = metres per drawing unit (model3d.js mPerUnit): the 3D model is in metres, the viewport's scale is paper units per drawing unit.
 * Kept until a solid changes: the edges are kept per model version and view direction (a pan or zoom of the sheet asks for nothing), the picture
 * per model version, view and size.
 */
import { collect, projectModel } from './flatview.js';
import { viewBasis } from './viewport3d.js';

export const PICTURE_CAP = 4096;   // pixels on a side, at most (the help says so)
const kept = new WeakMap();        // model → Map(key → { uid, ver, val })
const keep = (model, key, make) => {
  let m = kept.get(model); if (!m) kept.set(model, (m = new Map()));
  const hit = m.get(key), { uid, version: ver } = model;   // a file opened over this one starts the version again, with another uid
  if (hit && hit.uid === uid && hit.ver === ver) return hit.val;
  const val = make();
  if (m.size > 24) m.delete(m.keys().next().value);
  m.set(key, { uid, ver, val });
  return val;
};
const r6 = (n) => Math.round(n * 1e6) / 1e6;

/** The view frame (u right on paper, v up on paper, w toward the eye) a viewport looks through. */
export function frameOf(vp) { const b = viewBasis(vp); return { u: b.right, v: b.up, w: b.dir }; }
const dirKey = (F) => [...F.u, ...F.v, ...F.w].map(r6).join(',');

/** metres in the view's (u, v) → paper units of this viewport. */
function toPaper(vp, F, k) {
  const s = vp.s > 0 && Number.isFinite(vp.s) ? vp.s : 1, f = s / k;
  const tw = Number.isFinite(vp.tw) ? vp.tw : 0, c = Math.cos(tw), sn = Math.sin(tw);
  const T = [(vp.cx || 0) * k, (vp.cy || 0) * k, (Number.isFinite(vp.cz) ? vp.cz : 0) * k];
  const tu = T[0] * F.u[0] + T[1] * F.u[1] + T[2] * F.u[2], tv = T[0] * F.v[0] + T[1] * F.v[1] + T[2] * F.v[2];
  return (u, v) => { const a = u - tu, b = v - tv; return [(vp.x || 0) + f * (c * a - sn * b), (vp.y || 0) + f * (sn * a + c * b)]; };
}

/** Flat objects (viewport3d-flat.js flatOf) in this viewport's projection: { lines: [x1, y1, x2, y2] paper units, texts: [{ x, y, e, color }] }. */
export function flatPaper(vp, k, flat) {
  const F = frameOf(vp), P = toPaper(vp, F, k), lines = [], texts = [];
  if (!flat) return { lines, texts };
  const at = (x, y, z) => { const X = x * k, Y = y * k, Z = z * k; return P(X * F.u[0] + Y * F.u[1] + Z * F.u[2], X * F.v[0] + Y * F.v[1] + Z * F.v[2]); };
  const s = flat.segs;
  for (let i = 0; i + 5 < s.length; i += 6) { const a = at(s[i], s[i + 1], s[i + 2]), b = at(s[i + 3], s[i + 4], s[i + 5]); lines.push([a[0], a[1], b[0], b[1]]); }
  for (const t of flat.texts) { const a = at(t.x, t.y, t.z); texts.push({ x: a[0], y: a[1], e: t.e, color: t.color }); }
  return { lines, texts };
}

/** `solids: false` leaves the 3D solids out (their layer is frozen in this viewport); `flat`: see flatPaper (its lines are added to the visible ones). */
export function viewLines(model, vp, k, { wire = false, solids = true } = {}) {
  if (!model || model.empty || !solids) return { visible: [], hidden: [] };
  const F = frameOf(vp);
  const pr = keep(model, 'lines|' + dirKey(F), () => projectModel(model, F, { hidden: true }));
  const P = toPaper(vp, F, k), map = (l) => { const a = P(l[0], l[1]), b = P(l[2], l[3]); return [a[0], a[1], b[0], b[1]]; };
  return { visible: pr.visible.map(map), hidden: wire ? pr.hidden.map(map) : [] };
}

export const viewKey = (vp) => [vp.view, vp.vdir && vp.vdir.map(r6), vp.vup && vp.vup.map(r6), r6(vp.s || 1), r6(vp.cx || 0), r6(vp.cy || 0), r6(vp.cz || 0), r6(vp.tw || 0), r6(vp.x || 0), r6(vp.y || 0)].join('|');

const BASE = [196, 204, 214];
/** Lit grey for a face with unit normal n in the view frame (z toward the eye): a light over the left shoulder, plus some from above. */
function shade(n) {
  const L = [-0.35, 0.45, 0.82], ll = Math.hypot(...L);
  const d = Math.max(0, (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / ll);
  const g = 0.32 + 0.68 * d;
  return [BASE[0] * g, BASE[1] * g, BASE[2] * g];
}

export function viewPicture(model, vp, k, { box, pxPerUnit = 4, maxPx = PICTURE_CAP, solids = true, look = null } = {}) {   // look (MW.1373, vstyle-draw.js lookOf): a visual style's faces
  if (!model || model.empty || !box || !solids) return null;
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  if (!(bw > 0 && bh > 0)) return null;
  const ppu = Math.min(pxPerUnit, maxPx / bw, maxPx / bh);
  const w = Math.max(1, Math.ceil(bw * ppu)), h = Math.max(1, Math.ceil(bh * ppu));
  const F = frameOf(vp);
  const key = 'pic|' + dirKey(F) + '|' + viewKey(vp) + '|' + w + 'x' + h + '|' + [box.x0, box.y0, box.x1, box.y1].map(r6).join(',') + (look ? '|' + look.key : '');
  return keep(model, key, () => {
    let { tris } = collect(model, F, look ? { info: look.info } : undefined);
    const see = look && look.opacity < 1;
    if (see) tris = tris.map((x) => [x[0][2] + x[1][2] + x[2][2], x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);   // see-through: the far ones first
    const P = toPaper(vp, F, k);
    const rgb = new Uint8Array(w * h * 3), alpha = new Uint8Array(w * h), zb = new Float64Array(w * h).fill(-Infinity);
    const sx = w / bw, sy = h / bh;
    for (const [a, b, c, tag, paint] of tris) {
      const A = P(a[0], a[1]), B = P(b[0], b[1]), C = P(c[0], c[1]);
      const ax = (A[0] - box.x0) * sx, ay = (box.y1 - A[1]) * sy, bx = (B[0] - box.x0) * sx, by = (box.y1 - B[1]) * sy, cx = (C[0] - box.x0) * sx, cy = (box.y1 - C[1]) * sy;
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area) < 1e-9) continue;
      // the normal in the view frame, turned toward the eye (two-sided)
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const nl = Math.hypot(...n); if (nl < 1e-18) continue;
      n = n.map((x) => x / nl); if (n[2] < 0) n = n.map((x) => -x);
      const col = look ? look.color(tag, paint, n) : shade(n);
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const l1 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area, l2 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area, l3 = 1 - l1 - l2;
        if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
        const z = l1 * a[2] + l2 * b[2] + l3 * c[2], i = y * w + x;
        if (see) {   // painted over what is behind, at the style's opacity
          const a0 = alpha[i] / 255, sa = look.opacity, oa = sa + a0 * (1 - sa);
          for (let q = 0; q < 3; q++) rgb[i * 3 + q] = (col[q] * sa + rgb[i * 3 + q] * a0 * (1 - sa)) / oa;
          alpha[i] = Math.round(oa * 255);
          continue;
        }
        if (z <= zb[i]) continue;
        zb[i] = z; alpha[i] = 255; rgb[i * 3] = col[0]; rgb[i * 3 + 1] = col[1]; rgb[i * 3 + 2] = col[2];
      }
    }
    return { w, h, rgb, alpha, box: { ...box }, capped: ppu < pxPerUnit };
  });
}
