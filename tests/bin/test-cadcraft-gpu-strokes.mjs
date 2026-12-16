#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// module: standalone
// lane: light
// time-limit: 60
/**
 * test-cadcraft-gpu-strokes.mjs: an object's own caps, joins and dashes (api.strokes) in the GPU-drawn view, 0.15 VX.8b.
 *   node bin/test-cadcraft-gpu-strokes.mjs [--build dev] [--verbose]
 * The picture for the card (blockforms.js RunList with geo): a styled object stays a canvas path (`cv`) and is not packed as records, a plain one
 * is packed as before; the dashes are cut on the processor into separate pieces; glpaint.js strokes a `cv` batch on the canvas with the object's
 * cap, join and miter limit, in its place in the order (what the card drew so far is laid on the canvas first). No browser, no card (that is
 * tools/addons-test/browser-gpu-strokes.mjs). Ends with one line "N passed, M failed".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const VERBOSE = args.includes('--verbose');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' - ' + extra : '')); } };
const section = (s) => console.log('\n' + s);
console.warn = () => {};
globalThis.Path2D ||= class { constructor() { this.calls = []; } moveTo(...a) { this.calls.push(['m', ...a]); } lineTo(...a) { this.calls.push(['l', ...a]); } closePath() {} arc(...a) { this.calls.push(['a', ...a]); } rect() {} bezierCurveTo() {} quadraticCurveTo() {} addPath() {} };

const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const Walk = await load('walk.js');
const BF = await load('blockforms.js');
const VS = await load('vectorfx/stroke.js');
const GP = await load('glpaint.js');

const line = (x1, y1, x2, y2, extra = {}) => ({ type: 'line', x1, y1, x2, y2, color: 1, ...extra });
const build = (ents, geo) => {
  const d = new Doc(); const ids = [];
  d.change('t', () => { for (const e of ents) ids.push(d.add(e).id); });
  const list = new BF.RunList({ origin: { x: 0, y: 0 }, ext: { minX: 0, minY: 0, maxX: 100, maxY: 100 }, maxRuns: 256, lod: false, geo });
  Walk.walk(d, [...d.entities.values()], list.sink(), { screen: true });
  return list.finish();
};
const styled = (e, s) => VS.withStroke(e, s);

section('the picture for the card');
{
  const runs = build([line(0, 0, 50, 0), styled(line(0, 10, 50, 10), { cap: 'square', join: 'bevel', miterLimit: 3 }), line(0, 20, 50, 20)], true);
  const L = runs.flatMap((r) => r.lines);
  const cv = L.filter((e) => e.cv), plain = L.filter((e) => !e.cv);
  ok(cv.length === 1 && cv[0].cap === 'square' && cv[0].join === 'bevel' && cv[0].miter === 3, 'the styled object is one batch kept as a canvas path with its cap, join and miter limit', JSON.stringify(L.map((e) => [e.cv, e.cap, e.join])));
  ok(cv[0].path && typeof cv[0].path.moveTo === 'function' && !cv[0].g, 'its path stays (a canvas path) and it is not packed as records');
  ok(plain.length >= 1 && plain.every((e) => e.g && e.g.count > 0 && !e.path && e.cap === undefined), 'the plain objects are packed as records as before, with no cap or join');
  ok(runs.length === 1, 'one draw-order run (the styled batch is in the order the objects were made)');
}
{
  const runs = build([styled(line(0, 0, 100, 0), { cap: 'round', dash: [10, 5] })], true);
  const e = runs.flatMap((r) => r.lines).find((x) => x.cv);
  ok(!e, 'a dash alone (round caps, miter join as the default look) is not a canvas batch: the dashes are already pieces for the card', JSON.stringify(runs.flatMap((r) => r.lines).map((x) => [x.cv, x.cap])));
}
{
  const runs = build([styled(line(0, 0, 100, 0), { cap: 'butt', dash: [10, 5] })], true);
  const e = runs.flatMap((r) => r.lines).find((x) => x.cv);
  const moves = e ? e.path.calls.filter((c) => c[0] === 'm') : [];
  ok(e && moves.length === 7 && Math.abs(moves[1][1] - 15) < 1e-9 && Math.abs(moves[6][1] - 90) < 1e-9, 'dash 10 on, 5 off over 100 units: 7 pieces, cut on the processor, each its own piece with its cap', moves.map((m) => m[1]).join());
}
{
  const runs = build([line(0, 0, 50, 0), styled(line(0, 10, 50, 10), { cap: 'square' })], false);
  const L = runs.flatMap((r) => r.lines);
  ok(L.every((e) => !e.cv) && L.some((e) => e.cap === 'square') && L.every((e) => e.path && !e.g), 'without the card (canvas pictures) nothing changes: the `cap` stays on the batch, no `cv`');
}

section('glpaint.js strokes a styled batch in its place');
{
  const calls = [];
  const gp = Object.create(GP.GlPaint.prototype);
  gp.dots = null;
  gp.rg = [];
  gp.batch = (g) => calls.push('batch:' + g);
  gp.flush = () => calls.push('flush');
  const ctx = new Proxy({}, { get: (t, k) => t[k], set: (t, k, v) => { t[k] = v; if (['lineCap', 'lineJoin', 'miterLimit', 'lineWidth', 'strokeStyle', 'globalAlpha'].includes(k)) calls.push(k + '=' + v); return true; } });
  ctx.save = () => calls.push('save'); ctx.restore = () => calls.push('restore'); ctx.setTransform = (...a) => calls.push('T' + a.join(' ')); ctx.stroke = (p) => calls.push('stroke:' + (p === path ? 'path' : '?'));
  const path = new Path2D();
  const view = { ink: (c) => '#c' + c, penLw: (w) => w };
  gp.F = { ctx, view, lwOn: false, ppm: 0, d: 2 };
  const P = [4, 0, 0, 4, 10, 20];
  gp.lines([{ g: 'A', cls: 0 }, { cv: true, path, color: 1, lw: -3, alpha: 0.5, cap: 'square', join: 'bevel', miter: 3, cls: 0 }, { g: 'B', cls: 0 }], 0, 3, P, 4, 0);
  const s = calls.join(' | ');
  ok(calls[0] === 'batch:A' && calls[1] === 'flush' && calls[calls.length - 1] === 'batch:B', 'the card draws what came before, lays it on the canvas, the canvas strokes the styled batch, the card goes on with what comes after', s);
  ok(s.includes('lineCap=square') && s.includes('lineJoin=bevel') && s.includes('miterLimit=3') && s.includes('stroke:path') && s.includes('T4 0 0 4 10 20'), 'the batch is stroked through the list matrix with its cap, join and miter limit', s);
  ok(s.includes('lineWidth=0.5') && s.includes('globalAlpha=0.5') && s.includes('strokeStyle=#c1'), 'one device pixel of width per pixel (d 2 over the matrix scale 4), its alpha and its color', s);
  ok(s.indexOf('save') < s.indexOf('stroke:') && s.indexOf('stroke:') < s.indexOf('restore'), 'saved and restored: the canvas clip and state are as they were');
  calls.length = 0;
  gp.lines([{ cv: true, path, color: 1, lw: -3, alpha: 1, cls: 0 }], 0, 1, P, 4, 1);
  ok(calls.length === 0, 'a batch below the level of detail (under a pixel) is skipped, as every batch is');
  calls.length = 0;
  gp.F.lwOn = true; gp.F.ppm = 3;
  gp.lines([{ cv: true, path, color: 1, lw: 0.5, alpha: 1, cls: 0 }], 0, 1, P, 4, 0);
  ok(/lineWidth=\d/.test(calls.join()) && !calls.join().includes('lineCap=undefined'), 'with lineweights shown the width follows the pen (no undefined cap or join)', calls.join(' | '));
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
