#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-filesdrawing.mjs — everything that carries a circuit works with the MAIN drawing (0.12 CL.12, lane `files`). Node, DOM-free, CadCraft's own Doc.
 *   1. every example (the window's example, the example files of both file kinds, every bundled lesson step and every fault exercise circuit) goes onto the drawing and
 *      solves to the same results as on the sheet (the largest difference is MEASURED and printed)
 *   2. .asc and .kicad_sch written from the drawing read back to the same nets and values as the sheet-based round trip (and the same notes, word for word)
 *   3. the open and save logic (the commands' DOM-free functions): .circuit.json, .asc, .kicad_sch, the deck; a drawing that already holds a circuit; the importer's content
 *   4. lessons: build on the drawing, check each step by reading the drawing, the same readings as on the sheet; fault exercises: fault in the solver only, the drawing is not changed
 *   node public_html/assets/apps/cadcraft/0.14.2/addons/circuit/test/test-filesdrawing.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import crypto from 'node:crypto';

const T0 = Date.now();
const HERE = path.dirname(fileURLToPath(import.meta.url)), ADDON = path.resolve(HERE, '..'), APP = path.resolve(ADDON, '../..'), REPO = path.resolve(ADDON, '../../../../../../..');
const VERBOSE = process.argv.includes('--verbose');
const mine = (f) => import(pathToFileURL(path.join(ADDON, f)).href);
const app = (f) => import(pathToFileURL(path.join(APP, f)).href);
const EN = JSON.parse(fs.readFileSync(path.join(ADDON, 'lang/en.json'), 'utf8'));
const t = (k, v = {}) => String(EN[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => (v[n] ?? ''));
const S = await mine('core/sheet.js'), N = await mine('core/netlist.js'), SIM = await mine('core/sim.js'), EX = await mine('core/example.js'), L = await mine('core/learncore.js');
const FD = await mine('core/filesdrawing.js'), FR = await mine('core/fromdrawing.js'), TD = await mine('core/todrawing.js'), FL = await mine('core/files.js');
const IX = await import(pathToFileURL(path.join(ADDON, 'lib/schematic/interchange/index.js')).href);
const { buildNets } = await import(pathToFileURL(path.join(ADDON, 'lib/schematic/index.js')).href);
const { Doc } = await app('doc.js');

let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra).slice(0, 300) : '')); } };
const section = (s) => console.log('\n' + s);
const measured = [];
const words = (m) => t(m.key, m.vars);
const hashOf = (doc) => crypto.createHash('sha256').update(JSON.stringify([...doc.space.values()].map((e) => ({ ...e, id: undefined })))).digest('hex');
const EXD = path.join(REPO, 'tools/circuitlab/interchange/examples'), LES = path.join(ADDON, 'lessons');
const newDoc = () => new Doc();

