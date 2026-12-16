/* SPDX-License-Identifier: Apache-2.0 */
/**
 * boxplan.js: the numbers of a box made from a board (MW.871). DOM-free, no imports, 64-bit, millimetres.
 *
 * planBox(board, opts) → plan. Board coordinates (x, y in the board plane). The box is centred on the middle of the board's extent; its cavity
 * is that extent plus `gap` on all four sides. Heights are measured from the box's underside: the floor, then the posts, then the board, then the
 * tallest part above it and the gap. Posts go under picked drilled holes (2 to 6), openings go in the wall nearest each picked part.
 *
 * opts: gap, wall, floor, postH (null = the starting value), clearance (round a connector), lid 'plug' | 'flat', thick (lid plate),
 *       depth (the plug lid's step), holes (ids of the holes that get posts; null = the four nearest the corners), open (references),
 *       screws { name: { d, tap } } (the screw sizes Box and lid knows).
 */
export const BOX_DEFAULTS = { gap: 1, wall: 2, floor: 2, postH: null, clearance: 0.5, lid: 'plug', thick: 2, depth: 2 };
export const MAX_POSTS = 6, MIN_HOLE = 2, FAR = 3, STAND_IN = 2;   // STAND_IN = the height a part without one gets, as in the board bodies
const POST_D = 6, POST_H = 5, EPS = 1e-9;

