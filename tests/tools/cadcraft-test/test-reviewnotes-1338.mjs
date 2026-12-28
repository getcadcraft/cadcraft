#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * Review notes (MW.1338): the model, its limits and cleaning, the long-text pieces, DWG and DXF round trips with notes on objects,
 * points and a layout, follow on move, rotate, scale, stretch and mirror, copy and erase, the R12 save note, plot marks. Node only.
 *   node tools/cadcraft-test/test-reviewnotes-1338.mjs
 */
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js'); I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js'); const { lookup } = await load('commands.js');
const { readDxf, writeDxf } = await load('dxf.js'); const { writeDxf2000 } = await load('dxf2000.js');
const { saveDwg } = await load('dwg-save.js'); const { readDwg } = await load('dwg/read.js'); const { importDwg } = await load('dwg-import.js');
const R = await load('reviewnotes.js'); const C = await load('reviewnotes-cmd.js');

let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x ? ' - ' + x : '')); } };
const near = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;

// ---- the model ----
let list = [];
let r = R.addNote(list, { at: [1, 2], text: '  Check this door width ', by: 'Ann', when: 1000 }); list = r.list;
ok(r.note && r.note.text === 'Check this door width' && r.note.state === 'open' && r.note.space === 'model', 'add');
let p = R.addReply(list, r.note.id, { text: 'yes\r\nsecond line', by: 'Bo', when: 2000 }); list = p.list;
ok(list[0].replies.length === 1 && list[0].replies[0].text === 'yes\nsecond line', 'reply');
list = R.setState(list, r.note.id, 'done'); ok(list[0].state === 'done', 'done');
ok(R.removeNote(list, r.note.id).length === 0 && list.length === 1, 'delete leaves the old list');
ok(R.addNote(list, { at: [0, 0], text: '   ' }).note === null, 'no empty note');
ok(R.addNote(list, { at: [0, NaN], text: 'x' }).note === null, 'no note without a place');
ok(R.cleanText('a'.repeat(5000)).length === 2000, '2,000 characters');
const hostile = R.cleanNotes([null, 5, 'x', { at: 'no', text: 'x' }, { at: [1, 1], text: 7 }, { at: [1, 1, 9], text: '<img src=x onerror=alert(1)>\u0000\u0007', by: { a: 1 }, when: 'now', state: 'gone', on: '"><', id: '../..', space: 5, extra: 1, __proto__: { polluted: 1 }, replies: [null, { text: '' }, { id: 'a', text: 'ok', when: -4 }, { id: 'a', text: 'ok2' }] }]);
ok(hostile.length === 1 && hostile[0].by === '' && hostile[0].when === 0 && hostile[0].state === 'open' && hostile[0].on === null && hostile[0].space === 'model' && !('extra' in hostile[0]) && hostile[0].at.length === 2, 'hostile input cleaned');
ok(hostile[0].replies.length === 2 && hostile[0].replies[0].id !== hostile[0].replies[1].id && !/[\u0000-\u0008]/.test(hostile[0].text), 'hostile replies cleaned');
ok(R.cleanNotes(Array.from({ length: 2100 }, () => ({ at: [0, 0], text: 'n' }))).length === 2000, '2,000 notes');
ok(R.cleanNote({ at: [0, 0], text: 'n', replies: Array.from({ length: 300 }, () => ({ text: 'r' })) }).replies.length === 200, '200 replies');

// ---- pieces ----
const long = R.cleanNotes([{ at: [0, 0], text: ('Türbreite prüfen — 100% ^ \\U+0041 中 😀 '.repeat(60)), by: 'Zoë', when: 5 }]);
const pieces = R.toPieces(long);
ok(pieces.length > 5 && pieces.every((s) => s.length <= 230 && /^[\x21-\x7e]+$/.test(s) && !/[\^%UM]/.test(s)), 'pieces are short plain text');
ok(JSON.stringify(R.fromPieces(pieces)) === JSON.stringify(long), 'pieces join back');
ok(R.fromPieces(['{"format":"other"}']) === null && R.fromPieces(['{broken']) === null, 'broken pieces');

