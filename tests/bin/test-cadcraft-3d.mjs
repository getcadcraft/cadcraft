#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-3d.mjs — CadCraft's 3D workspace without a browser (the same modules /lab/cadcraft loads).
 *
 *   node bin/test-cadcraft-3d.mjs [--build dev|x.y] [--no-readers] [--verbose] [--keep]
 *
 * - ModelCraft's kernel copies in cadcraft/<build>/m3d/ are byte-identical to modelcraft/dev (and nothing else is there);
 *   no kernel or adapter module imports three.js.
 * - The commands through a stub host (typed input): EXTRUDE of a rectangle, a circle and a closed polyline with arcs →
 *   closed solids with the right volume; the Delete-originals option; open shapes refused; BOX, WEDGE, CYLINDER; undo and
 *   redo across 2D and 3D edits (one step each).
 * - The 3D tab's workings (ws3d-core.js) driven through a Camera, as the mouse does: PRESSPULL typed and by mouse, 3D
 *   MOVE / COPY / ROTATE / ERASE, EXTRUDE picked by a click inside a rectangle with a picked height, BOX by clicks, VIEW,
 *   VSCURRENT, SELECTALL, the clipboard refusing solids.
 * - Files: DXF R12 round trip (the JSON in block CADCRAFT_3D restores the model exactly; one 3DFACE per face or triangle;
 *   ezdxf audit), a damaged JSON falls back to the faces, other programs' 3DFACEs (written by ezdxf) come in as loose
 *   faces; DWG through libredwg-web (exact restore) and — unless --no-readers — LibreDWG 0.14, libdxfrw and the ODA File
 *   Converter (tools/civilcraft-test/setup-dwg-readers.sh): 3DFACEs present, block CADCRAFT_3D present, ezdxf audit;
 *   GLB (Khronos glTF validator when tools/modelcraft-test has it), OBJ and STL exports.
 */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { kernelBytes, OWNED_ELSEWHERE, NOT_OURS } from '../tools/modelcraft-test/m3d-sync.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BUILD = opt('--build', 'dev');
const VERBOSE = args.includes('--verbose');
const KEEP = args.includes('--keep');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', BUILD);
const MC = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
// the app's language file before any module runs (save notes are t() strings), as bin/test-cadcraft.mjs does
if (fs.existsSync(path.join(APP, 'lang/en.json'))) (await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });

let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const near = (a, b, t = 1e-6) => Math.abs(a - b) <= t;
const rel = (a, b) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-30);
const section = (s) => console.log('\n' + s);
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cc3d-'));

// ---------------------------------------------------------------------------
section('Kernel copies');
// the kernel's files: the list the m3d sync writes (node tools/modelcraft-test/m3d-sync.mjs, 0.7), else the 0.6 list
const KERNEL_LIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '../tools/modelcraft-test/m3d-files.json');
const KERNEL = fs.existsSync(KERNEL_LIST) ? JSON.parse(fs.readFileSync(KERNEL_LIST, 'utf8')).files
  : ['vec.js', 'model.js', 'earcut.js', 'camera.js', 'infer.js', 'tools.js', 'collide.js', 'sun.js', 'units.js', 'view3d.js', 'io.js', 'xml.js', 'strokefont.js', 'viewcube.js', 'viewcube-camera.js', 'viewimage.js'];
{
  const dir = path.join(APP, 'm3d');
  // in a one-app clone (npm test) ModelCraft is not there: then only that the copies exist is checked
  const haveMc = fs.existsSync(MC);
  if (!haveMc) console.log('  (modelcraft/dev not in this checkout — byte-identical checks skipped)');
  // 0.4 G: the kernel says its words as m3d.* keys; it is re-copied here once CadCraft's lang/en.json has them
  // (node tools/modelcraft-test/m3d-keys.mjs). Until then a kernel that differs is a known wait, said as a note.
  let keysPending = false;
  if (haveMc) {
    try {
      const want = Object.keys(JSON.parse(fs.readFileSync(path.join(MC, 'lang/en.json'), 'utf8'))).filter((k) => k.startsWith('m3d.'));
      const have = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
      keysPending = want.some((k) => !(k in have));
    } catch { keysPending = false; }
  }
  const waiting = [];
  for (const f of KERNEL) {
    const a = path.join(MC, f), b = path.join(dir, f);
    const same = fs.existsSync(b) && (!haveMc || kernelBytes(f).equals(fs.readFileSync(b)));
    if (!same && fs.existsSync(b) && keysPending) { waiting.push(f); continue; }   // the kernel moves as one: they wait together
    ok(same, 'm3d/' + f + (haveMc ? ' is byte-identical to modelcraft/dev/' + f : ' is there') + (fs.existsSync(b) ? '' : ' (missing)'));
  }
  if (waiting.length) console.log('  note m3d/ ' + waiting.join(', ') + ': waiting to be re-copied until CadCraft\'s lang/en.json has the m3d.* keys (node tools/modelcraft-test/m3d-keys.mjs --check)');
  // i18n.js is lang's copy of assets/js/i18n.js (kept by tools/lang/sync.mjs), for the kernel's words
  const extra = fs.readdirSync(dir).filter((f) => !KERNEL.includes(f) && f !== 'i18n.js');
  ok(!extra.length, 'm3d/ holds only the kernel copies', extra.join(', '));
  // every relative import inside the copies resolves inside m3d/ (a new ModelCraft dependency must be copied too); i18n.js is the language shell's copy (NOT_OURS)
  const missing = [];
  for (const f of KERNEL) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/from '\.\/([^']+)'/g)) if (!KERNEL.includes(m[1]) && !OWNED_ELSEWHERE.has(m[1]) && !NOT_OURS.has(m[1])) missing.push(f + ' → ' + m[1]);
  ok(!missing.length, 'every module the copies import is copied too', missing.join(', '));
  const VIEWS = new Set(['view3d.js', 'view-realistic.js']);   // the 3D view and its Realistic face style
  const threeUsers = ['model3d.js', 'ws3d-core.js', 'commands3d.js', 'doc.js', 'commands.js', 'dxf.js', 'dwg-save.js', ...KERNEL.filter((f) => !VIEWS.has(f)).map((f) => 'm3d/' + f)]
    .filter((f) => /from 'three'/.test(fs.readFileSync(path.join(APP, f), 'utf8')));
  ok(!threeUsers.length, 'only the views (m3d/view3d.js with view-realistic.js, ws3d.js) import three.js', threeUsers.join(', '));
  const viewUsers = KERNEL.filter((f) => !VIEWS.has(f) && /from '\.\/(?:view3d|view-realistic)\.js'/.test(fs.readFileSync(path.join(dir, f), 'utf8')));
  ok(!viewUsers.length, 'and no other kernel module brings a view in', viewUsers.join(', '));
  const man = JSON.parse(fs.readFileSync(path.join(APP, 'manifest.json'), 'utf8'));
  // The shipped manifest pins the exact version (as it does for every other library); the 'current' alias is the same file.
  // Either way it must be the version that is vendored here: read it from the folder 'current' points at.
  const threeDir = path.join(ROOT, 'public_html/assets/vendor/three');
  const threeNow = fs.existsSync(path.join(threeDir, 'current')) ? path.basename(fs.realpathSync(path.join(threeDir, 'current'))) : null;
  ok(!!threeNow && [`/assets/vendor/three/${threeNow}/three.module.js`, '/assets/vendor/three/current/three.module.js'].includes(man.imports?.three), 'the manifest maps "three" to the vendored three.js', `manifest: ${man.imports?.three}, vendored: ${threeNow}`);
  // cadcraft.js and the modules its init() sections moved to (0.11 PERF.71 round two: cadui-*.js)
  const main = ['cadcraft.js', ...fs.readdirSync(APP).filter((f) => /^cadui-.*\.js$/.test(f)).sort()].map((f) => fs.readFileSync(path.join(APP, f), 'utf8')).join('\n');
  ok(/import\('\.\/ws3d\.js'\)/.test(main) && !/^import .*ws3d/m.test(main), 'cadcraft.js loads the 3D view lazily (import() on first open)');
}

const G = await load('geom.js');
const { Doc } = await load('doc.js');
const { Engine } = await load('commands.js');
const M3 = await load('model3d.js');
const { Workspace3D } = await load('ws3d-core.js');
const { readDxf, writeDxf } = await load('dxf.js');
const { saveDwg } = await load('dwg-save.js');
const { importDwg } = await load('dwg-import.js');
const { readDwg } = await load('dwg/read.js');
const K = await import(pathToFileURL(path.join(APP, 'm3d/model.js')).href);

function harness() {
  const doc = new Doc();
  const log = [], blobs = [];
  const host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), shift: false,
    print: (s) => log.push(s), prompt: (s) => { host.lastPrompt = s; },
    setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: (p) => { let best = null, bd = 0.5; for (const e of doc.all()) { const d = G.distToEntity(e, p, doc.blocks); if (d < bd) { bd = d; best = e.id; } } return best; },
    pickWindow: (w, crossing) => doc.all().filter((e) => G.inWindow(e, w, crossing, doc.blocks)).map((e) => e.id),
    zoomExtents: () => {}, zoomWindow: () => {},
    saveBlob: (name, data, mime) => blobs.push({ name, data, mime }),
  };
  const eng = new Engine(doc, host);
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const type = async (...lines) => { for (const l of lines) { eng.text(l); await tick(); await tick(); } };
  return { doc, host, eng, log, blobs, type, tick };
}
const solids = (doc) => M3.solidsOf(doc.model3d);
const vol = (doc, i = 0) => { const s = solids(doc)[i]; const k = doc.model3d.k; return s && s.volume !== null ? s.volume / (k * k * k) : null; };
const lastId = (doc) => [...doc.model.keys()].pop();

// ---------------------------------------------------------------------------
section('Units and outlines');
{
  ok(M3.mPerUnit('') === 0.001 && M3.mPerUnit('inches') === 0.0254 && M3.mPerUnit('feet') === 0.3048 && M3.mPerUnit('meters') === 1, 'drawing units → meters (unitless = millimeters)');
  ok(M3.displayUnit('') === 'mm' && M3.displayUnit('inches') === 'in' && M3.displayUnit('feet') === 'ft-in', 'ModelCraft display units follow the drawing');
  ok(M3.withUnit('100', '') === '0.1m' && M3.withUnit('2', 'feet') === 0.6096 + 'm' && M3.withUnit('3x', '') === '3x', 'a bare typed number is in drawing units');
  ok(M3.outline2d({ type: 'line', x1: 0, y1: 0, x2: 1, y2: 0 }).error && M3.outline2d({ type: 'poly', closed: false, pts: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }] }).error, 'lines and open polylines are not closed shapes');
  const o = M3.outline2d({ type: 'circle', cx: 0, cy: 0, r: 10 });
  ok(o.pts.length === 48 && rel(o.area, 24 * 100 * Math.sin(Math.PI / 24)) < 1e-12, 'a circle is a 48-sided outline');
}

