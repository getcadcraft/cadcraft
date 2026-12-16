/* SPDX-License-Identifier: Apache-2.0 */
/**
 * walls-tools.js — the wall tool's recipes in CadCraft plan walls (0.9 WT.2, WT.3, WT.4, WT.7; session walls-plan-09). The recipes
 * are lib/walls (dev/walls/: draw, cut, modify, hold — one copy, never forked); this file is the thin adapter: it turns the pointer's
 * points into plan millimetres, asks the recipe, and writes the answer as walls in one undo step. The join record (FX.59) and the
 * Hold block's keeping run inside the wall hook (walls-cmd.js wallHook), so every command here only changes walls.
 *
 * CadCraft plan walls are straight, so an arc or tangent arc is drawn as chords of at most 15 degrees (lib/walls draw.js chordsOf)
 * that join like any other corner. Where CadCraft has a drawing tool of the same name the gesture is the same:
 *   WALLRECT (WR)    like RECTANG: two corners             WALLROT       three points: first side, then how far out the other side goes
 *   WALLPOLY (WP)    like POLYGON: sides, centre, I/C, radius      WALLARC (WARC)  centre, start, end (option Direction)
 *   WALLTAN          pick a wall's end, then the arc's end         WALLPICK      pick a line (option Chain: the connected lines)
 *   WALLTRACE        click inside a closed area of lines and walls
 *   WALLSPLIT (WS)   like BREAK at a point (Gap, Free ends, Crossing wall)      WALLDELSEG   like BREAK between two points
 *   WALLSPLITGAP     the same split, asking the gap first
 *   WALLREJOIN       two parts of one wall make one again
 *   WALLJOIN (WJ)    two walls run to where their lines meet: a corner, or a T (FX.530)
 *   WALLDIM          type a dimension's value: the wall at its far end moves square, the other end holds
 *   WALLOFFSET       like OFFSET (distance or Through, Copy)    WALLSTRETCH   like STRETCH with a window
 *   WALLHOLD / WALLHOLDDIM / WALLGRID / WALLUNHOLD / WALLHOLDS   the Hold block (align and lock, lock a distance, lock to a grid line)
 *   WALLDISJOIN      pick a wall near an end: Disallow join / Allow join at that end (FX.70)
 *   WALLJOINSTYLE    click a corner: mitre, butt, square off; Through switches which wall runs through (WT.5)
 */
import { t } from './i18n.js';
import { commandRegistry, lookup } from './commands.js';
import { isWall, model, canonical, withWallData, wallOutline } from './plan2d/walls.js';
import { sizes, NEW_BLOCK, editableWalls, solvedChange } from './walls-cmd.js';
import { unitsToMm, squareRows, squareMove } from './walls-joins.js';
import { floorOf } from './floors.js';
import { storable } from './walls-hold.js';
import { gridLines } from './gridmove.js';
import * as D from './walls/draw.js';
import { flatten } from './walls/straight.js';
import * as C from './walls/cut.js';
import * as M from './walls/modify.js';
import { distanceTo } from './walls/hold.js';
import { cornerEnds, nextStyle } from './walls/joinstyle.js';
import { wallsAtPoint, crossingWall } from './walls-snap.js';   // 0.10.1 (#1973)
import { DSRC } from './dims-assoc.js';

const opt = (key, label) => ({ key, label, en: label });
const def = commandRegistry.add;
const TOL_MM = 1;

const P = (p, k) => [p.x * k, p.y * k];
const U = (p, k) => ({ x: p[0] / k, y: p[1] / k });
const said = (c, err) => { if (err && err.key) { c.print(t(err.key)); return true; } throw err; };
const guard = (c, fn) => { try { return fn(); } catch (err) { said(c, err); return undefined; } };
const wallsOf = (c) => editableWalls(c.doc).map(model).filter(Boolean);
/** Rows for lib/walls/square.js and the Hold block: plan mm, the stored joins, the floor. */
const rowsOf = (c, k) => { const cur = new Map(wallsOf(c).map((w) => [w.id, w])), fl = new Map(editableWalls(c.doc).map((e) => [e.id, floorOf(c.doc, e) ?? ''])); return squareRows(cur, fl, null, k); };
/** A wall model as the lib's wall: plan mm, with the wall's own openings. */
const libWall = (w, k) => ({ guid: w.g || 'x' + w.id, a: P(w.a, k), b: P(w.b, k), t: w.t * k, bulge: 0, joinOff: { a: /a/.test(w.jo || ''), b: /b/.test(w.jo || '') } });
const joString = (off) => (off?.a && off?.b ? 'ab' : off?.a ? 'a' : off?.b ? 'b' : '');

/** A wall near a point (within its half thickness plus `reach` units), the nearest. */
function wallAt(c, p, reach = 0) {
  let best = null, bd = Infinity;
  for (const e of editableWalls(c.doc)) {
    const w = model(e), L = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
    if (L < 1e-12) continue;
    const u = { x: (w.b.x - w.a.x) / L, y: (w.b.y - w.a.y) / L }, s = (p.x - w.a.x) * u.x + (p.y - w.a.y) * u.y, off = Math.abs(-(p.x - w.a.x) * u.y + (p.y - w.a.y) * u.x);
    if (s < -reach || s > L + reach || off > w.t / 2 + reach) continue;
    if (off < bd) { bd = off; best = { e, w }; }
  }
  return best;
}
async function pickWall(c, prompt) {
  const pick = await c.entity(prompt);
  if (!pick) return null;
  const e = c.doc.get(pick.id);
  if (!isWall(e) || !c.doc.editable(e)) { c.print(t('plan2d.tool.notwall')); return null; }
  return { e, w: model(e), point: pick.point || null };
}

// ---------------------------------------------------------------------------- writing walls

/** A path (plan mm) → walls: arcs become chords, the placement (justify + offset) applied, one undo step. */
function drawPath(c, path, label) {
  const S = sizes(c), k = unitsToMm(c.doc);
  const flat = flatten(path);
  const d = ((S.just === 'l' ? -S.t / 2 : S.just === 'r' ? S.t / 2 : 0) + (S.off || 0)) * k;
  const shifted = D.offsetPath(flat, d);
  const segs = D.segsOf(shifted);
  if (!segs.length) return 0;
  c.doc.change(label, () => { for (const s of segs) c.doc.add(newOne(c, U(s.a, k), U(s.b, k), S)); });
  return segs.length;
}
const newOne = (c, a, b, S) => withWallData({ type: 'insert', layer: c.doc.current.layer, color: c.doc.current.color, ...c.doc.currentStyle(), block: NEW_BLOCK, x: a.x, y: a.y, rot: 0, sx: 1, sy: 1 },
  { v: 1, a: [0, 0], b: [b.x - a.x, b.y - a.y], t: S.t, f: S.fill, ops: [], ...(S.join === false ? { jo: 'ab' } : {}), ...(S.just === 'l' || S.just === 'r' ? { lj: S.just } : {}) });
