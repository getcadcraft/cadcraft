#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// Regression for #94. npm test -- --only test-cadcraft-dwg-lock.mjs
import assert from 'node:assert/strict';
// The issue has a downloadable DWG. Generate the same geometry in memory
// here so the fixture stays inspectable and the test needs no file access.
import { rememberDwg, saveSourceDwg } from '../public_html/assets/apps/cadcraft/dev/dwg-lock-save.js';
import { Doc } from '../public_html/assets/apps/cadcraft/dev/doc.js';
import { readDwg } from '../public_html/assets/apps/cadcraft/dev/dwg/read.js';
import { readContainer } from '../public_html/assets/apps/cadcraft/dev/dwg/container-read.js';
import { writeDwg } from '../public_html/assets/apps/cadcraft/dev/dwg/write.js';
import { importDwg } from '../public_html/assets/apps/cadcraft/dev/dwg-import.js';
import { saveDwg, saveDwgAsync } from '../public_html/assets/apps/cadcraft/dev/dwg-save.js';

const p = (x, y) => ({ x, y, z: 0 });
const line = (start, end) => ({ type: 'LINE', layer: '0', start, end });
const model = {
  version: 'AC1032', header: { INSUNITS: 4, MEASUREMENT: 1 },
  tables: { layers: [{ name: '0', color: { index: 7 } }, { name: 'Guides', color: { index: 3 } }] },
  blocks: [
    { name: '*Model_Space', entities: [
      line(p(0, 0), p(20, 0)),
      { type: 'LEADER', layer: 'Guides', vertices: [p(2, 0), p(4, -4), p(8, -4)], annotType: 3, pathType: 0 },
      // A stale measurement leaves the anonymous dimension graphic as the display fallback.
      { type: 'DIMENSION', dimType: 33, layer: 'Guides', block: '*D1', style: 'Standard',
        defPoint: p(20, 4), textMid: p(10, 5), xline1: p(0, 0), xline2: p(20, 0), measurement: 19 },
      { type: 'HATCH', layer: '0', solid: true, pattern: 'SOLID', loops: [
        { flags: 1, polyline: { closed: true, vertices: [p(12, -2), p(16, -2), p(16, -5), p(12, -5)] } },
      ] },
    ] },
    { name: '*Paper_Space', entities: [] },
    { name: '*D1', base: p(0, 0), entities: [
      line(p(0, 0), p(0, 4)), line(p(20, 0), p(20, 4)), line(p(0, 4), p(20, 4)),
      { type: 'TEXT', layer: '0', insert: p(10, 5), height: 1, value: '20' },
    ] },
  ],
};
const { bytes, report } = writeDwg(model, { version: 'AC1032', created: new Date(Date.UTC(2000, 0, 1)) });
assert.deepEqual(Object.keys(report.skipped || {}), []);

const opts = { version: '2018' };
function open(source) {
  const doc = new Doc();
  const drawing = importDwg(readDwg(source), { versionTag: 'AC1032' });
  doc.load({ ...drawing, meta: { ...drawing.meta, source: 'layer-lock.dwg' } });
  rememberDwg(doc, source);
  return doc;
}
const doc = open(bytes);
assert.deepEqual(saveDwg(doc, opts).bytes, bytes, 'no edits should retain the original bytes');
doc.setLayer('Guides', { locked: true });
const result = (await saveDwgAsync(doc, opts)).bytes;
const recordList = (b) => [...readDwg(b, { raw: true })._records.values()];
const records = recordList(result);
const shape = (r) => [r.handle, r.type];
assert.deepEqual(records.map(shape), recordList(bytes).map(shape));
for (const type of ['LEADER', 'DIMENSION_ALIGNED', 'HATCH']) {
  assert.equal(records.filter((r) => r.type === type).length, 1, type);
}
assert.equal(open(result).layers.get('Guides').locked, true);
assert.equal(open(bytes).layers.get('Guides').locked, false);
const sections = readContainer(bytes).sections;
const saved = readContainer(result);
assert.deepEqual(saved.notes, []);
assert.deepEqual(Object.keys(saved.sections).sort(), Object.keys(sections).sort());
for (const [name, data] of Object.entries(sections)) {
  if (name !== 'AcDb:AcDbObjects') assert.deepEqual(saved.sections[name], data, name);
}
const unlocked = open(result);
unlocked.setLayer('Guides', { locked: false });
assert.deepEqual(readContainer(saveDwg(unlocked, opts).bytes).sections, sections);
doc.undo();
assert.deepEqual(saveDwg(doc, opts).bytes, bytes);
doc.redo();
assert.deepEqual(saveDwg(doc, opts).bytes, result);
assert.equal(readContainer(saveDwg(doc, { version: '2013' }).bytes).version, 'AC1027');
doc.setLayer('0', { on: false });
const mixed = open(saveDwg(doc, opts).bytes);
assert.equal(mixed.layers.get('Guides').locked, true);
assert.equal(mixed.layers.get('0').on, false, 'mixed edits must go through the normal writer');

const edited = open(bytes);
edited.change('Add a line', () => edited.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 42, y2: 17 }));
edited.setLayer('Guides', { locked: true });
const reopened = open(saveDwg(edited, opts).bytes);
assert.ok(reopened.all().some((e) => e.type === 'line' && e.x2 === 42 && e.y2 === 17));
assert.equal(reopened.layers.get('Guides').locked, true);
edited.undoStack.length = 0;
assert.equal(saveSourceDwg(edited), null);
const settings = open(bytes);
settings.meta.lwdisplay = settings.meta.lwdisplay ? 0 : 1;
assert.equal(saveSourceDwg(settings), null);
const touched = open(bytes);
touched.touch();
assert.equal(saveSourceDwg(touched), null);
// a setting changed with no undo step (no new version) must reach the file: the ordinary writer
for (const [what, change] of Object.entries({
  color: (d) => { d.current.color = 1; }, linetype: (d) => { d.current.linetype = 'HIDDEN'; }, lineweight: (d) => { d.current.lineweight = 0.5; },
  textHeight: (d) => { d.current.textHeight = 99; }, textStyle: (d) => { d.current.textStyle = 'NOTES'; },
  ucs: (d) => { d.ucs = { x: 1, y: 2, ang: 0 }; }, namedUcs: (d) => { d.ucsNamed.push({ name: 'A', x: 1, y: 2, ang: 0 }); },
})) { const d = open(bytes); change(d); assert.equal(saveSourceDwg(d), null, what); }
// what a save itself notes about the drawing's file does not end the preservation
const again = open(bytes);
Object.assign(again.meta, { savedFile: 'layer-lock.dwg', saveFormat: 'dwg', dwgVersion: '2018', hostFile: 'h1' });
assert.deepEqual(saveDwg(again, opts).bytes, bytes, 'a second save keeps the source bytes');
const other = open(result);
const first = open(bytes);
first.swapContent(other);
assert.deepEqual(saveDwg(first, opts).bytes, result);
assert.deepEqual(saveDwg(other, opts).bytes, bytes);
console.log('DWG record preservation, locks, undo/redo, versions, mixed edits, settings and tab changes passed');
