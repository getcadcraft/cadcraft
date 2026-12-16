/* SPDX-License-Identifier: Apache-2.0 */
/**
 * proxy-draw.js — another program's object, shown as that program last drew it (MW.513). No DOM; dwg-import.js (DWG and,
 * through dxf-model.js, DXF) and dxf2000.js use it.
 *
 * The saved picture (dwg/proxy-graphics.js) becomes an unnamed block and the object a reference to it, so it is one object for
 * picking, snaps, plotting, viewports, move / copy / rotate / mirror / scale / erase and Explode. The reference carries
 * `proxy` = { kind (the class's DXF name), app (the program's name), h? (the file's handle), fp (as opened) }.
 *
 *   proxyObject(e, base, db, freeName) → { insert, block } | null (no saved picture, or nothing in it that can be drawn)
 *   proxyKeptForDxf(doc, model)       → { keep, blocks: n } for Save as DXF: an untouched object opened from a DXF goes back
 *                                        as its own groups (dxf-keep.js); any other is written as its block
 */
import { readProxyGraphics, proxyBytesFromDxf } from './dwg/proxy-graphics.js';
import { unb64 } from './dwg/bits-util.js';
import { BitReader } from './dwg/bits-read.js';

/** ByLayer = null, ByBlock = 0, a standard colour's number, or '#rrggbb'. */
function colorOf(it) {
  if (it.trueColor !== undefined) {
    const kind = it.trueColor >>> 24;
    if (kind === 0xC2) return '#' + (it.trueColor & 0xffffff).toString(16).padStart(6, '0');
    if (kind === 0xC1) return 0;
    if (kind === 0xC3) return it.trueColor & 0xff || null;
    return null;
  }
  const c = it.color;
  return c === 0 ? 0 : c >= 1 && c <= 255 ? c : null;
}
/** The picture's traits → a block object's own. Layer "0" follows the object, so the object's own layer is written as "0". */
function styleOf(it, base, db) {
  const out = { layer: '0', color: colorOf(it) };
  const layer = db.tables?.layers?.[it.layer]?.name;
  if (layer && layer !== base.layer) out.layer = layer;
  if (it.linetype === 32766) out.lt = 'ByBlock';
  else if (it.linetype >= 0 && it.linetype !== 32767) { const n = db.tables?.linetypes?.[it.linetype]?.name; if (n && !/^by(layer|block)$/i.test(n)) out.lt = n; }
  if (it.lineweight === -2 || it.lineweight === -3) out.lw = it.lineweight;
  else if (it.lineweight >= 0 && it.lineweight <= 211) out.lw = it.lineweight / 100;
  return out;
}

const inside = (poly, x, y) => {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) odd = !odd;
  }
  return odd;
};
/** The parts of segment a–b inside the clip outline. */
function clipSegment(a, b, poly) {
  const dx = b[0] - a[0], dy = b[1] - a[1], ts = [0, 1];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const p = poly[j], q = poly[i], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex;
    if (!den) continue;
    const s = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / den, u = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / den;
    if (s > 0 && s < 1 && u >= 0 && u <= 1) ts.push(s);
  }
  ts.sort((x, y) => x - y);
  const at = (s) => [a[0] + dx * s, a[1] + dy * s, a[2] + (b[2] - a[2]) * s], out = [];
  for (let i = 0; i + 1 < ts.length; i++) {
    if (ts[i + 1] - ts[i] < 1e-12) continue;
    const m = at((ts[i] + ts[i + 1]) / 2);
    if (inside(poly, m[0], m[1])) out.push([at(ts[i]), at(ts[i + 1])]);
  }
  return out;
}

/** One decoded shape → CadCraft objects. */
function shapes(it, style) {
  const line = (a, b) => ({ type: 'line', ...style, x1: a[0], y1: a[1], x2: b[0], y2: b[1], ...(a[2] ? { z1: a[2] } : {}), ...(b[2] ? { z2: b[2] } : {}) });
  const lifted = (z) => (z ? { z } : {});
  if (it.clip && (it.kind === 'line' || it.kind === 'polyline' || it.kind === 'polygon')) {
    const pts = it.kind === 'line' ? [it.a, it.b] : it.kind === 'polygon' ? [...it.pts, it.pts[0]] : it.pts;
    const out = [];
    for (let i = 0; i + 1 < pts.length; i++) for (const [a, b] of clipSegment(pts[i], pts[i + 1], it.clip)) out.push(line(a, b));
    return out;
  }
  const anchor = it.center || it.pos;
  if (it.clip && anchor && !inside(it.clip, anchor[0], anchor[1])) return [];
  switch (it.kind) {
    case 'line': return [line(it.a, it.b)];
    case 'circle': return [{ type: 'circle', ...style, cx: it.center[0], cy: it.center[1], r: it.r, ...lifted(it.center[2]) }];
    case 'arc': return [{ type: 'arc', ...style, cx: it.center[0], cy: it.center[1], r: it.r, a0: it.a0, a1: it.a1, ...lifted(it.center[2]) }];
    case 'polyline': case 'polygon': {
      const closed = it.kind === 'polygon';
      if (it.pts.length < 2) return [];
      if (closed && it.filled && it.pts.length > 2) return [{ type: 'hatch', ...style, solid: true, pattern: 'SOLID', loops: [[...it.pts, it.pts[0]].flatMap((p) => [p[0], p[1]])] }];
      const z = it.pts[0][2];
      if (it.pts.some((p) => Math.abs(p[2] - z) > 1e-9)) return it.pts.slice(1).map((p, i) => line(it.pts[i], p)).concat(closed ? [line(it.pts.at(-1), it.pts[0])] : []);
      return [{ type: 'poly', ...style, closed, pts: it.pts.map((p) => ({ x: p[0], y: p[1], b: 0 })), ...lifted(z) }];
    }
    case 'text': {
      const s = it.text.replace(/%%[cC]/g, '⌀').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±').replace(/%%[uUoO]/g, '');
      return s && it.height > 0 ? [{ type: 'text', ...style, x: it.pos[0], y: it.pos[1], h: it.height, rot: it.rotation, wf: it.widthFactor, s, ha: 'left', va: 'baseline', ...(Math.abs(it.oblique) > 1e-12 ? { obl: it.oblique } : {}), ...lifted(it.pos[2]) }] : [];
    }
    case 'xline': case 'ray': {
      // the record's second value is a second point on the line
      const dx = it.b[0] - it.a[0], dy = it.b[1] - it.a[1], n = Math.hypot(dx, dy);
      return n > 1e-12 ? [{ type: it.kind, ...style, x: it.a[0], y: it.a[1], dx: dx / n, dy: dy / n }] : [];
    }
    default: return [];
  }
}