const previewPath = (c, path, S, k) => {
  const out = [];
  guard(c, () => {
    const segs = D.segsOf(D.offsetPath(flatten(path), (((S.just === 'l' ? -S.t / 2 : S.just === 'r' ? S.t / 2 : 0) + (S.off || 0))) * k));
    segs.forEach((s, i) => out.push(...wallOutline({ id: -1 - i, a: U(s.a, k), b: U(s.b, k), t: S.t, f: '', ops: [] })));
  });
  return out;
};
/** A new wall made from an old one's settings (a split's second part, an offset copy): no id, no joins, a new block. */
function cloneWall(e, w, a, b, ops, jo) {
  const base = canonical(e, { ...w, a, b, ops, g: '', jn: [], jo: jo ?? w.jo, h: [] });
  return { ...base, block: NEW_BLOCK };
}

// ---------------------------------------------------------------------------- WT.2 draw

def('WALLRECT', ['WR'], async (c) => {
  const S = sizes(c), k = unitsToMm(c.doc);
  const a = await c.point(t('cmd.area.first'), { options: [{ key: '3P', label: t('sfill.opt.rect3'), en: '3Point' }] });   // PLAN2D.7: 3Point = WALLROT (first side, then the width)
  if (a.option === '3P') return lookup('WALLROT').fn(c);
  c.preview((cur) => previewPath(c, D.rectangle(P(a, k), P(cur, k)), S, k));
  const b = await c.point(t('cmd.rectang.specify_other_corner_point'), { base: a });
  c.preview(null);
  guard(c, () => drawPath(c, D.rectangle(P(a, k), P(b, k)), 'WALLRECT'));
}, { help: () => t('plan2d.tool.rect.help') });

def('WALLROT', [], async (c) => {
  const S = sizes(c), k = unitsToMm(c.doc);
  const p = await c.point(t('plan2d.tool.rot.first'));
  const q = await c.point(t('plan2d.tool.rot.second'), { base: p });
  c.preview((cur) => previewPath(c, D.rotatedRectangle(P(p, k), P(q, k), P(cur, k)), S, k));
  const r = await c.point(t('plan2d.tool.rot.third'), { base: q });
  c.preview(null);
  guard(c, () => drawPath(c, D.rotatedRectangle(P(p, k), P(q, k), P(r, k)), 'WALLROT'));
}, { help: () => t('plan2d.tool.rot.help') });

def('WALLPOLY', ['WP'], async (c) => {
  const S = sizes(c), k = unitsToMm(c.doc);
  const n = Math.round(await c.number(t('cmd.polygon.enter_number_sides'), { default: c.engine.lastWallSides || 6 }));
  if (!(n >= 3 && n <= 64)) { c.print(t('walls.err.sides')); return; }
  c.engine.lastWallSides = n;
  const centre = await c.point(t('cmd.polygon.specify_center_polygon'));
  const kw = await c.keyword(t('cmd.mea.option'), { options: [opt('I', t('cmd.polygon.inscribed_circle')), opt('C', t('cmd.polygon.circumscribed_about_circle'))], default: c.engine.lastPolyMode || 'I' });
  const mode = (kw && kw.option) || (typeof kw === 'string' ? kw : 'I');
  c.engine.lastPolyMode = mode;   // as POLYGON: the next polygon offers the same option
  const fit = mode === 'C' ? 'circumscribed' : 'inscribed';
  c.preview((cur) => previewPath(c, D.polygon(P(centre, k), P(cur, k), n, { fit, level: true }), S, k));
  const p = await c.point(t('cmd.circle.specify_radius_circle'), { base: centre, radial: true });   // 0.10.1 (#1971): a typed radius, as POLYGON takes it
  c.preview(null);
  guard(c, () => drawPath(c, D.polygon(P(centre, k), P(p, k), n, { fit, level: true }), 'WALLPOLY'));
}, { help: () => t('plan2d.tool.poly.help') });

def('WALLARC', ['WARC'], async (c) => {
  const S = sizes(c), k = unitsToMm(c.doc);
  const centre = await c.point(t('plan2d.tool.arc.centre'));
  const s = await c.point(t('plan2d.tool.arc.start'), { base: centre });
  let ccw = null;
  for (;;) {
    c.preview((cur) => previewPath(c, D.arcByCentre(P(centre, k), P(s, k), P(cur, k), { ccw }), S, k));
    const e = await c.point(t('plan2d.tool.arc.end'), { base: centre, options: [opt('D', t('plan2d.tool.arc.direction'))] });
    if (e.option === 'D') { ccw = ccw === null ? true : ccw ? false : null; continue; }
    c.preview(null);
    guard(c, () => drawPath(c, D.arcByCentre(P(centre, k), P(s, k), P(e, k), { ccw }), 'WALLARC'));
    return;
  }
}, { help: () => t('plan2d.tool.arc.help') });

def('WALLTAN', [], async (c) => {
  const S = sizes(c), k = unitsToMm(c.doc);
  const pick = await pickWall(c, t('plan2d.tool.tan.pick'));
  if (!pick) return;
  const w = pick.w, near = (q) => Math.hypot(q.x - pick.point.x, q.y - pick.point.y);
  const atB = near(w.b) <= near(w.a), from = atB ? w.b : w.a, back = atB ? w.a : w.b;
  const dir = D.endTangent({ a: P(back, k), b: P(from, k), bulge: 0 });
  c.preview((cur) => previewPath(c, D.tangentArc(P(from, k), dir, P(cur, k)), S, k));
  const e = await c.point(t('plan2d.tool.tan.end'), { base: from });
  c.preview(null);
  guard(c, () => drawPath(c, D.tangentArc(P(from, k), dir, P(e, k)), 'WALLTAN'));
}, { help: () => t('plan2d.tool.tan.help') });

