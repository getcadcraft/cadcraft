#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-curved-volumes.mjs — EXTRUDE (straight or with a taper) and SWEEP give the volume of the true curves, not of the flat
 * steps they are drawn with. Known volumes are worked out here; the others are compared with the same solid drawn in very fine steps.
 * Usage: node bin/test-cadcraft-curved-volumes.mjs
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const I18n = await load('i18n.js');
const { default: EN } = await import(pathToFileURL(path.join(APP, 'lang/en.json')).href, { with: { type: 'json' } });
I18n.init({ strings: EN });
const { Doc } = await load('doc.js');
const { Engine } = await load('commands.js');
const M3 = await load('model3d.js');
const S3 = await load('shapes3d.js');
const { writeDxf, readDxf } = await load('dxf.js');
console.error = () => {};

let passed = 0, failed = 0;
const ok = (cond, what, more = '') => { if (cond) passed++; else { failed++; console.log(`  FAIL ${what}${more ? ' — ' + more : ''}`); } };
const PI = Math.PI, TAU = 2 * PI, CURVES = 'from the true curves';

/** Add the objects, then run the command on the first; `at` clicks a point first asked for (a path). → {doc, said, v, curve} */
async function run(objects, lines, { units = '', at = null } = {}) {
  const doc = new Doc();
  if (units) doc.meta.units = units;
  const log = [];
  const host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), shift: false,
    print: (s) => log.push(s), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: () => null, pickWindow: () => [], zoomExtents: () => {}, zoomWindow: () => {}, saveBlob: () => {},
  };
  const eng = new Engine(doc, host), tick = () => new Promise((r) => setTimeout(r, 0));
  const type = async (...l) => { for (const x of l) { eng.text(x); await tick(); await tick(); } };
  const ids = [];
  doc.change('add', () => { for (const e of objects) ids.push(doc.add({ layer: '0', ...e }).id); });
  host.selection = new Set(at ? ids.slice(0, -1) : ids);
  if (at) host.pickAt = () => ids[ids.length - 1];
  await type(...lines);
  if (at) { eng.click(at); await tick(); await tick(); }
  const measure = (d) => { const s = M3.solidsOf(d.model3d); return { n: s.length, closed: s.every((x) => x.closed), v: s.reduce((a, x) => a + x.volume, 0) / d.model3d.k ** 3, curve: s.every((x) => x.curve) }; };
  return { doc, type, measure, said: log.join(' | '), log, ...measure(doc) };
}
const rel = (a, b) => Math.abs(a / b - 1);
const right = (r, want, what, tol = 1e-9) => ok(r.n === 1 && r.closed && r.curve && rel(r.v, want) < tol && r.said.includes(CURVES), what, `${r.v} for ${want} | ${r.said.slice(-160)}`);
const plain = (r, what) => ok(r.n === 1 && !r.curve && !r.said.includes(CURVES) && /cubic drawing units?\)/.test(r.said), what, r.said.slice(-160));

const circle = (r, cx = 0, cy = 0) => ({ type: 'circle', cx, cy, r });
const ellipse = (a, b, turn = 0) => ({ type: 'ellipse', cx: 3, cy: -2, mx: a * Math.cos(turn), my: a * Math.sin(turn), ratio: b / a, t0: 0, t1: TAU });
const poly = (pts, closed = true) => ({ type: 'poly', closed, pts: pts.map(([x, y, b = 0]) => ({ x, y, b })) });
const Q = Math.tan(PI / 8);   // the bulge of a quarter circle
const rounded = (w, h, r) => poly([[r, 0], [w - r, 0, Q], [w, r], [w, h - r, Q], [w - r, h], [r, h, Q], [0, h - r], [0, r, Q]]);
const mirrored = (e) => ({ ...e, pts: e.pts.map((p, i) => ({ x: -p.x, y: p.y, b: e.pts[i].b ? -e.pts[i].b : 0 })) });
const slot = poly([[0, 0], [40, 0, 1], [40, 20], [0, 20, 1]]);
const half = poly([[-10, 0], [10, 0, 1]]);   // a half disk: its arc meets the diameter at corners
const waist = poly([[0, 0], [60, 0], [60, 40], [40, 40, -1], [20, 40], [0, 40]]);   // a notch of a half circle, met at corners

console.log('EXTRUDE, straight up');
right(await run([ellipse(20, 10)], ['EXTRUDE', '30']), 6000 * PI, 'an ellipse 40 × 20');
right(await run([ellipse(20, 10, 0.7)], ['EXTRUDE', '-30']), 6000 * PI, 'turned, and down');
right(await run([ellipse(20, 10)], ['EXTRUDE', '30'], { units: 'inches' }), 6000 * PI, 'in inches');
right(await run([rounded(50, 30, 5)], ['EXTRUDE', '10']), 10 * (1500 - 25 * (4 - PI)), 'a rectangle with rounded corners');
right(await run([slot], ['EXTRUDE', '10']), 10 * (800 + 100 * PI), 'a slot');
right(await run([half], ['EXTRUDE', '10']), 500 * PI, 'a half disk');
right(await run([waist], ['EXTRUDE', '10']), 10 * (2400 - 50 * PI), 'an arc that goes in');
right(await run([poly([[0, 0, 1], [20, 0, 1]])], ['EXTRUDE', '10']), 1000 * PI, 'a circle drawn as two arcs');
right(await run([circle(10)], ['EXTRUDE', '30']), 3000 * PI, 'a circle, as before');
{
  const r = await run([poly([[0, 0], [50, 0], [50, 50], [0, 50]])], ['EXTRUDE', '30']);
  ok(rel(r.v, 75000) < 1e-12 && !r.curve && !r.said.includes(CURVES), 'straight sides: the solid is exact as it is, and nothing is said of curves', r.said);
}

