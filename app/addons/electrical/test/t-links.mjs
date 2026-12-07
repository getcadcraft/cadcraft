/* SPDX-License-Identifier: Apache-2.0 */
// Part of test.mjs: MW.58 continuation arrows — a potential that continues on another sheet is one net.
const { ok, section, mine, load, sheetDoc, Doc } = globalThis.__elTest;

const M = await mine('lib/model.js');
const W = await mine('lib/wires.js');
const D = await mine('lib/devices.js');
const S = await mine('lib/symbols.js');
const RP = await mine('lib/reports.js');
const CK = await mine('lib/checks.js');

const G = (doc, e) => { for (const sp of M.scan(doc).spaces) { const x = sp.map.get(e.id); if (x) return x; } return undefined; };
/** An arrow at (x, y) pointing right (rot 0) or left (rot π). */
function link(b, sheet, x, y, name, { rot = 0, attrs = {} } = {}) {
  let e;
  b.doc.change('link', () => { const blk = S.helperBlock('link'); S.ensureBlock(b.doc, blk); e = b.doc.add({ type: 'insert', block: 'EL_LINK', x, y, sx: 1, sy: 1, rot, layer: 'EL-SYMBOL', attrs: { NAME: name, TO: '', FUNC: '', LOC: '', ...attrs } }, b.sheets[sheet].entities); });
  return e;
}
/** Sheet 1: -F1 to a wire running right; sheet 2: a wire from the left edge to -K1. */
function two() {
  const b = sheetDoc(2);
  b.place(0, 'fuse', 100, 150, { TAG: '-F1' });
  b.wire(0, [[100, 145], [100, 100], [380, 100]]);
  b.place(1, 'coil', 200, 150, { TAG: '-K1' });
  b.wire(1, [[30, 100], [200, 100], [200, 145]]);
  return b;
}
const nets = (b, o) => W.netlist(M.scan(b.doc), o);
const codes = (b) => CK.runChecks(b.doc, M.scan(b.doc)).map((c) => c.code);

