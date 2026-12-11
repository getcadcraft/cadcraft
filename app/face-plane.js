/* SPDX-License-Identifier: Apache-2.0 */
/**
 * face-plane.js — objects drawn on a face (MW.280). No DOM, no three.js.
 *
 * With the 3D tab open and a UCS on a face, the drawing commands work in the face's own 2D coordinates (ucs.js
 * faceDrawing). onFace() puts what they made onto the plane, and segs3d() is how the 3D tab draws what lies off the ground.
 *
 * How a drawn object keeps its plane (the way a DXF does, so a file says the same):
 *   level face (Z up or down)  its points in the plan, its height as `z` (a line: z1, z2; a point: z); no more
 *   tilted face                a circle, arc, polyline or text keeps its points in the plane's own coordinates (ocs.js axes
 *                              of the normal) with `ext` = the unit normal [x, y, z] and `z` = the elevation along it; a line or
 *                              a point keeps its three real coordinates
 *   any other object           (a dimension, a hatch, a block reference …) is put on the plane's shadow on the plan, flat
 * The 2D tabs draw the plan shadow of a tilted one (ocs.js shadowOf); editing it there turns it into that shadow.
 *
 *   has3d(e)                 does the object lie off the ground (a height, or a tilted plane)?
 *   segs3d(e)                → null | [[[x, y, z], [x, y, z]], …] its outline in drawing units, arcs in short pieces
 *   onFace(frame, e, opt)    a command's object in the frame's u,v → the object on its plane ({ blocks }: for block references)
 *   SUPPORTED                the types that keep a plane
 */
import { prims } from './geom.js';
import { ocsAxes, toPlan } from './ocs.js';
import { frameToWorld } from './ucs-face.js';

const TAU = Math.PI * 2;
export const SUPPORTED = new Set(['line', 'circle', 'arc', 'poly', 'text', 'point']);
const HEIGHT_TYPES = new Set(['circle', 'arc', 'poly', 'text', 'point']);

export const has3d = (e) => !!e && (!!e.ext || (e.type === 'line' ? !!(e.z1 || e.z2) : HEIGHT_TYPES.has(e.type) && !!e.z));

/** The outline of an object in space, in drawing units (null: it has none off the ground; the 2D walk draws it). */
export function segs3d(e) {
  if (!has3d(e)) return null;
  if (e.type === 'line') return [[[e.x1, e.y1, e.z1 || 0], [e.x2, e.y2, e.z2 || 0]]];
  const z = e.z || 0;
  if (e.type === 'point') { const p = [e.x, e.y, z]; return [[p, p]]; }
  let to = (x, y) => [x, y, z];
  if (e.ext) {
    const a = ocsAxes({ x: e.ext[0], y: e.ext[1], z: e.ext[2] });
    if (!a) return null;
    to = (x, y) => [x * a.x.x + y * a.y.x + z * a.z.x, x * a.x.y + y * a.y.y + z * a.z.y, x * a.x.z + y * a.y.z + z * a.z.z];
  }
  const raw = { ...e }; delete raw.ext; delete raw.z;
  const out = [];
  for (const q of prims(raw)) {
    if (q.k === 'L') { out.push([to(q.x1, q.y1), to(q.x2, q.y2)]); continue; }
    if (q.k !== 'A') continue;
    let sw = q.a1 - q.a0; while (sw <= 0) sw += TAU;
    if (q.full) sw = TAU;
    const n = Math.max(2, Math.ceil(sw / (TAU / 64)));
    let p = to(q.cx + q.r * Math.cos(q.a0), q.cy + q.r * Math.sin(q.a0));
    for (let i = 1; i <= n; i++) {
      const a = q.a0 + (sw * i) / n, c = to(q.cx + q.r * Math.cos(a), q.cy + q.r * Math.sin(a));
      out.push([p, c]); p = c;
    }
  }
  return out;
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const first = (r) => (Array.isArray(r) ? r[0] : r);
const clean = (e) => { if (!e.z) delete e.z; return e; };

/** A command's object, in the frame's own coordinates (x, y = u, v), as it is stored on the plane. `opt.say(key)` hears of a flattened one. */
export function onFace(f, e, opt = {}) {
  const P = (x, y) => frameToWorld(f, [x, y, 0]);
  if (e.type === 'line') {
    const a = P(e.x1, e.y1), b = P(e.x2, e.y2), r = { ...e, x1: a[0], y1: a[1], z1: a[2], x2: b[0], y2: b[1], z2: b[2] };
    if (!r.z1) delete r.z1;
    if (!r.z2) delete r.z2;
    return r;
  }
  if (e.type === 'point') { const a = P(e.x, e.y); return clean({ ...e, x: a[0], y: a[1], z: a[2] }); }
  const level = Math.abs(f.z[0]) < 1e-9 && Math.abs(f.z[1]) < 1e-9;
  const shadow = [f.x[0], f.x[1], f.y[0], f.y[1], f.o[0], f.o[1]];   // (u, v) → the plan, straight down
  if (SUPPORTED.has(e.type) && level) {
    const r = first(toPlan(e, shadow));
    return r ? clean({ ...r, z: f.o[2] }) : e;
  }
  if (SUPPORTED.has(e.type)) {
    const a = ocsAxes({ x: f.z[0], y: f.z[1], z: f.z[2] });
    const Ax = [a.x.x, a.x.y, a.x.z], Ay = [a.y.x, a.y.y, a.y.z], n = [a.z.x, a.z.y, a.z.z];
    const r = first(toPlan(e, [dot(f.x, Ax), dot(f.x, Ay), dot(f.y, Ax), dot(f.y, Ay), dot(f.o, Ax), dot(f.o, Ay)]));
    return r ? { ...r, ext: n, z: dot(f.o, n) } : e;
  }
  opt.say?.(e.type);
  return first(toPlan(e, shadow, { blocks: opt.blocks })) || e;
}
