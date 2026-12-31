#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-3d-drawings.mjs — one 3D tab, several open drawings: what the 3D tab shows and edits is always the drawing
 * that is open. It held the first drawing's model for good: another drawing's 3D tab showed (and erased) the first one's
 * solids. Real doctabs.js, command engine and 3D workspace (ws3d-core.js); show and hide are what ws3d.js does with them.
 * Usage: node bin/test-cadcraft-3d-drawings.mjs
 */
import fs from 'node:fs';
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
const { createDocTabs } = await load('doctabs.js');
const { writeDxf, readDxf } = await load('dxf.js');
console.error = () => {};   // the engine logs a refused command there; what the user reads is checked in `log`

let pass = 0, fail = 0, part = '';
const ok = (cond, name, extra = '') => { if (cond) pass++; else { fail++; console.log(`  FAIL ${part}: ${name}${extra ? ' — ' + extra : ''}`); } };
/** One part on its own: a throw in one does not hide the others. */
async function section(name, fn) {
  part = name;
  console.log(name);
  try { await fn(); } catch (err) { fail++; console.log(`  FAIL ${part}: ${err.stack || err}`); }
}
const tick = () => new Promise((r) => setTimeout(r, 0));

/** The page without a screen: one `doc`, its tabs, the command line and the 3D tab. */
function app() {
  const doc = new Doc();
  const log = [];
  const node = () => ({ hidden: false, isConnected: true, style: {}, dataset: {}, children: [], classList: { add() {}, remove() {}, toggle() {} }, append() {}, replaceChildren() {}, addEventListener() {}, closest: () => null, querySelector: () => null });
  const view = { paneState: () => null, panes: null, beforeSwap() {}, afterSwap() {}, invalidate() {}, restorePanes() {}, fit() {} };
  const host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), shift: false,
    print: (s) => log.push(s), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: () => null, pickWindow: () => [], zoomExtents: () => {}, zoomWindow: () => {}, saveBlob: () => {},
  };
  const eng = new Engine(doc, host);
  doc.onNote = (m) => log.push(m);
  const tabs = createDocTabs({ doc, view, engine: eng, host, strip: node(), el: node, t: I18n.t, ask: async () => 'discard', saveCopy: async () => {}, refresh() {} });
  host.tabs = tabs;
  host.newDrawing = () => tabs.add();
  let ws = null, first = true;
  /** The 3D tab clicked (cadui-tabs3d.js open3d, then ws3d.js show). */
  const open3d = () => {
    if (!ws) {
      ws = new Workspace3D({ doc, engine: eng, host });
      host.ws3d = ws;
      ws.cam.setSize(800, 600);
      ws.show = () => {
        ws.active = true;
        if (ws.place) ws.place();
        else if (first) { first = false; if (!ws.applySaved()) ws.view('iso'); }
      };
      ws.hide = () => { if (ws.tools.tool.busy) ws.tools.escape(); ws.active = false; };
    }
    ws.show();
    return ws;
  };
  host.open3d = async () => open3d();
  const type = async (...lines) => { for (const l of lines) { eng.text(l); await tick(); await tick(); } };
  const said = async (...lines) => { const n = log.length; await type(...lines); return log.slice(n).join(' | '); };
  return { doc, host, eng, tabs, log, type, said, open3d, get ws() { return ws; } };
}

/** The solids of a drawing as boxes in drawing units. */
const solids = (d) => {
  const k = d.model3d.k;
  return M3.solidsOf(d.model3d).map((s) => [...s.bbox.min, ...s.bbox.max].map((v) => +(v / k).toFixed(3)).join(' '));
};
/** What the 3D tab would pick and draw: [faces, the x of the leftmost corner in drawing units]. */
const shown = (h) => {
  const f = h.ws.th.scene().faces;
  const k = h.doc.model3d.k;
  let x = Infinity;
  for (const face of f) for (const tri of face.tris) for (const P of tri) x = Math.min(x, P[0] / k);
  return [f.length, f.length ? +x.toFixed(3) : null];
};
/** Where the middle of a solid's top (drawing units) is on the 3D view's screen. */
const onScreen = (ws, x, y, z) => { const k = ws.k; return ws.cam.project([x * k, y * k, z * k]); };
/** The Delete key in the 3D view (ws3d.js onKey): ERASE runs when something is selected there. */
const pressDelete = async (h) => (h.ws.th.sel.length && !h.eng.busy ? h.said('ERASE') : '');
/** A box of `size` with its corner at (x, 0, 0), made at the command line. */
const box = (h, x = 0, size = 1000) => h.type('BOX', `${x},0`, `${x + size},${size}`, String(size));
const eye = (ws) => ws.cam.eye.map((v) => +v.toFixed(6)).join(' ');
const dirOf = (ws) => { const d = ws.cam.eye.map((v, i) => v - ws.cam.target[i]), n = Math.hypot(...d); return d.map((v) => +(v / n).toFixed(2)).join(' '); };

