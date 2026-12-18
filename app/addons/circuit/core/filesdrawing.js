/* SPDX-License-Identifier: Apache-2.0 */
/**
 * filesdrawing.js — everything that carries a circuit, working with the MAIN drawing (0.12 CL.12). DOM-free; the commands and the file registry are wired in
 * filesdrawingui.js. It reuses, never rewrites: files.js (a plan <-> a sheet), the interchange engine (lib/schematic/interchange), todrawing.js (a sheet onto the
 * drawing), fromdrawing.js (the drawing back to a sheet), learncore.js (lessons, measurements, faults).
 *
 *   createFilesDrawing({ t, getSheet, storage, readLessonText }) → {
 *     openInto(doc, data, name, at)   a .circuit.json, .asc or .kicad_sch file onto the drawing at a point (never a second copy on top of a circuit)
 *     saveFrom(doc, kind, opts)       the circuit read from the drawing as the text of a .circuit.json, .asc, .kicad_sch or .cir file
 *     keptToDrawing(doc, at)          the circuit kept in the add-on (its own sheet) onto the drawing, once
 *     importContent(doc, data, name)  what the app's IMPORT gets from the registry: content for the drawing (refuses when the drawing holds a circuit)
 *     lessonToDrawing(id, at, opts)   a lesson step's expected circuit built on the drawing
 *     checkStepFromDrawing(id, step, opts)   the step's measurements taken on the circuit read from the drawing
 *     startFaultFromDrawing(id, at, opts)    a fault exercise: the healthy circuit is drawn, the fault goes to the solver netlist only
 *   }
 * Words are returned as messages { key, vars } and turned into text by the caller with t().
 */
import * as S from './sheet.js';
import { PARTS, hasPart, GRID } from './parts.js';
import { planToSheet, sheetToPlan } from './files.js';
import * as IX from '../lib/schematic/interchange/index.js';
import { toDeck } from './netlist.js';
import { scanDrawing, readSheet } from './fromdrawing.js';
import { sheetToContent, placeContent, contentSource } from './todrawing.js';
import { LAYER_COLORS } from './drawblocks.js';
import * as L from './learncore.js';
import { buildNets } from '../lib/schematic/index.js';
import { docErc, setDocErc } from './erc.js';

/** The kinds of file a circuit travels as. */
export const KINDS = {
  circuit: { ext: '.circuit.json', mime: 'application/json' },
  asc: { ext: '.asc', mime: 'text/plain' },
  kicad_sch: { ext: '.kicad_sch', mime: 'text/plain' },
  cir: { ext: '.cir', mime: 'text/plain' },
};
export const MAX_BYTES = 4e6;
const NOTE_ROWS = 60;

const snap = (p) => ({ x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID });
const down = (v) => Math.floor(v / GRID) * GRID;   // the offset is a whole number of grid steps, so every pin stays on the grid (as CRTODRAWING does)
const msg = (key, vars = {}) => ({ key, vars });
const fileKey = (k) => (k && k.startsWith('files.') ? 'circuit.' + k : k);

/** Which kind of file is this? By its name, and for a plain .json by what it holds. */
export function kindOfFile(name, text = '') {
  const n = String(name || '').toLowerCase();
  if (n.endsWith('.circuit.json')) return 'circuit';
  if (n.endsWith('.asc')) return 'asc';
  if (n.endsWith('.kicad_sch')) return 'kicad_sch';
  if (n.endsWith('.json')) { try { const o = JSON.parse(text); if (o && o.format === S.FORMAT) return 'circuit'; } catch { /* not ours */ } return null; }
  const f = IX.detect(name, text);
  return f === 'asc' || f === 'kicad_sch' ? f : null;
}

