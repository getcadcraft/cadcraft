#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-pline-widths-kept.mjs — a polyline with tapering segments keeps its widths when it is broken, trimmed, extended, filleted, chamfered,
 * joined or reversed (geom.js partWidths, taperOn, joinEntities; spline-cmd.js reversePoly), and a joined polyline keeps the look of its first piece.
 * Usage: node bin/test-cadcraft-pline-widths-kept.mjs        (npm test; or node tests/bin/test-cadcraft-pline-widths-kept.mjs from the clone)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIRROR = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const APP = fs.existsSync(MIRROR) ? MIRROR : path.join(ROOT, '..', 'app');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { breakEntity, trimSplit, trimResult, pieceEntity, extendEntity, cornerTarget, filletPair, chamferPair, polyCorners, joinEntities } = await load('geom.js');
await load('commands.js');
const { reversePoly } = await load('spline-cmd.js');

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const R = (v) => +(+v).toFixed(4) + 0;
/** Each segment as "x,y start end" (its vertex and its widths), the polyline's one width first when it has one. */
const segs = (e) => (!e ? 'nothing' : [...(e.w ? ['w ' + R(e.w)] : []), ...(e.closed ? e.pts : e.pts.slice(0, -1)).map((p) => `${R(p.x)},${R(p.y)} ${p.sw === undefined ? '-' : R(p.sw)} ${p.ew === undefined ? '-' : R(p.ew)}`)].join(' | '));
const all = (list) => (list || []).map(segs);
const V = (x, y, sw, ew, b = 0) => ({ x, y, b, ...(sw === undefined ? {} : { sw, ew }) });
const poly = (pts, more = {}) => ({ id: 1, type: 'poly', layer: '0', closed: false, pts, ...more });
const line = (x1, y1, x2, y2, id = 9, more = {}) => ({ id, type: 'line', layer: '0', x1, y1, x2, y2, ...more });

const arrow = poly([V(0, 0, 0, 4), V(10, 0, 4, 2), V(20, 0, 2, 2)]);            // 0 to 4, then 4 to 2

// BREAK
same(all(breakEntity(arrow, { x: 5, y: 0 }, { x: 15, y: 0 })), ['0,0 0 2', '15,0 3 2'], 'BREAK: each piece has the widths it had there');
same(all(breakEntity(arrow, { x: 5, y: 0 }, { x: 5, y: 0 })), ['0,0 0 2', '5,0 2 4 | 10,0 4 2'], 'BREAK at one point');
same(all(breakEntity(poly([V(0, 0), V(10, 0), V(20, 0)], { w: 3 }), { x: 5, y: 0 }, { x: 15, y: 0 })), ['w 3 | 0,0 - -', 'w 3 | 15,0 - -'], 'BREAK: one width for all stays one width');
same(all(breakEntity(poly([V(0, 0, 1, 1), V(10, 0, 1, 5), V(10, 10, 5, 1), V(0, 10, 1, 1)], { closed: true }), { x: 10, y: 5 }, { x: 5, y: 10 })), ['5,10 3 1 | 0,10 1 1 | 0,0 1 1 | 10,0 1 3'], 'BREAK of a closed one');
{ const half = breakEntity(poly([V(0, 0, 0, 4, 1), V(10, 0, 4, 4)]), { x: 5, y: -5 }, { x: 5, y: -5 }); same([all(half), half.map((e) => R(e.pts[0].b))], [['0,0 0 2', '5,-5 2 4'], [0.4142, 0.4142]], 'BREAK in the middle of an arc segment'); }

// TRIM and EXTEND
{ const s = trimSplit(arrow, [line(5, -5, 5, 5, 7), line(15, -5, 15, 5, 8)], {}); same([segs(pieceEntity(s, 1)), all(trimResult(s, new Set([1])))], ['5,0 2 4 | 10,0 4 3', ['0,0 0 2', '15,0 3 2']], 'TRIM: the part cut out and what stays'); }
same(segs(extendEntity(arrow, [line(25, -5, 25, 5)], { x: 19, y: 0 }, {})), '0,0 0 4 | 10,0 4 1', 'EXTEND: the taper goes on at the same rate');
same(segs(extendEntity(arrow, [line(45, -5, 45, 5)], { x: 19, y: 0 }, {})), '0,0 0 4 | 10,0 4 0', 'EXTEND: a taper never goes below nothing');
same(segs(extendEntity(arrow, [line(-5, -5, -5, 5)], { x: 1, y: 0 }, {})), '-5,0 0 4 | 10,0 4 2', 'EXTEND at the start');
same(segs(extendEntity(poly([V(0, 0), V(10, 0)], { w: 2 }), [line(25, -5, 25, 5)], { x: 9, y: 0 }, {})), 'w 2 | 0,0 - -', 'EXTEND: one width for all stays');