/** Drawing1 with one box on its 3D tab, then NEW and the 3D tab of Drawing2. */
async function two() {
  const h = app();
  h.open3d();
  await box(h);
  const id1 = h.tabs.active;
  await h.type('NEW');
  const id2 = h.tabs.active;
  h.open3d();
  return { h, id1, id2, d1: () => h.tabs.docOf(id1), d2: () => h.tabs.docOf(id2) };
}

await section('The reported steps: a box in Drawing1, NEW, the 3D tab of Drawing2', async () => {
  const { h, id1, id2, d1, d2 } = await two();
  ok(id1 !== id2 && h.doc.meta.name === 'Drawing2', 'NEW opens Drawing2', h.doc.meta.name);
  ok(h.ws.model === h.doc.model3d, 'the 3D tab holds the open drawing\'s model');
  ok(shown(h)[0] === 0, 'Drawing2 is empty: nothing is shown', JSON.stringify(shown(h)));
  const before = solids(d1());
  // click where Drawing1's box was, and press Delete
  h.ws.view('iso');
  const p = onScreen(h.ws, 500, 500, 1000);
  h.ws.click(p[0], p[1]);
  ok(!h.ws.th.sel.length, 'a click finds nothing', JSON.stringify(h.ws.th.sel));
  const out = await pressDelete(h);
  h.eng.escape();
  ok(!/erased/.test(out) && solids(d1()).length === 1 && solids(d1())[0] === before[0], 'Delete does not touch Drawing1', `${out} | ${JSON.stringify(solids(d1()))}`);
  await box(h, 2000);
  ok(solids(d2()).length === 1, 'BOX makes a box in Drawing2');
  ok(shown(h)[0] === 6 && shown(h)[1] === 2000, 'and the 3D tab shows it', JSON.stringify(shown(h)));
  await box(h, 2500);
  const all = await h.said('INTERSECT', 'ALL');
  ok(/(^|\D)2 found/.test(all), 'INTERSECT ALL finds Drawing2\'s two boxes', all);
  h.eng.escape();
  ok(solids(d1()).length === 1 && solids(d1())[0] === before[0], 'Drawing1 is as it was');
});

await section('A click and Delete in Drawing2 take Drawing2\'s own box; U is per drawing', async () => {
  const { h, id1, d1, d2 } = await two();
  await box(h, 2000);
  h.ws.view('iso'); h.ws.fit();
  const p = onScreen(h.ws, 2500, 500, 1000);
  h.ws.click(p[0], p[1]);
  const out = await pressDelete(h);
  ok(/1 erased/.test(out) && !solids(d2()).length && solids(d1()).length === 1, 'the box of Drawing2 is erased', `${out} | ${solids(d1()).length} ${solids(d2()).length}`);
  await h.type('U');
  ok(solids(d2()).length === 1 && solids(d1()).length === 1, 'U brings it back');
  await h.tabs.switchTo(id1);
  h.open3d();
  ok(shown(h)[0] === 6 && shown(h)[1] === 0, 'back on Drawing1 its box is shown', JSON.stringify(shown(h)));
  await h.type('U');
  ok(!solids(h.doc).length && solids(d2()).length === 1 && !shown(h)[0], 'U in Drawing1 takes Drawing1\'s box only', JSON.stringify(shown(h)));
});

await section('The selection and the open group do not cross drawings', async () => {
  const { h, id1, id2 } = await two();
  await box(h, 2000);
  await h.tabs.switchTo(id1);
  h.open3d();
  h.ws.th.openContext([h.doc.model3d.root.insts.keys().next().value]);
  h.ws.selectAll();
  ok(h.ws.th.path.length === 1 && h.ws.th.sel.length > 0, 'a group of Drawing1 is open with its faces selected');
  await h.tabs.switchTo(id2);
  h.open3d();
  ok(!h.ws.th.path.length && !h.ws.th.sel.length && !h.ws.th.overlayState, 'Drawing2 has neither', JSON.stringify([h.ws.th.path, h.ws.th.sel.length]));
});

