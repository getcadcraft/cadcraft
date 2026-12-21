/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clipexport.js — ORS2.5: the objects of a copy as a vector picture (SVG) for the system clipboard, so a paste into an office or illustration
 * program gives the drawing and not CadCraft's data. DOM-free: it walks the objects with walk.js (the picture the screen and a plot use:
 * blocks and dimensions expanded, colors by layer, linetype dashes, hatch lines, fills), then writes the paths. The PNG is made from this
 * SVG by clipexport-ui.js (a canvas).
 *
 *   selectionSvg(doc, ids, opts?) → { svg, width, height, count, skipped } | null
 *       opts: layers (true: one <g data-layer="name"> per layer; the LiveFile plan), size (the longer side in pixels, default 1000), ink (the color for black / white "ink", default '#000000'),
 *             clip (MW.1206: a clip from makeClip: its JSON rides inside the SVG as <metadata>; without the option the SVG is byte-identical),
 *             limit (most objects, default 20000: more are not drawn, `skipped` says how many)
 *   The y axis is turned (drawing up = picture up); lines are as wide as a plot would draw them (0.25 mm when the object has no weight),
 *   in pixels of the picture; text is drawn as <text> in a sans-serif font; pictures and PDF underlays are left out.
 */
import { walk } from './walk.js';
import { metaFor } from './clipin.js';   // MW.1206
import { cssName } from './vectorfx/blend.js';   // VX.6
import { entityBounds, validBounds, emptyBounds, growPt, textLayout, lineLeft, FONT_EM } from './geom.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const num = (v) => (Number.isFinite(v) ? +v.toFixed(5) : 0);
const PX_PER_MM = 96 / 25.4;

