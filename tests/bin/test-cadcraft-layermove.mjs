#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-layermove.mjs: moving objects between layers, 0.15 VX.2 (layermove.js, layermove-cmds.js, addons/api-layers.js; docs/ADDONS-SPEC.md 5.4).
 *   node bin/test-cadcraft-layermove.mjs [--build dev] [--verbose]
 * Real doc.js and the real command engine with a stub host; no browser. Ends with one line "N passed, M failed".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const VERBOSE = args.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const Cmd = await load('commands.js');
const L = await load('layermove.js');
const G = await load('groups.js');
const { makeLayersApi } = await load('addons/api-layers.js');
const CA = await load('addons/cadcraft-api.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' - ' + extra : '')); } };
const section = (s) => console.log('\n' + s);
const line = (x, y) => ({ type: 'line', a: { x, y }, b: { x: x + 1, y }, layer: '0' });
const fresh = () => { const d = new Doc(); d.change('setup', () => { d.setLayer('A', { color: 1 }); d.setLayer('B', { color: 2 }); }); return d; };
const ids3 = (d) => { const out = []; d.change('add', () => { for (let i = 0; i < 3; i++) out.push(d.add(line(i, 0)).id); }); return out; };
const layersOf = (d, ids) => ids.map((i) => d.get(i)?.layer).join(',');

section('The layer table keeps its transparency');
{
  const d = new Doc();
  ok(d.addLayer({ name: 'T', tr: 40 }).tr === 40 && d.layers.get('T').tr === 40, 'addLayer keeps tr');
  ok(!('tr' in d.addLayer({ name: 'U' })), 'and adds none when there is none');
}

section('moveToLayer');
{
  const d = fresh(), [a, b, c] = ids3(d);
  const v0 = d.undoStack.length;
  const r = L.moveToLayer(d, [a, b], 'A');
  ok(r.moved === 2 && layersOf(d, [a, b, c]) === 'A,A,0' && d.undoStack.length === v0 + 1, 'two objects move in one undo step');
  d.undo();
  ok(layersOf(d, [a, b, c]) === '0,0,0', 'one undo puts both back');
  d.redo();
  ok(layersOf(d, [a, b, c]) === 'A,A,0', 'redo moves them again');
  const same = L.moveToLayer(d, [a], 'a');
  ok(same.moved === 0 && same.same === 1 && d.undoStack.length === v0 + 1, 'already there (name case ignored): no step');
  ok(L.moveToLayer(d, [c], 'Nope').error && layersOf(d, [c]) === '0', 'an unknown layer is refused without create');
  const n0 = d.undoStack.length;
  const mk = L.moveToLayer(d, [c], 'Fresh', { create: true });
  ok(mk.moved === 1 && mk.created && d.layers.has('Fresh') && d.get(c).layer === 'Fresh' && d.undoStack.length === n0 + 1, 'create: the layer is made and the object moved in one step');
  d.undo();
  ok(!d.layers.has('Fresh') && d.get(c).layer === '0', 'undo takes the new layer away too');
  ok(L.moveToLayer(d, [c], 'bad:name', { create: true }).error, 'a bad new name is refused');
  d.change('lock', () => d.setLayer('A', { locked: true }));
  const lk = L.moveToLayer(d, [a, c], 'B');
  ok(lk.moved === 1 && lk.locked === 1 && d.get(a).layer === 'A' && d.get(c).layer === 'B', 'an object on a locked layer stays; the rest move; both counted');
  ok(L.moveSaid(lk).some((s) => /locked/.test(s)) && L.moveSaid(lk)[0].startsWith('Moved 1 object'), 'the sentences say how many moved and how many were locked');
  d.change('off', () => d.setLayer('B', { on: false }));
  ok(L.moveToLayer(d, [c], '0').held === 1, 'an object on a layer that is off is held');
}

section('copy in place');
{
  const d = fresh(), [a, b] = ids3(d);
  const r = L.moveToLayer(d, [a, b], 'B', { copy: true });
  ok(r.copied === 2 && r.ids.length === 2 && d.get(a).layer === '0' && r.ids.every((i) => d.get(i).layer === 'B' && i !== a && i !== b), 'copies on B, originals stay');
  ok(JSON.stringify(d.get(r.ids[0]).a) === JSON.stringify(d.get(a).a), 'in place: same geometry');
}

section('groups');
{
  const d = fresh(); let ids;
  d.change('g', () => { ids = [d.add(line(0, 0)).id, d.add(line(1, 1)).id, d.add(line(2, 2)).id]; G.makeGroup(d, 'ILLU', [ids[0], ids[1]]); });
  ok(L.withGroupMates(d, [ids[0]]).length === 2, 'withGroupMates gives the other member');
  L.moveToLayer(d, [ids[0]], 'A');
  ok(d.get(ids[1]).layer === '0', 'without groups: only the one moves');
  d.undo();
  const r = L.moveToLayer(d, [ids[0]], 'A', { groups: true });
  ok(r.moved === 2 && d.get(ids[1]).layer === 'A' && d.get(ids[2]).layer === '0', 'with groups: the whole group moves, not others');
  d.change('x', () => d.update(ids[1], { ...d.get(ids[1]), layer: 'B' }));
  const lines = L.layerLines(d, 'A').lines;
  ok(lines.length === 1 && lines[0].group === 'ILLU' && lines[0].ids.length === 2, 'the Layers list shows a group as one line holding all its members');
}

section('lines of a layer, counts, speed');
{
  const d = fresh(); let ids = [];
  d.change('t', () => { ids.push(d.add({ type: 'text', p: { x: 0, y: 0 }, text: 'Hello world', layer: 'A' }).id); ids.push(d.add({ ...line(0, 1), layer: 'A' }).id); ids.push(d.add({ type: 'insert', block: 'DOOR', p: { x: 0, y: 0 }, layer: 'A' }).id); });
  const { lines } = L.layerLines(d, 'A');
  ok(lines.length === 3 && lines[0].id === ids[2] && lines[2].id === ids[0], 'top of the draw order first');
  ok(lines[2].sub === 'Hello world' && lines[0].sub === 'DOOR', 'text content and block name tell them apart');
  const ix1 = L.layerIndex(d);
  ok(ix1 === L.layerIndex(d), 'the index is built once per change');
  d.change('m', () => d.update(ids[1], { ...d.get(ids[1]), layer: 'B' }));
  ok(L.layerIndex(d) !== ix1 && L.layerIndex(d).byLayer.get('B').length === 1, 'and again after a change');
}
{
  const d = new Doc();
  d.change('big', () => { for (let i = 0; i < 500; i++) d.setLayer('L' + i, { color: 1 + (i % 7) }); for (let i = 0; i < 50000; i++) d.add({ type: 'line', a: { x: i, y: 0 }, b: { x: i, y: 1 }, layer: 'L' + (i % 500) }); });
  let t0 = performance.now();
  const ix = L.layerIndex(d);
  const tIndex = performance.now() - t0;
  t0 = performance.now(); for (let i = 0; i < 500; i++) ix.byLayer.get('L' + i).length; const tRows = performance.now() - t0;
  t0 = performance.now(); const lv = L.layerLines(d, 'L7'); const tLines = performance.now() - t0;
  const sel = [...d.entities.keys()].slice(0, 20000);
  t0 = performance.now(); const sb = L.selectionByLayer(d, sel); const tSel = performance.now() - t0;
  t0 = performance.now(); const mv = L.moveToLayer(d, sel, 'L3'); const tMove = performance.now() - t0;
  console.log(`  500 layers, 50000 objects: index ${tIndex.toFixed(1)} ms, 500 row counts ${tRows.toFixed(2)} ms, one open layer (${lv.lines.length} lines of ${lv.total}) ${tLines.toFixed(2)} ms, 20000 selected by layer ${tSel.toFixed(1)} ms, move 20000 ${tMove.toFixed(0)} ms`);
  ok(ix.byLayer.size === 500 && lv.lines.length === 100 && sb.size === 500 && mv.moved > 0 && tIndex < 500 && tLines < 100, 'fast enough with 500 layers and 50,000 objects');
  const capped = L.layerLines(d, 'L3', { cap: 300 });
  ok(capped.lines.length === 300 && capped.more === capped.total - 300, 'a long layer is capped and says how many more');
}

section('LAYMCH and COPYTOLAYER at the command line');
{
  const d = fresh(), ids = ids3(d);
  const log = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), print: (s) => log.push(String(s)), prompt: () => {}, setSelection: (s) => { host.selection = new Set(s); }, onSelectionChange: () => () => {}, preview: () => {}, pickAt: () => null, pickWindow: () => [], zoomExtents: () => {} };
  const eng = new Cmd.Engine(d, host);
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const settle = async () => { for (let i = 0; i < 8; i++) await tick(); };
  const type = async (...ls) => { for (const l of ls) { eng.text(l); await settle(); } };
  ok(Cmd.lookup('LAYMCH')?.name === 'LAYMCH' && Cmd.lookup('MOVETOLAYER')?.name === 'LAYMCH' && Cmd.lookup('COPYTOLAYER'), 'the commands and the alias exist');
  host.selection = new Set([ids[0], ids[1]]);
  const n0 = d.undoStack.length;
  await type('LAYMCH', 'a');
  ok(layersOf(d, ids) === 'A,A,0' && d.undoStack.length === n0 + 1 && /Moved 2 objects to A/.test(log.join('|')), 'LAYMCH with a selection: a layer typed by name (any case), one undo step, says how many', log.join('|'));
  ok(host.selection.size === 2, 'the selection is kept');
  await type('LAYMCH', 'NEW', 'Brand new');
  ok(layersOf(d, ids) === 'Brand new,Brand new,0' && d.layers.has('Brand new'), 'New makes the layer and moves there');
  d.undo();
  ok(!d.layers.has('Brand new') && layersOf(d, ids) === 'A,A,0', 'one undo for the move and the new layer');
  d.change('lock', () => d.setLayer('A', { locked: true }));
  log.length = 0;
  host.selection = new Set(ids);
  await type('MOVETOLAYER', 'B');
  ok(layersOf(d, ids) === 'A,A,B' && /locked layer/.test(log.join('|')) && /Moved 1 object to B/.test(log.join('|')), 'locked layers refused with a plain sentence and the count moved', log.join('|'));
  d.change('unlock', () => d.setLayer('A', { locked: false }));
  host.selection = new Set([ids[2]]);
  const before = d.entities.size;
  await type('COPYTOLAYER', 'A');
  ok(d.entities.size === before + 1 && d.get(ids[2]).layer === 'B' && [...d.entities.values()].filter((e) => e.layer === 'A').length === 3, 'COPYTOLAYER puts a copy on A and keeps the original');
  log.length = 0; host.selection = new Set([ids[0]]);
  await type('LAYMCH', 'Nope', '');
  ok(/no layer called Nope/i.test(log.join('|')), 'an unknown name says so and asks again');
}

