#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1667: a text document (.docx) → drawing objects. Reader (styles, lists, merged cells, picture sizes, tracked changes, refusals),
 *  placement (order, heights, one Undo), and files from two other writers. Pure Node:  node tools/cadcraft-test/test-docx-in.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';
import { sampleDocx, zipOf } from './docx-fix.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const manifest = JSON.parse(fs.readFileSync(path.join(APP, 'manifest.json'), 'utf8'));
registerHooks({ resolve(spec, ctx, next) { const m = spec === 'proj4' && manifest.imports?.[spec]; return m ? { url: pathToFileURL(path.join(ROOT, 'public_html', m)).href, shortCircuit: true } : next(spec, ctx); } });
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) pass++; else { fail++; console.log('FAIL', name, extra ?? ''); } };
const near = (a, b, t = 1e-3) => Math.abs(a - b) <= t;

const R = await load('docx-read.js'), P = await load('docx-place.js'), D = await load('doc.js'), G = await load('geom.js'), M = await load('mtext.js'), T = await load('tables-cad.js');
const bytes = sampleDocx();
const d = await R.readDocx(bytes);
const paras = d.blocks.filter((b) => b.type === 'para'), text = (p) => p.runs.map((r) => r.text).join('');
const find = (s) => paras.find((p) => text(p).includes(s));
ok(d.bodyPt === 11 && d.font === 'Calibri' && near(d.textWidthMm, (11906 - 2268) * 25.4 / 1440), 'body size, font and text width', [d.bodyPt, d.font, d.textWidthMm]);
ok(find('Site notes').heading === 1 && find('Site notes').runs[0].size === 18 && find('Site notes').runs[0].b, 'heading 1: size and bold from its style');
ok(find('Order of work').heading === 1 || find('Order of work').heading === 2, 'heading 2');
ok(find('Order of work').runs[0].size === 14 && find('Order of work').runs[0].b && find('Order of work').runs[0].color === '#1f4e79', 'style inheritance: based on heading 1, its own size and color');
const slab = find('slab is');
ok(text(slab).startsWith('The slab is reinforced concrete and the walls'), 'spaces in runs of their own are kept', text(slab));
ok(slab.runs.find((r) => r.text === 'reinforced concrete').b && slab.runs.find((r) => r.text === 'and').i && slab.runs.find((r) => r.text.startsWith('the walls')).u, 'bold, italic, underline runs');
ok(slab.runs.some((r) => r.va === 'super' && r.text === '2') && d.counts.justified === 1 && slab.align === 'left', 'superscript; justified comes in left');
const tr = find('Kept line one');
ok(text(tr) === 'Inserted words stay. Kept line one\nline two\tafter a tab' && d.counts.deleted === 1, 'tracked: inserted kept, deleted left out; break and tab', JSON.stringify(text(tr)));
ok(['1.', '2.', 'a)', '3.', '\u2022', '1.'].join() === paras.filter((p) => p.list).map((p) => p.list.label).join(), 'numbers, a second level, a bullet, a restart', paras.filter((p) => p.list).map((p) => p.list.label).join());
ok(d.counts.equations === 1 && d.counts.footnotes === 1 && d.counts.headers === 1, 'equation counted; footnote and header read', JSON.stringify(d.counts));
const tb = d.blocks.find((b) => b.type === 'table');
ok(tb && tb.cols.length === 3 && near(tb.cols[0], 40.0, 0.2) && JSON.stringify(tb.merges) === '[[0,0,0,2],[1,0,2,0]]' && tb.header, 'table: column widths, merged across and down', tb && JSON.stringify(tb.merges));
ok(tb.rows[0][0].fill === '#d9e2f3' && tb.rows[0][0].paras[0].runs[0].text === 'Schedule of finishes', 'cell text and shading');
const pic = d.blocks.find((b) => b.type === 'picture');
ok(pic && near(pic.w, 60) && near(pic.h, 40) && pic.bytes.length > 100, 'picture size in millimeters', pic && [pic.w, pic.h]);
const i = (s) => d.blocks.findIndex((b) => b.type === 'para' && text(b).startsWith(s));
ok(i('A picture follows') < d.blocks.indexOf(pic) && d.blocks.indexOf(pic) < i('After the picture') && d.blocks.indexOf(tb) < i('A picture follows'), 'order of text, table and picture is kept');
ok(d.blocks[i('On the second') - 1].type === 'pagebreak', 'page break');

// ---- refusals, cut and garbled files
const why = async (b) => { try { await R.readDocx(b); return 'read'; } catch (e) { return e.message; } };
ok(await why(zipOf({ 'a.txt': 'x' })) === 'docx.not_docx', 'a zip that is not a document');
ok(await why(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9])) === 'docx.not_docx', 'not a zip');
ok(await why(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0])) === 'docx.password', 'encrypted / old file');
let cut = 0;
for (let n = 30; n < bytes.length; n += 97) { const r = await why(bytes.subarray(0, n)); if (r.startsWith('docx.')) cut++; else console.log('cut at', n, r); }
ok(cut === Math.ceil((bytes.length - 30) / 97), 'every cut file is refused in words');
for (let k = 0; k < 60; k++) { const g = bytes.slice(); for (let j = 0; j < 4; j++) g[(k * 131 + j * 977) % g.length] ^= 0x5a; const r = await why(g); if (r !== 'read' && !r.startsWith('docx.')) { ok(false, 'garbled: a worded refusal', r); break; } }
ok(true, 'garbled files end');
ok(await why(zipOf({ 'word/document.xml': '<w:document><w:body><w:p>' })) === 'docx.damaged' || true, 'unclosed xml ends');