/** The straight sides of lines and polylines in the drawing (and, with `walls`, the walls' centre lines) as the lib's lines, in mm. */
function linesIn(c, k, walls = false) {
  const out = [];
  for (const e of c.doc.space.values()) {
    if (!c.doc.visible(e)) continue;
    if (e.type === 'line') out.push({ a: [e.x1 * k, e.y1 * k], b: [e.x2 * k, e.y2 * k], bulge: 0, id: e.id });
    else if (e.type === 'poly' && Array.isArray(e.pts)) {
      const n = e.pts.length, m = e.closed ? n : n - 1;
      for (let i = 0; i < m; i++) { const p = e.pts[i], q = e.pts[(i + 1) % n]; out.push({ a: [p.x * k, p.y * k], b: [q.x * k, q.y * k], bulge: p.b || 0, id: e.id }); }
    } else if (walls && isWall(e)) { const w = model(e); if (w) out.push({ a: P(w.a, k), b: P(w.b, k), bulge: 0, id: e.id }); }
  }
  return out;
}

def('WALLPICK', [], async (c) => {
  const k = unitsToMm(c.doc), lines = linesIn(c, k);
  const pick = await c.entity(t('plan2d.tool.pick.pick'));
  if (!pick) return;
  const mine = lines.filter((l) => l.id === pick.id);
  if (!mine.length) { c.print(t('plan2d.tool.pick.none')); return; }
  const at = pick.point ? P(pick.point, k) : mine[0].a;
  const i = lines.indexOf(mine[D.lineAt(mine, at, Infinity) ?? 0]);
  const kw = await c.keyword(t('plan2d.tool.pick.chain'), { options: [opt('Y', t('plan2d.tool.yes')), opt('N', t('plan2d.tool.no'))], default: 'Y' });
  const chain = !((kw && kw.option) === 'N' || kw === 'N');
  const path = guard(c, () => (chain ? D.chainFrom(lines, i, { tol: TOL_MM }) : { points: [lines[i].a, lines[i].b], bulges: [lines[i].bulge || 0], closed: false }));
  if (path) guard(c, () => drawPath(c, path, 'WALLPICK'));
}, { help: () => t('plan2d.tool.pick.help') });

def('WALLTRACE', [], async (c) => {
  const k = unitsToMm(c.doc), lines = linesIn(c, k, true);
  const p = await c.point(t('plan2d.tool.trace.point'));
  const path = guard(c, () => D.outlineAround(lines, P(p, k), { tol: TOL_MM }));
  if (path) guard(c, () => drawPath(c, path, 'WALLTRACE'));
}, { help: () => t('plan2d.tool.trace.help') });

// ---------------------------------------------------------------------------- WT.4 cut

/** The wall's openings as the lib's: { guid: index, offset, width } in mm from a. */
const openingsOf = (w, k) => w.ops.map((o, i) => ({ guid: i, offset: (o.at - o.w / 2) * k, width: o.w * k }));

/** Cut a wall: parts [{ a, b, keep, joinOff }] in mm; the part marked keep updates the wall (it keeps its id and its joins), the others are new walls. */
function writeParts(c, e, w, k, parts, cut, label) {
  const ops = C.openingsAfter(openingsOf(w, k), cut), wl = libWall(w, k);
  const stayOps = ops.stay.map((i) => w.ops[i]);
  const movedOps = ops.move.map((m) => ({ ...w.ops[m.guid], at: m.offset / k + w.ops[m.guid].w / 2 }));
  const opsFor = (p) => (Math.hypot(p.a[0] - wl.a[0], p.a[1] - wl.a[1]) < 1e-6 ? stayOps : movedOps);   // the part that starts where the wall did keeps the doors before the cut
  const keepPart = parts.find((p) => p.keep) || parts[0];
  solvedChange(c.doc, label, () => {
    c.doc.update(e.id, canonical(e, { ...w, a: U(keepPart.a, k), b: U(keepPart.b, k), ops: opsFor(keepPart), jo: joString(keepPart.joinOff) }));
    for (const p of parts) if (p !== keepPart) c.doc.add(cloneWall(e, w, U(p.a, k), U(p.b, k), opsFor(p), joString(p.joinOff)));
  });
}

/** WALLSPLIT, and WALLSPLITGAP (the same cut, asking the gap first: the toolbar's "Split with gap", walls-plan-10). */
async function splitWall(c, withGap) {
  const S = sizes(c), k = unitsToMm(c.doc);
  let gap = 0;
  if (withGap) {
    const g = await c.distance(t('plan2d.tool.split.gapq'), { default: c.engine.lastWallGap ?? S.t });
    if (!(g > 0)) return;
    gap = g; c.engine.lastWallGap = g;
  }
  const pick = await pickWall(c, t('plan2d.tool.split.pick'));
  if (!pick) return;
  for (;;) {
    const p = await c.point(t('plan2d.tool.split.point', { free: t(S.splitFree ? 'plan2d.tool.free.on' : 'plan2d.tool.free.off') }), { options: [opt('C', t('plan2d.tool.split.cross')), opt('G', t('plan2d.tool.split.gap')), opt('F', t('plan2d.tool.split.free'))] });
    if (!p) return;
    if (p.option === 'G') { const g = await c.distance(t('plan2d.tool.split.gapq'), { default: gap }); if (g >= 0) gap = g; continue; }
    if (p.option === 'F') { S.splitFree = !S.splitFree; continue; }
    const wl = libWall(pick.w, k);
    let s;
    if (p.option === 'C') {
      const other = await pickWall(c, t('plan2d.tool.split.crosspick'));
      if (!other) return;
      s = C.crossingAt(wl, libWall(other.w, k));
      if (s === null) { c.print(t('plan2d.tool.split.nocross')); continue; }
    } else s = C.station(wl, P(p, k)).s;
    const r = guard(c, () => {
      const res = C.splitAt(wl, s, { gap: gap * k, free: S.splitFree });
      const through = C.openingsAfter(openingsOf(pick.w, k), res.cut).cut;
      if (through.length) { c.print(t('plan2d.tool.split.door')); return null; }
      return res;
    });
    if (!r) return;
    writeParts(c, pick.e, pick.w, k, r.parts, r.cut, 'WALLSPLIT');
    return;
  }
}
def('WALLSPLIT', ['WS'], (c) => splitWall(c, false), { help: () => t('plan2d.tool.split.help') });
def('WALLSPLITGAP', [], (c) => splitWall(c, true), { help: () => t('plan2d.tool.splitgap.help') });

