#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-publish-list.mjs — many drawings into one PDF (MW.1343; publish-list.js, plot.js): page count and order, the
 * bookmark tree, link annotations, gradient shadings, pictures and block forms stored once, page setups, missing drawings.
 * Light: no browser. Usage: node bin/test-cadcraft-publish-list.mjs [--build dev|x.y] [--verbose] [--keep file.pdf]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makePublishDrawings } from '../tools/cadcraft-test/make-publish-list.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const P = await load('publish-list.js');
const D = await load('dsd.js');
const Pl = await load('plot.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (args.includes('--verbose')) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

/** The objects of a PDF by number, through its cross-reference table. */
function parse(bytes) {
  const s = Buffer.from(bytes).toString('latin1');
  const at = +/startxref\s+(\d+)/.exec(s)[1], rows = s.slice(at).split('\n');
  const n = +rows[1].split(' ')[1], objs = new Map();
  for (let i = 1; i < n; i++) {
    const off = +rows[2 + i].slice(0, 10), end = s.indexOf('endobj', off);
    const body = s.slice(off, end);
    if (!body.startsWith(i + ' 0 obj')) throw new Error('bad offset for object ' + i);
    objs.set(i, body.split('stream\n')[0]);
  }
  const all = [...objs.values()];
  const pages = /\/Kids \[([^\]]*)\]/.exec(objs.get(2))[1].match(/\d+(?= 0 R)/g).map(Number);
  const ref = (o, k) => { const m = new RegExp('/' + k + ' (\\d+) 0 R').exec(objs.get(o)); return m ? +m[1] : null; };
  const title = (o) => { const m = /\/Title (\((?:\\.|[^\\)])*\)|<[0-9A-F]+>)/.exec(objs.get(o)); return m[1][0] === '(' ? m[1].slice(1, -1) : m[1]; };
  const tree = (o) => { const out = []; for (let k = ref(o, 'First'); k; k = ref(k, 'Next')) out.push({ title: title(k), page: pages.indexOf(+/\/Dest \[(\d+) 0 R/.exec(objs.get(k))[1]), dest: /\/Dest \[\d+ 0 R (\/Fit[^\]]*)\]/.exec(objs.get(k))[1], children: tree(k) }); return out; };
  return { s, objs, all, pages, outline: ref(1, 'Outlines') ? tree(ref(1, 'Outlines')) : [],
    annots: pages.map((p) => (/\/Annots \[([^\]]*)\]/.exec(objs.get(p))?.[1].match(/\d+(?= 0 R)/g) || []).map((x) => objs.get(+x))),
    count: (re) => all.filter((o) => re.test(o)).length };
}
const nodes = (l) => l.reduce((n, x) => n + 1 + nodes(x.children), 0);

const { files, logo } = await makePublishDrawings(APP);
const sources = () => files.map((f) => P.sourceFromBytes(f.name, f.bytes));
const rowsFor = async (src) => { const rows = []; for (const s of src) rows.push(...P.rowsOfDrawing(s, await P.docOf(s))); return rows; };
const src = sources();
const rows = await rowsFor(src);
ok(rows.map((r) => r.layout).join('|') === 'A-101 Plan|A-102 Elevations|S-101 Frame|S-102 Details|M-101 Services', 'five sheets from three drawings', rows.map((r) => r.layout).join('|'));
const r = await P.publishRows(rows, src, { pictureFiles: [logo], name: 'set' });
ok(r.files.length === 1 && r.files[0].name === 'set.pdf' && r.report.pages === 5 && !r.report.missing.length, 'one PDF of five pages', JSON.stringify(r.report.missing));
if (opt('--keep')) fs.writeFileSync(opt('--keep'), r.files[0].bytes);
const pdf = parse(r.files[0].bytes);
ok(pdf.pages.length === 5, 'five page objects');
ok(pdf.outline.length === 3 && nodes(pdf.outline) === 8 && pdf.outline.map((g) => g.title).join('|') === 'architecture|structure|services', '3 drawing bookmarks with 5 sheets under them', JSON.stringify(pdf.outline.map((g) => [g.title, g.children.length])));
ok(pdf.outline.flatMap((g) => g.children).map((c) => c.page).join() === '0,1,2,3,4' && pdf.outline[1].children[0].title === 'S-101 Frame', 'each sheet bookmark goes to its page, in list order');
const uri = pdf.annots[0].find((a) => /\/URI \(https:\/\/example\.com\/spec\)/.test(a));
ok(pdf.annots[0].length === 2 && uri && /\/Subtype \/Link/.test(uri), 'the linked text is a link annotation with its address', pdf.annots[0].join(' '));
ok(pdf.annots[0].some((a) => a.includes('/Dest [' + pdf.pages[2] + ' 0 R /Fit]')), 'a link to another sheet of the publish goes to its page', pdf.annots[0].join(' '));
const rect = uri && /\/Rect \[([^\]]*)\]/.exec(uri)[1].split(' ').map(Number);
ok(rect && rect[0] > 420 && rect[0] < 430 && rect[1] > 560 && rect[1] < 575 && rect[2] - rect[0] > 80, 'the link covers the text on the paper (points)', JSON.stringify(rect));
ok(pdf.count(/\/ShadingType/) === 1 && r.report.shadings === 1 && /\/Shading << \/Sh0 \d+ 0 R >>/.test(pdf.objs.get(pdf.pages[0])), 'one shading object, on the first page', String(pdf.count(/\/ShadingType/)));
ok(pdf.count(/\/Subtype \/Image/) === 1 && r.report.pictures === 1 && r.report.picturePlacements === 5, 'the logo is stored once and placed five times', JSON.stringify([pdf.count(/\/Subtype \/Image/), r.report.pictures, r.report.picturePlacements]));
ok(r.report.formsStored <= 2, 'block forms are shared across sheets and drawings', String(r.report.formsStored));
const singles = [];
for (const f of files) { const s = P.sourceFromBytes(f.name, f.bytes); const one = await P.publishRows(await rowsFor([s]), [s], { pictureFiles: [logo] }); singles.push(one.report.bytes); if (f.name === 'architecture.dxf') ok(parse(one.files[0].bytes).outline.length === 2 && nodes(parse(one.files[0].bytes).outline) === 2, 'one drawing: the bookmarks are flat'); }
const together = singles.reduce((a, b) => a + b, 0);
console.log('  sizes: one PDF ' + r.report.bytes + ' bytes; three single-drawing PDFs ' + singles.join(' + ') + ' = ' + together);
ok(r.report.bytes < together, 'smaller than the three single PDFs together');