section('MW.58 continuation arrows');
{
  const blk = S.helperBlock('link');
  const meta = S.readMeta(blk);
  ok(meta?.role === 'link' && meta.pins.length === 1 && blk.attdefs.some((a) => a.tag === 'NAME') && blk.attdefs.some((a) => a.tag === 'TO') && blk.attdefs.find((a) => a.tag === 'FUNC').invisible, 'the arrow block: role link, one pin, NAME and TO visible, FUNC invisible');

  const b = two();
  ok(nets(b).nets.length === 2 && codes(b).filter((c) => c === 'open-end').length === 2, 'step 1: two nets and two open ends');
  const a1 = link(b, 0, 380, 100, 'L1'), a2 = link(b, 1, 30, 100, 'L1', { rot: Math.PI });
  let m = M.scan(b.doc), nl = W.netlist(m);
  ok(m.links.length === 2 && m.links[0].key === m.links[1].key, 'scan reads both arrows with one key');
  ok(nl.nets.length === 1 && nl.nets[0].joined && nl.nets[0].pins.length === 2, 'one net across the sheets, both devices on it', JSON.stringify([nl.nets.length, nl.nets.map((n) => [!!n.joined, n.pins.length])]));
  ok(nl.nets[0].start.sheet.number === '1', 'the net starts on the first sheet');
  ok(!codes(b).includes('open-end') && !codes(b).some((c) => c.startsWith('link-')), 'ends on an arrow are not open; no link finding');
  ok(W.netlist(m, { joinLinks: false }).nets.length === 2, 'joinLinks: false keeps two nets');
  // update: TO
  b.doc.change('u', () => D.updateLinks(b.doc, M.scan(b.doc)));
  ok(G(b.doc, a1).attrs.TO === '2.' + M.scan(b.doc).links.find((l) => l.id === a2.id).path && /^2\.\d+$/.test(G(b.doc, a1).attrs.TO) && /^1\.\d+$/.test(G(b.doc, a2).attrs.TO), 'TO: each arrow says where the other is', G(b.doc, a1).attrs.TO + ' / ' + G(b.doc, a2).attrs.TO);
  b.doc.change('u', () => D.updateLinks(b.doc, M.scan(b.doc)));
  ok(D.updateLinks(b.doc, M.scan(b.doc)) === 0, 'a second update changes nothing');
  // numbers: one per net, on both sheets
  b.doc.change('n', () => { const mm = M.scan(b.doc); W.numberWires(b.doc, mm, W.netlist(mm)); });
  m = M.scan(b.doc); nl = W.netlist(m);
  ok(m.wirenos.length === 2 && m.wirenos[0].value === m.wirenos[1].value && new Set(m.wirenos.map((w) => w.sheet.number)).size === 2, 'one number, on each sheet', JSON.stringify(m.wirenos.map((w) => [w.value, w.sheet.number])));
  b.doc.change('n', () => { const mm = M.scan(b.doc); W.numberWires(b.doc, mm, W.netlist(mm)); });
  ok(M.scan(b.doc).wirenos.length === 2, 'numbering again adds nothing');
  // lists
  const tb = sheetDoc(2);
  tb.place(0, 'terminal', 100, 150, { TAG: '-X1', P1: '1' }); tb.place(0, 'fuse', 100, 190, { TAG: '-F1' });
  tb.wire(0, [[100, 185], [100, 152.5]]);
  tb.wire(0, [[100, 147.5], [100, 100], [380, 100]]);
  tb.place(1, 'coil', 200, 150, { TAG: '-K1' }); tb.wire(1, [[30, 100], [200, 100], [200, 145]]);
  link(tb, 0, 380, 100, 'L1'); link(tb, 1, 30, 100, 'L1', { rot: Math.PI });
  const tp = RP.terminalPlan(M.scan(tb.doc));
  ok(tp.rows.length === 1 && /-F1/.test(tp.rows[0].top) && /-K1/.test(tp.rows[0].bottom), 'terminal plan: the terminal reaches -K1 on the other sheet', JSON.stringify(tp.rows));
  // step 4: rename, a third
  b.doc.change('r', () => b.doc.update(a2.id, { ...G(b.doc, a2), attrs: { ...G(b.doc, a2).attrs, NAME: 'L2' } }, b.sheets[1].entities));
  let f = CK.runChecks(b.doc, M.scan(b.doc));
  ok(f.filter((x) => x.code === 'link-alone').length === 2 && f.filter((x) => x.code === 'link-alone').every((x) => x.level === 'error' && x.at && Number.isFinite(x.at.x)), 'renamed one: link-alone twice, each with a place');
  ok(W.netlist(M.scan(b.doc)).nets.length === 2, 'renamed: two nets again');
  b.doc.change('r', () => b.doc.update(a2.id, { ...G(b.doc, a2), attrs: { ...G(b.doc, a2).attrs, NAME: ' l1 ' } }, b.sheets[1].entities));
  ok(W.netlist(M.scan(b.doc)).nets.length === 1, 'names compare without case and spaces');
  const c = sheetDoc(3);
  c.place(0, 'fuse', 100, 150, { TAG: '-F1' }); c.wire(0, [[100, 145], [100, 100], [380, 100]]);
  c.wire(1, [[30, 100], [380, 100]]); c.wire(2, [[30, 100], [200, 100]]);
  const t1 = link(c, 0, 380, 100, 'L1'), t2 = link(c, 1, 30, 100, 'L1', { rot: Math.PI }), t3 = link(c, 2, 30, 100, 'L1', { rot: Math.PI });
  c.doc.change('u', () => D.updateLinks(c.doc, M.scan(c.doc)));
  ok(G(c.doc, t1).attrs.TO.split(', ').length === 2 && G(c.doc, t2).attrs.TO.split(', ').length === 2 && G(c.doc, t3).attrs.TO.split(', ').length === 2 && /^2\./.test(G(c.doc, t1).attrs.TO) && /^1\./.test(G(c.doc, t3).attrs.TO), 'three arrows: each lists the other two', [t1, t2, t3].map((e) => G(c.doc, e).attrs.TO).join(' | '));
  // step 5: plant, no name, loose
  const d = two();
  link(d, 0, 380, 100, 'L1'); link(d, 1, 30, 100, 'L1', { rot: Math.PI, attrs: { FUNC: '=A2' } });
  ok(W.netlist(M.scan(d.doc)).nets.length === 2, 'the same name under another plant is not joined');
  ok(codes(d).filter((x) => x === 'link-alone').length === 2, 'and each is alone');
  const e = two();
  link(e, 0, 380, 100, 'L1'); link(e, 1, 30, 100, '', { rot: Math.PI }); link(e, 1, 120, 40, 'L1');
  const fe = CK.runChecks(e.doc, M.scan(e.doc));
  ok(fe.some((x) => x.code === 'link-noname' && x.level === 'error') && fe.some((x) => x.code === 'link-loose' && x.level === 'warning'), 'no name: link-noname; on no wire: link-loose');
  // locked numbers
  const g = two();
  link(g, 0, 380, 100, 'L1'); link(g, 1, 30, 100, 'L1', { rot: Math.PI });
  g.doc.change('w', () => {
    S.ensureBlock(g.doc, S.helperBlock('wireno'));
    g.doc.add({ type: 'insert', block: 'EL_WIRENO', x: 200, y: 101, sx: 1, sy: 1, rot: 0, layer: 'EL-WIRENO', attrs: { WIRENO: 'A', LOCK: '1' } }, g.sheets[0].entities);
    g.doc.add({ type: 'insert', block: 'EL_WIRENO', x: 100, y: 101, sx: 1, sy: 1, rot: 0, layer: 'EL-WIRENO', attrs: { WIRENO: 'B', LOCK: '1' } }, g.sheets[1].entities);
  });
  ok(CK.runChecks(g.doc, M.scan(g.doc)).some((x) => x.code === 'link-numbers' && x.level === 'warning'), 'two locked numbers on one joined net: link-numbers');
  // a drawing without arrows
  const h = two();
  const base = W.netlist(M.scan(h.doc));
  ok(base.nets.length === 2 && W.netlist(M.scan(h.doc), { joinLinks: false }).nets.length === 2 && !M.scan(h.doc).links.length, 'a drawing without arrows: as before');
  h.doc.change('n', () => { const mm = M.scan(h.doc); W.numberWires(h.doc, mm, W.netlist(mm)); });
  ok(M.scan(h.doc).wirenos.length === 2 && M.scan(h.doc).wirenos[0].value !== M.scan(h.doc).wirenos[1].value, 'no arrows: one number per net');
  // files: DXF and DWG keep arrows and the join
  const { writeDxf2000 } = await load('dxf2000.js'), { readDxf } = await load('dxf.js');
  const { saveDwg } = await load('dwg-save.js'), { importDwg } = await load('dwg-import.js'), { readDwg } = await load('dwg/read.js');
  const bytes = saveDwg(b.doc, { version: '2018' }).bytes;
  const dx = writeDxf2000(b.doc);
  for (const [how, read] of [['DWG 2018', () => importDwg(readDwg(bytes), { versionTag: 'x' })], ['DXF 2000', () => readDxf(dx.text ?? dx)]]) {
    const back = new Doc(); let err = null;
    try { back.load(read()); } catch (x) { err = x; }
    ok(!err, how + ': opens', err?.stack);
    if (err) continue;
    const mb = M.scan(back), nb = W.netlist(mb);
    ok(mb.links.length === 2 && mb.links.every((l) => l.name.toLowerCase() === 'l1' || l.name.trim().toLowerCase() === 'l1') && nb.nets.length === 1 && nb.nets[0].pins.length === 2, how + ': arrows, names and the join kept', mb.links.length + ' links, ' + nb.nets.length + ' nets');
  }
}
