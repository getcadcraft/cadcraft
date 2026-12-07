/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — rules and geometry only; the words a person sees are in geomclean-cmd.js and geomclean-ui.js. */
/**
 * geomclean.js — CLEANUP (MW.25): find, and repair on request, ends that almost meet and lines that are almost level, plumb,
 * parallel or square. DOM-free. Looking changes nothing: scanGeometry only reads; applyGeomClean is the one edit (one undo step).
 *
 *   scanGeometry(doc, ids|null, { gap, angle, kinds }) → { findings, notChecked, gap, angle, looked }
 *       finding { kind, ids, at:{x,y}, size, fix:{ choices:[name], def:name }, locked:bool, reason?, info }
 *       kinds   gap    two free ends closer than `gap` but not equal           choices mid | a | b (an end goes onto the other)
 *               short  an end that stops within `gap` of another object's body  choices extend
 *               over   an end that runs past another object by less than `gap`  choices trim
 *               level / plumb   a line (or straight polyline segment) within `angle` of 0° / 90° of the UCS, not exact
 *                              choices mid | a | b (turn about the middle, or hold that end)
 *               parallel / square   a line within `angle` of parallel / square to a line it shares an end with
 *   planGeomClean(doc, findings, picks) → { updates:[{id, entity}], fixed:[finding], skipped:[{ finding, reason }] }   nothing changed
 *   applyGeomClean(doc, plan, label) → number of objects changed       one undo step
 *   defaultTolerances(doc) → { gap, angle }   from the drawing's size and units; typed values win
 *
 * Never touched: exact differences (nothing to repair), gaps and angles larger than the tolerance, objects on locked layers
 * (the finding says "locked"), block contents and linked drawings (counted in notChecked), splines and ellipses (counted).
 * The ends are found through a grid (cell = the gap), never by comparing every pair.
 */
import { EPS, TAU, entityBounds, validBounds, distToEntity, extendEntity, trimEntity, arcRange } from './geom.js';
import { activeUcs } from './ucs.js';

export const KINDS = ['gap', 'short', 'over', 'level', 'plumb', 'parallel', 'square'];
export const MAX_ANGLE = 10;                  // degrees: a typed angle above this is held to it (a bigger turn is a design change)
const ANG_EPS = 1e-10;                         // radians: smaller than this is "exact"
const UNIT_MM = { mm: 1, cm: 10, m: 1000, km: 1e6, in: 25.4, inch: 25.4, inches: 25.4, ft: 304.8, feet: 304.8, foot: 304.8, yd: 914.4 };

/** The drawing's own size → { gap, angle (degrees) }. Half a percent of the extents, held between 0.01 mm and 2 mm where the units are known. */
export function defaultTolerances(doc) {
  const b = [];
  for (const e of doc.entities.values()) { const q = entityBounds(e, doc.blocks); if (validBounds(q)) b.push(q); }
  let w = 0, h = 0;
  if (b.length) { w = Math.max(...b.map((q) => q.maxX)) - Math.min(...b.map((q) => q.minX)); h = Math.max(...b.map((q) => q.maxY)) - Math.min(...b.map((q) => q.minY)); }
  const size = Math.hypot(w, h);
  let gap = size > 0 ? size * 0.005 : 0.01;
  const mm = UNIT_MM[String(doc.meta?.units || '').toLowerCase()];
  if (mm) gap = Math.min(Math.max(gap, 0.01 / mm), 2 / mm);
  return { gap, angle: 0.5 };
}

