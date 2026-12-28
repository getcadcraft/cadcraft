/* SPDX-License-Identifier: Apache-2.0 */
/** s-3255: another program's DIMASSOC objects go from a DWG that was opened into the DWG that is saved (dwg-assoc.js). The sample
 *  drawings have 8: one belongs to a two-line angular dimension that opens as a block, one names an object the file has not got. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEV = path.join(REPO, 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(DEV, f)).href);
const { readDwg } = await load('dwg/read.js');
const { importDwg } = await load('dwg-import.js');
const { saveDwg } = await load('dwg-save.js');
const { Doc } = await load('doc.js');
let pass = 0, fail = 0;
const ok = (c, m, d = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (d ? ' - ' + d : '')); } };

const SAMPLES = path.resolve(REPO, '../testfiles/dwg-samples');
if (!fs.existsSync(SAMPLES)) { console.log('no sample files here: skipped'); process.exit(0); }
const open = (bytes) => { const doc = new Doc(); doc.load(importDwg(readDwg(bytes), { versionTag: 'x' })); return doc; };
const said = (x) => /assoc\.dropped|no longer tied/.test(x);
const flat = (db) => { const m = new Map(); const walk = (o) => { if (!o) return; if (Array.isArray(o)) o.forEach(walk); else if (o.type && o.handle) m.set(o.handle, o); else if (typeof o === 'object') Object.values(o).forEach(walk); }; walk(db.entities); walk(db.blocks); return m; };
/** How many associations are whole: class, dictionary on a dimension, every reference an entity that names it as a reactor. */
function count(db) {
  const objs = new Map(db.objects.map((o) => [o.handle, o])), ents = flat(db);
  let all = 0, whole = 0;
  for (const a of db.objects.filter((o) => o.type === 'DIMASSOC')) {
    all++;
    const dict = objs.get(a.owner), dim = ents.get(dict?.owner);
    const refs = [...new Set((a.raw?.h || []).map(([, h]) => h))];
    if (dim && /DIMENSION/.test(dim.type) && dim.extDict === dict.handle && refs.length >= 1 && refs.every((h) => ents.get(h)?.reactors?.includes(a.handle))) whole++;
  }
  return { all, whole };
}

for (const [file, v] of [['example_2018.dwg', '2018'], ['example_2018.dwg', '2013'], ['example_2000.dwg', '2000'], ['example_2004.dwg', '2004'], ['example_2007.dwg', '2007']]) {
  const bytes = new Uint8Array(fs.readFileSync(path.join(SAMPLES, file)));
  const before = count(readDwg(bytes));
  const doc = open(bytes);
  const out = saveDwg(doc, { version: v });
  const after = count(readDwg(out.bytes));
  ok(before.all > 0 && after.all === 6 && after.whole === 6, `${file} → DWG ${v}: ${after.whole}/${after.all} whole (opened ${before.whole}/${before.all})`, JSON.stringify(out.report.notes.filter((n) => /tied/.test(n))));
  const twice = count(readDwg(saveDwg(open(out.bytes), { version: v }).bytes));
  ok(twice.whole === 6, `${file} → DWG ${v}: still whole after a second open and save`, JSON.stringify(twice));
}
{
  const bytes = new Uint8Array(fs.readFileSync(path.join(SAMPLES, 'example_2018.dwg')));
  const doc = open(bytes);
  const d = [...doc.model.values()].find((e) => e._assocDwg);
  doc.change('move', () => { doc.update ? doc.update(d.id, { ...d, ox: 1 }) : doc.model.set(d.id, { ...d, ox: 1 }); });
  const out = saveDwg(doc, { version: '2018' });
  const n = count(readDwg(out.bytes));
  ok(n.all === 5 && n.whole === 5 && out.report.notes.some(said), 'a changed dimension loses its own association, and the report says so', JSON.stringify(n));
  const other = saveDwg(open(bytes), { version: '2000' });
  ok(count(readDwg(other.bytes)).all === 0 && other.report.notes.some(said), 'another DWG version: none written, and said');
}
console.log(`\ntest-cadcraft-dimassoc: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