await section('MOVE and ROTATE on Drawing2 end, and move Drawing2\'s box', async () => {
  const { h, d1, d2 } = await two();
  await box(h, 2000);
  const before = solids(d1())[0];
  h.ws.selectAll();
  await h.type('MOVE', '<100,0,0>');
  ok(!h.eng.busy, 'MOVE ends', String(h.eng.running));
  h.eng.escape();
  ok(solids(d2())[0] === '2100 0 0 3100 1000 1000' && solids(d1())[0] === before, 'only Drawing2 moved', `${solids(d1())} / ${solids(d2())}`);
});

await section('Another drawing clicked while a 3D command waits', async () => {
  const { h, id1, id2, d1, d2 } = await two();
  await box(h, 2000);
  await h.tabs.switchTo(id1);
  h.open3d();
  const before = [solids(d1()).join(), solids(d2()).join()];
  h.ws.selectAll();
  await h.type('MOVE');
  ok(h.eng.busy && h.ws.tools.name === 'move', 'MOVE waits on Drawing1');
  const p = onScreen(h.ws, 0, 0, 0);
  h.ws.click(p[0], p[1]);   // the base point
  await h.tabs.switchTo(id2);
  h.open3d();
  ok(!h.eng.busy && !h.ws.driving && h.ws.tools.name === 'select' && !h.ws.tools.tool.busy && !h.ws.th.sel.length, 'it is cancelled, nothing of it is left', `${h.eng.running} ${h.ws.tools.name} ${h.ws.th.sel.length}`);
  h.ws.click(400, 300);
  ok(solids(d1()).join() === before[0] && solids(d2()).join() === before[1], 'neither drawing moved');
  await h.type('BOX', '0,0');
  ok(h.eng.busy, 'BOX waits for its other corner');
  await h.tabs.switchTo(id1);
  ok(!h.eng.busy && solids(d1()).join() === before[0] && solids(d2()).join() === before[1], 'the switch cancels it; no box is made');
  h.open3d();
  await h.type('NEW');
  h.open3d();
  h.ws.selectAll();
  ok(!h.ws.th.sel.length && !shown(h)[0], 'NEW from the 3D tab: Drawing3 is empty');
});

await section('NEW typed while a 3D command waits', async () => {
  const { h, d1, d2 } = await two();
  await box(h, 2000);
  h.ws.selectAll();
  await h.type('ROTATE');
  ok(h.eng.busy, 'ROTATE waits');
  h.eng.run('NEW');
  for (let i = 0; i < 8; i++) await tick();
  h.open3d();
  ok(h.doc.meta.name === 'Drawing3' && !h.eng.busy && !h.ws.driving && !h.ws.th.sel.length && h.ws.model === h.doc.model3d, 'Drawing3 opens with nothing pending', `${h.doc.meta.name} ${h.eng.running}`);
  ok(solids(d1()).length === 1 && solids(d2()).length === 1, 'the other drawings keep their boxes');
});

await section('Each drawing keeps its own 3D view and style', async () => {
  const { h, id1, id2, d1 } = await two();
  await h.tabs.switchTo(id1);
  h.open3d();
  h.ws.view('top'); h.ws.setStyle('wire');
  const top = eye(h.ws);
  await h.tabs.switchTo(id2);
  h.open3d();
  ok(dirOf(h.ws) !== '0 0 1' && h.ws.styleKey === 'edges', 'a new drawing starts from the usual view, not Drawing1\'s', `${dirOf(h.ws)} ${h.ws.styleKey}`);
  await box(h, 2000);
  h.ws.view('front'); h.ws.setStyle('xray');
  const front = eye(h.ws);
  const saved = M3.forFile3d(d1()).points.map((p) => p.join('')).find((s) => s.startsWith('CCCAM:')) || '';
  const cam = saved ? JSON.parse(saved.slice(6)) : null;
  ok(cam && cam.style === 'wire' && cam.eye.map((v) => +v.toFixed(6)).join(' ') === top, 'Drawing1, not open, is saved with its own view', saved);
  await h.tabs.switchTo(id1);
  h.open3d();
  ok(eye(h.ws) === top && h.ws.styleKey === 'wire', 'Drawing1 again: its view and style', `${eye(h.ws)} ${h.ws.styleKey}`);
  await h.tabs.switchTo(id2);
  h.open3d();
  ok(eye(h.ws) === front && h.ws.styleKey === 'xray', 'Drawing2 again: its own', `${eye(h.ws)} ${h.ws.styleKey}`);
});

