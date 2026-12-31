/* SPDX-License-Identifier: Apache-2.0 */
/**
 * solid-props.js — the 3D tab's solids for the commands that read an object's figures: MASSPROP (region2d-cmd.js) and LIST
 * (commands.js). No DOM.
 *
 *   pickWithSolids(c, prompt) → { ids, solids, left }   the flat objects as c.select gives them, the solids' instance ids, and how
 *                               many read-only objects of other programs ALL could not take
 *   solidProps(doc, iids)     → [{ name, layer, volume | null, curve, group, centroid, bbox, asDrawn }] in drawing units
 *   solidReport(doc, iids)    → MASSPROP's lines      solidList(doc, iids, len) → LIST's lines (len writes a length)
 *
 * The volume is the one the making commands print (model3d.js solidsOf): from the true circles while the solid knows them, else of its
 * flat faces. The centroid and the box follow the same circles. Where only the volume was kept with the solid (REVOLVE, a boolean that
 * cut into a circle), they are those of the faces it is drawn with: `asDrawn`.
 */
import { t } from './i18n.js';
import { solidsOf, M3D_LAYER } from './model3d.js';
import { solidInfo, faceTris } from './m3d/model.js';
import { refineRound } from './curves/round.js';
import { add, apply, applyDir, cross, det3, dot, mul, norm, sub } from './m3d/vec.js';

/** A figure as MASSPROP writes it: 4 decimals, very large and very small ones with an exponent. */
export const num = (v) => { const a = Math.abs(v); if (a === 0) return '0'; return a >= 1e15 || a < 1e-4 ? v.toExponential(6) : String(Number(v.toFixed(4))); };

// ---------------------------------------------------------------------------
// Picking

const open3d = (c) => (c.host.ws3d?.active ? c.host.ws3d : null);

/** The solids selected on the 3D tab; with something selected inside an open solid, that solid. */
function selected3d(ws) {
  const { path, sel } = ws.th;
  if (path.length) return sel.length ? [path[0]] : [];
  return sel.filter((s) => s.t === 'i').map((s) => s.id);
}

/**
 * The solids a "Select objects" prompt has so far (its option `solids`), beside its set of flat objects: commands.js calls all() for a
 * typed ALL, the 3D tab (ws3d-core.js) calls take() for a click or a window.
 */
class SolidPicks extends Set {
  constructor(c) { super(); this.c = c; this.left = 0; this.shown = null; this.path = []; }
  /** Every solid the 3D tab shows, while the model is open. → how many there are now */
  all() {
    const doc = this.c.doc;
    if (!doc.inModel) return this.size;
    const m = doc.model3d, off = m.hiddenTags();
    for (const [id, i] of m.root.insts) if (!i.hidden && !(i.tag && off.has(i.tag))) this.add(id);
    this.left = (doc.solids || []).filter((s) => { const l = doc.layers.get(s.layer); return !l || (l.on && !l.frozen); }).length;
    this.show();
    return this.size;
  }
  take(ids, out = false) {
    for (const id of ids) if (out) this.delete(id); else this.add(id);
    this.show();
  }
  /** Lit up on the 3D tab as its own selection is. */
  show() {
    const ws = open3d(this.c);
    if (!ws) return;
    if (!this.shown) { this.shown = ws; this.path = ws.th.path; }
    ws.th.path = [];
    ws.th.setSel([...this].map((id) => ({ t: 'i', id })));
  }
  /** Picked for this command only, as flat objects are: nothing stays lit, and a solid that was open is open again. */
  done() {
    if (!this.shown) return;
    const { th } = this.shown;
    th.setSel([]);
    if (this.c.doc.model3d.root.insts.has(this.path[0])) th.path = this.path;
  }
}

export async function pickWithSolids(c, prompt) {
  const ws = open3d(c), before = ws ? selected3d(ws) : [];
  if (before.length) {   // selected first, as c.select takes flat objects selected first
    const ids = new Set([...c.host.selection].filter((id) => c.doc.get(id) && c.doc.editable(c.doc.get(id))));
    c.print(ids.size + before.length + ' found');
    if (ids.size) c.engine.prevSelection = new Set(ids);
    return { ids, solids: before, left: 0 };
  }
  const picks = new SolidPicks(c);
  try {
    const ids = await c.select(prompt, { solids: picks });
    return { ids, solids: [...picks], left: picks.left };
  } finally { picks.done(); }
}

// ---------------------------------------------------------------------------
// Measuring

/** Triangles times circles up to which the centroid is worked out from the circles (about a second); past it, from the flat faces. */
const ROUND_MAX = 4e6;
/** A boolean rounds corners to 1 µm: a circle reaching past the corners by less is no news. */
const ROUNDING = 1e-6;

/** The first moment of what the triangles enclose, about the point o. */
function moment(tris, o) {
  const M = [0, 0, 0];
  for (const tri of tris) {
    const [a, b, c] = tri.map((p) => sub(p, o)), six = dot(a, cross(b, c));
    for (let i = 0; i < 3; i++) M[i] += six * (a[i] + b[i] + c[i]) / 24;
  }
  return M;
}

