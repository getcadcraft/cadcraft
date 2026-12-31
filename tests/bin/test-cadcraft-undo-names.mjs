#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-undo-names.mjs — UNDO and REDO name the command that made the step, also after a REDO; and VP3DTAB says so when
 * looking straight down makes the viewport a plan.
 * Usage: node bin/test-cadcraft-undo-names.mjs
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
await load('vp3d-cmd.js');
const { Camera } = await load('m3d/camera.js');
const { runInput } = await load('agents.js');

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };

function drawing() {
  const doc = new Doc(), log = [];
  const host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), shift: false,
    print: (s) => log.push(s), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: () => null, pickWindow: () => [], zoomExtents: () => {}, zoomWindow: () => {}, saveBlob: () => {},
  };
  const eng = new Engine(doc, host), tick = () => new Promise((r) => setTimeout(r, 0));
  /** Type the lines; gives back the last thing printed. */
  const type = async (...lines) => { for (const l of lines) { eng.text(l); await tick(); await tick(); } return log[log.length - 1]; };
  return { doc, host, eng, type, names: () => doc.undoStack.map((s) => s.label) };
}

console.log('UNDO and REDO');
{
  const { doc, type, names } = drawing();
  await type('LINE', '0,0', '10,0', '');
  await type('CIRCLE', '50,50', '5');
  await type('MOVE', 'ALL', '', '0,0', '100,0');
  same(names(), ['LINE', 'CIRCLE', 'MOVE'], 'three commands, three steps');
  same(await type('U'), 'Undid MOVE', 'U names MOVE');
  same(await type('REDO'), 'Redid MOVE', 'REDO names MOVE');
  same(names(), ['LINE', 'CIRCLE', 'MOVE'], 'the step REDO put back is still MOVE');
  same(await type('U'), 'Undid MOVE', 'U after REDO names MOVE');
  same([await type('U'), await type('U')], ['Undid CIRCLE', 'Undid LINE'], 'and the steps before it');
  same([await type('REDO'), await type('REDO'), await type('REDO')], ['Redid LINE', 'Redid CIRCLE', 'Redid MOVE'], 'all three put back, each by its name');
  same(await type('REDO'), EN['cmd.redo.nothing_redo'], 'then there is nothing to redo');
  same(names(), ['LINE', 'CIRCLE', 'MOVE'], 'REDO makes no step of its own');
  const circle = doc.all().find((e) => e.type === 'circle');
  same([doc.all().length, circle.cx, circle.cy], [2, 150, 50], 'the drawing is as it was before the first U');
}

console.log('REDO from the toolbar or a key, and in a script');
{
  const { doc, host, eng, type, names } = drawing();
  await type('LINE', '0,0', '10,0', '');
  await type('MOVE', 'ALL', '', '0,0', '100,0');
  await type('U');
  await eng.run('REDO');
  same([names(), eng.last], [['LINE', 'MOVE'], 'MOVE'], 'the toolbar button and the keys: the step is still MOVE, and Enter repeats MOVE');
  const script = await runInput(eng, doc, host, 'U\nREDO\n', { label: 'SCRIPT a.scr' });
  same([script.error || '', names()], ['', ['LINE', 'MOVE']], 'a script that undoes and puts back leaves the names');
  await type('U');
  await runInput(eng, doc, host, 'REDO\nCIRCLE 0,0 3\n', { label: 'SCRIPT b.scr' });
  same(names(), ['LINE', 'SCRIPT b.scr'], 'a script that puts back and draws is one step with the name of the script');
}

console.log('VP3DTAB');
{
  const { doc, host, type } = drawing();
  doc.layouts.push({ name: 'Sheet1', paper: { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0 }, entities: new Map([[9001, { id: 9001, type: 'viewport', layer: '0', cx: 100, cy: 100, w: 150, h: 100, vx: 0, vy: 0, s: 1 }]]) });
  doc.space = doc.layouts[0].entities;
  const look = async (z, y) => { host.ws3d = { cam: { axes: () => ({ x: [1, 0, 0], y, z }) } }; return [await type('VP3DTAB'), doc.get(9001).view || 'plan']; };
  same(await look([0, -1, 0], [0, 0, 1]), [EN['vp3d.tab.done'], 'front'], 'from the front');
  same(await look([0, 0, 1], [0, 1, 0]), [EN['vp3d.tab.plan'], 'plan'], 'straight down: the viewport is a plan, and the history says it has no solids');
  same(await look([0.6, 0, 0.8], [-0.8, 0, 0.6]), [EN['vp3d.tab.done'], 'custom'], 'any other direction is kept');
  // the 3D tab's own camera
  const cam = new Camera(), tab = async () => { host.ws3d = { cam }; return [await type('VP3DTAB'), doc.get(9001).view || 'plan']; };
  cam.standard('top');
  same(await tab(), [EN['vp3d.tab.plan'], 'plan'], 'the Top view of the 3D tab is the plan');
  cam.up = [1, 0, 0];
  same(await tab(), [EN['vp3d.tab.done'], 'custom'], 'looking straight down with the view turned is kept as a direction');
  cam.standard('iso');
  same((await tab())[0], EN['vp3d.tab.done'], 'the Iso view shows the solids');
  same(/does not show CadCraft's own solids/.test(EN['vp3d.tab.plan']), true, 'the wording says what is missing');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
