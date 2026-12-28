#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-tolerance.mjs — TOLERANCE, feature control frames (MW.1342; dev/fcf.js): the content string, the boxes, the
 * object's moves, and DXF / DWG in and out.
 *
 *   node bin/test-cadcraft-tolerance.mjs
 */
import fs from 'node:fs';
const DEV = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const load = (f) => import(new URL(f, DEV).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(new URL('lang/en.json', DEV), 'utf8')) });
const F = await load('fcf.js');
const G = await load('geom.js');
const { Doc } = await load('doc.js');
const { readDxf, writeDxf } = await load('dxf.js');
const { writeDxf2000 } = await load('dxf2000.js');
const { saveDwg } = await load('dwg-save.js');
const { importDwg } = await load('dwg-import.js');
const { readDwg } = await load('dwg/read.js');

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, m) => ok(Math.abs(a - b) < 1e-6, m, a + ' want ' + b);

// ---- the string
const S = (c) => '{\\Fgdt;' + c + '}';
const EX = S('j') + '%%v' + S('n') + '0.05' + S('m') + '%%vA%%vB' + S('m') + '%%vC';
const strings = [
  EX,
  S('j') + '%%v' + S('n') + '0.05' + S('m') + '%%vA%%vB' + S('m') + '%%vC^J' + S('b') + '%%v0.02%%vA',
  S('j') + '%%v' + S('n') + '0.05' + S('m') + '%%v%%vA%%vB%%vC',
  S('c') + '%%v0.1',
  S('u') + '%%v0.1%%v%%v%%v%%v',
  S('f') + '%%v%%c0.1' + S('l') + '%%vA',
  S('a') + '%%v0.05%%v0.01%%vA' + S('s'),
  S('e') + '%%v\\U+00B10.1',
  S('g') + '%%v{\\H0.8x;0.02}%%vA',
  S('d') + '%%v\\A1;0.3%%vA-B',
  S('k') + '%%v0.3%%vA%%vB%%vC%%vextra',
  S('h') + '%%v0.02%%vA',
  S('t') + '%%v0.02%%vA-B',
  S('i') + '%%v0.04%%vD' + S('m'),
  S('r') + '%%v' + S('n') + '0.03%%vA',
  S('j') + '%%v' + S('n') + '0.5%%vA^J12' + S('p') + '^J-D-',
  '{\\Fgdt|c0;j}%%v0.1%%vA',
  '%%v0.1%%vA',
  'plain words',
  S('j') + '%%v' + S('n') + '0.05%%vA^J' + S('j') + '%%v' + S('n') + '0.01%%vB',
];
ok(strings.length === 20, '20 strings');
for (const s of strings) ok(F.formatFcf(F.parseFcf(s)) === s, 'round trip', s + ' → ' + F.formatFcf(F.parseFcf(s)));
const m = F.parseFcf(EX).lines[0];
ok(m.symbol === 'j' && m.tol1.dia && m.tol1.value === '0.05' && m.tol1.cond === 'm' && m.datum1.ref === 'A' && m.datum2.cond === 'm' && m.datum3.ref === 'C' && !m.tol2.value, 'model of the example', JSON.stringify(m));
const two = F.parseFcf(strings[15]);
ok(two.projected && two.height === '12' && two.datumId === '-D-' && two.lines.length === 1, 'projected zone and identifier');
// a change writes only what changed
const mm = F.parseFcf(strings[8]); mm.lines[0].datum1.ref = 'B';
ok(F.formatFcf(mm) === S('g') + '%%v{\\H0.8x;0.02}%%vB', 'format codes of an unchanged cell are kept', F.formatFcf(mm));
const built = F.formatFcf({ lines: [{ ...F.emptyLine(), symbol: 'j', tol1: { dia: true, value: '0.05', cond: 'm' }, datum1: { ref: 'A', cond: '' }, datum2: { ref: 'B', cond: 'm' }, datum3: { ref: 'C', cond: '' } }], height: '', projected: false, datumId: '' });
ok(built === EX, 'the dialog writes the example string', built);
ok(F.formatFcf({ ...F.parseFcf(''), lines: [{ ...F.emptyLine(), symbol: 'c' }] }) === S('c'), 'a new frame has no empty row', F.formatFcf({ ...F.parseFcf(''), lines: [{ ...F.emptyLine(), symbol: 'c' }] }));
ok(F.cellItems('{\\Fgdt;j}x')[1].text === 'x', 'the font ends with its group');

