#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-library-folder.mjs — a folder of downloaded files as a source of the Library panel (libfolder.js): which files of a folder it
 * lists, how they are found, and what one downloaded drawing gives. Then the block of an item from a file (libplace.js): two files whose items
 * have the same name keep a block each.
 *
 *   node bin/test-cadcraft-library-folder.mjs
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const F = await load('libfolder.js'), Li = await load('libitem.js'), Pl = await load('libplace.js'), { Doc } = await load('doc.js'), { readDxfModel } = await load('dxf-model.js');

let pass = 0, fail = 0;
const ok = (c, m, more = '') => { if (c) pass++; else { fail++; console.error('  FAIL ' + m + (more !== '' ? ' (' + more + ')' : '')); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' instead of ' + JSON.stringify(b));

// ---- the files of a folder ----
{
  const { files, other } = F.folderFiles(['Ovens/OV-10.dwg', 'Ovens/OV-9.dwg', 'Ovens/OV-9.pdf', 'Ice/KM 500_P.DXF', 'Ice/KM 500.rfa', 'readme.txt', 'table.csv', 'Ice/.hidden.dwg', 'Ice/~$x.dwg', 'item.json', 'deep/er/sink.glb']);
  eq(files.map((f) => f.path), ['item.json', 'table.csv', 'deep/er/sink.glb', 'Ice/KM 500_P.DXF', 'Ovens/OV-9.dwg', 'Ovens/OV-10.dwg'], 'the files items can be made from, by folder and name (9 before 10)');
  eq(other, 5, 'the others are counted');
  eq([files[3].name, files[3].sub, files[3].ext, files[0].sub], ['KM 500_P', 'Ice', 'dxf', ''], 'name, folder and kind');
  eq(F.folderFind(files, 'ice km').map((f) => f.name), ['KM 500_P'], 'found by folder and name, every word');
  Object.assign(files[4], { maker: 'Example Ranges', model: 'R-36' });
  eq(F.folderFind(files, 'example r-36').map((f) => f.name), ['OV-9'], 'found by maker and model once it was read');
  eq([F.folderFind(files, '  ').length, F.folderFind(files, 'nothing').length], [6, 0], 'no words: all; a word nothing has: none');
  eq(F.folderFiles([]), { files: [], other: 0 }, 'an empty folder');
}

// ---- one downloaded drawing ----
const g = (...a) => a.map(String).join('\n') + '\n';
const sec = (n, body) => g(0, 'SECTION', 2, n) + body + g(0, 'ENDSEC');
const line = (x1, y1, x2, y2) => g(0, 'LINE', 8, '0', 10, x1, 20, y1, 11, x2, 21, y2);
const rect = (w, d) => line(0, 0, w, 0) + line(w, 0, w, d) + line(w, d, 0, d) + line(0, d, 0, 0);
const attdef = (tag, v) => g(0, 'ATTDEF', 8, '0', 10, 0, 20, 0, 40, 1, 1, v, 2, tag, 3, tag, 70, 1);
const attrib = (tag, v) => g(0, 'ATTRIB', 8, '0', 10, 0, 20, 0, 40, 1, 1, v, 2, tag, 70, 1);
const insert = (b, x, y, at = '') => g(0, 'INSERT', 8, '0', ...(at ? [66, 1] : []), 2, b, 10, x, 20, y) + at + (at ? g(0, 'SEQEND', 8, '0') : '');
const block = (n, body) => g(0, 'BLOCK', 8, '0', 2, n, 70, 0, 10, 0, 20, 0) + body + g(0, 'ENDBLK', 8, '0');
const dxf = ({ units = 1, base = null, blocks = '', ents = '' }) => readDxfModel(sec('HEADER', g(9, '$ACADVER', 1, 'AC1015', ...(units ? [9, '$INSUNITS', 70, units] : [])) + (base ? g(9, '$INSBASE', 10, base[0], 20, base[1], 30, 0) : '')) + sec('BLOCKS', blocks) + sec('ENTITIES', ents) + g(0, 'EOF'));
const box = (it) => { const b = Li.planBounds(it.plan); return [b.minX, b.minY, b.maxX, b.maxY].map((v) => Math.round(v * 10) / 10); };

{
  const r = F.itemsFromDownload(dxf({ ents: rect(30, 24) + attdef('KCL-MFR', 'Example Ice') + attdef('KCL-MODEL', 'KM-500') + attdef('KCL-ITEM', '7') }), { fileName: 'KM-500_P.dxf' });
  eq(r.items.length, 1, 'a drawing that is the block itself: one item');
  const it = r.items[0];
  eq([it.name, it.maker, it.model], ['KM-500_P', 'Example Ice', 'KM-500'], 'named after the file, maker and model from its attributes');
  eq(box(it), [0, 0, 762, 609.6], 'in millimeters, from inches');
  ok(!('KCL-ITEM' in (it.source_attrs || {})), 'an item number belongs to one placement, not to the item');
  ok(r.unitsKnown, 'it gives its units');
  ok(Li.validateItem(it, { partial: true }).ok, 'a valid item', Li.validateItem(it, { partial: true }).errors.join('; '));
  eq(Li.itemsFromDwg(dxf({ ents: rect(30, 24) }), {}).items.length, 0, 'read as a drawing full of blocks it gave nothing');
}
eq(box(F.itemsFromDownload(dxf({ base: [10, 4], ents: rect(30, 24) }), { fileName: 'a.dxf' }).items[0]), [-254, -101.6, 508, 508], 'the insertion base point of the drawing is the item\'s');
{
  const parts = block('KNOB', line(0, 0, 1, 1)) + block('RANGE', rect(36, 30) + insert('KNOB', 5, 1) + attdef('KCL-MODEL', 'none'));
  const one = F.itemsFromDownload(dxf({ blocks: parts, ents: insert('RANGE', 100, 50, attrib('KCL-MODEL', 'R-36')) }), { fileName: 'range.dxf' });
  eq(one.items.map((i) => [i.name, i.model, box(i)]), [['RANGE', 'R-36', [0, 0, 914.4, 762]]], 'one reference: its block, from the block\'s base point, with the values of the reference; not the parts of it');
  const two = F.itemsFromDownload(dxf({ blocks: parts, ents: insert('RANGE', 0, 0) + line(0, 40, 10, 40) }), { fileName: 'range and rail.dxf' });
  eq(two.items.map((i) => [i.name, box(i)]), [['range and rail', [0, 0, 914.4, 1016]]], 'a reference and more: the whole drawing');
  const lib = F.itemsFromDownload(dxf({ blocks: parts }), { fileName: 'symbols.dxf' });
  eq(lib.items.map((i) => i.name).sort(), ['KNOB', 'RANGE'], 'nothing drawn: an item for each block');
}
{
  const tag = block('TAG', line(0, 0, 1, 0) + attdef('KCL-ITEM', '') + attdef('KCL-MFR', '') + attdef('KCL-FILENAME', '')) + block('OV9', rect(20, 20));
  const r = F.itemsFromDownload(dxf({ blocks: tag, ents: insert('OV9', 0, 0) + insert('TAG', 5, 5, attrib('KCL-ITEM', '12') + attrib('KCL-MFR', 'Example Ovens') + attrib('KCL-FILENAME', 'OV9')) }), { fileName: 'OV9.dxf' });
  eq(r.items.map((i) => [i.name, i.maker]), [['OV9', 'Example Ovens']], 'an item tag beside the block gives its data and is not placed');
}
{
  const db = dxf({ units: 0, ents: rect(30, 24) });
  const quiet = F.itemsFromDownload(db, { fileName: 'x.dxf' });
  ok(!quiet.unitsKnown && quiet.notes.length > 0, 'a drawing without units says so');
  eq(box(F.itemsFromDownload(db, { fileName: 'x.dxf', units: 'mm' }).items[0]), [0, 0, 30, 24], 'and takes the units given');
  eq(F.itemsFromDownload(dxf({}), { fileName: 'empty.dxf' }).items.length, 0, 'an empty drawing: nothing');
}

// ---- two files, one name ----
{
  const doc = new Doc();
  doc.meta.units = 'millimeters';
  const item = async (w, sha = true) => { const it = F.itemsFromDownload(dxf({ units: 4, ents: rect(w, 100) + attdef('KCL-CATEGORY', 'Ice maker') }), { fileName: 'a.dxf' }).items[0]; return { ...it, provenance: { library: 'file', ...(sha ? { sha256: await Li.itemHash(it) } : {}) } }; };
  const put = (it) => { let r; doc.change('INSERT', () => { r = Pl.ensureLibraryBlock(doc, it); }); return r; };
  const a = put(await item(300)), b = put(await item(500)), again = put(await item(300));
  ok(a.name !== b.name && !b.reused, 'another item of the same name gets a block of its own', a.name + ' ' + b.name);
  ok(again.reused && again.name === a.name, 'the same item again uses the block it has');
  const old = new Doc(); old.meta.units = 'millimeters';
  const plain = await item(300, false), later = await item(300);
  let first, second;
  old.change('INSERT', () => { first = Pl.ensureLibraryBlock(old, plain); second = Pl.ensureLibraryBlock(old, later); });
  ok(second.reused && second.name === first.name, 'a block from before this was kept is still found by its name');
}
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