/** The rows an opened file lists as notes (what we have no part for, cards, analyses), as the Open panel of the window lists them. */
export function noteRows(plan, problems = []) {
  const rows = [];
  for (const n of plan.notes || []) rows.push({ kind: n.kind === 'directive' ? 'directive' : n.kind, text: n.text, why: n.why, name: n.name });
  for (const d of plan.directives || []) rows.push({ kind: 'card', text: d.text, why: d.kind === 'analysis' ? 'analysis' : d.consumed ? 'modelused' : 'card' });
  (plan.parts || []).forEach((p) => { for (const pn of p.notes || []) rows.push({ kind: 'part', text: (p.tag || p.type) + ': ' + pn.text, why: pn.why }); });
  for (const pr of problems) if (pr.key === 'files.nopart') rows.push({ kind: 'part', text: pr.vars?.type || '', why: 'nopart' });
  return rows;
}

/**
 * Read a circuit file (bytes or text). → { sheet, kind, rows, problems: [{key, vars}], info } with sheet null when it cannot be read.
 * `rows` are the notes the reader lists; `info` is what must travel with the circuit to write them back ({ format, notes, directives, analyses }).
 */
export function readCircuitFile(data, name = '', kind = null) {
  const bytes = typeof data === 'string' ? data.length : (data && data.byteLength) || 0;
  if (bytes > MAX_BYTES) return { sheet: null, kind: null, rows: [], problems: [msg('circuit.toobig')] };
  const text = typeof data === 'string' ? data : IX.decodeText(data);
  kind = kind || kindOfFile(name, text);
  const base = String(name || '').replace(/^.*[\\/]/, '').replace(/\.circuit\.json$/i, '').replace(/\.[^.]*$/, '').slice(0, 60);
  if (!kind || !KINDS[kind] || kind === 'cir') return { sheet: null, kind: null, rows: [], problems: [msg('circuit.files.unknown')] };
  if (kind === 'circuit') {
    const r = S.fromFile(text);
    if (!r.sheet) return { sheet: null, kind, rows: [], problems: r.problems.map((p) => msg(p.key, p.vars)) };
    if (!r.sheet.name) r.sheet.name = base;
    const ix = r.sheet.interchange || null, rows = [];
    for (const n of ix?.notes || []) rows.push({ kind: n.kind === 'directive' ? 'directive' : n.kind, text: n.text, why: n.why, name: n.name });
    for (const d of ix?.directives || []) rows.push({ kind: 'card', text: d.text, why: d.kind === 'analysis' ? 'analysis' : 'card' });
    return { sheet: r.sheet, kind, rows, problems: r.problems.length ? [msg('file.dropped', { n: r.problems.length })] : [], info: ix };
  }
  const r = IX.FORMATS[kind].read(kind === 'asc' ? data : text);
  if (!r.plan) return { sheet: null, kind, rows: [], problems: r.problems.map((p) => msg(fileKey(p.key), p.vars)) };
  const { sheet, problems } = planToSheet(r.plan, base);
  const info = { format: kind, notes: r.plan.notes, directives: r.plan.directives, analyses: r.plan.analyses };
  sheet.interchange = info;
  const rows = noteRows(r.plan, problems), out = [];
  if (kind === 'asc') out.push(msg('circuit.files.asc.honest'));
  for (const p of [...r.problems, ...problems].filter((x) => x.key && x.key.startsWith('files.') && x.key !== 'files.nopart')) out.push(msg(fileKey(p.key), p.vars));
  return { sheet, kind, rows, problems: out, info };
}

