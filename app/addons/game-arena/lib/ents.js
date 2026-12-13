/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ents.js — what Blueprint Arena puts INTO the drawing, as ordinary CadCraft entities (lines, polylines, circles, arcs, points, text on
 * layers of its own), so it saves, plots and exports like anything else:
 *   - the demo levels (ARENAMAP: hall, warehouse, courtyard) in the model
 *   - your match drawn into the model (ARENATRAIL): your path, a ring where each bot fell, the score
 *   - your match on a NEW SHEET (ARENASHEET): the plan with every path, shot and kill, the scoreboard and the numbers, as an A3 layout
 * No DOM.
 */
import { LAYERS } from './world.js';
import { scoreboard, summary, WEAPONS } from './game.js';

const SHEET = { frame: 'ARENA-SHEET', plan: 'ARENA-SHEET-PLAN', paths: 'ARENA-SHEET-PATHS', marks: 'ARENA-SHEET-MARKS' };
export const LAYER_STYLE = {
  [LAYERS.walls]: { color: 7 }, [LAYERS.low]: { color: 8 }, [LAYERS.glass]: { color: 4 },
  [LAYERS.start]: { color: 3 }, [LAYERS.bots]: { color: 1 },
  [LAYERS.health]: { color: 3 }, [LAYERS.armor]: { color: 5 }, [LAYERS.ammo]: { color: 2 },
  [LAYERS.trail]: { color: 5 },
  [SHEET.frame]: { color: 7 }, [SHEET.plan]: { color: 7 }, [SHEET.paths]: { color: 5 }, [SHEET.marks]: { color: 1 },
};

/** Make the add-on's layers in a drawing when they are not there (call inside doc.change). */
export function ensureLayers(doc) {
  for (const [name, style] of Object.entries(LAYER_STYLE)) if (!doc.layers.has(name)) doc.addLayer({ name, ...style });
}

// ---- the demo levels ------------------------------------------------------------------------------------------------------------------

const on = (layer) => ({
  ln: (x1, y1, x2, y2) => ({ type: 'line', layer, x1, y1, x2, y2 }),
  box: (x1, y1, x2, y2) => ({ type: 'poly', layer, closed: true, pts: [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }] }),
  ring: (x, y, r) => ({ type: 'circle', layer, cx: x, cy: y, r }),
  arc: (x, y, r, d0, d1) => ({ type: 'arc', layer, cx: x, cy: y, r, a0: (d0 * Math.PI) / 180, a1: (d1 * Math.PI) / 180 }),
});
const W = on(LAYERS.walls), LOW = on(LAYERS.low), GLASS = on(LAYERS.glass);
const mark = (layer, x, y) => ({ type: 'point', layer, x, y });

function hall() {
  const L = [
    W.box(0, 0, 60, 40),
    W.ln(20, 0, 20, 12), W.ln(20, 16, 20, 26), W.ln(20, 30, 20, 40),
    W.ln(40, 0, 40, 8), W.ln(40, 12, 40, 24), W.ln(40, 28, 40, 40),
    W.ln(0, 20, 8, 20), W.ln(12, 20, 20, 20), W.ln(40, 20, 50, 20), W.ln(54, 20, 60, 20),
    W.box(27, 17, 33, 23), W.ring(30, 9, 1.2), W.ring(30, 31, 1.2),
    W.ln(5, 5, 5, 12), W.ln(55, 28, 55, 35), W.ln(10, 28, 16, 28), W.ln(44, 12, 50, 12),
    LOW.ln(23, 6, 27, 6), LOW.ln(33, 6, 37, 6), LOW.ln(23, 34, 27, 34), LOW.ln(33, 34, 37, 34),
    LOW.ln(14, 10, 14, 16), LOW.ln(46, 24, 46, 30), LOW.box(24.5, 24, 26, 25.5), LOW.box(34, 14.5, 35.5, 16),
    GLASS.ln(10, 30, 10, 37), GLASS.ln(50, 3, 50, 9),
  ];
  const pts = [mark(LAYERS.start, 30, 3)];
  for (const [x, y] of [[6, 6], [14, 34], [6, 34], [54, 6], [54, 34], [46, 16], [46, 25], [14, 10], [14, 25], [30, 37], [36, 14], [24, 26]]) pts.push(mark(LAYERS.bots, x, y));
  for (const [x, y] of [[4, 18], [56, 22], [30, 27]]) pts.push(mark(LAYERS.health, x, y));
  for (const [x, y] of [[10, 36], [50, 4], [30, 14]]) pts.push(mark(LAYERS.armor, x, y));
  for (const [x, y] of [[24, 12], [36, 28], [58, 38]]) pts.push(mark(LAYERS.ammo, x, y));
  return [...L, ...pts];
}