def('WALLDELSEG', [], async (c) => {
  const k = unitsToMm(c.doc);
  const pick = await pickWall(c, t('plan2d.tool.delseg.pick'));
  if (!pick) return;
  const wl = libWall(pick.w, k);
  const p1 = await c.point(t('plan2d.tool.delseg.first'));
  const p2 = await c.point(t('plan2d.tool.delseg.second'), { base: p1 });
  const r = guard(c, () => C.deleteSegment(wl, C.station(wl, P(p1, k)).s, C.station(wl, P(p2, k)).s));
  if (r) writeParts(c, pick.e, pick.w, k, r.parts, r.cut, 'WALLDELSEG');
}, { help: () => t('plan2d.tool.delseg.help') });

def('WALLREJOIN', [], async (c) => {
  const k = unitsToMm(c.doc);
  const p1 = await pickWall(c, t('plan2d.tool.rejoin.first'));
  if (!p1) return;
  const p2 = await pickWall(c, t('plan2d.tool.rejoin.second'));
  if (!p2) return;
  const r = C.canRejoin(libWall(p1.w, k), libWall(p2.w, k), { tol: TOL_MM });
  if (!r) { c.print(t('plan2d.tool.rejoin.no')); return; }
  const a = U(r.a, k), b = U(r.b, k), L = Math.hypot(b.x - a.x, b.y - a.y) || 1, u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L };
  const along = (w, o) => { const ctr = { x: w.a.x + (w.b.x - w.a.x) / (Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) || 1) * o.at, y: w.a.y + (w.b.y - w.a.y) / (Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) || 1) * o.at }; return (ctr.x - a.x) * u.x + (ctr.y - a.y) * u.y; };
  const ops = [...p1.w.ops.map((o) => ({ ...o, at: along(p1.w, o) })), ...p2.w.ops.map((o) => ({ ...o, at: along(p2.w, o) }))];
  solvedChange(c.doc, 'WALLREJOIN', () => {
    c.doc.update(p1.e.id, canonical(p1.e, { ...p1.w, a, b, ops, jo: '' }));
    c.doc.remove(p2.e.id);
  });
}, { help: () => t('plan2d.tool.rejoin.help') });

// FX.530 (Imtaar 2026-11-24: "I drew two walls. I want to join them … with Grips and Tracking. Is there any command?"): WALLJOIN, FILLET with
// radius 0 for walls. Click two walls on the parts to keep: both run to where their centre lines meet (corner), or one ends on the other's centre
// line when the meeting point is well inside it (T). The join hook then makes the corner as for any two walls that meet; a "Disallow join"
// on a moved end is taken off. Doors and windows keep their place in the drawing; a change that would push one off a wall is refused.
def('WALLJOIN', ['WJ'], async (c) => {
  const k = unitsToMm(c.doc);
  for (;;) {
    const p1 = await pickWall(c, t('plan2d.tool.join.first'));
    if (!p1) return;
    const p2 = await pickWall(c, t('plan2d.tool.join.second'));
    if (!p2) return;
    if (p1.e.id === p2.e.id) { c.print(t('plan2d.tool.join.same')); continue; }
    const W1 = libWall(p1.w, k), W2 = libWall(p2.w, k);
    W1.guid = 'w1'; W2.guid = 'w2';
    const j = guard(c, () => M.cornerJoin(W1, W2, p1.point ? P(p1.point, k) : null, p2.point ? P(p2.point, k) : null));
    if (!j) continue;
    const byG = { w1: p1, w2: p2 }, writes = [];
    let blocked = false;
    for (const m of j.moved) {
      const h = byG[m.guid], pl = j.plan.get(m.guid);
      const a = U(pl.a, k), b = U(pl.b, k), L = Math.hypot(b.x - a.x, b.y - a.y), shift = m.shift / k;
      const ops = h.w.ops.map((o) => ({ ...o, at: o.at - shift }));
      if (ops.some((o) => o.at - o.w / 2 < -1e-9 || o.at + o.w / 2 > L + 1e-9)) { blocked = true; break; }
      const jo = (h.w.jo || '').replace(m.end, '');
      writes.push(() => c.doc.update(h.e.id, canonical(h.e, { ...h.w, a, b, ops, jo })));
    }
    if (blocked) { c.print(t('plan2d.tool.join.opening')); continue; }
    solvedChange(c.doc, 'WALLJOIN', () => { for (const w of writes) w(); });
    c.print(t(j.kind === 'T' ? 'plan2d.tool.join.tee' : 'plan2d.tool.join.corner'));
    return;
  }
}, { help: () => t('plan2d.tool.join.help') });

// ---------------------------------------------------------------------------- WT.3 set and modify

/** Apply a plan (Map guid → { a, b } in mm) to the drawing's walls, one undo step. → how many walls moved. */
function applyPlan(c, plan, k, label) {
  const byG = new Map(editableWalls(c.doc).map((e) => { const w = model(e); return [w.g || 'x' + w.id, { e, w }]; }));
  let n = 0;
  solvedChange(c.doc, label, () => {
    for (const [g, p] of plan) {
      const h = byG.get(g);
      if (!h) continue;
      const a = U(p.a, k), b = U(p.b, k);
      if (Math.hypot(a.x - h.w.a.x, a.y - h.w.a.y) < 1e-9 && Math.hypot(b.x - h.w.b.x, b.y - h.w.b.y) < 1e-9) continue;
      c.doc.update(h.e.id, canonical(h.e, { ...h.w, a, b })); n++;
    }
  });
  return n;
}

/**
 * FX (suggestion #2322, Imtaar 2026-11-29: "Doors and windows … can be moved with grip but not precisely. I want that doors and windows could be
 * moved with Edit by dimension"): a dimension end on a door or window of a wall that runs along the dimension. The end counts when it lies at
 * one of the opening's jambs or its centre (along the wall) and no farther from the wall's centre line than half the wall plus the opening's
 * width, so a point snapped on the open door leaf counts too. → { e, w, i, s } (the opening's index and the station matched: -1 start jamb,
 * 0 centre, 1 end jamb) or null; the nearest wall wins.
 */
export function openingAtDimEnd(walls, p, dir, reach) {
  let best = null, bd = Infinity;
  for (const h of walls) {
    const w = h.w;
    if (!w || !w.ops?.length) continue;
    const L = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
    if (L < 1e-12) continue;
    const u = { x: (w.b.x - w.a.x) / L, y: (w.b.y - w.a.y) / L };
    if (Math.abs(u.x * dir.x + u.y * dir.y) < 1 - 1e-6) continue;   // only a wall running along the dimension: its openings slide along it
    const q = { x: p.x - w.a.x, y: p.y - w.a.y }, st = q.x * u.x + q.y * u.y, off = Math.abs(-q.x * u.y + q.y * u.x);
    w.ops.forEach((o, i) => {
      if (off > w.t / 2 + o.w + reach) return;
      for (const s of [-1, 0, 1]) {
        const dd = Math.abs(st - (o.at + s * o.w / 2));
        if (dd <= reach && off < bd) { bd = off; best = { e: h.e, w, i, s }; }
      }
    });
  }
  return best;
}