// a named view becomes a bookmark under its sheet, and a hyperlink naming it goes there
const src2 = sources();
const doc = await P.docOf(src2[1]);
doc.views = [{ name: 'Corner', layout: 'S-101 Frame', cx: 100, cy: 100, w: 80, h: 60 }];
const v = await P.publishRows(await rowsFor(src2), src2, { pictureFiles: [logo], views: true });
const vp = parse(v.files[0].bytes);
ok(vp.outline[1].children[0].children[0]?.title === 'Corner' && /\/FitR/.test(vp.outline[1].children[0].children[0].dest), 'named views under their sheet when asked');
const targets = { drawings: new Map([['structure', 2]]), sheets: [{ name: 'Frame', layout: 'S-101 Frame', drawing: 'structure', page: 2 }], views: [{ name: 'Corner', drawing: 'structure', page: 2, fit: [1, 2, 3, 4] }] };
ok(P.resolveLink('C:\\x\\structure.dwg', 'a', targets).page === 2 && P.resolveLink('structure.dwg#Corner', 'a', targets).fit && P.resolveLink('#frame', 'a', targets).page === 2 && P.resolveLink('S-101 Frame', 'a', targets).page === 2, 'links to a drawing, a sheet or a view of the same publish');
ok(P.resolveLink('https://example.com/#top', 'a', targets).uri === 'https://example.com/#top' && P.resolveLink('www.example.com', 'a', targets).uri === 'https://www.example.com' && P.resolveLink('javascript:alert(1)', 'a', targets) === null && P.resolveLink('other.pdf', 'a', targets).uri === 'other.pdf', 'other addresses are written as they are; script addresses never');

// one PDF per sheet, no bookmarks, no links
const each = await P.publishRows(await rowsFor(src), src, { mode: 'each', bookmarks: false, links: false, pictureFiles: [logo] });
ok(each.files.length === 5 && each.files[0].name === 'A-101 Plan.pdf' && each.report.pages === 5, 'a PDF per sheet');
ok(!parse(each.files[0].bytes).outline.length && !parse(each.files[0].bytes).annots[0].length, 'bookmarks and links off');

// a .dsd: saved, read back, matched by file name; a missing drawing is named and the rest published
const text = D.writeDsd({ sheets: [...rows.map((x) => ({ ...x, source: undefined, dwg: 'D:\\else\\' + x.dwg })), { name: 'Gone', dwg: 'D:\\else\\gone.dwg', layout: 'L', setup: { name: '', from: '' } }], target: { type: 6, dwf: 'D:\\out\\all.pdf' }, pdf: { links: true, bookmarks: true } });
const read = P.rowsOfDsd(D.parseDsd(text));
ok(read.length === 6 && (await P.statusOf(read[0], src)) === 'found' && (await P.statusOf(read[5], src)) === 'nofile', 'rows from the file are matched by file name');
ok((await P.statusOf({ ...read[0], layout: 'Nothing' }, src)) === 'nolayout' && (await P.statusOf({ ...read[0], setup: { name: 'No such', from: '' } }, src)) === 'nosetup', 'a missing layout and a missing page setup are told');
const m = await P.publishRows(read, src, { pictureFiles: [logo] });
ok(m.report.pages === 5 && m.report.missing.length === 1 && m.report.missing[0].dwg === 'gone.dwg', 'the rest is published and the missing drawing named', JSON.stringify(m.report.missing));

// a page setup named in the list (imported from another drawing) puts the sheet on its paper; the Model on a tick
const src3 = sources();
const sdoc = await P.docOf(src3[2]);
const PSU = await load('pagesetup.js');
sdoc.meta.pageSetups = PSU.upsertSetup(sdoc.meta.pageSetups, { name: 'A4 test', w: 297, h: 210, orient: 'landscape', area: 'layout' }).ps;
const over = await P.publishRows([{ ...rows[0], source: undefined, setup: { name: 'A4 test', from: 'x\\services.dxf' } }], src3, { pictureFiles: [logo] });
const box = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(parse(over.files[0].bytes).s);
ok(box && Math.abs(+box[1] - 841.89) < 0.1 && Math.abs(+box[2] - 595.28) < 0.1, 'a page setup of another drawing sets the paper', box && box[0]);
const md = await P.publishRows(P.rowsOfDrawing(src[0], await P.docOf(src[0]), { layouts: [], model: true }), src, {});
ok(md.report.pages === 1, 'the Model as a sheet');

// plot.js: a gradient list without shadings still plots as bands
const a = await P.docOf(src[0]);
const bands = Pl.displayList(a, Pl.layoutSheet(a, a.layouts[0]));
ok(bands.views.flatMap((x) => x.fills).length > 8 && !bands.views.some((x) => x.fills.some((f) => f.gradient)), 'without the option the list keeps its bands');
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
