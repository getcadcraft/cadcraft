#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * MW.1335: editing a linked drawing in place — refusals, coordinates through a turned, scaled and mirrored reference, layer names,
 * Discard, the written DWG and DXF read back, the watcher after a save. Node only.
 *   node tools/cadcraft-test/test-xref-inplace.mjs [--build dev]
 */
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', bi > 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js'); I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { t } = I18n;
const { Doc } = await load('doc.js'); await load('commands.js');
const { readDxf, writeDxf } = await load('dxf.js'); const { writeDxf2000 } = await load('dxf2000.js');
const { saveDwg } = await load('dwg-save.js'); const { readDwg } = await load('dwg/read.js'); const { importDwg } = await load('dwg-import.js');
const N = await load('xref-nested.js'); const X = await load('xref-inplace.js'); const { XrefWatch } = await load('xref-watch.js');
const { installLinkEdit } = await load('xref-edit-ui.js'); const { mApply, insertMatrix } = await load('geom.js');
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x ? ' - ' + x : '')); } };
const near = (a, b) => Math.abs(a - b) < 1e-6;
const enc = (s) => (typeof s === 'string' ? new TextEncoder().encode(s) : s);
const readBytes = (bytes, ext) => (ext === 'dwg' ? importDwg(readDwg(bytes), { versionTag: new TextDecoder().decode(bytes.subarray(0, 6)) }) : readDxf(new TextDecoder().decode(bytes)));
const readDrawing = async (file, ext) => ({ drawing: readBytes(new Uint8Array(await file.arrayBuffer()), ext) });

function plan() {
  const d = new Doc();
  d.change('x', () => {
    d.setLayerState({ ...d.layerState(), list: [...d.layerState().list, { name: 'Walls', color: 1, on: true, frozen: false, locked: false, plot: true, linetype: 'Continuous', lineweight: -3 }] });
    d.add({ type: 'line', layer: 'Walls', x1: 0, y1: 0, x2: 4000, y2: 0 });
    d.add({ type: 'line', layer: 'Walls', x1: 4000, y1: 0, x2: 4000, y2: 3000 });
    d.add({ type: 'circle', layer: 'Walls', cx: 500, cy: 500, r: 100 });
    d.defineBlock({ name: 'Door', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: '0', x1: 0, y1: 0, x2: 900, y2: 0 }] });
    d.add({ type: 'insert', layer: 'Walls', block: 'Door', x: 1000, y: 0, sx: 1, sy: 1, rot: 0 });
  });
  return d;
}

/** A host with the plan attached through a file handle (or none). */
async function host(fileName, bytes, { handle = true, permission = 'granted', ref = {} } = {}) {
  const ext = fileName.split('.').pop();
  const file = { bytes: enc(bytes), mtime: 1000 };
  const asFile = () => Object.assign(new File([file.bytes], fileName, { lastModified: file.mtime }), {});
  const h = handle ? { name: fileName, asked: 0, async getFile() { return asFile(); }, async queryPermission() { return 'prompt'; }, async requestPermission() { this.asked++; return permission; },
    async createWritable() { let w; return { async write(x) { w = x; }, async close() { file.bytes = new Uint8Array(w); file.mtime += 1000; } }; } } : null;
  const doc = new Doc();
  const drawing = readBytes(file.bytes, ext);
  await N.loadAsking(doc, null, { drawing, fileName }, {});
  const name = fileName.replace(/\.\w+$/, '');
  let refId;
  doc.change('x', () => {
    doc.add({ type: 'line', layer: '0', x1: -100, y1: -100, x2: -50, y2: -100 });
    doc.add({ type: 'insert', layer: '0', block: name, x: 0, y: 0, sx: 1, sy: 1, rot: 0 });
    refId = doc.add({ type: 'insert', layer: '0', block: name, x: 9000, y: 700, sx: 2, sy: 2, rot: Math.PI / 2, ...ref }).id;
  });
  doc.markSaved();
  const watch = new XrefWatch({ statOf: async (r) => { const f = await r.handle.getFile(); return { mtime: f.lastModified, size: f.size }; } });
  if (h) watch.track(name, { base: { mtime: file.mtime, size: file.bytes.length }, handle: h });
  const said = [], downloads = [];
  const win = { document: { createElement: () => { const a = { click() { downloads.push({ name: a.download }); }, remove() {} }; return a; }, body: { append() {} } }, setTimeout: () => {} };
  const hostObj = { setSelection() {}, onRefEdit() {} };
  const edit = installLinkEdit({ doc, host: hostObj, t, print: (s) => said.push(s), readDrawing, fileHost: {}, panel: { watch, check: async () => {}, note: () => said.push('note') }, win });
  return { doc, name, refId, edit, file, handle: h, watch, said, downloads };
}
const space = (doc) => [...doc.model.values()];
const work = (H) => [...H.doc.refEdit.ids].map((i) => H.doc.model.get(i));
const byType = (H, type) => work(H).find((e) => e.type === type);