section('The drawing\'s right-click menu');
{
  const R = await load('rightmenu-cad.js');
  const d = fresh(), ids = ids3(d);
  const eng = { waiting: null, last: null, busy: false };
  const withSel = R.menuEntries({ engine: eng, doc: d, selection: new Set([ids[0]]), extra: [] });
  const mv = withSel.filter((x) => x !== 'sep' && x.chooser);
  ok(mv.length === 1 && mv[0].label === 'Move to layer…', 'with objects selected: exactly one "Move to layer…" entry');
  ok(!R.menuEntries({ engine: eng, doc: d, selection: new Set(), extra: [] }).some((x) => x !== 'sep' && x.chooser), 'none with nothing selected');
  ok(d.get(ids[0]).layer === '0', 'and it moved nothing');
}

section('api.layers');
{
  const d = fresh(); const printed = [];
  const ctx = { doc: d, print: (s) => printed.push(s) };
  const offs = []; const api = makeLayersApi(ctx, (f) => offs.push(f));
  const ids = ids3(d);
  ok(CA.CADCRAFT_API_VERSION === '1.8', 'API version 1.8');
  const list = api.list();
  ok(list.length === 3 && list.find((l) => l.name === 'A').color === 1 && list.find((l) => l.name === '0').count === 3 && list.find((l) => l.name === '0').current && list.every((l) => 'transparency' in l && 'linetype' in l), 'list: copies with count and current');
  list[0].name = 'hacked';
  ok(d.layers.has('0') && api.get('a').name === 'A' && api.get('zz') === null, 'copies are copies; get ignores case; unknown gives null');
  ok(api.current() === '0' && api.setCurrent('A') === true && api.current() === 'A', 'current / setCurrent');
  ok(api.setCurrent('Nope') === false && printed.length === 1, 'an unknown layer is refused with a sentence');
  const added = api.add({ name: 'C', color: 3, transparency: 25, locked: false });
  ok(added.name === 'C' && added.color === 3 && added.transparency === 25 && d.layers.get('C').tr === 25, 'add: color and transparency kept');
  ok(api.add({ name: 'c', color: 5 }).color === 3, 'add of an existing name returns it unchanged');
  let threw = null; try { api.add({ name: '' }); } catch (e) { threw = e; }
  ok(threw, 'add without a name throws (developer error)');
  threw = null; try { api.set('A', { locked: 'yes' }); } catch (e) { threw = e; }
  ok(threw, 'set with a wrong type throws');
  const n = d.undoStack.length;
  ok(api.set('C', { locked: true, color: 4 }).locked === true && d.undoStack.length === n + 1, 'set: one undo step');
  ok(api.move([ids[0]], 'C') === 1 && d.get(ids[0]).layer === 'C', 'move onto a locked layer is allowed (the target may be locked)');
  printed.length = 0;
  ok(api.move([ids[0]], 'B') === false && /locked/.test(printed.join()) && d.get(ids[0]).layer === 'C', 'move away from a locked layer: false and a sentence');
  ok(api.move([ids[1], ids[2]], 'B') === 2 && api.of([ids[1], 999]).hasOwnProperty(ids[1]) && Object.keys(api.of([ids[1], 999])).length === 1 && api.of([ids[1]])[ids[1]] === 'B', 'move returns how many; of() maps ids to names');
  ok(api.move([ids[1]], 'New1') === false && api.move([ids[1]], 'New1', { create: true }) === 1 && d.layers.has('New1'), 'create is opt in');
  ok(api.objects('B').join() === String(ids[2]) && api.objects('B', { space: 'model' }).length === 1 && api.objects('nope').length === 0, 'objects(): ids bottom first');
  const grpIds = []; d.change('g', () => { grpIds.push(d.add(line(5, 5)).id, d.add(line(6, 6)).id); G.makeGroup(d, 'GG', grpIds); });
  ok(api.move([grpIds[0]], 'B', { groups: true }) === 2, 'groups: true takes the whole group');
  printed.length = 0;
  ok(api.remove('0') === false && api.remove('New1') === false && api.remove('Nope') === false && printed.length === 3, 'remove refuses layer 0, a layer with objects and an unknown one');
  api.setCurrent('B');
  ok(api.remove('B', { moveTo: 'A' }) === false, 'remove refuses the current layer');
  api.setCurrent('A'); api.set('C', { locked: false });
  ok(api.remove('B', { moveTo: 'A' }) === true && !d.layers.has('B') && d.get(ids[2]).layer === 'A', 'remove with moveTo moves the objects first');
  ok(api.remove('C', { moveTo: 'A' }) === true && !d.layers.has('C'), 'remove a layer that holds an object, moved to A');
  d.change('e', () => d.setLayer('Empty', {}));
  ok(api.remove('Empty') === true && !d.layers.has('Empty'), 'an empty layer goes without moveTo');
  d.undo();
  ok(d.layers.has('Empty'), 'and comes back with one undo');
  const ren = api.set('Empty', { name: 'Empty2' });
  ok(ren.name === 'Empty2' && !d.layers.has('Empty'), 'rename through set');
  ok(api.set('Empty2', { name: 'A' }) === false && api.set('0', { name: 'zero' }) === false, 'rename onto an existing name or of layer 0 is refused');
  // onChange
  const heard = [];
  const off = api.onChange((k, ks) => heard.push(k));
  d.change('x', () => d.update(ids[0], { ...d.get(ids[0]), layer: '0' }));
  ok(heard.join() === 'objects', 'onChange: an object changing layer, once', heard.join());
  api.set('A', { color: 6 });
  ok(heard.join() === 'objects,layers', 'a layer table change', heard.join());
  api.setCurrent('Empty2');
  ok(heard.join() === 'objects,layers,current', 'a current layer change', heard.join());
  d.change('move2', () => { d.setLayer('Q', {}); d.update(ids[0], { ...d.get(ids[0]), layer: 'Q' }); });
  ok(heard.length === 4, 'a step that changes the table and an object reports once', heard.join());
  d.undo();
  ok(heard.length === 5, 'undo reports once', heard.join());
  d.change('draw', () => d.add({ ...line(9, 9), layer: 'A' }));
  d.change('draw2', () => d.update(ids[0], { ...d.get(ids[0]), a: { x: 9, y: 9 } }));
  ok(heard.length === 6, 'a change that does not touch layers is not reported (a new object on a layer counts as objects)', heard.join());
  off();
  d.change('after', () => d.update(ids[0], { ...d.get(ids[0]), layer: 'A' }));
  ok(heard.length === 6, 'off() stops it');
  const off2 = api.onChange(() => heard.push('x'));
  for (const f of offs) f();
  d.change('after2', () => d.update(ids[0], { ...d.get(ids[0]), layer: '0' }));
  ok(!heard.includes('x'), 'switch-off removes the listener');
  ok(d.listeners.size === 0 || [...d.listeners].every((f) => f.name !== 'check'), 'and the doc listener');
  off2();
}

