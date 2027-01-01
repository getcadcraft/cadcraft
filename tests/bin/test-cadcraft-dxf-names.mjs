#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-dxf-names.mjs — the names in a DXF (dxf-names.js, dxf.js readDxf). Layer and block names that differ only in capitals: an
 * object comes in on the layer the table has, with its color and state, and a block reference finds its block. Names with letters beyond
 * plain ASCII, which a DXF before 2007 holds as \U+XXXX: they come back as they were typed.
 * Usage: node bin/test-cadcraft-dxf-names.mjs        (npm test; or node tests/bin/test-cadcraft-dxf-names.mjs from the clone)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIRROR = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const APP = fs.existsSync(MIRROR) ? MIRROR : path.join(ROOT, '..', 'app');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { readDxf, writeDxf } = await load('dxf.js');
const { writeDxf2000 } = await load('dxf2000.js');
const { Doc } = await load('doc.js');
const { auditDoc } = await load('audit.js');

let passed = 0, failed = 0;
const same = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) passed++; else { failed++; console.log(`  FAIL ${what}\n       wanted: ${w}\n       got:    ${g}`); } };

// ---- a small DXF, written by hand -----------------------------------------------------------------------------------------------
const g = (...a) => a.join('\n') + '\n';
const section = (name, ...body) => g(0, 'SECTION', 2, name) + body.join('') + g(0, 'ENDSEC');
const layer = (name, color = 1, flags = 0) => g(0, 'LAYER', 2, name, 70, flags, 62, color, 6, 'CONTINUOUS');
const block = (name, ...body) => g(0, 'BLOCK', 8, '0', 2, name, 70, 0, 10, 0, 20, 0) + body.join('') + g(0, 'ENDBLK', 8, '0');
const line = (lay) => g(0, 'LINE', 8, lay, 10, 0, 20, 0, 11, 5, 21, 5);
const insert = (name, lay = '0', more = []) => g(0, 'INSERT', 8, lay, 2, name, 10, 1, 20, 1, ...more);
const dxf = ({ header = '', layers = [], blocks = [], ents = [] }) => section('HEADER', header) + section('TABLES', g(0, 'TABLE', 2, 'LAYER'), ...layers, g(0, 'ENDTAB')) + section('BLOCKS', ...blocks) + section('ENTITIES', ...ents) + g(0, 'EOF');
const open = (parts) => { const r = readDxf(dxf(parts)), doc = new Doc(); doc.load(r); return { r, doc }; };
const layersOf = (doc) => [...doc.layers.keys()];

// ---- what came in wrong -----------------------------------------------------------------------------------------------------------
{
  const { doc } = open({ header: g(9, '$CLAYER', 8, 'WALLS'), layers: [layer('Walls', -1)], blocks: [block('Chair', line('walls'))], ents: [insert('CHAIR', 'WALLS'), line('wALLS')] });
  same(layersOf(doc), ['0', 'Walls'], 'one layer, as the table writes it');
  same(doc.all().map((e) => { const l = doc.layers.get(e.layer); return [l.color, l.on]; }), [[1, false], [1, false]], 'the objects take its color and are off with it');
  same(doc.all().map((e) => [e.type, e.layer]), [['insert', 'Walls'], ['line', 'Walls']], 'the objects are on it');
  same(doc.blocks.get('Chair').entities.map((e) => e.layer), ['Walls'], 'and so are the objects in a block');
  same([doc.current.layer, layersOf(doc).includes(doc.current.layer)], ['Walls', true], 'and the current layer is that one');
  same(doc.all()[0].block, 'Chair', 'the block reference finds its block');
  same(auditDoc(doc).findings ?? auditDoc(doc), [], 'so AUDIT has nothing to remove');
}
{
  const { doc } = open({ blocks: [block('Table', insert('CHAIR')), block('Chair', line('0'))], ents: [insert('TABLE')] });
  same([doc.all()[0].block, doc.blocks.get('Table').entities[0].block], ['Table', 'Chair'], 'a block in a block, defined after it');
}
{
  const { doc } = open({ layers: [layer('Tags')], blocks: [block('Door', g(0, 'ATTDEF', 8, 'TAGS', 10, 0, 20, 0, 40, 1, 1, '-', 3, 'Number', 2, 'door', 70, 0))], ents: [insert('DOOR', '0', [66, 1]) + g(0, 'ATTRIB', 8, 'TAGS', 10, 1, 20, 1, 40, 1, 1, 'D1', 2, 'door', 70, 0, 0, 'SEQEND', 8, 'TAGS')] });
  const ref = doc.all()[0];
  same([ref.block, Object.keys(ref.attrs || {}).length > 0, JSON.stringify(ref.attrs).includes('D1')], ['Door', true, true], 'the attribute values of such a reference are read');
  same(layersOf(doc), ['0', 'Tags'], 'their layer is the one of the table');
}

