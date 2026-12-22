/* SPDX-License-Identifier: Apache-2.0 */
// A fresh clipboard instance exercises storage validation without the in-memory fallback.
import assert from 'node:assert/strict';
import { Doc } from '../public_html/assets/apps/cadcraft/dev/doc.js';
import { Clipboard, makeClip, pasteClip, readClip } from '../public_html/assets/apps/cadcraft/dev/clipboard.js';
import { blockToolFromRef, exportSet, readSet } from '../public_html/assets/apps/cadcraft/dev/toolpalettes.js';
import { wblockDoc } from '../public_html/assets/apps/cadcraft/dev/wblock.js';
import { readDwg } from '../public_html/assets/apps/cadcraft/dev/dwg/read.js';
import { saveDwg } from '../public_html/assets/apps/cadcraft/dev/dwg-save.js';

const data = [[1, 'survey'], [90, -7], [40, 1.25], [160, 42], [310, '01AF'], [10, { x: 1, y: 2, z: 3 }]];
const point = { type: 'point', x: 4, y: 2, layer: '0', _dwgXrecords: {
  hardOwner: 1, cloning: 1, records: [{ name: 'TEST', data, cloning: 1 }],
} };
const doc = new Doc();
doc.load({ entities: [point, { type: 'insert', block: 'B', x: 0, y: 0, sx: 1, sy: 1, rot: 0, layer: '0' }],
  blocks: [{ name: 'B', base: { x: 0, y: 0 }, entities: [structuredClone(point)] }] });
const ids = new Set(doc.model.keys());
const clip = makeClip(doc, ids, { cut: true, base: { x: 0, y: 0 } });
const store = new Map();
const storage = { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
assert.equal(new Clipboard(storage).put(clip).shared, true);
const shared = new Clipboard(storage).get().clip;
assert.deepEqual(shared.entities[0]._dwgXrecords.records[0].data, data);
doc.change('CUTCLIP', () => { for (const id of ids) doc.remove(id); });
assert.equal(doc.model.size, 0);
doc.undo();

function check(target, count) {
  const db = readDwg(saveDwg(target, { version: 'AC1032' }).bytes);
  const points = db.blocks.flatMap(b => b.entities.filter(e => e.type === 'POINT'));
  const objects = new Map(db.objects.map(o => [o.handle, o]));
  assert.equal(points.length, count);
  for (const p of points) {
    const dict = objects.get(p.extDict);
    assert.equal(dict.owner, p.handle);
    const record = objects.get(dict.entries.TEST);
    assert.equal(record.owner, dict.handle);
    assert.deepEqual(record.data, data);
  }
}
function paste(c) {
  const out = new Doc();
  out.change('Paste', () => pasteClip(out, c, 2, 3));
  return out;
}
const first = paste(shared);
check(first, 2);
first.blocks.get('B').entities[0]._dwgXrecords.records[0].data[0][1] = 'edited';
check(paste(shared), 2);
check(paste(clip), 2);
check(wblockDoc(doc, { ids }).doc, 2);
check(wblockDoc(doc, { whole: true }).doc, 2);
check(wblockDoc(doc, { block: 'B' }).doc, 1);

// Reject the entire transfer on bad records, including those hidden in a block.
for (const pair of [[330, 'A'], [1005, 'F'], [310, 'A'], [160, '9223372036854775808'], [90, 1.5], [290, 2], [1, {}]]) {
  const bad = structuredClone(clip);
  bad.blocks[0].entities[0]._dwgXrecords.records[0].data.push(pair);
  assert.ok(readClip(JSON.stringify(bad)).error);
}
const other = structuredClone(clip);
other.entities[0]._private = true;
assert.ok(readClip(other).error);
const big = structuredClone(clip);
big.entities[0]._dwgXrecords.records[0].data.push([1, 'x'.repeat(65537)]);
const local = new Clipboard(storage);
assert.equal(local.put(big).shared, false);
assert.equal(local.get().clip, big);
assert.equal(store.size, 0);

// A palette file is reusable outside the drawing. Keep the geometry only.
const tool = blockToolFromRef(doc, [...doc.model.values()].find(e => e.type === 'insert')).tool;
const text = exportSet({ tabs: [{ id: 'tab', name: 'Tools', tools: [tool] }] });
assert.ok(!text.includes('_dwgXrecords'));
assert.equal(readSet(text).tabs[0].tools[0].def.blocks[0].entities[0].type, 'point');
check(doc, 2);

// A denied write and cleanup must not resurrect an older cut in the same millisecond.
let stale = structuredClone(clip);
stale.id = 'earlier';
stale.entities[0]._dwgXrecords.records[0].data[0][1] = 'old';
const denied = new Clipboard({
  getItem: () => JSON.stringify(stale),
  setItem() { throw Error('quota'); },
  removeItem() { throw Error('denied'); },
});
assert.equal(denied.put(clip).shared, false);
assert.equal(denied.get().clip, clip);
stale.time++;
assert.equal(denied.get().clip.id, stale.id);

// A missing block cannot be included. Cutting must leave the selection intact.
doc.blocks.delete('B');
assert.equal(makeClip(doc, ids, { cut: true }), null);
assert.equal(doc.model.size, 2);
console.log('XRECORD clipboard, validation, isolated block copies and WBLOCK OK');
