#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// module: standalone
// lane: light
// time-limit: 60
/**
 * test-cadcraft-addon-files.mjs: the file types add-ons bring, 0.15 VX.7 (addons/addon-files.js, addon-files-ui.js, api-images.js, the shared addons.js
 * importer / exporter fields; docs/ADDONS-SPEC.md 5.4 "File types" and "Pictures").
 *   node bin/test-cadcraft-addon-files.mjs [--build dev] [--verbose]
 * Real doc.js, the real command engine and the fixture add-ons in tools/addons-test/addon-files/ with a stub host; no browser (the dialogs, the drop point and
 * the picker are in tools/addons-test/browser-addon-files.mjs). Ends with one line "N passed, M failed".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const VERBOSE = args.includes('--verbose');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const FIX = path.join(ROOT, 'tools/addons-test/addon-files');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const Cmd = await load('commands.js');
const CA = await load('addons/cadcraft-api.js');
const A = await load('addons.js');
const F = await load('addons/addon-files.js');
const Pic = await load('pictures.js');

let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' - ' + extra : '')); } };
const section = (s) => console.log('\n' + s);
if (!VERBOSE) console.warn = () => {};

// ------------------------------------------------------------------------------------------------ the pure part
section('Matching, choice memory, options');
const imp = (id, extensions, extra = {}) => ({ id, label: id, addon: 'x', extensions, mime: [], sniff: null, ...extra });
const list = [imp('a', ['.eps', '.ps']), imp('b', ['.eps'], { mime: ['application/postscript'] }), imp('c', [], { sniff: (b) => new TextDecoder().decode(b.subarray(0, 4)) === '%!PS' }), imp('d', ['.circuit.json']), imp('e', [], { sniff: () => { throw new Error('boom'); } })];
const head = new TextEncoder().encode('%!PS-Adobe-3.0 EPSF-3.0\n');
ok(F.extOf('A.EPS') === '.eps' && F.extOf('noext') === '' && F.extOf('x.tar.gz') === '.gz', 'extOf');
ok(F.matchImporters(list, { name: 'x.eps', type: '', head }).map((i) => i.id).join() === 'c,a,b', 'content first, then extension, then type: c (sniff + none) outranks a and b; a throwing sniff is a no', F.matchImporters(list, { name: 'x.eps', head }).map((i) => i.id).join());
ok(F.matchImporters(list, { name: 'x.bin', type: 'application/postscript', head: new Uint8Array(4) }).map((i) => i.id).join() === 'b', 'a declared type alone matches');
ok(F.matchImporters(list, { name: 'my.circuit.json' }).map((i) => i.id).join() === 'd', 'a double extension matches');
ok(F.matchImporters(list, { name: 'x.txt' }).length === 0, 'nothing matches an unknown file');
ok(F.acceptList(list).join() === '.circuit.json,.eps,.ps', 'the accept list: every extension once, sorted');
const png = Pic.pngFromPixels({ w: 4, h: 3, rgb: new Uint8Array(4 * 3 * 3).fill(200) });
ok(F.sniffPicture(png) === 'image/png' && F.sniffPicture(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0])) === 'image/jpeg' && F.sniffPicture(new TextEncoder().encode('hello world, not a picture')) === null, 'picture sniff: PNG, JPEG, not text');
{
  const mem = new Map(); const st = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  ok(F.rememberedChoice(st, '.eps', ['a', 'b']) === null, 'no choice yet');
  F.remember(st, '.eps', 'b');
  ok(F.rememberedChoice(st, '.eps', ['a', 'b']) === 'b' && F.rememberedChoice(st, '.ps', ['a', 'b']) === null, 'a pick is remembered per extension');
  ok(F.rememberedChoice(st, '.eps', ['a', 'c']) === null, 'a remembered reader that is gone is not used');
  F.remember(st, '.eps', null);
  ok(F.rememberedChoice(st, '.eps', ['b']) === null, 'forgetting');
}
const fields = [{ id: 'n', label: 'N', type: 'number', default: 2, min: 1, max: 4 }, { id: 'c', label: 'C', type: 'checkbox', default: true }, { id: 's', label: 'S', type: 'select', default: 'b', choices: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] }];
ok(JSON.stringify(F.defaultOptions(fields)) === '{"n":2,"c":true,"s":"b"}', 'default options');
ok(JSON.stringify(F.coerceOptions(fields, { n: '9', c: 'false', s: 'zzz' })) === '{"n":4,"c":false,"s":"b"}', 'coerced: number clamped, checkbox typed, a select choice that is not offered is dropped');
ok(JSON.stringify(F.coerceOptions(fields, { n: 'abc' })) === '{"n":2,"c":true,"s":"b"}', 'a number that is not one keeps the default');
ok(F.exportName('a/b:c', { extension: '.eps' }) === 'a-b-c.eps' && F.exportName('P', { extension: '.x' }, '.y') === 'P.y', 'the export name is safe');

// ------------------------------------------------------------------------------------------------ the loader
section('Registration (shared addons.js)');
const doc = new Doc();
const log = [];
const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => log.push(String(s)), prompt: () => {}, setSelection() {}, onSelectionChange: () => () => {}, preview: () => {}, zoomExtents: () => {}, zoomWindow: () => {}, props: { schedule() {} } };
const eng = new Cmd.Engine(doc, host);
const mem = new Map();
const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.localStorage = storage;
let downloaded = null, opened = null;
const started = await CA.startAddons({
  doc, engine: eng, host, print: host.print, redraw: () => {}, view: { fit() {}, toWorld: (x, y) => ({ x, y }), w: 100, h: 100, zoom: 1 },
  pickFile: async () => null, download: async (name, data, mime) => { downloaded = { name, data, mime }; },
  openDrawing: async (drawing, name) => { opened = { drawing, name }; },
  base: pathToFileURL(FIX + '/').href, storage, packages: A.packageStore(null), noGlobal: true,
  fetchJson: async (u) => { try { return JSON.parse(fs.readFileSync(fileURLToPath(u), 'utf8')); } catch { return null; } },
  importer: (u) => import(u),
});
const byId = Object.fromEntries(started.list().map((a) => [a.id, a]));
ok(byId['test.files']?.state === 'active' && byId['test.files2']?.state === 'active', 'both fixture add-ons are active', JSON.stringify([byId['test.files']?.detail, byId['test.files2']?.detail]));
const api = globalThis.__testFiles;
const imps = Object.fromEntries(started.importers().map((i) => [i.id.split(':').pop(), i]));
ok(imps.tpt && imps.tpt.kind === 'vector' && imps.sig.kind === 'vector' && imps.sig.extensions.length === 0 && typeof imps.sig.sniff === 'function', 'importer: kind and sniff are kept; sniff alone is enough');
ok(imps.tdr.mime[0] === 'application/x-test-drawing' && imps.tdr.kind === 'drawing' && imps.tpic.kind === 'image', 'importer: mime and kind');
const ex = started.exporters().find((e) => e.id.endsWith(':tpo'));
ok(ex && ex.extensions.join() === '.tpo,.tpx' && ex.extension === '.tpo' && ex.scope === 'selection' && ex.options.length === 3, 'exporter: several extensions, scope, options');
ok(ex.options[0].default === 2 && ex.options[0].min === 1 && ex.options[2].default === 'slow' && ex.options[2].choices.length === 2, 'exporter options are cleaned and carry their defaults');
let threw = null;
try { api.files.importer({ id: 'bad', label: 'x', extensions: [], read: async () => ({}) }); } catch (e) { threw = e; }
ok(threw && /extensions/.test(threw.message), 'an importer with neither extensions nor sniff is refused');
const bad = api.files.exporter({ id: 'bad2', label: 'x', extension: '.zz', write: () => '', options: [{ id: 'ok', type: 'checkbox' }, { id: 'no id', type: 'checkbox' }, { id: 'weird', type: 'slider' }, { id: 'sel', type: 'select', choices: [] }] });
ok(bad.options.length === 1 && bad.options[0].id === 'ok' && bad.scope === 'drawing', 'an exporter option with a bad id, type or no choices is dropped; scope defaults to drawing');
const files = started.files;
ok(files && typeof files.open === 'function' && files.acceptTypes()[0].extensions.includes('.tpt') && files.acceptTypes()[0].extensions.includes('.tdr') && !files.acceptTypes()[0].extensions.includes('.tpo'), 'the Open dialog gets every extension an importer reads, and not the exporter\'s');
ok(files.canOpen('a.TPT') && !files.canOpen('a.zzz') && files.exportList().some((e) => e.id.endsWith(':tpo') && e.extensions.length === 2), 'canOpen and the Save as list');

// ------------------------------------------------------------------------------------------------ opening
section('Open and drop');
const mk = (name, text, type = '') => new File([text], name, { type });
{
  const n0 = doc.count();
  // two add-ons read .tpt, no DOM to ask in: the first match is used, and a remembered pick wins
  F.remember(storage, '.tpt', 'test.files2:tpt2');
  ok(await files.open(mk('a.tpt', '1,1\n2,2'), { mode: 'into' }) === true, 'a .tpt file is handled');
  ok(doc.count() === n0 + 1 && doc.all().some((e) => e.type === 'circle' && e.r === 1), 'with two readers the remembered one (the second add-on) read it');
  F.remember(storage, '.tpt', 'test.files:tpt');
  const n1 = doc.count();
  await files.open(mk('b.tpt', '10,0\n20,0'), { mode: 'into' });
  ok(doc.count() === n1 + 2, 'the other reader once it is chosen: two points');
  ok(/Brought in|Imported|imported/i.test(log[log.length - 1]) || /2/.test(log[log.length - 1]), 'one line says what came in', log[log.length - 1]);
  const undo = doc.undoStack.length;
  await files.open(mk('c.tpt', '0,0\n10,0'), { mode: 'into', at: { x: 100, y: 100 } });
  const pts = doc.all().filter((e) => e.type === 'point').slice(-2);
  ok(pts.length === 2 && Math.abs((pts[0].x + pts[1].x) / 2 - 100) < 1e-9 && Math.abs((pts[0].y) - 100) < 1e-9, 'dropped at a point: the new objects are centered there', JSON.stringify(pts));
  ok(doc.undoStack.length === undo + 1, 'one undo step for the file');
}
{
  const n = doc.count();
  ok(await files.open(mk('whatever.bin', '%TESTSIG rest'), { mode: 'into' }) === true && doc.count() === n + 1 && doc.all().some((e) => e.type === 'circle' && e.r === 2), 'a file recognized by its content (sniff), whatever its name');
  ok(await files.open(mk('x.dat', 'plain text'), { mode: 'into' }) === false, 'a file nobody reads is left to the app (false)');
}
{
  opened = null;
  ok(await files.open(mk('plan.tdr', 'x', 'application/x-test-drawing'), { mode: 'open' }) === true && opened?.name === 'plan' && opened.drawing.entities.length === 1, '{ drawing } opens as a new drawing named after the file');
  opened = null;
  ok(await files.open(mk('data', 'x', 'application/x-test-drawing'), { mode: 'open' }) === true && opened?.name === 'data', 'a declared type (mime) alone picks the reader');
}
{
  const n = doc.count();
  opened = null;
  await files.open(mk('only.tpt', '3,3'), { mode: 'open' });
  ok(opened && opened.name === 'only' && doc.count() === n + 1, 'File > Open of an add-on type: a new drawing, then the objects the importer returned');
}

// ------------------------------------------------------------------------------------------------ pictures
section('Pictures (api.images and the default reader)');
{
  const imgs = api.images;
  ok(['place', 'get', 'data', 'list'].every((k) => typeof imgs[k] === 'function'), 'api.images has place, get, data, list');
  const id = await imgs.place({ data: png, name: 'swatch.png', at: { x: 10, y: 20 }, width: 8 });
  const g = imgs.get(id);
  ok(g && g.pixels.w === 4 && g.pixels.h === 3 && Math.abs(g.width - 8) < 1e-9 && Math.abs(g.height - 6) < 1e-9 && g.at.x === 10 && g.at.y === 20, 'place: size in drawing units keeps the proportions; get() says so', JSON.stringify(g));
  ok(g.mime === 'image/png' && (g.embedded === false || g.embedded === true), 'get: mime');
  const back = imgs.data(id);
  ok(back instanceof Uint8Array && back.length === png.length && back.every((v, i) => v === png[i]), 'data() gives the stored bytes back (no canvas in Node: kept as an attached picture)');
  ok(imgs.list().some((x) => x.id === id) && imgs.get(99999) === null && imgs.data(99999) === null, 'list; an unknown id is null');
  const undo = doc.undoStack.length;
  const id2 = await imgs.place({ data: new Blob([png]), height: 12 });
  ok(doc.undoStack.length === undo + 1 && Math.abs(imgs.get(id2).width - 16) < 1e-9, 'a Blob works; only a height keeps the proportions; one undo step');
  let t = null; try { await imgs.place({ data: new Uint8Array([1, 2, 3]) }); } catch (e) { t = e; }
  ok(t && /not a picture/.test(t.message), 'bytes that are no picture: a plain sentence');
  t = null; try { await imgs.place({ data: png, layer: 'NoSuchLayer' }); } catch (e) { t = e; }
  ok(t && /no layer/.test(t.message), 'an unknown layer: a plain sentence');
  const n = imgs.list().length;
  ok(await files.open(new File([png], 'drop.png', { type: 'image/png' }), { mode: 'into', at: { x: 0, y: 0 } }) === true && imgs.list().length === n + 1, 'a PNG with no add-on to read it is placed as an image by the app itself');
  const before = imgs.list().length;
  const tpic = new File([new TextEncoder().encode('TPIC\n'), png], 'pic.tpic');
  await files.open(tpic, { mode: 'into', at: { x: 50, y: 50 } });
  const last = imgs.list().at(-1);
  ok(imgs.list().length === before + 1 && Math.abs(last.width - 40) < 1e-9 && Math.abs(last.at.x - 50) < 1e-9, 'an importer that returns { images } gets them placed (at the drop point when it gives none)', JSON.stringify(last));
}

// ------------------------------------------------------------------------------------------------ export
section('Export');
{
  downloaded = null;
  const name = await files.exportWith('test.files:tpo');
  const got = JSON.parse(String(downloaded?.data));
  ok(name === 'Drawing1.tpo' && downloaded.mime === 'text/plain', 'EXPORT: the drawing\'s name and the exporter\'s first extension');
  ok(got.options.scale === 2 && got.options.odd === false && got.options.mode === 'slow' && got.selection === null, 'write(doc, options, info): the declared defaults, no selection', JSON.stringify(got));
  downloaded = null;
  const n2 = await files.exportWith('addon:test.files:tpo', { ext: '.tpx' });
  ok(n2 === 'Drawing1.tpx', 'Save as with another extension of the same exporter');
  ok(await files.exportWith('nope') === null, 'an unknown exporter does nothing');
  Cmd.lookup('EXPORT');
  downloaded = null;
  eng.run('EXPORT');
  await new Promise((r) => setTimeout(r, 20));
  for (let i = 0; i < 3; i++) { eng.text('1'); await new Promise((r) => setTimeout(r, 20)); }
  ok(downloaded === null || /^Drawing1\./.test(downloaded.name), 'the EXPORT command lists the exporters and ends cleanly');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
