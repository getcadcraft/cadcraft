#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-arc-first.mjs — an outline makes the same solid whichever of its sides it starts with and whichever way
 * round it is drawn, also when that first side is an arc (EXTRUDE, REVOLVE, SWEEP).
 * Usage: node bin/test-cadcraft-arc-first.mjs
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
const { entityArea } = await load('geom.js');
const M3 = await load('model3d.js');

let passed = 0, failed = 0;
const ok = (c, what, extra = '') => { if (c) passed++; else { failed++; console.log(`  FAIL ${what}${extra ? ' — ' + extra : ''}`); } };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

const P = (x, y, b = 0) => ({ x, y, b });
const T8 = Math.tan(Math.PI / 8);   // the bulge of a quarter circle
/** Outlines drawn counter-clockwise; b = the arc from this point to the next one. */
const SHAPES = {
  'a circle of two arcs': [P(0, 0, 1), P(10, 0, 1)],
  'a slot': [P(0, 0), P(40, 0, 1), P(40, 20), P(0, 20, 1)],
  'a half disc': [P(0, 0), P(20, 0, 1)],
  'a rectangle with round corners': [P(5, 0), P(35, 0, T8), P(40, 5), P(40, 15, T8), P(35, 20), P(5, 20, T8), P(0, 15), P(0, 5, T8)],
  'a side bent inward': [P(0, 0), P(30, 0, -0.4), P(30, 30), P(0, 30)],
  'three arcs, one of them over a half circle': [P(0, 0, 0.3), P(20, 0, 1.6), P(20, 20, -0.2)],
};
/** The same outline starting at another of its points. */
const from = (pts, i) => [...pts.slice(i), ...pts.slice(0, i)];
/** The same outline drawn the other way round. */
const back = (pts) => pts.map((_, i) => { const n = pts.length, a = pts[n - 1 - i], arc = pts[(2 * n - 2 - i) % n]; return P(a.x, a.y, -arc.b || 0); });

console.log('the outline itself');
for (const [name, pts] of Object.entries(SHAPES)) {
  const steps = M3.outline2d({ type: 'poly', closed: true, pts }), want = steps.area;
  ok(near(entityArea({ type: 'poly', closed: true, pts: back(pts) }).area, entityArea({ type: 'poly', closed: true, pts }).area), `${name}: the test turns it round rightly`);
  for (const [way, list] of [['', pts], [' drawn clockwise', back(pts)]]) for (let i = 0; i < pts.length; i++) {
    const o = M3.outline2d({ type: 'poly', closed: true, pts: from(list, i) });
    ok(!o.error && near(o.area, want) && o.pts.length === steps.pts.length, `${name}${way}, from its point ${i + 1}`, o.error || `${o.area} with ${o.pts.length} points, not ${want} with ${steps.pts.length}`);
  }
}

console.log('the commands');
async function made(...entities) {
  const doc = new Doc(), log = [], host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), shift: false,
    print: (s) => log.push(s), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: () => doc.all()[1]?.id ?? null, pickWindow: () => [], zoomExtents: () => {}, zoomWindow: () => {}, saveBlob: () => {},
  };
  const eng = new Engine(doc, host), tick = () => new Promise((r) => setTimeout(r, 0));
  doc.change('make', () => { for (const e of entities) doc.add({ layer: '0', ...e }); });
  return { doc, log, host, type: async (...l) => { for (const x of l) { eng.text(x); await tick(); await tick(); } const s = M3.solidsOf(doc.model3d), k = doc.model3d.k; return { n: s.length, closed: s.every((x) => x.closed), v: s.reduce((a, x) => a + x.volume, 0) / k ** 3 }; } };
}
console.error = () => {};
for (const name of ['a slot', 'a circle of two arcs']) {
  const ccw = SHAPES[name], cw = back(ccw), first = from(cw, cw.findIndex((p) => p.b)), poly = (pts) => ({ type: 'poly', closed: true, pts });
  const extrude = async (pts) => { const d = await made(poly(pts)); d.host.selection = new Set([d.doc.all()[0].id]); return { ...(await d.type('EXTRUDE', '10')), log: d.log.slice(-2).join(' | ') }; };
  const want = await extrude(ccw), got = await extrude(first);
  ok(want.n === 1 && got.n === 1 && got.closed && near(got.v, want.v, 1e-6), `EXTRUDE ${name} that starts with a clockwise arc`, `${got.n} solids, ${got.v} for ${want.v}: ${got.log}`);
  const revolve = async (pts) => { const d = await made(poly(pts)); d.host.selection = new Set([d.doc.all()[0].id]); return { ...(await d.type('REVOLVE', '0,-50', '10,-50', '')), log: d.log.slice(-2).join(' | ') }; };
  const w2 = await revolve(ccw), g2 = await revolve(first);
  ok(w2.n === 1 && g2.n === 1 && g2.closed && near(g2.v, w2.v, 1e-6), `REVOLVE ${name} that starts with a clockwise arc`, `${g2.n} solids, ${g2.v} for ${w2.v}: ${g2.log}`);
  const sweep = async (pts) => { const d = await made(poly(pts), { type: 'line', x1: 0, y1: 0, x2: 0, y2: 300 }); d.host.selection = new Set([d.doc.all()[0].id]); return { ...(await d.type('SWEEP', '0,0')), log: d.log.slice(-2).join(' | ') }; };
  const w3 = await sweep(ccw), g3 = await sweep(first);
  ok(w3.n === 1 && g3.n === 1 && g3.closed && near(g3.v, w3.v, 1e-6), `SWEEP ${name} that starts with a clockwise arc`, `${g3.n} solids, ${g3.v} for ${w3.v}: ${g3.log}`);
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
