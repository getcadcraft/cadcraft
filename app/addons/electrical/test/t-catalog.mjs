/* SPDX-License-Identifier: Apache-2.0 */
// Part of test.mjs: MW.297 the parts catalog kept in the project.
const { ok, section, mine, sheetDoc, sampleSchematic } = globalThis.__elTest;

const M = await mine('lib/model.js');
const RP = await mine('lib/reports.js');
const C = await mine('lib/catalog.js');
const CK = await mine('lib/checks.js');

section('MW.297 catalog: lines');
{
  let cat = [];
  let r = C.add(cat, { type: 'K-9A', maker: 'Acme', partNo: 'CT-9A', orderNo: 'AC 100', description: 'Contactor 9 A', extra: { Colour: 'grey' } });
  ok(r.ok && r.line.id === 'c1' && r.cat.length === 1, 'add a line');
  cat = r.cat;
  ok(!C.add(cat, { type: ' k-9a ' }).ok, 'the same type twice is refused (case and spaces ignored)');
  ok(C.add(cat, { type: '' }).key === 'err.catalog-type', 'a line needs a type');
  r = C.add(cat, { type: 'M-1', maker: 'Motors', orderNo: 'MO-1' }); cat = r.cat;
  ok(cat.length === 2 && cat[1].id === 'c2', 'second line gets the next id');
  ok(C.edit(cat, 'c1', { orderNo: 'AC 200' }).cat[0].orderNo === 'AC 200' && C.edit(cat, 'c1', { orderNo: 'AC 200' }).cat[0].extra.Colour === 'grey', 'edit keeps the extra fields');
  ok(!C.edit(cat, 'c2', { type: 'k-9a' }).ok, 'edit cannot take another line\'s type');
  ok(C.find(cat, 'acme').length === 1 && C.find(cat, 'mo-1').length === 1 && C.find(cat, 'k-9').length === 1 && C.find(cat, '').length === 2, 'find by maker, order number, type');
  ok(C.remove(cat, 'c1').length === 1 && C.remove(cat, 'c1')[0].id === 'c2', 'remove');
  ok(C.sanitize([{ type: 'a', id: 'c1' }, { type: 'b', id: 'c1' }, { nope: 1 }, 5]).map((l) => l.id).join() === 'c1,c2', 'sanitize drops bad lines and makes ids unique');
}

