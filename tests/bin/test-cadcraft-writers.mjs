#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-writers.mjs — the DWG and DXF writers are read on first use, not at start (PERF.51).
 *   cadcraft.js      no writer module is in its static import closure
 *   writers.js       Save pressed before the writers are there: the file is written once they are, with what was drawn meanwhile;
 *                    a second Save meanwhile is written too; a drawing that was switched away is not written under its name;
 *                    a read that fails is said, nothing is marked saved, and DXF R12 still saves
 *   dwg-versions.js  the same list as the writer's own
 * Usage: node bin/test-cadcraft-writers.mjs [--build dev|x.y] [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import nodeModule from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BUILD = opt('--build', 'dev');
const VERBOSE = args.includes('--verbose');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', BUILD);
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const section = (s) => console.log('\n' + s);
const done = () => { console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };

// ---- what a page reads before it can start: every module cadcraft.js imports, and theirs (import() is not followed)
section('The writers are not read at start');
const STATIC = /^[ \t]*(?:import|export)\b(?:[\w$*{},\s]|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*?(?:\bfrom\s*)?['"](\.[^'"]+)['"]/gm;
const seen = new Set([path.join(APP, 'cadcraft.js')]);
for (const file of seen) {
  for (const m of fs.readFileSync(file, 'utf8').matchAll(STATIC)) {
    const next = path.resolve(path.dirname(file), m[1].split('?')[0]);
    if (fs.existsSync(next)) seen.add(next);
  }
}
const atStart = new Set([...seen].map((f) => path.relative(APP, f).split(path.sep).join('/')));
ok(atStart.size > 500 && atStart.has('save-ui.js') && atStart.has('dxf.js') && atStart.has('dwg/read-r12.js') === atStart.has('dwg/read.js'), 'the walk reaches the app\'s modules', String(atStart.size));
const WRITERS = ['dwg-save.js', 'dxf2000.js', 'dwg/write.js', 'dwg/container-write.js', 'dwg/lz-r2004-write.js', 'dwg/r2007-write.js', 'dwg/objects-write.js',
  'dwg/nongraphic-write.js', 'dwg/table-write.js', 'dwg/solid-write.js', 'dwg/surface-write.js', 'dwg/mleader-write.js', 'dwg/passthrough.js'];
for (const w of WRITERS) {
  ok(fs.existsSync(path.join(APP, w)), w + ' is there');
  ok(!atStart.has(w), w + ' is not read at start');
}
if (!fs.existsSync(path.join(APP, 'writers.js'))) done();

// ---- Save pressed before the writers are there
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const t = I18n.t;
// the first read of dwg-save.js can be made to fail (Node 22.15 and later)
let unreachable = false, reads = 0;
nodeModule.registerHooks?.({ resolve(spec, context, next) {
  if (spec === './dwg-save.js' && context.parentURL?.endsWith('/writers.js')) { if (unreachable) throw new Error('unreachable (test)'); reads++; }
  return next(spec, context);
} });

globalThis.window = {};
const { Doc } = await load('doc.js');
const { readDxf } = await load('dxf.js');
const { readDwg } = await load('dwg/read.js');
const { importDwg } = await load('dwg-import.js');
const W = await load('writers.js');
const { mountSave } = await load('save-ui.js');
const { wireAutosave } = await load('dwg-autosave.js');
const A = await load('app-autosave.js');

const line = (y) => ({ type: 'line', layer: '0', x1: 0, y1: y, x2: 10, y2: y });
const drawing = (name, lines) => {
  const d = new Doc();
  d.load({ meta: { name } });
  d.change('draw', () => { for (let i = 0; i < lines; i++) d.add(line(i)); });
  return d;
};
const doc = drawing('First', 2);
const written = [], printed = [];
const take = async (o) => { written.push({ name: o.name, data: o.data }); return { ok: true, how: 'downloaded', name: o.name }; };
const mount = (d) => mountSave({
  doc: d, view: { paneState: () => null, panes: null, entered: null, views: new Map(), tw: 0 },
  print: (s) => printed.push(s), renderInfo() {}, focusCommandLine() {}, stampAddons() {}, root: { querySelector: () => null },
  engine: { busy: false }, host: {}, saveTargets: new Map(), localHist: null, keepTarget() {},
  fileHost: { control: { files: { saving: false } }, recentPicture() {}, download: (data, name) => written.push({ name, data }), save: take, saveAs: take },
});
const save = mount(doc);
const lines = (entities) => entities.filter((e) => e.type === 'line').length;
const inDwg = (bytes) => lines(importDwg(readDwg(bytes), { versionTag: 'x' }).entities);
const inDxf = (data) => lines(readDxf(typeof data === 'string' ? data : new TextDecoder().decode(data)).entities);

ok(!W.writersReady(), 'nothing has read the writers yet');
if (nodeModule.registerHooks) {
  section('A writer that cannot be read');
  unreachable = true;
  const quiet = console.error;
  console.error = () => {};   // save-ui.js logs the reason
  await save.saveFile('dwg');
  console.error = quiet;
  ok(!written.length && doc.dirty, 'nothing is written and the drawing stays unsaved');
  ok(printed.join('\n') === t('app.save.writers_failed', { why: 'unreachable (test)' }), 'the person is told why', printed.join(' | '));
  await save.saveFile('dxf', false);
  ok(written.length === 1 && inDxf(written[0].data) === 2, 'DXF R12 still saves', String(written.length));
  written.length = 0; printed.length = 0;

  section('Closing a tab with Save, and another tab clicked while the save waits');
  const stub = new Proxy(function () {}, { get: (_, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : stub), apply: () => stub, set: () => true });
  globalThis.document = stub;
  const { createDocTabs } = await load('doctabs.js');
  const open = drawing('Clean', 0);
  open.markSaved();
  const tabSave = mount(open);
  const tabs = createDocTabs({ doc: open, view: { panes: null, beforeSwap() {}, afterSwap() {}, invalidate() {}, restorePanes() {} }, engine: { busy: false }, host: { setSelection() {} },
    strip: stub, el: () => stub, t, refresh() {}, ask: async () => 'save',
    saveCopy: () => { const p = tabSave.saveFile('dwg'); tabs.switchTo(1); return p; } });
  tabs.render = () => {};
  const id = await tabs.add({ name: 'Unsaved' });
  open.change('draw', () => open.add(line(0)));
  console.error = () => {};
  const closed = await tabs.close(id);
  console.error = quiet;
  ok(!closed && !written.length && tabs.list.length === 2 && tabs.docOf(id).dirty && lines(tabs.docOf(id).model.values().toArray()) === 1,
    'the tab that was not saved stays open, with its drawing', JSON.stringify({ closed, tabs: tabs.list.length, written: written.length }));
  delete globalThis.document;
  unreachable = false;
  written.length = 0; printed.length = 0;
} else console.log('  (this Node has no module.registerHooks: the failed read is not tried)');

section('Save pressed before the writers have arrived');
ok(!W.writersReady(), 'the writers are still not read');
const kept = drawing('Kept', 1), store = A.memoryStore();         // another drawing with its autosave: the first edit asks for the writers
kept.markSaved();
const autosave = new A.Autosave({ app: 'cadcraft', store, locks: null, alive: async () => ['s1'], session: 's1' });
const wired = wireAutosave({ autosave, doc: kept, tabs: { list: [{ id: 1 }], active: 1, docOf: () => kept }, open: async () => {} });
kept.change('draw', () => kept.add(line(5)));
const copy = autosave.flush();                                     // the page is hidden before they arrive
doc.change('draw', () => doc.add(line(7)));              // the drawing First has unsaved work
const first = save.saveFile('dwg');                     // the drawing First …
const other = drawing('Second', 3);
doc.swapContent(other);                                  // … is switched away before they arrive
const second = save.saveFile('dwg');                    // Save on Second,
const third = save.saveFile('dxf2000', true);           // and once more
doc.change('draw', () => doc.add(line(9)));             // and one more line drawn meanwhile
ok(!written.length && !W.writersReady(), 'nothing is written before the writers are there');
await Promise.all([copy, first, second, third]);
ok(W.writersReady() && reads === 1, 'one read serves every Save that waited', String(reads));
ok(printed.includes(t('app.save.switched')) && !written.some((f) => f.name.startsWith('First')), 'the drawing switched away is not written, and the person is told', printed.join(' | '));
const dwg = written.find((f) => f.name === 'Second.dwg'), dxf = written.find((f) => f.name === 'Second.dxf');   // the DXF can finish first: a DWG is written in slices
ok(written.length === 2 && dwg && dxf, 'both Saves of the second drawing are written', written.map((f) => f.name).join(' '));
ok(dwg && inDwg(dwg.data) === 4, 'the DWG holds the line drawn while it waited');
ok(dxf && inDxf(dxf.data) === 4, 'and so does the DXF');
ok(!doc.dirty, 'the drawing is marked saved, as what was written is what it holds');
ok(other.dirty && other.meta.name === 'First', 'the first drawing is still unsaved');
const later = new A.Autosave({ app: 'cadcraft', store, locks: null, alive: async () => ['s2'], session: 's2' });
const orphans = await later.orphans();
const rec = orphans.length === 1 ? await later.load(orphans[0]) : null;
ok(rec && inDwg(rec.data) === 2, 'the autosave copy asked for meanwhile is written too', String(orphans.length));
wired.stop();

section('One list of DWG versions');
const own = await load('dwg-versions.js'), writer = await load('dwg-save.js');
ok(JSON.stringify(own.DWG_VERSIONS) === JSON.stringify(writer.DWG_VERSIONS), 'dwg-versions.js offers what dwg-save.js writes');
for (const v of ['2018', 'AC1032', 'R2018', 'r2000', '1998', '', null, undefined]) ok(own.dwgVersionKey(v) === writer.dwgVersionKey(v), 'dwgVersionKey(' + v + ') is the writer\'s');

done();