{
  const dim = (b) => g(0, 'DIMENSION', 8, 'DIMS', 2, b, 10, 0, 20, 5, 11, 2, 21, 5, 70, 0, 1, '', 3, 'STANDARD', 13, 0, 23, 0, 14, 4, 24, 0);
  const { doc } = open({ layers: [layer('Dims')], blocks: [block('*D1', line('DIMS'))], ents: [dim('*d1')] });
  same([doc.all()[0].layer, doc.all()[0].block], ['Dims', '*D1'], 'a dimension finds the block that shows it');
}
{   // an R12 viewport names its frozen layers in extended data
  const vp = (id, ...xd) => g(0, 'VIEWPORT', 8, '0', 67, 1, 10, 100, 20, 100, 30, 0, 40, 80, 41, 80, 68, id, 69, id, 1001, 'ACAD', 1000, 'MVIEW', 1002, '{', 1070, 16, 1010, 0, 1020, 0, 1030, 0, 1010, 0, 1020, 0, 1030, 1, 1040, 0, 1040, 100, 1040, 0, 1040, 0, 1040, 50, 1040, 0, 1040, 0, 1070, 0, 1070, 100, 1070, 1, 1070, 3, 1070, 0, 1070, 0, 1070, 0, 1070, 0, 1040, 0, 1040, 0, 1040, 0, 1040, 1, 1040, 1, 1040, 1, 1040, 1, 1070, 0, 1002, '{', ...xd, 1002, '}', 1002, '}');
  const { r } = open({ header: g(9, '$ACADVER', 1, 'AC1009'), layers: [layer('Walls'), layer('Doors')], ents: [line('Walls'), vp(1), vp(2, 1003, 'WALLS')] });
  const views = r.layouts.flatMap((l) => l.entities).filter((e) => e.type === 'viewport');
  same(views.map((v) => v.frz), [['Walls']], 'a layer frozen in a viewport is the one of the table');
}
{   // an entity called SECTION (a section plane) is no section of the file
  const plane = g(0, 'SECTION', 5, 'A1', 8, 'WALLS', 1, 'Cut');
  const { doc } = open({ layers: [layer('Walls')], blocks: [block('A', plane, line('WALLS')), block('Chair', line('0'))], ents: [plane, line('WALLS'), insert('CHAIR')] });
  same(doc.all().map((e) => e.block ?? e.layer), ['Walls', 'Chair'], 'objects after such an entity');
}
{   // another program's object, drawn from its picture: it must not look changed, or Save writes the picture in its place
  const file = path.join(ROOT, 'tools/cadcraft-test/fixtures/proxy/objects.dxf'), text = fs.readFileSync(file, 'latin1');
  const other = text.replace(/(\r?\n *8\r?\n)EQUIP(?=\r?\n)/g, '$1equip');
  same(other === text, false, 'the sample has objects on the layer EQUIP');
  const kept = (src) => { const doc = new Doc(); doc.load(readDxf(src)); return (writeDxf2000(doc).text.match(/\nACAD_PROXY_ENTITY\r?\n/g) || []).length; };
  same([kept(text), kept(other)], [2, 2], 'both are saved as what they are');
}

// ---- letters beyond plain ASCII -----------------------------------------------------------------------------------------------------
{
  const doc = new Doc();
  doc.linetypes.set('Linieä', { name: 'Linieä', description: '', pattern: [1, -1] });
  doc.addLayer({ name: 'Стены', color: 3, on: false, linetype: 'Linieä' }); doc.addLayer({ name: 'Wände', color: 4 });
  doc.change('STYLE', () => { doc.setStyle('textStyles', 'Schriftä', { font: 'arial.ttf', h: 0, wf: 1, obl: 0 }); doc.setStyle('dimStyles', 'Maße', { ...doc.dimStyle }); });
  doc.change('ADD', () => {
    doc.defineBlock({ name: 'Стул', base: { x: 0, y: 0 }, entities: [{ type: 'line', layer: 'Wände', x1: 0, y1: 0, x2: 1, y2: 1 }] });
    doc.add({ type: 'line', layer: 'Стены', lt: 'Linieä', x1: 0, y1: 0, x2: 1, y2: 1 });
    doc.add({ type: 'insert', layer: 'Wände', block: 'Стул', x: 0, y: 0, sx: 1, sy: 1, rot: 0 });
    doc.add({ type: 'text', layer: 'Wände', x: 0, y: 0, h: 1, rot: 0, s: 'Tür', style: 'Schriftä' });
  });
  doc.views = [{ name: 'Sichtä', cx: 0, cy: 0, w: 5, h: 5 }]; doc.ucsNamed = [{ name: 'Systemä', x: 1, y: 1, ang: 0 }]; doc.current.layer = 'Wände';
  const names = (d) => ({ layers: layersOf(d), lt: d.layers.get('Стены')?.linetype, objects: d.all().map((e) => [e.layer, e.block, e.lt, e.style]), inBlock: d.blocks.get('Стул')?.entities.map((e) => e.layer),
    linetypes: [...d.linetypes.keys()], text: d.textStyles.has('Schriftä'), dim: d.dimStyles.has('Maße'), views: d.views.map((v) => v.name), ucs: d.ucsNamed.map((u) => u.name), current: d.current.layer });
  const want = names(doc);
  for (const version of ['2000', '2004', '2007', '2018']) {
    const text = writeDxf2000(doc, { version }).text, back = new Doc();
    back.load(readDxf(text));
    same(names(back), want, `DXF ${version}: every name comes back as it was typed`);
    // the same file with the objects' names in capitals
    const at = text.indexOf('ENTITIES'), esc = (n) => [...n].map((c) => '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')).join('');
    let ents = text.slice(at);
    for (const n of ['Стены', 'Стул']) ents = ents.replaceAll(esc(n), esc(n.toUpperCase())).replaceAll(n, n.toUpperCase());
    const caps = new Doc();
    caps.load(readDxf(text.slice(0, at) + ents));
    same([ents !== text.slice(at), names(caps)], [true, want], `DXF ${version}: also when the objects have them in capitals`);
  }
}

