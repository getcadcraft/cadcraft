#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-drawing.mjs — the circuit on the main drawing (0.12 CL.8, lane `drawing`). Node, DOM-free; CadCraft's own Doc, its undo, its DXF and DWG
 * writers and readers. Proves: every part has a block with its pins where parts.js puts them (all four rotations); a sheet → drawing content
 * (plain data) → sheet gives the same nets and the same solved voltages (the difference is MEASURED and printed) for the example and six more
 * circuits; the same through a real Doc, an undo step, a move of the whole circuit, and DXF / DWG files; junction dots and the switch picture
 * are kept inside the edit's own undo step; Electrical's reader sees none of it.
 *   node public_html/assets/apps/cadcraft/0.15.1/addons/circuit/test/test-drawing.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const T0 = Date.now();
const HERE = path.dirname(fileURLToPath(import.meta.url)), ADDON = path.resolve(HERE, '..'), APP = path.resolve(ADDON, '../..');
const VERBOSE = process.argv.includes('--verbose');
const mine = (f) => import(pathToFileURL(path.join(ADDON, f)).href);
const app = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await app('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const EN = JSON.parse(fs.readFileSync(path.join(ADDON, 'lang/en.json'), 'utf8'));
const S = await mine('core/sheet.js'), P = await mine('core/parts.js'), SIM = await mine('core/sim.js'), N = await mine('core/netlist.js'), EX = await mine('core/example.js');
const B = await mine('core/drawblocks.js'), FD = await mine('core/fromdrawing.js'), TD = await mine('core/todrawing.js'), K = await mine('core/drawkeep.js');
const { Doc } = await app('doc.js');
const { writeDxf, readDxf } = await app('dxf.js'), { writeDxf2000 } = await app('dxf2000.js'), { saveDwg } = await app('dwg-save.js'), { importDwg } = await app('dwg-import.js'), { readDwg } = await app('dwg/read.js');

let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const section = (s) => console.log('\n' + s);
const measured = [];

// ------------------------------------------------------------------------------------------------ circuits (on the 20-unit grid)
const link = (s, a, b) => S.connect(s, a, b);
const at = (s, type, x, y, rot = 0, v = {}) => S.placePart(s, type, x, y, rot, v);

function divider() {
  const s = S.newSheet('divider');
  const v = at(s, 'V', 80, 160, 0, { dc: '10' }), r1 = at(s, 'R', 200, 120, 0, { value: '1k' }), r2 = at(s, 'R', 280, 160, 1, { value: '3k' }), g = at(s, 'GND', 180, 280);
  link(s, v.id + '.p', r1.id + '.a'); link(s, r1.id + '.b', r2.id + '.a'); link(s, r2.id + '.b', g.id + '.g'); link(s, v.id + '.n', g.id + '.g');
  S.setNetName(s, r1.id + '.b', 'mid');
  return s;
}
function rc() {
  const s = S.newSheet('rc');
  const v = at(s, 'V', 80, 160, 0, { dc: '5' }), r = at(s, 'R', 200, 120, 0, { value: '1k' }), c = at(s, 'C', 280, 160, 1, { value: '1u' }), g = at(s, 'GND', 180, 280), m = at(s, 'METER', 360, 120);
  link(s, v.id + '.p', r.id + '.a'); link(s, r.id + '.b', c.id + '.a'); link(s, c.id + '.b', g.id + '.g'); link(s, v.id + '.n', g.id + '.g'); link(s, r.id + '.b', m.id + '.in');
  S.setNetName(s, r.id + '.b', 'out');
  return s;
}
function rectifier() {
  const s = S.newSheet('rectifier');
  const v = at(s, 'VAC', 80, 160, 0, { off: '0', amp: '5', freq: '1k' }), d = at(s, 'D', 200, 120), r = at(s, 'R', 320, 160, 1, { value: '1k' }), c = at(s, 'C', 400, 160, 1, { value: '10u' }), g = at(s, 'GND', 240, 280);
  link(s, v.id + '.p', d.id + '.a'); link(s, d.id + '.k', r.id + '.a'); link(s, r.id + '.b', g.id + '.g'); link(s, v.id + '.n', g.id + '.g'); link(s, r.id + '.a', c.id + '.a'); link(s, c.id + '.b', g.id + '.g');
  S.setNetName(s, d.id + '.k', 'dc');
  return s;
}
function opamp() {
  const s = S.newSheet('non-inverting amplifier');
  const v = at(s, 'V', 80, 200, 0, { dc: '1' }), u = at(s, 'OPAMP', 360, 160), rf = at(s, 'R', 360, 300, 0, { value: '10k' }), rg = at(s, 'R', 200, 300, 1, { value: '1k' }), g = at(s, 'GND', 140, 420);
  link(s, v.id + '.p', u.id + '.inp'); link(s, u.id + '.inn', rf.id + '.a'); link(s, rf.id + '.b', u.id + '.out'); link(s, u.id + '.inn', rg.id + '.a'); link(s, rg.id + '.b', g.id + '.g'); link(s, v.id + '.n', g.id + '.g');
  S.setNetName(s, u.id + '.out', 'vout');
  return s;
}
function logic() {
  const s = S.newSheet('and gate');
  const v = at(s, 'V', 60, 240, 0, { dc: '5' }), sa = at(s, 'LSW', 160, 120, 0, { state: 'yes' }), sb = at(s, 'LSW', 160, 200, 0, { state: 'no' }), and = at(s, 'AND', 320, 160), lamp = at(s, 'LLAMP', 460, 160), g = at(s, 'GND', 60, 400);
  const rl = at(s, 'R', 160, 320, 0, { value: '1k' });
  link(s, sa.id + '.out', and.id + '.a'); link(s, sb.id + '.out', and.id + '.b'); link(s, and.id + '.y', lamp.id + '.in');
  link(s, v.id + '.p', rl.id + '.a'); link(s, rl.id + '.b', g.id + '.g'); link(s, v.id + '.n', g.id + '.g');
  return s;
}
function rotated() {
  const s = S.newSheet('common emitter, parts turned');
  const vcc = at(s, 'V', 60, 120, 0, { dc: '12' }), rc_ = at(s, 'R', 200, 120, 3, { value: '2.2k' }), rb = at(s, 'R', 120, 160, 1, { value: '470k' }), q = at(s, 'NPN', 200, 240), g = at(s, 'GND', 60, 360);
  link(s, vcc.id + '.p', rc_.id + '.b'); link(s, rc_.id + '.a', q.id + '.c'); link(s, vcc.id + '.p', rb.id + '.a'); link(s, rb.id + '.b', q.id + '.b'); link(s, q.id + '.e', g.id + '.g'); link(s, vcc.id + '.n', g.id + '.g');
  S.setNetName(s, q.id + '.c', 'collector');
  return s;
}
function parallel() {
  const s = S.newSheet('parallel resistors on a junction');
  const v = at(s, 'V', 80, 160, 0, { dc: '9' }), j = at(s, 'JUNCTION', 160, 120), r1 = at(s, 'R', 240, 160, 1, { value: '1k' }), r2 = at(s, 'R', 160, 200, 1, { value: '2k' }), g = at(s, 'GND', 200, 300);
  link(s, v.id + '.p', j.id + '.j'); link(s, j.id + '.j', r1.id + '.a'); link(s, j.id + '.j', r2.id + '.a'); link(s, r1.id + '.b', g.id + '.g'); link(s, r2.id + '.b', g.id + '.g'); link(s, v.id + '.n', g.id + '.g');
  return s;
}
const CIRCUITS = [['the example (RC low-pass)', EX.exampleSheet(), { tran: { tstop: '20m', tstep: '100u' } }], ['divider', divider()], ['RC with a meter', rc(), { tran: { tstop: '5m', tstep: '50u' } }],
  ['rectifier with a diode', rectifier(), { tran: { tstop: '2m', tstep: '20u' } }], ['op-amp stage', opamp()], ['logic gate circuit', logic()], ['rotated parts (common emitter)', rotated()], ['junction part with three wires', parallel()]];

// ------------------------------------------------------------------------------------------------ comparing two sheets
const labelOf = (sch, ref, sh = [0, 0]) => { const i = ref.lastIndexOf('.'), s = sch.symbol(ref.slice(0, i)); return (s.tag || s.type + '@' + (s.attrs.x - sh[0]) + ',' + (s.attrs.y - sh[1])) + '.' + ref.slice(i + 1); };
function nets(sch, sh = [0, 0]) {
  const labelOf_ = labelOf; const labelOf2 = (sc, r) => labelOf_(sc, r, sh);
  const net = N.buildCircuit(sch);
  const groups = net.nets.map((n) => n.pins.map((r) => labelOf2(sch, r)).sort().join(' ')).sort();
  const volt = (op, r) => { const node = net.nodeOf.get(r); return node === '0' ? 0 : op.v[node]; };
  return { net, groups, volt, names: net.nets.filter((n) => n.labelled).map((n) => n.name + ':' + n.pins.map((r) => labelOf2(sch, r)).sort().join(' ')).sort() };
}
function compare(name, A, Bs, opts = {}) {
  const sh = opts.shift || [0, 0], a = nets(A), b = nets(Bs, sh);
  ok(a.groups.join('|') === b.groups.join('|'), name + ': same nets', diffText(a.groups, b.groups));
  ok(a.names.join('|') === b.names.join('|'), name + ': same net names', diffText(a.names, b.names));
  ok(Bs.symbols.length === A.symbols.length, name + ': same part count', Bs.symbols.length + ' vs ' + A.symbols.length);
  const tags = (sch) => sch.symbols.map((s) => s.tag + '/' + s.type + '/' + s.attrs.rot + '/' + JSON.stringify(Object.fromEntries(Object.entries(s.attrs).filter(([k]) => !['x', 'y'].includes(k))))).sort().join('|');
  ok(tags(A) === tags(Bs), name + ': same tags, types, rotations and typed values');
  const ra = SIM.runOp(A), rb = SIM.runOp(Bs);
  ok(ra.ok && rb.ok, name + ': both run', JSON.stringify([ra.problems, rb.problems]));
  if (ra.ok && rb.ok) {
    let worst = 0;
    for (const sym of A.symbols) for (const pin of sym.pins) {
      const ref = sym.id + '.' + pin.id, lab = labelOf(A, ref);
      const other = Bs.symbols.find((s) => labelOf(Bs, s.id + '.' + pin.id, sh) === lab);
      const va = a.volt(ra, ref), vb = b.volt(rb, other.id + '.' + pin.id);
      worst = Math.max(worst, Math.abs(va - vb));
    }
    measured.push([name + (opts.tag || ' (operating point)'), worst]);
    ok(worst === 0 || worst < 1e-12, name + ': same node voltages' + (opts.tag || ''), 'largest difference ' + worst);
  }
  if (opts.tran) {
    const ta = SIM.runTran(A, opts.tran), tb = SIM.runTran(Bs, opts.tran);
    ok(ta.ok && tb.ok, name + ': both run a transient', JSON.stringify([ta.problems, tb.problems]));
    if (ta.ok && tb.ok) {
      let worst = 0, samples = 0;
      for (const sym of A.symbols) for (const pin of sym.pins) {
        const lab = labelOf(A, sym.id + '.' + pin.id), other = Bs.symbols.find((s) => labelOf(Bs, s.id + '.' + pin.id, sh) === lab);
        const na = a.net.nodeOf.get(sym.id + '.' + pin.id), nb = b.net.nodeOf.get(other.id + '.' + pin.id);
        if (na === '0' || nb === '0') continue;
        const ya = ta.v[na], yb = tb.v[nb];
        for (let k = 0; k < ya.length; k++) { worst = Math.max(worst, Math.abs(ya[k] - yb[k])); samples++; }
      }
      measured.push([name + ' (transient, ' + samples + ' samples)', worst]);
      ok(worst < 1e-12, name + ': same transient voltages', 'largest difference ' + worst);
    }
  }
}
const diffText = (x, y) => 'only here: ' + x.filter((v) => !y.includes(v)).slice(0, 3).join(' || ') + ' ; only there: ' + y.filter((v) => !x.includes(v)).slice(0, 3).join(' || ');

// ------------------------------------------------------------------------------------------------ 1. the blocks
section('Blocks: every part, its pins, its attributes, its layers');
{
  const types = P.partTypes();
  ok(types.length >= 40, 'the palette has ' + types.length + ' parts (all groups: ' + P.GROUPS.join(', ') + ')');
  const names = new Set();
  let allOk = true, bad = [];
  for (const type of types) {
    const def = P.PARTS[type], blk = B.partBlock(type), meta = B.readMeta(blk);
    names.add(blk.name);
    const tags = blk.attdefs.map((a) => a.tag);
    const pinsOk = meta && meta.part === type && meta.pins.length === def.pins.length && def.pins.every((p, i) => meta.pins[i].id === p.id && meta.pins[i].x === p.x && meta.pins[i].y === -p.y);
    const attOk = new Set(tags).size === tags.length && def.params.every((p) => tags.includes(B.attTag(p.key))) && (!P.prefixOf(type) || tags.includes('TAG')) && tags.includes('CR');
    const nameOk = /^[A-Z0-9_]{1,31}$/.test(blk.name) && blk.name.startsWith('CR_') && !/^EL_/.test(blk.name);
    const geomOk = blk.entities.length > 0 || type === 'GND' && false;
    if (!(pinsOk && attOk && nameOk && geomOk)) { allOk = false; bad.push(type + ':' + [pinsOk, attOk, nameOk, geomOk].join('/')); }
  }
  ok(allOk, 'every part: block name fits DXF R12 and cannot clash with EL_, one named pin per part pin at the parts.js position, an attribute per value, geometry', bad.join(' '));
  ok(names.size === types.length, 'every part has its own block name', names.size + ' names for ' + types.length + ' parts');
  ok(B.blockName('SW', { closed: 'yes' }) !== B.blockName('SW', { closed: 'no' }), 'a switch has a block for each state');
  ok(types.every((t) => P.PARTS[t].params.map((p) => B.attTag(p.key)).every((x, i, arr) => arr.indexOf(x) === i)), 'no two values of a part share an attribute tag');
  const layers = [B.LAYER_PART, B.LAYER_WIRE, B.LAYER_NET];
  ok(layers.every((l) => l.startsWith('CR-')), 'layers carry the CR- prefix');
  const jc = TD.sheetToContent(parallel(), { x: 0, y: 0 });
  ok(jc.entities.some((e) => e.block === 'CR_JUNCTION') && FD.readSheet(TD.contentSource(jc)).sheet.symbols.some((q) => q.type === 'JUNCTION'), 'a junction part is a CR_JUNCTION block and reads back as a junction part');
  const bb = B.partBlock('AND');
  ok(bb.entities.some((e) => e.type === 'arc') && bb.entities.some((e) => e.type === 'line' || e.type === 'poly'), 'a gate glyph becomes lines and an exact arc');
  const arc = bb.entities.find((e) => e.type === 'arc');
  ok(arc && Math.abs(arc.cx) < 1e-9 && Math.abs(arc.cy) < 1e-9 && arc.r === 24 && Math.abs(arc.a1 - arc.a0 - Math.PI) < 1e-9, 'the AND arc is centered on the gate, radius 24, half a circle', JSON.stringify(arc));
  // pins of every part at every rotation: the drawing's pins equal the sheet's (rotate clockwise on screen)
  let pinBad = [];
  for (const type of types) for (let rot = 0; rot < 4; rot++) {
    const s = S.newSheet(''), sym = S.placePart(s, type, 140, 100, rot);
    const content = TD.sheetToContent(s, { x: 1000, y: 500 }), src = TD.contentSource(content), sc = FD.scanDrawing(src);
    const part = sc.parts[0];
    for (const pin of part.pins) {
      const want = S.pinPos(s, sym.id + '.' + pin.id);
      if (Math.abs(pin.x - (1000 + want.x)) > 1e-9 || Math.abs(pin.y - (500 - want.y)) > 1e-9) pinBad.push(type + ' rot ' + rot + ' ' + pin.id);
    }
    const back = FD.readSheet(src).sheet.symbols[0];
    if (back.type !== type || back.attrs.rot !== rot || back.attrs.x !== 140 + 1000 || back.attrs.y !== 100 - 500) pinBad.push(type + ' rot ' + rot + ' read back ' + JSON.stringify(back.attrs));
  }
  ok(pinBad.length === 0, 'all ' + types.length + ' parts x 4 rotations: pins land exactly where the sheet puts them; type, rotation and position read back', pinBad.slice(0, 5).join(' | '));
  // untrusted meta
  ok(B.parseMeta('nonsense') === null && B.parseMeta('v=1;pins=a@1,2') === null && B.parseMeta('v=1;role=part;part=R;pins=a@x,2|b@1,2').pins.length === 1, 'a hostile CR attribute is read safely');
}

// ------------------------------------------------------------------------------------------------ 2. sheet → content → sheet
section('Sheet → drawing content (plain data) → sheet: same netlist, same voltages');
for (const [name, sheet, opts] of CIRCUITS) {
  const content = TD.sheetToContent(sheet, { x: 1000, y: 500 });
  ok(content.warnings.length === 0, name + ': drawn with no warnings', JSON.stringify(content.warnings));
  const kinds = {};
  for (const e of content.entities) kinds[e.type] = (kinds[e.type] || 0) + 1;
  ok((kinds.insert || 0) === sheet.symbols.length + sheet.labels.length && ((kinds.line || 0) + (kinds.poly || 0)) === sheet.wires.length, name + ': one block per part and net name, one line or polyline per wire', JSON.stringify(kinds) + ' for ' + sheet.symbols.length + ' parts, ' + sheet.wires.length + ' wires, ' + sheet.labels.length + ' names');
  ok(content.entities.every((e) => ['insert', 'line', 'poly'].includes(e.type)) && content.entities.every((e) => /^CR-/.test(e.layer)), name + ': only inserts, lines and polylines, all on CR- layers');
  const back = FD.readSheet(TD.contentSource(content));
  ok(back.problems.length === 0, name + ': read back with no problems', JSON.stringify(back.problems));
  compare(name, sheet, back.sheet, { ...(opts || {}), shift: [1000, -500] });
}

// ------------------------------------------------------------------------------------------------ 3. through a real Doc
section('Through a real drawing: one undo step, move, delete, rotate, files');
const off = K.installOn(Doc);
const docOf = (content) => { const d = new Doc(); TD.placeContent(d, content); return d; };
const countOf = (d) => { const o = { insert: 0, line: 0, poly: 0, other: 0 }; for (const e of d.space.values()) e.type in o ? o[e.type]++ : o.other++; return o; };
{
  const ex = EX.exampleSheet(), content = TD.sheetToContent(ex, { x: 0, y: 0 });
  const d = new Doc();
  const res = TD.placeContent(d, content);
  const c = countOf(d);
  ok(res.added === content.entities.length && c.insert === 7 && c.line + c.poly === 6, 'CRTODRAWING of the example adds 7 blocks (6 parts + 1 net name) and 6 wires', JSON.stringify(c));
  ok(d.undoStack.length === 1, 'the whole circuit is ONE undo step', String(d.undoStack.length));
  ok(['CR-PART', 'CR-WIRE', 'CR-NET'].every((l) => d.layers.has(l)), 'the CR- layers exist');
  ok([...d.blocks.keys()].every((n) => /^CR_/.test(n)) && d.blocks.size === 7, 'blocks are all CR_ names (' + [...d.blocks.keys()].join(' ') + ')');
  const r1 = FD.readSheet(d);
  compare('example through a Doc', ex, r1.sheet, { shift: [0, 0], tran: { tstop: '20m', tstep: '100u' } });
  d.undo();
  ok(countOf(d).insert === 0 && countOf(d).line + countOf(d).poly === 0, 'undo takes the whole circuit off again');
  d.redo();
  ok(countOf(d).insert === 7, 'redo puts it back');
  ok(FD.readSheet(d).sheet.symbols.length === 6, 'and it reads again');
}
{
  // move the whole circuit; move one part and undo it
  const sheet = divider(), d = docOf(TD.sheetToContent(sheet, { x: 0, y: 0 }));
  const before = nets(FD.readSheet(d).sheet).groups.join('|');
  d.change('MOVE', () => { for (const e of [...d.space.values()]) { if (e.type === 'insert') d.update(e.id, { ...e, x: e.x + 400, y: e.y - 200 }); else if (e.type === 'line') d.update(e.id, { ...e, x1: e.x1 + 400, y1: e.y1 - 200, x2: e.x2 + 400, y2: e.y2 - 200 }); else d.update(e.id, { ...e, pts: e.pts.map((p) => ({ ...p, x: p.x + 400, y: p.y - 200 })) }); } });
  const moved = FD.readSheet(d).sheet;
  ok(nets(moved).groups.join('|').replace(/@[-\d]+,[-\d]+/g, '@') === before.replace(/@[-\d]+,[-\d]+/g, '@'), 'the whole circuit moved by the drawing\'s MOVE: same nets');
  const ra = SIM.runOp(sheet), rb = SIM.runOp(moved);
  const mid = (s, r) => r.nets.find((n) => n.name === 'mid').v;
  measured.push(['divider after MOVE of everything, node "mid"', Math.abs(mid(sheet, ra) - mid(moved, rb))]);
  ok(rb.ok && Math.abs(mid(sheet, ra) - mid(moved, rb)) < 1e-12 && Math.abs(mid(moved, rb) - 7.5) < 1e-6, 'and "mid" is 7.5 V (10 V x 3k / 4k; the solver\'s own tiny shunt conductance accounts for the 6e-9)', String(mid(moved, rb)));
  // one part
  const r2 = [...d.space.values()].find((e) => e.type === 'insert' && e.attrs.TAG === 'R2');
  d.change('MOVE', () => d.update(r2.id, { ...r2, y: r2.y - 100 }));
  const apart = FD.readSheet(d).sheet, na = SIM.runOp(apart);
  ok(nets(apart).groups.some((g) => g.includes('R2.a')) && !nets(apart).groups.some((g) => g.includes('R1.b') && g.includes('R2.a')), 'one part moved off its wires: its pin is no longer on the net (the circuit is read as drawn)');
  d.undo();
  const again = FD.readSheet(d).sheet;
  ok(nets(again).groups.join('|') === nets(moved).groups.join('|'), 'undo of that move: the circuit reads as before');
  const rr = SIM.runOp(again);
  ok(Math.abs(mid(again, rr) - 7.5) < 1e-6, 'and the voltage is 7.5 V again', String(mid(again, rr)));
  void na;
  // rotate one part half a turn about its base: a resistor has no direction, the pins swap places on the same wires
  const r1 = [...d.space.values()].find((e) => e.type === 'insert' && e.attrs.TAG === 'R1');
  d.change('ROTATE', () => d.update(r1.id, { ...r1, rot: (r1.rot || 0) + Math.PI }));
  const turned = FD.readSheet(d).sheet, rt = SIM.runOp(turned);
  const t1 = turned.symbols.find((s) => s.tag === 'R1');
  ok(t1.attrs.rot === 2, 'the drawing\'s ROTATE: the part reads as rotated half a turn', String(t1.attrs.rot));
  ok(rt.ok && Math.abs(mid(turned, rt) - 7.5) < 1e-6, 'a resistor turned 180 degrees on its wires gives the same 7.5 V', String(mid(turned, rt)));
  d.change('ROTATE', () => d.update(r1.id, { ...r1, rot: (r1.rot || 0) - Math.PI / 2 }));
  const quarter = FD.readSheet(d).sheet;
  ok(quarter.symbols.find((s) => s.tag === 'R1').attrs.rot === 1, 'a quarter turn clockwise reads as rotation 1 and the pins turned with it');
  // delete a part
  d.undo(); d.undo();
  const r2b = [...d.space.values()].find((e) => e.type === 'insert' && e.attrs.TAG === 'R2');
  d.change('ERASE', () => d.remove(r2b.id));
  const gone = FD.readSheet(d).sheet;
  ok(gone.symbols.length === 3 && !gone.symbols.some((s) => s.tag === 'R2'), 'a part erased from the drawing is gone from the circuit');
  d.undo();
  ok(FD.readSheet(d).sheet.symbols.length === 4, 'undo of the erase brings it back');
}
{
  // junction dots kept inside the same undo step
  const d = new Doc();
  const wire = (x1, y1, x2, y2) => d.change('wire', () => d.add({ type: 'line', layer: 'CR-WIRE', color: null, x1, y1, x2, y2 }));
  const w1 = wire(0, 0, 120, 0);
  ok(countOf(d).insert === 0, 'one wire: no dot');
  const w2 = wire(60, 0, 60, -60);
  const junctions = () => [...d.space.values()].filter((e) => e.type === 'insert' && e.block === 'CR_JUNCTION' && e.attrs.AUTO === '1');
  ok(junctions().length === 1 && junctions()[0].x === 60 && junctions()[0].y === 0, 'a wire ending on the middle of another gets a junction dot at the T');
  ok(d.undoStack.length === 2, 'the dot came inside the wire\'s own undo step', String(d.undoStack.length));
  d.undo();
  ok(junctions().length === 0 && countOf(d).line === 1, 'undo of the second wire takes the dot with it');
  d.redo();
  const w3 = wire(60, 0, 60, 60);
  ok(junctions().length === 1, 'a third wire at the same point: still one dot (a crossing T of three)');
  d.change('erase', () => { d.remove(w2.id); d.remove(w3.id); });
  ok(junctions().length === 0, 'the dot goes when the wires that made the junction go');
  const cross1 = wire(200, 0, 300, 0), cross2 = wire(250, -50, 250, 50);
  ok(junctions().length === 0 && FD.connectivity(FD.scanDrawing(d)).junctions.length === 0, 'two wires that cross with no end there: no dot, not connected');
  void w1; void cross1; void cross2;
  // a junction part the person placed is not removed
  const jb = B.partBlock('JUNCTION');
  d.change('place', () => { d.defineBlock(jb); d.add({ type: 'insert', block: jb.name, x: 500, y: 500, sx: 1, sy: 1, rot: 0, layer: 'CR-PART', color: null, attrs: B.partAttrs('JUNCTION') }); });
  wire(400, 400, 400, 410);
  ok([...d.space.values()].some((e) => e.block === 'CR_JUNCTION' && e.x === 500), 'a junction part you placed is never cleaned away');
  // the switch picture follows its state
  const swb = B.partBlock('SW', { closed: 'yes' });
  let sw;
  d.change('sw', () => { d.defineBlock(swb); sw = d.add({ type: 'insert', block: swb.name, x: 700, y: 0, sx: 1, sy: 1, rot: 0, layer: 'CR-PART', color: null, attrs: B.partAttrs('SW', { tag: 'SW1' }) }); });
  ok(d.get(sw.id).block === 'CR_SW_CLOSED', 'a new switch is drawn closed');
  d.change('edit', () => d.update(sw.id, { ...d.get(sw.id), attrs: { ...d.get(sw.id).attrs, CLOSED: 'no' } }));
  ok(d.get(sw.id).block === 'CR_SW_OPEN' && d.blocks.has('CR_SW_OPEN'), 'typing CLOSED = no swaps it to the open picture in the same step');
  ok(d.undoStack.length > 0 && (d.undo(), d.get(sw.id).block === 'CR_SW_CLOSED' && d.get(sw.id).attrs.CLOSED === 'yes'), 'and one undo puts back both');
}
{
  // Electrical sees none of it, and its content does not disturb the circuit
  const EM = await import(pathToFileURL(path.join(ADDON, '../electrical/lib/model.js')).href), ES = await import(pathToFileURL(path.join(ADDON, '../electrical/lib/symbols.js')).href);
  const sheet = divider(), d = docOf(TD.sheetToContent(sheet, { x: 0, y: 0 }));
  const model = EM.scan(d);
  ok(model.devices.length === 0 && model.wires.length === 0 && model.wirenos.length === 0 && model.dots.length === 0, 'Electrical\'s reader finds no device, wire, number or dot in a circuit drawing');
  const el = ES.symbolBlock('fuse');
  d.change('EL', () => { ES.ensureBlock(d, el); d.add({ type: 'insert', block: el.name, x: 40, y: 40, sx: 1, sy: 1, rot: 0, layer: 'EL-SYMBOL', attrs: ES.symbolAttrs('fuse') }); d.add({ type: 'line', layer: 'EL-WIRE', color: null, x1: 0, y1: 40, x2: 40, y2: 40 }); });
  const m2 = EM.scan(d);
  ok(m2.devices.length === 1 && m2.wires.length === 1, 'Electrical reads only its own fuse and wire');
  ok(FD.readSheet(d).sheet.symbols.length === 4, 'and the circuit read is still four parts');
}

// ------------------------------------------------------------------------------------------------ 4. files
section('Files: DXF and DWG with no add-on code');
for (const [name, sheet] of [CIRCUITS[0], CIRCUITS[3], CIRCUITS[5], CIRCUITS[6], CIRCUITS[7]]) {
  const d = docOf(TD.sheetToContent(sheet, { x: 240, y: -120 }));
  const dxf = writeDxf(d), d2 = writeDxf2000(d);
  const outs = [['DXF R12', () => readDxf(dxf.text ?? dxf)], ['DXF 2000', () => readDxf(d2.text ?? d2)]];
  for (const v of ['2000', '2018']) { const b = saveDwg(d, { version: v }).bytes; outs.push(['DWG ' + v, () => importDwg(readDwg(b), { versionTag: 'x' })]); }
  for (const [how, read] of outs) {
    const back = new Doc();
    let err = null;
    try { back.load(read()); } catch (e) { err = e; }
    ok(!err, name + ' ' + how + ': opens', err && err.stack);
    if (err) continue;
    const c = countOf(back), cc = countOf(d);
    ok(c.insert === cc.insert && c.line + c.poly === cc.line + cc.poly, name + ' ' + how + ': same blocks and wires', JSON.stringify([c, cc]));
    compare(name + ' via ' + how, sheet, FD.readSheet(back).sheet, { shift: [240, 120] });
  }
}
off();

// ------------------------------------------------------------------------------------------------ text keys
section('Words');
{
  const used = new Set();
  for (const f of ['core/drawing.js', 'core/fromdrawing.js', 'core/todrawing.js']) {
    const src = fs.readFileSync(path.join(ADDON, f), 'utf8');
    for (const m of src.matchAll(/'(circuit\.draw\.[a-z.]+)'/g)) used.add(m[1]);
  }
  const missing = [...used].filter((k) => !(k in EN));
  ok(used.size > 20 && missing.length === 0, 'every text key of the drawing path is in lang/en.json (' + used.size + ' keys)', missing.join(', '));
}

console.log('\nLargest differences measured (sheet vs the sheet read back from the drawing):');
for (const [n, w] of measured) console.log('  ' + n.padEnd(70) + w.toExponential(2));
console.log(`\n${pass} passed, ${fail} failed, ${((Date.now() - T0) / 1000).toFixed(1)} s`);
process.exit(fail ? 1 : 0);
