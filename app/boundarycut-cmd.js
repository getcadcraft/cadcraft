/* SPDX-License-Identifier: Apache-2.0 */
/**
 * boundarycut-cmd.js — BOUNDARYCUT (BCUT, 0.16): select objects, give a boundary (two corners, polygon points or a closed
 * object), keep the inside or the outside. The geometry is boundarycut.js. On the 3D tab the boundary is also pushed along the
 * view direction through the selected solids (the INTERSECT / SUBTRACT boolean of boolean3d.js, one solid at a time) and meshes.
 * Registers through commands.js's command registry when imported; commands3d.js hands in the 3D selection prompt (boundarycut.js hooks).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { entityBounds, validBounds } from './geom.js';
import { faceDrawing } from './ucs.js';
import { frameToWorld } from './ucs-face.js';
import { ident } from './m3d/vec.js';
import * as BC from './boundarycut.js';
import * as BF from './boundarycut-faces.js';
import { aciHex } from './doc.js';
import { loadReader, acisQuality, MESH_TYPES, SURFACE_TYPES } from './acis-plan.js';
import { apply, det3, mmul } from './m3d/vec.js';

const PREVIEW_MAX = 2000;

const opt = (key, label, en) => ({ key, label, en });

/** A picked point in world drawing units (the 3D tab with the UCS on a face answers in the face's own coordinates). */
function worldPoint(c, p, on3d) {
  const fr = on3d ? faceDrawing(c.doc) : null;
  if (!fr) return { x: p.x, y: p.y, z: p.z || 0 };
  const [x, y, z] = frameToWorld(fr, [p.x, p.y, 0]);
  return { x, y, z };
}

/** On a turned 3D view a picked point stands for its whole line of sight: taken along it down to the ground plane. */
function ground(p, d) {
  if (!d || Math.abs(d[2]) < 0.05) return { x: p.x, y: p.y };
  return { x: p.x - d[0] * p.z / d[2], y: p.y - d[1] * p.z / d[2] };
}

const boundaryError = (c, B) => { c.print(t('bcut.boundary.' + B.error)); return null; };

async function askBoundary(c, on3d, d) {
  const k = await c.keyword(t('bcut.boundary.ask'), { options: [opt('R', t('opt.rectangular'), 'Rectangular'), opt('P', t('opt.polygonal'), 'Polygonal'), opt('O', t('bcut.opt.object'), 'Object')], default: 'R' });
  const how = k?.option ?? k;
  if (!how) return null;
  const point = async (prompt, opts) => {
    const q = await c.point(prompt, opts);
    if (!q || q.option) return q;
    const w = worldPoint(c, q, on3d);
    return { ...ground(w, d), at: q };
  };
  if (how === 'O') {
    for (;;) {
      const pick = await c.entity(t('bcut.boundary.pick'));
      if (!pick) return null;
      const e = c.doc.get(pick.id);
      const B = BC.boundaryFromObject(e);
      if (!B.error) return { B, id: e.id };
      c.print(t(B.error === 'open' ? 'bcut.boundary.open' : 'bcut.boundary.' + B.error));
    }
  }
  if (how === 'R') {
    const a = await point(t('bcut.corner1'));
    if (!a || a.option) return null;
    c.preview((cur) => [{ type: 'poly', closed: true, pts: [{ x: a.x, y: a.y, b: 0 }, { x: cur.x, y: a.y, b: 0 }, { x: cur.x, y: cur.y, b: 0 }, { x: a.x, y: cur.y, b: 0 }] }]);
    const b = await point(t('bcut.corner2'), { base: a.at });
    c.preview(null);
    if (!b || b.option) return null;
    const B = BC.boundaryFromRect(a, b);
    return B.error ? boundaryError(c, B) : { B };
  }
  const pts = [];
  for (;;) {
    c.preview((cur) => (pts.length ? [{ type: 'poly', closed: pts.length > 1, pts: [...pts, cur].map((p) => ({ x: p.x, y: p.y, b: 0 })) }] : []));
    const q = await point(t(pts.length < 3 ? 'bcut.vertex' : 'bcut.vertex_or_enter'), { base: pts[pts.length - 1]?.at, none: pts.length >= 3, options: pts.length ? [opt('U', t('opt.undo'), 'Undo')] : [] });
    if (!q) break;
    if (q.option === 'U') { pts.pop(); continue; }
    if (q.option) break;
    pts.push(q);
  }
  c.preview(null);
  if (pts.length < 3) return null;
  const B = BC.boundaryFromPoints(pts);
  return B.error ? boundaryError(c, B) : { B };
}