/** The circuit as the text of a file. opts: { interchange (what the reader listed), analysis: undefined (keep the file's own) | null | { type, tstop, tstep, fstart, fstop, perDecade } }. */
export function writeCircuitFile(sheet, kind, { interchange = null, analysis } = {}) {
  if (!KINDS[kind]) throw new Error('unknown kind ' + kind);   // i18n-ignore: a programming error
  const inf = interchange || sheet.interchange || null;
  if (kind === 'cir') return { text: toDeck(sheet), kind, ext: KINDS.cir.ext, mime: KINDS.cir.mime, problems: [], parts: sheet.symbols.length };
  if (kind === 'circuit') {
    const keep = sheet.interchange; if (inf) sheet.interchange = inf;
    try { return { text: JSON.stringify(S.toFile(sheet), null, 1), kind, ext: KINDS.circuit.ext, mime: KINDS.circuit.mime, problems: [], parts: sheet.symbols.length }; }
    finally { sheet.interchange = keep; }
  }
  const same = !!inf && inf.format === kind;
  const directives = [];
  for (const d of (same ? inf.directives || [] : inf ? (inf.directives || []).filter((d2) => d2.kind !== 'analysis') : [])) {
    if (d.kind !== 'analysis') directives.push(d); else if (analysis === undefined) directives.push(d);
  }
  if (analysis && analysis.type && analysis.type !== 'none') directives.push({ text: IX.analysisCard(analysis), kind: 'analysis' });
  const plan = sheetToPlan(sheet, { directives, notes: inf ? inf.notes || [] : [] });
  const r = IX.FORMATS[kind].write(plan);
  return { text: r.text, kind, ext: KINDS[kind].ext, mime: KINDS[kind].mime, problems: r.problems.map((p) => msg(fileKey(p.key), p.vars)), skipped: r.skipped, plan,
    parts: plan.parts.length - r.skipped.filter((s) => s.kind === 'part').length };
}

/** The box (drawing units) of what a scan holds, grown by a margin; null when it holds nothing. */
export function circuitBox(sc, margin = 3 * GRID) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { if (Number.isFinite(x) && Number.isFinite(y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } };
  for (const p of sc.parts) { add(p.e.x, p.e.y); for (const q of p.pins) add(q.x, q.y); }
  for (const w of sc.wires) for (const q of w.pts) add(q.x, q.y);
  for (const n of sc.names) add(n.at.x, n.at.y);
  return Number.isFinite(x0) ? { x0: x0 - margin, y0: y0 - margin, x1: x1 + margin, y1: y1 + margin } : null;
}
const overlaps = (a, b) => !!a && !!b && a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const srcOf = (doc) => ({ map: doc.space, blocks: doc.blocks });

/** Does the drawing's current space hold a circuit? → { holds, parts, wires, box } */
export function holdsCircuit(doc) {
  const sc = scanDrawing(srcOf(doc));
  return { holds: sc.parts.length > 0 || sc.wires.length > 0, parts: sc.parts.length, wires: sc.wires.length, box: circuitBox(sc) };
}

/**
 * Put a sheet on the drawing with its top left at `at` (snapped to the grid), in one undo step.
 * A drawing that already holds a circuit takes a second one only at a point given and clear of the first; otherwise nothing is added and the answer says why.
 * → { ok, info, warnings, messages } or { ok: false, reason: 'holds' | 'overlap' | 'empty', messages }
 */
export function placeSheet(doc, sheet, at) {
  if (!sheet || !sheet.symbols.length) return { ok: false, reason: 'empty', messages: [msg('circuit.dfiles.empty')] };
  const held = holdsCircuit(doc);
  if (held.holds && !at) return { ok: false, reason: 'holds', messages: [msg('circuit.dfiles.holds.nopoint', { parts: held.parts })] };
  const p = snap(at || { x: 0, y: 0 }), b = S.bounds(sheet);
  const content = sheetToContent(sheet, { x: p.x - down(b.x0), y: p.y + down(b.y0) });
  if (held.holds && overlaps(held.box, circuitBox(scanDrawing(contentSource(content))))) return { ok: false, reason: 'overlap', messages: [msg('circuit.dfiles.overlap')] };
  if (content.warnings.some((w) => w.key === 'circuit.draw.wirecontact') && !sameNets(sheet, content)) return { ok: false, reason: 'contact', messages: [msg('circuit.dfiles.contact')] };
  placeContent(doc, content, { map: doc.space, label: 'CRFILES' });
  const messages = content.warnings.map((w) => msg(w.key, w.vars));
  return { ok: true, info: content.info, warnings: content.warnings, messages: [...(held.holds ? [msg('circuit.dfiles.second')] : []), ...messages], content };
}