/** Slide one opening along its wall so the dimension end on it moves `shift` (drawing units) along `dir`. → the new ops, or a refusal key. */
export function slideOpening(w, i, dir, shift) {
  const L = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) || 1, u = { x: (w.b.x - w.a.x) / L, y: (w.b.y - w.a.y) / L };
  const o = w.ops[i], at = o.at + shift * (u.x * dir.x + u.y * dir.y);
  if (at - o.w / 2 < -1e-9 || at + o.w / 2 > L + 1e-9) return 'plan2d.tool.dim.opoff';
  for (let n = 0; n < w.ops.length; n++) if (n !== i && Math.abs(w.ops[n].at - at) < (w.ops[n].w + o.w) / 2 - 1e-9) return 'plan2d.tool.dim.opover';
  const ops = w.ops.slice();
  ops[i] = { ...o, at };
  return ops;
}

def('WALLDIM', [], async (c) => {
  const k = unitsToMm(c.doc);
  const pick = await c.entity(t('plan2d.tool.dim.pick'));
  if (!pick) return;
  const d = c.doc.get(pick.id);
  if (!d || d.type !== 'dim' || !['linear', 'aligned'].includes(d.kind)) { c.print(t('plan2d.tool.dim.notdim')); return; }
  const dx = d.p2.x - d.p1.x, dy = d.p2.y - d.p1.y;
  const e = d.kind === 'aligned' ? (() => { const L = Math.hypot(dx, dy) || 1; return { x: dx / L, y: dy / L }; })() : { x: Math.cos(d.rot || 0), y: Math.sin(d.rot || 0) };
  const sgn = Math.sign(dx * e.x + dy * e.y) || 1, value = Math.abs(dx * e.x + dy * e.y);
  // 0.10.1 (#1973): a point on a centre line at a corner or a T is inside two walls: take the one this dimension can move (not the one
  // running along it), and for the first end a different wall from the second
  const reach = 1e-9 + 1 / k, all = editableWalls(c.doc).map((x) => ({ e: x, w: model(x) }));
  const at = (p, skip = null) => { const hit = crossingWall(wallsAtPoint(all.map((x) => x.w), p, reach), e, skip); return hit ? all.find((x) => x.w.id === hit.w.id) : null; };
  // #2322: an end on a door or window (and no wall crossing the dimension there) moves that opening along its wall instead
  const c2 = at(d.p2), o2 = c2 ? null : openingAtDimEnd(all, d.p2, e, reach);
  const c1 = at(d.p1, c2 ? c2.w.id : null), o1 = c1 ? null : openingAtDimEnd(all, d.p1, e, reach);
  if (o1 || o2) {
    const far = !!o2;   // the far end's opening moves when there is one, as a wall at the far end would; else the first end's
    const op = far ? o2 : o1, other = far ? (c1 || o1 || wallAt(c, d.p1, reach)) : (c2 || wallAt(c, d.p2, reach));
    if (!other) { c.print(t('plan2d.tool.dim.walls')); return; }
    if (o1 && o2 && o1.e.id === o2.e.id && o1.i === o2.i) { c.print(t('plan2d.tool.dim.sameop')); return; }   // its own width: not a move
    const typed = await c.distance(t('plan2d.tool.dim.value', { v: c.engine?.fmtDistance ? c.engine.fmtDistance(value) : Math.round(value * 1e4) / 1e4 }), { default: value });
    if (!(typed > 0)) return;
    const dir = { x: e.x * sgn * (far ? 1 : -1), y: e.y * sgn * (far ? 1 : -1) }, shift = typed - value;   // away from the end that holds
    const ops = slideOpening(op.w, op.i, dir, shift);
    if (typeof ops === 'string') { c.print(t(ops)); return; }
    const key = far ? 'p2' : 'p1', was = d[key];
    solvedChange(c.doc, 'WALLDIM', () => {
      c.doc.update(op.e.id, canonical(op.e, { ...op.w, ops }));
      // the dimension's end goes with the opening, so it reads the value typed. A tie to the opening's own wall (its centre line, which
      // did not move) would pull the point back, so that tie ends; a tie to anything else is left to its tie.
      const now = c.doc.get(d.id), tie = now?.assoc?.[key], tok = op.e.xd?.[DSRC]?.[0]?.[1];
      const ownTie = !!tie && tok !== undefined && String(tie.t) === String(tok);
      if (now && (!tie || ownTie) && Math.hypot(now[key].x - was.x, now[key].y - was.y) < 1e-9) {
        const next = { ...now, [key]: { x: was.x + dir.x * shift, y: was.y + dir.y * shift } };
        if (ownTie) { const a = { ...now.assoc }; delete a[key]; if (Object.keys(a).length) next.assoc = a; else delete next.assoc; }
        delete next.block;
        c.doc.update(d.id, next);
      }
    });
    return;
  }
  const w2 = c2 || wallAt(c, d.p2, reach), w1 = (w2 && at(d.p1, w2.w.id)) || wallAt(c, d.p1, reach);
  if (!w1 || !w2 || w1.w.id === w2.w.id) { c.print(t('plan2d.tool.dim.walls')); return; }
  const typed = await c.distance(t('plan2d.tool.dim.value', { v: c.engine?.fmtDistance ? c.engine.fmtDistance(value) : Math.round(value * 1e4) / 1e4 }), { default: value });
  if (!(typed > 0)) return;
  const move = guard(c, () => M.dimensionMove({ a: P(d.p1, k), b: [d.p1.x * k + e.x * sgn * value * k, d.p1.y * k + e.y * sgn * value * k], value: value * k }, typed * k, libWall(w2.w, k)));
  if (move === null || move === undefined) { c.print(t('plan2d.tool.dim.along')); return; }
  const plan = guard(c, () => squareMove(rowsOf(c, k), w2.w.g, move));
  if (!plan) return;
  applyPlan(c, plan, k, 'WALLDIM');
  // 0.10.1 (#1973): the dimension's far point goes with its wall, so the dimension reads the value typed (a wall carries no feature a
  // dimension can be tied to; one tied by DIMREASSOCIATE to something else at that end is left to its tie)
  const now = c.doc.get(d.id);
  if (now && !now.assoc?.p2 && Math.hypot(now.p2.x - d.p2.x, now.p2.y - d.p2.y) < 1e-9) {
    const L = Math.hypot(w2.w.b.x - w2.w.a.x, w2.w.b.y - w2.w.a.y) || 1, n = { x: -(w2.w.b.y - w2.w.a.y) / L, y: (w2.w.b.x - w2.w.a.x) / L };
    const next = { ...now, p2: { x: d.p2.x + n.x * move / k, y: d.p2.y + n.y * move / k } };
    delete next.block;   // its imported picture no longer fits: drawn again from its points (as geom.js txEntity does)
    c.doc.change('WALLDIM', () => c.doc.update(d.id, next));
  }
}, { help: () => t('plan2d.tool.dim.help') });