/** Where a closed solid's centre and box are (metres). s = its line of solidsOf, d and m = its shape and placement. */
function centreAndBox(s, d, m) {
  const tris = [];
  for (const f of d.faces.values()) for (const tri of faceTris(d, f)) tris.push(tri.map((v) => d.verts.get(v)));
  const drawn = solidInfo(d).volume;   // below 0 for a solid whose faces look inward
  if (!drawn) return { centre: null, box: s.bbox, asDrawn: false };
  const circles = s.circles, round = circles.length > 0 && tris.length * circles.length <= ROUND_MAX;
  let c = tris[0][0];
  c = add(c, mul(moment(tris, c), 1 / drawn));
  // from the centre of the flat faces to the true one: about the first the moment is 0 as drawn, M with the circles twice as fine,
  // and 4/3 M in the limit (the error falls with the square of the step, as for the booleans' volume)
  if (round) c = add(c, mul(moment(refineRound(tris, circles, 1), c), (4 / 3) * Math.sign(drawn) * Math.abs(det3(m)) / s.volume));
  const min = s.bbox.min.slice(), max = s.bbox.max.slice();
  if (round) for (const q of circles) {
    const u = norm(cross(Math.abs(q.axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], q.axis)), w = cross(q.axis, u);
    const at = apply(m, q.c), U = applyDir(m, u), W = applyDir(m, w);
    for (let i = 0; i < 3; i++) {
      const reach = q.r * Math.hypot(U[i], W[i]);
      if (at[i] - reach < min[i] - ROUNDING) min[i] = at[i] - reach;
      if (at[i] + reach > max[i] + ROUNDING) max[i] = at[i] + reach;
    }
  }
  return { centre: apply(m, c), box: { min, max }, asDrawn: s.curve && !round };
}

export function solidProps(doc, iids) {
  const want = new Set(iids), out = [];
  if (!want.size) return out;   // before doc.model3d: that builds the 3D faces a big file left waiting (0.11 PERF.9)
  const model = doc.model3d, k = model.k;
  for (const s of solidsOf(model)) {
    if (!want.has(s.iid)) continue;
    const inst = model.root.insts.get(s.iid), d = model.def(inst.def), group = d.insts.size > 0;
    const p = { name: s.name, layer: inst.tag || M3D_LAYER, volume: null, curve: s.curve, group, centroid: null, bbox: null, asDrawn: false };
    let centre = null, box = s.bbox;
    if (s.closed && !group) {
      p.volume = s.volume / k ** 3;
      ({ centre, box, asDrawn: p.asDrawn } = centreAndBox(s, d, inst.m));
    }
    if (box) {
      const noise = Math.max(...box.max.map((x, i) => x - box.min[i])) * 1e-9;   // 0 comes out as 1e-17 after a sum
      const units = (v) => v.map((x) => (Math.abs(x) <= noise ? 0 : x / k));
      p.bbox = { min: units(box.min), max: units(box.max) };
      if (centre) p.centroid = units(centre);
    }
    out.push(p);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Words

/** A volume as the making commands write it, without the noise past its 13th digit; a small one has four digits of its own, not 0.0001. */
const volumeNum = (v) => (v > 0 && v < 0.1 ? String(Number(v.toPrecision(4))) : num(Number(v.toPrecision(13))));
const cubic = (key, v) => t(key, { n: Number(volumeNum(v)), v: volumeNum(v) });
const volumeWords = (p) => (p.volume === null ? t(p.group ? 'massprop.solid.group' : 'massprop.solid.open')
  : cubic(p.curve ? 'cmd3d.volume.curve' : 'massprop.solid.flat', p.volume));
const centroidWords = ([x, y, z], len) => t('massprop.solid.centroid', { x: len(x), y: len(y), z: len(z) });

/** The lines under a solid: where its centre and its box are. */
function placeLines(p, len) {
  const out = [];
  if (p.centroid) out.push(centroidWords(p.centroid, len));
  if (p.bbox) {
    const [a, b] = [p.bbox.min.map(len), p.bbox.max.map(len)];
    out.push(t('massprop.solid.bounds', { x0: a[0], x1: b[0], y0: a[1], y1: b[1], z0: a[2], z1: b[2] }));
  }
  if (p.asDrawn) out.push(t('massprop.solid.as_drawn'));
  return out.map((l) => '  ' + l);
}

export function solidReport(doc, iids) {
  const all = solidProps(doc, iids), out = [];
  if (!all.length) return out;
  out.push(t('massprop.solid.title'));
  for (const p of all) out.push(t('massprop.solid', { name: p.name }), '  ' + (p.volume === null ? volumeWords(p) : t('massprop.solid.volume', { vol: volumeWords(p) })), ...placeLines(p, num));
  const whole = all.filter((p) => p.centroid);
  if (whole.length > 1) {
    const v = whole.reduce((sum, p) => sum + p.volume, 0);
    out.push(t('massprop.solid.together', { n: whole.length, vol: cubic('cmd3d.volume', v) }));
    out.push('  ' + centroidWords([0, 1, 2].map((i) => whole.reduce((sum, p) => sum + p.volume * p.centroid[i], 0) / v), num));
  }
  return out;
}

export function solidList(doc, iids, len) {
  return solidProps(doc, iids).flatMap((p) => [t('cmd.list.line', { type: t('massprop.solid', { name: p.name }), layer: p.layer, what: volumeWords(p) }), ...placeLines(p, len)]);
}