/** Would the content, read back, join exactly the pins the sheet joins? (Only asked when the writer warned that a wire touches another net.) */
function sameNets(sheet, content) {
  const read = readSheet(contentSource(content)), inv = new Map();
  const parts = sheet.symbols.filter((s) => PARTS[s.type]);
  parts.forEach((s, i) => inv.set(s.id, read.info.symOfEntity.get(i + 1)));
  const key = (sch, map) => buildNets(sch).nets.map((n) => n.pins.map((r) => { const k = r.lastIndexOf('.'); return (map ? map.get(r.slice(0, k)) : r.slice(0, k)) + r.slice(k); }).filter((x) => !x.startsWith('undefined')).sort().join(' ')).filter((x) => x.includes(' ')).sort().join('|');
  const back = new Map([...inv].map(([a, b]) => [b, a]));
  return key(sheet) === key(read.sheet, back);
}

/** A crude box of every entity of a space (for putting an imported circuit beside what is there). */
export function extentsOf(map) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { if (Number.isFinite(x) && Number.isFinite(y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } };
  for (const e of map instanceof Map ? map.values() : map || []) {
    add(e.x, e.y); add(e.x1, e.y1); add(e.x2, e.y2); add(e.cx, e.cy);
    if (Array.isArray(e.pts)) for (const q of e.pts) add(q.x, q.y);
  }
  return Number.isFinite(x0) ? { x0, y0, x1, y1 } : null;
}

// ------------------------------------------------------------------------------------------------ lessons: files and the add-on's loader
/** A loader of lesson files by id: readText(name) → text | Promise<text> (the page fetches, a test reads the folder). */
export function lessonLoader(readText) {
  let index = null; const cache = new Map();
  const load = async () => { if (!index) { const j = JSON.parse(await readText('index.json')); index = { lessons: j.lessons || [], exercises: j.exercises || [] }; } return index; };
  return {
    index: load,
    async byId(id) {
      const ix = await load(), row = [...ix.lessons, ...ix.exercises].find((r) => r.id === id || r.file === id);
      if (!row || !/^[\w.-]+\.json$/.test(row.file)) return null;
      if (!cache.has(row.file)) cache.set(row.file, L.readLessonFile(await readText(row.file)));
      const r = cache.get(row.file);
      return r.file ? { file: r.file, problems: r.problems } : null;
    },
  };
}

/** The sheet a lesson step expects (null when the step has no circuit). */
export function stepSheet(file, stepNo) {
  const c = L.resolveCircuit(file.steps, stepNo);
  return c ? L.buildSheet(c, file.vars, file.title).sheet : null;
}

/**
 * Check a step by measurement. `source` is the switch: { sheet } reads the add-on's own sheet, { doc } reads the circuit from the drawing.
 * The measuring logic is learncore's (runChecks), unchanged. → { rows, ok, problems } (problems: what reading the drawing had to say)
 */
export function checkStep(file, stepNo, source) {
  const st = file.steps[stepNo];
  if (!st) return { rows: [], ok: false, problems: [msg('circuit.dfiles.nostep', { n: stepNo + 1 })] };
  let sheet, problems = [];
  if (source && source.doc) { const r = readSheet(srcOf(source.doc), { name: file.title }); sheet = r.sheet; problems = r.problems.map((p) => msg(p.key, p.vars)); }
  else sheet = source && source.sheet;
  const rows = L.runChecks(sheet, st.checks, file.vars);
  return { rows, ok: rows.length > 0 && rows.every((r) => r.ok), problems };
}