/** An open group's faces (nested groups too) in world coordinates, with the edges' soft flags. */
function sheetFaces(m3, iid) {
  const faces = [], soft = [];
  const visit = (def, m, depth) => {
    if (!def || depth > 32) return;
    const P = (v) => apply(m, def.verts.get(v)), mirror = det3(m) < 0;
    for (const f of def.faces.values()) faces.push({ loops: f.loops.map((l) => (mirror ? [...l].reverse() : l).map(P)), ...(f.color ? { color: f.color } : {}) });
    for (const e of def.edges.values()) soft.push([P(e.a), P(e.b), !!e.soft]);
    for (const s of def.insts.values()) visit(m3.def(s.def), mmul(m, s.m), depth + 1);
  };
  const inst = m3.root.insts.get(iid);
  visit(m3.def(inst.def), inst.m, 0);
  return { faces, soft };
}

/** A face group of world faces placed in the model (in m3.change); edges that were there keep their look. → instance id */
function placeSheet(M3, m, faces, name, soft = []) {
  const def = M3.meshDef(m, faces, name, 'group');
  const key = (p) => p.map((x) => Math.round(x * 1e5)).join(',');
  const was = new Map(soft.map(([a, b, s]) => [[key(a), key(b)].sort().join('|'), s]));
  for (const e of def.edges.values()) {
    const s = was.get([key(def.verts.get(e.a)), key(def.verts.get(e.b))].sort().join('|'));
    if (s !== undefined) e.soft = s;
  }
  return m.place(m.root, def.id, ident());
}

/** What happens to each selected solid, mesh and face sheet: { iid, act: 'keep' | 'drop' | 'cut' | 'clip' | 'sheet' | 'none' | 'locked' }. */
async function plan3d(c, iids, B, d, keep) {
  const [{ solidTriangles }, { solidInfo }] = await Promise.all([import('./boolean3d.js'), import('./m3d/model.js')]);
  const m3 = c.doc.model3d, k = m3.k;
  const ring = BC.ringOf(B, 96).map((p) => [p.x * k, p.y * k, 0]);
  if (!BC.acrossView(ring, d)) { c.print(t('bcut.3d.edgeon')); return null; }
  const jobs = [];
  for (const iid of iids) {
    const inst = m3.root.insts.get(iid), def = inst && m3.def(inst.def);
    if (!def) continue;
    if (inst.locked) { jobs.push({ iid, act: 'locked' }); continue; }
    const closed = def.insts.size ? true : def.faces.size > 0 && solidInfo(def).closed;
    const mesh = def.kind === 'mesh' && def.faces.size > 0;
    const tris = solidTriangles(m3, iid);
    if (!tris.length) { jobs.push({ iid, act: 'none' }); continue; }   // edges only: nothing to cut
    if (!mesh && (def.insts.size ? !closedTree(m3, def, solidInfo) : !closed)) {
      const { faces, soft } = sheetFaces(m3, iid);
      const r = BF.cutFaces(faces, ring, d, keep);
      jobs.push({ iid, act: !r.faces.length ? 'drop' : r.clipped || r.removed ? 'sheet' : 'keep', r, soft, name: def.name });
      continue;
    }
    const rel = BC.prismRelation(tris, ring, d);
    const act = rel !== 'cross' ? (rel === keep ? 'keep' : 'drop') : closed ? 'cut' : 'clip';
    jobs.push({ iid, act, tris, name: def.name, mesh });
  }
  return { jobs, ring };
}

const closedTree = (m3, def, solidInfo, depth = 0) => depth < 32 && (!def.faces.size || solidInfo(def).closed)
  && [...def.insts.values()].every((s) => { const sub = m3.def(s.def); return !sub || closedTree(m3, sub, solidInfo, depth + 1); });

/**
 * The read-only objects of other programs (doc.solids: surfaces, bodies, 3D solids, polygon and polyface meshes). They cannot
 * be picked, so the boundary takes each visible one it crosses; with everything selected, the ones wholly on the far side go too.
 */