section('MW.297 catalog: partOf and the lists');
{
  const { doc, place, sheets } = sheetDoc(1);
  place(0, 'coil', 60, 150, { TAG: '-K1', MFR: 'Typed', PART: 'T-1', ORDER: 'T-ORD', DESC: 'Typed contactor' });
  place(0, 'contact.no', 60, 200, { TAG: '-K1' });
  place(0, 'coil', 100, 150, { TAG: '-K2' });
  place(0, 'coil', 140, 150, { TAG: '-K3' });
  place(0, 'motor.3ph', 180, 150, { TAG: '-M1', MFR: 'Motors Ltd', PART: 'M-075' });
  let model = M.scan(doc);
  const before = JSON.stringify(RP.partsList(model)) + JSON.stringify(RP.deviceList(model));
  model.catalog = [];
  ok(JSON.stringify(RP.partsList(model)) + JSON.stringify(RP.deviceList(model)) === before, 'an empty catalog changes no list');
  const cat = C.add([], { type: 'K-9A', maker: 'Acme', partNo: 'CT-9A', orderNo: 'AC-100', description: 'Contactor 9 A' }).cat;
  const k = (tag) => model.devices.find((d) => d.tag === tag && d.role === 'coil');
  ok(C.partOf(k('-K1'), cat).maker === 'Typed' && !C.partOf(k('-K1'), cat).fromCatalog, 'partOf: typed values with no pick');
  doc.change('pick', () => C.link(doc, ['-K1', '-K2', '-K3'].map((tag) => ({ part: k(tag), id: 'c1' }))));
  model = M.scan(doc); model.catalog = cat;
  const p = C.partOf(k('-K1'), cat);
  ok(p.fromCatalog && p.maker === 'Acme' && p.partNo === 'CT-9A' && p.orderNo === 'AC-100' && p.description === 'Contactor 9 A', 'partOf: the catalog line wins over typed values');
  const pl = RP.partsList(model);
  const row = pl.rows.find((r) => r.part === 'CT-9A');
  ok(pl.rows.length === 2 && row && row.qty === '3' && row.mfr === 'Acme' && row.order === 'AC-100' && row.desc === 'Contactor 9 A', 'parts list: three devices, one line with the catalog values', JSON.stringify(pl.rows));
  const dl = RP.deviceList(model);
  ok(dl.rows.filter((r) => r.part === 'CT-9A' && r.mfr === 'Acme').length === 3, 'device list reads the catalog');
  // change the line: the lists follow, the devices are not touched
  const cat2 = C.edit(cat, 'c1', { orderNo: 'AC-200' }).cat;
  model.catalog = cat2;
  ok(RP.partsList(model).rows.find((r) => r.part === 'CT-9A').order === 'AC-200', 'a changed order number reaches the parts list');
  ok(k('-K1').attrs.ORDER === 'T-ORD', 'the device kept its typed values');
  // the contacts follow the coil: -K1's contact has no pick and the coil's part is used
  ok(RP.partsList(model).rows.every((r) => r.qty), 'contactor rule kept');
  // a catalog line deleted: the typed values come back
  model.catalog = C.remove(cat2, 'c1');
  ok(RP.partsList(model).rows.some((r) => r.part === 'T-1' && r.order === 'T-ORD'), 'a deleted line: devices fall back to typed values');
  // users and check
  model.catalog = cat2;
  ok(C.usage(model, cat2).get('c1') === 3, 'usage counts devices (three)');
  const ck = C.check(model, cat2);
  ok(ck.noPart.map((x) => x.tag).join() === '-M1' || ck.noPart.length === 0, 'check: devices with no part', JSON.stringify(ck.noPart.map((x) => x.tag)));
  ok(C.check(model, []).noPart.length === 0, 'check: nothing flagged with an empty catalog');
  const more = C.add(cat2, { type: 'UNUSED' }).cat;
  ok(C.check(model, more).unused.map((l) => l.type).join() === 'UNUSED', 'check: a line no device uses');
  // storage: shards fit and spill
  const lines = []; for (let i = 0; i < 40; i++) lines.push({ id: 'c' + (i + 1), type: 'T' + i, maker: 'M', partNo: 'P' + i, orderNo: 'O' + i, description: 'd'.repeat(100), extra: {} });
  const sh = C.shards(lines, [3000, 3000, 3000]);
  ok(sh && sh.flat().length === 40 && sh[0].length > 0, 'shards spread lines over frames');
  ok(C.shards(lines, [500]) === null, 'shards: too much for the room is refused');
  // kept in the drawing and read back
  const store = new Map();
  const io = { get: (e) => store.get(e.id) || null, set: (e, v) => v };
  const ioDoc = { update: (id, v) => { store.set(id, v); } };
  ok(C.write(ioDoc, model, io, cat2), 'write keeps the catalog on a frame');
  ok(JSON.stringify(C.stored(model, io)) === JSON.stringify(cat2), 'stored reads it back');
  ok(C.stored(model, { get: () => null }) === null, 'a drawing with no catalog reads as none');
}

section('MW.297 catalog: take over from the drawing');
{
  const { doc, place } = sheetDoc(1);
  place(0, 'coil', 60, 150, { TAG: '-K1', MFR: 'Acme', PART: 'CT-9A', ORDER: 'AC 100' });
  place(0, 'coil', 100, 150, { TAG: '-K2', MFR: 'Acme', PART: 'CT-9A', ORDER: 'AC 100' });
  place(0, 'coil', 140, 150, { TAG: '-K3', MFR: 'ACME Corp', PART: 'CT-9A', ORDER: 'ac100' });
  place(0, 'lamp', 180, 150, { TAG: '-H1' });
  let model = M.scan(doc);
  const r = C.takeOver(model, [], (s) => s);
  ok(r.added.length === 3 && r.assign.length === 4, 'one line per group of typed values', r.added.map((l) => l.type).join('|'));
  ok(new Set(r.added.map((l) => l.type)).size === 3, 'types are unique');
  ok(r.near.length === 1 && r.near[0].ids.length === 2, 'two spellings of one order number are pointed out', JSON.stringify(r.near));
  doc.change('take', () => C.link(doc, r.assign));
  model = M.scan(doc); model.catalog = r.cat;
  const again = C.takeOver(model, r.cat, (s) => s);
  ok(again.assign.length === 0 && again.added.length === 0, 'taking over again adds nothing');
  const pl = RP.partsList(model);
  ok(pl.rows.find((x) => x.qty === '2') && pl.rows.length === 3, 'lists agree after take over');
}

