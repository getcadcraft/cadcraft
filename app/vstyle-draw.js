/* SPDX-License-Identifier: Apache-2.0 */
/**
 * vstyle-draw.js — MW.1373: what a sheet viewport (screen, plot, PDF) and the manager's sample draw for a visual style record and for
 * a viewport's own layer changes on solids. DOM-free.
 *
 *   styleOfViewport(doc, vp)        → the record the viewport names (vp.vstyle), else the ready one for vp.style
 *   usesRecord(doc, model, vp)      → true when the viewport needs this module (a style of its own, or layer changes that reach solids)
 *   styledLines(doc, model, vp, k)  → [{ color ('ink' | '#rrggbb' | index), lw (mm), hidden, segs: [[x1,y1,x2,y2]…] }] in paper units, dashes cut
 *   vectorOnly(r)                   → the record shows no face colors (lines only)
 *
 * A solid's layer is its placement's tag (tags are the 3D model's name for layers); a solid without one is on CC-3D. A solid's own color
 * (the placement's paint) stays against a viewport's layer color unless the viewport says Layer changes win (vp.lwin).
 */
import { projectModel } from './flatview.js';
import { viewBasis } from './viewport3d.js';
import { READY, findStyle } from './vstyles.js';
import { patternOf } from './linetypes.js';
import { aciHex } from './doc.js';
import { M3D_LAYER } from './model3d.js';

const BY_STYLE = { hidden: READY.hidden, wireframe: READY.wire, shaded: READY.shaded, 'shaded-edges': READY.edges };
export const styleOfViewport = (doc, vp) => (vp?.vstyle && findStyle(doc, vp.vstyle)) || BY_STYLE[vp?.style] || READY.hidden;
export const vectorOnly = (r) => r.faces === 'none' || (r.faces === 'flat' && r.faceColor === 'one' && r.oneColor === 'background');

/** The layer and own paint of the placement at `path` (ids from the root): the nearest tag and paint win. */
export function placementInfo(model, path) {
  let def = model.root, tag = '', color = '';
  for (const id of path) {
    const i = def.insts.get(id);
    if (!i) break;
    if (i.tag) tag = i.tag;
    if (i.color) color = i.color;
    def = model.def(i.def);
    if (!def) break;
  }
  return { layer: tag || M3D_LAYER, color: /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : '' };
}

const lovOf = (vp, layer) => { const l = vp?.lov; if (!l) return null; const u = layer.toUpperCase(); for (const n in l) if (n.toUpperCase() === u) return l[n]; return null; };
/** Does a layer change of this viewport reach any solid (color, linetype, lineweight or their hidden edges)? */
export function overridesReachSolids(model, vp) {
  if (!vp?.lov || !model || model.empty) return false;
  const layers = new Set([M3D_LAYER]);
  for (const d of model.defs.values()) for (const i of d.insts.values()) if (i.tag) layers.add(i.tag);
  for (const i of model.root.insts.values()) if (i.tag) layers.add(i.tag);
  return [...layers].some((n) => { const o = lovOf(vp, n); return !!o && ['color', 'lt', 'lw', 'hcolor', 'hlt'].some((k) => o[k] !== undefined && o[k] !== null); });
}
export const usesRecord = (doc, model, vp) => !!(vp?.vstyle && findStyle(doc, vp.vstyle)) || overridesReachSolids(model, vp);