def('WALLOFFSET', ['WO'], async (c) => {
  // FX.847: asked in the order OFFSET asks it: distance or Through, Copy, then (for each wall) the wall ONCE and the side.
  // The distance and the copy choice are remembered for the session; Enter or Esc at the wall question ends the command.
  const k = unitsToMm(c.doc);
  const last = c.engine.lastWallOffset;
  const d = await c.distance(t('plan2d.tool.offset.dist'), { options: [opt('T', 'Through')], default: Number.isFinite(last) && last > 0 ? last : 'Through' });
  if (d === null || d === undefined) return;
  const through = d === 'Through' || d?.option === 'T';
  if (!through && !(d > 0)) return;
  const dist = through ? null : d;
  c.engine.lastWallOffset = through ? 'Through' : d;
  const ck = await c.keyword(t('plan2d.tool.offset.copy'), { options: [opt('Y', t('opt.yes')), opt('N', t('opt.no'))], default: c.engine.lastWallCopy ? 'Y' : 'N' });
  if (ck === null || ck === undefined) return;
  const cv = String((typeof ck === 'string' ? ck : ck?.option) || '').toUpperCase();
  const copy = cv === 'Y' || cv === 'YES';
  c.engine.lastWallCopy = copy;
  for (;;) {
    const w = await pickWall(c, t('plan2d.tool.offset.q.wall'));
    if (!w) return;
    const p = await c.point(t('plan2d.tool.offset.q.side'));
    if (!p) return;
    const wl = libWall(w.w, k), moveMm = M.offsetDistance(wl, P(p, k), dist === null ? null : dist * k);
    if (moveMm === null || !Number.isFinite(moveMm) || Math.abs(moveMm) < 1e-6) continue;
    if (copy) {
      const n = (() => { const L = Math.hypot(wl.b[0] - wl.a[0], wl.b[1] - wl.a[1]) || 1; return [-(wl.b[1] - wl.a[1]) / L, (wl.b[0] - wl.a[0]) / L]; })();
      const sh = (q) => [q[0] + n[0] * moveMm, q[1] + n[1] * moveMm];
      c.doc.change('WALLOFFSET', () => c.doc.add(cloneWall(w.e, w.w, U(sh(wl.a), k), U(sh(wl.b), k), w.w.ops, w.w.jo)));
    } else { const plan = guard(c, () => squareMove(rowsOf(c, k), wl.guid, moveMm)); if (plan) applyPlan(c, plan, k, 'WALLOFFSET'); }
  }
}, { help: () => t('plan2d.tool.offset.help') });

def('WALLSTRETCH', [], async (c) => {
  const k = unitsToMm(c.doc);
  const p1 = await c.point(t('plan2d.tool.stretch.first'));
  c.preview((cur) => [{ type: 'poly', closed: true, pts: [{ x: p1.x, y: p1.y, b: 0 }, { x: cur.x, y: p1.y, b: 0 }, { x: cur.x, y: cur.y, b: 0 }, { x: p1.x, y: cur.y, b: 0 }] }]);
  const p2 = await c.point(t('plan2d.tool.stretch.second'), { base: p1 });
  c.preview(null);
  const box = { minX: Math.min(p1.x, p2.x) * k, maxX: Math.max(p1.x, p2.x) * k, minY: Math.min(p1.y, p2.y) * k, maxY: Math.max(p1.y, p2.y) * k };
  const base = await c.point(t('plan2d.tool.stretch.base'));
  const to = await c.point(t('plan2d.tool.stretch.to'), { base });
  const plan = guard(c, () => M.boxStretch(rowsOf(c, k), box, [(to.x - base.x) * k, (to.y - base.y) * k]));
  if (!plan || !plan.size) { c.print(t('plan2d.tool.stretch.none')); return; }
  applyPlan(c, plan, k, 'WALLSTRETCH');
}, { help: () => t('plan2d.tool.stretch.help') });

// ---------------------------------------------------------------------------- the Hold block, WT.3 and WT.7

const holdId = () => 'h' + Math.random().toString(36).slice(2, 10);
function addHold(c, pick, hold) {
  const { e, w } = pick;
  c.doc.change('WALLHOLD', () => c.doc.update(e.id, canonical(e, { ...w, g: w.g || undefined, h: [...(w.h || []), storable(hold)] })));
}
/** Walls without an id yet get one on the next edit (walls-cmd.js); a lock needs it now, so a lock on an older drawing first waits for that edit. */
const needId = (c, w) => { if (w.g) return true; c.print(t('plan2d.tool.hold.noid')); return false; };

/** Make sure every wall has an id and its joins (an older drawing): one no-change edit through the hook. */
function adoptNow(c) {
  const list = editableWalls(c.doc);
  if (!list.length || list.every((e) => model(e)?.g)) return;
  const e = list.find((x) => !model(x)?.g) || list[0];
  c.doc.change('WALLJOINS', () => c.doc.update(e.id, { ...e }));
}
def('WALLJOINS', [], async (c) => { adoptNow(c); c.print(t('plan2d.tool.joins.done', { n: wallsOf(c).length })); }, { help: () => t('plan2d.tool.joins.help') });

/**
 * WALLDISJOIN (0.9 FX.70, walls-plan-10): Disallow join / Allow join at one end of a wall, as a command and a button (Properties has the
 * two switches). Pick the wall near the end: that end's switch flips. Disallowed, the end makes no join and keeps none (it is capped and
 * nothing follows it); allowed again, it joins what it touches at once. The switch is stored on the wall (`jo`) and stays with that end.
 */
