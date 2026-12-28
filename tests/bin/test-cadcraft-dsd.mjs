#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-dsd.mjs — the PUBLISH sheet list file (MW.1343; dsd.js): read, write, unknown sections and keys kept, keys without
 * regard to case, encodings. Light: no browser. Usage: node bin/test-cadcraft-dsd.mjs [--build dev|x.y] [--verbose]
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const D = await import(pathToFileURL(path.join(APP, 'dsd.js')).href);
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (args.includes('--verbose')) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

const FILE = ['[DWF6Version]', 'Ver=1', '[DWF6MinorVersion]', 'MinorVer=1',
  '[DWF6Sheet:A-101 Plan]', 'DWG=C:\\jobs\\one\\architecture.dwg', 'Layout=A-101 Plan', 'Setup=', 'OriginalSheetPath=C:\\jobs\\one\\architecture.dwg', 'Has Plot Port=0', 'Has3DDWF=0', 'Something New=kept',
  '[DWF6Sheet:Site]', 'dwg=C:\\jobs\\site.dwg', 'LAYOUT=Model', 'Setup=A1 mono|C:\\jobs\\setups.dwg', 'OriginalSheetPath=C:\\jobs\\site.dwg', 'Has Plot Port=0', 'Has3DDWF=0',
  '[Target]', 'Type=1', 'DWF=C:\\out\\set.dwf', 'OUT=C:\\out\\', 'PWD=',
  '[PdfOptions]', 'IncludeHyperlinks=TRUE', 'CreateBookmarks=false', 'CaptureFontsInDrawing=TRUE', 'ConvertTextToGeometry=FALSE', 'VectorResolution=1200', 'RasterResolution=400', 'AnotherOption=7',
  '[AutoCAD Block Data]', 'IncludeBlockInfo=0', 'BlockTmplFilePath=',
  '[SheetSet Properties]', 'IsSheetSet=FALSE', 'NoOfCopies=1', '',
  '[Not Known]', '; a comment', 'x=1=2'].join('\r\n') + '\r\n';

const d = D.parseDsd(new TextEncoder().encode(FILE));
ok(d.sheets.length === 2 && d.sheets[0].name === 'A-101 Plan' && d.sheets[0].dwg === 'C:\\jobs\\one\\architecture.dwg' && d.sheets[0].layout === 'A-101 Plan', 'sheets read in file order');
ok(d.sheets[1].layout === 'Model' && d.sheets[1].dwg === 'C:\\jobs\\site.dwg', 'keys without regard to case');
ok(d.sheets[1].setup.name === 'A1 mono' && d.sheets[1].setup.from === 'C:\\jobs\\setups.dwg', 'Setup=name|path read as both parts', JSON.stringify(d.sheets[1].setup));
ok(d.target.type === 1 && d.target.dwf === 'C:\\out\\set.dwf' && !D.isPdfType(d.target.type), 'target read; a DWF target is not a PDF one');
ok(d.pdf.links === true && d.pdf.bookmarks === false && d.pdf.rasterDpi === '400', 'PDF options read');
ok(D.writeDsd(d) === FILE, 'read and written unchanged: the same text', D.writeDsd(d).split('\r\n').filter((l, i) => l !== FILE.split('\r\n')[i]).slice(0, 3).join(' / '));
ok(D.writeDsd(D.parseDsd(FILE.replace(/\r\n/g, '\n')), { eol: '\n' }) === FILE.replace(/\r\n/g, '\n'), 'LF files too');
const changed = D.parseDsd(FILE);
changed.sheets.reverse(); changed.sheets[0].name = 'Site plan'; changed.pdf.bookmarks = true; changed.sheets[1].setup = { name: 'A3', from: '' };
const again = D.parseDsd(D.writeDsd(changed));
ok(again.sheets[0].name === 'Site plan' && again.sheets[1].name === 'A-101 Plan' && again.sheets[1].setup.name === 'A3' && again.pdf.bookmarks === true, 'a changed list saves: order, names, setup, options');
ok(/Something New=kept/.test(D.writeDsd(changed)) && /AnotherOption=7/.test(D.writeDsd(changed)) && /\[Not Known\]\r\n; a comment\r\nx=1=2/.test(D.writeDsd(changed)), 'unknown keys and sections kept');
const fresh = D.parseDsd(D.writeDsd({ sheets: [{ name: 'S1', dwg: 'a.dwg', layout: 'Layout1', setup: { name: 'P', from: 'b.dwg' } }], target: { type: 6, dwf: 'x.pdf' }, pdf: { links: false, bookmarks: true } }));
ok(fresh.sheets[0].setup.from === 'b.dwg' && fresh.pdf.links === false && fresh.target.type === 6 && fresh.other.some((s) => s.name === 'SheetSet Properties') && fresh.other.some((s) => s.name === 'DWF6Version'), 'a new list has every section');
const uni = '[DWF6Sheet:Façade ☐]\r\nDWG=ź.dwg\r\nLayout=L\r\n';
ok(D.parseDsd(D.encodeDsd(D.parseDsd(uni))).sheets[0].name === 'Façade ☐' && D.encodeDsd(D.parseDsd(uni))[0] === 0xef, 'UTF-8 with a byte order mark');
const u16 = new Uint8Array([0xff, 0xfe, ...[...uni].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8])]);
ok(D.parseDsd(u16).sheets[0].name === 'Façade ☐', 'UTF-16 by its byte order mark');
ok(D.parseDsd(new Uint8Array([...'[DWF6Sheet:Caf'].map((c) => c.charCodeAt(0)).concat([0xe9, 93, 10]))).sheets[0].name === 'Café', 'a system code page file (not UTF-8)');
ok(D.parseDsd('').sheets.length === 0 && D.parseDsd('garbage\nmore').sheets.length === 0, 'not a list: no sheets');
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