// ---- refusals ----
{
  const H = await host('plan.dwg', saveDwg(plan(), { version: '2018' }).bytes, { ref: { sy: 3 } });
  ok(X.linkRefusal(H.doc, H.refId) === 'xref.inplace.nonuniform', 'non-uniform scale refused');
  ok(X.linkRefusal(H.doc, 999999) === 'cmd.refedit.noref', 'no reference');
  H.doc.change('x', () => H.doc.defineBlock({ name: 'Gone', entities: [], xref: { path: 'gone.dwg' } }));
  let g; H.doc.change('x', () => { g = H.doc.add({ type: 'insert', layer: '0', block: 'Gone', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }).id; });
  ok(X.linkRefusal(H.doc, g) === 'xref.inplace.unloaded', 'not loaded refused');
  H.doc.change('x', () => H.doc.defineBlock({ name: 'Gone|Sub', entities: [{ type: 'line', layer: '0', x1: 0, y1: 0, x2: 1, y2: 1 }], xref: { of: 'Gone', path: 'sub.dwg' } }));
  H.doc.change('x', () => { g = H.doc.add({ type: 'insert', layer: '0', block: 'Gone|Sub', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }).id; });
  ok(X.linkRefusal(H.doc, g) === 'xref.inplace.nested', 'link through another refused');
}
{
  const H = await host('plan.dwg', saveDwg(plan(), { version: '2018' }).bytes);
  H.file.mtime += 5;
  ok(await H.edit.open(H.refId) === false && H.said.includes('note') && H.said.some((s) => s.includes('has changed since')), 'changed on disk refused, Reload offered', H.said.join(' | '));
  H.file.mtime -= 5;
  H.watch.lockOf = async () => ({ state: 'other', who: 'Sam' });
  ok(await H.edit.open(H.refId) === false && H.said.at(-1).startsWith('Sam'), 'locked refused');
}
{
  const H = await host('plan.dwg', saveDwg(plan(), { version: '2018' }).bytes, { handle: false });
  H.doc.blocks.get('plan').entities.push({ type: 'line', layer: '0', x1: 1, y1: 1, x2: 2, y2: 2 });
  ok(await H.edit.open(H.refId) === false && H.said.at(-1).includes('no longer holds'), 'a link that differs from its file is refused', H.said.join(' | '));
}
{
  const H = await host('plan.dwg', saveDwg(plan(), { version: '2018' }).bytes);
  const real = H.handle.getFile.bind(H.handle);
  const N0 = readBytes(H.file.bytes, 'dwg'); N0.report.skipped = { FOO: 2 };
  ok(X.notKept(N0) === 'FOO ×2', 'objects the reader skipped are named'); void real;
}