/** The class of the object: by its DXF name, or (a proxy entity) by the class number it carries. */
function classOf(e, db) {
  const classes = db.classes || [];
  if (e.type !== 'ACAD_PROXY_ENTITY') return classes.find((c) => c.dxfName === e.dxfName) || null;
  let id = e.classId;
  if (id === undefined && e.raw?.data) { try { id = new BitReader(unb64(e.raw.data), { version: e.raw.ver }).BL(); } catch { id = undefined; } }
  return classes.find((c) => c.num === id) || null;
}
/** The program's name from a class's application string ("Base|Product Desc: …|Company: …"). */
export const programName = (s) => String(/Product Desc:\s*([^|]+)/i.exec(String(s || ''))?.[1] || String(s || '').split('|')[0]).trim().slice(0, 120);

export function proxyBytes(e) {
  if (e.gfxGroups) return proxyBytesFromDxf(e.gfxGroups);
  const b = e.raw?.gfx || e.proxyGraphics;
  return typeof b === 'string' && b ? unb64(b) : null;
}

const fingerprint = (e) => JSON.stringify([e.block, e.layer ?? '0', e.color ?? null, e.lt ?? null, e.lw ?? null, e.lts ?? null, e.x, e.y, e.z ?? 0, e.sx, e.sy, e.rot], (k, v) => (typeof v === 'number' ? +v.toPrecision(12) : v));

export function proxyObject(e, base, db, freeName) {
  if (!e || (e.type !== 'UNKNOWN' && e.type !== 'ACAD_PROXY_ENTITY')) return null;
  const bytes = proxyBytes(e);
  if (!bytes || !bytes.length) return null;
  const entities = [];
  for (const it of readProxyGraphics(bytes).items) for (const s of shapes(it, styleOf(it, base, db))) entities.push(s);
  if (!entities.length) return null;
  const f = entities[0];
  const bx = f.x1 ?? f.cx ?? f.x ?? f.pts?.[0].x ?? f.loops[0][0], by = f.y1 ?? f.cy ?? f.y ?? f.pts?.[0].y ?? f.loops[0][1];
  const name = freeName('*X');
  const cls = classOf(e, db);
  const insert = { type: 'insert', ...base, block: name, x: bx, y: by, sx: 1, sy: 1, rot: 0 };
  const h = String(e.handle || '').toUpperCase().replace(/^0+(?=.)/, '');
  insert.proxy = { kind: String(cls?.dxfName || e.dxfName || e.type).slice(0, 80), app: programName(cls?.appName), ...(h ? { h } : {}) };
  insert.proxy.fp = fingerprint(insert);
  return { insert, block: { name, base: { x: bx, y: by }, entities } };
}

/** Unchanged since it was opened: the reference, and nothing done to it that the fingerprint does not see. */
export const proxyUntouched = (e) => !!e?.proxy?.fp && e.proxy.fp === fingerprint(e);

export function proxyKeptForDxf(doc, model) {
  const keep = doc.meta?.dxfKeep;
  const drawn = new Set(keep?.proxyDrawn || []);
  const asItWas = new Set(), used = new Set();
  let blocks = 0;
  for (const b of model.blocks || []) {
    b.entities = (b.entities || []).filter((m) => {
      const e = m.ccSrc;
      if (!e?.proxy) return true;
      if (drawn.has(e.proxy.h) && !asItWas.has(e.proxy.h) && proxyUntouched(e)) { asItWas.add(e.proxy.h); used.add(String(e.block).toUpperCase()); return false; }
      blocks++;
      return true;
    });
  }
  if (used.size) {   // the picture's block is not needed where the object itself goes back
    const referred = new Set((model.blocks || []).flatMap((b) => (b.entities || []).filter((m) => m.type === 'INSERT').map((m) => String(m.block).toUpperCase())));
    model.blocks = model.blocks.filter((b) => !used.has(String(b.name).toUpperCase()) || referred.has(String(b.name).toUpperCase()));
  }
  if (!drawn.size) return { keep, blocks };
  const handle = (x) => String(x.g.find((p) => p[0] === 5)?.[1] ?? '').trim().toUpperCase().replace(/^0+(?=.)/, '');
  return { keep: { ...keep, ents: (keep.ents || []).filter((x) => x.t !== 'ACAD_PROXY_ENTITY' || !drawn.has(handle(x)) || asItWas.has(handle(x))) }, blocks };
}