// ---- a sheet as comparable text (as bin/test-interchange.mjs does) and a solved result by part label
function canon(sch) {
  const built = buildNets(sch), tag = (id) => sch.symbol(id).tag;
  const parts = sch.symbols.filter((s) => !['GND', 'JUNCTION'].includes(s.type)).map((s) => `${s.tag}:${s.type}:` + Object.entries(s.attrs).filter(([k]) => !['x', 'y', 'rot'].includes(k)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => k + '=' + v).join(',')).sort();
  const gnd = new Set(sch.symbols.filter((s) => s.type === 'GND').map((s) => s.id + '.g'));
  const nets = [], grounded = [];
  for (const n of built.nets) {
    const pins = n.pins.filter((r) => !gnd.has(r) && sch.symbol(r.slice(0, r.lastIndexOf('.'))).type !== 'JUNCTION').map((r) => tag(r.slice(0, r.lastIndexOf('.'))) + '.' + r.slice(r.lastIndexOf('.') + 1)).sort();
    const g = n.pins.some((r) => gnd.has(r)) || n.names.some((x) => x === '0' || /^gnd$/i.test(x));
    if (g) grounded.push(...pins);   // every ground is one node
    else if (pins.length >= 1) nets.push((n.labelled && !/^N\d{3}$/.test(n.name) ? n.name : '-') + '[' + pins.join(' ') + ']');   // N001: a name we give a net drawn with flags
  }
  if (grounded.length) nets.push('GND[' + grounded.sort().join(' ') + ']');
  return { parts, nets: nets.sort() };
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const label = (sch) => { const r = new Map(), seen = {}; const list = [...sch.symbols]; const untagged = list.filter((s) => !s.tag).sort((a, b) => a.attrs.y - b.attrs.y || a.attrs.x - b.attrs.x); for (const s of untagged) { seen[s.type] = (seen[s.type] || 0) + 1; r.set(s.id, s.type + '#' + seen[s.type]); } for (const s of list) if (s.tag) r.set(s.id, s.tag); return r; };
/** Solve the operating point; every pin's voltage by part label. */
function solved(sch) {
  const lab = label(sch), net = N.buildCircuit(sch), op = SIM.runOp(sch), volts = new Map();
  if (op.ok) for (const s of sch.symbols) for (const p of s.pins) { const node = net.nodeOf.get(s.id + '.' + p.id); volts.set(lab.get(s.id) + '.' + p.id, node === '0' ? 0 : op.v?.[node]); }
  return { ok: op.ok, volts, net };
}
/** The largest voltage difference between two sheets' solved pins; NaN when the sets of pins differ. */
function diff(a, b) {
  const A = solved(a), B = solved(b);
  if (A.ok !== B.ok) return { same: false, why: 'one runs, the other does not' };
  if (!A.ok) return { same: true, worst: 0, both: 'neither runs' };
  let worst = 0;
  if (A.volts.size !== B.volts.size) return { same: false, why: 'pin sets differ' };
  for (const [k, v] of A.volts) { const w = B.volts.get(k); if (w === undefined) return { same: false, why: 'missing ' + k }; worst = Math.max(worst, Math.abs(v - w)); }
  return { same: true, worst };
}
const groupsOf = (sch) => { const lab = label(sch), net = N.buildCircuit(sch); return net.nets.map((n) => n.pins.map((r) => lab.get(r.slice(0, r.lastIndexOf('.'))) + r.slice(r.lastIndexOf('.'))).sort().join(' ')).sort().join('|'); };
const fmtOf = (f) => (f.endsWith('.asc') ? 'asc' : 'kicad_sch');
const AT = { x: 0, y: 0 };
const onDrawing = (sheet, at = AT) => { const d = newDoc(); const r = FD.placeSheet(d, sheet, at); return { d, r, back: r.ok ? FR.readSheet({ map: d.space, blocks: d.blocks }, { name: sheet.name }) : null }; };

// ================================================================================================ 1. every example on the drawing
section('1. every example goes onto the drawing and solves the same');
const examples = [['the window example', EX.exampleSheet()]];
for (const f of fs.readdirSync(EXD).sort()) {
  if (!/\.(asc|kicad_sch)$/.test(f)) continue;
  const r = FD.readCircuitFile(fs.readFileSync(path.join(EXD, f)), f);
  if (r.sheet) examples.push(['example file ' + f, r.sheet]); else ok(false, 'example file reads: ' + f, r.problems);
}
const index = JSON.parse(fs.readFileSync(path.join(LES, 'index.json'), 'utf8'));
const lessons = new Map();
for (const row of [...index.lessons, ...index.exercises]) {
  const rf = L.readLessonFile(fs.readFileSync(path.join(LES, row.file), 'utf8'));
  ok(!!rf.file && rf.problems.length === 0, 'lesson file reads clean: ' + row.id);
  lessons.set(row.id, rf.file);
  if (rf.file.exercise) examples.push(['exercise ' + row.id, L.buildSheet(rf.file.circuit, rf.file.vars, rf.file.title).sheet]);
  else {
    const seen = new Set();
    rf.file.steps.forEach((st, i) => { const sh = FD.stepSheet(rf.file, i); if (!sh) return; const key = JSON.stringify(sh.toJSON()); if (seen.has(key)) return; seen.add(key); examples.push([`lesson ${row.id} step ${i + 1}`, sh]); });
  }
}
let warned = 0; const refused = [];
for (const [name, sheet] of examples) {
  const { d: dd0, r, back } = onDrawing(sheet);
  if (!r.ok && r.reason === 'contact') { refused.push(name); ok(dd0.space.size === 0, name + ': its wires cannot be drawn without touching another net: refused in words, nothing added (' + words(r.messages[0]).slice(0, 40) + '...)'); continue; }
  ok(r.ok, name + ': placed on the drawing', r.messages);
  if (!r.ok) continue;
  if (r.warnings.length) { warned++; console.log('  note: ' + name + ' drawing warnings: ' + r.warnings.map((w) => w.key).join(',')); }
  ok(groupsOf(back.sheet) === groupsOf(sheet), name + ': same nets', { a: groupsOf(sheet), b: groupsOf(back.sheet) });
  ok(back.sheet.symbols.length === sheet.symbols.length, name + ': same part count');
  const d = diff(sheet, back.sheet);
  ok(d.same, name + ': same solved pins', d);
  if (d.same) measured.push([name, d.worst]);
}
const worstAll = Math.max(0, ...measured.map((m) => m[1]));
console.log(`  ${examples.length} circuits compared; largest operating-point voltage difference ${worstAll.toExponential(2)} V over ${measured.length} that run; ${warned} with drawing warnings; ${refused.length} refused because the wires cannot be drawn clear (${refused.join(', ')})`);
ok(worstAll < 1e-12, 'every example: largest difference is below 1e-12 V', worstAll);

// ================================================================================================ 2. .asc and .kicad_sch from the drawing
section('2. files written from the drawing read back the same as the sheet-based round trip');
const sheetSave = (sch, fmt) => { const plan = FL.sheetToPlan(sch, { directives: (sch.interchange?.directives || []).filter((d) => d.kind !== 'analysis'), notes: sch.interchange?.notes || [] }); return { ...IX.FORMATS[fmt].write(plan), plan }; };
const reopen = (text, fmt) => { const r = IX.FORMATS[fmt].read(text); const { sheet } = FL.planToSheet(r.plan, 'x'); sheet.interchange = { format: fmt, notes: r.plan.notes, directives: r.plan.directives, analyses: r.plan.analyses }; return sheet; };
for (const f of fs.readdirSync(EXD).sort()) {
  if (!/\.(asc|kicad_sch)$/.test(f)) continue;
  const bytes = fs.readFileSync(path.join(EXD, f));
  const first = FD.readCircuitFile(bytes, f);
  if (!first.sheet) continue;
  for (const fmt of ['asc', 'kicad_sch']) {
    const viaSheet = sheetSave(first.sheet, fmt), a = reopen(viaSheet.text, fmt);
    const doc = newDoc(), F = FD.createFilesDrawing({});
    const o = F.openInto(doc, bytes, f, AT);
    if (!o.ok && o.reason === 'contact') { ok(doc.space.size === 0, f + ': CROPEN logic refuses in words (wires would touch another net), nothing added'); continue; }
    ok(o.ok, f + ': CROPEN logic puts it on the drawing', o.messages);
    const s = F.saveFrom(doc, fmt, { analysis: null, name: 'x' });
    ok(s.ok, f + ' -> drawing -> ' + fmt + ': saved');
    const b = reopen(s.text, fmt);
    ok(JSON.stringify(canon(a)) === JSON.stringify(canon(b)), f + ' -> drawing -> ' + fmt + ': same nets and values as the sheet round trip', { a: canon(a), b: canon(b) });
    ok(JSON.stringify(canon(first.sheet)) === JSON.stringify(canon(b)), f + ' -> drawing -> ' + fmt + ': same nets and values as the file as first read');
    const dd = diff(a, b); ok(dd.same && (dd.worst || 0) < 1e-12, f + ' -> ' + fmt + ': same solved result', dd);
    if (fmt === fmtOf(f)) ok(s.text === viaSheet.text || JSON.stringify((IX.FORMATS[fmt].read(s.text).plan.notes || []).map((n) => n.text)) === JSON.stringify((IX.FORMATS[fmt].read(viaSheet.text).plan.notes || []).map((n) => n.text)), f + ': kept notes written back the same as from the sheet');
  }
}
{
  const bytes = fs.readFileSync(path.join(EXD, 'kept-notes.asc')), F = FD.createFilesDrawing({}), doc = newDoc();
  const o = F.openInto(doc, bytes, 'kept-notes.asc', AT);
  ok(o.rows.length > 0, 'kept-notes.asc: the reader lists notes (' + o.rows.length + ') and they stay listed', o.rows.length);
  const words2 = o.rows.map((r) => r.text);
  const sv = F.saveFrom(doc, 'asc', { analysis: null }), notes = IX.FORMATS.asc.read(sv.text).plan.notes.map((n) => n.text);
  ok(words2.filter((w) => w && notes.includes(w)).length >= 1, 'kept-notes.asc: notes written back after a trip through the drawing');
  const noKeep = FD.createFilesDrawing({}).saveFrom(doc, 'asc', { analysis: null });
  ok(noKeep.ok && IX.FORMATS.asc.read(noKeep.text).plan.notes.length < notes.length, 'without the kept notes (another session) they are simply not there: no invention');
  // the kept notes survive a restart through the add-on storage
  const store = new Map(); const st = { get: (k) => store.get(k), set: (k, v) => store.set(k, v) };
  const F1 = FD.createFilesDrawing({ storage: st }), d1 = newDoc(); F1.openInto(d1, bytes, 'kept-notes.asc', AT);
  const sv2 = FD.createFilesDrawing({ storage: st }).saveFrom(d1, 'asc', { analysis: null });
  ok(IX.FORMATS.asc.read(sv2.text).plan.notes.length === notes.length, 'kept notes come back from the add-on storage in a new session');
}

// ================================================================================================ 3. open and save logic
section('3. open and save logic');
{
  const doc = newDoc(), F = FD.createFilesDrawing({ getSheet: () => EX.exampleSheet() });
  ok(FD.holdsCircuit(doc).holds === false, 'an empty drawing holds no circuit');
  const e = F.saveFrom(doc, 'asc'); ok(!e.ok && e.messages[0].key === 'circuit.dfiles.save.empty', 'CRSAVE on an empty drawing says so in words: ' + words(e.messages[0]));
  const k0 = F.keptToDrawing(doc, { x: 0, y: 0 }); ok(k0.ok, 'the circuit kept in the add-on goes onto the drawing'); ok(words(k0.messages[0]).includes('parts'), 'it says how many parts: ' + words(k0.messages[0]));
  const before = hashOf(doc), n0 = doc.space.size;
  const k1 = F.keptToDrawing(doc, { x: 0, y: 0 });
  ok(!k1.ok && k1.reason === 'overlap' && hashOf(doc) === before, 'a second copy on the same spot is refused in words and the drawing is unchanged: ' + words(k1.messages[0]));
  const k2 = F.keptToDrawing(doc, null);
  ok(!k2.ok && k2.reason === 'holds' && doc.space.size === n0, 'no point given: refused in words: ' + words(k2.messages[0]));
  const k3 = F.keptToDrawing(doc, { x: 2000, y: 0 });
  ok(k3.ok && doc.space.size === n0 * 2 && k3.messages.some((m) => m.key === 'circuit.dfiles.second'), 'a clear point is accepted and says both circuits are read as one');
  const sc = FR.scanDrawing({ map: doc.space, blocks: doc.blocks }); ok(sc.parts.length === 2 * EX.exampleSheet().symbols.length, 'two circuits on the drawing');
  // every kind of file from the drawing
  const d2 = newDoc(), F2 = FD.createFilesDrawing({ getSheet: () => EX.exampleSheet() }); F2.keptToDrawing(d2, AT);
  const j = F2.saveFrom(d2, 'circuit', { name: 'ex' }); ok(j.ok && j.filename === 'ex.circuit.json', 'save .circuit.json: ' + j.filename);
  const r = FD.readCircuitFile(j.text, j.filename); ok(r.sheet && r.kind === 'circuit', '.circuit.json reads again');
  ok(JSON.stringify(canon(r.sheet)) === JSON.stringify(canon(EX.exampleSheet())), '.circuit.json from the drawing: same nets and values as the sheet');
  const dj = diff(EX.exampleSheet(), r.sheet); ok(dj.same && dj.worst < 1e-12, '.circuit.json from the drawing: same solved result', dj);
  const c = F2.saveFrom(d2, 'cir'); ok(c.ok && c.filename === 'circuit.cir' || c.filename.endsWith('.cir'), 'save .cir deck: ' + c.filename);
  const lines = (s) => s.split('\n').filter((x) => !x.startsWith('*') && x.trim() && !/CadCraft Circuit/.test(x)).map((x) => x.replace(/^\S+/, (m) => m.replace(/\d+$/, ''))).sort().join('|');
  ok(lines(c.text) === lines(N.toDeck(EX.exampleSheet())), 'the .cir deck from the drawing lists the same elements as the deck from the sheet');
  ok(!!F2.saveFrom(d2, 'asc').ok && !!F2.saveFrom(d2, 'kicad_sch').ok, '.asc and .kicad_sch save');
  let bad = null; try { FD.writeCircuitFile(EX.exampleSheet(), 'pdf'); } catch (x) { bad = x; } ok(!!bad, 'an unknown kind is refused');
  // opening: refusals
  const o1 = F2.openInto(newDoc(), 'not a circuit', 'x.txt', AT); ok(!o1.ok, 'an unknown file is refused: ' + (o1.messages[0] && words(o1.messages[0])));
  const o2 = F2.openInto(newDoc(), '{"a":1}', 'x.json', AT); ok(!o2.ok, 'a .json that is not a circuit file is refused');
  const o3 = F2.openInto(newDoc(), new Uint8Array(4.1e6), 'big.asc', AT); ok(!o3.ok && o3.messages[0].key === 'circuit.toobig', 'a file over 4 MB is refused');
  const o4 = F2.openInto(d2, j.text, 'ex.circuit.json', AT); ok(!o4.ok && o4.reason === 'overlap', 'CROPEN on a drawing that holds a circuit, at the same spot: refused in words: ' + words(o4.messages[0]));
  const o5 = F2.openInto(d2, j.text, 'ex.circuit.json', { x: 3000, y: 0 }); ok(o5.ok, 'CROPEN at a clear point: accepted');
  // the importer's content
  const d3 = newDoc(); const imp = F2.importContent(d3, j.text, 'ex.circuit.json', t);
  ok(imp.entities.length > 0 && imp.blocks.length > 0 && imp.layers.some((l) => l.name === 'CR-WIRE'), 'importer content has blocks, layers and entities');
  const { addImported } = await app('addons/cadcraft-api.js');
  const added = addImported(d3, imp); ok(added === imp.entities.length, "CadCraft's own addImported takes the importer's content (" + added + ' objects)');
  ok(FR.readSheet({ map: d3.space, blocks: d3.blocks }).sheet.symbols.length === EX.exampleSheet().symbols.length, 'what the importer gave reads back as the circuit');
  let thrown = null; try { F2.importContent(d3, j.text, 'ex.circuit.json', t); } catch (x) { thrown = x; }
  ok(thrown && /already holds a circuit/.test(thrown.message), 'the importer on a drawing that holds a circuit refuses in words: ' + (thrown && thrown.message));
  // beside what is there
  const d4 = newDoc(); d4.change('x', () => d4.add({ type: 'line', layer: '0', color: null, x1: 0, y1: 0, x2: 900, y2: 500 }, d4.space));
  const imp4 = F2.importContent(d4, j.text, 'ex.circuit.json', t); const xs = imp4.entities.filter((x) => x.type === 'insert').map((x) => x.x);
  ok(Math.min(...xs) > 900, 'an imported circuit lands beside the other content, not on it');
  // one undo step
  const d5 = newDoc(); F2.keptToDrawing(d5, AT); const n5 = d5.space.size; d5.undo(); ok(n5 > 0 && d5.space.size === 0, 'one undo removes the whole circuit put on the drawing');
}

// ================================================================================================ 4. lessons and find-the-fault
section('4. lessons and fault exercises on the drawing');
const loader = FD.lessonLoader((name) => fs.readFileSync(path.join(LES, name), 'utf8'));
const F4 = FD.createFilesDrawing({ readLessonText: (name) => fs.readFileSync(path.join(LES, name), 'utf8') });
let stepsChecked = 0, worstGot = 0;
for (const row of index.lessons) {
  const file = lessons.get(row.id);
  for (let i = 0; i < file.steps.length; i++) {
    const sh = FD.stepSheet(file, i); if (!sh) continue;
    const doc = newDoc();
    const placed = await F4.lessonToDrawing(row.id, AT, { doc, step: i });
    ok(placed.ok, `${row.id} step ${i + 1}: built on the drawing`, placed.messages);
    if (!placed.ok) continue;
    const fromDraw = await F4.checkStepFromDrawing(row.id, i, { doc }), fromSheet = FD.checkStep(file, i, { sheet: sh });
    stepsChecked++;
    ok(fromSheet.ok, `${row.id} step ${i + 1}: the expected circuit passes on the sheet`, fromSheet.rows.filter((r) => !r.ok).map((r) => r.error?.key || r.got));
    ok(fromDraw.ok, `${row.id} step ${i + 1}: the same circuit built on the drawing passes, read from the drawing`, fromDraw.rows.filter((r) => !r.ok).map((r) => r.error?.key || r.got));
    fromDraw.rows.forEach((r, k) => { const a = r.got, b = fromSheet.rows[k].got; if (Number.isFinite(a) && Number.isFinite(b)) worstGot = Math.max(worstGot, Math.abs(a - b)); else ok(Object.is(a, b) || (Number.isNaN(a) && Number.isNaN(b)), `${row.id} step ${i + 1} check ${k + 1}: same reading`); });
  }
}
console.log(`  ${stepsChecked} lesson steps built and checked from the drawing; largest difference between a reading from the drawing and from the sheet ${worstGot.toExponential(2)}`);
ok(worstGot < 1e-9, 'readings from the drawing equal readings from the sheet', worstGot);
{
  const doc = newDoc();   // a wrong circuit on the drawing fails the check: an empty drawing and a changed value
  const empty = await F4.checkStepFromDrawing('ohm', 0, { doc }); ok(!empty.ok, 'an empty drawing does not pass a step');
  await F4.lessonToDrawing('ohm', AT, { doc, step: 0 });
  const ent = [...doc.space.values()].find((x) => x.type === 'insert' && x.attrs && x.attrs.TAG === 'R1');
  doc.change('edit', () => { doc.update(ent.id, { attrs: { ...ent.attrs, VALUE: '47k' } }); });
  ok(!(await F4.checkStepFromDrawing('ohm', 0, { doc })).ok, 'a changed value on the drawing fails the step');
  const again = await F4.lessonToDrawing('ohm', AT, { doc, step: 1 }); ok(!again.ok && again.reason === 'overlap', 'building a lesson onto a drawing that holds a circuit asks where / refuses: ' + words(again.messages[0]));
  const miss = await F4.lessonToDrawing('nope', AT, { doc: newDoc() }); ok(!miss.ok, 'an unknown lesson says so');
}
let faultsRun = 0, differ = 0;
for (const row of index.exercises) {
  const file = lessons.get(row.id);
  for (let fi = 0; fi < file.faults.length; fi++) {
    const doc = newDoc();
    const rng = () => (fi + 0.5) / file.faults.length;
    const s = await F4.startFaultFromDrawing(row.id, AT, { doc, rng });
    ok(s.ok && s.fault.part === file.faults[fi].part && s.fault.kind === file.faults[fi].kind, `${row.id} fault ${fi + 1} (${file.faults[fi].part} ${file.faults[fi].kind}): started`, s.messages);
    if (!s.ok) { F4.endFault(); continue; }
    const count = doc.space.size, h = hashOf(doc);
    const healthy = F4.faultReadings(doc, { healthy: true }), faulty = F4.faultReadings(doc), onSheet = L.readProbes(file, L.buildSheet(file.circuit, file.vars, file.title).sheet, s.fault);
    ok(doc.space.size === count && hashOf(doc) === h, `${row.id} fault ${fi + 1}: the drawing is the same (object count ${count}, content hash equal) after reading with and without the fault`);
    const changed = healthy.some((hr, k) => !(Math.abs(hr.value - faulty[k].value) <= 1e-9 * Math.max(1, Math.abs(hr.value))) || Number.isNaN(hr.value) !== Number.isNaN(faulty[k].value));
    ok(changed, `${row.id} fault ${fi + 1}: the fault changes what the probes read`, { healthy: healthy.map((x) => x.value), faulty: faulty.map((x) => x.value) });
    if (changed) differ++;
    ok(faulty.every((fr, k) => Object.is(fr.value, onSheet[k].value) || Math.abs(fr.value - onSheet[k].value) < 1e-9), `${row.id} fault ${fi + 1}: readings from the drawing equal readings from the sheet with the same fault`, { d: faulty.map((x) => x.value), s: onSheet.map((x) => x.value) });
    ok(!JSON.stringify([...doc.space.values()]).toLowerCase().includes('fault'), `${row.id} fault ${fi + 1}: nothing on the drawing mentions the fault`);
    ok(F4.faultAnswer({ part: s.fault.part, kind: s.fault.kind }).ok && !F4.faultAnswer({ part: 'ZZ', kind: s.fault.kind }).ok, `${row.id} fault ${fi + 1}: the answer is judged`);
    faultsRun++;
    F4.endFault();
    ok(L.activeFault() === null, `${row.id} fault ${fi + 1}: ended, nothing left on the netlist`);
  }
}
console.log(`  ${faultsRun} faults started on the drawing; ${differ} changed the solved probes`);
{
  const doc = newDoc(), s = await F4.startFaultFromDrawing('f-divider', AT, { doc, rng: () => 0 });
  const run = (await mine('core/sim.js')).runOp(FR.readSheet({ map: doc.space, blocks: doc.blocks }).sheet); ok(run.ok, 'CRRUN-style run of a faulted drawing works');
  F4.endFault();
  const healthyRun = SIM.runOp(FR.readSheet({ map: doc.space, blocks: doc.blocks }).sheet);
  const out = (r) => r.nets.find((n) => n.name === 'out').v;
  ok(Math.abs(out(run) - out(healthyRun)) > 0.01, 'the run of the drawing differs with the fault on and off: ' + out(run) + ' V against ' + out(healthyRun) + ' V (the drawing is the same)');
}
// shapes of messages
for (const k of ['circuit.dfiles.holds', 'circuit.dfiles.holds.nopoint', 'circuit.dfiles.overlap', 'circuit.dfiles.second', 'circuit.dfiles.opened', 'circuit.dfiles.saved', 'circuit.dfiles.fault.started', 'circuit.dfiles.lesson.placed', 'circuit.dfiles.imp.circuit', 'circuit.dfiles.exp.cir']) ok(typeof EN[k] === 'string' && EN[k].length > 3, 'en.json has ' + k);
ok(!Object.entries(EN).some(([k, v]) => k.startsWith('circuit.dfiles') && /\binstall/i.test(v)), 'the new words never say install');

console.log(`\n${pass} passed, ${fail} failed, ${((Date.now() - T0) / 1000).toFixed(1)} s`);
process.exit(fail ? 1 : 0);
