#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-huge-solid.mjs — a solid past what the 3D kernel reads back (10,000 km: BOX 1e10 in millimetres) must not cost
 * undo, redo or the saved model: a new one is refused, and a drawing that already holds one opens whole.
 * Usage: node bin/test-cadcraft-huge-solid.mjs
 */
import assert from 'node:assert/strict';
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
const { writeDxf, readDxf } = await load('dxf.js');
const { saveDwg } = await load('dwg-save.js');
const { readDwg } = await load('dwg/read.js');
const { importDwg } = await load('dwg-import.js');
console.error = () => {};   // the engine logs a refused command there; what the user reads is checked in `log`

function harness(doc = new Doc()) {
  const log = [];
  const host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), shift: false,
    print: (s) => log.push(s), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: () => null, pickWindow: () => [], zoomExtents: () => {}, zoomWindow: () => {}, saveBlob: () => {},
  };
  const eng = new Engine(doc, host);
  doc.onNote = (m) => log.push(m);   // as the page does (params-panel.js)
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const type = async (...lines) => { for (const l of lines) { eng.text(l); await tick(); await tick(); } };
  /** Type the lines and give back what was printed for them. */
  const said = async (...lines) => { const n = log.length; await type(...lines); return log.slice(n).join(' | '); };
  return { doc, host, eng, log, type, said };
}
function tab3d(doc) {
  const h = harness(doc);
  const ws = new Workspace3D({ doc: h.doc, engine: h.eng, host: h.host });
  h.host.ws3d = ws;
  ws.active = true;
  ws.cam.setSize(800, 600);
  return { ...h, ws };
}
/** Every solid with its box in drawing units: what undo and redo must give back. */
const solids = (doc) => {
  const k = doc.model3d.k;
  return M3.solidsOf(doc.model3d).map((s) => `${s.name}${s.closed ? '' : ' (open)'} ${[...s.bbox.min, ...s.bbox.max].map((v) => +(v / k).toPrecision(9)).join(' ')}`);
};
const TOO_LARGE = /Too large: .*10,000 km/;
/** Undo to the start and redo to the end: each state must come back as it was made. */
async function undoRedoAll(h, states, what) {
  for (let i = states.length - 2; i >= 0; i--) {
    const out = await h.said('U');
    assert.deepEqual(solids(h.doc), states[i], `${what}: U back to state ${i} (${out})`);
  }
  for (let i = 1; i < states.length; i++) {
    const out = await h.said('REDO');
    assert.deepEqual(solids(h.doc), states[i], `${what}: REDO to state ${i} (${out})`);
  }
}

// the reported steps: whatever BOX 1e10 does, no U or REDO afterwards may lose a solid
{
  const h = harness();
  const out = await h.said('BOX', '0,0', '1e10,1e10', '1e10');
  const states = [solids(h.doc)];
  await h.type('BOX', '0,0', '50,50', '30'); states.push(solids(h.doc));
  await h.type('CYLINDER', '100,100', '5', '30'); states.push(solids(h.doc));
  await undoRedoAll(h, states, 'after BOX 1e10');
  assert.match(out, TOO_LARGE, 'BOX 1e10 is refused, and says why: ' + out);
  assert.deepEqual(states[0], [], 'nothing was made');
  assert.equal(states[2].length, 2, 'the box and the cylinder are there');
  assert.equal(h.doc.undoStack.length, 2, 'and the refused box left no undo step');
}

// a size the reader still takes is accepted, and undoes like any other
{
  const h = harness();
  const states = [solids(h.doc)];
  await h.type('BOX', '0,0', '9e9,9e9', '9e9'); states.push(solids(h.doc));
  assert.equal(states[1].length, 1, 'a 9e9 box is made');
  await h.type('BOX', '0,0', '50,50', '30'); states.push(solids(h.doc));
  await undoRedoAll(h, states, '9e9');
}