console.log('EXTRUDE with a taper');
const lean = (deg, h) => h * Math.tan(deg * PI / 180), cone = (r, d, h) => PI * h / 3 * (r * r + r * (r - d) + (r - d) ** 2);
right(await run([circle(10)], ['EXTRUDE', 'T', '5', '30']), cone(10, lean(5, 30), 30), 'a circle: the frustum of a cone, 7167.5136');
right(await run([circle(10)], ['EXTRUDE', 'T', '-5', '30']), cone(10, -lean(5, 30), 30), 'and widening');
right(await run([circle(10)], ['EXTRUDE', 'T', '5', '-30']), cone(10, lean(5, 30), 30), 'and down');
{
  // the shape's corners go by the miter and its rounded corners stay round: (w − 2d)(h − 2d) − (4 − π)(r − d)², summed over the height
  const d = lean(4, 20), area = (x) => (50 - 2 * x) * (30 - 2 * x) - (4 - PI) * (5 - x) ** 2, want = 20 / 6 * (area(0) + 4 * area(d / 2) + area(d));
  right(await run([rounded(50, 30, 5)], ['EXTRUDE', 'T', '4', '20']), want, 'a rectangle with rounded corners');
  right(await run([mirrored(rounded(50, 30, 5))], ['EXTRUDE', 'T', '4', '20']), want, 'drawn the other way round');
}
/** The same solid with every curve in 1500 steps, measured on its own faces. */
const fine = (ring, h, deg) => { const m = new Doc().model3d; m.change('x', () => S3.makeTapered(m, ring.map(([x, y]) => [x / 1000, y / 1000]), 0, h / 1000, deg * PI / 180)); return M3.solidsOf(m)[0].volume * 1e9; };
{
  const e = ellipse(20, 10, 0.4), ring = [];
  for (let i = 0; i < 1500; i++) { const a = i / 1500 * TAU, c = Math.cos(a), s = Math.sin(a); ring.push([e.cx + e.mx * c - e.my * e.ratio * s, e.cy + e.my * c + e.mx * e.ratio * s]); }
  right(await run([e], ['EXTRUDE', 'T', '6', '15']), fine(ring, 15, 6), 'an ellipse, against 1500 steps', 1e-5);
  right(await run([e], ['EXTRUDE', 'T', '-12', '15']), fine(ring, 15, -12), 'widening', 1e-5);
}
{
  const ring = [], arc = (x, y, r, a0, a1) => { for (let i = 0; i <= 700; i++) { const a = a0 + (a1 - a0) * i / 700; ring.push([x + r * Math.cos(a), y + r * Math.sin(a)]); } };
  arc(40, 10, 10, -PI / 2, PI / 2); arc(0, 10, 10, PI / 2, 1.5 * PI);
  right(await run([slot], ['EXTRUDE', 'T', '10', '12']), fine(ring, 12, 10), 'a slot, against 1400 steps', 1e-5);
}
/** Once round an ellipse with the half axes a and b. */
const round = (a, b, n = 400000) => { let s = 0; for (let i = 0; i < n; i++) s += Math.hypot(a * Math.sin(i / n * TAU), b * Math.cos(i / n * TAU)); return s * TAU / n; };
{
  const d = lean(60, 10), want = 10 * (100 * PI + round(100, 1) * d / 2 + PI * d * d / 3);   // it grows by its length × d, and a circle of radius d
  right(await run([ellipse(100, 1)], ['EXTRUDE', 'T', '-60', '10']), want, 'a very flat ellipse, widening');
}
plain(await run([ellipse(100, 5)], ['EXTRUDE', 'T', '20', '1']), 'an ellipse moved in by more than the radius at its ends: flat steps');
{
  // two squares with rounded corners joined by a strip 4 wide, and a frame with a slit 2 wide: what the taper closes runs into itself
  const joined = poly([[5, 0], [30, 0], [30, 18], [60, 18], [60, 0], [85, 0, Q], [90, 5], [90, 40], [60, 40], [60, 22], [30, 22], [30, 40], [0, 40], [0, 5, Q]]);
  const slit = poly([[5, 0], [60, 0], [60, 19], [50, 19], [50, 10], [10, 10], [10, 40], [50, 40], [50, 21], [60, 21], [60, 50], [0, 50], [0, 5, Q]]);
  ok((await run([joined], ['EXTRUDE', 'T', '10', '10'])).curve && (await run([slit], ['EXTRUDE', 'T', '-5', '10'])).curve, 'a narrow strip and a slit that stay open: the true curves');
  plain(await run([joined], ['EXTRUDE', 'T', '15', '10']), 'the strip closes: flat steps');
  plain(await run([slit], ['EXTRUDE', 'T', '-15', '10']), 'the slit closes: flat steps');
}
plain(await run([half], ['EXTRUDE', 'T', '5', '10']), 'an arc that meets a side at a corner: the volume of the flat steps, and no word of true curves');
{
  const r = await run([circle(10), { ...half, pts: half.pts.map((p) => ({ ...p, x: p.x + 50 })) }], ['EXTRUDE', 'T', '5', '10']);
  ok(r.n === 2 && !r.said.includes(CURVES), 'one of two known: the sum does not claim it', r.said.slice(-160));
}