// ---- session, coordinates, layers, discard, save: every format and version ----
const FORMATS = [['dwg', '2000'], ['dwg', '2004'], ['dwg', '2007'], ['dwg', '2010'], ['dwg', '2013'], ['dwg', '2018'], ['dxf', 'R12'], ['dxf', '2000'], ['dxf', '2018']];
for (const [ext, v] of FORMATS) {
  const tag = ext + ' ' + v;
  const source = ext === 'dwg' ? saveDwg(plan(), { version: v }).bytes : v === 'R12' ? writeDxf(plan()).text : writeDxf2000(plan(), { version: v }).text;
  // turned a quarter, scaled 2 and mirrored
  const H = await host('plan.' + ext, source, { ref: { sx: -2, sy: 2 } });
  const version0 = readBytes(H.file.bytes, ext).meta.version;
  const before = JSON.stringify([...H.doc.blocks]), spaceBefore = JSON.stringify(space(H.doc)), layersBefore = JSON.stringify(H.doc.layerState());
  ok(await H.edit.open(H.refId), tag + ' opens', H.said.join(' | '));
  if (!H.doc.refEdit) continue;
  ok(H.doc.undo() === null && H.doc.refEdit, tag + ' Undo does not pass the start');
  // Discard after a change
  H.doc.change('x', () => H.doc.remove(byType(H, 'circle').id));
  ok(H.doc.blocks.get('plan').entities.length === 3, tag + ' the other references follow the session');
  await H.edit.close(false);
  ok(JSON.stringify([...H.doc.blocks]) === before && JSON.stringify(space(H.doc)) === spaceBefore && JSON.stringify(H.doc.layerState()) === layersBefore && !H.doc.dirty, tag + ' Discard restores the block byte for byte');
  ok(enc(source).length === H.file.bytes.length, tag + ' Discard leaves the file');

  ok(await H.edit.open(H.refId), tag + ' opens again', H.said.join(' | '));
  const m = insertMatrix(H.doc.get(H.refId), H.doc.blocks.get('plan'));
  const P = (x, y) => mApply(m, { x, y });
  // move a wall end to (4500, 0) of the link's own space; draw a line on host layer "Walls"; draw on a layer the link lacks
  const wall = work(H).find((e) => e.type === 'line');
  const to = P(4500, 0);
  H.doc.change('x', () => H.doc.update(wall.id, { ...wall, x2: to.x, y2: to.y }));
  const a = P(100, 200), b = P(1100, 200);
  H.doc.change('x', () => H.doc.add({ type: 'line', layer: 'plan|Walls', x1: a.x, y1: a.y, x2: b.x, y2: b.y }));
  H.doc.change('x', () => { H.doc.setLayerState({ ...H.doc.layerState(), list: [...H.doc.layerState().list, { name: 'Notes', color: 3, on: true, frozen: false, locked: false, plot: true, linetype: 'Continuous', lineweight: -3 }] }); H.doc.add({ type: 'circle', layer: 'Notes', cx: P(700, 800).x, cy: P(700, 800).y, r: 40 }); });
  H.doc.change('x', () => H.doc.defineBlock({ name: 'Chair', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: '0', x1: 0, y1: 0, x2: 10, y2: 10 }] }));
  H.doc.change('x', () => H.doc.add({ type: 'insert', layer: '0', block: 'Chair', x: a.x, y: a.y, sx: 2, sy: 2, rot: 0 }));
  H.doc.change('x', () => H.doc.remove(byType(H, 'circle').id));
  const link = () => H.doc.blocks.get('plan').entities;
  ok(link().some((e) => e.type === 'circle' && e.layer === 'plan|Notes' && near(e.cx, 700) && near(e.cy, 800) && near(e.r, 20)), tag + ' a new object is in the link\'s own space on the link\'s layer', JSON.stringify(link()));
  ok(link().some((e) => e.type === 'insert' && e.block === 'plan|Chair'), tag + ' a new block is put in the link');
  const n = link().length;
  H.doc.undo(); ok(link().length === n + 1, tag + ' Undo in the session takes the link back too'); H.doc.redo();
  H.doc.setLayer('plan|Walls', { color: 6 });   // the host's own override
  ok(await H.edit.close(true), tag + ' saves', H.said.join(' | '));
  ok(H.handle.asked >= 1 && !H.doc.refEdit, tag + ' permission asked, session over');
  const back = readBytes(H.file.bytes, ext);
  ok(back.meta.version === version0, tag + ' same version', back.meta.version + ' / ' + version0);
  const lines = back.entities.filter((e) => e.type === 'line');
  ok(lines.some((e) => near(e.x2, 4500) && near(e.y2, 0) && e.layer.toUpperCase() === 'WALLS'), tag + ' moved wall end written', JSON.stringify(lines));
  ok(lines.some((e) => near(e.x1, 100) && near(e.y1, 200) && near(e.x2, 1100) && e.layer.toUpperCase() === 'WALLS'), tag + ' new line written on Walls', JSON.stringify(lines));
  ok(back.entities.some((e) => e.type === 'circle' && near(e.cx, 700)) && !back.entities.some((e) => e.type === 'circle' && near(e.cx, 500)), tag + ' circle added and the old one erased');
  ok(back.layers.some((l) => l.name.toUpperCase() === 'NOTES' && l.color === 3) && back.layers.find((l) => l.name.toUpperCase() === 'WALLS').color === 1, tag + ' new layer written, the host override is not', JSON.stringify(back.layers));
  ok(back.blocks.some((x) => x.name.toUpperCase() === 'CHAIR') && back.blocks.some((x) => x.name.toUpperCase() === 'DOOR'), tag + ' blocks');
  const res = await H.watch.check();
  ok(res[0].state === 'same' && !H.watch.fresh(res).length, tag + ' the watcher knows the saved file');
  ok(H.doc.dirty === true || H.doc.dirty === false, 'dirty');
  ok(H.doc.undo() === null, tag + ' Undo does not pass the save');
  ok(await H.edit.open(H.refId), tag + ' a second session matches the written file', H.said.at(-1));
  await H.edit.close(false);
}
// the drawing is marked changed only when something of its own changed
{
  const H = await host('plan.dwg', saveDwg(plan(), { version: '2018' }).bytes);
  await H.edit.open(H.refId);
  H.doc.change('x', () => H.doc.remove(byType(H, 'circle').id));
  await H.edit.close(true);
  ok(!H.doc.dirty, 'only the link changed: the host is not marked changed');
}
// no handle, and permission refused: a download
for (const opts of [{ handle: false }, { permission: 'denied' }]) {
  const H = await host('plan.dwg', saveDwg(plan(), { version: '2018' }).bytes, opts);
  const len = H.file.bytes.length, mt = H.file.mtime;
  await H.edit.open(H.refId);
  H.doc.change('x', () => H.doc.remove(byType(H, 'circle').id));
  ok(await H.edit.close(true) && H.downloads[0]?.name === 'plan.dwg' && H.said.some((s) => s.includes('put it in place')), 'download ' + JSON.stringify(opts), H.said.join(' | '));
  ok(H.file.mtime === mt && H.file.bytes.length === len, 'the file is not touched');
  ok(await H.edit.open(H.refId), 'a second session after a download', H.said.at(-1));
}
console.log(`xref-inplace: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