// ------------------------------------------------------------------------------------------------ the whole
export function createFilesDrawing({ getSheet = () => null, storage = null, readLessonText = null, rng = Math.random } = {}) {
  // what an opened .asc / .kicad_sch file listed as notes has to travel with the circuit: kept here (and in the add-on's storage) under the tags of the circuit
  const sigOf = (sch) => sch.symbols.map((s) => s.tag).filter(Boolean).sort().join(',');
  let kept = null;
  const stored = () => { try { const j = storage && storage.get('files.dimp'); return typeof j === 'string' ? JSON.parse(j) : j || null; } catch { return null; } };
  const keep = (sheet, info) => {
    kept = info ? { sig: sigOf(sheet), info } : null;
    try { if (storage) storage.set('files.dimp', kept ? JSON.stringify(kept).slice(0, 900000) : ''); } catch { /* storage is a convenience */ }
  };
  const keptFor = (sheet) => { const k = kept || stored(); return k && k.sig === sigOf(sheet) && k.info ? k.info : null; };
  const loader = readLessonText ? lessonLoader(readLessonText) : null;
  let fault = null;   // { file, fault } while a fault exercise runs

  const api = {
    keptFor,

    /** A file's data onto the drawing at a point. → { ok, messages, rows, kind, info } */
    openInto(doc, data, name, at) {
      const r = readCircuitFile(data, name);
      if (!r.sheet) return { ok: false, messages: r.problems, rows: [], kind: r.kind };
      if (!r.sheet.symbols.length) return { ok: false, messages: [msg('circuit.dfiles.empty', { name }), ...r.problems], rows: r.rows, kind: r.kind };
      const p = placeSheet(doc, r.sheet, at);
      if (!p.ok) return { ok: false, messages: p.messages, rows: [], kind: r.kind, reason: p.reason };
      if (r.info) keep(readSheet(srcOf(doc)).sheet, r.info); else keep(r.sheet, null);
      if (r.sheet.erc) setDocErc(doc, r.sheet.erc);
      return { ok: true, kind: r.kind, rows: r.rows, info: p.info, sheet: r.sheet, messages: [msg('circuit.dfiles.opened', { name: String(name || '').replace(/^.*[\\/]/, ''), parts: p.info.parts, wires: p.info.wires, names: p.info.names }), ...r.problems, ...p.messages] };
    },

    /** The circuit read from the drawing as a file. kind: circuit | asc | kicad_sch | cir. → { ok, text, ext, mime, filename, messages } */
    saveFrom(doc, kind, opts = {}) {
      const read = readSheet(srcOf(doc), { name: String(opts.name || doc.meta?.name || 'circuit') });
      const problems = read.problems.map((p) => msg(p.key, p.vars));
      if (!read.sheet.symbols.length) return { ok: false, messages: [msg('circuit.dfiles.save.empty'), ...problems] };
      read.sheet.erc = docErc(doc);
      const w = writeCircuitFile(read.sheet, kind, { interchange: keptFor(read.sheet), analysis: opts.analysis });
      const filename = (String(opts.name || doc.meta?.name || 'circuit').replace(/[^\w.-]+/g, '-') || 'circuit') + w.ext;
      return { ...w, ok: true, filename, sheet: read.sheet, messages: [msg('circuit.dfiles.saved', { parts: w.parts, name: filename }), ...problems, ...w.problems] };
    },

    /** The circuit kept in the add-on (its own sheet) onto the drawing. Once: a drawing that holds a circuit is not given a second one on top. */
    keptToDrawing(doc, at) {
      const sheet = getSheet();
      if (!sheet || !sheet.symbols.length) return { ok: false, messages: [msg('circuit.draw.nosheet')] };
      const p = placeSheet(doc, sheet, at);
      if (!p.ok) return { ok: false, messages: p.messages, reason: p.reason };
      if (sheet.interchange) keep(readSheet(srcOf(doc)).sheet, sheet.interchange);
      if (sheet.erc) setDocErc(doc, sheet.erc);
      return { ok: true, info: p.info, messages: [msg('circuit.draw.done.todrawing', p.info), ...p.messages] };
    },

    /** What the registry's importer hands the app: { layers, blocks, entities } (placed beside what is there), or a thrown refusal in words. */
    importContent(doc, data, name, t) {
      const r = readCircuitFile(data, name);
      const say = (m) => (t ? t(m.key, m.vars) : m.key);
      if (!r.sheet) throw new Error(r.problems.map(say).join(' '));
      if (!r.sheet.symbols.length) throw new Error(say(msg('circuit.dfiles.empty', { name })));
      const held = holdsCircuit(doc);
      if (held.holds) throw new Error(say(msg('circuit.dfiles.holds.nopoint', { parts: held.parts })));
      const box = extentsOf(doc.space), b = S.bounds(r.sheet);
      const at = snap(box ? { x: box.x1 + 6 * GRID, y: box.y1 } : { x: 0, y: 0 });
      const content = sheetToContent(r.sheet, { x: at.x - down(b.x0), y: at.y + down(b.y0) });
      if (r.info) keep({ symbols: contentTags(content) }, r.info);
      return { layers: Object.entries(LAYER_COLORS).map(([n, color]) => ({ name: n, color })), blocks: content.blocks, entities: content.entities, rows: r.rows, messages: [...r.problems, ...content.warnings.map((w) => msg(w.key, w.vars))] };
    },

    // ---- lessons
    async lessonToDrawing(id, at, { doc, step = 0, file = null } = {}) {
      const got = file ? { file } : loader && (await loader.byId(id));
      if (!got || !got.file || got.file.exercise) return { ok: false, messages: [msg('circuit.dfiles.lesson.missing', { id: String(id).slice(0, 40) })] };
      const sheet = stepSheet(got.file, step);
      if (!sheet) return { ok: false, messages: [msg('circuit.dfiles.lesson.nocircuit', { n: step + 1 })] };
      const p = placeSheet(doc, sheet, at);
      if (!p.ok) return { ok: false, messages: p.messages, reason: p.reason };
      return { ok: true, file: got.file, sheet, info: p.info, messages: [msg('circuit.dfiles.lesson.placed', { title: got.file.title, n: step + 1 }), ...p.messages] };
    },
    async checkStepFromDrawing(id, step, { doc, file = null } = {}) {
      const got = file ? { file } : loader && (await loader.byId(id));
      if (!got || !got.file || got.file.exercise) return { ok: false, rows: [], problems: [msg('circuit.dfiles.lesson.missing', { id: String(id).slice(0, 40) })] };
      return checkStep(got.file, step, { doc });
    },

    // ---- find the fault: the fault goes to the solver netlist only
    async startFaultFromDrawing(id, at, { doc, file = null, rng: r2 = rng } = {}) {
      const got = file ? { file } : loader && (await loader.byId(id));
      if (!got || !got.file || !got.file.exercise) return { ok: false, messages: [msg('circuit.dfiles.lesson.missing', { id: String(id).slice(0, 40) })] };
      L.clearFault();
      const s = L.startExercise(got.file, r2);
      const p = placeSheet(doc, s.sheet, at);
      if (!p.ok) return { ok: false, messages: p.messages, reason: p.reason };
      fault = { file: got.file, fault: s.fault };
      L.setFault(s.fault);   // the netlist the solver builds carries it from here; the drawing is the healthy circuit
      return { ok: true, file: got.file, fault: { ...s.fault }, info: p.info, messages: [msg('circuit.dfiles.fault.started', { title: got.file.title }), ...p.messages] };
    },
    /** What the probes read on the circuit as drawn, with the fault (default) or without it (healthy: true). */
    faultReadings(doc, { healthy = false } = {}) {
      if (!fault) return null;
      return L.readProbes(fault.file, readSheet(srcOf(doc), { name: fault.file.title }).sheet, healthy ? null : fault.fault);
    },
    faultAnswer(ans) { return fault ? L.judgeAnswer(fault.fault, ans) : null; },
    endFault() { L.clearFault(); fault = null; },
    activeFault: () => (fault ? { ...fault.fault } : null),
  };
  return api;
}

const contentTags = (content) => content.entities.filter((e) => e.type === 'insert' && e.attrs && e.attrs.TAG).map((e) => ({ tag: String(e.attrs.TAG).replace(/\s+/g, '') }));
void PARTS; void hasPart;