const hyp = Math.hypot;
const ends = (e) => {
  if (e.type === 'line') return [{ w: 's', x: e.x1, y: e.y1 }, { w: 'e', x: e.x2, y: e.y2 }];
  if (e.type === 'arc') { const [a0, a1] = arcRange(e.a0, e.a1); return [{ w: 's', x: e.cx + Math.cos(a0) * e.r, y: e.cy + Math.sin(a0) * e.r }, { w: 'e', x: e.cx + Math.cos(a1) * e.r, y: e.cy + Math.sin(a1) * e.r }]; }
  if (e.type === 'poly' && !e.closed && Array.isArray(e.pts) && e.pts.length >= 2) { const p = e.pts[0], q = e.pts[e.pts.length - 1]; return [{ w: 's', x: p.x, y: p.y }, { w: 'e', x: q.x, y: q.y }]; }
  return [];
};
function setEnd(e, w, x, y) {
  if (e.type === 'line') return w === 's' ? { ...e, x1: x, y1: y } : { ...e, x2: x, y2: y };
  if (e.type === 'arc') { const a = Math.atan2(y - e.cy, x - e.cx); return w === 's' ? { ...e, a0: a } : { ...e, a1: a }; }
  const pts = e.pts.map((p) => ({ ...p })), i = w === 's' ? 0 : pts.length - 1;
  pts[i].x = x; pts[i].y = y;
  return { ...e, pts };
}
const flat = (e) => (e.z1 || 0) === (e.z2 || 0);
/** The direction a line or polyline runs into its end `w` (unit vector), or null when that last piece is curved. */
function endDir(e, w) {
  let a, b;
  if (e.type === 'line') { [a, b] = w === 's' ? [{ x: e.x2, y: e.y2 }, { x: e.x1, y: e.y1 }] : [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }]; }
  else if (e.type === 'poly') {
    const n = e.pts.length;
    if (w === 's') { if (Math.abs(e.pts[0].b || 0) > 1e-12) return null; a = e.pts[1]; b = e.pts[0]; } else { if (Math.abs(e.pts[n - 2].b || 0) > 1e-12) return null; a = e.pts[n - 2]; b = e.pts[n - 1]; }
  } else return null;
  const l = hyp(b.x - a.x, b.y - a.y);
  return l > 0 ? { x: (b.x - a.x) / l, y: (b.y - a.y) / l, from: a } : null;
}
/** Where the straight run into end `p` of one object (direction d) meets the line through q with direction e: { x, y, t } (t = signed distance along d from p) or null. */
function crossAt(p, d, q, e) {
  const den = d.x * e.y - d.y * e.x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((q.x - p.x) * e.y - (q.y - p.y) * e.x) / den;
  return { x: p.x + d.x * t, y: p.y + d.y * t, t };
}

/** Straight segments: [{ id, i, ax, ay, bx, by }] of a line or a polyline (segments with a bulge are curved: left out). */
function segmentsOf(e) {
  if (e.type === 'line') return flat(e) ? [{ i: 0, ax: e.x1, ay: e.y1, bx: e.x2, by: e.y2 }] : [];
  if (e.type !== 'poly' || !Array.isArray(e.pts)) return [];
  const n = e.pts.length, out = [], last = e.closed ? n : n - 1;
  if (e.closed && n < 3) return out;
  for (let i = 0; i < last; i++) {
    const p = e.pts[i], q = e.pts[(i + 1) % n];
    if (Math.abs(p.b || 0) > 1e-12) continue;
    out.push({ i, ax: p.x, ay: p.y, bx: q.x, by: q.y });
  }
  return out;
}
const withSeg = (e, i, a, b) => {
  if (e.type === 'line') return { ...e, x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  const n = e.pts.length, pts = e.pts.map((p) => ({ ...p }));
  pts[i].x = a.x; pts[i].y = a.y; pts[(i + 1) % n].x = b.x; pts[(i + 1) % n].y = b.y;
  return { ...e, pts };
};

/** A grid of points: cell size `cs`; near(x, y, r) → entries within r (r ≤ cs). */
function pointGrid(items, cs) {
  const m = new Map(), key = (i, j) => i + ',' + j;
  for (const it of items) { const k = key(Math.floor(it.x / cs), Math.floor(it.y / cs)); (m.get(k) || m.set(k, []).get(k)).push(it); }
  return (x, y, r) => {
    const out = [], i0 = Math.floor((x - r) / cs), i1 = Math.floor((x + r) / cs), j0 = Math.floor((y - r) / cs), j1 = Math.floor((y + r) / cs);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = m.get(key(i, j)); if (c) for (const it of c) if (hyp(it.x - x, it.y - y) <= r) out.push(it); }
    return out;
  };
}
/** A grid of bounding boxes; a box that would cover too many cells is kept in a short list tried for every query. */
function boxGrid(items, cs) {
  const m = new Map(), big = [];
  for (const it of items) {
    const i0 = Math.floor(it.b.minX / cs), i1 = Math.floor(it.b.maxX / cs), j0 = Math.floor(it.b.minY / cs), j1 = Math.floor(it.b.maxY / cs);
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > 256) { big.push(it); continue; }
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = i + ',' + j; (m.get(k) || m.set(k, []).get(k)).push(it); }
  }
  return (x, y, r) => {
    const seen = new Set(), out = [], i0 = Math.floor((x - r) / cs), i1 = Math.floor((x + r) / cs), j0 = Math.floor((y - r) / cs), j1 = Math.floor((y + r) / cs);
    const take = (it) => { if (!seen.has(it)) { seen.add(it); if (x >= it.b.minX - r && x <= it.b.maxX + r && y >= it.b.minY - r && y <= it.b.maxY + r) out.push(it); } };
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = m.get(i + ',' + j); if (c) c.forEach(take); }
    big.forEach(take);
    return out;
  };
}