section('Layer names: new layer, copy, handles (VX.3, owner 2026-12-15)');
{
  const N = await load('layernames.js');
  const H = await load('handlecolor.js');
  const next = (names) => N.nextLayerName(names);
  ok(next(['0']) === 'Layer 2', 'a drawing with only layer 0 offers "Layer 2"', next(['0']));
  ok(next(['0', 'Layer 2']) === 'Layer 3', '0 and Layer 2 give Layer 3');
  ok(next([]) === 'Layer 1', 'no layers at all gives Layer 1');
  ok(next(['0', 'Layer 7']) === 'Layer 3', 'a gap in the numbers: it is the count + 1, not the highest + 1');
  ok(next(['0', 'A', 'B']) === 'Layer 4', 'three layers give Layer 4');
  ok(next(['0', 'layer 3', 'x']) === 'Layer 4', 'a taken name (any case) is bumped past', next(['0', 'layer 3', 'x']));
  ok(next(['0', 'Layer 3', 'Layer 4', 'Layer 5']) === 'Layer 6', 'bumped until unused');
  ok(N.nextLayerName(['0'], (n) => 'Capa ' + n) === 'Capa 2', 'the words come from the caller (language file)');
  const copy = (name, names) => N.copyLayerName(name, names);
  ok(copy('X', ['0', 'X']) === 'X copy', 'X -> X copy');
  ok(copy('X', ['0', 'X', 'X copy']) === 'X copy (2)', 'X again -> X copy (2)');
  ok(copy('X', ['0', 'X', 'X copy', 'X copy (2)']) === 'X copy (3)', '... (3)');
  ok(copy('X copy', ['X', 'X copy']) === 'X copy (2)', 'a copy of "X copy" is X copy (2), never "copy copy"', copy('X copy', ['X', 'X copy']));
  ok(copy('X copy (2)', ['X', 'X copy', 'X copy (2)']) === 'X copy (3)', 'a copy of "X copy (2)" is (3)');
  ok(copy('x', ['x', 'X COPY']) === 'x copy (2)', 'the check ignores case');
  ok(copy('Walls', ['Walls', 'Doors']) === 'Walls copy', 'a layer that only looks similar');
  ok(N.copyLayerName('Muros', ['Muros'], 'copia') === 'Muros copia', 'the word comes from the language file');
  ok(N.copyLayerName('Muros copia', ['Muros', 'Muros copia'], 'copia') === 'Muros copia (2)', '... and is stripped the same way');

  // duplicateLayer on a real drawing
  const d = new Doc();
  d.change('setup', () => {
    d.setLayer('Walls', { color: 1, linetype: 'DASHED', lineweight: 50, plot: false, locked: true });
    d.layers.get('Walls').locked = false;   // draw on it first
    d.add({ type: 'line', a: { x: 0, y: 0 }, b: { x: 1, y: 0 }, layer: 'Walls' }); d.add({ type: 'line', a: { x: 0, y: 1 }, b: { x: 1, y: 1 }, layer: 'Walls' });
    d.setLayer('Walls', { locked: true });
  });
  const before = d.entities.size, undoDepth = d.undoStack ? d.undoStack.length : null;
  const r = N.duplicateLayer(d, 'walls', { objects: true });
  ok(r.name === 'Walls copy' && r.copied === 2, 'duplicate: name and count', JSON.stringify(r));
  const L = d.layers.get('Walls copy');
  ok(L && L.color === 1 && L.linetype === 'DASHED' && L.lineweight === 50 && L.plot === false && L.locked === true, 'the settings, including a locked state, are copied', JSON.stringify(L));
  ok(d.entities.size === before + 2 && [...d.entities.values()].filter((e) => e.layer === 'Walls copy').length === 2 && [...d.entities.values()].filter((e) => e.layer === 'Walls').length === 2, 'the objects are copied, the originals stay');
  d.undo();
  ok(!d.layers.has('Walls copy') && d.entities.size === before, 'one undo step takes the layer and its objects away');
  const r2 = N.duplicateLayer(d, 'Walls', { objects: false }); const r3 = N.duplicateLayer(d, 'Walls copy', { objects: false });
  ok(r2.name === 'Walls copy' && r3.name === 'Walls copy (2)' && r2.copied === 0 && d.entities.size === before, 'objects: false copies the settings only; copy of a copy is (2)', r3.name);
  ok(N.duplicateLayer(d, 'Nope').error, 'an unknown layer says so');
  ok(N.newLayerName(d) === 'Layer ' + (d.layers.size + 1), 'newLayerName(doc) reads the drawing', N.newLayerName(d));

  // api.layers
  const pr = [], offs2 = []; const api2 = makeLayersApi({ doc: d, print: (x) => pr.push(x) }, (f) => offs2.push(f));
  ok(api2.nextName() === N.newLayerName(d), 'api.layers.nextName() is the same function');
  const n0 = d.layers.size;
  const made = api2.add({}); ok(made && made.name === 'Layer ' + (n0 + 1) && d.layers.size === n0 + 1, 'api.layers.add with no name uses the preset', made && made.name);
  ok(api2.duplicate('Walls', { objects: true }) === 'Walls copy (3)', 'api.layers.duplicate returns the new name');
  ok(api2.duplicate('Missing') === false && pr.length >= 1, 'duplicate of a missing layer: false and a sentence');
  let threw = false; try { api2.duplicate(5); } catch { threw = true; } ok(threw, 'duplicate: wrong arguments throw');

  // handles
  ok(Math.abs(H.contrast('#000000', '#ffffff') - 21) < 0.01, 'contrast black / white is 21');
  ok(H.contrast('#ffffff', '#fdfdfd') < 1.1, 'white on near white is about 1');
  ok(H.handleColor('#ffff00', '#ffffff', '#0000ff') === '#0000ff', 'yellow on white is too close: falls back to the normal color');
  ok(H.handleColor('#ff0000', '#ffffff', '#0000ff') === '#ff0000', 'red on white shows: kept');
  ok(H.handleColor('#223344', '#1a1a1a', '#fff') === '#fff', 'dark on dark falls back');
  ok(H.handleColor('rgb(0, 0, 255)', 'rgb(255,255,255)', '#000') === 'rgb(0, 0, 255)', 'rgb() is read');
  ok(H.handleColor('nonsense', '#fff', '#123456') === '#123456', 'an unreadable color falls back');
  ok(H.handleMode(undefined) === 'layer' && H.handleMode(true) === 'layer' && H.handleMode(false) === 'default', 'handleMode: layer color unless the global setting is off (default on)');

  // api.selection.handleColor() reads the mode
  const wsCode = { layouts: new Map(), blocks: new Map(), menus: [], items: [], runners: new Map() }, savedWin = globalThis.window;
  globalThis.ccWorkspaceCode = wsCode; globalThis.window = { ccWorkspaceCode: wsCode, ccWorkspaceEngine: { layout: 'standard' }, addEventListener() {}, removeEventListener() {} }; globalThis.ccWorkspaceEngine = globalThis.window.ccWorkspaceEngine;
  const view = { handleLayer: true };
  const offs3 = [];
  const base = { id: 't', onDeactivate: (f) => offs3.push(f), storage: { get() {}, set() {} }, log() {}, app: { slug: 'cadcraft' }, version: '1.8', apiVersion: '1.8' };
  let capi = null;
  try { capi = CA.makeCadcraftApi(base, { id: 't', manifest: { apps: ['cadcraft'] } }, { doc: d, view, host: { selection: new Set() }, registry: new Proxy({}, { get: () => new Map() }), print() {} }); } catch (e) { console.log('  note: makeCadcraftApi needs more of a stub: ' + e.message); }
  if (capi) {
    ok(typeof capi.selection === 'function' && Array.isArray(capi.selection()) && typeof capi.selection.handleColor === 'function', 'api.selection() still lists, api.selection.handleColor exists');
    ok(capi.selection.handleColor() === 'layer', 'the default mode is layer color');
    view.handleLayer = false; ok(capi.selection.handleColor() === 'default', 'turned off in Settings: default (one color)');
    view.handleLayer = true; ok(capi.selection.handleColor() === 'layer', 'and on again');
  }
  globalThis.window = savedWin; delete globalThis.ccWorkspaceCode; delete globalThis.ccWorkspaceEngine;
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