// every other way of making or scaling a solid; the drawing stays as it was
{
  const h = tab3d(), { ws } = h;
  await h.type('BOX', '0,0', '20000,20000', '30');   // 20 m: past the reach if millimetres are read as kilometres
  await h.type('REC', '100,100', '110,110');
  const rec = [...h.doc.model.keys()].pop();
  const before = solids(h.doc), steps = h.doc.undoStack.length;
  const refused = async (what, ...lines) => {
    ws.clearSel();
    h.host.selection = new Set();
    const out = await h.said(...lines);
    assert.match(out, TOO_LARGE, `${what} is refused: ${out}`);
    assert.doesNotMatch(out, /ModelCraft file|file_bad|(^|\| )(Moved|Scaled|Copied)/, `${what}: ${out}`);
    h.eng.escape();
    assert.deepEqual(solids(h.doc), before, `${what}: the solids are as they were`);
    assert.equal(h.doc.undoStack.length, steps, `${what}: no undo step`);
  };
  await refused('a height of 1e10', 'BOX', '0,0', '10,10', '1e10');
  await refused('a box 2e10 from the origin', 'BOX', '2e10,0', '@10,10', '5');
  await refused('WEDGE', 'WEDGE', '0,0', '1e10,10', '5');
  await refused('CYLINDER', 'CYLINDER', '0,0', '2e10', '5');
  h.host.selection = new Set([rec]);
  const out = await h.said('EXTRUDE', '1e10');   // the rectangle is selected already
  assert.match(out, TOO_LARGE, 'EXTRUDE is refused: ' + out);
  assert.deepEqual(solids(h.doc), before);
  h.eng.escape();
  await refused('SCALE (3D tab)', 'SCALE', 'ALL', '', '0,0', '1000000000');
  await refused('MOVE (3D tab)', 'MOVE', 'ALL', '', '<20000000000,0,0>');
  await refused('COPY (3D tab)', 'COPY', 'ALL', '', '<20000000000,0,0>');
  assert.equal(ws.tools.lastCopy, null, 'a refused copy cannot be repeated as an array');
  assert.throws(() => M3.setUnits(h.doc, 'kilometers'), TOO_LARGE, 'UNITS that would blow the solids up is refused');
  assert.equal(h.doc.meta.units || '', '', 'and the units stay');
  assert.deepEqual(solids(h.doc), before);
  assert.equal(h.doc.undoStack.length, steps);
}

// "3x" after a copy takes that copy back before making the array: an array past the reach leaves the copy where it was
{
  const h = tab3d(), { ws } = h;
  await h.type('BOX', '0,0', '10,10', '10');
  ws.selectAll();
  await h.type('COPY', '<4000000000,0,0>');   // 3x would reach 1.2e10, 2x only 8e9
  const copied = solids(h.doc), steps = h.doc.undoStack.length;
  assert.equal(copied.length, 2);
  const out = await h.said('COPY', '3x');
  assert.match(out, TOO_LARGE, '3x past the reach is refused: ' + out);
  h.eng.escape();
  assert.deepEqual(solids(h.doc), copied, 'and the copy is still there');
  assert.equal(h.doc.undoStack.length, steps);
  assert.equal(h.doc.redoStack.length, 0);
  await h.type('COPY', '2x');
  h.eng.escape();
  assert.equal(solids(h.doc).length, 3, 'an array that fits still works');
}

// a double-click repeats the last push/pull distance: past the reach it says why, instead of failing without a word
{
  const h = tab3d(), { ws } = h;
  await h.type('BOX', '0,0', '10,20', '5');
  ws.view('iso');
  const before = solids(h.doc), k = ws.k, at = ws.cam.project([5 * k, 10 * k, 5 * k]);   // the middle of the top face
  const tick = () => new Promise((r) => setTimeout(r, 0));
  /** The mouse going to the face and pressing there; count 2 = a double-click. */
  const press = (count) => { const ev = { x: at[0], y: at[1], button: 0, count }; ws.move(ev); ws.down(ev); ws.up(ev); };
  h.eng.run('PRESSPULL'); await tick();
  press(1); await tick();
  assert.match(await h.said('20000000000'), TOO_LARGE, 'a typed push past the reach is refused');
  const n = h.log.length;
  press(2);
  assert.match(h.log.slice(n).join(' | '), TOO_LARGE, 'and so is the double-click that repeats it');
  h.eng.escape();
  assert.deepEqual(solids(h.doc), before);
}