// ---- boxes
const e = { type: 'tolerance', x: 10, y: 20, s: EX, st: { txt: 2, gap: 0.5, scale: 1 } };
const L = F.fcfLayout(e);
ok(L.rows.length === 1 && L.rows[0].cells.length === 5, 'five boxes');
near(L.up, 2, 'half a row above'); near(L.down, 2, 'half a row below');
near(L.rows[0].cells[0].w, 4, 'the symbol box is square');
ok(L.rows[0].cells.every((c, i, a) => i === 0 || Math.abs(c.x - (a[i - 1].x + a[i - 1].w)) < 1e-9), 'boxes touch');
const g = F.fcfGeometry(e);
ok(g.filter((p) => p.type === 'line').length > 20 && g.some((p) => p.type === 'circle') && g.filter((p) => p.type === 'text').map((p) => p.s).join(' ') === '0.05 A B C', 'lines, symbols and words', g.filter((p) => p.type === 'text').map((p) => p.s).join(' '));
for (const c of F.SYMBOL_LETTERS) ok(F.FIGURES[c]?.length > 0, 'figure ' + c);
const comp = F.fcfLayout({ ...e, s: strings[19] });
ok(comp.rows[0].cells[0].rows === 2 && comp.rows[1].cells[0].rows === 0, 'one tall symbol box for two rows of the same symbol');
const big = F.fcfLayout({ ...e, st: { txt: 2, gap: 0.5, scale: 50 } });
near(big.w, L.w * 50, 'DIMSCALE 50 scales the frame');
const b = G.entityBounds({ ...e, id: 1, layer: '0' }, new Map());
near(b.minX ?? b.x0, 10, 'extents start at the insertion point');

// ---- moves
const box = (x) => { const q = G.entityBounds({ ...x, id: 1, layer: '0' }, new Map()); return [q.minX ?? q.x0, q.minY ?? q.y0, q.maxX ?? q.x1, q.maxY ?? q.y1]; };
const mirY = G.txEntity(e, [-1, 0, 0, 1, 0, 0]);
ok(!mirY.rot && Math.abs(mirY.x + 10 + L.w) < 1e-9 && mirY.y === 20, 'mirror left to right: readable, in the mirrored place', JSON.stringify([mirY.x, mirY.y, mirY.rot]));
const mirX = G.txEntity({ ...e, s: strings[1] }, [1, 0, 0, -1, 0, 0]);
const b0 = box({ ...e, s: strings[1] }), b1 = box(mirX);
ok(!mirX.rot && Math.abs(b1[1] + b0[3]) < 1e-6 && Math.abs(b1[3] + b0[1]) < 1e-6, 'mirror top to bottom: readable, same space', JSON.stringify([b0, b1]));
near(G.txEntity(e, [3, 0, 0, 3, 0, 0]).st.scale, 3, 'scale');
ok(G.explodeEntity({ ...e, layer: '0' }, new Map()).every((p) => ['line', 'arc', 'circle', 'text'].includes(p.type)), 'explode: lines, arcs, circles, text');

// ---- files
const make = () => {
  const d = new Doc();
  d.change('setup', () => {
    d.add({ type: 'tolerance', layer: 'GDT', x: 10, y: 20, s: strings[1] + '^J12' + S('p') + '^J-D-', st: F.fcfStyle({ txt: 3, gap: 0.8, scale: 50 }) });
    d.add({ type: 'tolerance', layer: '0', x: -5, y: 7, rot: Math.PI / 2, s: strings[3], st: F.fcfStyle({}) });
    d.add({ type: 'tolerance', layer: '0', x: 0, y: -30, s: strings[8], st: F.fcfStyle({ clrd: 1, clrt: 3 }) });
  });
  return d;
};
const norm = (x) => JSON.stringify([x.s, +x.x.toFixed(6), +x.y.toFixed(6), +(x.rot || 0).toFixed(6), x.layer, +x.st.txt.toFixed(6), +x.st.gap.toFixed(6), +x.st.scale.toFixed(6), x.st.clrd || 0, x.st.clrt || 0]);
const frames = (d) => [...d.model.values()].filter((x) => x.type === 'tolerance');
const want = frames(make()).map(norm);
const via = (name, data) => { const d = new Doc(); d.load(data); const got = frames(d).map(norm); ok(JSON.stringify(got) === JSON.stringify(want), name + ': equal', got.join('\n  ') + '\nwant\n  ' + want.join('\n  ')); return d; };
for (const v of ['2000', '2018']) {
  const text = writeDxf2000(make(), { version: v }).text;
  ok((text.match(/AcDbFcf/g) || []).length === 3, 'DXF ' + v + ': TOLERANCE entities');
  const read = readDxf(text);
  ok(!read.report.skipped?.TOLERANCE && !read.entities.some((x) => x.type !== 'tolerance'), 'DXF ' + v + ': read and nothing kept undrawn');
  const back = via('DXF ' + v, read);
  ok((writeDxf2000(back, { version: v }).text.match(/AcDbFcf/g) || []).length === 3, 'DXF ' + v + ': saved again, not twice');
}
for (const v of ['2000', '2004', '2010', '2018']) via('DWG ' + v, importDwg(readDwg(saveDwg(make(), { version: v }).bytes), { versionTag: 'x' }));
const r12 = writeDxf(make());
ok(!/TOLERANCE/.test(r12.text.split('ENTITIES')[1]) && readDxf(r12.text).entities.filter((x) => x.type === 'line').length > 30, 'R12: exploded into lines');
ok(r12.report.notes.some((n) => /R12 has no tolerance/.test(n)), 'R12 says so');