function warehouse() {
  const L = [W.box(0, 0, 60, 40)];
  for (const y of [8, 14]) { L.push(W.ln(6, y, 18, y), W.ln(22, y, 34, y)); }
  for (const x of [40, 44, 48, 52]) L.push(LOW.box(x, 5, x + 1.6, 6.6));
  // the glass office
  L.push(GLASS.ln(40, 24, 56, 24), GLASS.ln(56, 24, 56, 36), GLASS.ln(56, 36, 40, 36), W.ln(40, 24, 40, 29), W.ln(40, 32, 40, 36), W.ln(48, 36, 48, 33));
  for (const x of [10, 20, 30, 50]) L.push(W.ring(x, 30, 0.6));
  L.push(LOW.ln(26, 22, 34, 22), LOW.ln(30, 20, 30, 24), W.ln(0, 30, 8, 30), W.ln(8, 30, 8, 34), W.ln(8, 37, 8, 40));
  for (const [x, y] of [[16, 36], [24, 34]]) L.push(LOW.box(x, y, x + 2, y + 2));
  L.push(W.ln(22, 14, 22, 20), W.ln(34, 14, 34, 20));
  const pts = [mark(LAYERS.start, 4, 3)];
  for (const [x, y] of [[56, 4], [56, 20], [12, 11], [28, 11], [36, 18], [44, 30], [52, 32], [4, 36], [24, 28], [14, 22], [46, 12], [30, 37]]) pts.push(mark(LAYERS.bots, x, y));
  for (const [x, y] of [[20, 4], [56, 38], [4, 24]]) pts.push(mark(LAYERS.health, x, y));
  for (const [x, y] of [[52, 30], [30, 4], [14, 18]]) pts.push(mark(LAYERS.armor, x, y));
  for (const [x, y] of [[42, 18], [10, 4], [30, 26]]) pts.push(mark(LAYERS.ammo, x, y));
  return [...L, ...pts];
}

function courtyard() {
  const cx = 30, cy = 22;
  const L = [W.box(0, 0, 60, 44)];
  for (const a of [15, 105, 195, 285]) L.push(W.arc(cx, cy, 17, a, a + 60));
  for (const a of [45, 135, 225, 315]) L.push(LOW.arc(cx, cy, 11, a - 20, a + 20));
  L.push(LOW.ring(cx, cy, 2.6));
  for (const a of [0, 90, 180, 270]) { const r = 7; L.push(W.ring(cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180), 0.8)); }
  L.push(W.box(0, 0, 9, 7), W.box(51, 0, 60, 7), W.box(0, 37, 9, 44), W.box(51, 37, 60, 44));
  L.push(GLASS.ln(9, 18, 9, 26), GLASS.ln(51, 18, 51, 26));
  const pts = [mark(LAYERS.start, 30, 3)];
  for (const [x, y] of [[4, 22], [56, 22], [30, 41], [12, 12], [48, 12], [12, 32], [48, 32], [20, 22], [40, 22], [30, 12], [30, 32], [56, 10]]) pts.push(mark(LAYERS.bots, x, y));
  for (const [x, y] of [[14, 4], [46, 40], [30, 22 + 5]]) pts.push(mark(LAYERS.health, x, y));
  for (const [x, y] of [[46, 4], [14, 40], [30, 22 - 5]]) pts.push(mark(LAYERS.armor, x, y));
  for (const [x, y] of [[4, 40], [56, 4], [22, 22]]) pts.push(mark(LAYERS.ammo, x, y));
  return [...L, ...pts];
}

export const MAPS = { hall, warehouse, courtyard };
export const MAP_NAMES = Object.keys(MAPS);