async function planKept(c, B, d, keep, everything) {
  const doc = c.doc, out = { jobs: [], locked: 0, unreadable: [] };
  const list = (doc.solids || []).filter((s) => { const l = doc.layers.get(s.layer); return !l || (l.on && !l.frozen); });
  if (!list.length) return out;
  const k = doc.model3d.k, ring = BC.ringOf(B, 96).map((p) => [p.x * k, p.y * k, 0]);
  if (!BC.acrossView(ring, d)) return out;
  const cc = list.some((s) => s.acis) ? await loadReader() : null;
  for (const s of list) {
    let tris, faces = null, closed = false;
    if (MESH_TYPES.has(s.type)) {
      faces = BF.meshItemFaces(s, k);
      tris = faces.flatMap(BF.faceTriangles);
      if (!tris.length) { out.unreadable.push(s.type); continue; }
    } else {
      let r = null;
      try { r = cc?.readAcis(s.acis, { quality: acisQuality() }); } catch { r = null; }
      // a body read only in part would lose faces when rebuilt: it stays as it is
      if (!r?.bodies?.length || r.notDrawn.length) { out.unreadable.push(r?.notDrawn?.length ? cc.notDrawnText(r.notDrawn) : s.type); continue; }
      tris = BF.acisTriangles(r.bodies, k);
      closed = !SURFACE_TYPES.has(s.type) && s.type !== 'REGION' && r.bodies.every((b) => b.closed);
      if (!tris.length) { out.unreadable.push(s.type); continue; }
    }
    const rel = BC.prismRelation(tris, ring, d);
    if (rel === keep || (rel !== 'cross' && !everything)) continue;
    if (doc.layers.get(s.layer)?.locked) { out.locked++; continue; }
    out.jobs.push({ s, act: rel !== 'cross' ? 'drop' : faces ? 'mesh' : closed ? 'solid' : 'surface', tris, faces });
  }
  out.ring = ring;
  return out;
}

/** A kept item's colour as a face paint (null: by layer). */
const paintOf = (col) => (typeof col === 'string' ? col.toLowerCase() : Number.isInteger(col) && col > 0 && col < 256 ? aciHex(col).toLowerCase() : null);

/** A curved surface arrives as many small facets: an edge between two that nearly continue each other is not drawn. */
function smooth(M3, def) {
  const at = new Map(), key = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  for (const f of def.faces.values()) {
    const n = M3.faceNormal(def, f), L = Math.hypot(n[0], n[1], n[2]) || 1;
    for (const l of f.loops) for (let i = 0; i < l.length; i++) { const k = key(l[i], l[(i + 1) % l.length]); (at.get(k) || at.set(k, []).get(k)).push([n[0] / L, n[1] / L, n[2] / L]); }
  }
  for (const e of def.edges.values()) {
    const [a, b, more] = at.get(key(e.a, e.b)) || [];
    if (a && b && !more && a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > Math.cos(Math.PI / 9)) e.soft = true;
  }
}

/** Cut the kept objects (inside the caller's doc.change): the replaced ones leave doc.solids. */
function runKept(c, lib, kept, d, keep, count, yes) {
  const doc = c.doc, m3 = doc.model3d, { M3 } = lib, gone = new Set();
  const nameOf = (s) => t('bcut.name.' + (MESH_TYPES.has(s.type) ? 'mesh' : SURFACE_TYPES.has(s.type) ? 'surface' : s.type === '3DSOLID' ? 'solid' : 'body'));
  const dress = (m, iid, s) => {
    const inst = m.root.insts.get(iid);
    if (s.layer && s.layer !== '0') inst.tag = (m.tag(s.layer) || (m.tags.push({ name: String(s.layer).slice(0, 80) }), m.tags[m.tags.length - 1])).name;
  };
  const make = (s, faces, curved = false) => {
    const paint = paintOf(s.color);
    let iid = null;
    m3.change('BOUNDARYCUT', (m) => { iid = placeSheet(M3, m, paint ? faces.map((f) => ({ ...f, color: paint })) : faces, m.uniqueName(nameOf(s))); dress(m, iid, s); if (curved) smooth(M3, m.def(m.root.insts.get(iid).def)); });
    return iid;
  };
  for (const j of kept.jobs) {
    if (j.act === 'drop') { gone.add(j.s); count.goneKept++; continue; }
    if (j.act === 'mesh') {
      const r = BF.cutFaces(j.faces, kept.ring, d, keep);
      if (r.faces.length) { make(j.s, r.faces); count.meshFaces++; } else count.goneKept++;
      gone.add(j.s);
      continue;
    }
    if (!yes) { count.chosen++; continue; }
    if (j.act === 'surface') {
      const tris = BC.clipTrisByPrism(j.tris, kept.ring, d, keep);
      if (tris.length) { make(j.s, tris.map((t) => ({ loops: [t] })), true); count.surfaceFaces++; } else count.goneKept++;
      gone.add(j.s);
      continue;
    }
    // a closed imported body: becomes a drawn solid, then cut through the boolean as one
    const iid = make(j.s, j.tris.map((t) => ({ loops: [t] })), true);
    let made = null;
    const r = cutSolid(c, lib, kept.ring, d, keep, iid, count, (id) => { made = id; });
    if (made !== null) m3.change('BOUNDARYCUT', (m) => smooth(M3, m.def(m.root.insts.get(made).def)));
    if (r === 'failed') { m3.change('BOUNDARYCUT', (m) => { m.root.insts.delete(iid); }); count.failed.push(nameOf(j.s)); continue; }
    if (r === 'cut') count.replaced++; else count.goneKept++;
    gone.add(j.s);
  }
  if (gone.size) doc.setSolids(doc.solids.filter((s) => !gone.has(s)));
}

