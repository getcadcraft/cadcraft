/* SPDX-License-Identifier: Apache-2.0 */
/**
 * files.js — open and save schematic files of two other kinds in the Circuit simulation add-on (0.12 CL.7): .asc (plain text; read from example files, not from
 * a published specification) and .kicad_sch (the project's published S-expression format). The engine is lib/schematic/interchange (DOM-free, a plan in, a plan out);
 * this file turns a plan into a circuit sheet and back, and draws the small panel. Everything we have no part for is listed with its original text and written back
 * word for word when the sheet is saved in the same kind of file, for as long as the sheet stays in this browser and, since round 2, in our own .circuit.json file too (core/sheet.js cleanInterchange).
 *   sheetToPlan(sch, opts) → plan      planToSheet(plan, name) → { sheet, problems }
 */
import * as S from './sheet.js';
import { PARTS, rotate, defaults, hasPart } from './parts.js';
import { buildNets } from '../lib/schematic/index.js';
import * as IX from '../lib/schematic/interchange/index.js';
import { msg } from './messages.js';

const SPAN = (arr) => [arr.reduce((s, v) => s + v[0], 0) / arr.length, arr.reduce((s, v) => s + v[1], 0) / arr.length];
/** Round to the grid, a tie going down: a file's pin pairs sit half a step off our grid, and saving then opening must not move a part a step each time. */
const snapTie = (v) => Math.ceil(v / S.snap(20) - 0.5 - 1e-9) * S.snap(20);
const isGnd = (n) => n === '0' || /^gnd$/i.test(n);

/** Our sheet → a plan. Instruments and parts of ours that no file has become comments or are listed by the writer. */
export function sheetToPlan(sch, { directives = [], notes = [] } = {}) {
  const parts = [], idx = new Map(), extraNotes = [];
  for (const s of sch.symbols) {
    const def = PARTS[s.type];
    if (!def || s.type === 'GND' || s.type === 'JUNCTION') continue;
    if (def.group === 'instrument') { const p = S.pinPos(sch, s.id + '.in'); extraNotes.push({ kind: 'comment', text: `${s.tag} (${s.type.toLowerCase()})`, raw: [], why: 'instrument', format: 'cc', _pin: s.id + '.in', _p: p }); continue; }
    const values = {}; for (const k of Object.keys(s.attrs)) if (!['x', 'y', 'rot'].includes(k)) values[k] = String(s.attrs[k]);
    const pins = {}; for (const pin of def.pins) { const p = S.pinPos(sch, s.id + '.' + pin.id); pins[pin.id] = [p.x, p.y]; }
    idx.set(s.id, parts.length);
    parts.push({ type: s.type, tag: s.tag, values, x: s.attrs.x, y: s.attrs.y, pins });
  }
  const built = buildNets(sch), nets = [];
  for (const n of built.nets) {
    const pins = [];
    for (const r of n.pins) { const i = r.lastIndexOf('.'), k = idx.get(r.slice(0, i)); if (k !== undefined) pins.push([k, r.slice(i + 1)]); }
    const gnd = n.pins.some((r) => sch.symbol(r.slice(0, r.lastIndexOf('.')))?.type === 'GND') || n.names.some(isGnd);
    if (pins.length) nets.push({ name: gnd ? '' : (n.labelled ? n.name : ''), ground: gnd, pins });
    for (const e of extraNotes) if (e._pin && n.pins.includes(e._pin) && !e._net) e._net = n.labelled ? n.name : '';
  }
  for (const e of extraNotes) { if (e._net) e.text += msg('circuit.files.on_net', { net: e._net }); delete e._pin; delete e._p; delete e._net; }
  return { format: 'cc', title: sch.name || '', parts, nets, notes: [...notes, ...extraNotes], directives, analyses: [] };
}