function scale(e, s) {
  const o = { ...e };
  for (const k of ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r']) if (typeof o[k] === 'number') o[k] = s(o[k]);
  if (o.pts) o.pts = o.pts.map((p) => ({ ...p, x: s(p.x), y: s(p.y) }));
  return o;
}

/** A demo level as entity specs. Metres; `upm` drawing units per metre. */
export function demoEntities(upm = 1, name = 'hall') {
  const make = MAPS[name] || MAPS.hall;
  return make().map((e) => scale(e, (v) => v * upm));
}

/** Draw a demo level into the open drawing as one undo step. Returns how many objects were added. */
export function drawDemo(doc, upm = 1, name = 'hall') {
  const ents = demoEntities(upm, name);
  doc.change('ARENAMAP', () => { ensureLayers(doc); for (const e of ents) doc.add({ ...e }); });
  return ents.length;
}

// ---- your match in the model ----------------------------------------------------------------------------------------------------------

/** Your match as entities in the model: your path (a polyline per stretch between respawns), a small circle where each of your frags fell, the score. */
export function trailEntities(game) {
  const w = game.world, out = [];
  const runs = [[]];
  for (const p of game.trail) { if (p.jump) runs.push([]); runs[runs.length - 1].push(w.toDrawing(p.x, p.y)); }
  for (const r of runs) if (r.length > 1) out.push({ type: 'poly', layer: LAYERS.trail, closed: false, pts: r.map((p) => ({ x: p.x, y: p.y })) });
  for (const k of game.kills) if (k.mine) { const c = w.toDrawing(k.x, k.y); out.push({ type: 'circle', layer: LAYERS.trail, cx: c.x, cy: c.y, r: 0.5 * w.unit }); }
  const s = summary(game), at = w.toDrawing(w.width / 2, -0.5);
  out.push({ type: 'text', layer: LAYERS.trail, x: at.x, y: at.y - w.unit, h: 1.2 * w.unit, rot: 0, s: `ARENA ${s.you} - ${s.bots}`, ha: 'center', va: 'baseline' });
  return out;
}

/** Draw your match into the model as one undo step. Returns how many objects were added. */
export function drawTrail(doc, game) {
  const ents = trailEntities(game);
  doc.change('ARENA TRAIL', () => { ensureLayers(doc); for (const e of ents) doc.add({ ...e }); });
  return ents.length;
}

// ---- your match on a new sheet --------------------------------------------------------------------------------------------------------

const PAPER = { key: 'iso-a3', unit: 'mm', w: 420, h: 297, x0: 0, y0: 0 };
const pad2 = (n) => String(n).padStart(2, '0');
const clock = (s) => `${pad2(Math.floor(s / 60))}:${pad2(Math.floor(s % 60))}`;

/** The sheet's colors: yours green, your side's bots cyan, the others red, then a spread for free-for-all. */
function pathColor(game, a, n) {
  if (!a) return 8;
  if (a.id === game.player.id) return 3;
  if (game.mode === 'dm') return [1, 2, 6, 30, 140, 190, 210, 230, 250][n % 9];
  return a.team === game.player.team ? 4 : 1;
}

/**
 * The sheet's entities, in millimetres on an A3 landscape sheet: a border and title block, the plan of the level at a scale that fits,
 * every actor's path, your shots, a numbered ring for each frag, the pickups taken, and on the right the scoreboard, the numbers and the
 * list of frags. `meta` = { name, when, mode, difficulty, mapName, t } (t = the add-on's t(key, fills): the sheet's words come from the language files).
 */
export function sheetEntities(game, meta = {}) {
  const w = game.world, out = [], S = summary(game), tr = meta.t || ((k) => k);
  const T = (x, y, h, s, ha = 'left', layer = SHEET.frame, color) => out.push({ type: 'text', layer, x, y, h, rot: 0, s: String(s), ha, va: 'baseline', ...(color !== undefined ? { color } : {}) });
  const L = (x1, y1, x2, y2, layer = SHEET.frame, color) => out.push({ type: 'line', layer, x1, y1, x2, y2, ...(color !== undefined ? { color } : {}) });
  const P = (pts, layer, color, closed = false) => out.push({ type: 'poly', layer, closed, pts: pts.map((p) => ({ x: p.x, y: p.y })), ...(color !== undefined ? { color } : {}) });
  // border and title block
  const m = 10;
  P([{ x: m, y: m }, { x: PAPER.w - m, y: m }, { x: PAPER.w - m, y: PAPER.h - m }, { x: m, y: PAPER.h - m }], SHEET.frame, undefined, true);
  const tbx = 300, tby = m;
  L(tbx, tby, tbx, tby + 32); L(tbx, tby + 32, PAPER.w - m, tby + 32); L(tbx, tby + 16, PAPER.w - m, tby + 16);
  T(tbx + 3, tby + 24, 5, tr('sheet.title')); T(tbx + 3, tby + 19, 2.6, meta.name || tr('sheet.map-default'));
  T(tbx + 3, tby + 11, 3, tr('sheet.result', { result: S.winner === 'player' ? tr('sheet.win') : S.winner === 'bots' ? tr('sheet.loss') : tr('sheet.in-play'), you: S.you, bots: S.bots }));
  T(tbx + 3, tby + 4.5, 2.4, meta.when || '');
  // the plan, scaled to fit the left part of the sheet
  const ax0 = m + 8, ay0 = m + 12, aw = 270, ah = PAPER.h - 2 * m - 24;
  const k = Math.min(aw / w.width, ah / w.height);
  const ox = ax0 + (aw - w.width * k) / 2, oy = ay0 + (ah - w.height * k) / 2;
  const X = (x) => ox + x * k, Y = (y) => oy + y * k;
  const pt = (p) => ({ x: X(p.x), y: Y(p.y) });
  T(ax0, PAPER.h - m - 8, 4, tr('sheet.plan-of', { map: meta.mapName || tr('sheet.level') }), 'left');
  T(ax0, PAPER.h - m - 13, 2.4, tr('sheet.scale', { mm: k.toFixed(2) }));
  // walls
  for (const s of w.segs) {
    if (s.border) continue;
    L(X(s.ax), Y(s.ay), X(s.bx), Y(s.by), SHEET.plan, s.kind === 'glass' ? 4 : s.kind === 'low' ? 8 : 7);
  }
  P([{ x: X(0), y: Y(0) }, { x: X(w.width), y: Y(0) }, { x: X(w.width), y: Y(w.height) }, { x: X(0), y: Y(w.height) }], SHEET.plan, 7, true);
  // pickups
  for (const p of game.log.pickups) out.push({ type: 'circle', layer: SHEET.marks, cx: X(p.x), cy: Y(p.y), r: 0.9, color: p.kind === 'health' ? 3 : p.kind === 'armor' ? 5 : 2 });
  // paths: every actor, yours heavier
  const ids = Object.keys(game.log.paths), byId = new Map(game.actors.map((a) => [String(a.id), a]));
  ids.forEach((id, n) => {
    const a = byId.get(id), arr = game.log.paths[id], runs = [[]];
    for (const p of arr) { if (p.jump) runs.push([]); runs[runs.length - 1].push(pt(p)); }
    for (const r of runs) if (r.length > 1) P(r, SHEET.paths, pathColor(game, a, n));
  });
  // your shots
  for (const s of game.log.shots) if (s.by === game.player.id) L(X(s.x1), Y(s.y1), X(s.x2), Y(s.y2), SHEET.marks, s.hit ? 2 : 9);
  // frags, numbered
  const kills = game.log.kills;
  kills.forEach((q, i) => {
    out.push({ type: 'circle', layer: SHEET.marks, cx: X(q.x), cy: Y(q.y), r: 1.8, color: q.killer === game.player.id ? 3 : 1 });
    T(X(q.x) + 2.4, Y(q.y) + 1, 1.8, i + 1, 'left', SHEET.marks, q.killer === game.player.id ? 3 : 1);
  });
  // start
  const st = game.trail[0]; if (st) out.push({ type: 'circle', layer: SHEET.marks, cx: X(st.x), cy: Y(st.y), r: 1.4, color: 3 });
  // the right column
  const rx = 300, rw = PAPER.w - m - rx;
  let y = PAPER.h - m - 10;
  T(rx + 3, y, 4, tr('sheet.scoreboard')); y -= 7;
  T(rx + 3, y, 2.4, tr('sheet.col-name')); T(rx + 40, y, 2.4, tr('sheet.col-frags'), 'right'); T(rx + 58, y, 2.4, tr('sheet.col-deaths'), 'right'); T(rx + 74, y, 2.4, tr('sheet.col-team'), 'right'); y -= 2; L(rx + 3, y, rx + rw - 3, y); y -= 5;
  for (const r of scoreboard(game).slice(0, 14)) {
    T(rx + 3, y, 2.4, r.you ? tr('sheet.you') : r.name, 'left', SHEET.frame, r.you ? 3 : undefined); T(rx + 40, y, 2.4, r.frags, 'right'); T(rx + 58, y, 2.4, r.deaths, 'right');
    T(rx + 74, y, 2.4, game.mode === 'dm' ? '-' : r.team === game.player.team ? tr('sheet.ours') : tr('sheet.theirs'), 'right'); y -= 4.2;
  }
  y -= 4; T(rx + 3, y, 4, tr('sheet.the-match')); y -= 6;
  const row = (a, b) => { T(rx + 3, y, 2.4, a); T(rx + rw - 3, y, 2.4, b, 'right'); y -= 4.2; };
  row(tr('sheet.mode'), ({ dm: tr('sheet.mode-dm'), tdm: tr('sheet.mode-tdm'), survival: tr('sheet.mode-survival') })[game.mode] || game.mode);
  row(tr('sheet.difficulty'), game.skill);
  row(tr('sheet.time'), clock(game.t));
  row(tr('sheet.your-shots'), game.shots); row(tr('sheet.hits'), game.hits); row(tr('sheet.accuracy'), `${Math.round(S.accuracy * 100)} %`);
  row(tr('sheet.pickups-taken'), game.log.pickups.length);
  if (game.mode === 'survival') { row(tr('sheet.wave'), tr('sheet.wave-of', { wave: S.wave, max: S.waveMax })); row(tr('sheet.lives-left'), Math.max(0, S.lives)); }
  y -= 4; T(rx + 3, y, 4, tr('sheet.frags')); y -= 6;
  for (const [i, q] of kills.slice(0, 14).entries()) {
    const kn = game.actors.find((a) => a.id === q.killer), vn = game.actors.find((a) => a.id === q.victim);
    T(rx + 3, y, 2.2, `${i + 1}`); T(rx + 9, y, 2.2, `${clock(q.t)}  ${kn ? (kn === game.player ? tr('sheet.you') : kn.name) : '-'} > ${vn ? (vn === game.player ? tr('sheet.you') : vn.name) : '?'}  ${q.weapon === 'grenade' ? tr('sheet.grenade') : (WEAPONS[q.weapon] || { name: q.weapon }).name}`, 'left', SHEET.frame, q.killer === game.player.id ? 3 : undefined);
    y -= 3.8; if (y < m + 62) break;
  }
  // legend
  const ly = m + 54;   // above the title block (it runs to m + 32)
  T(rx + 3, ly, 2.4, tr('sheet.legend')); L(rx + 3, ly - 4, rx + 13, ly - 4, SHEET.paths, 3); T(rx + 16, ly - 5, 2.2, tr('sheet.legend-path'));
  L(rx + 3, ly - 8, rx + 13, ly - 8, SHEET.paths, 4); T(rx + 16, ly - 9, 2.2, game.mode === 'dm' ? tr('sheet.legend-bots') : tr('sheet.legend-side'));
  L(rx + 3, ly - 12, rx + 13, ly - 12, SHEET.paths, 1); T(rx + 16, ly - 13, 2.2, game.mode === 'dm' ? tr('sheet.legend-others') : tr('sheet.legend-other-side'));
  L(rx + 3, ly - 16, rx + 13, ly - 16, SHEET.marks, 2); T(rx + 16, ly - 17, 2.2, tr('sheet.legend-shots'));
  return out;
}

/**
 * Put your match on a NEW sheet (an A3 landscape layout) of the open drawing: one undo step takes the whole sheet away again.
 * Returns { name, count, layout }. The caller decides whether to open the sheet (doc.setSpace(layout)).
 */
export function drawSheet(doc, game, meta = {}) {
  const tr = meta.t || ((k) => k);
  let n = 1;
  while (doc.layouts.some((l) => l.name === tr('sheet.layout-name', { n }))) n++;
  const name = tr('sheet.layout-name', { n });
  const ents = sheetEntities(game, { ...meta, name });
  const layout = { name, paper: { ...PAPER }, entities: new Map() };
  doc.change('ARENASHEET', () => {
    ensureLayers(doc);
    doc.setLayouts([...doc.layouts, layout]);
    for (const e of ents) doc.add({ ...e }, layout.entities);
  });
  return { name, count: ents.length, layout };
}