// ---------------------------------------------------------------------------
section('EXTRUDE, BOX, WEDGE, CYLINDER (typed)');
{
  const { doc, host, eng, type, log } = harness();
  await type('REC', '0,0', '@100,50');
  host.selection = new Set([lastId(doc)]);
  await type('EXTRUDE', '30');
  const s = solids(doc);
  ok(s.length === 1 && s[0].closed, 'EXTRUDE of a rectangle → one closed solid', JSON.stringify(s));
  ok(near(vol(doc), 150000, 1e-6), 'its volume is 100 × 50 × 30', String(vol(doc)));
  ok(doc.count() === 1, 'the rectangle stays (originals kept by default)');
  ok(doc.undoStack.length === 2, 'REC and EXTRUDE are one undo step each', String(doc.undoStack.length));
  ok(log.some((l) => /Extruded 1 solid, 30 high \(150000 cubic drawing units\)/.test(l)), 'the history says what was made', log.slice(-2).join(' | '));
  doc.undo();
  ok(solids(doc).length === 0 && doc.count() === 1, 'Ctrl+Z takes the solid away, the rectangle stays');
  doc.redo();
  ok(solids(doc).length === 1 && near(vol(doc), 150000, 1e-6), 'redo brings it back');
}
{
  const { doc, type } = harness();
  await type('C', '0,0', '10');
  await type('EXTRUDE', 'ALL', '', '5');
  const ring = M3.outline2d(doc.all()[0]);
  ok(solids(doc).length === 1 && solids(doc)[0].closed, 'EXTRUDE of a circle (selected by typing ALL) → closed solid');
  ok(ring.pts.length === 48 && rel(vol(doc), Math.PI * 100 * 5) < 1e-9, 'its volume is πr²h, from the true circle (the shape is drawn with 48 sides)', String(vol(doc)));
  const d = doc.model3d.def(doc.model3d.root.insts.values().next().value.def);
  ok([...d.edges.values()].filter((e) => e.soft).length === 48, 'the cylinder\'s 48 side edges are soft (shaded smooth, no edge lines)');
}
{
  const { doc, host, type } = harness();
  // a slot: two straight sides and two half-circle ends (bulge 1), radius 10 → 40 × 20 + π × 10²
  doc.change('slot', () => doc.add({ type: 'poly', closed: true, pts: [{ x: 0, y: 0, b: 0 }, { x: 40, y: 0, b: 1 }, { x: 40, y: 20, b: 0 }, { x: 0, y: 20, b: 1 }] }));
  host.selection = new Set([lastId(doc)]);
  await type('EXT', '10');
  const exact = (800 + Math.PI * 100) * 10;
  ok(solids(doc).length === 1 && solids(doc)[0].closed, 'EXTRUDE of a closed polyline with arcs → closed solid');
  ok(rel(vol(doc), exact) < 1e-9 && solids(doc)[0].faces === 52, 'its volume is the exact slot\'s, not that of the flat steps it is drawn with (arcs at 48 a turn)', vol(doc) + ' vs ' + exact + ', faces ' + solids(doc)[0].faces);
  const bb = solids(doc)[0].bbox, k = doc.model3d.k;
  ok(near(bb.min[0] / k, -10, 1e-6) && near(bb.max[0] / k, 50, 1e-6) && near(bb.max[2] / k, 10, 1e-9), 'the arcs bulge the right way (from −10 to 50 along X)', JSON.stringify(bb));
}
{
  const { doc, host, type, log } = harness();
  await type('PL', '0,0', '10,0', '10,10', '');
  host.selection = new Set([lastId(doc)]);
  await type('EXTRUDE');
  ok(solids(doc).length === 0 && log.some((l) => /open/.test(l)), 'an open polyline is refused, and says why', log.slice(-3).join(' | '));
  await type('REC', '0,0', '@10,10');
  host.selection = new Set([lastId(doc)]);
  const steps = doc.undoStack.length;
  await type('EXTRUDE', 'D', '-4');
  ok(solids(doc).length === 1 && doc.count() === 1 && near(solids(doc)[0].bbox.max[2], 0, 1e-12) && near(solids(doc)[0].bbox.min[2] / doc.model3d.k, -4, 1e-9), 'D deletes the original; a negative height goes down', JSON.stringify(solids(doc)[0]?.bbox));
  ok(doc.undoStack.length === steps + 1, 'extrude + delete is one undo step');
  doc.undo();
  ok(solids(doc).length === 0 && doc.count() === 2, 'one Ctrl+Z brings the rectangle back and removes the solid');
}
{
  const { doc, type } = harness();
  await type('BOX', '0,0', '@10,20', '5');
  ok(solids(doc).length === 1 && solids(doc)[0].closed && near(vol(doc, 0), 1000, 1e-6), 'BOX 10 × 20 × 5 = 1000', String(vol(doc, 0)));
  await type('WEDGE', '20,0', '@10,20', '5');
  const w = solids(doc)[1];
  ok(w && w.closed && near(vol(doc, 1), 500, 1e-6), 'WEDGE of the same size = half the box', String(vol(doc, 1)));
  const wd = doc.model3d.def(doc.model3d.root.insts.get(w.iid).def), wm = doc.model3d.root.insts.get(w.iid).m, k = doc.model3d.k;
  const tops = [...wd.verts.values()].map((p) => [p[0] + wm[12], p[2] + wm[14]]).filter(([, z]) => near(z / k, 5, 1e-9));
  ok(tops.length === 2 && tops.every(([x]) => near(x / k, 20, 1e-9)), 'the wedge is full height at the first corner\'s X and slopes to the other', JSON.stringify(tops));
  await type('CYL', '50,0', '10', '5');
  ok(solids(doc).length === 3 && solids(doc)[2].closed && rel(vol(doc, 2), Math.PI * 100 * 5) < 1e-9, 'CYLINDER r 10 × 5: a closed solid, volume πr²h');
  ok(doc.undoStack.length === 3, 'each one undo step');
}
{
  const { doc, type } = harness();
  await type('L', '0,0', '10,0', '');
  await type('BOX', '0,0', '@10,10', '10');
  ok(doc.count() === 1 && solids(doc).length === 1 && doc.dirty, 'a line, then a box');
  await type('UNDO');
  ok(doc.count() === 1 && solids(doc).length === 0, 'UNDO takes the box (the last thing done)');
  await type('UNDO');
  ok(doc.count() === 0 && solids(doc).length === 0, 'UNDO again takes the line');
  await type('REDO', 'REDO');
  ok(doc.count() === 1 && solids(doc).length === 1, 'REDO twice brings both back, in order');
  doc.markSaved();
  await type('BOX', '20,0', '@5,5', '5');
  ok(doc.dirty, 'a 3D edit makes the drawing "changed"');
}

{
  // the drawing's units change: the solids follow, one undo step with the units
  const { doc, type } = harness();
  await type('BOX', '0,0', '@10,20', '5');
  const w0 = solids(doc)[0].bbox.max.slice();
  const steps = doc.undoStack.length;
  const r = M3.setUnits(doc, 'inches');
  const s1 = solids(doc)[0], k = doc.model3d.k;
  ok(r.scaled && near(r.ratio, 25.4, 1e-12) && doc.meta.units === 'inches', 'units → inches with a solid: the 3D model is scaled ×25.4', JSON.stringify(r));
  ok(near(s1.bbox.max[0] / k, 10, 1e-9) && near(s1.bbox.max[1] / k, 20, 1e-9) && near(s1.bbox.max[2] / k, 5, 1e-9) && near(s1.bbox.max[0], 0.254, 1e-12), 'it stays on the drawing: still 10 × 20 × 5 drawing units (now 254 mm wide)', JSON.stringify(s1.bbox));
  ok(doc.undoStack.length === steps + 1 && doc.model3d.units === 'in', 'one undo step; typed lengths now read in inches');
  doc.undo();
  ok(doc.meta.units === '' && JSON.stringify(solids(doc)[0].bbox.max) === JSON.stringify(w0), 'undo puts the units and the solid back together');
  doc.redo();
  ok(doc.meta.units === 'inches' && near(solids(doc)[0].bbox.max[0], 0.254, 1e-12), 'redo too');
  const e = harness();
  const r2 = M3.setUnits(e.doc, 'meters');
  ok(!r2.scaled && e.doc.meta.units === 'meters' && e.doc.undoStack.length === 0, 'without solids, units stay a setting (nothing to undo, as before)');
}