// ---- what must stay as it is ------------------------------------------------------------------------------------------------------
{
  const { doc } = open({ layers: [layer('Walls', 1), layer('WALLS', 3)], blocks: [block('Chair', line('0')), block('CHAIR', line('0'), line('0'))], ents: [line('Walls'), line('WALLS'), insert('CHAIR'), insert('Chair')] });
  same(doc.all().map((e) => e.block ?? e.layer), ['Walls', 'WALLS', 'CHAIR', 'Chair'], 'names the file holds both ways stay two names');
}
{
  const { doc } = open({ layers: [layer('Straße')], ents: [line('STRASSE'), line('STRAßE')] });
  same(doc.all().map((e) => e.layer), ['STRASSE', 'Straße'], 'only capitals count: another way of writing a word is another name');
}
{
  const { doc } = open({ layers: [layer('Walls')], ents: [line('Doors'), line('DOORS'), insert('Nothing')] });
  same(doc.all().map((e) => e.block ?? e.layer), ['Doors', 'DOORS', 'Nothing'], 'a name that is in no table stays as it is written');
}
{
  const { r } = open({ layers: [layer('solid'), layer('Steel')], blocks: [block('steel', line('0'))], ents: [g(0, 'TEXT', 8, 'STEEL', 10, 0, 20, 0, 40, 1, 1, 'STEEL'), g(0, 'HATCH', 8, '0', 10, 0, 20, 0, 30, 0, 2, 'STEEL', 70, 0, 71, 0, 91, 1, 92, 1, 93, 3, 72, 1, 10, 0, 20, 0, 11, 9, 21, 0, 72, 1, 10, 9, 20, 0, 11, 9, 21, 9, 72, 1, 10, 9, 20, 9, 11, 0, 21, 0, 97, 0, 75, 0, 76, 1, 52, 0, 41, 1, 77, 0, 78, 0, 98, 0)] });
  const text = r.entities.find((e) => e.type === 'text'), hatch = r.entities.find((e) => e.type === 'hatch');
  same([text.s ?? text.text, text.layer, hatch?.pattern], ['STEEL', 'Steel', 'STEEL'], 'the words of a text and the pattern of a hatch are not names');
}
{   // CadCraft lets two layers differ only in capitals: a save and an open keep them apart
  const doc = new Doc();
  doc.addLayer({ name: 'Walls', color: 1 }); doc.addLayer({ name: 'walls', color: 3 });
  doc.change('LINE', () => { doc.add({ type: 'line', layer: 'Walls', x1: 0, y1: 0, x2: 1, y2: 1 }); doc.add({ type: 'line', layer: 'walls', x1: 0, y1: 0, x2: 2, y2: 2 }); });
  for (const [kind, write] of [['R12', writeDxf], ['2000', writeDxf2000]]) {
    const back = new Doc(); back.load(readDxf(write(doc).text));
    const colors = back.all().map((e) => back.layers.get(e.layer).color);
    same(colors, [1, 3], `two such layers stay two in a DXF ${kind}`);
  }
}

// a sheet and a page setup, in a file without CadCraft's own record of them
{
  const objects = section('OBJECTS', g(0, 'LAYOUT', 5, 'A1', 100, 'AcDbPlotSettings', 1, 'Gr\\U+00F6\\U+00DFe', 44, 297, 45, 210, 72, 1, 100, 'AcDbLayout', 1, '\\U+00DCbersicht 50%%d', 71, 1, 330, 'B1'),
    g(0, 'PLOTSETTINGS', 5, 'A2', 100, 'AcDbPlotSettings', 1, 'Gr\\U+00F6\\U+00DFe', 44, 297, 45, 210, 72, 1));
  const r = readDxf(dxf({ layers: [layer('0')], ents: [] }).replace(g(0, 'EOF'), objects + g(0, 'EOF')));
  same(r.layouts.map((l) => l.name), ['Übersicht 50%%d'], 'the name of a sheet');
  same([(r.plotStyles?.pageSetups?.setups || []).map((x) => x.name), r.plotStyles?.layoutSetups], [['Größe'], { 'Übersicht 50%%d': 'Größe' }], 'the name of a page setup, which the sheet uses');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
