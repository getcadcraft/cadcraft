#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-solid-messages.mjs — what the history says about a solid: volumes without noise and not 0 for a small one, the least
 * size there is, which way a taper goes, and what SUBTRACT and INTERSECT left.
 * Usage: node bin/test-cadcraft-solid-messages.mjs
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
const { Workspace3D } = await load('ws3d-core.js');
await (await load('boolean3d.js')).manifold(() => import(new URL('../public_html/assets/vendor/manifold-3d/current/manifold.js', import.meta.url).href));   // set up once, for SUBTRACT and INTERSECT
console.error = () => {};   // the engine logs a refused command there; what the user reads is checked

let passed = 0, failed = 0;
const has = (out, want, what) => { if (out.includes(want)) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${want}\n       said:   ${out}`); } };
const same = (got, want, what) => has(`${JSON.stringify(got)}.`, `${JSON.stringify(want)}.`, what);

/** A drawing with the 3D tab open and a typed command line. */
function drawing(units) {
  const doc = new Doc();
  if (units) doc.meta.units = units;
  const log = [];
  const host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), shift: false,
    print: (s) => log.push(s), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: () => null, pickWindow: () => [], zoomExtents: () => {}, zoomWindow: () => {}, saveBlob: () => {},
  };
  const eng = new Engine(doc, host);
  const ws = new Workspace3D({ doc, engine: eng, host });
  host.ws3d = ws; ws.active = true; ws.cam.setSize(800, 600);
  const tick = () => new Promise((r) => setTimeout(r, 0));
  /** Type the lines, then give back what was printed for them; until: wait for that (a boolean loads its engine first). */
  const said = async (lines, until) => {
    const n = log.length;
    for (const l of lines) { eng.text(l); await tick(); await tick(); }
    for (let i = 0; until && i < 200 && !until.test(log.slice(n).join(' | ')); i++) await new Promise((r) => setTimeout(r, 10));
    return log.slice(n).join(' | ');
  };
  const select = (...names) => { ws.th.sel = M3.solidsOf(doc.model3d).filter((s) => names.some((x) => s.name.startsWith(x))).map((s) => ({ t: 'i', id: s.iid })); };
  return { doc, eng, said, select, count: () => M3.solidsOf(doc.model3d).length };
}
const box = async (units, size, at = 0) => (drawing(units)).said(['BOX', `${at},${at}`, `@${size},${size}`, String(size)]);

console.log('large volumes: no noise');
has(await box('', 10000), 'Box: 10000 × 10000 × 10000 (1000000000000 cubic drawing units).', 'a 10000 cube');
has(await box('', 100000), '(1000000000000000 cubic drawing units).', 'a 100000 cube');
has(await box('', 1000000), '(1000000000000000000 cubic drawing units).', 'a 1000000 cube');
has(await box('inches', 7000), '(343000000000 cubic drawing units).', 'inches');
has(await box('', 3000, 123456), '(27000000000 cubic drawing units).', 'away from 0,0');
has(await drawing().said(['BOX', '40729,42139', '@60,17539', '19612']), '(20638492080 cubic drawing units).', 'a long one away from 0,0');
has(await box('', 30001), '(27002700090001 cubic drawing units).', 'every digit of a whole number');
has(await box('', 1234.5), '(1881365963.625 cubic drawing units).', 'decimals that are there stay');
{
  const d = drawing();
  has(await d.said(['CYLINDER', '0,0', '10', '30']), 'Cylinder: radius 10, height 30, 48 sides (9424.778 cubic drawing units, from the true curves).', 'an everyday cylinder reads as before');
}

console.log('small solids');
has(await box('', 0.01), 'Box: 0.01 × 0.01 × 0.01 (0.000001 cubic drawing units).', 'a 0.01 cube');
has(await box('', 0.002), '(0.000000008 cubic drawing units).', 'a 0.002 cube');
has(await box('meters', 0.00002), 'Box: 0.00002 × 0.00002 × 0.00002 (0.000000000000008 cubic drawing units).', 'a drawing in meters');
has(await box('', 0.3), '(0.027 cubic drawing units).', 'a 0.3 cube');
has(await box('', 1), '(1 cubic drawing unit).', 'one is one');

console.log('the least size');
{
  const d = drawing();
  const out = await d.said(['BOX', '0,0', '@50,50', '0.001']);
  has(out, 'Too small: each size of a solid must be more than 0.001 drawing units.', 'a height of 0.001 says the least');
  same(/must not be zero/.test(out), false, 'and does not call it zero');
  same(d.count(), 0, 'nothing is made');
  has(await d.said(['0.002']), 'Box: 50 × 50 × 0.002 (5 cubic drawing units).', 'the prompt is still there for another height');
  has(await d.said(['BOX', '0,0', '@50,50', '-0.0005']), 'more than 0.001 drawing units.', 'a height down');
  has(await d.said(['0']), 'The height must not be zero.', 'zero is still called zero');
  d.eng.escape();
  has(await d.said(['BOX', '0,0', '@0.001,50']), 'more than 0.001 drawing units.', 'a side of the base');
  has(await d.said(['WEDGE', '0,0', '@50,0.0004']), 'more than 0.001 drawing units.', 'the base of a wedge');
  has(await d.said(['CYLINDER', '0,0', '0.001']), 'more than 0.001 drawing units.', 'a radius');
  has(await d.said(['CYLINDER', '0,0', '5', '0.0009']), 'more than 0.001 drawing units.', 'the height of a cylinder');
  d.eng.escape();
  same(d.count(), 1, 'only the one box was made');
}
has(await drawing('meters').said(['BOX', '0,0', '@1,1', '0.0000005']), 'more than 0.000001 drawing units.', 'in a drawing in meters');
has(await drawing('inches').said(['BOX', '0,0', '@1,1', '0.00003']), 'more than 0.00003937 drawing units.', 'in inches');

console.log('EXTRUDE: which way the taper goes');
{
  const d = drawing();
  await d.said(['RECTANG', '0,0', '@50,50']);
  d.eng.host.setSelection(d.doc.all().map((e) => e.id));
  has(await d.said(['EXTRUDE', 'T', '10']), 'Taper angle 10°: the top is narrower', 'a positive angle');
  has(await d.said(['T', '0']), 'Taper angle 0°: the sides are straight.', 'zero');
  const out = await d.said(['T', '-10', '30']);
  has(out, 'Taper angle -10°: the top is wider.', 'a negative angle');
  same(/narrower/.test(out), false, 'and not narrower');
  has(out, 'Extruded 1 solid, 30 high (91988.7116 cubic drawing units).', 'the solid does grow');
}

console.log('SUBTRACT and INTERSECT');
{
  const make = async () => { const d = drawing(); await d.said(['BOX', '0,0', '@50,50', '30', 'CYLINDER', '25,25', '5', '30']); return d; };
  const d = await make();
  d.select('Box');
  await d.said(['SUBTRACT']);
  d.select('Cylinder');
  has(await d.said([''], /Subtracted|not/), 'Subtracted: one solid is left, 72643.8055 cubic drawing units, from the true curves.', 'SUBTRACT');
  const e = await make();
  e.select('Box', 'Cylinder');
  has(await e.said(['INTERSECT'], /intersected|not/), '2 solids intersected. In common: 2356.1945 cubic drawing units, from the true curves.', 'INTERSECT');
  // a side that is an arc of a third of a degree: its two flat steps look flat, and the result has only those
  const f = drawing();
  f.doc.change('add', () => f.doc.add({ layer: '0', type: 'poly', closed: true, pts: [{ x: 0, y: 0, b: 0 }, { x: 100, y: 0, b: 0 }, { x: 100, y: 100, b: 0.0013 }, { x: 0, y: 100, b: 0 }] }));
  f.eng.host.setSelection(f.doc.all().map((x) => x.id));
  has(await f.said(['EXTRUDE', '10']), 'from the true curves', 'a side that is a very shallow arc');
  await f.said(['CYLINDER', '50,50', '5', '10']);
  f.select('Extrusion');
  await f.said(['SUBTRACT']);
  f.select('Cylinder');
  has(await f.said([''], /Subtracted|not/), 'cubic drawing units.', 'a hole through it: the volume of the flat steps, and no word of true curves');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