const heightOf = (p) => (p.height > 0 ? { h: p.height, standIn: false } : { h: STAND_IN, standIn: true });
/** [x0, y0, x1, y1] round a part's courtyard, board coordinates. */
export function courtyardBox(board, part) {
  const c = board.courtyardWorld(part), xs = c.map((q) => q[0]), ys = c.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** The drilled holes big enough for a screw, with the id to pick them by. */
export function postCandidates(board) {
  return board.drills().filter((h) => h.drill >= MIN_HOLE - EPS).map((h) => ({ id: h.id, x: h.x, y: h.y, d: h.drill, plated: !!h.plated }));
}

/** The four candidates nearest the corners of the board's extent (unplated holes first). */
export function cornerHoles(board) {
  const all = postCandidates(board), plain = all.filter((h) => !h.plated), from = plain.length >= 2 ? plain : all;
  const [x0, y0, x1, y1] = board.extent(), left = from.slice(), out = [];
  for (const [cx, cy] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
    let best = -1, bd = Infinity;
    left.forEach((h, i) => { const d = Math.hypot(h.x - cx, h.y - cy); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) out.push(left.splice(best, 1)[0].id);
  }
  return out;
}

/** The wall nearest a part: { wall 'left' | 'right' | 'front' | 'back', dist } — dist from the courtyard to that wall's inner face. */
export function nearestWall(box, inner) {
  const d = [['left', box[0] - inner[0]], ['right', inner[2] - box[2]], ['front', box[1] - inner[1]], ['back', inner[3] - box[3]]];
  let best = d[0];
  for (const q of d) if (q[1] < best[1] - EPS) best = q;
  return { wall: best[0], dist: best[1] };
}

export function planBox(board, opts = {}) {
  const o = { ...BOX_DEFAULTS, ...Object.fromEntries(Object.entries(opts).filter(([, v]) => v !== undefined)) };
  const bad = [];
  for (const k of ['gap', 'clearance']) if (!(Number.isFinite(o[k]) && o[k] >= 0 && o[k] <= 100)) bad.push(k);
  for (const k of ['wall', 'floor', 'thick', 'depth']) if (!(Number.isFinite(o[k]) && o[k] > 0 && o[k] <= 100)) bad.push(k);
  if (o.postH !== null && !(Number.isFinite(o.postH) && o.postH > 0 && o.postH <= 1000)) bad.push('postH');
  const e = board.extent(), t = board.thickness;
  if (![...e, t].every(Number.isFinite) || !(e[2] > e[0] && e[3] > e[1] && t > 0)) bad.push('board');
  if (bad.length) return { ok: false, bad };

  let tallestTop = 0, tallestUnder = 0; const standIns = [];
  for (const p of board.parts) {
    const { h, standIn } = heightOf(p);
    if (standIn) standIns.push(p.ref);
    if (p.side === 'bottom') tallestUnder = Math.max(tallestUnder, h); else tallestTop = Math.max(tallestTop, h);
  }
  // posts stand the board clear of the floor: at least the tallest part under it
  const startPostH = Math.max(POST_H, Math.ceil((tallestUnder + Math.max(1, o.clearance)) * 2 - EPS) / 2);
  const postH = o.postH === null ? startPostH : Math.max(o.postH, tallestUnder);
  const raised = o.postH !== null && o.postH < tallestUnder - EPS;
  const above = Math.max(o.gap, o.clearance);   // room over the tallest part; an opening never reaches the lid's step
  const step = o.lid === 'plug' ? o.depth : 0;
  const boardBottom = o.floor + postH, boardTop = boardBottom + t;
  const height = boardTop + tallestTop + above + step;

  const inner = [e[0] - o.gap, e[1] - o.gap, e[2] + o.gap, e[3] + o.gap];
  const inL = inner[2] - inner[0], inW = inner[3] - inner[1], cx = (e[0] + e[2]) / 2, cy = (e[1] + e[3]) / 2;
  const length = inL + 2 * o.wall, width = inW + 2 * o.wall;
  // the outside corners: rounded, but never so much that the cavity's corner meets the board's corner
  const innerR = Math.min(2, 3 * o.gap);
  const radius = Math.min(o.wall + innerR, Math.min(length, width) / 2);

  // posts
  const candidates = postCandidates(board);
  const wanted = (o.holes === null || o.holes === undefined ? cornerHoles(board) : o.holes).filter((id) => candidates.some((h) => h.id === id));
  const skipped = [];
  const fits = [];
  for (const id of wanted) {
    const h = candidates.find((c) => c.id === id);
    let name = 'M2';
    for (const [n, s] of Object.entries(o.screws || {})) if (s.d <= h.d + EPS && s.d >= (o.screws[name] ? o.screws[name].d : 0)) name = n;
    const s = (o.screws && o.screws[name]) || { d: 2, tap: 1.6 };
    const x = h.x - inner[0], y = h.y - inner[1], room = 2 * Math.min(x, y, inL - x, inW - y);
    if (room < s.tap + 1 - EPS) { skipped.push({ id, why: 'wall' }); continue; }
    fits.push({ ...h, mx: x, my: y, room, screw: name });
  }
  const posts = [];
  for (const h of fits) {
    if (posts.length >= MAX_POSTS) { skipped.push({ id: h.id, why: 'many' }); continue; }
    if (posts.some((q) => Math.hypot(q.x - h.x, q.y - h.y) < Math.max(tapOf(o, q.screw), tapOf(o, h.screw)) + 1)) { skipped.push({ id: h.id, why: 'close' }); continue; }
    posts.push(h);
  }
  if (posts.length < 2) { for (const h of posts) skipped.push({ id: h.id, why: 'few' }); posts.length = 0; }
  // one post size for all (Box and lid has one): the smallest screw picked, as wide as the walls and the neighbors allow
  let screw = null, postD = 0;
  if (posts.length) {
    screw = posts.map((h) => h.screw).sort((a, b) => tapOf(o, a) - tapOf(o, b))[0];
    postD = Math.max(POST_D, (o.screws && o.screws[screw] ? o.screws[screw].d : 2) + 3);
    for (const h of posts) postD = Math.min(postD, h.room);
    posts.forEach((h, i) => { for (const q of posts.slice(0, i)) postD = Math.min(postD, Math.hypot(q.x - h.x, q.y - h.y)); });
    postD = Math.floor(postD * 1000 + 1e-6) / 1000;
  }
  const underHit = [];
  for (const p of board.parts) if (p.side === 'bottom') {
    const b = courtyardBox(board, p);
    if (posts.some((h) => Math.hypot(Math.max(b[0] - h.x, 0, h.x - b[2]), Math.max(b[1] - h.y, 0, h.y - b[3])) < postD / 2 - EPS)) underHit.push(p.ref);
  }

  // openings
  const openings = [], refused = [];
  for (const ref of o.open || []) {
    const p = board.part(ref); if (!p) continue;
    const b = courtyardBox(board, p), { wall, dist } = nearestWall(b, inner);
    if (dist > o.gap + FAR + EPS) { refused.push({ ref, dist }); continue; }
    const c = o.clearance, { h } = heightOf(p), alongX = wall === 'front' || wall === 'back';
    const a0 = (alongX ? b[0] : b[1]) - c, a1 = (alongX ? b[2] : b[3]) + c;
    // through the wall: from just outside it to just inside the cavity (further in where the corner is round)
    const lo = alongX ? inner[0] : inner[1], hi = alongX ? inner[2] : inner[3];
    const reach = 0.1 + (a0 < lo + innerR || a1 > hi - innerR ? innerR : 0);
    const out = o.wall + 0.5;
    const rect = wall === 'left' ? [inner[0] - out, a0, inner[0] + reach, a1] : wall === 'right' ? [inner[2] - reach, a0, inner[2] + out, a1]
      : wall === 'front' ? [a0, inner[1] - out, a1, inner[1] + reach] : [a0, inner[3] - reach, a1, inner[3] + out];
    const z0 = Math.max(o.floor, p.side === 'bottom' ? boardBottom - h - c : boardTop - c);
    const z1 = p.side === 'bottom' ? boardBottom + c : boardTop + h + c;
    openings.push({ ref, wall, dist, rect, z0, z1, along: a1 - a0, high: z1 - z0 });
  }

  // parts that reach into a wall and have no opening
  const open_ = new Set(openings.map((q) => q.ref)), intrudes = [];
  for (const p of board.parts) {
    if (open_.has(p.ref)) continue;
    const b = courtyardBox(board, p);
    if (b[0] < inner[0] - EPS || b[1] < inner[1] - EPS || b[2] > inner[2] + EPS || b[3] > inner[3] + EPS) intrudes.push(p.ref);
  }

  return {
    ok: true, opts: o, intrudes, extent: e, thickness: t, inner, cx, cy, length, width, height, radius, innerR,
    wall: o.wall, floor: o.floor, postH, startPostH, raised, boardBottom, boardTop, tallestTop, tallestUnder, standIns,
    lid: o.lid, thick: o.thick, depth: o.depth,
    posts, skipped, screw, postD, mountDepth: Math.min(6, postH), mounts: posts.map((h) => [h.mx, h.my]), underHit,
    openings, refused,
  };
}
const tapOf = (o, name) => (o.screws && o.screws[name] ? o.screws[name].tap : 1.6);