/** A plan → our sheet. Pins are joined by wires pin to pin (a chain through the pins of a net, nearest first); ground gets a ground symbol under each of its pins. */
export function planToSheet(plan, name = '') {
  const sch = S.newSheet(name), problems = [], refs = [];   // refs[i] = symbol id of plan part i
  plan.parts.forEach((p, i) => {
    if (!hasPart(p.type)) { problems.push({ key: 'files.nopart', vars: { type: p.type } }); refs[i] = null; return; }
    const def = PARTS[p.type], ours = {}, ids = Object.keys(p.pins).filter((id) => def.pins.some((q) => q.id === id));
    for (const id of ids) { const q = def.pins.find((x) => x.id === id); ours[id] = [q.x, q.y]; }
    const { rot } = bestRot(ours, p.pins, ids);
    const oc = SPAN(ids.map((id) => rotate(ours[id][0], ours[id][1], rot))), tc = SPAN(ids.map((id) => p.pins[id]));
    const keep = defaults(p.type), vals = {};
    for (const k of Object.keys(keep)) if (p.values && p.values[k] !== undefined) vals[k] = String(p.values[k]);
    const sym = S.placePart(sch, p.type, snapTie(tc[0] - oc[0]), snapTie(tc[1] - oc[1]), rot, vals);
    const tag = String(p.tag || '').replace(/\s+/g, '').slice(0, 20);
    if (tag && !sch.symbols.some((x) => x !== sym && x.tag === tag)) sym.tag = tag;
    refs[i] = sym.id;
  });
  for (const n of plan.nets) {
    const pins = n.pins.map(([i, id]) => ({ ref: refs[i] && refs[i] + '.' + id, p: refs[i] && S.pinPos(sch, refs[i] + '.' + id) })).filter((x) => x.ref && x.p);
    if (!pins.length) continue;
    if (n.ground) {
      for (const q of pins) { const g = S.placePart(sch, 'GND', q.p.x, q.p.y + 40); S.connect(sch, q.ref, g.id + '.g'); }
      continue;
    }
    pins.sort((a, b) => a.p.x - b.p.x || a.p.y - b.p.y);
    for (let k = 0; k + 1 < pins.length; k++) {
      // a wire of ours runs horizontal from its first pin and then vertical: start at the end whose path keeps clear of other nets' pins
      const a = pins[k], b = pins[k + 1], mine = new Set(pins.map((q) => q.ref)), seg = (p, q) => [[p.x, p.y, q.x, p.y], [q.x, p.y, q.x, q.y]];
      const hits = (from, to) => S.allPins(sch).some((q) => !mine.has(q.ref) && seg(from, to).some(([x1, y1, x2, y2]) => (x1 === x2 ? q.x === x1 && q.y >= Math.min(y1, y2) && q.y <= Math.max(y1, y2) : q.y === y1 && q.x >= Math.min(x1, x2) && q.x <= Math.max(x1, x2))));
      if (hits(a.p, b.p) && !hits(b.p, a.p)) S.connect(sch, b.ref, a.ref); else S.connect(sch, a.ref, b.ref);
    }
    if (n.name) S.setNetName(sch, pins[0].ref, n.name);
  }
  return { sheet: sch, problems, refs };
}
function bestRot(ours, theirs, ids) {
  if (!ids.length) return { rot: 0 };
  const oc = SPAN(ids.map((i) => ours[i])), tc = SPAN(ids.map((i) => theirs[i]));
  let best = { rot: 0, err: Infinity };
  for (let q = 0; q < 4; q++) { let err = 0; for (const i of ids) { const [rx, ry] = rotate(ours[i][0] - oc[0], ours[i][1] - oc[1], q); err += Math.hypot(rx - (theirs[i][0] - tc[0]), ry - (theirs[i][1] - tc[1])); } if (err < best.err - 1e-9) best = { rot: q, err }; }
  return best;
}

const ARGS = ['tstop', 'tstep', 'fstart', 'fstop', 'perDecade'];
const sameNum = (a, b) => { const x = IX.valueOf(a), y = IX.valueOf(b); return Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= 1e-9 * Math.max(Math.abs(x), Math.abs(y), 1e-300); };

/**
 * mountFiles(doc, { t, getSheet, setSheet, download, storage }) → { el, importText(text, name, fmt), exportText(fmt), last }
 * The panel is one folding section. `setSheet` replaces the sheet shown in the editor (the add-on's own "fresh").
 */