// ---------------------------------------------------------------------------
section('The 3D tab driven through a camera (ws3d-core.js)');
function ws3d() {
  const h = harness();
  const ws = new Workspace3D({ doc: h.doc, engine: h.eng, host: h.host });
  h.host.ws3d = ws;
  ws.active = true;
  ws.cam.setSize(800, 600);
  ws.cam.persp = false;
  return { ...h, ws };
}
/** Screen pixel of a point in drawing units. */
const scr = (ws, x, y, z = 0) => { const k = ws.k, p = ws.cam.project([x * k, y * k, z * k]); return { x: p[0], y: p[1] }; };
{
  const { doc, eng, ws, type, tick, log } = ws3d();
  await type('BOX', '0,0', '@10,20', '5');
  ws.view('iso');
  // PRESSPULL: click the top face, type a distance
  eng.run('PRESSPULL'); await tick();
  ok(eng.expects === 'string' && ws.tools.name === 'push', 'PRESSPULL runs ModelCraft\'s push/pull tool');
  let p = scr(ws, 5, 10, 5);
  ws.click(p.x, p.y); await tick();
  ok(ws.tools.tool.busy && ws.th.path.length === 1, 'a click on the box opens it and takes its top face');
  const steps = doc.undoStack.length;
  await type('10');
  await tick();
  ok(!eng.busy && near(vol(doc), 10 * 20 * 15, 1e-6) && solids(doc)[0].closed, 'typing 10 pulls it to 15 high: volume 3000, still closed', String(vol(doc)));
  ok(doc.undoStack.length === steps + 1 && ws.th.path.length === 0 && ws.tools.name === 'select', 'one undo step; the box is closed again and Select is back');
  doc.undo();
  ok(near(vol(doc), 1000, 1e-6), 'Ctrl+Z puts the face back');
  // by mouse: click the top face, then click where the cursor shows it 8 high
  eng.run('PRESSPULL'); await tick();
  p = scr(ws, 5, 10, 5);
  ws.click(p.x, p.y); await tick();
  ok(ws.tools.tool.busy, 'PRESSPULL by mouse: the first click takes the face');
  const q = scr(ws, 5, 10, 8);
  ws.move({ x: q.x, y: q.y }); ws.click(q.x, q.y); await tick();
  ok(!eng.busy && near(vol(doc), 10 * 20 * 8, 1e-3), 'the second click sets the height where the cursor is (8)', String(vol(doc)));
}
{
  const { doc, eng, ws, type, tick } = ws3d();
  await type('BOX', '0,0', '@10,20', '5');
  ws.view('iso');
  const iid = doc.model3d.root.insts.keys().next().value;
  ws.th.setSel([{ t: 'i', id: iid }]);
  await type('MOVE');
  ok(eng.expects === 'string' && ws.tools.name === 'move', 'MOVE on the 3D tab with a solid selected runs ModelCraft\'s move tool');
  await type('<100,0,7>');
  const k = doc.model3d.k;
  let bb = solids(doc)[0].bbox;
  ok(!eng.busy && near(bb.min[0] / k, 100, 1e-6) && near(bb.min[2] / k, 7, 1e-6), 'typing <100,0,7> moves it 100 along X and 7 up (drawing units)', JSON.stringify(bb));
  ws.th.setSel([{ t: 'i', id: iid }]);
  await type('COPY', '@0,50');
  ok(solids(doc).length === 2 && near(solids(doc)[1].bbox.min[1] / k, 50, 1e-6), 'COPY @0,50 makes a second solid 50 along Y', JSON.stringify(solids(doc).map((s) => s.bbox.min)));
  ws.th.setSel([{ t: 'i', id: iid }]);
  await type('ROTATE', '90');
  bb = solids(doc)[0].bbox;
  ok(near((bb.max[0] - bb.min[0]) / k, 20, 1e-6) && near((bb.max[1] - bb.min[1]) / k, 10, 1e-6), 'ROTATE 90 turns it about its middle (10 × 20 becomes 20 × 10)', JSON.stringify(bb));
  ws.th.setSel([{ t: 'i', id: iid }]);
  const steps = doc.undoStack.length;
  await type('ERASE');
  ok(solids(doc).length === 1 && doc.undoStack.length === steps + 1, 'ERASE removes the selected solid, one undo step');
  await type('SELECTALL');
  ok(ws.th.sel.length === 1 && ws.th.sel[0].t === 'i', 'SELECTALL on the 3D tab selects the solids');
  void tick;
}
{
  // the selection can go while MOVE, COPY or ROTATE waits (here its solid is undone): a typed value then says what to select
  for (const [cmd, value, words] of [['MOVE', '<100,0,0>', 'Select what to move first.'], ['COPY', '@0,50', 'Select what to move first.'], ['ROTATE', '90', 'Select what to rotate first.']]) {
    const { doc, eng, ws, type, log } = ws3d();
    await type('BOX', '0,0', '@10,20', '5');
    ws.view('iso');
    ws.selectAll();
    await type(cmd);
    doc.undo();
    ok(eng.busy && ws.th.sel.length === 0, cmd + ' is still waiting after its solid is undone, with nothing selected');
    const from = log.length;
    await type(value);
    const said = log.slice(from);
    ok(said.includes(words) && !said.some((l) => /^Error:/.test(l)) && eng.busy, cmd + ' with nothing selected: a typed value says "' + words + '" and the command goes on', said.join(' | '));
    await type('');
    ok(!eng.busy && ws.tools.name === 'select', cmd + ': Enter then ends it');
  }
}
{
  // 0.4 C12: UNION, SUBTRACT, INTERSECT (boolean3d.js; manifold-3d from the vendored copy: the app's import map names it)
  const B = await load('boolean3d.js');
  const M = await B.manifold(() => import(pathToFileURL(path.join(ROOT, 'public_html/assets/vendor/manifold-3d/current/manifold.js')).href));
  const volAll = (doc) => { const k = doc.model3d.k; return solids(doc).reduce((s, x) => s + x.volume, 0) / (k * k * k); };
  for (const [op, want] of [['union', 1000 + 1000 - 125], ['subtract', 1000 - 125], ['intersect', 125]]) {
    const { doc, ws, type, log } = ws3d();
    await type('BOX', '0,0', '@10,10', '10');
    await type('BOX', '5,5', '@10,10', '10');
    const [a, b] = [...doc.model3d.root.insts.keys()];
    doc.model3d.change('lift', (m) => { m.root.insts.get(b).m[14] += 5 * m.k; });   // the second box 5 higher
    const steps = doc.undoStack.length;
    if (op === 'subtract') { ws.th.setSel([{ t: 'i', id: a }]); const run = type('SUBTRACT'); await run; ws.th.setSel([{ t: 'i', id: b }]); await type(''); }
    else { ws.th.setSel([{ t: 'i', id: a }, { t: 'i', id: b }]); await type(op.toUpperCase()); }
    for (let i = 0; i < 20 && solids(doc).length !== 1; i++) await new Promise((r) => setTimeout(r, 10));
    const s = solids(doc);
    ok(s.length === 1 && s[0].closed && near(volAll(doc), want, 1e-6) && doc.undoStack.length === steps + 1, op.toUpperCase() + ': two 10-cubes overlapping 5 × 5 × 5 → one closed solid of exactly ' + want + ' (corners back on the 1 µm grid; one undo step)', JSON.stringify([s.length, volAll(doc), log.slice(-2)]));
    doc.undo();
    ok(solids(doc).length === 2, op.toUpperCase() + ': undo gives the two solids back');
  }
  {
    const { doc, ws, type, log } = ws3d();
    await type('BOX', '0,0', '@10,10', '10');
    await type('BOX', '50,0', '@10,10', '10');
    ws.th.setSel([...doc.model3d.root.insts.keys()].map((id) => ({ t: 'i', id })));
    await type('INTERSECT');
    for (let i = 0; i < 20 && !/nothing in common/.test(log.join('\n')); i++) await new Promise((r) => setTimeout(r, 10));
    ok(solids(doc).length === 2 && /nothing in common/.test(log.join('\n')), 'INTERSECT of solids that do not touch says so and changes nothing');
  }
  void M;
}
{
  // 0.4 C14: snapping to the 2D linework, window / crossing selection of 2D objects, the 3D view saved in the file
  const Inf = await load('m3d/infer.js');
  {
    const { doc, ws, type } = ws3d();
    await type('L', '0,0', '100,0', '');
    await type('BOX', '0,30', '@20,20', '10');
    ws.view('top');
    const p = scr(ws, 100, 0, 0);
    const r = ws.inferAt({ x: p.x + 3, y: p.y + 2 });
    ok(r && r.kind === 'end' && near(r.p[0] / ws.k, 100, 1e-6) && near(r.p[1] / ws.k, 0, 1e-6), 'the 3D view snaps to the end of a 2D line on the ground', JSON.stringify(r && { kind: r.kind, p: r.p.map((x) => x / ws.k) }));
    const m = scr(ws, 50, 0, 0), rm = ws.inferAt({ x: m.x + 2, y: m.y + 2 });
    ok(rm && rm.kind === 'mid' && near(rm.p[0] / ws.k, 50, 1e-6), 'and to its middle', JSON.stringify(rm && rm.kind));
    const sel = Inf.pick(ws.th.scene(), ws.cam, p.x, p.y, { path: [] });
    ok(!sel || (sel.t !== 'e' && !String(sel.id).startsWith('2d')), 'but a click there never selects the 2D line as a 3D edge', JSON.stringify(sel));
    void doc;
  }
  {
    const { doc, ws, type, eng, host } = ws3d();
    await type('REC', '0,0', '@10,10');
    const rect = [...doc.model.keys()].pop();
    await type('L', '50,0', '60,0', '');
    const line = [...doc.model.keys()].pop();
    ws.view('top');
    await type('EXTRUDE');
    const drag = (a, b) => { ws.down({ x: a.x, y: a.y, button: 0 }); ws.move({ x: b.x, y: b.y, button: 0 }); ws.up({ x: b.x, y: b.y, button: 0 }); };
    drag(scr(ws, -5, -5), scr(ws, 20, 15));
    ok(host.selection.has(rect) && !host.selection.has(line), 'a left-to-right drag on the 3D view takes the 2D objects wholly inside (window)', JSON.stringify([...host.selection]));
    drag(scr(ws, 55, 5), scr(ws, 30, -5));
    ok(host.selection.has(line), 'a right-to-left drag takes what it crosses (crossing)', JSON.stringify([...host.selection]));
    eng.escape();
  }
  {
    const { doc, ws, type } = ws3d();
    await type('BOX', '0,0', '@10,10', '10');
    ws.view('front'); ws.cam.persp = false; ws.setStyle('wire');
    const want = ws.viewState();
    const back = (r) => { const d = new Doc(); d.load(r); return d.model3d.savedView; };
    const vx = back(readDxf(writeDxf(doc).text)), vw = back(importDwg((await load('dwg/read.js')).readDwg(saveDwg(doc).bytes), { versionTag: 'AC1015' }));
    const same = (v) => v && v.persp === false && v.style === 'wire' && v.eye.every((x, i) => near(x, want.eye[i], 1e-9)) && v.target.every((x, i) => near(x, want.target[i], 1e-9));
    ok(same(vx) && same(vw), 'the 3D view (camera, projection, visual style) is saved in DXF and DWG and read back', JSON.stringify([want, vx, vw]));
    const d2 = new Doc(); d2.load(readDxf(writeDxf(doc).text));
    const ws2 = new Workspace3D({ doc: d2, engine: new Engine(d2, {}), host: {} });
    ws2.cam.setSize(800, 600);
    ok(ws2.applySaved() && ws2.cam.persp === false && ws2.styleKey === 'wire' && near(ws2.cam.eye[1], want.eye[1], 1e-9), 'the 3D tab opens on it');
    // MW.579: Conceptual is saved and read back in DXF and DWG; a key this build does not know opens on the default style
    ws.setStyle('concept');
    const vc = back(readDxf(writeDxf(doc).text)), vcw = back(importDwg((await load('dwg/read.js')).readDwg(saveDwg(doc).bytes), { versionTag: 'AC1015' }));
    ok(vc?.style === 'concept' && vcw?.style === 'concept', 'MW.579: style concept is saved in DXF and DWG and read back', JSON.stringify([vc?.style, vcw?.style]));
    const dx = writeDxf(doc).text.replace(/concept/g, 'zzzzzzz');
    const d3 = new Doc(); d3.load(readDxf(dx));
    const ws3 = new Workspace3D({ doc: d3, engine: new Engine(d3, {}), host: {} });
    ws3.cam.setSize(800, 600); ws3.applySaved();
    ok(ws3.styleKey === 'edges' || ws3.styleKey === 'shaded', 'MW.579: an unknown style key opens on the default style', ws3.styleKey);
  }
}
{
  // 0.4 C13: EXTRUDE Taper angle, REVOLVE, SWEEP (shapes3d.js), through the commands
  const S = await load('shapes3d.js');
  const volOf = (doc) => { const k = doc.model3d.k; return solids(doc).reduce((s, x) => s + (x.volume ?? NaN), 0) / (k * k * k); };
  {
    const { doc, type } = harness();
    await type('REC', '0,0', '@10,10');
    await type('EXTRUDE', 'L', '', 'T', String(Math.atan(0.25) * 180 / Math.PI), '10');
    ok(solids(doc).length === 1 && solids(doc)[0].closed && near(volOf(doc), 1000 / 3 * (1 + 0.25 + 0.5), 1e-6), 'EXTRUDE Taper angle: a 10 × 10 square, 10 high, sides leaning in by 1 in 4 → a frustum of 583.33', volOf(doc));
  }
  {
    const { doc, type, log } = harness();
    await type('REC', '1,0', '@1,1');
    await type('REVOLVE', 'L', '', 'Y', '');
    const want = Math.PI * (4 - 1);   // the true ring between radius 1 and 2, 1 high (it is drawn with 48 steps)
    ok(solids(doc).length === 1 && solids(doc)[0].closed && near(volOf(doc), want, 1e-6) && /360°/.test(log.join('\n')), 'REVOLVE about the Y axis, 360° (Enter): a 1 × 1 square from x = 1 to 2 → a ring of ' + want.toFixed(4), volOf(doc));
    await type('REC', '-5,0', '@10,1');
    await type('REVOLVE', 'L', '', 'Y', '90');
    ok(solids(doc).length === 1 && /crosses the axis/.test(log.join('\n')), 'REVOLVE refuses a shape that crosses its axis, and says why');
  }
  {
    const { doc, host, eng, type, tick } = harness();
    await type('REC', '0,0', '@1,1');
    const prof = [...doc.model.keys()].pop();
    await type('PLINE', '0,20', '10,20', '10,30', '');
    host.setSelection(new Set([prof]));
    await type('SWEEP');
    eng.click({ x: 5, y: 20 }); await tick(); await tick();
    ok(solids(doc).length === 1 && solids(doc)[0].closed && near(volOf(doc), 20, 1e-6), 'SWEEP a 1 × 1 square along an L-shaped polyline 10 + 10 long → 20 (mitered corner)', volOf(doc));
  }
  {
    const m3 = new Doc().model3d;
    ok(S.insetRing([[0, 0], [10, 0], [10, 10], [0, 10]], 6) === null, 'a taper that would turn the top inside out is refused (insetRing → null)');
    let threw = '';
    try { m3.change('x', () => S.makeSwept(m3, [[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 0], [10, 0], [0, 0.01]], false)); } catch (err) { threw = err.message; }
    ok(/turns back on itself/.test(threw) && M3.solidsOf(m3).length === 0, 'a path that doubles back is refused and leaves nothing', threw);
  }
}
{
  // REVOLVE's volume is the true one (the angle × the profile's area × how far its centre goes round), not the 48-step mesh's
  const PI = Math.PI;
  /** Revolve the object `make` leaves last in the drawing; `axis` = what is typed at the axis prompts. */
  const turn = async (make, axis = ['Y'], angle = '') => {
    const h = harness();
    await make(h);
    h.host.selection = new Set([lastId(h.doc)]);
    await h.type('REVOLVE', ...axis, angle);
    return h;
  };
  const rect = (a, b) => (h) => h.type('REC', a, b);
  const add = (e) => (h) => { h.doc.change('add', () => h.doc.add({ layer: '0', ...e })); };
  const right = (h, want, name) => ok(solids(h.doc).length === 1 && solids(h.doc)[0].closed && solids(h.doc)[0].curve && rel(vol(h.doc) ?? 0, want) < 1e-9, name + ' → ' + want.toFixed(4), vol(h.doc) + ' | ' + h.log.slice(-1));

  const cyl = await turn(rect('0,0', '@10,30'));
  right(cyl, 3000 * PI, 'REVOLVE of a 10 × 30 rectangle on its axis: the cylinder of radius 10');
  const made = harness();
  await made.type('CYLINDER', '0,0', '10', '30');
  ok(near(vol(cyl.doc), vol(made.doc), 1e-6) && cyl.log.some((l) => /9424\.778 cubic drawing units, from the true curves/.test(l)), 'and CYLINDER of the same shape says the same number', cyl.log.slice(-1) + ' | ' + made.log.slice(-1));
  right(await turn(rect('10,0', '@10,30')), 9000 * PI, 'a ring from radius 10 to 20');
  right(await turn(rect('10,0', '@10,30'), ['Y'], '90'), 2250 * PI, 'a quarter of that ring');
  right(await turn(rect('10,0', '@10,30'), ['Y'], '-90'), 2250 * PI, 'a quarter turned the other way');
  right(await turn((h) => h.type('C', '20,0', '5'), ['Y']), 1000 * PI * PI, 'a circle of radius 5, 20 from the axis (a torus: the profile is the true circle too)');
  right(await turn(add({ type: 'ellipse', cx: 30, cy: 0, mx: 10, my: 0, ratio: 0.5, t0: 0, t1: 2 * PI })), 3000 * PI * PI, 'a 20 × 10 ellipse, 30 from the axis');
  right(await turn(add({ type: 'poly', closed: true, pts: [{ x: 0, y: -10, b: 1 }, { x: 0, y: 10, b: 0 }] })), 4000 / 3 * PI, 'a half disk of radius 10 on its diameter: a sphere');
  // the slot (40 × 20 with half-round ends, area 800 + 100π, centre 10 above the X axis), starting on a straight side
  right(await turn(add({ type: 'poly', closed: true, pts: [{ x: 0, y: 0, b: 0 }, { x: 40, y: 0, b: 1 }, { x: 40, y: 20, b: 0 }, { x: 0, y: 20, b: 1 }] }), ['X']), 20 * PI * (800 + 100 * PI), 'a polyline with arcs about the X axis');
  right(await turn(rect('10,0', '@10,10'), ['0,0', '10,10']), 2 * PI * (10 / Math.SQRT2) * 100, 'a square about a sloping axis through two picked points');

  // the figure stays with the solid through undo, redo, saving and opening; a moved corner drops it
  const h = await turn(rect('10,0', '@10,30'));
  h.doc.undo();
  h.doc.redo();
  right(h, 9000 * PI, 'after undo and redo');
  const again = new M3.Model3D();
  again.load(JSON.parse(JSON.stringify(h.doc.model3d.toJSON())));
  ok(M3.solidsOf(again)[0]?.curve && near(M3.solidsOf(again)[0].volume, solids(h.doc)[0].volume, 1e-12), 'the true volume survives saving and opening', String(M3.solidsOf(again)[0]?.volume));
  const d = again.def(again.root.insts.values().next().value.def);
  d.verts.values().next().value[2] += 0.001;
  ok(!M3.solidsOf(again)[0].curve, 'a moved corner: the kept figure no longer fits, so the mesh is measured');
}
{
  // REVOLVE takes no more than a full turn, and its prompt shows one default
  const S = await load('shapes3d.js');
  const h = harness();
  await h.type('REC', '10,0', '@10,30');
  h.host.selection = new Set([lastId(h.doc)]);
  await h.type('REVOLVE', 'Y');
  ok(h.host.lastPrompt === 'Specify angle of revolution <360>:', 'the angle prompt shows one default', h.host.lastPrompt);
  for (const a of ['361', '720', '-361']) {
    const n = h.log.length;
    await h.type(a);
    ok(solids(h.doc).length === 0 && h.eng.expects === 'angle' && h.log.slice(n).some((l) => /between -360 and 360 degrees/.test(l)), 'an angle of ' + a + ' is refused in words and asked again', h.log.slice(n).join(' | '));
  }
  await h.type('-360');
  ok(solids(h.doc).length === 1 && solids(h.doc)[0].closed && rel(vol(h.doc), 9000 * Math.PI) < 1e-9, '-360 is a full turn', String(vol(h.doc)));
  const z = harness();
  await z.type('REC', '10,0', '@10,30');
  z.host.selection = new Set([lastId(z.doc)]);
  await z.type('REVOLVE', 'Y', '0');
  ok(solids(z.doc).length === 1 && rel(vol(z.doc), 9000 * Math.PI) < 1e-9, '0 is still a full turn', String(vol(z.doc)));
  // the object may go while the angle is asked (a shared drawing): it is still revolved as picked
  const w = harness();
  await w.type('C', '20,0', '5');
  const gone = lastId(w.doc);
  w.host.selection = new Set([gone]);
  await w.type('REVOLVE', 'Y');
  w.doc.change('erased elsewhere', () => w.doc.remove(gone));
  await w.type('');
  ok(solids(w.doc).length === 1 && rel(vol(w.doc), 1000 * Math.PI * Math.PI) < 1e-9, 'an object erased while the angle is asked is revolved as it was picked', w.log.slice(-1).join(''));
  const m3 = new Doc().model3d;
  let threw = '';
  try { m3.change('x', () => S.makeRevolved(m3, [[1, 0], [2, 0], [2, 1], [1, 1]], [0, 0], [0, 1], 2 * Math.PI + 0.01)); } catch (err) { threw = err.message; }
  ok(/between -360 and 360 degrees/.test(threw) && M3.solidsOf(m3).length === 0, 'makeRevolved refuses more than a full turn and leaves nothing', threw);
}
{
  const { doc, eng, ws, type, tick, log } = ws3d();
  await type('REC', '200,0', '@50,40');
  const rid = lastId(doc);
  ws.view('iso');
  await type('EXTRUDE');
  ok(eng.expects === 'select', 'EXTRUDE asks for objects');
  let p = scr(ws, 225, 20, 0);
  ws.click(p.x, p.y); await tick();
  ok(ws.host.selection.has(rid), 'a click inside the rectangle on the 3D view picks it');
  await type('');
  ok(eng.expects === 'number' && !!eng.waiting.opts.height, 'then the height, which a click can pick');
  ws.view('front');
  const q = scr(ws, 225, 0, 12);
  ws.move({ x: q.x, y: q.y }); ws.click(q.x, q.y); await tick();
  const s = solids(doc)[0];
  ok(s && s.closed && near(s.bbox.max[2] / doc.model3d.k, 12, 0.05), 'the picked height (12) makes the solid', JSON.stringify(s?.bbox));
  // BOX by clicks on the ground, typed height
  ws.view('top');
  await type('BOX');
  p = scr(ws, 300, 0); ws.click(p.x, p.y); await tick();
  p = scr(ws, 320, 10); ws.move({ x: p.x, y: p.y }); ws.click(p.x, p.y); await tick();
  await type('6');
  ok(solids(doc).length === 2 && rel(vol(doc, 1), 20 * 10 * 6) < 1e-3, 'BOX by two clicks on the ground and a typed height', String(vol(doc, 1)));
  await type('VIEW', 'F');
  const dir = ws.cam.axes().z;
  ok(near(dir[1], -1, 1e-6), 'VIEW F looks from the front', JSON.stringify(dir));
  await type('VIEW', 'PA');
  ok(ws.cam.persp === false, 'VIEW PA: parallel projection');
  await type('VSCURRENT', 'H');
  ok(ws.styleKey === 'hidden' && ws.style.mode === 'hidden', 'VSCURRENT H: hidden line');
  await type('VS', 'X');
  ok(ws.style.mode === 'xray', 'VS X: X-ray');
  await type('VS', 'C');
  ok(ws.styleKey === 'concept' && ws.style.mode === 'concept', 'VS C: Conceptual (MW.579)');
  await type('VS', 'S');
  ok(ws.styleKey === 'shaded' && ws.style.mode === 'shaded', 'VS S returns to Shaded');
  await type('COPYCLIP');
  ok(log.some((l) => /clipboard holds 2D objects/.test(l)), 'COPYCLIP on the 3D tab says the clipboard is for 2D objects');
  const lines = ws.lines();
  ok(lines.batches.size >= 1 && lines.bbox && near(lines.bbox.max[0] / doc.model3d.k, 250, 1e-9), 'the 2D drawing comes into the 3D view as lines on the ground', JSON.stringify(lines.bbox));
}

