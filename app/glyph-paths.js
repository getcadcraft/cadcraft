/* SPDX-License-Identifier: Apache-2.0 */
/**
 * glyph-paths.js — a TrueType face's letters as outlines in drawing units (VX.8, api.text.outlines). DOM-free.
 * The contours come from dwf.js glyphOutline (the one reader of a font's `glyf` table), the face from pdf-textfont.js loadStyleFont, the
 * line positions from geom.js textLayout (what the renderer lays text out with).
 *
 *   flattenContour(contour, f, steps) → [{x, y}…]      one contour of [x, y, onCurve] in font units, curves cut into `steps` pieces, f(x, y) → {x, y}
 *   ttfTextPaths(font, te, lay, { steps, size }) → [{ points, closed: true, fill: true, glyph, char }…]    te = the text object, lay = textLayout(te)
 */
import { glyphOutline } from './dwf.js';
import { lineLeft } from './geom.js';

export function flattenContour(contour, f, steps = 8) {
  const n = contour.length;
  if (n < 2) return [];
  let start = contour.findIndex((q) => q[2]);
  const seq = [];
  if (start < 0) {   // no point on the curve: the middle of the first two is where it starts
    const a = contour[0], b = contour[1];
    seq.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1]);
    start = 1;
  }
  for (let i = 0; i < n; i++) seq.push(contour[(start + i) % n]);
  const out = [f(seq[0][0], seq[0][1])];
  let cur = seq[0];
  const quad = (c, e) => {
    for (let k = 1; k <= steps; k++) {
      const t = k / steps, u = 1 - t;
      out.push(f(u * u * cur[0] + 2 * u * t * c[0] + t * t * e[0], u * u * cur[1] + 2 * u * t * c[1] + t * t * e[1]));
    }
    cur = e;
  };
  for (let i = 1; i <= seq.length; i++) {
    const q = seq[i % seq.length];
    if (q[2]) {
      if (!seq[i - 1][2]) continue;
      if (i < seq.length) out.push(f(q[0], q[1]));
      cur = q;
    } else {
      const nx = seq[(i + 1) % seq.length], end = nx[2] ? nx : [(q[0] + nx[0]) / 2, (q[1] + nx[1]) / 2, 1];
      quad(q, end);
      if (nx[2]) i++;
    }
  }
  if (out.length > 1) { const a = out[0], b = out[out.length - 1]; if (Math.abs(a.x - b.x) < 1e-12 && Math.abs(a.y - b.y) < 1e-12) out.pop(); }
  return out;
}

export function ttfTextPaths(font, te, lay, { steps = 8, size } = {}) {
  const co = Math.cos(te.rot || 0), si = Math.sin(te.rot || 0), tan = Math.tan(te.obl || 0), wf = te.wf || 1;
  const paths = [];
  let glyph = 0;
  const run = (str, x0, base, h, wfac) => {
    const k = h * size / font.unitsPerEm;
    let x = x0;
    for (const ch of [...str]) {
      const gid = font.glyph(ch.codePointAt(0));
      const place = (fx, fy) => {
        const gy = fy * k, lx = x + (fx * k + gy * tan) * wf * wfac, ly = base + gy;
        return { x: te.x + lx * co - ly * si, y: te.y + lx * si + ly * co };
      };
      if (gid && /\S/.test(ch)) {
        for (const c of glyphOutline(font, gid)) { const pts = flattenContour(c, place, steps); if (pts.length > 2) paths.push({ points: pts, closed: true, fill: true, glyph, char: ch }); }
      }
      x += font.advance(gid) * k * wf * wfac;
      glyph++;
    }
  };
  lay.lines.forEach((line, i) => {
    if (!line) return;
    const x0 = lineLeft(lay, i, te), base = lay.baselines[i];
    if (lay.runs) { for (const r of lay.runs[i]) if (!r.tab && !r.stack && r.text) run(r.text, x0 + r.x, base, te.h * (r.hf || 1), r.st?.w || 1); }
    else run(line, x0, base, te.h, 1);
  });
  return paths;
}