export function mountFiles(doc, { t, getSheet, setSheet, download, storage }) {
  const h = (tag, attrs = {}, kids = []) => { const e = doc.createElement(tag); for (const k in attrs) { if (k === 'text') e.textContent = attrs[k]; else if (attrs[k] !== false && attrs[k] !== undefined) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); } e.append(...kids.filter(Boolean)); return e; };
  const btn = (key, run, attrs = {}) => { const b = h('button', { type: 'button', class: 'cr-btn btn-line btn-xs-cc', text: t(key), ...attrs }); b.addEventListener('click', run); return b; };
  const note = (key, vars, cls = 'cr-note') => h('p', { class: cls, text: t(key, vars || {}) });
  const out = h('div', { class: 'cr-results', 'data-cr-out': 'files', 'aria-live': 'polite' });
  const kept = (k) => { try { return storage && storage.get(k); } catch { return null; } };
  const keep = (k, v) => { try { storage && storage.set(k, v); } catch { /* storage is a convenience */ } };
  const sigOf = (sch) => sch.symbols.map((s) => s.tag).sort().join(',');
  let last = null;
  const attach = (sch, info) => { sch.interchange = info; keep('files.imp', JSON.stringify({ sig: sigOf(sch), info }).slice(0, 900000)); };
  const info = (sch) => {
    if (sch.interchange) return sch.interchange;
    try { const j = kept('files.imp'); const o = typeof j === 'string' ? JSON.parse(j) : j; if (o && o.sig === sigOf(sch) && o.info) { sch.interchange = o.info; return o.info; } } catch { /* nothing kept */ }
    return null;
  };
  const arg = (k) => doc.querySelector('[data-cr-arg="' + k + '"]');
  const curArgs = () => Object.fromEntries(ARGS.map((k) => [k, (arg(k)?.value || '').trim()]));
  const sel = h('select', { class: 'field-cc',  id: 'cr-files-an', 'data-cr-files': 'analysis' }, ['tran', 'ac', 'op', 'none'].map((v) => h('option', { value: v, text: t('circuit.files.an.' + v) })));
  sel.value = 'tran';
  const fillNotes = (rows) => {
    const list = h('ul', { class: 'cr-fileslist', 'data-cr-files-list': '1' });
    for (const r of rows.slice(0, 60)) list.append(h('li', { 'data-cr-files-note': r.kind }, [h('strong', { text: t('circuit.files.kind.' + r.kind) + ': ' }), h('code', { text: String(r.text).slice(0, 160) }), h('span', { text: ' ' + t('circuit.files.why.' + r.why, { name: r.name || '' }) })]));
    if (rows.length > 60) list.append(h('li', { text: t('circuit.more', { n: rows.length - 60 }) }));
    return list;
  };

  /** Read a file's text (or bytes) as a plan and show it as the sheet. */
  const importText = (data, name, fmt) => {
    out.textContent = '';
    const text = typeof data === 'string' ? data : IX.decodeText(data);
    fmt = fmt || IX.detect(name, text);
    if (!fmt) { out.append(note('circuit.files.unknown', null, 'cr-warn')); return null; }
    const r = IX.FORMATS[fmt].read(fmt === 'asc' ? data : text);
    if (!r.plan) { for (const p of r.problems) out.append(note(p.key.startsWith('files.') ? 'circuit.' + p.key : p.key, p.vars, 'cr-warn')); return null; }
    const base = String(name || '').replace(/^.*[\\/]/, '').replace(/\.[^.]*$/, '').slice(0, 60), plan = r.plan;
    const { sheet, problems } = planToSheet(plan, base);
    const rows = [];
    for (const n of plan.notes) rows.push({ kind: n.kind === 'directive' ? 'directive' : n.kind, text: n.text, why: n.why, name: n.name });
    for (const d of plan.directives) rows.push({ kind: 'card', text: d.text, why: d.kind === 'analysis' ? 'analysis' : d.consumed ? 'modelused' : 'card' });
    plan.parts.forEach((p, i) => { for (const pn of p.notes || []) rows.push({ kind: 'part', text: (p.tag || p.type) + ': ' + pn.text, why: pn.why }); });
    for (const pr of problems) rows.push({ kind: 'part', text: pr.vars?.type || '', why: 'nopart' });
    // analysis cards set the panel inputs
    const an = plan.analyses.find((a) => a.type === 'tran') || plan.analyses[0];
    for (const a of plan.analyses) for (const k of ARGS) if (a[k] !== undefined && arg(k) && (a.type === 'tran' ? ['tstop', 'tstep'] : a.type === 'ac' ? ['fstart', 'fstop', 'perDecade'] : []).includes(k)) { arg(k).value = a[k]; arg(k).dispatchEvent(new Event('change', { bubbles: true })); }
    sel.value = an ? an.type : 'none';
    attach(sheet, { format: fmt, notes: plan.notes, directives: plan.directives, analyses: plan.analyses, applied: curArgs() });
    setSheet(sheet);
    sheet.interchange = sheet.interchange || { format: fmt, notes: plan.notes, directives: plan.directives, analyses: plan.analyses, applied: curArgs() };
    last = { fmt, plan, rows, problems: [...r.problems, ...problems] };
    out.append(note('circuit.files.read', { name: base || fmt, parts: plan.parts.filter((p) => hasPart(p.type)).length, nets: plan.nets.length, kept: rows.length }));
    if (fmt === 'asc') out.append(note('circuit.files.asc.honest'));
    for (const p of last.problems.filter((x) => x.key && x.key.startsWith('files.') && x.key !== 'files.nopart')) out.append(note('circuit.' + p.key, p.vars, 'cr-warn'));
    if (rows.length) out.append(note('circuit.files.listed', { n: rows.length }), fillNotes(rows));
    return last;
  };

  /** The current sheet as the text of a file. */
  const exportText = (fmt) => {
    const sch = getSheet(), inf = info(sch);
    const cur = curArgs(), choice = sel.value, directives = [];
    const same = inf && inf.format === fmt;
    const imported = same ? inf.directives || [] : (inf ? (inf.directives || []).filter((d) => d.kind !== 'analysis') : []);
    for (const d of imported) if (d.kind !== 'analysis') directives.push(d);
    if (choice !== 'none') {
      const a = { type: choice, ...cur }, orig = same && (inf.analyses || []).find((x) => x.type === choice);
      const fields = choice === 'tran' ? ['tstop', 'tstep'] : choice === 'ac' ? ['fstart', 'fstop', 'perDecade'] : [];
      if (orig && fields.every((k) => sameNum(orig[k], cur[k]))) { const od = imported.find((d) => d.kind === 'analysis' && IX.analysisCard && d.text === orig.card); if (od) directives.push(od); else directives.push({ text: IX.analysisCard(a), kind: 'analysis' }); }
      else directives.push({ text: IX.analysisCard(a), kind: 'analysis' });
    }
    const plan = sheetToPlan(sch, { directives, notes: same || inf ? (inf.notes || []) : [] });
    const r = IX.FORMATS[fmt].write(plan);
    return { ...r, plan };
  };
  const doOpen = (fmt, accept) => { const input = Object.assign(doc.createElement('input'), { type: 'file', accept, hidden: true }); input.addEventListener('change', async () => { const f = input.files && input.files[0]; input.remove(); if (!f) return; if (f.size > 4e6) { out.textContent = ''; out.append(note('circuit.toobig', null, 'cr-warn')); return; } importText(new Uint8Array(await f.arrayBuffer()), f.name, fmt); }); doc.body.append(input); input.click(); };
  const doSave = (fmt) => {
    const sch = getSheet(), r = exportText(fmt); out.textContent = '';
    download(((sch.name || 'circuit').replace(/[^\w.-]+/g, '-') || 'circuit') + IX.FORMATS[fmt].ext, r.text, IX.FORMATS[fmt].mime);
    out.append(note('circuit.files.saved', { parts: r.plan.parts.length - r.skipped.filter((s) => s.kind === 'part').length, ext: IX.FORMATS[fmt].ext }));
    for (const p of r.problems) out.append(note('circuit.' + p.key, p.vars, 'cr-warn'));
  };
    const body = [
    note('circuit.files.intro'),
    h('div', { class: 'cr-row' }, [
      btn('circuit.files.open.asc', () => doOpen('asc', '.asc'), { 'data-cr-files-act': 'open-asc' }),
      btn('circuit.files.open.kicad', () => doOpen('kicad_sch', '.kicad_sch'), { 'data-cr-files-act': 'open-kicad' }),
      btn('circuit.files.save.asc', () => doSave('asc'), { 'data-cr-files-act': 'save-asc' }),
      btn('circuit.files.save.kicad', () => doSave('kicad_sch'), { 'data-cr-files-act': 'save-kicad' }),
    ]),
    h('label', { class: 'cr-f', for: 'cr-files-an' }, [h('span', { text: t('circuit.files.an.label') }), sel]),
    note('circuit.files.asc.honest'),
    out,
  ];
  const el = h('details', { class: 'cr-fold', 'data-cr-tool': 'files' }, [h('summary', {}, [h('span', { text: t('circuit.files.title') }), h('i', { class: 'bi bi-chevron-right', 'aria-hidden': 'true' })]), h('div', { class: 'cr-foldbody' }, body)]);
  return { el, importText, exportText, last: () => last, select: sel };
}