// ---------------------------------------------------------------------------
section('UCS Face (MW.280; ucs-face.js, ws3d-face.js, ucs-face-cmd.js)');
{
  const F = await load('ucs-face.js'), U = await load('ucs.js');
  const nv = (a, b, t = 1e-9) => a.every((x, i) => near(x, b[i], t));
  // a 100 × 60 rectangle at z = 40 as two triangles, with a split point in the middle of one side
  const tris = [[[0, 0, 40], [50, 0, 40], [0, 60, 40]], [[50, 0, 40], [100, 0, 40], [100, 60, 40]], [[50, 0, 40], [100, 60, 40], [0, 60, 40]]];
  const o = F.outlineOf(tris, [0, 0, 1]);
  ok(o.flat && o.corners.length === 4 && o.corners.every((c) => c.to.length === 2), 'outline: four corners; a split point in a side is not a corner', JSON.stringify(o.corners.map((c) => c.p)));
  let f = F.frameFromFace(o, [0, 0, 1], [8, 5, 40]);
  ok(nv(f.o, [0, 0, 40]) && nv(f.x, [1, 0, 0]) && nv(f.y, [0, 1, 0]) && nv(f.z, [0, 0, 1]), 'near corner 0,0: origin there, X and Y into the face, Z the normal', JSON.stringify(f));
  f = F.frameFromFace(o, [0, 0, 1], [95, 58, 40]);
  ok(nv(f.o, [100, 60, 40]) && nv(f.x, [-1, 0, 0]) && nv(f.y, [0, -1, 0]), 'near the far corner: that corner, both axes still into the face', JSON.stringify(f));
  f = F.frameFromFace(o, [0, 0, 1], [96, 3, 40]);
  ok(nv(f.o, [100, 0, 40]) && nv(f.x, [0, 1, 0]) && nv(f.y, [-1, 0, 0]), 'a corner where the first side does not do: the other is X', JSON.stringify(f));
  ok(!F.outlineOf([[[0, 0, 0], [1, 0, 0], [0, 1, 0]], [[1, 0, 0], [1, 1, 1], [0, 1, 0]]], [0, 0, 1]).flat, 'triangles off one plane: not a flat face');
  const a = F.cleanFrame({ o: [1e6 + 0.5, -2e6, 7], x: [3, 4, 0], y: [0, 0, 2] });
  const p = [12.25, -3.5, 2];
  ok(nv(F.worldToFrame(a, F.frameToWorld(a, p)), p, 1e-8) && near(Math.hypot(...a.x), 1, 1e-15), 'a point through the frame and back (far from 0,0 too)');
  const xf = F.flipFrame(a, 'x'), yf = F.flipFrame(a, 'y');
  ok(nv(xf.x, a.x) && nv(xf.y, a.y.map((v) => -v)) && nv(xf.z, a.z.map((v) => -v)) && nv(yf.y, a.y) && nv(yf.x, a.x.map((v) => -v)), 'Xflip keeps X, Yflip keeps Y; the frame stays right-handed');
  ok(nv(F.turnFrame(f, Math.PI / 2).x, f.y), 'turned a quarter about its own Z: X becomes the old Y');
  // old 2D records mean what they did; a plan frame is no more than a 2D UCS
  const old = U.cleanUcs({ x: 5, y: 6, ang: 1 });
  ok(old && !old.frame && old.x === 5 && old.ang === 1 && nv(U.ucsAxes(old).origin ? [U.ucsAxes(old).origin.x, U.ucsAxes(old).origin.y, U.ucsAxes(old).origin.z] : [], [5, 6, 0]), 'a saved 2D UCS reads and writes as before');
  const flat = U.ucsFromAxes({ x: 5, y: 6, z: 0 }, { x: 0, y: 1, z: 0 }, { x: -1, y: 0, z: 0 });
  ok(flat && !flat.frame && near(flat.ang, Math.PI / 2) && U.cleanUcs({ x: 0, y: 0, ang: 0, frame: { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0] } }) === null, 'a file\'s flat UCS has no frame; the world stays null');
  ok(U.cleanUcs({ x: 0, y: 0, ang: 0, frame: { o: [0, 0, 'q'], x: [1, 0, 0], y: [0, 1, 0] } }) === null, 'a bad frame from a file is dropped');
}
{
  const { doc, eng, host, ws, type, tick, log } = ws3d();
  const nv = (a, b, t = 1e-6) => !!a && a.every((x, i) => near(x, b[i], t));
  await type('BOX', '0,0', '@100,60', '40');
  ws.view('iso');
  const clickFace = async (x, y, z) => { const p = scr(ws, x, y, z); ws.move({ x: p.x, y: p.y }); ws.click(p.x, p.y); await tick(); };
  eng.run('UCS'); await tick(); await type('F');
  ok(eng.expects === 'string' && ws.inputMode() === 'face', 'UCS F waits for a face');
  { const p = scr(ws, 8, 5, 40); ws.move({ x: p.x, y: p.y }); ok(ws.th.overlayState?.lines.length === 4, 'hovering outlines the face under the pointer'); }
  await clickFace(8, 5, 40);
  ok(eng.expects === 'keyword' && nv(ws.facePreview?.frame.o, [0, 0, 40]) && nv(ws.facePreview.frame.z, [0, 0, 1]), 'the click offers the frame on the corner', JSON.stringify(ws.facePreview?.frame));
  await type('');
  ok(!eng.busy && nv(doc.ucs?.frame.o, [0, 0, 40]) && nv(doc.ucs.frame.x, [1, 0, 0]) && nv(doc.ucs.frame.y, [0, 1, 0]) && ws.facePreview === null, 'Enter accepts: origin on the corner, Z up', JSON.stringify(doc.ucs));
  await type('UCS', 'NA', 'S', 'Top');
  eng.run('UCS'); await tick(); await type('F'); await clickFace(8, 5, 40);
  const top = ws.facePreview.frame;
  await type('N');
  const next = ws.facePreview.frame;
  ok(Math.abs(next.z[2]) < 1e-9, 'Next goes to a side face beside the top', JSON.stringify(next));
  await type('X');
  ok(nv(ws.facePreview.frame.x, next.x) && nv(ws.facePreview.frame.z, next.z.map((v) => -v)), 'Xflip turns it over about X');
  await type('');
  ok(doc.ucs.frame && Math.abs(doc.ucs.frame.z[2]) < 1e-9 && !nv(doc.ucs.frame.z, top.z), 'accepted: a system on the side');
  await type('UCS', 'P');
  ok(nv(doc.ucs?.frame.o, [0, 0, 40]) && nv(doc.ucs.frame.z, [0, 0, 1]), 'UCS Previous: the top again');
  await type('UCS', 'Z', '90');
  ok(nv(doc.ucs.frame.x, [0, 1, 0]) && nv(doc.ucs.frame.o, [0, 0, 40]), 'UCS Z turns about the face\'s own Z');
  await type('UCS', 'W');
  ok(doc.ucs === null, 'UCS World resets');
  await type('UCS', 'NA', 'R', 'top');
  ok(nv(doc.ucs?.frame.o, [0, 0, 40]) && nv(doc.ucs.frame.x, [1, 0, 0]), 'a face system saved by name comes back');
  eng.run('UCS'); await tick(); await type('F'); await clickFace(8, 5, 40); eng.escape(); await tick();
  ok(nv(doc.ucs.frame.o, [0, 0, 40]) && ws.facePreview === null, 'Esc at the option prompt changes nothing');
  // the files
  const { saveDwg } = await load('dwg-save.js');
  const { importDwg } = await load('dwg-import.js');
  const { readDwg } = await load('dwg/read.js');
  const { writeDxf2000 } = await load('dxf2000.js').catch(() => ({}));
  const check = (d, label) => {
    ok(nv(d.ucs?.frame?.o, [0, 0, 40]) && nv(d.ucs.frame.x, [1, 0, 0]) && nv(d.ucs.frame.y, [0, 1, 0]), label + ': the current face system comes back', JSON.stringify(d.ucs));
    ok(nv(d.ucsNamed.find((u) => u.name.toUpperCase() === 'TOP')?.frame?.o, [0, 0, 40]), label + ': and the saved one', JSON.stringify(d.ucsNamed));
  };
  const d1 = new Doc(); d1.load(readDxf(writeDxf(doc).text)); check(d1, 'DXF');
  const d2 = new Doc(); d2.load(importDwg(readDwg(saveDwg(doc).bytes), { versionTag: 'AC1015' })); check(d2, 'DWG');
  // a wedge: the slope
  const w = ws3d();
  await w.type('WEDGE', '0,0', '@100,60', '40');
  w.ws.view('iso'); w.ws.view('front');
  w.ws.view('top');
  w.eng.run('UCS'); await w.tick(); await w.type('F');
  { const p = scr(w.ws, 10, 5, 36); w.ws.click(p.x, p.y); await w.tick(); }
  await w.type('');
  const sl = w.doc.ucs?.frame, n = Math.hypot(40, 100);
  ok(sl && nv(sl.z, [40 / n, 0, 100 / n]) && nv(sl.o, [0, 0, 40]), 'on the slope of a wedge: Z is the slope\'s outward normal, origin on its corner', JSON.stringify(w.doc.ucs));
  // a cylinder's round side is refused; its flat top is not
  const c = ws3d();
  await c.type('CYLINDER', '0,0', '20', '50');
  c.ws.view('front');
  c.eng.run('UCS'); await c.tick(); await c.type('F');
  { const p = scr(c.ws, 1, -20, 25); c.ws.click(p.x, p.y); await c.tick(); }
  ok(c.eng.expects === 'string' && c.log.some((l) => /Curved surface/.test(l)), 'a round side is refused in words, and the prompt stays', c.log.slice(-2).join(' | '));
  c.ws.view('top');
  { const p = scr(c.ws, 0, 0, 50); c.ws.click(p.x, p.y); await c.tick(); }
  ok(c.eng.expects === 'keyword' && near(c.ws.facePreview.frame.z[2], 1), 'the flat top is taken');
  c.eng.escape(); await c.tick();
  // the 2D tab
  c.ws.active = false;
  await c.type('UCS', 'F');
  ok(c.doc.ucs === null && c.log.some((l) => /UCS Face works on the 3D tab/.test(l)), 'off the 3D tab UCS Face says where it works');
}