export function selectionSvg(doc, ids, opts = {}) {
  const limit = opts.limit ?? 20000, size = opts.size ?? 1000, inkColor = opts.ink || '#000000';
  const all = [...ids].map((id) => doc.get(id)).filter((e) => e && e.type !== 'viewport');
  const list = all.slice(0, limit), skipped = all.length - list.length;
  if (!list.length) return null;
  const b = emptyBounds();
  for (const e of list) { const eb = entityBounds(e, doc.blocks); if (validBounds(eb)) { growPt(b, eb.minX, eb.minY); growPt(b, eb.maxX, eb.maxY); } }
  if (!validBounds(b)) return null;
  const w0 = Math.max(b.maxX - b.minX, 1e-9), h0 = Math.max(b.maxY - b.minY, 1e-9), pad = Math.max(w0, h0) * 0.02;
  const minX = b.minX - pad, maxX = b.maxX + pad, minY = b.minY - pad, maxY = b.maxY + pad;
  const W = maxX - minX, H = maxY - minY, k = size / Math.max(W, H);   // pixels per drawing unit
  const width = Math.max(1, Math.round(W * k)), height = Math.max(1, Math.round(H * k));
  const X = (x) => num(x - minX), Y = (y) => num(maxY - y);   // the picture's own coordinates, in drawing units, y turned
  const col = (c) => (c === 'ink' || !c ? inkColor : c);
  const sw = (lw) => num(Math.max(1, (Number.isFinite(lw) && lw > 0 ? lw : 0.25) * PX_PER_MM) / k);   // line width in drawing units
  const op = (o) => (o && Number.isFinite(o.alpha) && o.alpha < 1 ? ' opacity="' + num(o.alpha) + '"' : '');
  const parts = []; let cbn = 0;
  const arcPath = (q, last) => {
    const span = q.full || q.a1 - q.a0 >= Math.PI * 2 - 1e-9 ? Math.PI * 2 : q.a1 - q.a0;
    const pt = (a) => ({ x: q.cx + q.r * Math.cos(a), y: q.cy + q.r * Math.sin(a) });
    const r = num(q.r);
    if (span >= Math.PI * 2 - 1e-9) { const p0 = pt(q.a0), p1 = pt(q.a0 + Math.PI); return 'M' + X(p0.x) + ' ' + Y(p0.y) + 'A' + r + ' ' + r + ' 0 1 0 ' + X(p1.x) + ' ' + Y(p1.y) + 'A' + r + ' ' + r + ' 0 1 0 ' + X(p0.x) + ' ' + Y(p0.y); }
    const from = q.rev ? q.a1 : q.a0, to = q.rev ? q.a0 : q.a1, p0 = pt(from), p1 = pt(to);
    const m = last && Math.abs(last.x - p0.x) < 1e-9 && Math.abs(last.y - p0.y) < 1e-9 ? '' : 'M' + X(p0.x) + ' ' + Y(p0.y);
    return m + 'A' + r + ' ' + r + ' 0 ' + (span > Math.PI ? 1 : 0) + ' ' + (q.rev ? 1 : 0) + ' ' + X(p1.x) + ' ' + Y(p1.y);
  };
  let cur = null;   // the run of strokes with one color, width and opacity being written: one <path> (the drawing's order is kept)
  const flush = () => { if (cur) { parts.push('<path d="' + cur.d.join('') + '" fill="none" stroke="' + cur.color + '" stroke-width="' + cur.w + '" stroke-linecap="' + (cur.cap || 'round') + '" stroke-linejoin="' + (cur.join || 'round') + '"' + (cur.miter ? ' stroke-miterlimit="' + cur.miter + '"' : '') + cur.op + '/>'); cur = null; } };
  const sink = {
    stroke(color, ps, lw, o) {
      const key = col(color) + '|' + sw(lw) + '|' + op(o) + '|' + (o?.cap || '') + (o?.join || '') + (o?.miter || '');   // VX.8: an object's own ends and corners
      if (!cur || cur.key !== key) { flush(); cur = { key, d: [], color: col(color), w: sw(lw), op: op(o), cap: o?.cap, join: o?.join, miter: o?.miter }; }
      const g = cur;
      let last = null;
      for (const q of ps) {
        if (q.k === 'L') {
          if (!last || Math.abs(last.x - q.x1) > 1e-9 || Math.abs(last.y - q.y1) > 1e-9) g.d.push('M' + X(q.x1) + ' ' + Y(q.y1));
          g.d.push('L' + X(q.x2) + ' ' + Y(q.y2)); last = { x: q.x2, y: q.y2 };
        } else {
          g.d.push(arcPath(q, last));
          const ea = q.rev ? q.a0 : q.a1; last = q.full ? { x: q.cx + q.r * Math.cos(q.a0), y: q.cy + q.r * Math.sin(q.a0) } : { x: q.cx + q.r * Math.cos(ea), y: q.cy + q.r * Math.sin(ea) };
        }
      }
    },
    fill(color, loops, solid, o) {
      flush();
      const d = loops.map((l) => { let s = ''; for (let i = 0; i + 1 < l.length; i += 2) s += (i ? 'L' : 'M') + X(l[i]) + ' ' + Y(l[i + 1]); return s + 'Z'; }).join('');
      parts.push('<path d="' + d + '" fill="' + (o?.wipe ? '#ffffff' : col(color)) + '"' + (solid ? '' : ' fill-opacity="0.35"') + ' fill-rule="' + (o?.nz ? 'nonzero' : 'evenodd') + '"' + op(o) + '/>');
    },
    mask(color, loop) { flush(); parts.push('<path d="' + loop.map((v, i) => (i % 2 ? '' : (i ? 'L' : 'M') + X(v) + ' ')).join('').trim() + '" fill="#ffffff"/>'); },
    gradient(g, o) {   // a gradient: the solid look of its first color (an SVG gradient per hatch is not made)
      flush();
      const c = (Array.isArray(g.stops?.[0]) ? g.stops[0][1] : null) || '#808080';
      const d = (g.loops || []).map((l) => { let s = ''; for (let i = 0; i + 1 < l.length; i += 2) s += (i ? 'L' : 'M') + X(l[i]) + ' ' + Y(l[i + 1]); return s + 'Z'; }).join('');
      parts.push('<path d="' + d + '" fill="' + col(c) + '" fill-rule="evenodd"' + op(o) + '/>');
    },
    text(color, e, o) {
      flush();
      const lay = textLayout(e), em = e.h * FONT_EM * (e.wf || 1), c = Math.cos(e.rot || 0), s = Math.sin(e.rot || 0);
      lay.lines.forEach((line, i) => {
        if (!String(line).trim()) return;
        const lx = lineLeft(lay, i, e), ly = lay.baselines[i] ?? 0;
        const wx = e.x + lx * c - ly * s, wy = e.y + lx * s + ly * c;
        const deg = -((e.rot || 0) * 180) / Math.PI;
        parts.push('<text transform="translate(' + X(wx) + ' ' + Y(wy) + ') rotate(' + num(deg) + ')" font-family="Helvetica, Arial, sans-serif" font-size="' + num(em) + '" fill="' + col(color) + '"' + (e.obl ? ' font-style="italic"' : '') + op(o) + '>' + esc(line) + '</text>');
      });
    },
    point(color, x, y) { flush(); parts.push('<circle cx="' + X(x) + '" cy="' + Y(y) + '" r="' + num(1.5 / k) + '" fill="' + col(color) + '"/>'); },
    viewport() {}, picture() {}, pdf() {},
    // VX.6: a blend mode or a clipping mask: what follows, up to end(), is one <g> (a clip-path, a mix-blend-mode)
    begin(spec) {
      flush();
      let at = '';
      if (spec.clip) { const id = 'cb' + (++cbn), d = spec.clip.loops.map((l) => { let s = ''; for (let i = 0; i + 1 < l.length; i += 2) s += (i ? 'L' : 'M') + X(l[i]) + ' ' + Y(l[i + 1]); return s + 'Z'; }).join(''); parts.push('<clipPath id="' + id + '"><path d="' + d + '" clip-rule="nonzero"/></clipPath>'); at += ' clip-path="url(#' + id + ')"'; }
      if (spec.bm) at += ' style="mix-blend-mode:' + cssName(spec.bm) + '"';
      parts.push('<g' + at + '>');
    },
    end() { flush(); parts.push('</g>'); },
  };
  if (opts.layers) {   // a plan for a LiveFile: one <g data-layer> per layer so the client can switch layers (same picture, same box)
    const by = new Map(); for (const e of list) { const k = e.layer || '0'; (by.get(k) || by.set(k, []).get(k)).push(e); }
    for (const [name, ents] of by) { const at = parts.length; walk(doc, ents, sink, { plot: false }); flush(); parts.splice(at, 0, '<g data-layer="' + esc(name) + '">'); parts.push('</g>'); }
  } else { walk(doc, list, sink, { plot: false }); flush(); }
  const svg = '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + num(W) + ' ' + num(H) + '">\n'
    + (opts.clip ? metaFor(opts.clip) + '\n' : '') + parts.join('\n') + '\n</svg>\n';
  return { svg, width, height, count: list.length, skipped };
}