// ---- a DXF written by hand, as another program would
const pairs = [];
const ent = (s, x, y, extra = []) => [0, 'TOLERANCE', 5, (200 + pairs.length).toString(16), 100, 'AcDbEntity', 8, '0', 100, 'AcDbFcf', 3, 'Standard', 10, x, 20, y, 30, 0, 1, s, 210, 0, 220, 0, 230, 1, 11, 1, 21, 0, 31, 0, ...extra];
for (const [s, x, y] of [[EX, 0, 0], [S('c') + '%%v0.1', 0, -20], ['{\\Fgdt;b}%%v0.02%%vA', 0, -40]]) pairs.push(...ent(s, x, y));
const hand = [0, 'SECTION', 2, 'ENTITIES', ...pairs, 0, 'ENDSEC', 0, 'EOF'].join('\n') + '\n';
const hr = readDxf(hand);
ok(hr.entities.filter((x) => x.type === 'tolerance').length === 3 && F.fcfGeometry(hr.entities[0]).length > 20, 'three frames of a hand-written file are drawn', JSON.stringify(hr.entities.map((x) => x.type)));

// ---- a leader with a frame
const lead = () => { const d = new Doc(); d.change('setup', () => d.add({ type: 'mleader', layer: '0', pts: [{ x: 0, y: 0 }, { x: 10, y: 10 }], dir: 1, s: '', h: 2.5, st: { asz: 2.5, dogleg: 2.5, gap: 0.6 }, tol: { s: EX, st: F.fcfStyle({}) } })); return d; };
const lg = (await load('leader.js')).leaderGeometry([...lead().model.values()][0]);
ok(lg.some((p) => p.type === 'text' && p.s === '0.05') && lg.some((p) => p.type === 'line' && Math.abs(p.x1 - 12.5) < 1e-9), 'the frame starts at the landing end');
const lw = saveDwg(lead());
const lb = new Doc(); lb.load(importDwg(readDwg(lw.bytes), { versionTag: 'x' }));
const got = [...lb.model.values()];
ok(got.length === 1 && got[0].type === 'mleader' && got[0].tol?.s === EX, 'DWG: a leader and its frame come back as one', JSON.stringify(got.map((x) => [x.type, x.tol?.s, x.ccfl])));
const ld = new Doc(); ld.load(readDxf(writeDxf2000(lead()).text));
ok([...ld.model.values()].some((x) => x.type === 'tolerance' && x.s === EX) && ![...ld.model.values()].some((x) => x.ccfl), 'DXF: the frame is a TOLERANCE', JSON.stringify([...ld.model.values()].map((x) => x.type)));

// ---- the dimension style and the annotation scale
const DS = await load('dimstyles.js');
const AS = await load('anno-scale-cad.js');
const sd = make();
const before = frames(sd).map((x) => x.st.txt);
DS.modifyStyle(sd, 'Standard', { txt: 7 });
ok(frames(sd).every((x) => x.st.txt === 7), 'changing the dimension style redraws its frames', JSON.stringify([before, frames(sd).map((x) => x.st.txt)]));
ok(AS.isAnnoType({ type: 'tolerance' }), 'a frame can be annotative');
const C = await load('commands.js');
const mp = C.matchProps({ type: 'dim', layer: '0', st: { txt: 4, gap: 1, scale: 2 } }, frames(sd)[0]);
ok(mp.st.txt === 4 && mp.st.scale === 2, 'match properties takes a dimension style', JSON.stringify(mp.st));

// ---- the clipboard: a frame pastes into another tab (s-3210 pass)
const Cb = await load('clipboard.js');
const mem = new Map(), storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const cs = make(), framesIn = frames(cs);
new Cb.Clipboard(storage).put(Cb.makeClip(cs, new Set(framesIn.map((x) => x.id))));
const other = new Cb.Clipboard(storage).get();
ok(!!other.clip && !other.error, 'clipboard: another tab reads a frame', other.error || '');
const od = new Doc();
if (other.clip) od.change('PASTECLIP', () => Cb.pasteClip(od, other.clip, 10, 20));
const pasted = frames(od);
ok(pasted.length === framesIn.length && pasted.every((x, i) => x.s === framesIn[i].s && x.st.txt === framesIn[i].st.txt && Math.abs(x.x - framesIn[i].x - 10) < 1e-9 && Math.abs(x.y - framesIn[i].y - 20) < 1e-9), 'clipboard: the pasted frame is the same, moved', JSON.stringify(pasted));
const clipOf = (o) => ({ format: Cb.CLIP_FORMAT, version: Cb.CLIP_VERSION, entities: [{ type: 'tolerance', x: 0, y: 0, s: EX, st: { txt: 2.5 }, ...o }] });
ok(!!Cb.readClip(clipOf({})).clip, 'clipboard: a good frame passes');
for (const [name, bad] of [['no place', { x: 'a' }], ['no content', { s: '' }], ['content too long', { s: 'x'.repeat(F.MAX_STRING + 1) }], ['a text height that is not a number', { st: { txt: '3' } }], ['a style that is not an object', { st: 5 }]]) ok(!!Cb.readClip(clipOf(bad)).error, 'clipboard refuses: ' + name);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
