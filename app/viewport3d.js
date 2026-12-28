/* SPDX-License-Identifier: Apache-2.0 */
/**
 * viewport3d.js — MW.504 lane 1: how a sheet viewport looks at the 3D solids. DOM-free; bin tests run it in Node.
 *
 * A viewport carries `view` (a key of VIEWS, or 'custom' with `vdir` and `vup` kept from the 3D view) and `style` (one of STYLES).
 * A viewport without them is a plan viewport, as before. The view direction is the way from the target to the eye (DXF group 16).
 *
 *   normView(v) / normStyle(s)                → a known key (plan / hidden when unknown)
 *   viewBasis(vp)                             → { right, up, dir }: unit vectors, a right-handed set (right × up = dir)
 *   viewportProjection(vp, tz)                → { m, dir, depth } parallel projection from model (x, y, z) to paper (x, y)
 *   project(P, pt) → { x, y, d }              (d grows toward the eye)
 *   viewFromDirection(dir, up)                → the VIEWS key a direction (from a file) matches, else 'custom'
 *   setViewFields(vp, { view, style, vdir, vup }) → vp (validated, defaults dropped so old files stay as they were)
 *
 * One model unit is the same paper length as in a plan viewport: the scale `s` is the plan viewport's (paper units per model unit).
 * The view target is (vp.cx, vp.cy, vp.cz || 0); the viewport's centre on the paper (vp.x, vp.y) maps the target.
 */
const R3 = Math.sqrt(1 / 3);
/** key → { dir: from target to eye, up } */
export const VIEWS = Object.freeze({
  plan:  { dir: [0, 0, 1],       up: [0, 1, 0] },
  front: { dir: [0, -1, 0],      up: [0, 0, 1] },
  back:  { dir: [0, 1, 0],       up: [0, 0, 1] },
  left:  { dir: [-1, 0, 0],      up: [0, 0, 1] },
  right: { dir: [1, 0, 0],       up: [0, 0, 1] },
  'iso-sw': { dir: [-R3, -R3, R3], up: [0, 0, 1] },
  'iso-se': { dir: [R3, -R3, R3],  up: [0, 0, 1] },
  'iso-ne': { dir: [R3, R3, R3],   up: [0, 0, 1] },
  'iso-nw': { dir: [-R3, R3, R3],  up: [0, 0, 1] },
});
export const VIEW_KEYS = [...Object.keys(VIEWS), 'custom'];
export const STYLES = ['hidden', 'wireframe', 'shaded', 'shaded-edges'];

export const normView = (v) => (VIEW_KEYS.includes(v) ? v : 'plan');
export const normStyle = (s) => (STYLES.includes(s) ? s : 'hidden');

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : null; };
const vec3 = (a) => (Array.isArray(a) && a.length === 3 && a.every((x) => Number.isFinite(x)) ? a : a && Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.z ?? 0) ? [a.x, a.y, a.z ?? 0] : null);