const lockedWhy = (doc, e) => (doc.lockedOnly(e) ? 'locked' : doc.editable(e) ? null : 'noedit');
const ucsAng = (doc) => activeUcs(doc)?.ang || 0;
/** Direction of the segment relative to the UCS, and its nearest quarter turn: { k, dev } (dev radians, +ve = counter-clockwise of the axis). */
function axisDev(ax, ay, bx, by, ua) {
  const th = Math.atan2(by - ay, bx - ax) - ua, k = Math.round(th / (Math.PI / 2));
  return { k, dev: th - k * (Math.PI / 2) };
}

export function scanGeometry(doc, ids = null, opts = {}) {
  const def = defaultTolerances(doc);
  const gap = Number.isFinite(opts.gap) && opts.gap > 0 ? opts.gap : def.gap;
  const angDeg = Number.isFinite(opts.angle) && opts.angle > 0 ? Math.min(opts.angle, MAX_ANGLE) : def.angle;
  const angle = angDeg * Math.PI / 180;
  const kinds = new Set(opts.kinds && opts.kinds.length ? opts.kinds : KINDS);
  const want = ids ? new Set(ids) : null;
  const notChecked = { splines: 0, ellipses: 0, blocks: 0, linked: 0 };
  const ents = [];                                   // the straight / arc / poly objects that can be looked at
  for (const e of doc.entities.values()) {
    if (!doc.visible(e)) continue;
    if (e.type === 'line' || e.type === 'arc' || e.type === 'poly') ents.push(e);
    else if (e.type === 'spline') notChecked.splines++;
    else if (e.type === 'ellipse') notChecked.ellipses++;
    else if (e.type === 'insert') { if (doc.blocks.get(e.block)?.xref) notChecked.linked++; else notChecked.blocks++; }
  }
  const inScope = (e) => !want || want.has(e.id);
  const findings = [];
  const mk = (kind, idList, at, size, choices, def, info) => {
    const why = idList.map((id) => lockedWhy(doc, doc.get(id))).find(Boolean) || null;
    findings.push({ kind, ids: idList, at, size, fix: { choices, def }, locked: !!why, reason: why || undefined, info });
  };
  const jt = Math.max(EPS, gap * 1e-6);                // "the same place"
  const endList = [];
  for (const e of ents) for (const p of ends(e)) endList.push({ id: e.id, w: p.w, x: p.x, y: p.y });
  const near = pointGrid(endList, gap);
  const joined = (en) => near(en.x, en.y, jt).filter((o) => o !== en);          // other ends at the same place
  const used = new Set();                                                       // ends already in a gap finding
  const endKey = (en) => en.id + en.w;

  // ---- gap: free ends a little apart, nearest pairs first
  if (kinds.has('gap')) {
    const pairs = [];
    for (const a of endList) {
      for (const b of near(a.x, a.y, gap)) {
        if (b === a || endKey(b) <= endKey(a)) continue;
        if (a.id === b.id) { const e = doc.get(a.id); if (e.type !== 'poly' || e.pts.length < 3) continue; }
        if (want && !want.has(a.id) && !want.has(b.id)) continue;
        const d = hyp(a.x - b.x, a.y - b.y);
        if (d <= jt) continue;
        pairs.push({ a, b, d });
      }
    }
    pairs.sort((p, q) => p.d - q.d);
    for (const { a, b, d } of pairs) {
      if (used.has(endKey(a)) || used.has(endKey(b))) continue;
      if (joined(a).length || joined(b).length) continue;           // an end already joined to something is not a free end
      used.add(endKey(a)); used.add(endKey(b));
      const ea = doc.get(a.id), eb = doc.get(b.id);
      const choices = [];
      const da = endDir(ea, a.w), db = endDir(eb, b.w);
      let corner = null;
      if (da && db && a.id !== b.id) {   // two straight runs: where they cross, if that is close to both ends
        const x = crossAt(a, da, b, db);
        if (x && hyp(x.x - a.x, x.y - a.y) <= gap * 1.5 && hyp(x.x - b.x, x.y - b.y) <= gap * 1.5) corner = { x: x.x, y: x.y };
      }
      if (corner) choices.push('corner');
      if (ea.type !== 'arc' && eb.type !== 'arc') choices.push('mid');
      if (ea.type !== 'arc') choices.push('a');
      if (eb.type !== 'arc') choices.push('b');
      mk('gap', a.id === b.id ? [a.id] : [a.id, b.id], { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d, choices, choices[0], { a: { id: a.id, w: a.w, x: a.x, y: a.y }, b: { id: b.id, w: b.w, x: b.x, y: b.y }, corner });
    }
  }

  // ---- short / over: a free end near another object's body
  if (kinds.has('short') || kinds.has('over')) {
    const cell = Math.max(gap * 4, 1e-12);
    const boxes = [];
    for (const e of ents) { const b = entityBounds(e, doc.blocks); if (validBounds(b)) boxes.push({ e, b }); }
    const hit = boxGrid(boxes, cell);
    for (const en of endList) {
      const a = doc.get(en.id);
      if (want && !want.has(en.id)) continue;
      if (used.has(endKey(en)) || joined(en).length) continue;
      if (a.type === 'poly' && Math.abs(a.pts[en.w === 's' ? 0 : a.pts.length - 2].b || 0) > 1e-12) continue;    // an end on a curved segment: left alone
      const p = { x: en.x, y: en.y };
      let best = null;
      for (const { e: b } of hit(en.x, en.y, gap)) {
        if (b.id === a.id) continue;
        const dd = distToEntity(b, p, doc.blocks);
        if (!(dd > jt) || dd > gap) continue;
        // an end of b close by is a gap, not a short end (and is never an end of the same place)
        if (ends(b).some((q) => hyp(q.x - en.x, q.y - en.y) <= gap)) continue;
        for (const kind of ['short', 'over']) {
          if (!kinds.has(kind)) continue;
          let r = null;
          if (kind === 'short') { const x = extendEntity(a, [b], p, doc.blocks); if (x && x.type === a.type) r = x; }
          else { const t = trimEntity(a, [b], p, doc.blocks); if (t && t.length === 1 && t[0].type === a.type) r = t[0]; }
          if (!r) continue;
          if (a.type === 'line' && b.type === 'line' && flat(b)) {   // the exact crossing, in place of the geometry's rounded one
            const d = endDir(a, en.w), x = d && crossAt(p, d, { x: b.x1, y: b.y1 }, { x: b.x2 - b.x1, y: b.y2 - b.y1 });
            const q = ends(r).find((v) => v.w === en.w);
            if (x && q && hyp(x.x - q.x, x.y - q.y) < 1e-6) r = setEnd(a, en.w, x.x, x.y);
          }
          const eo = ends(r), ei = ends(a);
          const moved = eo.map((q, i) => hyp(q.x - ei[i].x, q.y - ei[i].y)), i = moved[0] > moved[1] ? 0 : 1;
          if (!(moved[i] > jt) || moved[i] > gap * (1 + 1e-9) || moved[1 - i] > jt) continue;
          if (!best || moved[i] < best.size) best = { kind, size: moved[i], r, b, to: eo[i] };
          break;
        }
      }
      if (best) {
        used.add(endKey(en));
        mk(best.kind, [a.id, best.b.id], { x: en.x, y: en.y }, best.size, [best.kind === 'short' ? 'extend' : 'trim'], best.kind === 'short' ? 'extend' : 'trim', { id: a.id, w: en.w, to: best.to, entity: best.r, target: best.b.id });
      }
    }
  }

  // ---- level / plumb: a straight segment a little off an axis
  const ua = ucsAng(doc), levelSeen = new Set();
  if (kinds.has('level') || kinds.has('plumb')) {
    for (const e of ents) {
      if (!inScope(e)) continue;
      for (const s of segmentsOf(e)) {
        const len = hyp(s.bx - s.ax, s.by - s.ay);
        if (len <= jt) continue;
        const { k, dev } = axisDev(s.ax, s.ay, s.bx, s.by, ua);
        if (Math.abs(dev) <= ANG_EPS || Math.abs(dev) > angle) continue;
        const kind = k % 2 === 0 ? 'level' : 'plumb';
        if (!kinds.has(kind)) continue;
        levelSeen.add(e.id);
        const A = { x: s.ax, y: s.ay }, B = { x: s.bx, y: s.by };
        const joinedEnds = e.type === 'line' ? ends(e).map((q) => near(q.x, q.y, jt).some((o) => o.id !== e.id)) : [false, false];
        const def = joinedEnds[0] && !joinedEnds[1] ? 'a' : joinedEnds[1] && !joinedEnds[0] ? 'b' : 'mid';
        mk(kind, [e.id], { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }, Math.abs(dev) * 180 / Math.PI, ['mid', 'a', 'b'], def, { id: e.id, i: s.i, dev, k });
      }
    }
  }

  // ---- parallel / square: a line a little off its neighbour at a shared end
  if (kinds.has('parallel') || kinds.has('square')) {
    const seenPair = new Set();
    for (const en of endList) {
      const a = doc.get(en.id);
      if (a.type !== 'line' || !flat(a)) continue;
      for (const o of joined(en)) {
        const b = doc.get(o.id);
        if (b.type !== 'line' || !flat(b) || b.id === a.id) continue;
        if (want && !want.has(a.id) && !want.has(b.id)) continue;
        const pk = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id;
        if (seenPair.has(pk)) continue;
        seenPair.add(pk);
        if (levelSeen.has(a.id) || levelSeen.has(b.id)) continue;       // already a level / plumb finding
        const la = hyp(a.x2 - a.x1, a.y2 - a.y1), lb = hyp(b.x2 - b.x1, b.y2 - b.y1);
        if (la <= jt || lb <= jt) continue;
        // directions leaving the shared end
        const dir = (e, w) => (w === 's' ? Math.atan2(e.y2 - e.y1, e.x2 - e.x1) : Math.atan2(e.y1 - e.y2, e.x1 - e.x2));
        const da = dir(a, en.w), db = dir(b, o.w);
        let diff = da - db; diff -= Math.round(diff / TAU) * TAU;                    // −π…π
        const k = Math.round(diff / (Math.PI / 2)), dev = diff - k * (Math.PI / 2);     // k: 0 / ±2 collinear-ish, ±1 square
        if (Math.abs(dev) <= ANG_EPS || Math.abs(dev) > angle) continue;
        const kind = k % 2 === 0 ? 'parallel' : 'square';
        if (!kinds.has(kind)) continue;
        // the shorter line turns about the shared end (ties: the later one)
        const mover = la < lb || (la === lb && a.id > b.id) ? { e: a, w: en.w, ref: b, refW: o.w, dev } : { e: b, w: o.w, ref: a, refW: en.w, dev: -dev };
        const other = ends(mover.e).find((q) => q.w !== mover.w);
        mk(kind, [mover.e.id, mover.ref.id], { x: (other.x + (en.x)) / 2, y: (other.y + en.y) / 2 }, Math.abs(dev) * 180 / Math.PI, ['turn'], 'turn', { id: mover.e.id, w: mover.w, dev: mover.dev, ref: mover.ref.id, pivot: { x: en.x, y: en.y } });
      }
    }
  }
  const order = (f) => KINDS.indexOf(f.kind);
  findings.sort((p, q) => order(p) - order(q) || p.size - q.size);
  return { findings, notChecked, gap, angle: angDeg, looked: ents.length };
}

// ------------------------------------------------------------------------------------------------------------ repairs

const rot = (p, c, d) => { const co = Math.cos(d), si = Math.sin(d), x = p.x - c.x, y = p.y - c.y; return { x: c.x + x * co - y * si, y: c.y + x * si + y * co }; };
const snapUnit = (v) => (Math.abs(v) < 1e-15 ? 0 : Math.abs(Math.abs(v) - 1) < 1e-15 ? Math.sign(v) : v);

/**
 * Plan every repair in `findings` (the ones asked for, in order): picks[i] = the choice for findings[i] (else its default).
 * A repair whose objects were already changed by an earlier repair in the same plan is skipped ("changed"): scan again.
 */
export function planGeomClean(doc, findings, picks = {}, opts = {}) {
  const work = new Map(), touched = new Set(), updates = [], fixed = [], skipped = [];
  const cur = (id) => work.get(id) || doc.get(id);
  const gap = opts.gap || defaultTolerances(doc).gap, jt = Math.max(EPS, gap * 1e-6);
  const ua = ucsAng(doc);
  // other ends at a place (for dragging a neighbour along): a grid of the original ends, checked against the working copies
  let grid = null;
  const endsAt = (p, exceptId) => {
    if (!grid) {
      const items = [];
      for (const e of doc.entities.values()) if (doc.visible(e)) for (const q of ends(e)) items.push({ id: e.id, x: q.x, y: q.y });
      grid = pointGrid(items, Math.max(gap, 1e-12));
    }
    const out = [];
    for (const it of grid(p.x, p.y, jt)) {
      if (it.id === exceptId) continue;
      const c = cur(it.id);
      for (const q of ends(c)) if (hyp(q.x - p.x, q.y - p.y) <= jt && !out.some((o) => o.id === it.id && o.w === q.w)) out.push({ id: it.id, w: q.w, e: c });
    }
    return out;
  };
  const commit = (list) => { for (const [id, ent] of list) { work.set(id, ent); touched.add(id); } };

  /** Turn the segment (i of entity id) so it runs at target direction `dirv`, holding `pivot`; ends dragged with it. */
  function turn(id, i, hold, dirv, flatAxis) {
    const e = cur(id), segs = segmentsOf(e), s = segs.find((x) => x.i === i);
    if (!s) return { reason: 'changed' };
    const A = { x: s.ax, y: s.ay }, B = { x: s.bx, y: s.by }, len = hyp(B.x - A.x, B.y - A.y);
    const sign = (B.x - A.x) * dirv.x + (B.y - A.y) * dirv.y >= 0 ? 1 : -1;
    const dx = dirv.x * sign, dy = dirv.y * sign;                                   // the new direction A → B
    const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const P = hold === 'a' ? A : hold === 'b' ? B : M;
    // new ends along the line through P with direction (dx, dy): lengths kept from the pivot
    const dA = hold === 'a' ? 0 : hold === 'b' ? -len : -len / 2, dB = hold === 'a' ? len : hold === 'b' ? 0 : len / 2;
    let A2 = { x: P.x + dx * dA, y: P.y + dy * dA }, B2 = { x: P.x + dx * dB, y: P.y + dy * dB };
    const moves = [];                                                              // [{ old, nu }]
    const slide = (old, nu) => {                                                   // one neighbour exactly on an axis: slide along it
      if (e.type !== 'line') return nu;
      const ns = endsAt(old, id);
      if (ns.length !== 1) return nu;
      const nb = ns[0].e;
      if (nb.type !== 'line' || !flat(nb)) return nu;
      const nd = axisDev(nb.x1, nb.y1, nb.x2, nb.y2, ua);
      if (Math.abs(nd.dev) > ANG_EPS) return nu;
      const ex = nb.x2 - nb.x1, ey = nb.y2 - nb.y1, den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12 * hyp(ex, ey)) return nu;
      const t = ((nb.x1 - P.x) * ey - (nb.y1 - P.y) * ex) / den;
      const q = { x: P.x + dx * t, y: P.y + dy * t };
      if (flatAxis) { if (nd.k % 2 === 0) q.y = nb.y1; else q.x = nb.x1; }       // an axis neighbour: its own coordinate exactly
      return hyp(q.x - nu.x, q.y - nu.y) <= Math.max(4 * hyp(nu.x - old.x, nu.y - old.y), 1e-9) ? q : nu;
    };
    if (hold !== 'a') { const nu = slide(A, A2); moves.push({ old: A, nu }); A2 = nu; }
    if (hold !== 'b') { const nu = slide(B, B2); moves.push({ old: B, nu }); B2 = nu; }
    if (flatAxis) {   // the coordinate that the turn made equal, exactly
      const key = dy === 0 ? 'y' : dx === 0 ? 'x' : null;
      if (key) {
        const same = (v, ref) => Math.abs(v - ref) < 1e-9 * (len + 1);
        if (hold === 'a') B2[key] = A[key]; else if (hold === 'b') A2[key] = B[key];
        else { if (same(A2[key], M[key])) A2[key] = M[key]; if (same(B2[key], M[key])) B2[key] = M[key]; }
      }
    }
    const list = [[id, withSeg(e, i, A2, B2)]];
    // drag what is joined at the ends that moved (line and polyline ends); a locked neighbour stops the repair
    const dragged = [];
    for (const m of [{ old: A, nu: A2 }, { old: B, nu: B2 }]) {
      if (hyp(m.nu.x - m.old.x, m.nu.y - m.old.y) <= 0) continue;
      for (const n of endsAt(m.old, id)) {
        if (!doc.editable(doc.get(n.id))) return { reason: 'locked' };
        if (n.e.type === 'arc') return { reason: 'arc' };
        dragged.push([n.id, setEnd(dragged.find((x) => x[0] === n.id)?.[1] || n.e, n.w, m.nu.x, m.nu.y)]);
      }
    }
    return { list: [...list, ...dragged] };
  }

  findings.forEach((f, idx) => {
    const choice = picks[idx] && f.fix.choices.includes(picks[idx]) ? picks[idx] : f.fix.def;
    const skip = (reason) => skipped.push({ finding: f, reason });
    if (f.locked) return skip(f.reason || 'locked');
    if (f.ids.some((id) => !doc.get(id) || (touched.has(id) && f.kind !== 'level' && f.kind !== 'plumb'))) return skip('changed');   // a stale angle finding is caught by its own check below
    let list = null;
    const info = f.info;
    if (f.kind === 'gap') {
      const ea = cur(info.a.id), eb = cur(info.b.id);
      const pa = ends(ea).find((q) => q.w === info.a.w), pb = ends(eb).find((q) => q.w === info.b.w);
      if (!pa || !pb || hyp(pa.x - info.a.x, pa.y - info.a.y) > 1e-12 || hyp(pb.x - info.b.x, pb.y - info.b.y) > 1e-12) return skip('changed');
      if (choice === 'corner' && info.corner) list = [[ea.id, setEnd(ea, info.a.w, info.corner.x, info.corner.y)], [eb.id, setEnd(eb, info.b.w, info.corner.x, info.corner.y)]];
      else if (choice === 'mid') {
        const m = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
        if (info.a.id === info.b.id) list = [[ea.id, setEnd(setEnd(ea, info.a.w, m.x, m.y), info.b.w, m.x, m.y)]];
        else list = [[ea.id, setEnd(ea, info.a.w, m.x, m.y)], [eb.id, setEnd(eb, info.b.w, m.x, m.y)]];
      } else if (choice === 'a' && ea.type !== 'arc') list = [[ea.id, setEnd(ea, info.a.w, pb.x, pb.y)]];
      else if (choice === 'b' && eb.type !== 'arc') list = [[eb.id, setEnd(eb, info.b.w, pa.x, pa.y)]];
      if (!list) return skip('arcs');
    } else if (f.kind === 'short' || f.kind === 'over') {
      const e = cur(info.id), p = ends(e).find((q) => q.w === info.w);
      if (!p || hyp(p.x - f.at.x, p.y - f.at.y) > 1e-12) return skip('changed');
      list = [[e.id, info.entity]];
    } else if (f.kind === 'level' || f.kind === 'plumb') {
      const e = cur(info.id), s = segmentsOf(e).find((x) => x.i === info.i);
      if (!s) return skip('changed');
      const now = axisDev(s.ax, s.ay, s.bx, s.by, ua);
      if (Math.abs(now.dev - info.dev) > 1e-12) return skip('changed');
      const th = now.k * (Math.PI / 2) + ua, dirv = { x: snapUnit(Math.cos(th)), y: snapUnit(Math.sin(th)) };
      const r = turn(info.id, info.i, choice === 'a' || choice === 'b' ? choice : 'mid', dirv, ua === 0);
      if (r.reason) return skip(r.reason);
      list = r.list;
    } else if (f.kind === 'parallel' || f.kind === 'square') {
      const e = cur(info.id), r0 = cur(info.ref);
      if (e.type !== 'line' || r0.type !== 'line') return skip('changed');
      const re = ends(e), pv = re.find((q) => q.w === info.w);
      if (!pv || hyp(pv.x - info.pivot.x, pv.y - info.pivot.y) > 1e-12) return skip('changed');
      const th = Math.atan2(e.y2 - e.y1, e.x2 - e.x1) - info.dev;
      const dirv = { x: Math.cos(th), y: Math.sin(th) };
      const r = turn(info.id, 0, info.w === 's' ? 'a' : 'b', dirv, false);
      if (r.reason) return skip(r.reason);
      list = r.list;
    }
    if (!list) return skip('none');
    // every object written must be editable and not yet changed
    for (const [id] of list) { if (touched.has(id) && !f.ids.includes(id)) return skip('changed'); const o = doc.get(id); if (!o || !doc.editable(o)) return skip('locked'); }
    commit(list);
    fixed.push(f);
  });
  for (const [id, entity] of work) updates.push({ id, entity });
  return { updates, fixed, skipped };
}

export function applyGeomClean(doc, plan, label = 'CLEANUP') {
  if (!plan.updates.length) return 0;
  doc.change(label, () => { for (const u of plan.updates) if (doc.get(u.id)) doc.update(u.id, u.entity); });
  return plan.updates.length;
}