await section('Two drawings with the same number of steps are not mistaken for each other', async () => {
  const { h, id1 } = await two();
  await box(h, 2000);
  shown(h);
  await h.tabs.switchTo(id1);
  h.open3d();
  ok(shown(h)[1] === 0, 'Drawing1 shows its own box', JSON.stringify(shown(h)));
});

await section('Closing a drawing', async () => {
  const { h, id2, d1 } = await two();
  await box(h, 2000);
  await h.tabs.close(id2, { discard: true });
  h.open3d();
  ok(h.doc.meta.name === 'Drawing1' && h.ws.model === h.doc.model3d && shown(h)[0] === 6 && shown(h)[1] === 0, 'Drawing2 closed: Drawing1\'s box is shown', JSON.stringify(shown(h)));
  h.ws.selectAll();
  await h.type('CLOSE');
  for (let i = 0; i < 8; i++) await tick();
  ok(!solids(h.doc).length && h.ws.active && !shown(h)[0] && !h.ws.th.sel.length, 'the last one closed: a new empty drawing, nothing shown or selected', `${JSON.stringify(shown(h))} ${h.ws.th.sel.length}`);
  await box(h, 4000);
  ok(solids(h.doc).length === 1 && shown(h)[1] === 4000, 'and BOX goes to it', JSON.stringify(shown(h)));
  ok(d1() === h.doc, 'the tab is the same one');
});

await section('A file opened into the open drawing', async () => {
  // two files: one saved with a top view, one with none
  const made = async (x, view) => {
    const m = app();
    m.open3d();
    await box(m, x);
    if (view) m.ws.view(view);
    else m.doc.model3d.viewState = null;
    return readDxf(writeDxf(m.doc).text);
  };
  const withView = await made(7000, 'top'), without = await made(90000, null);
  const h = app();
  h.open3d();
  await box(h);
  h.ws.selectAll();
  h.doc.load(withView);
  ok(shown(h)[0] === 6 && shown(h)[1] === 7000 && !h.ws.th.sel.length, 'the 3D tab shows the file\'s box, nothing selected', `${JSON.stringify(shown(h))} ${h.ws.th.sel.length}`);
  ok(dirOf(h.ws) === '0 0 1', 'from the view the file saved', dirOf(h.ws));
  h.doc.load(without);
  const c = h.ws.cam.target.map((v) => Math.round(v / h.ws.k));
  ok(shown(h)[1] === 90000 && c[0] > 89000 && c[0] < 92000, 'a file with no saved view is looked at where its solids are', `${JSON.stringify(shown(h))} ${c}`);
});

await section('A drawing opened while a 3D command waits for it', async () => {
  const h = app();
  h.open3d();
  await box(h);
  h.ws.selectAll();
  await h.type('MOVE');
  ok(h.eng.busy, 'MOVE waits');
  h.doc.load({ meta: { name: 'other', units: 'mm' } });
  for (let i = 0; i < 4; i++) await tick();
  ok(!h.eng.busy && !h.ws.driving && h.ws.tools.name === 'select' && !h.ws.th.sel.length, 'the command ends with the drawing it was on', `${h.eng.running} ${h.ws.tools.name}`);
});

await section('A step of the same drawing (undo, redo) leaves the view alone', async () => {
  const { h } = await two();
  await box(h, 2000);
  h.ws.view('front');
  const before = eye(h.ws);
  await h.type('U', 'REDO');
  ok(eye(h.ws) === before && shown(h)[1] === 2000, 'same view', `${eye(h.ws)} ${before}`);
});

// ---- the 2D side: what reads the 3D model, or keeps something made for a drawing ----
const { viewLines } = await load('viewport3d-draw.js');
const { styledLines } = await load('vstyle-draw.js');
const { flatOf } = await load('viewport3d-flat.js');
const { docInfoOf } = await load('shell-mount.js');
const { tabView } = await load('vp3d-cmd.js');