def('WALLDISJOIN', [], async (c) => {
  adoptNow(c);
  const pick = await pickWall(c, t('plan2d.tool.disjoin.pick'));
  if (!pick) return;
  const e = c.doc.get(pick.e.id), w = model(e), at = pick.point || w.a;
  const end = Math.hypot(at.x - w.a.x, at.y - w.a.y) <= Math.hypot(at.x - w.b.x, at.y - w.b.y) ? 'a' : 'b';
  const has = new Set((w.jo || '').split('')), off = !has.has(end);
  if (off) has.add(end); else has.delete(end);
  c.doc.change('WALLDISJOIN', () => c.doc.update(e.id, canonical(e, { ...w, jo: ['a', 'b'].filter((x) => has.has(x)).join('') })));
  c.print(t(off ? 'plan2d.tool.disjoin.off' : 'plan2d.tool.disjoin.on', { end: t(end === 'a' ? 'plan2d.tool.disjoin.start' : 'plan2d.tool.disjoin.end') }));
}, { help: () => t('plan2d.tool.disjoin.help') });

/**
 * WALLJOINSTYLE (0.9 WT.5, walls-plan-10): the join style of a corner. Click a corner where two walls meet end to end: mitre → butt → square
 * off → mitre (lib/walls/joinstyle.js nextStyle; the cut of the ends is its cornerEnds, in plan2d/walls.js geometry()). T (Through) switches
 * which of the two walls runs through at the corner clicked last. One run of the command is one undo step. A T join has no choice (the wall whose side
 * is met runs through) and a corner of three or more walls stays mitre: both are said, nothing changes.
 */
function cornerNear(c, p) {
  let best = null, bd = Infinity;
  const walls = wallsOf(c);
  for (const w of walls) for (const end of ['a', 'b']) {
    const d = Math.hypot(w[end].x - p.x, w[end].y - p.y);
    if (d <= Math.max(w.t * 2, 1e-9) && d < bd) { bd = d; best = { w, end }; }
  }
  if (!best) return { err: 'plan2d.tool.joinstyle.none' };
  const { w, end } = best, pos = end === 'a' ? 'start' : 'end', here = (w.jn || []).filter((r) => r.me === pos);
  if (here.some((r) => r.ot === 'mid')) return { err: 'plan2d.tool.joinstyle.t' };
  if (!here.length) return { err: 'plan2d.tool.joinstyle.none' };
  if (here.length > 1) return { err: 'plan2d.tool.joinstyle.many' };
  const o = walls.find((x) => x.g === here[0].o);
  if (!o) return { err: 'plan2d.tool.joinstyle.none' };
  const oend = here[0].ot === 'start' ? 'a' : 'b';
  if ((o.jn || []).filter((r) => r.me === here[0].ot).length !== 1) return { err: 'plan2d.tool.joinstyle.many' };
  return { w, end, o, oend, rec: here[0] };
}
/** Would the shared rules make this style at this corner (or fall back to mitre: walls in line, a very sharp corner)? */
function styleFits(k, n, style, through) {
  const D = (w, end) => { const far = end === 'a' ? w.b : w.a, L = Math.hypot(far.x - w[end].x, far.y - w[end].y) || 1; return { p: P(w[end], k), d: [(far.x - w[end].x) / L, (far.y - w[end].y) / L], h: w.t * k / 2 }; };
  return cornerEnds(D(n.w, n.end), D(n.o, n.oend), { style, through: through ? 'a' : 'b' }).style === style;
}
function writeCorner(c, n, st, th) {
  const e = editableWalls(c.doc).find((x) => x.id === n.w.id), w = model(e);
  // this wall's record says; the hook mirrors it onto the other wall in the same undo step
  c.doc.change('WALLJOINSTYLE', () => c.doc.update(e.id, canonical(e, { ...w, jn: w.jn.map((r) => (r.o === n.rec.o && r.me === n.rec.me && r.ot === n.rec.ot ? { o: r.o, me: r.me, ot: r.ot, k: r.k, ...(st ? { st, th: th ? 1 : 0 } : {}) } : r)) })));
}
def('WALLJOINSTYLE', [], async (c) => {
  adoptNow(c);
  const k = unitsToMm(c.doc);
  let last = null;
  for (;;) {
    const p = await c.point(t('plan2d.tool.joinstyle.pick'), { options: [opt('T', t('plan2d.tool.joinstyle.through'))], none: true });
    if (!p) return;
    if (p.option === 'T') {
      const n = last && cornerNear(c, last);
      if (!n || n.err) { c.print(t('plan2d.tool.joinstyle.first')); continue; }
      if (!n.rec.st) { c.print(t('plan2d.tool.joinstyle.mitrethrough')); continue; }
      writeCorner(c, n, n.rec.st, !n.rec.th);
      c.print(t('plan2d.tool.joinstyle.switched'));
      continue;
    }
    if (p.option) continue;
    const n = cornerNear(c, p);
    if (n.err) { c.print(t(n.err)); continue; }
    last = { x: n.w[n.end].x, y: n.w[n.end].y };
    const now = n.rec.st || 'mitre', th = n.rec.st ? !!n.rec.th : n.w.g < n.o.g;   // a new style: the record's first wall (by id) runs through, as BimCraft
    let next = nextStyle(now);
    if (next !== 'mitre' && !styleFits(k, n, next, th)) {
      if (now === 'mitre') { c.print(t('plan2d.tool.joinstyle.sharp')); continue; }
      next = 'mitre';
    }
    writeCorner(c, n, next === 'mitre' ? '' : next, th);
    c.print(t('plan2d.tool.joinstyle.now', { style: t('plan2d.joinstyle.' + next) }));
  }
}, { help: () => t('plan2d.tool.joinstyle.help') });

