/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Dome generator's adapter for CadCraft (copied from tools/dome/src/dome/hosts/cadcraft.js by tools/dome/sync.mjs). 0.11 DOME.2.
 *
 * The plan and the section are drawn as real CAD entities on DOME-* layers (circles, arcs, closed polylines, lines, text, linear dimensions), so
 * the drawing saves, plots and goes out as DXF / DWG like anything drawn by hand. One drawing is one undo step. The entities are plain: they do
 * not follow the dome if you change it — draw again ("Remove the dome drawing" first). Nothing is drawn in 3D here; the IFC file from the panel
 * is the building model. Millimetres are converted to the drawing's own units.
 *
 * 0.12 DOME.7 (hosts-finish): CadCraft's 3D tab holds real solids (doc.model3d, ModelCraft's kernel, metres, Z up), so "Draw in 3D" puts the dome there: one
 * group, one body per part (footing, slab, wall, shell, foam, floors, bars, doors and windows) as faces from lib/tess.js (kept under 20,000 triangles so the
 * undo snapshots stay light), tagged DOME-3D (the 3D model's layer: hide it by its tag), one undo step with the drawing's own history, replaced when drawn again,
 * moved to the position typed in the panel. The 3D kernel is loaded from the app only when the button is pressed (`import('../../m3d/model.js')`).
 *
 * 0.12 DOME.13 (hosts2): every entity of the plan and section carries the add-on's own data (`api.data`, CCDATA xdata kept in the file and by copy and move: { dome: 1, job:
 * 'dome|<name>', p: where its anchor stood when drawn }), so "Keep in step" can redraw the 2D drawing (ONE undo step: the tagged entities of that dome out, the new ones in, at the
 * panel's insertion point plus however far a person moved the drawing by hand since) and Remove takes only tagged entities (objects a person added by hand on a DOME- layer stay).
 * A drawing made before the tag existed has none: Remove then falls back to the layer rule, and Keep in step leaves it alone.
 */
import { LAYERS, sheetEnts } from './lib/drawings.js';
import { tessElements } from './lib/tess.js';
import { keepInStep, say } from './lib/keepstep.js';

const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const mmPerUnit = (doc) => MM[String(doc && doc.meta && doc.meta.units || '').toLowerCase()] || 1;
/** Where an entity of the drawing stands (a point of it), for the entities the plan draws; null for a dimension. */
export function anchorOf(e) {
  if (e.type === 'line') return [e.x1, e.y1];
  if (e.type === 'poly') return e.pts && e.pts.length ? [e.pts[0].x, e.pts[0].y] : null;
  if (e.type === 'circle' || e.type === 'arc') return [e.cx, e.cy];
  if (e.type === 'text') return [e.x, e.y];
  return null;
}
const isMine = (e) => typeof e.layer === 'string' && e.layer.startsWith('DOME-');
export const TAG3D = 'DOME-3D', GROUP3D = 'Dome (3D)';
const TAU = 2 * Math.PI, turn = (a) => ((a % TAU) + TAU) % TAU;

/** The neutral entities of lib/drawings.js as CadCraft entities, scaled by k and moved to `at`. */
export function toCad(ents, { k = 1, at = [0, 0], dimStyle = {} } = {}) {
  const P = (p) => ({ x: at[0] + p[0] * k, y: at[1] + p[1] * k });
  return ents.map((e) => {
    if (e.type === 'line') { const a = P(e.a), b = P(e.b); return { type: 'line', layer: e.layer, x1: a.x, y1: a.y, x2: b.x, y2: b.y }; }
    if (e.type === 'poly') return { type: 'poly', layer: e.layer, pts: e.pts.map(P), closed: !!e.closed };
    if (e.type === 'circle') { const c = P(e.c); return { type: 'circle', layer: e.layer, cx: c.x, cy: c.y, r: e.r * k }; }
    if (e.type === 'arc') { const c = P(e.c); return { type: 'arc', layer: e.layer, cx: c.x, cy: c.y, r: e.r * k, a0: turn(e.a0), a1: turn(e.a1) }; }
    if (e.type === 'text') { const p = P(e.at); return { type: 'text', layer: e.layer, x: p.x, y: p.y, h: e.h * k, rot: 0, s: e.s, ha: e.ha || 'center', va: 'middle' }; }
    return { type: 'dim', kind: 'linear', layer: e.layer, color: null, p1: P(e.p1), p2: P(e.p2), loc: P(e.loc), rot: ((e.rot || 0) * Math.PI) / 180, text: '', st: { ...dimStyle } };
  });
}

/** Take every placement carrying the tag out of the 3D model root, with the definitions only they used. */
function drop3d(m) {
  const had = [...m.root.insts].filter(([, inst]) => inst.tag === TAG3D).map(([iid]) => iid);
  const seen = new Set();
  const dropTree = (id) => { if (seen.has(id)) return; seen.add(id); const d = m.defs.get(id); if (!d) return; for (const i of d.insts.values()) dropTree(i.def); m.defs.delete(id); };
  for (const iid of had) { const inst = m.root.insts.get(iid); m.root.insts.delete(iid); if (inst) dropTree(inst.def); }
  return had.length;
}

export function makeHost(api) {
  const t = api.t;
  const doc = () => api.doc;
  // 0.12 DOME.13: the add-on's own data on each drawn entity (api.data: kept in the file, follows copy and move)
  const canTag = () => !!(api.data && typeof api.data.set === 'function' && typeof api.data.get === 'function');
  const jobOf = (result) => 'dome|' + String((result.design && result.design.name) || 'Dome').slice(0, 60);
  const tagOf = (e) => { try { const v = canTag() ? api.data.get(e) : null; return v && v.dome === 1 ? v : null; } catch { return null; } };
  const drawnBy = (d, job = null) => d.all().filter((e) => { const v = tagOf(e); return v && (job === null || v.job === job); });
  async function drawPlan(result, { replace = false } = {}) {
    const d = doc(); if (!d) throw new Error(t('dome.cad.nodoc'));
    const k = 1 / mmPerUnit(d), cur = (d.current && d.current.dim) || {}, job = jobOf(result);
    let at = result.at || [0, 0];
    const old = replace ? drawnBy(d, job) : [];
    if (old.length) {   // a drawing a person moved by hand keeps its place: how far the anchor entity stands from where it was drawn
      const a = old.map((e) => ({ e, v: tagOf(e) })).find((x) => x.v && Array.isArray(x.v.p) && anchorOf(x.e));
      if (a) { const p = anchorOf(a.e); at = [at[0] + p[0] - a.v.p[0], at[1] + p[1] - a.v.p[1]]; }
    }
    const ents = toCad(sheetEnts(result, result.words || {}), { k, at, dimStyle: { ...cur, scale: (170 * k) / (cur.txt || 2.5) } });
    const anchorAt = ents.findIndex((e) => anchorOf(e));
    const tagged = canTag() ? ents.map((e, i) => api.data.set(e, { dome: 1, job, ...(i === anchorAt ? { p: anchorOf(e) } : {}) })) : ents;
    let n = 0;
    d.change(t(replace ? 'dome.cad.redraw.label' : 'dome.cad.draw.label'), () => {
      for (const [name, l] of Object.entries(LAYERS)) if (!d.layers.has(name)) d.addLayer({ name, ...l });
      for (const e of old) d.remove(e.id);
      for (const e of tagged) { d.add(e); n++; }
    });
    if (typeof api.redraw === 'function') api.redraw();
    return replace ? t('dome.cad.redrawn', { n, old: old.length }) : t('dome.cad.drawn', { n });
  }
  async function draw3d(result) {
    const d = doc(); if (!d) throw new Error(t('dome.cad.nodoc'));
    const m3 = d.model3d; if (!m3 || typeof m3.change !== 'function') throw new Error(t('dome.cad.no3d'));
    const { meshDef } = await import('../../m3d/model.js'), { translation } = await import('../../m3d/vec.js');
    const r = tessElements(result.built.elements, { maxTriangles: 20000, segments: 48 }), at = result.at || [0, 0], k = Number.isFinite(m3.k) ? m3.k : 0.001;
    let n = 0;
    m3.change(t('dome.cad.draw3d.label'), (m) => {
      drop3d(m);
      const top = m.newDef('group', t('dome.cad.group3d', { name: result.design.name || t('dome.name') }));
      for (const it of r.items) {
        const P = it.mesh.positions, I = it.mesh.indices, polys = [];
        for (let q = 0; q < I.length; q += 3) polys.push({ loops: [[0, 1, 2].map((c) => [P[3 * I[q + c]] / 1000, P[3 * I[q + c] + 1] / 1000, P[3 * I[q + c] + 2] / 1000])], color: it.color });
        const def = meshDef(m, polys, it.name, 'group');
        if (def && def.faces.size) { m.place(top, def.id, translation([0, 0, 0])); n++; } else if (def) m.defs.delete(def.id);
      }
      const iid = m.place(m.root, top.id, translation([at[0] * k, at[1] * k, 0]));
      m.root.insts.get(iid).tag = m.tag(TAG3D) ? m.tag(TAG3D).name : m.addTag(TAG3D);
    });
    if (typeof api.redraw === 'function') api.redraw();
    return t('dome.cad.drawn3d', { n, tri: r.triangles.toLocaleString('en-US') }) + (r.skipped.length ? ' ' + t('dome.mod.skipped') : '') + (r.thinned ? ' ' + t('dome.mod.thinned') : '');
  }
  // 0.12 DOME.11 "Keep in step": a dome already drawn in 3D (the DOME-3D group) is drawn again after later changes of the panel: ONE step of the drawing's own history, replacing the group
  const keeper = keepInStep({
    exists: () => { const d = doc(); const m3 = d && d.model3d; return !!(m3 && m3.root && [...m3.root.insts.values()].some((i) => i.tag === TAG3D)); },
    replace: draw3d,
    onDone: (msg) => { say(api, t('dome.keep.done', { what: msg })); },
    onError: (e) => { say(api, t('dome.keep.failed', { why: String((e && e.message) || e) })); },
  });
  // 0.12 DOME.13: and the plan and section (the entities this add-on tagged for this dome's name) are drawn again, ONE undo step, same debounce and rules
  const keeper2d = keepInStep({
    exists: (result) => { const d = doc(); return !!d && drawnBy(d, jobOf(result)).length > 0; },
    replace: (result) => drawPlan(result, { replace: true }),
    onDone: (msg) => { say(api, t('dome.keep.done', { what: msg })); },
    onError: (e) => { say(api, t('dome.keep.failed', { why: String((e && e.message) || e) })); },
  });
  return {
    id: 'cadcraft',
    notes: [t('dome.cad.note')],
    options: [{ id: 'keep', label: t('dome.keep.label'), title: t('dome.keep.helpcad') }],
    onResult: (result, info) => { const on = !!(result.hostOptions && result.hostOptions.keep); keeper.push(result, info, on); keeper2d.push(result, info, on); },
    actions: [
      { id: 'draw', label: t('dome.cad.draw'), async run(result) { keeper2d.mark(result); return drawPlan(result); } },
      { id: 'draw3d', label: t('dome.cad.draw3d'), async run(result) { keeper.mark(result); return draw3d(result); } },
      { id: 'remove3d', label: t('dome.cad.remove3d'), async run() {
        const d = doc(); if (!d) throw new Error(t('dome.cad.nodoc'));
        const m3 = d.model3d; if (!m3 || typeof m3.change !== 'function') throw new Error(t('dome.cad.no3d'));
        let n = 0;
        if (![...m3.root.insts.values()].some((i) => i.tag === TAG3D)) return t('dome.cad.none3d');
        m3.change(t('dome.cad.remove3d.label'), (m) => { n = drop3d(m); });
        if (typeof api.redraw === 'function') api.redraw();
        return t('dome.cad.removed3d', { n });
      } },
      { id: 'remove', label: t('dome.cad.remove'), async run() {
        const d = doc(); if (!d) throw new Error(t('dome.cad.nodoc'));
        // 0.12 DOME.13: by the add-on's own tag, so objects a person added by hand on a DOME- layer stay; a drawing made before the tag existed has none, and then the layer rule of before applies
        const tagged = drawnBy(d).map((e) => e.id), onLayer = d.all().filter(isMine).map((e) => e.id);
        const legacy = !tagged.length, mine = legacy ? onLayer : tagged;
        if (!mine.length) return t('dome.cad.none');
        d.change(t('dome.cad.remove.label'), () => { for (const id of mine) d.remove(id); });
        if (typeof api.redraw === 'function') api.redraw();
        const left = legacy ? 0 : onLayer.filter((id) => !mine.includes(id)).length;
        return t('dome.cad.removed', { n: mine.length }) + (legacy ? ' ' + t('dome.cad.removed.legacy') : '') + (left ? ' ' + t('dome.cad.removed.left', { n: left }) : '');
      } },
    ],
  };
}