// ---- in a drawing ----
const d = new Doc();
let line, circle;
d.change('t', () => { line = d.add({ type: 'line', layer: '0', x1: 0, y1: 0, x2: 100, y2: 0 }); circle = d.add({ type: 'circle', layer: '0', cx: 500, cy: 500, r: 10 }); });
const lid = typeof line === 'object' ? line.id : line, cid = typeof circle === 'object' ? circle.id : circle;
const a = C.placeNote(d, { at: [10, 20], text: 'Check this door width', by: 'Ann' });
const b = C.placeNote(d, { at: [25, 0], id: lid, text: 'Move to grid B', by: 'Ann' });
const c = C.placeNote(d, { at: [510, 500], id: cid, text: long[0].text, by: 'Zoë' });
const notes = () => R.notesOf(d), note = (n) => notes().find((x) => x.id === n.id);
ok(notes().length === 3 && b.on && R.tokenOf(d.get(lid)) === b.on, 'note on an object gives it a token');
const upd = (id, patch) => d.change('e', () => d.update(id, { ...d.get(id), ...patch }));
upd(lid, { x1: 0, y1: 50, x2: 100, y2: 50 }); ok(near(note(b).at, [25, 50]), 'follows a move', String(note(b).at));
upd(lid, { x1: 0, y1: 50, x2: 0, y2: 150 }); ok(near(note(b).at, [0, 75]), 'follows a rotation', String(note(b).at));
upd(lid, { x1: 0, y1: 50, x2: 0, y2: 250 }); ok(near(note(b).at, [0, 100]), 'follows a scale or stretch', String(note(b).at));
upd(lid, { x1: 0, y1: 50, x2: 0, y2: -150 }); ok(near(note(b).at, [0, 0]), 'follows a mirror', String(note(b).at));
upd(cid, { cx: 600, cy: 600 }); ok(near(note(c).at, [610, 600]), 'follows a circle');
ok(near(note(a).at, [10, 20]), 'a point note stays');
d.undo(); ok(near(note(c).at, [510, 500]), 'undo takes the note back with the object');
let copy;
d.change('COPY', () => { copy = d.add({ ...d.get(lid), id: undefined, x1: 900, x2: 900 }); });
const copyId = typeof copy === 'object' ? copy.id : copy;
ok(notes().length === 3 && !R.tokenOf(d.get(copyId)) && R.tokenOf(d.get(lid)) === b.on && near(note(b).at, [0, 0]), 'a copy does not take the note');
d.change('ERASE', () => d.remove(lid));
ok(note(b) && near(note(b).at, [0, 0]) && R.objectErased(note(b), new Set([...d.model.values()].map(R.tokenOf).filter(Boolean))), 'erased object: the note stays and says so');
d.undo(); ok(!R.objectErased(note(b), new Set([...d.model.values()].map(R.tokenOf))), 'undo brings the object back');
// replaced (mirror with the source erased)
d.change('MIRROR', () => { const e = d.get(lid); d.remove(lid); d.add({ ...e, id: undefined, x1: 0, y1: 50, x2: 0, y2: 250 }); });
ok(near(note(b).at, [0, 100]), 'follows a replaced object', String(note(b).at));
d.undo();
// delete and undo
const before = JSON.stringify(notes());
d.change('REVNOTE_REPLY', () => d.setMeta({ reviewNotes: R.addReply(notes(), a.id, { text: 'r1', by: 'Bo' }).list }));
d.change('REVNOTE_DELETE', () => d.setMeta({ reviewNotes: R.removeNote(notes(), a.id) }));
d.undo(); ok(note(a)?.replies.length === 1, 'undo after delete brings the note and replies back');
d.undo(); ok(JSON.stringify(notes()) === before, 'each change is one step');

// ---- a layout, and files ----
let lay = d.layouts[0];
if (lay) {
  d.setSpace(lay);
  const onSheet = C.placeNote(d, { at: [5, 6], text: 'On the sheet', by: 'Ann' });
  ok(onSheet.space === lay.name, 'layout note');
  d.setSpace(null);
}
d.change('s', () => d.setMeta({ reviewNotes: R.setState(R.addReply(notes(), b.id, { text: 'Äpfel', by: 'Bo', when: 123456 }).list, a.id, 'done') }));
const want = JSON.stringify(notes());
const files = [...['2000', '2007', '2013', '2018'].map((v) => ['DWG ' + v, () => importDwg(readDwg(saveDwg(d, { version: v }).bytes), { versionTag: 'x' })]),
  ['DXF 2000', () => readDxf(writeDxf2000(d).text)], ['DXF 2018', () => readDxf(writeDxf2000(d, { version: '2018' }).text)]];
for (const [name, read] of files) {
  const back = new Doc(); back.load(read());
  const got = R.notesOf(back);
  ok(JSON.stringify(got) === want, name + ': notes come back', JSON.stringify(got).slice(0, 200));
  const host = [...back.model.values()].find((e) => R.tokenOf(e) === b.on);
  ok(!!host && host.type === 'line', name + ': the object keeps its token');
  ok(![...back.blocks.values()].some((bl) => /REVNOTES/i.test(bl.name)), name + ': no block in the list');
  if (host) { back.change('MOVE', () => back.update(host.id, { ...host, y1: host.y1 + 7, y2: host.y2 + 7 })); ok(near(R.notesOf(back).find((n) => n.id === b.id).at, [note(b).at[0], note(b).at[1] + 7]), name + ': still follows'); }
}
const r12 = writeDxf(d);
ok(r12.report.notes.some((s) => /DXF R12/.test(s)) && !/CCREVNOTE/.test(r12.text), 'R12 says the notes are not kept');
ok(!writeDxf(new Doc()).report.notes.some((s) => /review notes/i.test(s)), 'no message without notes');

// ---- plot marks ----
const sheet = { views: [{ cloud: true, m: [2, 0, 0, 2, 0, 0], entities: d.model.values() }] };
const marked = C.addPlotMarks(d, sheet);
ok(marked.views[0].entities.filter((e) => String(e.id).startsWith('rn-c')).length === notes().filter((n) => n.space === 'model').length, 'plot marks for model notes');
const hid = C.addPlotMarks(d, { views: [{ cloud: true, m: [1, 0, 0, 1, 0, 0], entities: [] }] }, { hideDone: true });
ok(hid.views[0].entities.filter((e) => e.type === 'circle').length === notes().filter((n) => n.space === 'model' && n.state === 'open').length, 'done notes can be left out');
ok(R.toCsv(['a'], [{ note: { ...notes()[0], text: '=1+1', at: [-5, 2] }, n: 1 }], { when: () => 't', state: (s) => s }).includes("'=1+1"), 'CSV cell is not a formula');
ok(!!lookup('REVNOTE') && lookup('RN')?.name === 'REVNOTE' && !!lookup('REVNOTES'), 'commands registered');

const grown = C.areaWithNotes(d, { minX: 0, minY: 0, maxX: 1, maxY: 1 });
ok(notes().filter((n) => n.space === 'model').every((n) => n.at[0] > grown.minX && n.at[0] < grown.maxX && n.at[1] > grown.minY && n.at[1] < grown.maxY), 'a fitted plot takes in the marks');
console.log(`review notes: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