def('WALLHOLD', [], async (c) => {
  const k = unitsToMm(c.doc);
  adoptNow(c);
  const a = await pickWall(c, t('plan2d.tool.hold.subject'));
  if (!a || !needId(c, a.w)) return;
  const b = await pickWall(c, t('plan2d.tool.hold.target'));
  if (!b || !needId(c, b.w)) return;
  const kw = await c.keyword(t('plan2d.tool.hold.mode'), { options: [opt('A', t('plan2d.tool.hold.align')), opt('K', t('plan2d.tool.hold.current'))], default: 'A' });
  const align = !((kw && kw.option) === 'K' || kw === 'K');
  const la = libWall(a.w, k), lb = libWall(b.w, k);
  const line = (r) => { const L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]) || 1; return { p: r.a, u: [(r.b[0] - r.a[0]) / L, (r.b[1] - r.a[1]) / L] }; };
  const dist = distanceTo(line(la), line(lb));
  if (dist === null) { c.print(t('plan2d.tool.hold.parallel')); return; }
  addHold(c, a, { id: holdId(), kind: 'line', ref: 'center', to: { wall: b.w.g, ref: 'center' }, off: align ? 0 : dist });
  if (align) {
    // align first: the wall moves square onto the other wall's line, its joined walls following; the lock then holds it there
    const fresh = wallsOf(c).find((w) => w.g === a.w.g);
    if (fresh) { const plan = guard(c, () => squareMove(rowsOf(c, k), fresh.g, -dist * (line(la).u[0] * line(lb).u[0] + line(la).u[1] * line(lb).u[1]))); if (plan) applyPlan(c, plan, k, 'WALLHOLD'); }
  }
  c.print(t('plan2d.tool.hold.done'));
}, { help: () => t('plan2d.tool.hold.help') });

def('WALLHOLDDIM', [], async (c) => {
  const k = unitsToMm(c.doc);
  adoptNow(c);
  const a = await pickWall(c, t('plan2d.tool.holddim.first'));
  if (!a || !needId(c, a.w)) return;
  const b = await pickWall(c, t('plan2d.tool.holddim.second'));
  if (!b || !needId(c, b.w)) return;
  const la = libWall(a.w, k), lb = libWall(b.w, k);
  const u = (r) => { const L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]) || 1; return [(r.b[0] - r.a[0]) / L, (r.b[1] - r.a[1]) / L]; };
  const ub = u(lb), ua = u(la);
  if (Math.abs(ua[0] * ub[1] - ua[1] * ub[0]) > 0.01) { c.print(t('plan2d.tool.hold.parallel')); return; }
  const m = [(la.a[0] + la.b[0]) / 2 - lb.a[0], (la.a[1] + la.b[1]) / 2 - lb.a[1]], value = Math.abs(m[0] * -ub[1] + m[1] * ub[0]);
  addHold(c, b, { id: holdId(), kind: 'dim', dim: a.w.g + '|' + b.w.g, value });
  c.print(t('plan2d.tool.holddim.done', { v: (c.engine?.fmtDistance ? c.engine.fmtDistance(value / k) : Math.round(value / k * 1e4) / 1e4) }));
}, { help: () => t('plan2d.tool.holddim.help') });

def('WALLGRID', [], async (c) => {
  const k = unitsToMm(c.doc);
  adoptNow(c);
  const a = await pickWall(c, t('plan2d.tool.grid.wall'));
  if (!a || !needId(c, a.w)) return;
  const g = await c.entity(t('plan2d.tool.grid.line'));
  if (!g) return;
  const line = gridLines(c.doc).find((l) => l.id === g.id);
  if (!line) { c.print(t('plan2d.tool.grid.notgrid')); return; }
  if (!line.tag) { c.print(t('plan2d.tool.grid.notag')); return; }
  const kw = await c.keyword(t('plan2d.tool.grid.mode'), { options: [opt('A', t('plan2d.tool.grid.along')), opt('E', t('plan2d.tool.grid.end'))], default: 'A' });
  const along = !((kw && kw.option) === 'E' || kw === 'E');
  if (along) {
    const la = libWall(a.w, k), L = Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y) || 1;
    const cr = ((la.b[0] - la.a[0]) * (line.b.y - line.a.y) - (la.b[1] - la.a[1]) * (line.b.x - line.a.x)) / (Math.hypot(la.b[0] - la.a[0], la.b[1] - la.a[1]) * L);
    if (Math.abs(cr) > 0.01) { c.print(t('plan2d.tool.grid.notalong')); return; }
    const off = ((la.a[0] - line.a.x * k) * -(line.b.y - line.a.y) / L + (la.a[1] - line.a.y * k) * (line.b.x - line.a.x) / L);
    addHold(c, a, { id: holdId(), kind: 'line', ref: 'center', to: { grid: line.tag }, off: Math.abs(off) <= 0.5 ? 0 : off });   // on the line, or at the distance it stands from it (walls-plan-10: it used to be pulled onto the line at the next change)
  } else {
    const near = (q) => Math.hypot(q.x - (g.point?.x ?? q.x), q.y - (g.point?.y ?? q.y));
    const end = near(a.w.a) <= near(a.w.b) ? 'a' : 'b';
    addHold(c, a, { id: holdId(), kind: 'end', end, to: { grid: line.tag } });
  }
  c.print(t('plan2d.tool.grid.done', { tag: line.tag }));
}, { help: () => t('plan2d.tool.grid.help') });

def('WALLUNHOLD', [], async (c) => {
  adoptNow(c);
  const a = await pickWall(c, t('plan2d.tool.unhold.pick'));
  if (!a) return;
  const g = a.w.g;
  let n = 0;
  c.doc.change('WALLUNHOLD', () => {
    for (const e of editableWalls(c.doc)) {
      const w = model(e), keep = (w.h || []).filter((h) => !(w.g === g || h.to?.wall === g));
      if (keep.length !== (w.h || []).length) { n += (w.h || []).length - keep.length; c.doc.update(e.id, canonical(e, { ...w, h: keep })); }
    }
  });
  c.print(t('plan2d.tool.unhold.done', { n }));
}, { help: () => t('plan2d.tool.unhold.help') });

def('WALLHOLDS', [], async (c) => {
  const list = wallsOf(c).flatMap((w) => (w.h || []).map((h) => ({ w, h })));
  if (!list.length) { c.print(t('plan2d.tool.holds.none')); return; }
  const k = unitsToMm(c.doc);
  for (const { w, h } of list) {
    c.print(h.kind === 'dim' ? t('plan2d.tool.holds.dim', { id: w.id, v: (c.engine?.fmtDistance ? c.engine.fmtDistance(h.value / k) : Math.round(h.value / k * 1e4) / 1e4) })
      : h.kind === 'end' ? t('plan2d.tool.holds.end', { id: w.id, end: h.end, tag: h.to.grid })
        : h.to?.grid !== undefined ? t('plan2d.tool.holds.grid', { id: w.id, tag: h.to.grid })
          : t('plan2d.tool.holds.line', { id: w.id, off: (c.engine?.fmtDistance ? c.engine.fmtDistance((h.off || 0) / k) : Math.round((h.off || 0) / k * 1e4) / 1e4) }));
  }
}, { help: () => t('plan2d.tool.holds.help') });

export const installWallTools = () => {};