section('Drawing on a face (MW.280; face-plane.js, ocs.js shadowOf, ws3d-core.js, dxf.js, dxf2000.js, dwg-save.js)');
{
  const FP = await load('face-plane.js'), O = await load('ocs.js'), U = await load('ucs.js');
  const { writeDxf2000 } = await load('dxf2000.js');
  const nv = (a, b, t = 1e-6) => !!a && a.length === b.length && a.every((x, i) => near(x, b[i], t));
  const F = await load('ucs-face.js');
  // maths: a level face and a tilted one
  const top = F.cleanFrame({ o: [0, 0, 40], x: [1, 0, 0], y: [0, 1, 0] });
  const c1 = FP.onFace(top, { type: 'circle', layer: '0', cx: 20, cy: 20, r: 10 });
  ok(c1.type === 'circle' && c1.cx === 20 && c1.cy === 20 && c1.z === 40 && !c1.ext, 'a circle on a level face: its place on the plan and its height');
  const under = F.cleanFrame({ o: [100, 0, 0], x: [-1, 0, 0], y: [0, 1, 0] });   // the bottom face seen from below: Z down
  const a1 = FP.onFace(under, { type: 'arc', layer: '0', cx: 10, cy: 0, r: 5, a0: 0, a1: Math.PI / 2 });
  ok(a1.type === 'arc' && near(a1.cx, 90) && !a1.ext && !a1.z, 'an arc on a face turned down: mirrored on the plan, no plane kept', JSON.stringify(a1));
  const n = Math.hypot(40, 100), sl = F.cleanFrame({ o: [0, 0, 40], x: [100 / n, 0, -40 / n], y: [0, 1, 0] });
  ok(nv(sl.z, [40 / n, 0, 100 / n]), 'the slope frame: Z is the outward normal');
  const c2 = FP.onFace(sl, { type: 'circle', layer: '0', cx: 30, cy: 20, r: 10 });
  const sg = FP.segs3d(c2), onPlane = sg.every(([a, b]) => [a, b].every((p) => near((p[0] - 0) * 40 / n + (p[2] - 40) * 100 / n, 0, 1e-9)));
  ok(c2.type === 'circle' && c2.ext && nv(c2.ext, sl.z) && onPlane && sg.length === 64, 'a circle on a slope keeps its normal; its outline lies in the slope plane', JSON.stringify(c2));
  const wc = (() => { let x = 0, y = 0, z = 0; for (const [a] of sg) { x += a[0] / 64; y += a[1] / 64; z += a[2] / 64; } return [x, y, z]; })();
  ok(nv(wc, F.frameToWorld(sl, [30, 20, 0]), 1e-6), 'and its middle is where the frame puts 30, 20', JSON.stringify(wc));
  const sh = O.shadowOf(c2), bb = G.entityBounds(c2);
  ok(sh.type === 'ellipse' && near(bb.maxY - bb.minY, 20, 1e-6) && near(bb.maxX - bb.minX, 20 * 100 / n, 1e-6), 'the 2D tabs see its plan shadow: an ellipse (bounds foreshortened in X)', JSON.stringify(bb));
  const ln = FP.onFace(sl, { type: 'line', layer: '0', x1: 0, y1: 0, x2: 10, y2: 0 });
  ok(near(ln.x2, 10 * 100 / n, 1e-9) && near(ln.z2, 40 - 10 * 40 / n, 1e-9) && ln.z1 === 40, 'a line on a slope keeps its three coordinates');
  const tx = FP.onFace(sl, { type: 'text', layer: '0', x: 5, y: 5, h: 2, rot: 0, s: 'A', ha: 'left', va: 'baseline', wf: 1 });
  ok(tx.ext && FP.segs3d(tx).length === 4, 'text on a slope: its box lies in the plane');
  const flat = [];
  FP.onFace(sl, { type: 'ellipse', layer: '0', cx: 0, cy: 0, mx: 5, my: 0, ratio: 0.5, t0: 0, t1: Math.PI * 2 }, { say: (t) => flat.push(t) });
  ok(flat[0] === 'ellipse', 'a type with no plane yet is flattened and says so');

  // through the commands, on the 3D tab
  const { doc, eng, host, ws, type, tick, log } = ws3d();
  await type('BOX', '0,0', '@100,60', '40');
  ws.view('iso');
  eng.run('UCS'); await tick(); await type('F');
  { const p = scr(ws, 8, 5, 40); ws.move({ x: p.x, y: p.y }); ws.click(p.x, p.y); await tick(); }
  await type('');
  ok(doc.ucs?.frame && near(doc.ucs.frame.o[2], 40) && U.faceDrawing(doc), 'UCS Face on the top: drawing on a face is on while the 3D tab is open');
  await type('CIRCLE', '20,20', '10');
  let cc = doc.get(lastId(doc));
  ok(cc?.type === 'circle' && near(cc.cx, 20) && near(cc.cy, 20) && near(cc.r, 10) && near(cc.z, 40) && !cc.ext, 'typed centre 20,20 and radius 10: the circle lies on the top, 20 in from the corner', JSON.stringify(cc));
  const lb = ws.lines();
  const t3 = [...(lb.batches3d?.values() || [])].flat();
  ok(t3.length === 64 * 6 && t3.every((v, i) => i % 3 !== 2 || near(v, 40 * doc.model3d.k, 1e-9)), 'the 3D view draws it at z = 40', String(t3.length));
  await type('LINE', '0,0', '@50,0', '');
  cc = doc.get(lastId(doc));
  ok(cc?.type === 'line' && cc.z1 === 40 && cc.z2 === 40 && near(cc.x2, 50), 'a line typed on the top');
  ws.active = false;
  ok(!U.faceDrawing(doc) && U.activeUcs(doc) === doc.ucs, 'with the 3D tab closed the UCS is what it was (its shadow on the plan)');
  ws.active = true;
  // a wedge: a polyline drawn by clicks lies on the slope
  const w = ws3d();
  await w.type('WEDGE', '0,0', '@100,60', '40');
  w.ws.view('top');
  w.eng.run('UCS'); await w.tick(); await w.type('F');
  { const p = scr(w.ws, 10, 5, 36); w.ws.click(p.x, p.y); await w.tick(); }
  await w.type('');
  w.ws.view('iso');
  const sf = w.doc.ucs.frame;
  const spots = [[20, 10, 40 - 0.4 * 20], [60, 30, 40 - 0.4 * 60], [60, 10, 40 - 0.4 * 60]];
  w.eng.run('PLINE'); await w.tick();
  for (const q of spots) { const p = scr(w.ws, ...q); w.ws.move({ x: p.x, y: p.y }); w.ws.click(p.x, p.y); await w.tick(); }
  await w.type('');
  const pl = w.doc.get(lastId(w.doc));
  const pts = pl && FP.segs3d(pl)?.flatMap(([a, b]) => [a, b]);
  const near3 = (a, b) => nv(a, b, 1e-4);
  ok(pl?.type === 'poly' && pl.ext && pts.length === 4 && near3(pts[0], spots[0]) && near3(pts[1], spots[1]) && near3(pts[3], spots[2]), 'a polyline drawn by clicks on the slope passes through the clicked places on the slope', JSON.stringify(pts));
  ok(pts.every((p) => near((p[0]) * 40 / n + (p[2] - 40) * 100 / n, 0, 1e-6)) && nv(pl.ext, sf.z, 1e-9), 'and every point of it lies in the slope plane');
  const pb = G.entityBounds(pl);
  ok(near(pb.maxX, 60, 1e-4) && near(pb.minX, 20, 1e-4) && near(pb.maxY, 30, 1e-4), 'its plan shadow is what is seen from above', JSON.stringify(pb));
  // a plane through DXF R12, DXF 2000 and DWG
  w.eng.run('CIRCLE'); await w.tick(); await w.type('30,20', '10');
  w.eng.run('TEXT'); await w.tick(); await w.type('4,4', '2', '0', 'Slope');
  const ents = () => [...w.doc.model.values()];
  const wantTypes = ['poly', 'circle', 'text'];
  const kept = (d, label) => {
    const all = [...d.model.values()];
    for (const t of wantTypes) {
      const e = all.find((x) => x.type === t && x.ext);
      ok(e && nv(e.ext, sf.z, 1e-9), label + ': the ' + t + ' keeps its plane', JSON.stringify(e));
    }
    const c = all.find((x) => x.type === 'circle' && x.ext);
    ok(c && near(c.cx, c2.cx, 1e-6) && near(c.cy, c2.cy, 1e-6) && near(c.z, c2.z, 1e-6) && near(c.r, 10, 1e-9), label + ': the circle\'s plane coordinates and elevation come back', JSON.stringify(c));
    const p = all.find((x) => x.type === 'poly' && x.ext);
    const q = FP.segs3d(p).flatMap(([a, b]) => [a, b]);
    ok(near3(q[0], spots[0]) && near3(q[3], spots[2]), label + ': the polyline is where it was in space');
  };
  const dx = writeDxf(w.doc).text;
  ok(/\r?\n210\r?\n[-\d.e]+\r?\n220\r?\n[-\d.e]+\r?\n230\r?\n[-\d.e]+\r?\n/.test(dx), 'DXF R12: extrusion groups 210, 220, 230 are written');
  const d1 = new Doc(); d1.load(readDxf(dx)); kept(d1, 'DXF R12');
  const dx2 = writeDxf2000(w.doc, {}).text;
  ok((dx2.match(/\r?\n210\r?\n/g) || []).length >= 3, 'DXF 2000: extrusion groups for the circle, the polyline and the text', String((dx2.match(/\r?\n210\r?\n/g) || []).length));
  const d2 = new Doc(); d2.load(readDxf(dx2)); kept(d2, 'DXF 2000');
  const d3 = new Doc(); d3.load(importDwg(readDwg(saveDwg(w.doc).bytes), { versionTag: 'AC1015' })); kept(d3, 'DWG');
  // other programs' files: an object in a tilted plane is kept there, one drawn from below stays as it was read (plan, height)
  const own = ['0', 'CIRCLE', '8', '0', '10', '5.0', '20', '5.0', '30', '2.0', '40', '3.0', '210', '0.0', '220', '-0.7071067811865476', '230', '0.7071067811865476'];
  const dxfIn = (rows) => ['0', 'SECTION', '2', 'ENTITIES', ...rows, '0', 'ENDSEC', '0', 'EOF'].join('\n') + '\n';
  const dd = new Doc(); dd.load(readDxf(dxfIn(own)));
  const ce = [...dd.model.values()][0];
  ok(ce?.type === 'circle' && ce.ext && near(ce.ext[1], -Math.SQRT1_2) && near(ce.z, 2) && near(ce.cx, 5), 'a foreign circle in a tilted plane keeps it (it was flattened before)', JSON.stringify(ce));
  const down = ['0', 'CIRCLE', '8', '0', '10', '5.0', '20', '5.0', '30', '2.0', '40', '3.0', '210', '0.0', '220', '0.0', '230', '-1.0'];
  const dn = new Doc(); dn.load(readDxf(dxfIn(down)));
  const de = [...dn.model.values()][0];
  ok(de?.type === 'circle' && !de.ext && near(de.cx, -5) && near(de.z, -2), 'one drawn from below stays flattened as before (mirrored plan, height)', JSON.stringify(de));
  // editing on a 2D tab turns it into its shadow
  const moved = G.txEntity(c2, [1, 0, 0, 1, 5, 0]);
  ok(moved.type === 'ellipse' && !moved.ext, 'moved on a 2D tab, an object on a slope becomes its plan shadow');
}

section('Files: DXF R12');
const audit = (file) => {
  const py = path.join(ROOT, 'tools/cadcraft-test/venv/bin/python');
  if (!fs.existsSync(py)) return null;
  const p = spawnSync(py, [path.join(ROOT, 'tools/cadcraft-test/audit.py'), file], { encoding: 'utf8' });
  try { return JSON.parse(p.stdout); } catch { return { errors: -1, messages: [p.stderr.slice(-300)] }; }
};
function sample() {
  const d = new Doc();
  d.meta.units = 'millimeters';
  d.change('2d', () => { d.add({ type: 'line', x1: 0, y1: 0, x2: 500, y2: 0 }); d.add({ type: 'circle', cx: 100, cy: 100, r: 30 }); });
  d.model3d.change('Box', (m) => M3.makeBox(m, [0, 0], [0.2, 0.1], 0, 0.05));
  d.model3d.change('Cylinder', (m) => M3.makeCylinder(m, [0.1, 0.1], 0.03, 0, 0.08));
  d.model3d.change('Wedge', (m) => M3.makeWedge(m, [0.3, 0], [0.4, 0.1], 0, 0.05));
  // a face with a hole (push a window through the box's top): written as triangles with their inner edges invisible
  return d;
}
{
  const d = sample();
  const ff = M3.forFile3d(d);
  const { text, report } = writeDxf(d);
  const file = path.join(TMP, 'cc3d.dxf');
  fs.writeFileSync(file, text);
  ok(report.notes.some((n) => /3D model was saved/.test(n)), 'the save report says the 3D model went in', report.notes.join(' | '));
  ok((text.match(/\n3DFACE\r/g) || []).length === ff.faces.length && ff.faces.length === 6 + 5 + (48 + 46 * 2), 'one 3DFACE per quad or triangle (' + ff.faces.length + ')', String((text.match(/\n3DFACE\r/g) || []).length));
  const r = readDxf(text);
  ok(!r.entities.some((e) => e.type === 'face3d') && r.faces3d?.length === ff.faces.length && typeof r.model3d === 'string', 'reading takes the faces and CadCraft\'s copy out of the 2D drawing');
  const back = new Doc(); back.load(r);
  ok(JSON.stringify(back.model3d.toJSON()) === JSON.stringify(d.model3d.toJSON()), 'the JSON in block CADCRAFT_3D restores the model exactly');
  ok(back.count() === 2 && !back.blocks.has('CADCRAFT_3D') && back.undoStack.length === 0 && !back.dirty, 'the 2D drawing comes back as it was; the block is not a 2D block; nothing to undo');
  ok(back.model3d.units === 'mm' && M3.solidsOf(back.model3d).every((s) => s.closed), 'the solids come back closed');
  const a = audit(file);
  if (a) {
    ok(a.errors === 0, 'ezdxf audit: no errors', JSON.stringify(a.messages));
    ok(a.counts['3DFACE'] === ff.faces.length && a.counts.LINE === 1 && a.counts.CIRCLE === 1, 'ezdxf sees the 3DFACEs and the 2D objects', JSON.stringify(a.counts));
    ok(a.blocks.includes('CADCRAFT_3D'), 'ezdxf sees block CADCRAFT_3D');
  } else console.log('  (ezdxf venv missing: tools/cadcraft-test/venv — audit skipped)');
  // damaged JSON: the faces come in instead
  const bad = text.replace(/CC3D:2:(.)/, 'CC3D:2:}');
  const r2 = readDxf(bad), d2 = new Doc(); d2.load(r2);
  const g = M3.solidsOf(d2.model3d);
  ok(g.length === 1 && g[0].faces === ff.faces.length && r2.report.notes.some((n) => /could not be restored/.test(n)), 'a damaged copy is refused (untrusted) and the 3DFACEs come in as loose faces, said in the report', JSON.stringify(g.map((x) => x.faces)) + ' ' + r2.report.notes.join(' | '));
  // the 3D faces come back as a closed solid set: the faces welded
  ok(K.solidInfo(d2.model3d.def(d2.model3d.root.insts.values().next().value.def)).faces === ff.faces.length, 'every face came in');
}
{
  // other programs' 3DFACEs (ezdxf writes them)
  const py = path.join(ROOT, 'tools/cadcraft-test/venv/bin/python');
  if (fs.existsSync(py)) {
    const file = path.join(TMP, 'foreign.dxf');
    const script = `import ezdxf\ndoc = ezdxf.new('R2000')\ndoc.header['$INSUNITS'] = 0\nmsp = doc.modelspace()\nmsp.add_line((0, 0), (10, 0))\nfor z in (0, 3):\n    msp.add_3dface([(0, 0, z), (4, 0, z), (4, 2, z), (0, 2, z)], dxfattribs={'layer': 'Roof'})\nmsp.add_3dface([(0, 0, 0), (4, 0, 0), (2, 0, 3)])\nb = doc.blocks.new('Tri')\nb.add_3dface([(0, 0, 0), (1, 0, 0), (0, 1, 0)])\nmsp.add_blockref('Tri', (20, 0))\nmsp.add_blockref('Tri', (30, 0), dxfattribs={'rotation': 90})\ndoc.layout('Layout1').add_3dface([(1, 1, 0), (5, 1, 0), (5, 4, 0), (1, 4, 0)])\ndoc.saveas(${JSON.stringify(file)})\n`;
    const p = spawnSync(py, ['-c', script], { encoding: 'utf8' });
    if (p.status === 0) {
      const r = readDxf(fs.readFileSync(file, 'utf8'));
      const d = new Doc(); d.load(r);
      const s = M3.solidsOf(d.model3d);
      // 0.4 C5: the block's face comes in once per model-space reference, placed (and turned) as the reference places it
      ok(s.length === 1 && s[0].faces === 5 && !s[0].closed, 'three 3DFACEs from another program + the block\'s face for each of its two references come in as loose faces (one group, not a solid)', JSON.stringify(s));
      ok(d.count() === 3 && r.report.notes.some((n) => /loose faces/.test(n)) && r.report.notes.some((n) => /came into the 3D tab/.test(n)) && r.report.notes.some((n) => /drawn flat/.test(n)), 'the line and the block references stay 2D; the report says what came in and how', r.report.notes.join(' | '));
      const z = s[0].bbox;
      ok(near(z.max[2], 0.003, 1e-12) && near(z.max[0], 0.030, 1e-12) && near(z.min[0], 0, 1e-12), 'unitless file → millimeters (3 units high = 3 mm); the turned reference\'s face reaches x = 30', JSON.stringify(z));
      const tri = d.blocks.get('Tri')?.entities || [];
      ok(tri.length === 1 && tri[0].type === 'poly' && tri[0].closed && tri[0].pts.length === 3, 'in the block itself the face is a flat closed outline, so its references show it in 2D (as 0.2 did)', JSON.stringify(tri));
      const sheetEnts = [...(d.layouts[0]?.entities.values() || [])];
      ok(sheetEnts.some((e) => e.type === 'poly' && e.closed && e.pts.length === 4 && e.pts[2].x === 5 && e.pts[2].y === 4), 'a 3D face on a sheet is a flat closed outline on that sheet', JSON.stringify(sheetEnts.map((e) => e.type)));
      ok(M3.split3d(r) && M3.solidsOf(d.model3d)[0].faces === 5, 'reading again changes nothing (split3d is idempotent)');
    } else ok(false, 'ezdxf wrote the foreign fixture', p.stderr.slice(-300));
  }
}