// the number in the message is rounded down (10,000 km is 6213.7… miles)
{
  const d = new Doc(); d.meta.units = 'miles'; d.model3d.syncUnits();
  const h = harness(d);
  assert.match(await h.said('BOX', '0,0', '6213.8,10', '10'), /under 6213 drawing units/);
}

// a drawing saved by an earlier build, which took any size: it opens whole, and undo works in it
for (const [kind, reopen] of [
  ['DXF', (d) => readDxf(writeDxf(d).text)],
  ['DWG', (d) => importDwg(readDwg(saveDwg(d).bytes), { versionTag: 'AC1015' })],
]) {
  const old = new Doc(), m = old.model3d;
  M3.makeBox(m, [0, 0], [0.05, 0.05], 0, 0.03);
  M3.makeBox(m, [0, 0], [1e7, 1e7], 0, 1e7);                       // BOX 1e10: far corners
  M3.makeBox(m, [3e7, 0], [3e7 + 1, 1], 0, 1);                     // a metre box 30,000 km away: a far placement
  const made = solids(old);
  const d = new Doc(); d.load(reopen(old));
  const h = tab3d(d);
  assert.deepEqual(solids(d), made, `${kind}: all three solids come back as solids`);
  const states = [made];
  await h.type('BOX', '0,0', '10,10', '10'); states.push(solids(d));
  assert.equal(states[1].length, 4, `${kind}: a box is added beside them`);
  await h.type('MOVE', 'ALL', '', '<10,0,0>'); states.push(solids(d));    // a 3D tool previews, then commits
  assert.notDeepEqual(states[2], states[1], `${kind}: they can be moved`);
  d.model3d.change('Erase', (mm) => { const [, big] = [...mm.root.insts.keys()]; mm.root.insts.delete(big); mm.purge(); });
  states.push(solids(d));
  assert.equal(states[3].length, 3, `${kind}: the large box can be erased`);
  await undoRedoAll(h, states, kind);
  const again = new Doc(); again.load(reopen(d));
  assert.deepEqual(solids(again), states[3], `${kind}: saved and opened again`);
  assert.match(await h.said('BOX', '0,0', '1e10,10', '10'), TOO_LARGE, `${kind}: a new oversize solid is still refused`);
  assert.deepEqual(solids(d), states[3]);
  assert.match(await h.said('BOX', '0,0', '10,10', '0.0001'), /Too small: .*more than 0\.001 drawing units/, `${kind}: another refusal says its own reason`);
  h.eng.escape();
  assert.deepEqual(solids(d), states[3]);
}

// an undo or redo that cannot be carried out keeps its step, and leaves no half of it done
{
  const h = harness();
  const d = h.doc, m = d.model3d, line = (y) => ({ type: 'line', layer: '0', x1: 0, y1: y, x2: 10, y2: y });
  d.change('both', () => { d.add(line(0)); m.change('Box', (mm) => M3.makeBox(mm, [0, 0], [0.01, 0.01], 0, 0.01)); d.add(line(5)); });   // 2D, 3D, 2D
  const state = () => [d.count(), solids(d), d.undoStack.length, d.redoStack.length];
  const restore = m.restore;
  for (const [cmd, count] of [['U', 0], ['REDO', 2]]) {
    const was = state();
    m.restore = () => { throw new Error('cannot restore'); };
    assert.match(await h.said(cmd), /cannot restore/);
    assert.deepEqual(state(), was, `a failed ${cmd} changes nothing and uses up no step`);
    m.restore = restore;
    await h.type(cmd);
    assert.equal(d.count(), count, `${cmd} then works`);
    assert.equal(solids(d).length, count / 2);
  }
}

console.log('test-cadcraft-huge-solid: all passed');