console.log('SWEEP');
const sweep = (profile, along, at) => run([profile, along], ['SWEEP'], { at });
right(await sweep(circle(2), { type: 'line', x1: 0, y1: 50, x2: 30, y2: 90 }, { x: 0, y: 50 }), 4 * PI * 50, 'a pipe along a line');
right(await sweep(circle(2), poly([[0, 50], [100, 50], [100, 150]], false), { x: 0, y: 50 }), 4 * PI * 200, 'a pipe along an L, mitered');
right(await sweep(circle(2), poly([[0, 50], [90, 50, Q], [100, 60], [100, 150]], false), { x: 0, y: 50 }), 4 * PI * (180 + 5 * PI), 'a pipe round a bend');
right(await sweep(circle(2), circle(20, 100, 100), { x: 120, y: 100 }), 4 * PI * 40 * PI, 'a ring (torus)');
right(await sweep(poly([[0, 0], [4, 0], [4, 6], [0, 6]]), { type: 'arc', cx: 100, cy: 100, r: 30, a0: -1, a1: 0.5 }, { x: 130, y: 100 }), 24 * 45, 'a flat bar along an arc over angle 0');
right(await sweep(ellipse(3, 2), circle(20, 100, 100), { x: 120, y: 100 }), 6 * PI * 40 * PI, 'an ellipse round a circle');
right(await sweep(circle(2), ellipse(60, 20), { x: 63, y: -2 }), 4 * PI * round(60, 20), 'a pipe round an ellipse');
right(await sweep(circle(2), { ...ellipse(60, 20), t1: 0 }, { x: 63, y: -2 }), 4 * PI * round(60, 20), 'and round one kept as from 0 to 0');
right(await sweep(circle(2.9), circle(3, 100, 100), { x: 103, y: 100 }), 2.9 ** 2 * PI * 6 * PI, 'a ring that nearly closes its hole');
plain(await sweep(poly([[0, 0], [20, 20, 0.5], [20, 0], [0, 10]]), { type: 'line', x1: 0, y1: 50, x2: 30, y2: 90 }, { x: 0, y: 50 }), 'a shape that crosses itself: flat steps');
plain(await sweep(circle(5), circle(3, 100, 100), { x: 103, y: 100 }), 'a ring thicker than its circle runs into itself: flat steps');
plain(await sweep(circle(5), poly([[100, 50], [190, 50, Q], [193, 53], [193, 150]], false), { x: 100, y: 50 }), 'a bend tighter than the pipe: flat steps');
plain(await sweep(circle(2), poly([[100, 0], [200, 0, 1], [200, 40], [150, 40], [150, -40]], false), { x: 100, y: 0 }), 'a path that crosses itself: flat steps');
plain(await sweep(circle(5), poly([[100, 0], [150, 0, 1], [150, 8], [100, 8]], false), { x: 100, y: 0 }), 'a path that comes back closer than the pipe is wide: flat steps');
plain(await sweep(circle(2), poly([[0, 50], [60, 50, 0.3], [60, 90]], false), { x: 0, y: 50 }), 'a path whose arc starts at a corner: flat steps, and no word of true curves');
{
  const r = await sweep(poly([[0, 0], [4, 0], [4, 6], [0, 6]]), poly([[0, 50], [100, 50], [100, 150]], false), { x: 0, y: 50 });
  ok(rel(r.v, 4800) < 1e-9 && !r.said.includes(CURVES), 'nothing curved: as before', r.said.slice(-160));
}

console.log('the figure stays with the solid');
{
  const r = await run([ellipse(20, 10)], ['EXTRUDE', '30']), want = 6000 * PI;
  await r.type('U'); ok(r.measure(r.doc).n === 0, 'U takes the solid back');
  await r.type('REDO'); ok(rel(r.measure(r.doc).v, want) < 1e-9 && r.measure(r.doc).curve, 'REDO brings it with its volume');
  const again = new Doc(); again.load(readDxf(writeDxf(r.doc).text ?? writeDxf(r.doc)));
  ok(rel(again.model3d ? r.measure(again).v : 0, want) < 1e-9 && r.measure(again).curve, 'saved as DXF and opened again');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