// FILLET and CHAMFER
const corner = poly([V(0, 0, 0, 4), V(10, 0, 2, 6), V(10, 10, 6, 6)]);
const pick = (e, x, y) => cornerTarget(e, { x, y });
{ const a = pick(corner, 5, 0), b = pick(corner, 10, 5);
  same(segs(filletPair(a, b, 5).edits?.[0]), '0,0 0 2 | 5,0 2 4 | 10,5 4 6', 'FILLET: the arc goes from the one width to the other');
  same(segs(chamferPair(a, b, { method: 'D', d1: 2.5, d2: 5 }).edits?.[0]), '0,0 0 3 | 7.5,0 3 4 | 10,5 4 6', 'CHAMFER: and so does the cut'); }
same(segs(polyCorners(corner, 'fillet', 5).e), '0,0 0 2 | 5,0 2 4 | 10,5 4 6', 'FILLET Polyline');
same(segs(polyCorners(polyCorners(corner, 'fillet', 5).e, 'fillet', 2).e), '0,0 0 3.2 | 8,0 3.2 2.8 | 10,2 2.8 6', 'FILLET Polyline again with another radius: as if it were the first');
{ const e = poly([V(0, 0, undefined), { x: 10, y: 0, b: 0, ew: 3 }, V(10, 5), V(20, 5)]); e.pts[0].ew = 4; same(segs(filletPair(cornerTarget(e, { x: 5, y: 0 }), cornerTarget(e, { x: 10, y: 3 }), 5).edits?.[0]), '0,0 0 2 | 5,0 2 3 | 10,5 - -', 'FILLET that uses up a segment: the next one stays without a width'); }
{ const box = poly([V(0, 0, 0, 10), V(10, 0, 0, 10), V(10, 10, 0, 10), V(0, 10, 0, 10)], { closed: true });
  same(segs(polyCorners(box, 'chamfer', { method: 'D', d1: 1, d2: 2 }).e), '0,1 9 2 | 2,0 2 9 | 9,0 9 2 | 10,2 2 9 | 10,9 9 2 | 8,10 2 9 | 1,10 9 2 | 0,8 2 9', 'CHAMFER Polyline of a closed one'); }
same(segs(polyCorners(poly([V(0, 0), V(10, 0), V(10, 10)], { w: 2 }), 'fillet', 5).e), 'w 2 | 0,0 - - | 5,0 - - | 10,5 - -', 'FILLET Polyline: one width for all stays');
{ const r = filletPair(pick(poly([V(0, 0, 0, 4), V(10, 0, 4, 4)]), 2, 0), pick(line(8, 2, 8, 12), 8, 10), 0); same(all(r.edits.filter((e) => e.type === 'poly')), ['0,0 0 3.2'], 'FILLET with a line: the shortened end has the width it had there'); }

// JOIN
{ const j = joinEntities([poly([V(0, 0, 0, 4), V(10, 0, 4, 4)]), line(10, 0, 20, 0, 2)]).results[0]?.to; same(segs(j), '0,0 0 4 | 10,0 0 0', 'JOIN: a tapered polyline and a line'); }
{ const j = joinEntities([poly([V(0, 0, 0, 4), V(10, 0, 4, 4)]), { ...poly([V(30, 0, 1, 2), V(10, 0, 2, 2)]), id: 2 }]).results[0]?.to; same(segs(j), '0,0 0 4 | 10,0 2 1', 'JOIN: a piece drawn the other way has its widths turned round'); }
{ const a = poly([V(0, 0), V(10, 0)], { w: 2 }), b = { ...poly([V(10, 0), V(10, 10)], { w: 2 }), id: 2 }; same(segs(joinEntities([a, b]).results[0]?.to), 'w 2 | 0,0 - - | 10,0 - -', 'JOIN: two of one width keep it');
  same(segs(joinEntities([a, { ...b, w: 3 }]).results[0]?.to), '0,0 2 2 | 10,0 3 3', 'JOIN: two of different widths keep their own'); }
{ const j = joinEntities([line(0, 0, 10, 0, 1, { lt: 'HIDDEN', lts: 2, lw: 50, tr: 30 }), line(10, 0, 10, 10, 2)]).results[0]?.to; same([j.lt, j.lts, j.lw, j.tr], ['HIDDEN', 2, 50, 30], 'JOIN keeps the linetype, its scale, the lineweight and the transparency of the first piece'); }
same(joinEntities([line(0, 0, 10, 0, 1), line(10, 0, 10, 10, 2)]).results[0]?.to, { type: 'poly', layer: '0', color: null, closed: false, pts: [V(0, 0), V(10, 0), V(10, 10)] }, 'JOIN: plain lines give a plain polyline');

// PEDIT Reverse
same(segs(reversePoly(corner)), '10,10 6 2 | 10,0 4 0', 'Reverse: the widths run the other way too');
same(segs(reversePoly(reversePoly(corner))), segs(corner), 'Reverse twice is as it was');
{ const box = poly([V(0, 0, 1, 2), V(10, 0, 3, 4), V(10, 10, 5, 6)], { closed: true }); same(segs(reversePoly(box)), '10,10 4 3 | 10,0 2 1 | 0,0 6 5', 'Reverse of a closed one'); }

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