/** The right / up / dir set for a viewport; a custom view with a bad direction falls back to plan, and an up parallel to dir is replaced. */
export function viewBasis(vp) {
  const key = normView(vp?.view);
  let dir, up;
  if (key === 'custom') {
    dir = unit(vec3(vp.vdir) || [0, 0, 0]);
    up = unit(vec3(vp.vup) || [0, 0, 1]);
    if (!dir) ({ dir, up } = { dir: VIEWS.plan.dir.slice(), up: VIEWS.plan.up.slice() });
  } else ({ dir, up } = { dir: VIEWS[key].dir.slice(), up: VIEWS[key].up.slice() });
  if (!up || Math.abs(dot(up, dir)) > 1 - 1e-9) up = Math.abs(dir[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1];
  const right = unit(cross(up, dir));
  const upv = cross(dir, right);
  return { right, up: upv, dir };
}

/** 3 × 4 row-major matrix: paper x, paper y and depth from a model point, for the viewport's scale, target, centre and twist. */
export function viewportProjection(vp, tz = 0) {
  const { right, up, dir } = viewBasis(vp);
  const s = vp.s > 0 && Number.isFinite(vp.s) ? vp.s : 1;
  const tw = Number.isFinite(vp.tw) ? vp.tw : 0;
  const c = Math.cos(tw), sn = Math.sin(tw);
  const T = [vp.cx || 0, vp.cy || 0, Number.isFinite(vp.cz) ? vp.cz : tz];
  const row = (a) => [a[0], a[1], a[2], -dot(a, T)];
  const rx = row(right), ry = row(up), rd = row(dir);
  // the view is turned by the twist about the eye direction (as plan viewports are: geom.js vpModelCentre turns the centre the same way)
  const px = rx.map((v, i) => s * (c * v - sn * ry[i])), py = ry.map((v, i) => s * (sn * rx[i] + c * v));
  px[3] += vp.x || 0; py[3] += vp.y || 0;
  return { m: [px, py, rd], dir, depth: rd };
}

export function project(P, pt) {
  const z = pt.z || 0, [a, b, d] = P.m;
  return { x: a[0] * pt.x + a[1] * pt.y + a[2] * z + a[3], y: b[0] * pt.x + b[1] * pt.y + b[2] * z + b[3], d: d[0] * pt.x + d[1] * pt.y + d[2] * z + d[3] };
}

/** The VIEWS key a view direction (and up) from a file stands for, within a degree; else 'custom'. */
export function viewFromDirection(dir, up) {
  const d = unit(vec3(dir) || [0, 0, 0]);
  if (!d) return 'plan';
  const u = up == null ? null : unit(vec3(up) || [0, 0, 0]);   // no up given: the usual one
  for (const k of Object.keys(VIEWS)) {
    if (dot(d, VIEWS[k].dir) < Math.cos(Math.PI / 180)) continue;
    if (k !== 'plan' || !u || Math.abs(dot(u, [0, 1, 0])) > 0.999) return k;
  }
  return 'custom';
}

/** Validated view fields onto a viewport; plan + hidden are the defaults and are left off, so a viewport from before stays as it was. */
export function setViewFields(vp, { view, style, vdir, vup } = {}) {
  if (view !== undefined) {
    const k = normView(view);
    if (k === 'plan') { delete vp.view; delete vp.vdir; delete vp.vup; }
    else if (k === 'custom') {
      const d = unit(vec3(vdir) || [0, 0, 0]);
      if (!d) { delete vp.view; delete vp.vdir; delete vp.vup; }
      else { vp.view = 'custom'; vp.vdir = d; const u = unit(vec3(vup) || [0, 0, 1]); if (u) vp.vup = u; else delete vp.vup; }
    } else { vp.view = k; delete vp.vdir; delete vp.vup; }
  }
  if (style !== undefined) { delete vp.vstyle; const s = normStyle(style); if (s === 'hidden') delete vp.style; else vp.style = s; }
  return vp;
}

// ---- the file forms (lane 1): CadCraft's own record, and the view direction and render mode other programs read ----

/** Does this viewport look at the 3D solids (a view other than plan)? */
export const is3dViewport = (vp) => !!vp && vp.type === 'viewport' && normView(vp.view) !== 'plan';

const num6 = (x) => String(Math.round(x * 1e6) / 1e6);
/** "CCVP3D:view=…;style=…[;d=x,y,z;u=x,y,z]" for CadCraft's own extended data, or [] for a plan viewport (nothing written, as before). */
export function vp3dXdata(vp) {
  const view = normView(vp?.view);
  if (view === 'plan') return [];
  let s = 'CCVP3D:view=' + view + ';style=' + normStyle(vp.style);
  if (Number.isFinite(vp.cz) && vp.cz) s += ';cz=' + num6(vp.cz);   // the target's height (the view looks at the target; plan viewports have none)
  if (view === 'custom') { const b = viewBasis(vp); s += ';d=' + b.dir.map(num6).join(',') + ';u=' + (unit(vec3(vp.vup) || [0, 0, 1]) || [0, 0, 1]).map(num6).join(','); }
  return [s];
}
/** The strings → { view, style, vdir?, vup? } or null. Anything unknown is read as plan (null). */
export function vp3dFromStrings(strings) {
  const s = (strings || []).map(String).find((v) => v.startsWith('CCVP3D:'));
  if (!s) return null;
  const got = new Map(s.slice(7).split(';').map((p) => { const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)]; }));
  const view = got.get('view');
  if (!VIEW_KEYS.includes(view) || view === 'plan') return null;
  const v3 = (t) => { const a = String(t || '').split(',').map(Number); return a.length === 3 && a.every(Number.isFinite) ? a : null; };
  const cz = Number(got.get('cz'));
  return { view, style: normStyle(got.get('style')), ...(Number.isFinite(cz) && got.has('cz') ? { cz } : {}), ...(view === 'custom' ? { vdir: v3(got.get('d')), vup: v3(got.get('u')) } : {}) };
}
/** The view direction a file stores (DXF group 16): the way from the target to the eye; plan = straight down, as before. */
export const viewDirectionOf = (vp) => viewBasis(vp).dir;
/** DXF group 281 render mode: 0 = 2D optimised (a plan viewport), 1 wireframe, 2 hidden, 3 flat shaded, 5 flat shaded with edges. */
export const renderModeOf = (vp) => (normView(vp?.view) === 'plan' ? 0 : { wireframe: 1, hidden: 2, shaded: 3, 'shaded-edges': 5 }[normStyle(vp.style)]);
export const styleFromRenderMode = (m) => ({ 1: 'wireframe', 2: 'hidden', 3: 'shaded', 4: 'shaded', 5: 'shaded-edges', 6: 'shaded-edges' }[m] || 'hidden');
/** A viewport from a file: the direction (and render mode) → its view fields; a plan direction (or none) leaves it a plan viewport. */
export function setViewFromFile(vp, { dir, up, mode, strings } = {}) {
  const own = vp3dFromStrings(strings);
  if (own) { setViewFields(vp, own); if (own.cz) vp.cz = own.cz; return vp; }
  const d = vec3(dir);
  if (!d || !unit(d)) return vp;
  const key = viewFromDirection(d, up);
  if (key === 'plan') return vp;
  return setViewFields(vp, { view: key, style: styleFromRenderMode(mode), vdir: d, vup: up });
}
