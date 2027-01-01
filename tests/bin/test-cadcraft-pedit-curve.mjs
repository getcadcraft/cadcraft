#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-pedit-curve.mjs — PEDIT's Fit and Spline: the corners a curve was made from go with it when it moves, turns, scales or is mirrored, so
 * Decurve brings them back where the curve is; a curve that was cut has none; tapering segments stay tapered (spline-cmd.js curvePoly, geom.js uncurved).
 * Usage: node bin/test-cadcraft-pedit-curve.mjs        (npm test; or node tests/bin/test-cadcraft-pedit-curve.mjs from the clone)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIRROR = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const APP = fs.existsSync(MIRROR) ? MIRROR : path.join(ROOT, '..', 'app');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const G = await load('geom.js');
const { Doc } = await load('doc.js');
const Cmd = await load('commands.js');
const { curvePoly, decurvePoly, reversePoly } = await load('spline-cmd.js');

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const R = (v) => +(+v).toFixed(3) + 0;
const at = (e) => e.pts.map((p) => R(p.x) + ',' + R(p.y)).join(' ');
const wide = (e) => e.pts.map((p) => (p.sw === undefined ? '-' : R(p.sw) + ' ' + R(p.ew))).join(' | ');
const poly = (pts, more = {}) => ({ id: 1, type: 'poly', layer: '0', closed: false, pts: pts.map(([x, y, sw, ew]) => ({ x, y, b: 0, ...(sw === undefined ? {} : { sw, ew }) })), ...more });
const zig = poly([[0, 0], [10, 5], [20, 0], [30, 5]]);

// the corners follow
for (const kind of ['fit', 'cubic']) {
  const c = curvePoly(zig, kind), back = (e) => at(decurvePoly(e));
  same(back(c), at(zig), kind + ': Decurve brings the corners back');
  same(back(G.txEntity(c, G.mTranslate(100, 50))), '100,50 110,55 120,50 130,55', kind + ', moved');
  same(back(G.txEntity(c, G.mAbout({ x: 0, y: 0 }, G.mRotate(Math.PI / 2)))), '0,0 -5,10 0,20 -5,30', kind + ', turned');
  same(back(G.txEntity(c, G.mScale(2, 2))), '0,0 20,10 40,0 60,10', kind + ', scaled');
  same(back(G.txEntity(c, G.mMirror({ x: 0, y: 0 }, { x: 0, y: 1 }))), '0,0 -10,5 -20,0 -30,5', kind + ', mirrored');
  same(back(reversePoly(c)), '30,5 20,0 10,5 0,0', kind + ', reversed');
  const first = c.pts[0], cut = G.breakEntity(c, { x: 15, y: 2.5 }, { x: 15, y: 2.5 });
  same(cut.map((e) => [e.frame, e.curve, decurvePoly(e) === e, at(e).startsWith(at({ pts: [first] })) || at(e).endsWith('30,5')]), [[undefined, undefined, true, true], [undefined, undefined, true, true]], kind + ', broken: the pieces are ordinary polylines');
  same([G.offsetEntity(c, 1, { x: 10, y: 20 })?.frame, G.polyCorners(c, 'fillet', 0.1).e.frame], [undefined, undefined], kind + ', offset or filleted: an ordinary polyline');
}

{   // STRETCH: a curve wholly inside the window moves with all its corners, also the ones outside it
  const c = curvePoly(poly([[0, 0], [0, 12], [10, 12], [10, 0]]), 'cubic'), inside = (y) => (p) => p.x > -1 && p.x < 11 && p.y > -1 && p.y < y;
  same(at(decurvePoly(G.stretchEntity(c, inside(10), 20, 0))), '20,0 20,12 30,12 30,0', 'STRETCH of a whole curve');
  same(at(decurvePoly(G.stretchEntity(c, inside(5), 0, -3))), '0,-3 0,12 10,12 10,-3', 'STRETCH of its ends');
}

// tapering segments
const taper = poly([[0, 0, 0, 4], [10, 5, 4, 4], [20, 0, 6, 2], [30, 5, 0, 0]]);
{ const f = curvePoly(taper, 'fit', 2); same(wide({ pts: f.pts.slice(0, -1) }), '0 2 | 2 4 | 4 4 | 4 4 | 6 4 | 4 2', 'fit: each part tapers as its segment did'); same(wide(decurvePoly(f)), wide(taper), 'fit, decurved: the widths are back'); }
{ const s = curvePoly(taper, 'cubic'), n = s.pts.length - 1; same([R(s.pts[0].sw), R(s.pts[n - 1].ew), s.pts.slice(0, n).every((p, j) => Math.abs(p.sw - 2 * j / n) < 1e-9)], [0, 2, true], 'spline: an even taper from the first width to the last'); same(wide(decurvePoly(s)), wide(taper), 'spline, decurved: the widths are back'); }
{ const f = curvePoly(poly([[0, 0, 1, 2], [10, 0, 2, 3], [10, 10, 3, 1]], { closed: true }), 'fit', 2); same(wide(f), '1 1.5 | 1.5 2 | 2 2.5 | 2.5 3 | 3 2 | 2 1', 'fit of a closed one'); }
same([curvePoly({ ...zig, w: 3 }, 'fit').w, wide(curvePoly({ ...zig, w: 3 }, 'fit', 1))], [3, '- | - | - | -'], 'one width for all stays one width');

// at the command line
{
  const doc = new Doc(), said = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => said.push(String(s)), prompt() {}, preview() {}, onCommand() {}, setSelection(s) { this.selection = new Set(s); }, pickAt: () => null, view: { scale: 1 } };
  const eng = new Cmd.Engine(doc, host), type = async (...list) => { for (const a of list) { eng.text(a); await wait(3); } };
  doc.change('PLINE', () => doc.add({ ...taper, id: undefined }));
  const one = () => doc.all()[0], pick = () => { host.selection = new Set([one().id]); };
  pick(); eng.run('PEDIT'); await wait(3); await type('F', 'X');
  pick(); eng.run('MOVE'); await wait(3); await type('0,0', '100,0');
  same([one().curve, R(one().pts[0].x)], ['fit', 100], 'PEDIT Fit, then MOVE');
  pick(); eng.run('PEDIT'); await wait(3); await type('D', 'X');
  same([at(one()), wide(one()), one().frame === undefined], ['100,0 110,5 120,0 130,5', wide(taper), true], 'then PEDIT Decurve: the corners are where the curve was');
  pick(); eng.run('PEDIT'); await wait(3); await type('S', 'W', '2', 'D', 'X');
  same([one().w, wide(one())], [2, '- | - | - | -'], 'PEDIT Spline, Width, Decurve: the new width stays');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