// ---------------------------------------------------------------------------
section('Files: DWG');
{
  const { readDwg } = await load('dwg/read.js');   // the app's reader: cc-dwg's byte-identical copy
  const d = sample();
  const ff = M3.forFile3d(d, { solids: true });
  const { bytes, report } = saveDwg(d);
  const file = path.join(TMP, 'cc3d.dwg');
  fs.writeFileSync(file, bytes);
  // FX.1460: the 3DSOLIDs sit inside block CADCRAFT_3D with one reference in model space (released CadCraft showed model-space ones twice)
  ok(ff.solids.length === 3 && ff.faces.length === 0 && !report.top['3DSOLID'] && report.top.INSERT === 1 && !report.top['3DFACE'], 'DWG save writes each closed solid as a true 3DSOLID (s-3341), none of them in model space: one reference to block CADCRAFT_3D', JSON.stringify(report.top));
  ok(report.notes.some((n) => /3D model was saved/.test(n)), 'and says so');
  {   // a DXF 2000 is built from the same model as a DWG: it has no 3DSOLID, so the closed solids go out as their faces there
    const { writeDxf2000 } = await load('dxf2000.js');
    const x2 = writeDxf2000(d, {});
    const n3 = (x2.text.match(/\n\s*0\r?\n3DFACE\r?\n/g) || []).length, flat = M3.forFile3d(d).faces.length;
    ok(n3 === flat && flat > 0 && !/\n\s*0\r?\n3DSOLID\r?\n/.test(x2.text) && !x2.report.notes.some((t) => /left out/.test(t)), 'DXF 2000 save: every face as a 3DFACE (' + flat + '), nothing left out', n3 + ' faces; ' + x2.report.notes.join(' | '));
  }
  const db = readDwg(bytes);
  const m3blk = db.blocks.find((b) => b.name === 'CADCRAFT_3D'), m3ref = db.blocks.find((b) => /^\*model_space$/i.test(b.name)).entities.filter((e) => e.type === 'INSERT');
  const msSolids = m3blk.entities.filter((e) => e.type === '3DSOLID');
  ok(m3ref.length === 1 && m3ref[0].block === 'CADCRAFT_3D' && m3ref[0].layer === 'CC-3D' && near(m3ref[0].insert.x, m3blk.base.x, 1e-9) && near(m3ref[0].insert.y, m3blk.base.y, 1e-9) && !m3ref[0].rotation && (m3ref[0].scale?.x ?? 1) === 1,
    'the reference sits on the block\'s base (nothing moves), on layer CC-3D', JSON.stringify([m3ref[0]?.insert, m3blk.base]));
  ok(m3blk.entities.filter((e) => e.type === 'POINT').length === ff.points.length && m3blk.entities.every((e) => !e.invisible), 'the block still holds the model\'s points, none hidden (a DXF reader skips hidden objects)');
  const { readAcis } = await load('acis/index.js');
  const got3 = msSolids.map((e) => readAcis(e.acis));
  ok(msSolids.length === 3 && got3.every((r) => r.ok && r.bodies.length === 1 && r.bodies[0].closed && !r.notDrawn.length) && got3.map((r) => r.bodies[0].faces.length ?? r.bodies[0].faces).join() === '6,3,5',
    'readDwg reads them back: a box of 6 faces, a cylinder of 3 (curved side), a wedge of 5, all closed', JSON.stringify(got3.map((r) => r.bodies?.[0]?.faces)));
  const back = new Doc(); back.load(importDwg(db, { versionTag: 'AC1015' }));
  ok(JSON.stringify(back.model3d.toJSON()) === JSON.stringify(d.model3d.toJSON()), 'reopened: block CADCRAFT_3D restores the model exactly');
  ok(back.count() === 2 && !back.blocks.has('CADCRAFT_3D') && !(back.solids || []).length, 'and the 2D drawing as it was, the solids not a second time');
  {
    // 0.4 C5, DWG: another program's 3D face in a block (two references, one turned) and on a sheet (written by cc-dwg)
    const { writeDwg } = await load('dwg/write.js');
    const P = (x, y, z = 0) => ({ x, y, z });
    const face = (pts) => ({ type: '3DFACE', layer: '0', points: pts.map((q) => P(...q)) });
    const m = { header: { INSUNITS: 4 }, blocks: [
      { name: '*Model_Space', entities: [{ type: 'INSERT', layer: 'Kit', block: 'Tri', insert: P(20, 0) }, { type: 'INSERT', layer: 'Kit', block: 'Tri', insert: P(30, 0), rotation: Math.PI / 2 }] },
      { name: '*Paper_Space', entities: [face([[1, 1, 0], [5, 1, 0], [5, 4, 0], [1, 4, 0]])] },
      { name: 'Tri', base: P(0, 0), entities: [face([[0, 0, 0], [1, 0, 0], [0, 1, 2]])] },
    ], layouts: [{ name: 'Model' }, { name: 'Sheet', tabOrder: 1 }] };
    const r = importDwg(readDwg(writeDwg(m, { version: 'AC1018' }).bytes), { versionTag: 'AC1018' });
    const d3 = new Doc(); d3.load(r);
    const g = M3.solidsOf(d3.model3d);
    ok(g.length === 1 && g[0].faces === 2 && near(g[0].bbox.max[0], 0.030, 1e-12) && near(g[0].bbox.max[2], 0.002, 1e-12),
      'DWG: a block\'s 3D face comes into the 3D tab once per model-space reference, placed and turned', JSON.stringify(g));
    ok(d3.blocks.get('Tri')?.entities[0]?.type === 'poly' && [...(d3.layouts[0]?.entities.values() || [])].some((e) => e.type === 'poly' && e.closed),
      'DWG: in the block and on the sheet the faces are flat outlines', r.report.notes.join(' | '));
  }

  const TOOLS = path.join(ROOT, 'tools/civilcraft-test');
  const PY = path.join(TOOLS, 'venv/bin/python');
  if (args.includes('--no-readers')) console.log('  (other DWG readers skipped: --no-readers)');
  else if (!fs.existsSync(path.join(TOOLS, 'dwg-readers.mjs')) || !fs.existsSync(PY)) console.log('  (DWG readers not set up: tools/civilcraft-test/setup-dwg-readers.sh — skipped)');
  else {
    const { availableReaders } = await import(pathToFileURL(path.join(TOOLS, 'dwg-readers.mjs')).href);
    for (const reader of availableReaders(TOOLS)) {
      const name = reader.name.split(' ')[0];
      const dir = path.join(TMP, 'read-' + name);
      fs.mkdirSync(dir, { recursive: true });
      const got = reader.run([file], dir).get(file);
      const problems = (got?.problems || []).filter((m) => !/Skip HATCH common handles/.test(m));
      ok(got && !problems.length, name + ': reads the DWG without problems', problems.slice(0, 3).join(' | '));
      if (!got) continue;
      const p = spawnSync(PY, [path.join(ROOT, 'tools/cadcraft-test/dwg_check.py'), got.dxf, ...(got.encoding ? [got.encoding] : [])], { encoding: 'utf8', maxBuffer: 1 << 28 });
      let s; try { s = JSON.parse(p.stdout); } catch { s = { error: (p.stderr || p.stdout).slice(-300) }; }
      if (s.error) { ok(false, name + ': its DXF opens in ezdxf', s.error); continue; }
      ok(s.audit_errors === 0, name + ': ezdxf audit finds no errors', String(s.audit_errors));
      // libdxfrw reads 3DFACE (DRW_3Dface::parseDwg), but its dwg2dxf tool never writes one out (dx_iface::writeEntity has
      // no case for it — the same for drawings AutoCAD saved), so its DXF has the 2D objects only
      const want = ff.solids.length;
      ok(!s.model['3DSOLID'] && s.model.INSERT === 1 && s.inserts[0]?.block === 'CADCRAFT_3D' && s.model.LINE === 1 && s.model.CIRCLE === 1, name + ': model space holds one reference to block CADCRAFT_3D and the 2D objects', JSON.stringify(s.model));
      ok(s.blocks.CADCRAFT_3D && s.blocks.CADCRAFT_3D.entities.POINT === ff.points.length && s.blocks.CADCRAFT_3D.entities['3DSOLID'] === want, name + ': block CADCRAFT_3D with its ' + ff.points.length + ' points and the ' + want + ' 3DSOLIDs', JSON.stringify(s.blocks.CADCRAFT_3D));
      // and back into CadCraft from that reader's DXF: exact when the reader kept the extended data, else loose faces
      let text = fs.readFileSync(got.dxf, 'latin1');
      if (got.encoding === 'utf8') text = fs.readFileSync(got.dxf, 'utf8');
      try {
        const rd = readDxf(text), dd = new Doc(); dd.load(rd);
        const exact = JSON.stringify(dd.model3d.toJSON()) === JSON.stringify(d.model3d.toJSON());
        const faces = M3.solidsOf(dd.model3d).reduce((a, x) => a + x.faces, 0);
        ok(exact || faces > 0 || (dd.solids || []).length === want, name + ': its DXF opens in CadCraft with the 3D model ' + (exact ? '(exact, from the block)' : '(as loose faces: the reader dropped the extended data)'), faces + ' faces');
        ok(dd.count() === 2 && !(exact && (dd.solids || []).length), name + ': and the reference to block CADCRAFT_3D is no drawing object, the solids not a second time', dd.count() + ' objects, ' + (dd.solids || []).length + ' kept solids');
        if (VERBOSE) console.log('       ' + name + (exact ? ' kept' : ' dropped') + ' CadCraft\'s extended data');
      } catch (err) { ok(false, name + ': its DXF opens in CadCraft', err.message); }
    }
  }
}