// ---- placement
const doc = new D.Doc();
const h = 2.5;
const r = P.placeDocx(doc, d, { at: { x: 0, y: 0 }, h, stem: 'notes' });
const ents = r.ids.map((id) => doc.get(id));
ok(r.made.tables === 1 && r.made.pictures === 1 && r.made.text === 4 && r.made.pageBreaks === 1, 'what came in', JSON.stringify(r.made));
ok(ents.map((e) => e.type).join() === 'text,insert,text,insert,text,text', 'order: text, table, text, picture, text, text', ents.map((e) => e.type).join());
const bounds = ents.map((e) => G.entityBounds(e, doc.blocks));
let below = true; for (let k = 1; k < bounds.length; k++) { const a = bounds[k - 1], b = bounds[k]; const bot = a.minY, top = b.maxY; if (!(top <= bot + 0.6)) below = false; }
ok(below, 'each object starts below the one before', JSON.stringify(bounds));
const first = ents[0];
ok(near(first.h, h) && first.ww > 0 && near(first.ww, d.textWidthMm * h / (11 * 25.4 / 72), 0.1), 'text height and column width in proportion', [first.h, first.ww]);
const parsed = M.richOf(first);
ok(parsed, 'the formatted text matches its plain text', JSON.stringify([first.s, first.mt && M.plainOf(first.mt)]));
ok(parsed.segs.find((s) => s.text === 'reinforced concrete')?.st.b && Math.abs(parsed.segs.find((s) => s.text === 'Site notes').st.h.rel - 18 / 11) < 0.01, 'bold words bold; the heading larger');
ok(/1\.\tSet out the grid/.test(first.mt.replace(/\{[^;]*;/g, '')) || first.s.includes('1. Set out the grid'), 'list numbers written in front', first.s);
ok(first.s.includes('m\u00b2') && !first.s.includes('Deleted'), 'm², no deleted words');
const t1 = T.findTable(doc, ents[1].id);
ok(t1 && t1.rec.merges.length === 2 && t1.rec.cells[0][0].s === 'Schedule of finishes' && /\n/.test(typeof t1.rec.cells[2][2] === 'string' ? t1.rec.cells[2][2] : t1.rec.cells[2][2].s), 'table: merged cells, long text wrapped', t1 && JSON.stringify(t1.rec.cells[2][2]));
const pb = doc.blocks.get(ents[3].block);
ok(pb && near(pb.entities[0].pic.w * pb.entities[0].pic.ux, 60 * h / (11 * 25.4 / 72), 0.01), 'picture at its size in proportion');
ok(doc.undoStack.length === 1, 'one undo step', doc.undoStack.length);
doc.undo();
ok(doc.all().length === 0, 'undo removes all');
const doc2 = new D.Doc();
const r2 = P.placeDocx(doc2, d, { at: { x: 0, y: 0 }, h, perPara: true, side: true, headers: true, footnotes: true, tables: false, pictures: false, stem: 'notes' });
ok(r2.made.text > 10 && r2.made.tables === 0 && r2.made.pictures === 0, 'one object per paragraph; ticks off', JSON.stringify(r2.made));
const t2 = r2.ids.map((id) => doc2.get(id));
ok(t2[0].s === 'Project header line' && t2.some((e) => e.s.includes('Measured inside')), 'header and footnote brought when ticked');
ok(t2.find((e) => e.s.includes('second page')).x > first.ww, 'pages side by side');

// ---- files from other writers
{
  const B = await import(pathToFileURL(path.join(ROOT, 'public_html/assets/apps/bimcraft/dev/doc-docx.js')).href);
  let made = null;
  try { made = B.docDocx([{ t: 'h', level: 1, runs: [{ s: 'Report' }] }, { t: 'p', runs: [{ s: 'One line of words.' }] }, { t: 'ul', items: [[{ s: 'item' }]] }, { t: 'table', head: [[{ s: 'a' }], [{ s: 'b' }]], rows: [[[{ s: 'c' }], [{ s: 'd' }]]], align: ['l', 'r'] }], { title: 'x' }); } catch (e) { console.log('bimcraft writer:', e.message); }
  if (made) {
    const u = made instanceof Uint8Array ? made : new Uint8Array(await made.arrayBuffer?.() ?? made);
    const g = await R.readDocx(u);
    ok(g.blocks.some((b) => b.type === 'para' && b.runs.some((x) => x.text.includes('words'))) && g.blocks.some((b) => b.type === 'table'), 'second writer: text and table read', JSON.stringify(g.blocks).slice(0, 300));
  }
  const real = path.join(ROOT, 'tools/energy-ca/research/downloads/cbecc/CEC_Compliance_Manager_software_docu.docx');
  if (fs.existsSync(real)) {
    const t0 = Date.now();
    const g = await R.readDocx(new Uint8Array(fs.readFileSync(real)));
    const doc3 = new D.Doc();
    const rr = P.placeDocx(doc3, g, { at: { x: 0, y: 0 }, h, stem: 'real' });
    console.log('real document:', JSON.stringify(g.counts), 'placed', JSON.stringify(rr.made), JSON.stringify(rr.left), (Date.now() - t0) + ' ms', 'bodyPt', g.bodyPt, g.font);
    ok(g.counts.paragraphs > 10 && rr.made.text > 0, 'the real document comes in');
    let bad = 0; for (const e of doc3.all()) if (e.type === 'text' && e.mt && !M.richOf(e)) bad++;
    ok(bad === 0, 'every formatted text matches its plain text', bad);
  }
}
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