/** A drawing with a box `size` wide at (x, 0), mm. */
const drawing = (name, x, size = 1000) => {
  const d = new Doc();
  d.load({ meta: { name, units: 'millimeters' } });
  d.model3d.change('Box', (m) => M3.makeBox(m, [x / 1000, 0], [(x + size) / 1000, size / 1000], 0, size / 1000));
  return d;
};
const asFile = (d) => readDxf(writeDxf(d).text);
const vp = { type: 'viewport', view: 'front', x: 0, y: 0, cx: 0, cy: 0, s: 1 };
const leftmost = (segs) => Math.round(Math.min(...segs.flatMap((l) => [l[0], l[2]])));

await section('A sheet viewport draws the file that is open, not lines kept from the one before', async () => {
  const d = new Doc();
  d.load(asFile(drawing('a', 1000)));
  const lines = () => leftmost(viewLines(d.model3d, vp, d.model3d.k, { wire: true }).visible);
  const styled = () => leftmost(styledLines(d, d.model3d, { ...vp, vstyle: 'mine' }, d.model3d.k).flatMap((p) => p.segs));
  const first = [lines(), styled()], was = d.model3d.version;
  d.load(asFile(drawing('b', 9000)));
  ok(d.model3d.version === was, 'the two files leave the model at the same count', `${was} ${d.model3d.version}`);
  ok(first[0] === 1000 && lines() === 9000, 'its lines', `${first[0]} ${lines()}`);
  ok(first[1] === 1000 && styled() === 9000, 'its lines in a visual style', `${first[1]} ${styled()}`);
});

await section('What is kept for a drawing is not handed to another with the same number of steps', async () => {
  const flatLine = (name, x) => {
    const d = new Doc();
    d.load({ meta: { name, units: 'millimeters' } });
    d.change('line', () => d.add({ type: 'line', layer: '0', x1: x, y1: 0, x2: x + 10, y2: 0 }));
    return d;
  };
  const doc = flatLine('a', 100), other = flatLine('b', 700);
  const x = () => flatOf(doc, vp).segs[0];
  ok(x() === 100, 'the flat objects of the first drawing', String(x()));
  doc.swapContent(other);
  ok(x() === 700, 'the flat objects of the second', String(x()));
  // the Drawing details panel counts triangles once per change
  const one = drawing('one', 0), two = drawing('two', 0);
  two.model3d.change('Box', (m) => M3.makeBox(m, [5, 0], [6, 1], 0, 1));
  one.change('line', () => one.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 1, y2: 0 }));
  ok(one.version === two.version, 'two drawings with the same number of changes', `${one.version} ${two.version}`);
  const info = docInfoOf(one, () => '');
  const a = info.read().counts.triangles;
  one.swapContent(two);
  const b = info.read().counts.triangles;
  ok(a === 12 && b === 24, 'Drawing details counts the open drawing\'s triangles', `${a} ${b}`);
});

await section('A viewport does not take the 3D tab\'s view of another drawing', async () => {
  const { h, id1, id2 } = await two();
  await h.tabs.switchTo(id1);
  h.open3d();
  h.ws.view('left');
  await h.tabs.switchTo(id2);   // Drawing2's 3D tab was shown once by two(); Drawing3 never is
  await h.tabs.add();
  ok(tabView(h.host, h.doc) === null, 'a drawing the 3D tab has not shown has no view from it', JSON.stringify(tabView(h.host, h.doc)));
  await h.tabs.switchTo(id1);
  ok(tabView(h.host, h.doc)?.vdir.map((v) => Math.round(v)).join(' ') === '-1 0 0', 'Drawing1 has its own again, before its 3D tab is opened', JSON.stringify(tabView(h.host, h.doc)));
});

await section('A hidden 3D view is not built when another drawing comes up', async () => {
  // ws3d.js needs a page and three.js, so its rule is read from the source: draw() returns at once while the tab is hidden
  const src = fs.readFileSync(path.join(APP, 'ws3d.js'), 'utf8');
  ok(/\n {2}draw\(\) \{\r?\n {4}if \(!this\.ws\.active\) return;/.test(src), 'draw() does nothing while the 3D tab is hidden');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