// ---------------------------------------------------------------------------
section('Files: a DWG the lab saves, opened by the released CadCraft (FX.1460)');
// Released builds cannot change, and they keep every 3DSOLID they find in model space as another program's solid: a file with
// CadCraft's own solids there showed each solid twice (its model and a read-only copy). So the file is laid out for them:
// the 3DSOLIDs inside block CADCRAFT_3D, which every release takes out of the drawing once it has read the model. This
// runs the RELEASED reader (apps/cadcraft/current, and 0.15.x while it is there) on files this build writes.
if (BUILD !== 'dev') console.log('  (only for the lab build)');
else {
  const APPS = path.dirname(APP);
  const cur = fs.existsSync(path.join(APPS, 'current')) ? path.basename(fs.realpathSync(path.join(APPS, 'current'))) : null;
  const released = [...new Set([cur, '0.15.1', '0.15'])].filter((b) => b && b !== 'dev' && fs.existsSync(path.join(APPS, b, 'dwg-import.js')));
  if (!released.length) console.log('  (no released build in this checkout — skipped)');
  else {
    // two boxes, a cylinder, a boolean result (when manifold-3d is here), an open shape, and 2D objects
    const d = new Doc();
    d.meta.units = 'millimeters';
    d.change('2d', () => { d.add({ type: 'line', x1: 0, y1: 0, x2: 500, y2: 0 }); d.add({ type: 'circle', cx: 100, cy: 100, r: 30 }); });
    d.model3d.change('Box', (m) => M3.makeBox(m, [0, 0], [0.2, 0.1], 0, 0.05));
    d.model3d.change('Box', (m) => M3.makeBox(m, [0.5, 0], [0.6, 0.1], 0, 0.1));
    d.model3d.change('Cylinder', (m) => M3.makeCylinder(m, [0.1, 0.3], 0.03, 0, 0.08));
    const vendor = path.join(ROOT, 'public_html/assets/vendor/manifold-3d/current/manifold.js');
    if (fs.existsSync(vendor)) {
      const B = await load('boolean3d.js');
      const M = await B.manifold(() => import(pathToFileURL(vendor).href));
      d.model3d.change('Box', (m) => M3.makeBox(m, [0.8, 0], [0.9, 0.1], 0, 0.1));
      d.model3d.change('Box', (m) => M3.makeBox(m, [0.85, 0.05], [0.95, 0.15], 0.05, 0.1));
      const [a, b] = [...d.model3d.root.insts.keys()].slice(-2);
      B.booleanSolids(M, d.model3d, 'subtract', [a], [b]);
    } else console.log('  (manifold-3d not in this checkout: no boolean result in the drawing)');
    d.model3d.change('Face', (m) => { K.addPolygon(m.root, [[1.2, 0, 0], [1.3, 0, 0], [1.3, 0.1, 0], [1.2, 0.1, 0]], [0, 0, 1]); });   // an open shape: one loose face
    const want = JSON.stringify(d.model3d.toJSON()), nSolids = M3.solidsOf(d.model3d).length;
    const { readAcis } = await load('acis/index.js');
    const files = new Map();
    for (const v of ['2000', '2004', '2007', '2010', '2013', '2018']) {
      const { bytes, report } = saveDwg(d, { version: v });
      files.set(v, bytes);
      const db = readDwg(bytes);
      const inBlock = db.blocks.find((b) => b.name === 'CADCRAFT_3D').entities.filter((e) => e.type === '3DSOLID');
      const inModel = db.blocks.find((b) => /^\*model_space$/i.test(b.name)).entities;
      ok(inBlock.length === nSolids && inBlock.every((e) => { const r = readAcis(e.acis); return r.ok && r.bodies.length === 1 && r.bodies[0].closed; })
        && !inModel.some((e) => e.type === '3DSOLID') && inModel.filter((e) => e.type === 'INSERT' && e.block === 'CADCRAFT_3D').length === 1 && report.top['3DFACE'] === 1,
        'DWG ' + v + ': ' + nSolids + ' true 3DSOLIDs (each a closed body) inside block CADCRAFT_3D, one reference to it and the open shape\'s 3DFACE in model space', JSON.stringify(report.top));
      const back = new Doc(); back.load(importDwg(db, { versionTag: db.version }));
      ok(JSON.stringify(back.model3d.toJSON()) === want && !(back.solids || []).length && back.count() === 2 && !back.blocks.size,
        'DWG ' + v + ': the lab reopens it: the model exactly, no solid a second time, the 2 drawing objects and no block', back.count() + ' objects, ' + (back.solids || []).length + ' kept solids');
    }
    for (const b of released) {
      const RA = path.join(APPS, b), rload = (f) => import(pathToFileURL(path.join(RA, f)).href);
      if (fs.existsSync(path.join(RA, 'lang/en.json'))) (await rload('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(RA, 'lang/en.json'), 'utf8')) });
      const R = { Doc: (await rload('doc.js')).Doc, M3: await rload('model3d.js'), importDwg: (await rload('dwg-import.js')).importDwg, readDwg: (await rload('dwg/read.js')).readDwg, saveDwg: (await rload('dwg-save.js')).saveDwg, AC: await rload('acis-cad.js') };
      for (const [v, bytes] of files) {
        const db = R.readDwg(bytes);
        const doc = new R.Doc(); doc.load(R.importDwg(db, { versionTag: db.version }));
        const shownTwice = (doc.solids || []).length + R.AC.placedSolids(doc).length;
        ok(JSON.stringify(doc.model3d.toJSON()) === want && R.M3.solidsOf(doc.model3d).length === nSolids, 'CadCraft ' + b + ' opens the lab\'s DWG ' + v + ': its own model exactly, ' + nSolids + ' solids to edit');
        ok(shownTwice === 0 && !doc.blocks.has('CADCRAFT_3D'), 'CadCraft ' + b + ', DWG ' + v + ': no read-only copy of a solid (nothing kept as another program\'s solid, no block of solids)', shownTwice + ' copies');
        // what a release cannot be told: the reference stays as one object with no block (it draws nothing). Nothing else is new.
        const extra = [...doc.model.values()].filter((e) => !(e.type === 'line' || e.type === 'circle'));
        ok(doc.count() === 3 && extra.length === 1 && extra[0].type === 'insert' && extra[0].block === 'CADCRAFT_3D', 'CadCraft ' + b + ', DWG ' + v + ': the 2 drawing objects, and only the reference to block CADCRAFT_3D beside them', JSON.stringify(extra.map((e) => e.type)));
        // saved again by the release (it writes faces, as it always did) and opened in the lab: one model, nothing twice
        const again = R.saveDwg(doc, { version: v });
        const db2 = readDwg(again.bytes), back = new Doc(); back.load(importDwg(db2, { versionTag: db2.version }));
        ok(!again.report.top['3DSOLID'] && JSON.stringify(back.model3d.toJSON()) === want && !(back.solids || []).length && back.count() === 2,
          'CadCraft ' + b + ' saves it again as DWG ' + v + ' and the lab reopens that: the model exactly, no solid twice, the 2 drawing objects', JSON.stringify(again.report.top));
      }
    }
  }
}

// ---------------------------------------------------------------------------
section('Exports');
{
  const { doc, type, blobs } = harness();
  await type('BOX', '0,0', '@100,200', '50');
  await type('EXPORT3D', 'G');
  await new Promise((r) => setTimeout(r, 50));
  await type('STLOUT');
  await new Promise((r) => setTimeout(r, 50));
  await type('OBJOUT');
  await new Promise((r) => setTimeout(r, 50));
  const glb = blobs.find((b) => b.name.endsWith('.glb')), stl = blobs.find((b) => b.name.endsWith('.stl')), obj = blobs.find((b) => b.name.endsWith('.obj'));
  ok(glb && new TextDecoder().decode(glb.data.subarray(0, 4)) === 'glTF', 'EXPORT3D G downloads Drawing1.glb (glTF binary)');
  ok(stl && stl.data.length === 84 + 12 * 50 && new DataView(stl.data.buffer, stl.data.byteOffset).getUint32(80, true) === 12, 'STLOUT: binary STL, 12 triangles');
  if (stl) {
    const dv = new DataView(stl.data.buffer, stl.data.byteOffset);
    let mx = 0; for (let i = 0; i < 12; i++) for (let v = 0; v < 3; v++) mx = Math.max(mx, dv.getFloat32(84 + i * 50 + 12 + v * 12 + 4, true));
    ok(near(mx, 200, 1e-3), 'STL in millimeters (a 200-unit side of a unitless drawing = 200 mm)', String(mx));
  }
  ok(obj && /^v /m.test(obj.data) && /^f /m.test(obj.data), 'OBJOUT: vertices and faces');
  try {
    const req = createRequire(path.join(ROOT, 'tools/modelcraft-test/package.json'));
    const validator = req('gltf-validator');
    const rep = await validator.validateBytes(glb.data, { maxIssues: 50 });
    ok(rep.issues.numErrors === 0, 'the GLB passes the Khronos glTF validator', JSON.stringify(rep.issues.messages?.slice(0, 3)));
  } catch { console.log('  (gltf-validator not installed in tools/modelcraft-test — GLB validation skipped)'); }
  const empty = harness();
  await empty.type('STLOUT');
  ok(empty.log.some((l) => /empty/.test(l)) && !empty.blobs.length, 'exporting an empty 3D model says so');
  void doc;
}

// ---------------------------------------------------------------------------
section('Round shapes: volumes from the true curves (curves/round.js)');
{
  const B = await load('boolean3d.js');
  const M = await B.manifold(() => import(pathToFileURL(path.join(ROOT, 'public_html/assets/vendor/manifold-3d/current/manifold.js')).href));
  const { exactSolid } = await load('curves/round.js');
  const PI = Math.PI;
  const doc = new M3.Model3D();
  const one = (iid) => M3.solidsOf(doc).find((s) => s.iid === iid);
  const def = (iid) => doc.def(doc.root.insts.get(iid).def);
  const clear = () => doc.root.insts.clear();
  const cyl = (r, h, z = 0, c = [0, 0]) => M3.makeCylinder(doc, c, r, z, h);
  const box = (a, b, z, h) => M3.makeBox(doc, a, b, z, h);
  const is = (s, v, name) => ok(s && s.curve && rel(s.volume, v) < 1e-7, name, s && s.volume + ' (curve ' + s.curve + ') want ' + v);
  const not = (s, name) => ok(s && !s.curve, name, JSON.stringify(s && { curve: s.curve, volume: s.volume }));

  let a = cyl(0.01, 0.01);
  is(one(a), PI * 1e-6, 'CYLINDER r 10 h 10: pi r^2 h');
  ok(rel(exactSolid(def(a)).area, 2 * PI * 1e-4 + 2 * PI * 1e-4) < 1e-7, 'its area is 2 pi r h + 2 pi r^2');
  ok(def(a).faces.size === 50, 'the display stays 48 flat sides');

  let b = cyl(0.005, 0.01);
  let r = B.booleanSolids(M, doc, 'subtract', [a], [b]);
  is(one(r.iid), PI * (1e-4 - 2.5e-5) * 0.01, 'SUBTRACT r10 - r5: the tube');
  ok(r.curve && rel(exactSolid(def(r.iid)).area, 2 * PI * (0.01 + 0.005) * 0.01 + 2 * PI * (1e-4 - 2.5e-5)) < 1e-6, 'the tube area', String(exactSolid(def(r.iid))?.area));

  clear();
  a = box([0, 0], [0.1, 0.1], 0, 0.02); b = cyl(0.01, 0.04, -0.01, [0.05, 0.05]);
  r = B.booleanSolids(M, doc, 'subtract', [a], [b]);
  is(one(r.iid), 2e-4 - PI * 1e-4 * 0.02, 'a hole through a plate');
  b = cyl(0.01, 0.01, 0.01, [0.02, 0.02]);
  r = B.booleanSolids(M, doc, 'subtract', [r.iid], [b]);
  is(one(r.iid), 2e-4 - PI * 1e-4 * 0.02 - PI * 1e-4 * 0.01, 'then a blind hole 10 deep (a second boolean keeps both)');
  b = cyl(0.008, 0.015, 0.02, [0.08, 0.08]);
  r = B.booleanSolids(M, doc, 'union', [r.iid, b], []);
  is(one(r.iid), 2e-4 - PI * 1e-4 * 0.03 + PI * 6.4e-5 * 0.015, 'then a round boss on top (UNION)');

  // FX.1388: a circle cut into: the boolean works the true volume out and keeps it with the shape
  const cutIs = (iid, v, name) => ok(one(iid)?.curve && rel(one(iid).volume, v) < 2e-6, name, one(iid)?.volume + ' (curve ' + one(iid)?.curve + ') want ' + v);
  const seg = (r0, d0) => r0 * r0 * Math.acos(d0 / r0) - d0 * Math.sqrt(r0 * r0 - d0 * d0);   // the circle beyond a line d from its centre
  clear();
  a = cyl(0.01, 0.01); b = box([0.004, -0.02], [0.02, 0.02], -0.01, 0.03);
  r = B.booleanSolids(M, doc, 'subtract', [a], [b]);
  cutIs(r.iid, (PI * 1e-4 - seg(0.01, 0.004)) * 0.01, 'a cylinder with a flat cut off it');
  ok(r.curve && rel(r.volume, one(r.iid).volume) < 1e-12, 'the command says the same number');
  const kept = new M3.Model3D();
  kept.load(JSON.parse(JSON.stringify(doc.toJSON())));
  ok(M3.solidsOf(kept)[0].curve && rel(M3.solidsOf(kept)[0].volume, one(r.iid).volume) < 1e-12, 'it survives saving and opening');
  const cd = def(r.iid), cv = [...cd.verts.values()][0], was = cv[0];
  cv[0] += 0.001;
  not(one(r.iid), 'a corner moved afterwards: the mesh value again');
  cv[0] = was;
  clear();
  a = box([0, 0], [0.1, 0.1], 0, 0.02); b = cyl(0.01, 0.04, -0.01, [0, 0.05]);
  r = B.booleanSolids(M, doc, 'subtract', [a], [b]);
  cutIs(r.iid, 2e-4 - PI * 1e-4 / 2 * 0.02, 'a half hole at the plate edge');
  clear();
  a = box([0, 0], [0.1, 0.1], 0, 0.02); b = cyl(0.01, 0.04, -0.01, [0.03, 0.05]); const c = cyl(0.01, 0.04, -0.01, [0.045, 0.05]);
  r = B.booleanSolids(M, doc, 'subtract', [a], [b, c]);
  cutIs(r.iid, 2e-4 - (2 * PI * 1e-4 - 2 * seg(0.01, 0.0075)) * 0.02, 'two holes running into each other');
  clear();
  a = cyl(0.01, 0.02); b = cyl(0.01, 0.02, 0, [0.015, 0]);
  r = B.booleanSolids(M, doc, 'intersect', [a, b], []);
  cutIs(r.iid, 2 * seg(0.01, 0.0075) * 0.02, 'INTERSECT of two cylinders');
  const e = cyl(0.002, 0.04, -0.01, [0.0075, 0]);
  const again2 = B.booleanSolids(M, doc, 'subtract', [r.iid], [e]);
  // the part of the small hole (r 2 at x 7.5) inside both big circles: it lies wholly inside the lens (x 5 to 10), top to bottom
  cutIs(again2.iid, (2 * seg(0.01, 0.0075) - PI * 4e-6) * 0.02, 'a further boolean on a cut shape keeps the true volume');
  const saved = new M3.Model3D();
  saved.load(JSON.parse(JSON.stringify(doc.toJSON())));
  const sid = M3.solidsOf(saved)[0].iid, drill = M3.makeCylinder(saved, [0.0075, 0.004], 0.001, -0.01, 0.04);
  const third = B.booleanSolids(M, saved, 'subtract', [sid], [drill]);
  ok(third.curve && rel(third.volume, (2 * seg(0.01, 0.0075) - PI * 4e-6 - PI * 1e-6) * 0.02) < 1e-5, 'and after saving and opening', third.volume + ' curve ' + third.curve);

  clear();
  a = cyl(0.01, 0.01);
  const d = def(a), v = [...d.verts.keys()][3];
  d.verts.get(v)[0] *= 0.9;
  not(one(a), 'a moved corner: the mesh value, not called exact');
  clear();
  a = box([0, 0], [0.1, 0.1], 0, 0.02);
  not(one(a), 'a box says nothing about curves');

  const h = harness();
  await h.type('C', '0,0', '10');
  await h.type('EXTRUDE', 'ALL', '', '5');
  ok(solids(h.doc).length === 1 && solids(h.doc)[0].curve && rel(vol(h.doc), PI * 500) < 1e-9, 'EXTRUDE of a circle keeps the circle', String(vol(h.doc)));
  ok(h.log.some((l) => /from the true curves/.test(l)), 'the history says the volume is from the true curves', h.log.slice(-2).join(' | '));
  const again = new M3.Model3D();
  again.load(JSON.parse(JSON.stringify(h.doc.model3d.toJSON())));
  ok(M3.solidsOf(again)[0].curve, 'the circle survives saving and opening');
}

// ---------------------------------------------------------------------------
section('IMPRINT, XEDGES, SOLIDEDIT (MW.1361; solid-imprint.js, solid-cmd.js)');
{
  const PI = Math.PI;
  const rig = async (...make) => { const h = ws3d(); await h.type(...make); h.ws.view('iso'); h.ws.fit(); return h; };
  const faces = (doc) => M3.solidsOf(doc.model3d)[0].faces;
  const types = (list) => list.reduce((o, e) => ({ ...o, [e.type]: (o[e.type] || 0) + 1 }), {});
  const fromXedges = async (h) => {
    const before = new Set(h.doc.model.keys());
    h.ws.th.setSel([...h.doc.model3d.root.insts.keys()].map((id) => ({ t: 'i', id })));
    await h.type('XEDGES');
    await h.tick();
    return [...h.doc.model.values()].filter((e) => !before.has(e.id));
  };
  const pickFirst = (h) => h.ws.th.setSel([{ t: 'i', id: h.doc.model3d.root.insts.keys().next().value }]);

  // a circle on the top of a box, then PRESSPULL of the region → a blind hole
  let h = await rig('BOX', '0,0', '@10,10', '5');
  h.doc.change('add', () => h.doc.add({ type: 'circle', cx: 5, cy: 5, r: 2, z: 5, layer: '0' }));
  ok((await fromXedges(h)).length === 12, 'XEDGES of a box: 12 lines');
  h.doc.undo();
  pickFirst(h);
  let steps = h.doc.undoStack.length;
  await h.type('IMPRINT'); await h.tick();
  await h.type('L', 'Y', ''); await h.tick();
  ok(!h.eng.busy && faces(h.doc) === 7 && solids(h.doc)[0].closed, 'IMPRINT a circle on the top: one face more, still closed', faces(h.doc) + ' ' + h.log.slice(-3).join(' | '));
  ok(h.doc.undoStack.length === steps + 1 && h.doc.count() === 0, 'the imprint and erasing the circle are one undo step', String(h.doc.undoStack.length - steps));
  h.eng.run('PRESSPULL'); await h.tick();
  let p = scr(h.ws, 5, 5, 5);
  h.ws.click(p.x, p.y); await h.tick();
  await h.type('-2'); await h.tick();
  ok(rel(vol(h.doc), 500 - 8 * PI) < 0.005 && solids(h.doc)[0].closed, 'PRESSPULL -2 of the circle: a blind hole, volume 500 − 8π within 0.5 %', String(vol(h.doc)));
  ok(near(solids(h.doc)[0].bbox.max[2] / h.doc.model3d.k, 5, 1e-6), 'only the circle moved');
  let got = await fromXedges(h);
  ok(types(got).line === 12 && types(got).circle === 2 && got.length === 14, 'XEDGES of the drilled box: 12 lines and 2 circles', JSON.stringify(types(got)));
  ok(got.filter((e) => e.type === 'circle').map((e) => e.z).sort().join() === '3,5' && got.every((e) => e.type !== 'circle' || near(e.r, 2, 1e-6)), 'the rims are at heights 5 and 3, radius 2', JSON.stringify(got.filter((e) => e.type === 'circle')));
  const again = new M3.Model3D();
  again.load(JSON.parse(JSON.stringify(h.doc.model3d.toJSON())));
  ok(M3.solidsOf(again)[0].closed && M3.solidsOf(again)[0].faces === solids(h.doc)[0].faces, 'the imprinted solid survives saving and opening (the CadCraft model in DXF and DWG)');

  // a line across the top from mid edge to mid edge
  h = await rig('BOX', '0,0', '@10,10', '5');
  h.doc.change('add', () => h.doc.add({ type: 'line', x1: 5, y1: 0, x2: 5, y2: 10, z1: 5, z2: 5, layer: '0' }));
  pickFirst(h);
  await h.type('IMPRINT'); await h.tick();
  await h.type('L', 'N', ''); await h.tick();
  ok(faces(h.doc) === 7 && solids(h.doc)[0].closed && near(vol(h.doc), 500, 1e-6) && h.doc.count() === 1, 'a line across the top: two top faces, the line stays', faces(h.doc) + ' ' + h.log.slice(-3).join(' | '));
  h.eng.run('PRESSPULL'); await h.tick();
  p = scr(h.ws, 2, 5, 5);
  h.ws.click(p.x, p.y); await h.tick();
  await h.type('2'); await h.tick();
  ok(near(vol(h.doc), 600, 1e-6), 'PRESSPULL of one half moves only it (500 + 100)', String(vol(h.doc)));

  // refusals leave the solid as it was
  h = await rig('BOX', '0,0', '@10,10', '5');
  const tryIt = async (e) => {
    h.doc.change('add', () => h.doc.add({ layer: '0', ...e }));
    const was = h.doc.model3d.snapshot(), n = h.log.length;
    pickFirst(h);
    await h.type('IMPRINT'); await h.tick();
    await h.type('L', 'Y', ''); await h.tick();
    return { same: h.doc.model3d.snapshot() === was, said: h.log.slice(n).join(' | '), count: h.doc.count() };
  };
  let r = await tryIt({ type: 'line', x1: 0, y1: 5, x2: 4, y2: 5, z1: 5, z2: 5 });
  ok(r.same && /ends inside the face/.test(r.said) && r.count === 1, 'a line that ends inside the face is refused and not erased', r.said);
  r = await tryIt({ type: 'circle', cx: 5, cy: 5, r: 2, z: 9 });
  ok(r.same && /does not lie on a face/.test(r.said), 'a circle in the air is refused', r.said);
  r = await tryIt({ type: 'line', x1: 0, y1: 0, x2: 10, y2: 0, z1: 5, z2: 5 });
  ok(r.same && /splits no face/.test(r.said), 'a line along an edge is refused', r.said);
  r = await tryIt({ type: 'line', x1: -3, y1: 3, x2: 13, y2: 3, z1: 5, z2: 5 });
  ok(!r.same && faces(h.doc) === 7, 'a line that runs past the face on both sides is cut to the face', r.said);

  // arcs, polylines, ellipses and splines; a tilted face (the side of the box)
  h = await rig('BOX', '0,0', '@10,10', '5');
  const imp = async (e) => { h.doc.change('add', () => h.doc.add({ layer: '0', ...e })); pickFirst(h); await h.type('IMPRINT'); await h.tick(); await h.type('L', 'Y', ''); await h.tick(); return h.log[h.log.length - 1]; };
  await imp({ type: 'arc', cx: 0, cy: 0, r: 3, a0: 0, a1: PI / 2, z: 5 });
  await imp({ type: 'ellipse', cx: 6, cy: 6, mx: 2.5, my: 0, ratio: 0.5, t0: 0, t1: 2 * PI, z: 5 });
  const sp = (await load('spline.js')).fitSpline([{ x: 4, y: 0 }, { x: 6, y: 2 }, { x: 10, y: 3 }]);
  await imp({ ...sp, z: 5 });
  await imp({ type: 'poly', closed: true, z: 5, pts: [{ x: 0.5, y: 6, b: 0 }, { x: 2, y: 6, b: 1 }, { x: 2, y: 8, b: 0 }, { x: 0.5, y: 8, b: 0 }] });
  await imp({ type: 'circle', cx: 5, cy: 2.5, r: 1, ext: [0, -1, 0], z: 0 });
  got = await fromXedges(h);
  const T = types(got);
  ok(faces(h.doc) === 11 && solids(h.doc)[0].closed, 'an arc, an ellipse, a spline, a polyline and a circle on a side face all split', faces(h.doc) + ' ' + h.log.slice(-6).join(' | '));
  ok(T.arc === 2 && T.ellipse === 1 && T.spline === 1 && T.circle === 1, 'XEDGES gives them back as arcs, an ellipse, a spline and a circle', JSON.stringify(T));
  const el = got.find((e) => e.type === 'ellipse'), ci = got.find((e) => e.type === 'circle'), ar = got.find((e) => e.type === 'arc' && near(e.r, 3, 1e-5));
  ok(el && near(el.cx, 6, 1e-4) && near(el.cy, 6, 1e-4) && near(Math.hypot(el.mx, el.my), 2.5, 1e-4) && near(el.ratio, 0.5, 1e-4) && el.z === 5, 'the ellipse is the one drawn', JSON.stringify(el));
  ok(ci && ci.ext && near(Math.abs(ci.ext[1]), 1, 1e-9) && near(ci.r, 1, 1e-6), 'the circle on the side keeps its plane', JSON.stringify(ci));
  ok(ar && near(ar.cx, 0, 1e-5) && near(ar.cy, 0, 1e-5) && near(Math.cos(ar.a0), 1, 1e-6) && near(Math.cos(ar.a1), 0, 1e-6), 'the arc is the one drawn', JSON.stringify(ar));

  // a cylinder: two circles; its side cannot be split; its cap can
  h = await rig('CYLINDER', '0,0', '5', '8');
  got = await fromXedges(h);
  ok(got.length === 2 && types(got).circle === 2, 'XEDGES of a cylinder: 2 circles, no facet lines', JSON.stringify(types(got)));
  h.doc.undo();
  const a = 2 * PI * 3.5 / 48, side = [5 * Math.cos(2 * PI * 3 / 48) / 2 + 5 * Math.cos(2 * PI * 4 / 48) / 2, 5 * Math.sin(2 * PI * 3 / 48) / 2 + 5 * Math.sin(2 * PI * 4 / 48) / 2];
  h.doc.change('add', () => h.doc.add({ type: 'line', x1: side[0], y1: side[1], z1: 0, x2: side[0], y2: side[1], z2: 8, layer: '0' }));
  pickFirst(h);
  await h.type('IMPRINT'); await h.tick(); await h.type('L', 'N', ''); await h.tick();
  ok(a > 0 && /curved surfaces cannot be split/.test(h.log[h.log.length - 1]) && faces(h.doc) === 50, 'a line on the side of a cylinder is refused', h.log.slice(-2).join(' | '));
  h.doc.change('add', () => h.doc.add({ type: 'line', x1: 0, y1: -9, x2: 0, y2: 9, z1: 8, z2: 8, layer: '0' }));
  pickFirst(h);
  await h.type('IMPRINT'); await h.tick(); await h.type('L', 'Y', ''); await h.tick();
  ok(faces(h.doc) === 51 && solids(h.doc)[0].closed, 'a line across the cap splits it', faces(h.doc) + ' ' + h.log.slice(-2).join(' | '));
  got = await fromXedges(h);
  ok(types(got).arc === 2 && types(got).line === 1 && types(got).circle === 1, 'XEDGES then: two half rims, the line and the other circle', JSON.stringify(types(got)));

  // another solid: a cylinder standing through the top of a box
  h = await rig('BOX', '0,0', '@10,10', '5');
  await h.type('CYLINDER', '5,5', '2', '9');
  const [box, cyl] = [...h.doc.model3d.root.insts.keys()];
  h.ws.th.setSel([{ t: 'i', id: box }]);
  await h.type('IMPRINT'); await h.tick(); await h.type('S', 'Y', ''); await h.tick();
  ok(solids(h.doc).length === 1 && solids(h.doc)[0].iid === box && solids(h.doc)[0].faces === 8 && solids(h.doc)[0].closed, 'IMPRINT of another solid: circles on the top and the bottom, the other solid erased', solids(h.doc)[0].faces + ' ' + h.log.slice(-2).join(' | '));
  got = await fromXedges(h);
  ok(types(got).circle === 2 && types(got).line === 12, 'their rims are circles', JSON.stringify(types(got)));

  // SOLIDEDIT leads to the same code
  h = await rig('BOX', '0,0', '@10,10', '5');
  h.doc.change('add', () => h.doc.add({ type: 'circle', cx: 5, cy: 5, r: 2, z: 5, layer: '0' }));
  pickFirst(h);
  await h.type('SOLIDEDIT'); await h.tick();
  await h.type('B', 'I', 'L', 'Y', '', 'X'); await h.tick();
  ok(faces(h.doc) === 7, 'SOLIDEDIT Body Imprint', h.log.slice(-4).join(' | '));
  await h.type('F', 'C'); await h.tick();
  p = scr(h.ws, 5, 5, 5);
  h.ws.click(p.x, p.y); await h.tick();
  await h.type('', '1'); await h.tick();
  const def = () => h.doc.model3d.def(h.doc.model3d.root.insts.values().next().value.def);
  ok([...def().faces.values()].filter((f) => f.color === '#ff0000').length === 1, 'SOLIDEDIT Face Color paints the picked face only', h.log.slice(-4).join(' | '));
  await h.type('M'); await h.tick();
  p = scr(h.ws, 5, 5, 5);
  h.ws.click(p.x, p.y); await h.tick();
  await h.type(''); await h.tick();
  await h.type('<0,0,1>'); await h.tick();
  ok(near(solids(h.doc)[0].bbox.max[2] / h.doc.model3d.k, 6, 1e-6), 'SOLIDEDIT Face Move moves the picked face', h.log.slice(-4).join(' | '));
  const lines = h.doc.count();
  await h.type('X', 'E', 'C'); await h.tick();
  p = scr(h.ws, 5, 0, 0);
  h.ws.click(p.x, p.y); await h.tick();
  await h.type(''); await h.tick();
  ok(h.doc.count() === lines + 1, 'SOLIDEDIT Edge Copy makes a line from the picked edge', h.doc.count() - lines + ' ' + h.log.slice(-4).join(' | '));
  await h.type('X', 'X'); await h.tick();
  ok(!h.eng.busy, 'SOLIDEDIT ends');
}

if (KEEP) console.log('\n  kept in ' + TMP); else fs.rmSync(TMP, { recursive: true, force: true });
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