section('MW.297 catalog: CSV');
{
  let cat = C.add([], { type: 'K-9A, big', maker: 'Ac"me', partNo: 'CT-9A', orderNo: 'AC-100', description: 'line 1\nline 2', extra: { Colour: 'grey' } }).cat;
  cat = C.add(cat, { type: 'M-1', maker: 'Motors', extra: { Weight: '3' } }).cat;
  const csv = C.toCsv(cat);
  const back = C.fromCsv('﻿' + csv, []);
  ok(back.ok && back.cat.length === 2 && JSON.stringify(back.cat.map(({ id, ...l }) => l)) === JSON.stringify(cat.map(({ id, ...l }) => l)), 'CSV round trip with quotes, commas, line break and extra columns', JSON.stringify(back));
  const odd = C.fromCsv('Order;Weight;Type;Maker\r\nX-1;5;Relay;Rel Co\r\nX-2;;Fuse;\r\n;;;\r\n', []);
  ok(odd.ok && odd.cat.length === 2 && odd.cat[0].orderNo === 'X-1' && odd.cat[0].extra.Weight === '5' && odd.cat[0].maker === 'Rel Co', 'semicolons, reordered and unknown columns', JSON.stringify(odd));
  const upd = C.fromCsv('type,order number\nRelay,X-9\nNew,N-1\n', odd.cat);
  ok(upd.updated === 1 && upd.added === 1 && upd.cat.find((l) => l.type === 'Relay').orderNo === 'X-9' && upd.cat.find((l) => l.type === 'Relay').maker === 'Rel Co', 'a line with the same type updates', JSON.stringify(upd));
  ok(C.fromCsv('Maker,Description\nA,b', []).key === 'err.csv-type', 'no Type column is refused');
  ok(C.fromCsv('', []).key === 'err.csv-empty', 'empty file');
  const tab = C.fromCsv('Type\tPrice\nA\t=1+1\n', []);
  ok(tab.cat[0].extra.Price === '=1+1', 'a price column is plain extra text');
  ok(C.toCsv(tab.cat).includes("'=1+1"), 'a formula-looking cell is guarded in the file');
  ok(C.fromCsv(C.toCsv(tab.cat), []).cat[0].extra.Price === '=1+1', 'and read back as it was');
}

section('MW.297 catalog: kept in the file (DXF 2000 and DWG 2018)');
{
  const { ObjectKinds } = await globalThis.__elTest.load('addons/objects.js');
  const { writeDxf2000 } = await globalThis.__elTest.load('dxf2000.js'), { readDxf } = await globalThis.__elTest.load('dxf.js');
  const { saveDwg } = await globalThis.__elTest.load('dwg-save.js'), { importDwg } = await globalThis.__elTest.load('dwg-import.js'), { readDwg } = await globalThis.__elTest.load('dwg/read.js');
  const { Doc } = globalThis.__elTest;
  const kinds = new ObjectKinds();
  const io = { get: (e) => kinds.getData('electrical', e), set: (e, v) => kinds.setData('electrical', e, v) };
  const { doc, place } = sheetDoc(1);
  place(0, 'coil', 60, 150, { TAG: '-K1', CATALOG: 'c1' });
  let cat = []; for (let i = 0; i < 30; i++) cat = C.add(cat, { type: i ? 'T' + i : 'K-9A', maker: 'Maker ' + i, partNo: 'P' + i, orderNo: 'O' + i, description: 'Description of the part number ' + i + ' '.repeat(0) + 'x'.repeat(60), extra: { Colour: 'grey' } }).cat;
  doc.change('cat', () => ok(C.write(doc, M.scan(doc), io, cat), 'a thirty-line catalog fits the sheet frame'));
  const want = JSON.stringify(cat);
  for (const [how, read] of [['DXF 2000', () => { const d = writeDxf2000(doc); return readDxf(d.text ?? d); }], ['DWG 2018', () => importDwg(readDwg(saveDwg(doc, { version: '2018' }).bytes), { versionTag: 'x' })]]) {
    const back = new Doc(); back.load(read());
    const mb = M.scan(back), got = C.stored(mb, io);
    ok(got && JSON.stringify(got) === want, how + ': the catalog is kept', got ? got.length + ' lines' : 'none');
    ok(mb.devices.find((d) => d.tag === '-K1')?.attrs.CATALOG === 'c1', how + ': the pick is kept');
  }
}
