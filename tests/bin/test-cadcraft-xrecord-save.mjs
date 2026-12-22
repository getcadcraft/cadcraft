// Exercise the editable document path, not just the codec's read/write loop.
import assert from 'node:assert/strict';
import { Doc } from '../public_html/assets/apps/cadcraft/dev/doc.js';
import { importDwg } from '../public_html/assets/apps/cadcraft/dev/dwg-import.js';
import { saveDwg } from '../public_html/assets/apps/cadcraft/dev/dwg-save.js';
import { readDwg } from '../public_html/assets/apps/cadcraft/dev/dwg/read.js';
import { writeDwg } from '../public_html/assets/apps/cadcraft/dev/dwg/write.js';

function open(db, version) {
  const doc = new Doc();
  doc.load(importDwg(db, { versionTag: version }));
  return doc;
}

const data = [[160, 42], [1, 'survey'], [90, -7], [160, 0], [40, 1.25]];
function check(db, positions) {
  const points = db.blocks.find(b => b.name === '*Model_Space').entities.filter(e => e.type === 'POINT');
  assert.deepEqual(points.map(p => p.position.x).sort((a, b) => a - b), positions);
  const byId = new Map(db.objects.map(o => [o.handle, o]));
  assert.equal(new Set(points.map(p => p.extDict)).size, points.length);
  for (const point of points) {
    const d = byId.get(point.extDict);
    assert.equal(d?.type, 'DICTIONARY');
    assert.equal(d.owner, point.handle);
    const rec = byId.get(d.entries.TEST);
    assert.equal(rec.owner, d.handle);
    assert.deepEqual(d.reactors, [point.handle]);
    assert.deepEqual(rec.reactors, [d.handle]);
    assert.deepEqual(rec.data, data);
    assert.deepEqual(byId.get(d.entries.SECOND).data, [[1, 'other']]);
  }
  assert.equal(db.objects.filter(o => o.type === 'XRECORD' && o.data?.[0]?.[0] === 160).length, positions.length);
}

for (const version of ['AC1015', 'AC1018', 'AC1021', 'AC1024', 'AC1027', 'AC1032']) {
  const point = { type: 'POINT', handle: 'A01', layer: '0', extDict: 'A02', position: { x: 1, y: 2, z: 0 } };
  const model = {
    version, header: { INSUNITS: 6 }, tables: { layers: [{ name: '0', color: { index: 7 } }] },
    blocks: [{ name: '*Model_Space', entities: [point] }, { name: '*Paper_Space', entities: [] }],
    objects: [
      { type: 'DICTIONARY', handle: 'A02', owner: 'A01', reactors: ['A01'], hardOwner: true, entries: { TEST: 'A03', SECOND: 'A04' } },
      { type: 'XRECORD', handle: 'A03', owner: 'A02', reactors: ['A02'], data: structuredClone(data) },
      { type: 'XRECORD', handle: 'A04', owner: 'A02', data: [[1, 'other']] },
    ],
  };
  const input = readDwg(writeDwg(model, { version }).bytes);
  check(input, [1]);
  const doc = open(input, version);
  const save = () => readDwg(saveDwg(doc, { version }).bytes);
  check(save(), [1]);
  const original = [...doc.model.values()][0];
  doc.change('Move and duplicate', () => {
    doc.update(original.id, { ...original, x: 3 });
    doc.add({ ...original, x: 8 });
  });
  // Separate output handles alone do not guarantee isolation in the editable model.
  const duplicate = [...doc.model.values()].find(e => e.id !== original.id);
  const values = e => e._dwgXrecords.records.find(r => r.name === 'TEST').data;
  assert.notEqual(values(duplicate)[0], values(original)[0]);
  const copied = save();
  check(copied, [3, 8]);
  check(readDwg(saveDwg(open(copied, version), { version }).bytes), [3, 8]);
  doc.change('Remove original', () => doc.remove(original.id));
  check(save(), [8]);
  doc.undo();
  check(save(), [3, 8]);
  doc.redo();
  check(save(), [8]);
  // An incomplete prefix must not replace a full record. Keep the valid sibling.
  const partial = structuredClone(input);
  const test = partial.objects.find(o => o.type === 'XRECORD' && o.data?.[0]?.[0] === 160);
  test.incompleteData = true;
  const filtered = readDwg(saveDwg(open(partial, version), { version }).bytes);
  const pointOut = filtered.blocks.find(b => b.name === '*Model_Space').entities.find(e => e.type === 'POINT');
  const dictionary = filtered.objects.find(o => o.handle === pointOut.extDict);
  assert.deepEqual(Object.keys(dictionary.entries), ['SECOND']);
  console.log(version, 'entity XRECORD save, edit, copy, reopen, delete and undo/redo OK');
}