/** The boundary's prism through one solid (INTERSECT / SUBTRACT). → 'cut' | 'gone' | 'failed' */
function cutSolid(c, lib, ring, d, keep, iid, count, done = null) {
  const { B3, M3, M } = lib, m3 = c.doc.model3d;
  const empties = new Set([t('cmd.bool.empty'), t('cmd.bool.empty.intersect')]);
  const drop = (id) => m3.change('BOUNDARYCUT', (m) => { m.root.insts.delete(id); });
  let size = 0;
  for (const p of [...ring, ...B3.solidTriangles(m3, iid).flat()]) size = Math.max(size, Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1], p[2] - ring[0][2]));
  const faces = BC.prismPolys(ring, d, size * 2 + 0.01);
  const old = m3.root.insts.get(iid);
  let prism = null;
  m3.change('BOUNDARYCUT', (m) => { const def = M3.meshDef(m, faces, m.uniqueName('Cut'), 'group'); prism = m.place(m.root, def.id, ident()); });
  try {
    const r = keep === 'in' ? B3.booleanSolids(M, m3, 'intersect', [iid, prism]) : B3.booleanSolids(M, m3, 'subtract', [iid], [prism]);
    m3.change('BOUNDARYCUT', (m) => { const { def: _d, m: _m, ...rest } = old; Object.assign(m.root.insts.get(r.iid), rest); });
    count.volume += r.volume;
    done?.(r.iid);
    return 'cut';
  } catch (err) {
    drop(prism);
    if (empties.has(err.message)) { drop(iid); return 'gone'; }
    return 'failed';
  }
}

async function load3d() {
  const [B3, M3] = await Promise.all([import('./boolean3d.js'), import('./m3d/model.js')]);
  return { B3, M3, M: await B3.manifold() };
}

/** Run the 3D jobs; inside the caller's doc.change, so the whole command is one undo step. */
function run3d(c, lib, { jobs, ring }, d, keep, count) {
  const { M3 } = lib, m3 = c.doc.model3d;
  const drop = (iid) => m3.change('BOUNDARYCUT', (m) => { m.root.insts.delete(iid); });
  const replace = (m, old, id, iid) => {
    const { def: _d, m: _m, ...rest } = old;
    Object.assign(m.root.insts.get(id), rest);
    m.root.insts.delete(iid);
  };
  const clip = (j) => {
    const tris = BC.clipTrisByPrism(j.tris, ring, d, keep);
    if (!tris.length) { drop(j.iid); count.gone3d++; return; }
    m3.change('BOUNDARYCUT', (m) => {
      const old = m.root.insts.get(j.iid), tmp = M3.meshDef(m, tris, m.uniqueName(j.name), 'group');
      const md = m.newMeshDef(M3.meshFromGeometry(tmp).mesh, j.name);
      m.defs.delete(tmp.id);
      replace(m, old, m.place(m.root, md.id, ident()), j.iid);
    });
    count.mesh++;
  };
  for (const j of jobs) {
    if (j.act === 'keep') continue;
    if (j.act === 'locked') { count.locked++; continue; }
    if (j.act === 'none') { count.nothing++; continue; }
    if (j.act === 'drop') { drop(j.iid); count.gone3d++; continue; }
    if (j.act === 'clip') { clip(j); continue; }
    if (j.act === 'sheet') {
      m3.change('BOUNDARYCUT', (m) => { const old = m.root.insts.get(j.iid); replace(m, old, placeSheet(M3, m, j.r.faces, j.name, j.soft), j.iid); });
      count.sheets++; count.faceCut += j.r.clipped; count.faceGone += j.r.removed;
      continue;
    }
    const r = cutSolid(c, lib, ring, d, keep, j.iid, count);
    if (r === 'cut') count.solids++;
    else if (r === 'gone') count.gone3d++;
    else if (j.mesh) clip(j);
    else count.failed.push(j.name);
  }
}