/** A stored color (index, '#rrggbb' or nothing) → '#rrggbb', `ink` when it is the drawing's line color. */
export function cssOf(c, ink) {
  if (typeof c === 'string') return c.startsWith('#') ? c : ink;
  if (!Number.isFinite(c) || c === 0 || c === 7 || c === 256) return ink;
  const h = aciHex(c);
  return h === 'ink' ? ink : h;
}
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** The faces of a record for the software picture (viewport3d-draw.js viewPicture). */
export function lookOf(doc, model, r) {
  const names = new Map();
  const info = (path) => { const i = placementInfo(model, path), k = i.layer + '\u0000' + i.color; names.set(k, i); return k; };
  const L = [-0.35, 0.45, 0.82], ll = Math.hypot(...L);
  const layers = [...doc.layers.values()].map((l) => l.name + ':' + l.color).join(',');
  const color = (tag, paint, n) => {
    const i = names.get(tag) || { layer: M3D_LAYER, color: '' };
    const own = /^#[0-9a-f]{6}$/i.test(paint || '') ? paint : i.color;
    const base = r.faceColor === 'layer' ? rgbOf(cssOf(layerColor(doc, i.layer), '#8a949e'))
      : r.faceColor === 'one' ? rgbOf(r.oneColor === 'background' ? '#ffffff' : r.oneColor === 'ink' ? '#17202b' : r.oneColor)
        : own ? rgbOf(own) : [196, 204, 214];
    if (r.faces === 'coolwarm') {
      const d = (n[0] * -0.45 + n[1] * 0.6 + n[2] * 0.65) / Math.hypot(0.45, 0.6, 0.65) * 0.5 + 0.5;
      const q = Math.max(0, Math.min(1, (d - 0.2) / 0.6)), t = q * q * (3 - 2 * q), c0 = [56, 97, 217], c1 = [255, 199, 107];
      return base.map((b, j) => (c0[j] + (c1[j] - c0[j]) * t) * (0.45 + 0.55 * b / 255));
    }
    if (r.faces === 'flat' || !r.light) return base;
    const g = 0.32 + 0.68 * Math.max(0, (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / ll);
    return base.map((b) => b * g);
  };
  return { key: JSON.stringify([r.faces, r.faceColor, r.oneColor, r.opacity, r.light, layers]), info, color, opacity: r.opacity };
}

const layerColor = (doc, name) => { const c = doc.layers.get(name)?.color; return c === undefined || c === 7 || c === 0 ? 'ink' : c; };

/** A segment cut into the dashes of a pattern (paper units). */
export function dashSegment([x1, y1, x2, y2], pattern, out) {
  const L = Math.hypot(x2 - x1, y2 - y1), period = pattern.reduce((s, v) => s + Math.abs(v), 0);
  if (!(L > 0)) return out;
  if (!(period > 1e-9) || L / period > 2000) { out.push([x1, y1, x2, y2]); return out; }
  const dx = (x2 - x1) / L, dy = (y2 - y1) / L, dot = period * 0.02;
  let at = 0;
  for (let i = 0; at < L - 1e-9; i++) {
    const v = pattern[i % pattern.length], len = Math.abs(v) || dot;
    if (v >= 0) { const b = Math.min(L, at + len); out.push([x1 + dx * at, y1 + dy * at, x1 + dx * b, y1 + dy * b]); }
    at += len;
  }
  return out;
}

const kept = new WeakMap();   // model → Map(view direction + edge kinds → projection), per model version
function project(model, vp, show) {
  const b = viewBasis(vp), F = { u: b.right, v: b.up, w: b.dir };
  const key = [...F.u, ...F.v, ...F.w].map((n) => Math.round(n * 1e6)).join(',') + '|' + +show.outline + +show.creases + +show.facets;
  let m = kept.get(model); if (!m) kept.set(model, (m = new Map()));
  const hit = m.get(key);
  if (hit && hit.uid === model.uid && hit.ver === model.version) return hit;
  const names = new Map();   // group key → { layer, color }
  const info = (path) => { const i = placementInfo(model, path), k = i.layer + '\u0000' + i.color; names.set(k, i); return k; };
  const pr = projectModel(model, F, { hidden: true, info, show });
  const val = { uid: model.uid, ver: model.version, pr, names, F };
  if (m.size > 16) m.delete(m.keys().next().value);
  m.set(key, val);
  return val;
}

/** metres in the view's (u, v) → paper units (the same mapping as viewport3d-draw.js). */
function toPaper(vp, F, k) {
  const s = vp.s > 0 && Number.isFinite(vp.s) ? vp.s : 1, f = s / k;
  const tw = Number.isFinite(vp.tw) ? vp.tw : 0, c = Math.cos(tw), sn = Math.sin(tw);
  const T = [(vp.cx || 0) * k, (vp.cy || 0) * k, (Number.isFinite(vp.cz) ? vp.cz : 0) * k];
  const tu = T[0] * F.u[0] + T[1] * F.u[1] + T[2] * F.u[2], tv = T[0] * F.v[0] + T[1] * F.v[1] + T[2] * F.v[2];
  return (u, v) => { const a = u - tu, b = v - tv; return [(vp.x || 0) + f * (c * a - sn * b), (vp.y || 0) + f * (sn * a + c * b)]; };
}

export function styledLines(doc, model, vp, k, record = null) {
  if (!model || model.empty) return [];
  const r = record || styleOfViewport(doc, vp);
  if (!record && !(vp.vstyle && findStyle(doc, vp.vstyle)) && vp.style === 'shaded' && !overridesReachSolids(model, vp)) return [];
  const anyEdge = r.edges.outline || r.edges.creases || r.edges.facets;
  const show = r.faces === 'none' && !anyEdge ? { outline: true, creases: true, facets: false } : r.edges;
  if (!(show.outline || show.creases || show.facets)) return [];
  const { pr, names, F } = project(model, vp, show);
  if (!pr.groups) return [];
  const P = toPaper(vp, F, k), pens = new Map(), scale = doc.ltscale > 0 ? doc.ltscale : doc.meta?.ltscale > 0 ? doc.meta.ltscale : 1;
  const add = (segs, color, lw, lt, hidden) => {
    if (!segs.length) return;
    const key = color + '|' + lw + '|' + hidden;
    let pen = pens.get(key); if (!pen) pens.set(key, (pen = { color, lw, hidden, segs: [] }));
    const pat = lt ? patternOf(doc, lt) : null;
    for (const l of segs) {
      const a = P(l[0], l[1]), b = P(l[2], l[3]), s = [a[0], a[1], b[0], b[1]];
      if (pat) dashSegment(s, pat.map((v) => v * scale), pen.segs); else pen.segs.push(s);
    }
  };
  for (const [key, g] of pr.groups) {
    const { layer, color: own } = names.get(key);
    const o = lovOf(vp, layer), wins = !own || !!vp.lwin;
    let color = r.edgeColor === 'layer' ? layerColor(doc, layer) : r.edgeColor === 'one' ? r.edgeOneColor : own || 'ink';
    if (o?.color !== undefined && o.color !== null && wins) color = o.color;
    const lw = o?.lw >= 0 && o.lw !== null ? o.lw : 0.25 * r.edgeWidth;
    add(g.visible, color, lw, o?.lt || null, false);
    const hiddenSet = (o?.hcolor !== undefined && o.hcolor !== null) || !!o?.hlt;
    if (r.hidden === 'show' || hiddenSet) add(g.hidden, o?.hcolor !== undefined && o.hcolor !== null && wins ? o.hcolor : r.hidden === 'show' ? r.hiddenColor : color, lw, o?.hlt || r.hiddenLinetype, true);
    else if (r.faces === 'none') add(g.hidden, color, lw, o?.lt || null, false);
  }
  return [...pens.values()];
}