export async function boundaryCut(c) {
  const doc = c.doc, ws = c.host.ws3d, on3d = !!ws?.active;
  let ids = [], iids = [], picked = null;
  const { select3d } = BC.hooks;
  if (on3d && select3d && doc.model3d.root.insts.size) {
    if (ws.th.path.length) { ws.th.path = []; ws.th.sel = []; }
    ids = [...c.host.selection].filter((id) => doc.get(id) && doc.editable(doc.get(id)));
    if (!ids.length || ws.th.sel.length) {
      picked = await select3d(c, ws, t('bcut.what3d'));
      if (!picked) return;
      // ALL on the 3D tab means the whole drawing: its flat objects too
      if (picked === 'all' && !ids.length) ids = doc.all().filter((e) => doc.editable(e) && doc.visible(e)).map((e) => e.id);
    }
    iids = ws.th.sel.filter((s) => s.t === 'i').map((s) => s.id);
  } else {
    ids = [...((await c.select(t('bcut.select'))) || [])];
  }
  // a drawing whose only content is read-only objects of other programs: there is nothing to pick, and the command still applies
  if (!ids.length && !iids.length && !(doc.solids?.length && !doc.all().some((e) => doc.editable(e)))) { c.print(t('bcut.nothing_selected')); return; }
  c.host.setSelection(new Set(ids));
  const d = on3d ? ws.cam.axes().z.slice() : [0, 0, 1];
  const solidView = iids.length || (on3d && doc.solids?.length) ? d : null;
  const got = await askBoundary(c, on3d, solidView);
  c.preview(null);
  if (!got) return;
  const { B } = got;
  // a region goes as a whole: one picked loop brings its others
  const picks = new Set(ids), regions = new Set(ids.map((id) => BC.regionKey(doc.get(id))).filter(Boolean));
  if (regions.size) for (const e of doc.all()) if (regions.has(BC.regionKey(e))) picks.add(e.id);
  const list = () => [...picks].map((id) => doc.get(id)).filter((e) => e && e.id !== got.id && doc.editable(e));
  const plans = {};
  const planFor = (keep) => (plans[keep] ||= BC.planCut(list(), B, keep, doc.blocks));
  const sideAt = (p) => (BC.insideBoundary(B, p) ? 'in' : 'out');
  c.preview((cur) => planFor(sideAt(cur)).items.flatMap(({ r }) => r.gone || []).slice(0, PREVIEW_MAX));
  const p = await c.point(t('bcut.side'), { none: true, options: [opt('I', t('bcut.opt.inside'), 'Inside'), opt('O', t('bcut.opt.outside'), 'Outside')] });
  c.preview(null);
  c.host.setSelection(new Set());
  const keep = !p ? 'in' : p.option ? (p.option === 'O' ? 'out' : 'in') : sideAt(ground(worldPoint(c, p, on3d), solidView));
  const flat = planFor(keep);
  // what sits on locked layers and would have been cut: left alone, and said so
  const locked = doc.all().filter((e) => e.id !== got.id && doc.visible(e) && !doc.editable(e) && validBounds(entityBounds(e, doc.blocks)));
  const lockedPlan = BC.planCut(locked, B, keep, doc.blocks);
  const count = { solids: 0, mesh: 0, gone3d: 0, locked: lockedPlan.cut + lockedPlan.regions, volume: 0, nothing: 0, sheets: 0, faceCut: 0, faceGone: 0, meshFaces: 0, surfaceFaces: 0, replaced: 0, goneKept: 0, chosen: 0, failed: [] };
  const everything = doc.all().every((e) => e.id === got.id || !doc.visible(e) || !doc.editable(e) || picks.has(e.id))
    && (!on3d || [...doc.model3d.root.insts].every(([id, i]) => i.locked || iids.includes(id)) || !iids.length && !doc.model3d.root.insts.size);
  const kept = await planKept(c, B, d, keep, everything);
  // a shared (live) drawing does not pass changes to these objects on to the others: they are left alone there, and said so
  if (doc.liveHook && kept.jobs.length) { c.print(t('bcut.live', { n: kept.jobs.length })); kept.jobs = []; }
  let yes = true;
  const asked = kept.jobs.filter((j) => j.act === 'surface' || j.act === 'solid').length;
  if (asked) {
    const k = await c.keyword(t('bcut.ask_faces', { n: asked }), { options: [opt('Y', t('bcut.opt.yes'), 'Yes'), opt('S', t('bcut.opt.skip'), 'Skip')], default: everything ? 'Y' : 'S' });
    const answer = k?.option ?? k;
    if (!answer) return;
    yes = answer === 'Y';
  }
  let three = null, lib = null;
  if (iids.length) {
    three = await plan3d(c, iids, B, d, keep);
    if (!three) return;
  }
  if (three?.jobs.some((j) => j.act === 'cut') || (yes && kept.jobs.some((j) => j.act === 'solid'))) {
    try { lib = await load3d(); } catch (err) { c.print(t('cmd.bool.noload', { why: String(err?.message || err).slice(0, 120) })); return; }
  } else if (three || kept.jobs.length) lib = { M3: await import('./m3d/model.js') };
  doc.change('BOUNDARYCUT', () => {
    for (const { e, members, r } of flat.items) {
      if (!doc.get(e.id)) continue;
      if (members) {
        if (r.state === 'gone') for (const m of members) doc.remove(m.id);
        if (r.state !== 'cut') continue;
        // the first member's layer, colour and group name carry to every loop of the result
        r.loops.forEach((pts, i) => { const q = { ...e, pts }; delete q.id; if (members[i]) doc.update(members[i].id, { ...q, id: members[i].id }); else doc.add(q); });
        for (const m of members.slice(r.loops.length)) doc.remove(m.id);
        continue;
      }
      if (r.state === 'gone') { doc.remove(e.id); continue; }
      if (r.state !== 'cut') continue;
      r.pieces.forEach((piece, i) => { const q = { ...piece }; delete q.id; if (i === 0) doc.update(e.id, { ...q, id: e.id }); else doc.add(q); });
    }
    if (three) run3d(c, lib, three, d, keep, count);
    if (kept.jobs.length) runKept(c, lib, kept, d, keep, count, yes);
  });
  if (iids.length) ws.clearSel?.();
  count.locked += kept.locked;
  if (ids.length) c.print(t('bcut.done.' + keep, { cut: flat.cut, erased: flat.erased }));   // only solids picked: their own lines below say it
  if (flat.wholeKept || flat.wholeErased) c.print(t('bcut.whole', { kept: flat.wholeKept, erased: flat.wholeErased }));
  if (flat.untied) c.print(t('bcut.untied', { n: flat.untied }));
  if (count.solids) c.print(t('bcut.solids', { n: count.solids, v: String(Number((count.volume / doc.model3d.k ** 3).toPrecision(10))) }));
  if (count.mesh) c.print(t('bcut.mesh', { n: count.mesh }));
  if (count.gone3d) c.print(t('bcut.gone3d', { n: count.gone3d }));
  if (flat.regions) c.print(t('bcut.regions', { n: flat.regions }));
  if (count.sheets) c.print(t('bcut.sheets', { n: count.sheets, f: count.faceCut, g: count.faceGone }));
  if (count.meshFaces) c.print(t('bcut.mesh_faces', { n: count.meshFaces }));
  if (count.surfaceFaces) c.print(t('bcut.surface_faces', { n: count.surfaceFaces }));
  if (count.replaced) c.print(t('bcut.replaced', { n: count.replaced }));
  if (count.goneKept) c.print(t('bcut.gone_kept', { n: count.goneKept }));
  if (count.chosen) c.print(t('bcut.chosen', { n: count.chosen }));
  if (kept.unreadable.length) c.print(t('bcut.unreadable', { n: kept.unreadable.length, why: [...new Set(kept.unreadable)].join(', ') }));
  if (count.failed.length) c.print(t('bcut.failed', { n: count.failed.length, names: count.failed.join(', ') }));
  if (flat.skipped + count.nothing) c.print(t('bcut.skipped', { n: flat.skipped + count.nothing }));
  if (count.locked) c.print(t('bcut.locked', { n: count.locked }));
}

const def = commandRegistry.add;
def('BOUNDARYCUT', ['BCUT'], boundaryCut, { help: () => t('bcut.help') });
