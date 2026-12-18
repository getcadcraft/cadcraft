/* SPDX-License-Identifier: Apache-2.0 */
/**
 * panel.js — the Board design panel (0.12 EC.1), the same in every host. The only file of the add-on that builds page elements, and only inside
 * mountPanel(). Text is always set as text, never as HTML. Every word comes from host.t (lang/en.json, keys boards.*).
 *
 * mountPanel(root, host) → { board(), boardJson(), setBoard(json, label), run(what, …), state(), readBack(found), unmount() }
 * host = { t(key, vars), storage: { get(k), set(k, v) }, download(name, data, type), problems?: { set(list) },
 *          actions: [{ id, label, run(ctx) → text to show | Promise }], sources: [{ id, label, run() → { netlist } | { error } | Promise }], notes?: [text] }
 * 0.12 CL.4: the Board step "Build the board" (one step from the open circuit: footprints, outline, placement, routing, rule check, the drawing, and a plain statement of any nets left
 * unrouted) and the "3D view" section (board3d.js + view3d.js: turn with the pointer, zoom, standard views, a PNG out). A source may also return { placeholders, unconnected }.
 * ctx handed to an action = { board (the live Board), ents (boarddraw entities), panel (the last panel result or null), panelEnts, api (this object) }.
 */
import * as E from './lib/index.js';
import { trackEditor } from './trackedit.js';
import { readKicadPcb, writeKicadPcb } from './lib/interchange/kicad-pcb.js';

const D = E.boarddraw, NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'className') n.className = v; else if (k.startsWith('on')) n[k] = v; else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? '' : String(v)); }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}
const sv = (name, attrs = {}) => { const n = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };
const CSS = `
.bd-panel{display:grid;grid-template-columns:minmax(0,1fr);gap:.55rem;font-size:.9em;min-width:0;max-width:100%;overflow-wrap:anywhere}
.bd-panel p{white-space:normal;margin:.2rem 0}
.bd-panel details{border:1px solid var(--line,#7a8796);border-radius:4px;padding:.3rem .5rem}
.bd-panel summary{cursor:pointer;font-weight:600;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:.5rem}
.bd-panel summary::-webkit-details-marker{display:none}
.bd-panel summary .bd-caret{transition:transform .12s;flex:none}
.bd-panel details[open]>summary .bd-caret{transform:rotate(90deg)}
.bd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.35rem .6rem;margin:.4rem 0}
.bd-grid3{grid-template-columns:repeat(3,minmax(0,1fr))}
.bd-field{display:grid;gap:.1rem;min-width:0;align-content:start}
.bd-field>span{font-size:.85em;opacity:.85}
.bd-panel input,.bd-panel select{box-sizing:border-box;min-width:0;width:100%}
.bd-panel input.is-bad{outline:2px solid #b91c1c}
.bd-note{margin:.2rem 0;font-size:.85em;opacity:.9}
.bd-warn{color:#b45309}.bd-err{color:#b91c1c}.bd-good{color:#15803d}
.bd-table{width:100%;border-collapse:collapse;font-size:.85em}
.bd-table td,.bd-table th{text-align:left;padding:.12rem .3rem;border-bottom:1px solid rgba(128,128,128,.25);vertical-align:top}
.bd-table td.n,.bd-table th.n{text-align:right;font-variant-numeric:tabular-nums}
.bd-table input,.bd-table select{min-width:0}
.bd-scroll{max-height:16rem;overflow:auto}
.bd-pic{width:100%;height:auto;max-height:20rem;background:rgba(128,128,128,.08);border-radius:4px}
.bd-row{display:flex;flex-wrap:wrap;gap:.4rem;margin:.3rem 0;align-items:center}
.bd-list{margin:.2rem 0;padding-left:1.1rem;font-size:.85em}
.bd-big{font-size:1.25em;font-weight:600;font-variant-numeric:tabular-nums}
.bd-3d{display:block;width:100%;height:auto;aspect-ratio:640/440;border-radius:4px;background:#e9edf2;touch-action:none;cursor:grab;outline-offset:2px}
.bd-3d:active{cursor:grabbing}
.bd-stmt{border-left:3px solid currentColor;padding:.1rem .5rem;margin:.3rem 0}
.bd-tree{height:16rem;overflow:auto;position:relative;border:1px solid var(--line,#7a8796);border-radius:4px;outline-offset:2px}
.bd-tree-in{position:relative;width:100%}
.bd-tr{position:absolute;left:0;right:0;height:1.5rem;line-height:1.5rem;display:flex;align-items:center;gap:.3rem;white-space:nowrap;overflow:hidden;cursor:pointer;padding-right:.4rem;box-sizing:border-box}
.bd-tr:hover{background:rgba(128,128,128,.14)}
.bd-tr.is-sel{background:rgba(37,99,235,.22)}
.bd-tr.is-cur{outline:2px solid currentColor;outline-offset:-2px}
.bd-tr .bd-tw{flex:none;width:.9rem;text-align:center;font-size:.8em}
.bd-tr .bd-tl{overflow:hidden;text-overflow:ellipsis}
.bd-tr .bd-tn{margin-left:auto;opacity:.75;font-variant-numeric:tabular-nums;font-size:.85em;flex:none}
.bd-tr.is-head{font-weight:600}
.bd-tr input{width:auto;flex:none}
.bd-menu{position:fixed;z-index:3000;background:#fff;color:#111;border:1px solid #7a8796;border-radius:4px;box-shadow:0 4px 14px rgba(0,0,0,.3);padding:.2rem 0;min-width:11rem}
.bd-menu button{display:block;width:100%;text-align:left;border:0;background:none;color:inherit;font:inherit;padding:.25rem .7rem;cursor:pointer}
.bd-menu button:hover,.bd-menu button:focus{background:rgba(37,99,235,.18);outline:none}
.bd-tag{display:inline-block;border-radius:999px;padding:0 .4rem;font-size:.75em;border:1px solid currentColor}
`;
const fx = (v, dp = 2) => (Number.isFinite(v) ? Number(v).toLocaleString('en-US', { maximumFractionDigits: dp, minimumFractionDigits: 0 }) : '–');

/** A stored-only ZIP (PKWARE APPNOTE 6.3.x: local file headers, central directory, end record; method 0, CRC-32 of ISO 3309). → Uint8Array */
export function zipStore(files) {
  const enc = new TextEncoder(), T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const parts = [], central = []; let off = 0;
  const u16 = (v) => [v & 255, (v >>> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  for (const [name, text] of Object.entries(files)) {
    const nb = enc.encode(name), data = typeof text === 'string' ? enc.encode(text) : text, c = crc(data);
    const head = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0)];
    parts.push(Uint8Array.from(head), nb, data);
    central.push(Uint8Array.from([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
    off += head.length + nb.length + data.length;
  }
  const cs = central.reduce((s, b) => s + b.length, 0), n = Object.keys(files).length;
  const all = [...parts, ...central, Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(n), ...u16(n), ...u32(cs), ...u32(off), ...u16(0)])];
  const out = new Uint8Array(all.reduce((s, b) => s + b.length, 0)); let p = 0; for (const b of all) { out.set(b, p); p += b.length; } return out;
}

/**
 * What is too big for the add-on's settings, kept in this browser's database: the text of an opened .kicad_pcb file (Save as writes over it, so what the
 * board model has no place for stays) and a large board. Where there is no database, it lives for this visit only.
 */
const mem = new Map();
function bigStore(mode, fn) {
  return new Promise((done) => {
    try {
      const open = indexedDB.open('cc-addon-boards', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('big');
      open.onerror = () => done(null);
      open.onsuccess = () => { const db = open.result, tx = db.transaction('big', mode), rq = fn(tx.objectStore('big')); tx.oncomplete = () => { db.close(); done(rq.result ?? null); }; tx.onerror = tx.onabort = () => { db.close(); done(null); }; };
    } catch { done(null); }
  });
}
const bigSet = (k, v) => { mem.set(k, v); return bigStore('readwrite', (s) => s.put(v, k)); };
const bigGet = async (k) => (mem.has(k) ? mem.get(k) : bigStore('readonly', (s) => s.get(k)));
const BIG_BOARD = 1.5e6;

/** The board as a picture (y up on the board, down on the screen). */
export function picture(ents) {
  const b = D.extentOf(ents), w = Math.max(1, b[2] - b[0]), h = Math.max(1, b[3] - b[1]), pad = Math.max(w, h) * 0.04, lw = Math.max(w, h) / 400;
  const svg = sv('svg', { viewBox: `${b[0] - pad} ${-(b[3] + pad)} ${w + 2 * pad} ${h + 2 * pad}`, class: 'bd-pic', role: 'img', preserveAspectRatio: 'xMidYMid meet' });
  const order = ['PCB-BOTTOM', 'PCB-INNER', 'PCB-TOP', 'PCB-PADS', 'PCB-HOLES', 'PCB-COURTYARD', 'PCB-KEEPOUT', 'PCB-RATS', 'PCB-PANEL', 'PCB-OUTLINE', 'PCB-REF'];
  for (const e of ents.slice().sort((p, q) => order.indexOf(p.layer) - order.indexOf(q.layer))) {
    const ink = (D.LAYERS[e.layer] || {}).ink || 'currentColor';
    if (e.type === 'poly' && e.fill) svg.append(sv('polygon', { points: e.pts.map((p) => p[0].toFixed(3) + ',' + (-p[1]).toFixed(3)).join(' '), fill: ink, 'fill-opacity': 0.28, stroke: 'none' }));
    else if (e.type === 'poly') svg.append(sv(e.closed ? 'polygon' : 'polyline', { points: e.pts.map((p) => p[0].toFixed(3) + ',' + (-p[1]).toFixed(3)).join(' '), fill: e.layer === 'PCB-PADS' ? ink : 'none', 'fill-opacity': e.layer === 'PCB-PADS' ? 0.75 : 1, stroke: ink, 'stroke-width': e.layer === 'PCB-OUTLINE' ? lw * 2 : lw, 'stroke-dasharray': e.layer === 'PCB-COURTYARD' || e.layer === 'PCB-KEEPOUT' ? `${lw * 4} ${lw * 3}` : 'none' }));
    else if (e.type === 'circle') svg.append(sv('circle', { cx: e.c[0], cy: -e.c[1], r: e.r, fill: e.layer === 'PCB-PADS' ? ink : e.layer === 'PCB-HOLES' ? 'var(--ws-panel-bg, #fff)' : 'none', stroke: ink, 'stroke-width': lw * 0.6 }));
    else if (e.type === 'line') svg.append(sv('line', { x1: e.a[0], y1: -e.a[1], x2: e.b[0], y2: -e.b[1], stroke: ink, 'stroke-width': e.w || lw, 'stroke-linecap': 'round', 'stroke-opacity': e.w ? 0.8 : 0.7 }));
    else if (e.type === 'text') { const tx = sv('text', { x: e.at[0], y: -e.at[1] + e.h * 0.35, 'font-size': e.h * 1.2, fill: ink, 'text-anchor': 'middle' }); tx.textContent = e.s; svg.append(tx); }
  }
  return svg;
}

/** The fabrication files as a person's viewer would show them: the outline and both legend layers, drawn from what our Gerber reader reads back. */
function fileEnts(files) {
  const out = [], seen = { arcs: 0, strokes: 0, refs: new Set() };
  for (const [suffix, layer] of [['-Edge_Cuts.gbr', 'PCB-OUTLINE'], ['-F_Silkscreen.gbr', 'PCB-REF'], ['-B_Silkscreen.gbr', 'PCB-COURTYARD']]) {
    const name = Object.keys(files).find((n) => n.endsWith(suffix)); if (!name) continue;
    for (const o of E.readGerber(files[name]).objects) {
      if (o.type === 'draw') out.push({ type: 'line', layer, a: o.a, b: o.b, w: o.width });
      else if (o.type === 'arc') { seen.arcs++; out.push({ type: 'poly', layer, pts: E.arcPoints(o.a, o.b, o.c, o.cw), closed: false }); }
      else continue;
      if (o.attrs.OC !== undefined) { seen.strokes++; seen.refs.add(o.attrs.OC); }
    }
  }
  return { ents: out, ...seen };
}

const CAP_UNITS = { maxAspect: '' };
const PANEL_FIELDS = ['cols', 'rows', 'gap', 'rail', 'tabWidth', 'tabsPerEdge', 'slot', 'biteDrill', 'toolingDrill', 'fiducial', 'maxW', 'maxH'];

export function mountPanel(root, host) {
  const t = host.t;
  if (!document.getElementById('bd-panel-css')) document.head.append(el('style', { id: 'bd-panel-css' }, CSS));
  const get = (k, d) => { try { const v = host.storage.get(k); return v === undefined || v === null ? d : v; } catch { return d; } };
  const put = (k, v) => { try { host.storage.set(k, v); } catch { /* storage is a convenience */ } };

  // ---------------------------------------------------------------- state
  const S = { board: null, circuit: get('circuit', null), report: null, unrouted: null, build: null, view3: get('view3', { yaw: 0.6, pitch: 0.95, zoom: 1 }), scene3: null, scene3Key: '', stackup: null, cap: get('cap', {}), panelOpts: get('panel', {}), fields: get('fields', {}), size: get('size', { width: '', height: '', copper: 2, seed: 1 }),
    imp: get('imp', { layer: '', w: 0.3, s: 0, target: 50 }), impResult: null, probe: get('probe', {}), access: null, groups: get('groups', []), eps: get('eps', 3.2), tol: get('tol', {}), lenRes: null, plib: get('plib', null), libBy: get('libby', ''), libConf: [], libNote: '', odb: null, newGroup: { name: '', nets: '', tolerance: '' }, widthResult: null, drc: null, fab: null, files: null, compare: null, panel: null, panelFiles: null, busy: '' };
  { const j = get('board', null); if (j) { const r = E.readBoard(j); if (r.board) S.board = r.board; } }
  { const j = get('stackup', null), c = j ? E.cleanStackup(j) : null; S.stackup = c && c.stackup.layers.length ? c.stackup : null; }
  let TE = null;   // the Draw track tool (trackedit.js), made below once its helpers exist
  const handCount = () => (S.board ? { tracks: S.board.tracks.filter((x) => x.hand).length, vias: S.board.vias.filter((x) => x.hand).length } : { tracks: 0, vias: 0 });
  const ensureStackup = () => { if (!S.stackup || E.copperLayers(S.stackup).length !== (S.board ? S.board.copper : 2)) S.stackup = E.exampleStackup(S.board ? S.board.copper : 2, S.board ? S.board.thickness : 1.6); if (!E.copperLayers(S.stackup).includes(S.imp.layer)) S.imp.layer = E.copperLayers(S.stackup)[0]; };
  const keepBoard = () => {
    const j = S.board ? S.board.toJSON() : null, s = j && S.board.srcKey ? JSON.stringify(j) : '';   // only a board from a file can be large
    if (s.length > BIG_BOARD) { bigSet('board', s); put('board', null); put('bigboard', true); } else { put('board', j); put('bigboard', false); }
  };
  const keep = () => { keepBoard(); put('stackup', S.stackup); put('cap', S.cap); put('panel', S.panelOpts); put('fields', S.fields); put('size', S.size); put('imp', S.imp); put('probe', S.probe); put('groups', S.groups); put('circuit', S.circuit); put('eps', S.eps); put('tol', S.tol); put('plib', S.plib); put('libby', S.libBy); };
  const stale = () => { S.drc = S.fab = S.files = S.compare = S.panel = S.panelFiles = null; S.build = null; S.unrouted = null; S.armReplace = false; if (TE) TE.reset(); };
  const today = () => new Date().toISOString().slice(0, 10);
  const base = () => (S.board ? S.board.name.replace(/[^A-Za-z0-9_.-]/g, '_') : 'board');

  // ---------------------------------------------------------------- words for engine findings
  const words = (p) => { const id = String(p.id || p.code || '').replace(/^pcb:/, ''), k = 'boards.p.' + id, vars = { a: (p.objects || [])[0] || p.ref || p.key || '', b: (p.objects || [])[1] || '', found: p.found !== undefined ? fx(p.found, 3) : '', req: p.req !== undefined ? fx(p.req, 3) : '', layer: p.layer || '', net: p.net || '', row: p.row || '', line: p.line || '', n: p.islands || p.dropped || p.days || '' }, s = t(k, vars); return s === k ? (p.message || id) : s; };
  const status = el('p', { className: 'bd-note', role: 'status' });
  const say = (s, cls = '') => { status.className = 'bd-note ' + cls; status.textContent = s || ''; };

  // ---------------------------------------------------------------- building blocks
  const sections = new Map();
  const section = (id, open = false) => { const body = el('div', {}), d = el('details', { 'data-boards-sec': id, open: get('open.' + id, open) }, el('summary', {}, el('span', {}, t('boards.sec.' + id)), el('i', { className: 'bi bi-chevron-right bd-caret', 'aria-hidden': 'true' })), body); d.addEventListener('toggle', () => put('open.' + id, d.open)); sections.set(id, body); return d; };
  const btn = (id, label, fn, primary = false) => el('button', { type: 'button', className: primary ? 'bd-btn is-primary btn-plot btn-xs-cc' : 'bd-btn btn-line btn-xs-cc', 'data-boards-act': id, onclick: () => act(id, fn) }, label);
  const field = (label, input, hint) => el('label', { className: 'bd-field' }, el('span', {}, label), input, hint ? el('small', {}, hint) : null);
  const numIn = (key, value, on, attrs = {}) => { const i = el('input', { className: 'field-cc',  type: 'number', step: 'any', 'data-boards': key, value: value === '' || value === undefined || value === null ? '' : value, ...attrs }); i.addEventListener('change', () => { const v = i.value.trim() === '' ? '' : Number(i.value); if (v !== '' && !Number.isFinite(v)) { i.classList.add('is-bad'); return; } i.classList.remove('is-bad'); on(v); }); return i; };
  const selIn = (key, value, options, on) => { const s = el('select', { className: 'field-cc',  'data-boards': key }, options.map(([v, l]) => el('option', { value: v, selected: String(v) === String(value) }, l))); s.addEventListener('change', () => on(s.value)); return s; };
  const list = (items, cls = '') => el('ul', { className: 'bd-list ' + cls }, items.map((x) => el('li', {}, x)));
  const problemList = (ps, max = 25) => { const shown = ps.slice(0, max); return el('div', {}, list(shown.map((p) => el('span', { className: p.severity === 'error' ? 'bd-err' : p.severity === 'warning' ? 'bd-warn' : '' }, words(p)))), ps.length > max ? el('p', { className: 'bd-note' }, t('boards.more', { n: ps.length - max })) : null); };
  async function act(id, fn) {
    if (S.busy) return; S.busy = id; say(t('boards.working'));
    await new Promise((r) => setTimeout(r, 20));   // let "Working" paint before a long solve
    try { const msg = await fn(); say(msg || '', 'bd-good'); } catch (e) { say(t('boards.failed', { why: String((e && e.message) || e).slice(0, 200) }), 'bd-err'); }
    S.busy = ''; render();
  }
  const pushProblems = () => {
    if (!host.problems) return;
    const all = [...(S.drc ? S.drc.problems : []), ...(S.fab ? S.fab.problems : [])].filter((p) => p.severity !== 'info');
    try { host.problems.set(all.slice(0, 200).map((p) => ({ code: 'boards.' + String(p.id).replace(/^pcb:/, ''), part: (p.objects || []).join(' '), severity: p.severity === 'error' ? 'error' : 'warning', text: words(p), about: [] }))); } catch { /* a build without Problems */ }
  };

  // ---------------------------------------------------------------- jobs (also the test's way in: api.run)
  function setNetlist(netlist, label) {
    const w = Number(S.size.width) > 0 ? Number(S.size.width) : 0, h = Number(S.size.height) > 0 ? Number(S.size.height) : 0;
    const r = E.buildBoard(netlist, { width: w, height: h, copper: [1, 2, 4, 6].includes(Number(S.size.copper)) ? Number(S.size.copper) : 2, seed: Number(S.size.seed) || 1 });
    S.board = r.board; S.circuit = null; S.report = r.report; stale(); S.unrouted = r.report.failed.slice(); ensureStackup(); keep();
    return t('boards.built', { name: label || r.board.name, parts: r.report.placed, nets: r.report.nets, routed: r.report.routed, failed: r.report.failed.length });
  }
  let tkBoards = '1';   // boards to build, for the parts list sent to TakeoffCraft
  const J = {
    example: () => setNetlist(E.exampleNetlist(), t('boards.example.name')),
    /** Build the board from the open circuit in one step (0.12 CL.4): the host's circuit source → footprints → outline sized to the parts → place → route → rule check → draw. */
    async buildCircuit() {
      const src = (host.sources || []).find((x) => x.id === 'circuit'); if (!src) throw new Error(t('boards.b3d.nosource'));
      const r = await src.run(); if (!r || r.error) throw new Error((r && r.error) || t('boards.file.bad'));
      const c = E.cleanNetlist(r.netlist); if (!c.netlist || !c.netlist.parts.length) throw new Error(t('boards.file.bad'));
      const w = Number(S.size.width) > 0 ? Number(S.size.width) : 0, h = Number(S.size.height) > 0 ? Number(S.size.height) : 0, t0 = Date.now();
      const b = E.buildCircuitBoard(c.netlist, { width: w, height: h, copper: [1, 2, 4, 6].includes(Number(S.size.copper)) ? Number(S.size.copper) : 2, seed: Number(S.size.seed) || 1 });
      S.board = b.board; S.circuit = { name: String(r.label || c.netlist.name || 'circuit') }; S.report = { ...b.report, problems: b.report.problems }; stale(); ensureStackup(); S.drc = { problems: b.report.drc }; pushProblems(); S.unrouted = b.report.unrouted.slice();
      S.build = { name: r.label || b.board.name, parts: b.report.parts, routable: b.report.routable, routed: b.report.routed, unrouted: b.report.unrouted, size: b.report.size, errors: b.report.errors, warnings: b.report.warnings, attempts: b.report.attempts.length, supply: r.supply || null, packages: r.packages || [], placeholders: r.placeholders || [], unconnected: r.unconnected || [], ms: Date.now() - t0 };
      keep(); let drawn = '';
      const draw = (host.actions || []).find((a) => a.id === 'draw'); if (draw) { try { drawn = ' ' + await draw.run(ctx()); } catch (e) { drawn = ' ' + t('boards.b3d.notdrawn', { why: String((e && e.message) || e).slice(0, 120) }); } }
      return buildStatement() + drawn + (r.note ? ' ' + r.note : '');
    },
    /** Open a .kicad_pcb file, with its project file (rule limits) when the person gave that too. */
    async openKicad(text, name, project = '') {
      const r = readKicadPcb(text, { name, project });
      if (!r.board) throw new Error(t('boards.kicad.bad.' + r.problems[0].code));
      S.board = r.board; S.circuit = null; S.report = null; stale(); ensureStackup();
      S.fileNotes = r.problems.map((p) => t('boards.kicad.note.' + p.code, { n: p.n }));
      await bigSet('source:' + r.board.srcKey, text); put('filenotes', { key: r.board.srcKey, notes: S.fileNotes });
      const old = get('sourcekey', ''); if (old && old !== r.board.srcKey) { mem.delete('source:' + old); bigStore('readwrite', (s) => s.delete('source:' + old)); }
      put('sourcekey', r.board.srcKey); keep();
      return t('boards.kicad.opened', { name: r.board.name, ...r.counts }) + ' ' + t('boards.kicad.rules.' + r.rulesFrom);
    },
    async saveKicad() {
      need();
      const source = S.board.srcKey ? (await bigGet('source:' + S.board.srcKey)) || '' : '';
      const w = writeKicadPcb(S.board, { source }), file = base() + '.kicad_pcb';
      host.download(file, w.text, 'text/plain');
      let msg = t('boards.saved', { file });
      if (w.kept) msg += ' ' + (w.changed.removed + w.changed.rewritten + w.changed.added ? t('boards.kicad.changed', w.changed) : t('boards.kicad.same'));
      else if (S.board.srcKey) msg += ' ' + t('boards.kicad.nosource');
      if (w.stale) msg += ' ' + t('boards.kicad.refill');
      return msg;
    },
    netlistText(text, name = '') {
      const s = String(text); let r;
      if (/^\s*\{/.test(s)) { let j = null; try { j = JSON.parse(s); } catch { j = null; } if (j && j.format === 'cc-board') { const b = E.readBoard(j); if (!b.board) throw new Error(t('boards.file.bad')); S.board = b.board; S.circuit = null; S.report = null; stale(); ensureStackup(); keep(); return t('boards.file.board', { name: b.board.name, parts: b.board.parts.length }); } r = E.cleanNetlist(j); }
      else r = E.readNetlistText(s);
      if (!r.netlist || !r.netlist.parts.length) throw new Error(t('boards.file.bad'));
      if (name && r.netlist.name === 'board') r.netlist.name = name.replace(/\.[a-z.]+$/i, '').replace(/[^\w .-]/g, '').slice(0, 60) || 'board';
      const msg = setNetlist(r.netlist); return r.problems.length ? msg + ' ' + t('boards.file.dropped', { n: r.problems.length }) : msg;
    },
    netlist: (n, label) => { const c = E.cleanNetlist(n); if (!c.netlist || !c.netlist.parts.length) throw new Error(t('boards.file.bad')); return setNetlist(c.netlist, label); },
    // copper read from a board file is the designer's: routing again keeps it, like hand tracks
    reroute() { need(); const b = S.board, had = handCount(), stays = (x) => x.hand || x.k !== undefined; b.tracks = b.tracks.filter(stays); b.vias = b.vias.filter(stays); const r = E.route(b, { keep: true }); stale(); S.unrouted = E.handroute.openNets(b); S.build = null; keep(); return t('boards.routed', { ok: r.routed.length, failed: r.failed.length }) + (had.tracks || had.vias ? ' ' + t('boards.draw.kept', had) : ''); },
    replace() { need(); const b = S.board, had = handCount(), read = b.tracks.filter((x) => x.k !== undefined).length + b.vias.filter((x) => x.k !== undefined).length; if (read && !S.armReplace) { S.armReplace = true; return t('boards.kicad.replacewarn', { n: read }); } if ((had.tracks || had.vias) && !S.armReplace) { S.armReplace = true; return t('boards.draw.replacewarn', had); } b.tracks = []; b.vias = []; for (const p of b.parts) if (!p.locked) { p.x = 0; p.y = 0; } const pr = E.place(b, { seed: Number(S.size.seed) || 1, iterations: 20000 }), r = E.route(b); stale(); S.unrouted = r.failed.slice(); S.build = null; keep(); return t('boards.placed', { mm: fx(pr.after, 1) }) + ' ' + t('boards.routed', { ok: typeof r.routed === 'number' ? r.routed : (r.routed || []).length, failed: r.failed.length }); },
    impedance() { ensureStackup(); const r = E.impedance(S.stackup, S.imp.layer, { w: Number(S.imp.w), s: Number(S.imp.s) || 0 }); if (!r.ok) throw new Error(t('boards.imp.' + r.code.replace('impedance.', ''))); S.impResult = r; S.widthResult = null; keep(); return r.pair ? t('boards.imp.done.pair', { z: fx(r.solver.zdiff, 1) }) : t('boards.imp.done', { z: fx(r.solver.z0, 1) }); },
    width() { ensureStackup(); const r = E.widthFor(S.stackup, S.imp.layer, Number(S.imp.target), { s: Number(S.imp.s) || 0 }); if (!r.ok) throw new Error(t('boards.imp.range', { lo: fx(r.zhi, 0), hi: fx(r.zlo, 0) })); S.imp.w = r.w; S.impResult = r.result; S.widthResult = r; keep(); return t('boards.imp.width', { w: fx(r.w, 3), z: fx(r.result.pair ? r.result.solver.zdiff : r.result.solver.z0, 1) }); },
    drc() { need(); S.drc = E.drc(S.board); pushProblems(); return S.drc.problems.length ? t('boards.drc.found', { n: S.drc.problems.length }) : t('boards.drc.clean'); },
    fab() { need(); S.fab = E.fabChecks(S.board, S.cap); pushProblems(); return S.fab.problems.length ? t('boards.fab.found', { n: S.fab.problems.length }) : t('boards.fab.clean'); },
    files() { need(); const g = E.writeGerber(S.board, { date: new Date().toISOString().replace(/\.\d+Z$/, '+00:00') }); S.files = g.files; S.compare = E.compareFab(S.board, g.files); return S.compare.ok ? t('boards.files.ok', { files: Object.keys(g.files).length, objects: S.compare.totals.objects }) : t('boards.files.differ', { n: S.compare.totals.differences + S.compare.problems.length }); },
    saveFiles() { if (!S.files) J.files(); host.download(base() + '-fabrication.zip', zipStore(S.files), 'application/zip'); return t('boards.saved', { file: base() + '-fabrication.zip' }); },
    panel() { need(); S.panel = E.panelize(S.board, S.panelOpts); S.panelFiles = null; keep(); return t('boards.panel.done', { n: S.panel.count, w: fx(S.panel.size[0], 1), h: fx(S.panel.size[1], 1), used: fx(S.panel.used * 100, 1) }); },
    fit() { need(); const o = E.cleanPanel(S.panelOpts).opts; if (!(o.maxW > 0 && o.maxH > 0)) throw new Error(t('boards.panel.nomax')); const f = E.fitPanel(S.board, o.maxW, o.maxH, S.panelOpts); if (!f.count) throw new Error(t('boards.panel.nofit')); S.panelOpts = { ...S.panelOpts, cols: f.cols, rows: f.rows }; return J.panel(); },
    savePanel() { if (!S.panel) J.panel(); const f = E.panelFiles(S.panel, { date: new Date().toISOString().replace(/\.\d+Z$/, '+00:00') }), c = E.compareFab(S.panel.panel, f.files); S.panelFiles = { n: Object.keys(f.files).length, ok: c.ok }; host.download(base() + '-panel.zip', zipStore(f.files), 'application/zip'); return t('boards.saved', { file: base() + '-panel.zip' }) + ' ' + (c.ok ? t('boards.panel.readback') : t('boards.files.differ', { n: c.totals.differences })); },

    odb() { need(); const d = new Date().toISOString(), w = E.writeOdb(S.board, { date: d.slice(0, 10).replace(/-/g, '') + '.' + d.slice(11, 19).replace(/:/g, '') }), c = E.checkOdb(S.board, w.files); S.odb = { w, c }; return c.ok ? t('boards.odb.ok', { files: Object.keys(w.files).length, layers: w.layers.length, features: c.counts.features }) : t('boards.odb.differ', { n: c.problems.length }); },
    saveOdb() { if (!S.odb) J.odb(); host.download(base() + '-odb.tar', E.tarStore(S.odb.w.files), 'application/x-tar'); return t('boards.saved', { file: base() + '-odb.tar' }); },
    access() { need(); S.access = E.testAccess(S.board, S.probe); return t('boards.acc.done', { n: S.access.points.length, c: fx(S.access.coverage.pct.continuity, 0), i: fx(S.access.coverage.pct.isolation, 0) }); },
    saveAccess() { if (!S.access) J.access(); host.download(base() + '-test-points.csv', E.accessCsv(S.access.points, ['net', 'x', 'y', 'side', 'kind', 'ref', 'pad'].map((k) => t('boards.acc.col.' + k))), 'text/csv'); return t('boards.saved', { file: base() + '-test-points.csv' }); },
    lengths() { need(); S.lenRes = E.lengthmatch.checkGroups(S.board, S.groups, { epsEff: Number(S.eps) > 0 ? Number(S.eps) : 3.2 }); S.lenAll = E.lengthmatch.allLengths(S.board); keep(); const bad = S.lenRes.problems.filter((p) => p.severity === 'error').length; return S.groups.length ? (bad ? t('boards.len.found', { n: bad }) : t('boards.len.clean', { n: S.groups.length })) : t('boards.len.nogroups'); },
    template(kind) { need(); const made = E.lengthmatch.templateGroups(S.board, kind, S.tol).map((g) => ({ ...g, template: kind })); S.groups = [...S.groups.filter((g) => g.template !== kind), ...made]; keep(); return made.length ? t('boards.len.template', { n: made.length }) : t('boards.len.notemplate'); },
    addGroup() { const g = S.newGroup, nets = g.nets.split(/[\s,;]+/).filter(Boolean); if (!g.name.trim() || nets.length < 2) throw new Error(t('boards.len.badgroup')); S.groups.push({ name: g.name.trim(), nets, match: g.tolerance === '' ? {} : { tolerance: Number(g.tolerance) } }); S.newGroup = { name: '', nets: '', tolerance: '' }; keep(); return J.lengths(); },
    tune(net, add) { need(); const r = E.lengthmatch.meander(S.board, net, add); if (!r.ok) throw new Error(t('boards.len.p.' + (r.problems[0].code.replace('meander.', 'meander-')))); stale(); keep(); const m = J.lengths(); return t('boards.len.tuned', { net, mm: fx(r.added, 3), bumps: r.bumps }) + ' ' + m; },
    libUpdate() { need(); const r = E.partslib.updateFromBoard(S.plib || E.partslib.newLibrary(t('boards.lib.defname'), new Date().toISOString()), rows(), { at: new Date().toISOString(), by: S.libBy }); S.plib = r.library; S.libNote = t('boards.lib.updated', { added: r.added, changed: r.changed, unchanged: r.unchanged }); keep(); return S.libNote; },
    libSave() { if (!S.plib) throw new Error(t('boards.lib.none')); host.download('parts-library.json', E.partslib.libraryText(S.plib), 'application/json'); return t('boards.saved', { file: 'parts-library.json' }); },
    libOpen(text) { const r = E.partslib.readLibrary(text); if (!r.library) throw new Error(t('boards.lib.bad')); const had = S.plib; if (had) { const m = E.partslib.mergeLibraries(had, r.library); S.plib = m.library; S.libConf = m.conflicts; S.libNote = t('boards.lib.merged', { same: m.taken.same, local: m.taken.local + m.taken.onlyLocal, remote: m.taken.remote + m.taken.onlyRemote, conflicts: m.conflicts.length }); } else { S.plib = r.library; S.libConf = []; S.libNote = t('boards.lib.opened', { n: Object.keys(r.library.parts).length }); } keep(); return S.libNote; },
    libApply(over) { need(); if (!S.plib) throw new Error(t('boards.lib.none')); const r = E.partslib.applyToBoard(S.plib, rows(), { today: today(), overwrite: !!over, current: S.fields }); S.fields = { ...S.fields, ...r.fields }; S.libNote = t('boards.lib.applied', { found: r.found, missing: r.missing.length, stale: r.stale.length }); keep(); return S.libNote; },
    saveBoard() { need(); host.download(base() + '.board.json', JSON.stringify(S.board.toJSON(), null, 1), 'application/json'); return t('boards.saved', { file: base() + '.board.json' }); },
    saveNetlist() { need(); const b = S.board, nets = new Map(); for (const p of b.parts) for (const [pad, n] of Object.entries(p.padNets)) if (n) { if (!nets.has(n)) nets.set(n, []); nets.get(n).push(p.ref + ':' + pad); } const text = E.writeNetlistText({ name: b.name, parts: b.parts.map((p) => ({ ref: p.ref, footprint: p.footprint, value: p.value, part: p.part })), nets: [...nets].map(([name, pins]) => ({ name, pins })) }); host.download(base() + '.netlist.txt', text); return t('boards.saved', { file: base() + '.netlist.txt' }); },
    bomCsv() { need(); host.download(base() + '-parts.csv', E.bomCsv(rows(), E.CSV_COLUMNS.map((c) => t('boards.bom.col.' + c))), 'text/csv'); return t('boards.saved', { file: base() + '-parts.csv' }); },
    bomRead(text) { const r = E.readBomCsv(text); if (!r.read) throw new Error(t('boards.bom.nocsv')); S.fields = { ...S.fields, ...r.fields }; keep(); return t('boards.bom.read', { n: r.read, skipped: r.skipped }); },
  };
  /** The plain statement after a build: what was built, what was left unrouted (count and names), what the rule check found. */
  function buildStatement() {
    const k = S.build; if (!k) return '';
    const parts = [t('boards.b3d.built', { name: k.name, parts: k.parts, w: fx(k.size[0], 1), h: fx(k.size[1], 1), routed: k.routed, nets: k.routable })];
    parts.push(k.unrouted.length ? t('boards.b3d.left', { n: k.unrouted.length, names: k.unrouted.slice(0, 12).join(', ') + (k.unrouted.length > 12 ? ' …' : '') }) : t('boards.b3d.allrouted'));
    parts.push(t('boards.b3d.rules', { errors: k.errors, warnings: k.warnings }));
    const sp = k.supply;   // the supply rule of Build the board (lib/pcb/circuitnet.js), said in the statement
    if (sp) {
      const at = (x) => x.ref + ':' + x.pad;
      if (sp.connected.length) parts.push(t('boards.b3d.supply.connected', { list: sp.connected.map((x) => at(x) + ' ' + t('boards.b3d.supply.on') + ' ' + x.net).join(', ') }));
      if (sp.ambiguous.length) parts.push(t('boards.b3d.supply.ambiguous', { names: sp.ambiguous.join(', ') }));
      if (sp.open.length) parts.push(t('boards.b3d.supply.open', { list: sp.open.map(at).join(', ') }));
      if (sp.unknown.length) parts.push(t('boards.b3d.supply.unknown', { refs: sp.unknown.map((x) => x.ref + ' (' + x.footprint + ')').join(', ') }));
      if (sp.connected.length || sp.open.length || sp.ambiguous.length) parts.push(t('boards.b3d.supply.rule'));
    }
    return parts.join(' ');
  }
  const need = () => { if (!S.board) throw new Error(t('boards.noboard')); };
  const rows = () => (S.board ? E.partsList(S.board, S.fields) : []);
  const ents = () => (S.board ? D.boardEnts(S.board) : []);
  const ctx = () => ({ board: S.board, ents: ents(), panel: S.panel, panelEnts: S.panel ? [...D.boardEnts(S.panel.panel, { refs: false, courtyards: false, rats: false }), ...D.panelEnts(S.panel)] : [], layers: D.LAYERS, api });

  // ---------------------------------------------------------------- rendering
  const openBoard = () => {
    const i = el('input', { type: 'file', accept: '.json,.txt,.net,.netlist,.kicad_pcb,.kicad_pro', multiple: true, hidden: true, 'data-boards': 'openfile' });
    i.addEventListener('change', async () => {
      const files = [...(i.files || [])]; i.remove(); if (!files.length) return;
      const pcb = files.find((f) => /\.kicad_pcb$/i.test(f.name)), pro = files.find((f) => /\.kicad_pro$/i.test(f.name)), f = pcb || files[0];
      const text = await f.text(), project = pcb && pro ? await pro.text() : '';
      act('file', () => (pcb ? J.openKicad(text, f.name, project) : J.netlistText(text, f.name)));
    });
    root.append(i); i.click();
  };
  const pickFile = (accept, fn) => { const i = el('input', { type: 'file', accept, hidden: true }); i.addEventListener('change', async () => { const f = i.files && i.files[0]; i.remove(); if (!f) return; const text = await f.text(); act('file', () => fn(text, f.name)); }); root.append(i); i.click(); };

  function renderBoard(body) {
    body.append(el('p', { className: 'bd-note' }, t('boards.board.help')));
    const hasCircuit = (host.sources || []).some((x) => x.id === 'circuit');
    body.append(el('div', { className: 'bd-row' }, hasCircuit ? btn('build', t('boards.b3d.build'), J.buildCircuit, !S.board) : null, btn('example', t('boards.act.example'), J.example, !S.board && !hasCircuit), el('button', { type: 'button', className: 'bd-btn btn-line btn-xs-cc', 'data-boards-act': 'open', onclick: openBoard }, t('boards.act.open')),
      (host.sources || []).map((s) => btn('src-' + s.id, s.label, async () => { const r = await s.run(); if (!r || r.error) throw new Error((r && r.error) || t('boards.file.bad')); const msg = J.netlist(r.netlist, r.label); return r.note ? msg + ' ' + r.note : msg; }))));
    body.append(el('div', { className: 'bd-grid' },
      field(t('boards.f.width'), numIn('width', S.size.width, (v) => { S.size.width = v; keep(); }, { min: 5, placeholder: t('boards.f.auto') })), field(t('boards.f.height'), numIn('height', S.size.height, (v) => { S.size.height = v; keep(); }, { min: 5, placeholder: t('boards.f.auto') })),
      field(t('boards.f.copper'), selIn('copper', S.size.copper, [[2, '2'], [4, '4'], [6, '6']], (v) => { S.size.copper = Number(v); keep(); })), field(t('boards.f.seed'), numIn('seed', S.size.seed, (v) => { S.size.seed = v || 1; keep(); }, { min: 1, step: 1 }), t('boards.f.seed.hint'))));
    if (!S.board) { body.append(el('p', { className: 'bd-note' }, t('boards.noboard'))); return; }
    const b = S.board, e = ents(), open = D.ratsnest(b).length, ext = b.extent();
    const fills = b.fillsCurrent() ? b.zones.flatMap((z) => (z.fill || []).map((pts) => ({ type: 'poly', fill: true, layer: z.layer === b.layers[0] ? 'PCB-TOP' : z.layer === b.layers[b.layers.length - 1] ? 'PCB-BOTTOM' : 'PCB-INNER', pts }))) : [];
    const pic = picture(fills.concat(e)); body.append(pic, ...TE.controls(pic));
    body.append(el('p', { className: 'bd-note', 'data-boards-out': 'summary' }, t('boards.summary', { name: b.name, w: fx(ext[2] - ext[0], 1), h: fx(ext[3] - ext[1], 1), layers: b.copper, parts: b.parts.length, nets: b.nets.size, tracks: b.tracks.length, vias: b.vias.length, open })));
    if (S.build) {
      const k = S.build, st = el('div', { className: 'bd-stmt ' + (k.unrouted.length || k.errors ? 'bd-warn' : 'bd-good'), 'data-boards-out': 'build', role: 'status' }, el('p', {}, buildStatement()));
      if (k.unrouted.length) st.append(el('p', { 'data-boards-out': 'unrouted' }, t('boards.b3d.leftnames') + ' ' + k.unrouted.join(', ') + '. ' + t('boards.b3d.leftfix')));
      if (k.placeholders.length) st.append(el('p', { className: 'bd-note', 'data-boards-out': 'placeholders' }, t('boards.b3d.placeholders', { refs: k.placeholders.join(', ') })));
      if (k.unconnected.length) st.append(el('p', { className: 'bd-note' }, t('boards.b3d.unconnected', { refs: k.unconnected.join(', ') })));
      const pk = k.packages || [];
      if (pk.length) {
        st.append(el('p', { className: 'bd-note', 'data-boards-out': 'packages' }, t('boards.b3d.packages', { list: pk.filter((x) => x.mapped).map((x) => x.ref + ' ' + x.package + ' = ' + x.footprint).join(', ') || '-' })));
        const guessed = pk.filter((x) => x.mapped && x.padsGuessed).map((x) => x.ref), none = pk.filter((x) => !x.mapped).map((x) => x.ref + ' (' + x.package + ')');
        if (guessed.length) st.append(el('p', { className: 'bd-note bd-warn', 'data-boards-out': 'packages-guessed' }, t('boards.b3d.packages.guessed', { refs: guessed.join(', ') })));
        if (none.length) st.append(el('p', { className: 'bd-note bd-warn', 'data-boards-out': 'packages-none' }, t('boards.b3d.packages.none', { list: none.join(', ') })));
      }
      body.append(st);
    } else if (S.unrouted && S.unrouted.length) body.append(el('p', { className: 'bd-warn', 'data-boards-out': 'unrouted' }, t('boards.b3d.left', { n: S.unrouted.length, names: S.unrouted.slice(0, 12).join(', ') }) + ' ' + t('boards.b3d.leftfix')));
    if (S.report && S.report.problems.length) body.append(problemList(S.report.problems, 8));
    { const n = b.srcKey ? get('filenotes', null) : null; if (n && n.key === b.srcKey && n.notes.length) body.append(el('div', { 'data-boards-out': 'filenotes', className: 'bd-warn' }, list(n.notes))); }
    body.append(el('div', { className: 'bd-row' }, (host.actions || []).map((a) => btn('host-' + a.id, a.label, () => a.run(ctx()))), btn('replace', t('boards.act.replace'), J.replace), btn('reroute', t('boards.act.reroute'), J.reroute), btn('saveBoard', t('boards.act.saveBoard'), J.saveBoard), btn('saveKicad', t('boards.act.saveKicad'), J.saveKicad), btn('saveNetlist', t('boards.act.saveNetlist'), J.saveNetlist)));
    { const had = handCount(); if (had.tracks || had.vias) body.append(el('p', { className: 'bd-note' + (S.armReplace ? ' bd-warn' : ''), 'data-boards-out': 'hand' }, S.armReplace ? t('boards.draw.replacewarn', had) : t('boards.draw.handnote', had))); }
    if (host.takeoff) {   // Send the parts list to TakeoffCraft: the engine is lib/takeoffout/partsout.js, the same one the circuit panel uses
      const nb = el('input', { className: 'field-cc',  type: 'number', min: '1', step: '1', size: '5', value: tkBoards, 'data-boards': 'takeoff-boards', autocomplete: 'off' });
      nb.addEventListener('change', () => { tkBoards = nb.value.trim(); });
      body.append(el('div', { className: 'bd-row', 'data-boards-out': 'takeoff' }, field(t('boards.takeoff.boards'), nb),
        btn('takeoff', t('boards.takeoff.send'), () => host.takeoff.send({ board: S.board.toJSON(), fields: S.fields, boards: Number(tkBoards) })),
        btn('takeoffSave', t('boards.takeoff.save'), async () => { const r = await host.takeoff.make({ board: S.board.toJSON(), fields: S.fields, boards: Number(tkBoards) }); host.download(r.name, JSON.stringify(r.json, null, 1), 'application/json'); return t('boards.takeoff.saved', { file: r.name }); })));
      body.append(el('p', { className: 'bd-note' }, t('boards.takeoff.note')));
    }
    for (const n of host.notes || []) body.append(el('p', { className: 'bd-note' }, n));
    const tb = el('table', { className: 'bd-table', 'data-boards-out': 'parts' }, el('thead', {}, el('tr', {}, ['ref', 'value', 'footprint', 'x', 'y', 'rot', 'side'].map((c) => el('th', {}, t('boards.col.' + c))))));
    const tbody = el('tbody', {}); tb.append(tbody);
    for (const p of b.parts) {
      const mv = (k) => numIn('part-' + p.ref + '-' + k, +p[k].toFixed(3), (v) => { if (v === '') return; p[k] = v; partMoved(p); });
      tbody.append(el('tr', {}, el('td', {}, p.ref), el('td', {}, p.value), el('td', {}, p.footprint), el('td', {}, mv('x')), el('td', {}, mv('y')), el('td', {}, mv('rot')), el('td', {}, selIn('part-' + p.ref + '-side', p.side, [['top', t('boards.side.top')], ['bottom', t('boards.side.bottom')]], (v) => { p.side = v; partMoved(p); }))));
    }
    body.append(el('p', { className: 'bd-note' }, t('boards.parts.help')), el('div', { className: 'bd-scroll' }, tb));
  }
  function partMoved(p) { S.unrouted = null; S.build = null; const nets = new Set(Object.values(p.padNets).filter(Boolean)); S.board.tracks = S.board.tracks.filter((x) => !nets.has(x.net)); S.board.vias = S.board.vias.filter((x) => !nets.has(x.net)); stale(); keep(); say(t('boards.moved', { ref: p.ref })); render(); }

  /** After a track or via was drawn, deleted or undone (message null: only the picture's own state changed). The checks and files are out of date; the open nets are read from the copper. */
  TE = trackEditor({ t, el, sv, words, board: () => S.board, say, changed(message) {
    if (message !== null && message !== '') {
      S.drc = S.fab = S.files = S.compare = S.panel = S.panelFiles = S.odb = S.access = S.lenRes = S.lenAll = null; S.build = null; S.armReplace = false;
      if (S.report) S.report = { ...S.report, problems: (S.report.problems || []).filter((p) => !String(p.id).startsWith('pcb:route.')) };
      S.unrouted = E.handroute.openNets(S.board); keep(); pushProblems();
      say(message + ' ' + (S.unrouted.length ? t('boards.draw.open', { n: S.unrouted.length, names: S.unrouted.slice(0, 12).join(', ') }) : t('boards.draw.allclosed')) + ((host.actions || []).some((a) => a.id === 'draw') ? ' ' + t('boards.draw.redraw') : ''), 'bd-good');
    }
    render();
  } });

  // ---------------------------------------------------------------- the 3D view (0.12 CL.4)
  const VW = 640, VH = 440;
  function scene3() {
    const b = S.board, key = JSON.stringify(b.toJSON());
    if (!S.scene3 || S.scene3Key !== key) { S.scene3 = E.board3d(b); S.scene3Key = key; }
    return S.scene3;
  }
  function renderView3d(body) {
    const d = body.parentElement;
    if (!S.board) { body.append(el('p', { className: 'bd-note' }, t('boards.noboard'))); return; }
    if (d && d.tagName === 'DETAILS' && !d.open) { body.append(el('p', { className: 'bd-note' }, t('boards.b3d.closed'))); d.addEventListener('toggle', () => { if (d.open) { body.replaceChildren(); renderView3d(body); } }, { once: true }); return; }
    const V = S.view3, sc = scene3();
    const canvas = el('canvas', { className: 'bd-3d', width: VW, height: VH, tabindex: 0, role: 'img', 'aria-label': t('boards.b3d.aria'), 'data-boards-3d': '' }), g = canvas.getContext('2d');
    let busy = false, hq = null;
    const paint = (ss) => { const im = E.view3d.renderScene(sc, { width: VW, height: VH, yaw: V.yaw, pitch: V.pitch, zoom: V.zoom, ss }); g.putImageData(new ImageData(im.data, VW, VH), 0, 0); canvas.setAttribute('data-ms', String(im.ms)); canvas.setAttribute('data-view', V.yaw.toFixed(2) + ',' + V.pitch.toFixed(2) + ',' + V.zoom.toFixed(2)); };
    const later = () => { if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; paint(1); clearTimeout(hq); hq = setTimeout(() => paint(2), 180); put('view3', V); }); };
    paint(2);
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch { /* not needed */ } canvas.focus(); });
    canvas.addEventListener('pointermove', (e) => { if (!drag) return; const k = 0.008; V.yaw += (e.clientX - drag.x) * k; V.pitch = Math.max(0, Math.min(Math.PI, V.pitch - (e.clientY - drag.y) * k)); drag = { x: e.clientX, y: e.clientY }; later(); });
    const up = () => { drag = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); V.zoom = Math.max(0.4, Math.min(6, V.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12))); later(); }, { passive: false });
    canvas.addEventListener('keydown', (e) => { const m = { ArrowLeft: () => { V.yaw -= 0.1; }, ArrowRight: () => { V.yaw += 0.1; }, ArrowUp: () => { V.pitch = Math.max(0, V.pitch - 0.1); }, ArrowDown: () => { V.pitch = Math.min(Math.PI, V.pitch + 0.1); }, '+': () => { V.zoom = Math.min(6, V.zoom * 1.12); }, '=': () => { V.zoom = Math.min(6, V.zoom * 1.12); }, '-': () => { V.zoom = Math.max(0.4, V.zoom / 1.12); } }[e.key]; if (m) { e.preventDefault(); m(); later(); } });
    const setView = (v) => () => { Object.assign(V, v, { zoom: 1 }); paint(2); put('view3', V); };
    const png = () => new Promise((res, rej) => { paint(2); canvas.toBlob((blob) => { if (!blob) { rej(new Error(t('boards.b3d.nopng'))); return; } host.download(base() + '-3d.png', blob, 'image/png'); res(t('boards.saved', { file: base() + '-3d.png' })); }, 'image/png'); });
    body.append(el('p', { className: 'bd-note' }, t('boards.b3d.help')), canvas,
      el('div', { className: 'bd-row' }, [['angle', 'boards.b3d.v.angle'], ['top', 'boards.b3d.v.top'], ['bottom', 'boards.b3d.v.bottom'], ['front', 'boards.b3d.v.front']].map(([id, k]) => el('button', { type: 'button', className: 'bd-btn btn-line btn-xs-cc', 'data-boards-act': 'view-' + id, onclick: setView(E.view3d.VIEWS[id]) }, t(k))), btn('png3d', t('boards.b3d.png'), png)),
      el('p', { className: 'bd-note', 'data-boards-out': '3d-summary' }, t('boards.b3d.summary', { parts: sc.stats.parts, copper: sc.stats.copperPrisms, holes: sc.stats.holes })));
    if (sc.notes.placeholders.length) body.append(el('p', { className: 'bd-note bd-warn', 'data-boards-out': '3d-placeholders' }, t('boards.b3d.placeholders', { refs: sc.notes.placeholders.join(', ') })));
    body.append(el('p', { className: 'bd-note' }, t('boards.b3d.note')));
  }

  function renderStackup(body) {
    ensureStackup(); const st = S.stackup;
    body.append(el('p', { className: 'bd-note' + (st.example ? ' bd-warn' : '') }, st.example ? t('boards.stack.example') : t('boards.stack.own')));
    const tb = el('table', { className: 'bd-table', 'data-boards-out': 'stackup' }, el('thead', {}, el('tr', {}, ['layer', 'type', 'thickness', 'er'].map((c) => el('th', {}, t('boards.stack.col.' + c))))));
    const tbody = el('tbody', {}); tb.append(tbody);
    st.layers.forEach((l, i) => tbody.append(el('tr', {}, el('td', {}, l.name), el('td', {}, t('boards.stack.type.' + l.type)),
      el('td', {}, numIn('stack-' + i + '-thickness', l.thickness, (v) => { if (!(v > 0)) return; l.thickness = v; st.example = false; S.impResult = null; keep(); render(); }, { min: 0.001 })),
      el('td', {}, l.type === 'copper' ? '' : numIn('stack-' + i + '-er', l.er, (v) => { if (!(v >= 1)) return; l.er = v; st.example = false; S.impResult = null; keep(); render(); }, { min: 1 })))));
    body.append(tb, el('p', { className: 'bd-note' }, t('boards.stack.total', { mm: fx(E.stackupThickness(st), 3) })), el('div', { className: 'bd-row' }, btn('stackReset', t('boards.act.stackReset'), () => { S.stackup = null; S.impResult = null; ensureStackup(); keep(); return t('boards.stack.reset'); })));
    body.append(el('div', { className: 'bd-grid bd-grid3' },
      field(t('boards.imp.layer'), selIn('imp-layer', S.imp.layer, E.copperLayers(st).map((n) => [n, n]), (v) => { S.imp.layer = v; S.impResult = null; keep(); render(); })),
      field(t('boards.imp.w'), numIn('imp-w', S.imp.w, (v) => { S.imp.w = v; keep(); }, { min: 0.02 })), field(t('boards.imp.s'), numIn('imp-s', S.imp.s, (v) => { S.imp.s = v || 0; keep(); }, { min: 0 }), t('boards.imp.s.hint')),
      field(t('boards.imp.target'), numIn('imp-target', S.imp.target, (v) => { S.imp.target = v; keep(); }, { min: 1 }))));
    body.append(el('div', { className: 'bd-row' }, btn('impedance', t('boards.act.impedance'), J.impedance, true), btn('width', t('boards.act.width'), J.width)));
    const sec = E.sectionFor(st, S.imp.layer);
    if (sec) body.append(el('p', { className: 'bd-note' }, t('boards.imp.kind.' + sec.kind, { below: fx(sec.hBelow, 3), above: fx(sec.hAbove, 3) })));
    const r = S.impResult; if (!r) return;
    const z = r.pair ? r.solver.zdiff : r.solver.z0, tb2 = el('table', { className: 'bd-table', 'data-boards-out': 'impedance' }), row = (k, v, id) => tb2.append(el('tr', {}, el('td', {}, k), el('td', { className: 'n', 'data-boards-val': id }, v)));
    body.append(el('p', { className: 'bd-big', 'data-boards-out': 'z' }, fx(z, 1) + ' ' + t('boards.unit.ohm')), el('p', { className: 'bd-note' }, r.pair ? t('boards.imp.what.pair', { w: fx(r.w, 3), s: fx(r.s, 3), layer: r.layer }) : t('boards.imp.what', { w: fx(r.w, 3), layer: r.layer })));
    if (r.pair) { row(t('boards.imp.zdiff'), fx(r.solver.zdiff, 2), 'zdiff'); row(t('boards.imp.zodd'), fx(r.solver.zodd, 2), 'zodd'); row(t('boards.imp.zeven'), fx(r.solver.zeven, 2), 'zeven'); row(t('boards.imp.zcommon'), fx(r.solver.zcommon, 2), 'zcommon'); } else row(t('boards.imp.z0'), fx(r.solver.z0, 2), 'z0');
    row(t('boards.imp.eeff'), fx(r.solver.eeff, 3), 'eeff'); row(t('boards.imp.delay'), fx(r.solver.delayPsPerMm, 3), 'delay');
    if (!r.pair) { row(t('boards.imp.cap'), fx(r.solver.capPfPerM, 1), 'cap'); row(t('boards.imp.ind'), fx(r.solver.indNhPerMm, 4), 'ind'); }
    if (r.closed) { row(t('boards.imp.closed.' + r.closed.name) + (r.closed.bare ? ' ' + t('boards.imp.closed.bare') : '') + (r.closed.zeroThickness && r.t > 0 ? ' ' + t('boards.imp.closed.zero') : ''), fx(r.pair ? r.closed.zdiff : r.closed.z0, 2), 'closed'); row(t('boards.imp.diff'), fx(r.diffPct, 2) + ' %', 'diff'); }
    else row(t('boards.imp.closed'), t('boards.imp.why.' + (r.why || 'none')), 'closed');
    row(t('boards.imp.grid'), t('boards.imp.grid.v', { n: r.solver.grid.unknowns.toLocaleString('en-US'), it: r.solver.iterations }), 'grid');
    body.append(tb2, el('p', { className: 'bd-note' }, t('boards.imp.note')));
    if (!r.solver.converged) body.append(el('p', { className: 'bd-err' }, t('boards.imp.noconv')));
  }

  function renderChecks(body, kind) {
    if (kind === 'fab') {
      const c = E.cleanCapability(S.cap).cap;
      body.append(el('p', { className: 'bd-note' + (c.example ? ' bd-warn' : '') }, c.example ? t('boards.fab.example') : t('boards.fab.own')));
      body.append(el('div', { className: 'bd-grid' }, E.CAPABILITY_KEYS.map((k) => field(t('boards.cap.' + k) + (k in CAP_UNITS ? '' : ' (' + t('boards.unit.mm') + ')'), numIn('cap-' + k, S.cap[k] ?? '', (v) => { if (v === '') delete S.cap[k]; else S.cap[k] = v; S.fab = null; keep(); }, { min: 0, placeholder: String(E.EXAMPLE_CAPABILITY[k]) })))));
    } else body.append(el('p', { className: 'bd-note' }, t('boards.drc.help')));
    body.append(el('div', { className: 'bd-row' }, btn(kind, t('boards.act.' + kind), J[kind], true)));
    const r = S[kind]; if (!r) return;
    body.append(el('p', { className: r.problems.some((p) => p.severity === 'error') ? 'bd-err' : r.problems.length ? 'bd-warn' : 'bd-good', 'data-boards-out': kind }, r.problems.length ? t(kind === 'fab' ? 'boards.fab.found' : 'boards.drc.found', { n: r.problems.length }) : t(kind === 'fab' ? 'boards.fab.clean' : 'boards.drc.clean')));
    if (kind === 'fab') body.append(el('p', { className: 'bd-note' }, t('boards.fab.checked', { holes: r.checked.holes, pads: r.checked.pads, tracks: r.checked.tracks })));
    if (r.problems.length) body.append(problemList(r.problems));
    body.append(el('p', { className: 'bd-note' }, t('boards.aid')));
  }

  function renderFiles(body) {
    body.append(...[el('p', { className: 'bd-note' }, t('boards.files.help')), el('div', { className: 'bd-row' }, btn('files', t('boards.act.files'), J.files, true), btn('saveFiles', t('boards.act.saveFiles'), J.saveFiles)), el('p', { className: 'bd-note' }, t('boards.odb.help')), el('div', { className: 'bd-row' }, btn('odb', t('boards.act.odb'), J.odb, true), btn('saveOdb', t('boards.act.saveOdb'), J.saveOdb)), S.odb ? el('p', { className: S.odb.c.ok ? 'bd-good' : 'bd-err', 'data-boards-out': 'odb' }, S.odb.c.ok ? t('boards.odb.ok', { files: Object.keys(S.odb.w.files).length, layers: S.odb.w.layers.length, features: S.odb.c.counts.features }) : t('boards.odb.differ', { n: S.odb.c.problems.length })) : null, S.odb && !S.odb.c.ok ? list(S.odb.c.problems.slice(0, 8).map((p) => p.message), 'bd-err') : null, S.odb ? el('p', { className: 'bd-note' }, t('boards.odb.note')) : null].filter(Boolean));
    const c = S.compare; if (!c) return;
    body.append(el('p', { className: c.ok ? 'bd-good' : 'bd-err', 'data-boards-out': 'files' }, c.ok ? t('boards.files.ok', { files: Object.keys(S.files).length, objects: c.totals.objects }) : t('boards.files.differ', { n: c.totals.differences + c.problems.length })));
    const tb = el('table', { className: 'bd-table' }, el('thead', {}, el('tr', {}, el('th', {}, t('boards.files.col.file')), el('th', {}, t('boards.files.col.what')), el('th', { className: 'n' }, t('boards.files.col.board')), el('th', { className: 'n' }, t('boards.files.col.read')), el('th', { className: 'n' }, t('boards.files.col.diff')))));
    const tbody = el('tbody', {}); tb.append(tbody);
    for (const l of c.layers) tbody.append(el('tr', {}, el('td', {}, l.file.replace(base() + '-', '')), el('td', {}, t('boards.files.kind.' + l.kind)), el('td', { className: 'n' }, l.expected), el('td', { className: 'n' }, l.found), el('td', { className: 'n ' + (l.differences ? 'bd-err' : '') }, l.differences)));
    body.append(el('div', { className: 'bd-scroll' }, tb));
    if (c.problems.length) body.append(list(c.problems.map((p) => t('boards.files.p.' + p.code.replace('compare.', ''), { file: p.file || '', what: p.what || '' })), 'bd-err'));
    const view = fileEnts(S.files);
    if (view.ents.length) body.append(el('p', { className: 'bd-note' }, t('boards.files.view')), picture(view.ents), el('p', { className: 'bd-note', 'data-boards-out': 'fileview' }, t('boards.files.viewcount', { arcs: view.arcs, strokes: view.strokes, parts: view.refs.size })));
    body.append(el('p', { className: 'bd-note' }, t('boards.files.note')));
  }

  function renderPanel(body) {
    const o = E.cleanPanel(S.panelOpts).opts, set = (k) => (v) => { if (v === '') delete S.panelOpts[k]; else S.panelOpts[k] = v; S.panel = null; keep(); };
    body.append(el('p', { className: 'bd-note bd-warn' }, t('boards.panel.help')));
    body.append(el('div', { className: 'bd-grid bd-grid3' },
      field(t('boards.panel.method'), selIn('panel-method', o.method, E.PANEL_METHODS.map((m) => [m, t('boards.panel.method.' + m)]), (v) => { S.panelOpts.method = v; S.panel = null; keep(); render(); })),
      field(t('boards.panel.rails'), selIn('panel-rails', o.rails, E.PANEL_RAILS.map((m) => [m, t('boards.panel.rails.' + m)]), (v) => { S.panelOpts.rails = v; S.panel = null; keep(); })),
      PANEL_FIELDS.filter((k) => o.method === 'tabs' || !['tabWidth', 'tabsPerEdge', 'slot', 'biteDrill', 'gap'].includes(k)).map((k) => field(t('boards.panel.' + k), numIn('panel-' + k, S.panelOpts[k] ?? '', set(k), { min: 0, placeholder: String(E.PANEL_DEFAULTS[k]) })))));
    body.append(el('div', { className: 'bd-row' }, btn('panel', t('boards.act.panel'), J.panel, true), btn('fit', t('boards.act.fit'), J.fit), btn('savePanel', t('boards.act.savePanel'), J.savePanel)));
    const p = S.panel; if (!p) return;
    body.append(picture([...D.boardEnts(p.panel, { refs: false, courtyards: false, rats: false }), ...D.panelEnts(p)]));
    body.append(el('p', { className: 'bd-note', 'data-boards-out': 'panel' }, t('boards.panel.done', { n: p.count, w: fx(p.size[0], 1), h: fx(p.size[1], 1), used: fx(p.used * 100, 1) })),
      el('p', { className: 'bd-note' }, p.method === 'score' ? t('boards.panel.scores', { n: p.scores.length }) : t('boards.panel.tabs', { n: p.tabs.length, slots: p.routes.length })), el('p', { className: 'bd-note' }, t('boards.panel.marks', { tooling: p.tooling.length, fid: p.fiducials.length })));
    if (p.problems.length) body.append(problemList(p.problems));
    if (S.panelFiles) body.append(el('p', { className: S.panelFiles.ok ? 'bd-good' : 'bd-err' }, S.panelFiles.ok ? t('boards.panel.readback') : t('boards.files.differ', { n: 1 })));
  }

  function renderBom(body) {
    body.append(el('p', { className: 'bd-note' }, t('boards.bom.help')));
    const R = rows(); if (!R.length) { body.append(el('p', { className: 'bd-note' }, t('boards.noboard'))); return; }
    const s = E.bomSummary(R), checks = E.bomChecks(R, { today: today() });
    body.append(el('p', { className: 'bd-note', 'data-boards-out': 'bom' }, t('boards.bom.summary', { lines: s.lines, parts: s.parts, active: s.byState.active, risk: s.byState['not-for-new'] + s.byState['last-buy'] + s.byState.obsolete, unknown: s.byState.unknown })));
    const cols = ['refs', 'qty', 'value', 'footprint', 'mpn', 'maker', 'lifecycle', 'checked', 'second'], tb = el('table', { className: 'bd-table', 'data-boards-out': 'bomtable' }, el('thead', {}, el('tr', {}, cols.map((c) => el('th', {}, t('boards.bom.col.' + c))))));
    const tbody = el('tbody', {}); tb.append(tbody);
    const setF = (r, k) => (v) => { S.fields[r.key] = { ...E.cleanFields(S.fields[r.key]), [k]: v }; if (k === 'lifecycle' && v !== 'unknown' && !S.fields[r.key].checked) S.fields[r.key].checked = today(); keep(); render(); };
    const txt = (r, k) => { const i = el('input', { className: 'field-cc',  type: k === 'checked' ? 'date' : 'text', value: r[k], 'data-boards': 'bom-' + r.refs[0] + '-' + k }); i.addEventListener('change', () => setF(r, k)(i.value)); return i; };
    for (const r of R) tbody.append(el('tr', {}, el('td', {}, r.refs.join(' ')), el('td', { className: 'n' }, r.qty), el('td', {}, r.value), el('td', {}, r.footprint), el('td', {}, txt(r, 'mpn')), el('td', {}, txt(r, 'maker')),
      el('td', {}, selIn('bom-' + r.refs[0] + '-lifecycle', r.lifecycle, E.LIFECYCLE.map((x) => [x, t('boards.bom.state.' + x)]), setF(r, 'lifecycle'))), el('td', {}, txt(r, 'checked')), el('td', {}, txt(r, 'second'))));
    body.append(el('div', { className: 'bd-scroll' }, tb), el('div', { className: 'bd-row' }, btn('bomCsv', t('boards.act.bomCsv'), J.bomCsv, true), el('button', { type: 'button', className: 'bd-btn btn-line btn-xs-cc', 'data-boards-act': 'bomOpen', onclick: () => pickFile('.csv', J.bomRead) }, t('boards.act.bomOpen'))));
    const hard = checks.filter((c) => c.severity !== 'info');
    if (hard.length) body.append(list(hard.slice(0, 20).map((c) => el('span', { className: c.severity === 'error' ? 'bd-err' : 'bd-warn' }, t('boards.bom.p.' + c.code.replace('bom.', ''), { refs: c.refs.join(' '), days: c.days || '' })))));
    body.append(el('p', { className: 'bd-note' }, t('boards.bom.note')));
  }


  function renderAccess(body) {
    const pr = E.cleanProbe(S.probe).probe, setP = (k) => (v) => { if (v === '') delete S.probe[k]; else S.probe[k] = v; S.access = null; keep(); };
    body.append(el('p', { className: 'bd-note' }, t('boards.acc.help')), el('p', { className: 'bd-note' + (pr.example ? ' bd-warn' : '') }, pr.example ? t('boards.acc.example') : t('boards.acc.own')));
    body.append(el('div', { className: 'bd-grid' },
      E.PROBE_KEYS.map((k) => field(t('boards.acc.f.' + k) + ' (' + t('boards.unit.mm') + ')', numIn('probe-' + k, S.probe[k] ?? '', setP(k), { min: 0, placeholder: String(E.EXAMPLE_PROBE[k]) }))),
      field(t('boards.acc.f.sides'), selIn('probe-sides', pr.sides, ['both', 'top', 'bottom'].map((x) => [x, t('boards.acc.sides.' + x)]), (v) => { S.probe.sides = v; S.access = null; keep(); })),
      field(t('boards.acc.f.mode'), selIn('probe-mode', pr.mode, ['flying', 'fixture'].map((x) => [x, t('boards.acc.mode.' + x)]), (v) => { S.probe.mode = v; S.access = null; keep(); })),
      field(t('boards.acc.f.vias'), selIn('probe-vias', pr.tentedVias ? 'tented' : 'open', [['tented', t('boards.acc.vias.tented')], ['open', t('boards.acc.vias.open')]], (v) => { S.probe.tentedVias = v === 'tented'; S.access = null; keep(); }))));
    body.append(el('div', { className: 'bd-row' }, btn('access', t('boards.act.access'), J.access, true), btn('saveAccess', t('boards.act.saveAccess'), J.saveAccess)));
    const a = S.access; if (!a) return; const c = a.coverage;
    body.append(el('p', { className: 'bd-big', 'data-boards-out': 'access' }, t('boards.acc.cov', { c: fx(c.pct.continuity, 1), i: fx(c.pct.isolation, 1) })),
      el('p', { className: 'bd-note', 'data-boards-out': 'access-counts' }, t('boards.acc.counts', { nets: c.nets, full: c.full, single: c.single, short: c.shortOnly, none: c.none, points: a.points.length, pins: c.pinsReachable, allpins: c.pins })));
    const tb = el('table', { className: 'bd-table', 'data-boards-out': 'access-table' }, el('thead', {}, el('tr', {}, ['net', 'pins', 'points', 'status'].map((k) => el('th', { className: k === 'net' || k === 'status' ? '' : 'n' }, t('boards.acc.col.' + k))))));
    const tbody = el('tbody', {}); tb.append(tbody);
    for (const n of a.nets.slice().sort((x, y) => ({ none: 0, 'short-only': 1, single: 2, full: 3 }[x.status] - { none: 0, 'short-only': 1, single: 2, full: 3 }[y.status]) || (x.net < y.net ? -1 : 1)).slice(0, 60)) tbody.append(el('tr', {}, el('td', {}, n.net), el('td', { className: 'n' }, n.pins), el('td', { className: 'n' }, n.points), el('td', { className: n.status === 'none' ? 'bd-err' : n.status === 'short-only' ? 'bd-warn' : '' }, t('boards.acc.status.' + n.status))));
    body.append(el('div', { className: 'bd-scroll' }, tb));
    if (a.nets.length > 60) body.append(el('p', { className: 'bd-note' }, t('boards.more', { n: a.nets.length - 60 })));
    const why = {}; for (const r of a.rejected) { const k = r.reason.split(':')[0]; why[k] = (why[k] || 0) + 1; }
    if (Object.keys(why).length) body.append(el('p', { className: 'bd-note' }, t('boards.acc.rejected') + ' ' + Object.entries(why).map(([k, n]) => t('boards.acc.why.' + k) + ' ' + n).join(', ') + '.'));
    body.append(el('p', { className: 'bd-note' }, t('boards.acc.note')));
  }

  function renderLength(body) {
    body.append(el('p', { className: 'bd-note' }, t('boards.len.help')));
    body.append(el('div', { className: 'bd-grid' }, field(t('boards.len.eps'), numIn('len-eps', S.eps, (v) => { if (v > 0) { S.eps = v; keep(); } }, { min: 1, step: 0.1 }))), el('p', { className: 'bd-note' }, t('boards.len.epshint')));
    body.append(el('p', { className: 'bd-note bd-warn' }, t('boards.len.templates')));
    body.append(el('div', { className: 'bd-grid' }, ['lane', 'address', 'clock', 'pair', 'lanes'].map((k) => field(t('boards.len.tol.' + k) + ' (' + t('boards.unit.mm') + ')', numIn('tol-' + k, S.tol[k] ?? '', (v) => { if (v === '') delete S.tol[k]; else S.tol[k] = v; keep(); }, { min: 0, placeholder: { lane: '1', address: '2.5', clock: '0.5', pair: '0.25', lanes: '5' }[k] })))));
    body.append(el('div', { className: 'bd-row' }, btn('tmpl-memory', t('boards.act.tmplMemory'), () => J.template('memory')), btn('tmpl-serial', t('boards.act.tmplSerial'), () => J.template('serial'))));
    if (S.groups.length) {
      const tb = el('table', { className: 'bd-table', 'data-boards-out': 'groups' }, el('thead', {}, el('tr', {}, ['name', 'nets', 'tol', ''].map((k) => el('th', {}, k ? t('boards.len.col.' + k) : '')))));
      const tbody = el('tbody', {}); tb.append(tbody);
      S.groups.forEach((g, i) => tbody.append(el('tr', {}, el('td', {}, g.name + (g.example ? ' *' : '')), el('td', {}, (g.nets || []).length), el('td', { className: 'n' }, g.match && g.match.tolerance !== undefined && g.match.tolerance !== null ? fx(g.match.tolerance, 3) : '–'),
        el('td', {}, el('button', { type: 'button', className: 'bd-x btn-icon-cc', 'data-boards-act': 'group-remove-' + i, 'aria-label': t('boards.len.remove'), 'data-bs-toggle': 'tooltip', 'data-bs-title': t('boards.len.remove'), onclick: () => { S.groups.splice(i, 1); S.lenRes = null; keep(); render(); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))))));
      body.append(el('div', { className: 'bd-scroll' }, tb));
      if (S.groups.some((g) => g.example)) body.append(el('p', { className: 'bd-note bd-warn' }, t('boards.len.exampleflag')));
    }
    body.append(el('div', { className: 'bd-grid' },
      field(t('boards.len.g.name'), (() => { const i = el('input', { className: 'field-cc',  type: 'text', 'data-boards': 'g-name', value: S.newGroup.name }); i.addEventListener('input', () => { S.newGroup.name = i.value; }); return i; })()),
      field(t('boards.len.g.nets'), (() => { const i = el('input', { className: 'field-cc',  type: 'text', 'data-boards': 'g-nets', value: S.newGroup.nets }); i.addEventListener('input', () => { S.newGroup.nets = i.value; }); return i; })()),
      field(t('boards.len.g.tol') + ' (' + t('boards.unit.mm') + ')', (() => { const i = el('input', { className: 'field-cc',  type: 'number', step: 'any', min: 0, 'data-boards': 'g-tol', value: S.newGroup.tolerance }); i.addEventListener('input', () => { S.newGroup.tolerance = i.value; }); return i; })())));
    body.append(el('div', { className: 'bd-row' }, btn('addGroup', t('boards.act.addGroup'), J.addGroup), btn('lengths', t('boards.act.lengths'), J.lengths, true)));
    const r = S.lenRes; if (!r) return;
    for (const g of r.groups) {
      body.append(el('p', { className: 'bd-note' }, el('strong', {}, g.name), ' ' + (g.rows.length ? t('boards.len.groupsum', { n: g.rows.length, ref: fx(g.reference, 3), spread: fx(g.spread, 3) }) : t('boards.len.empty'))));
      if (!g.rows.length) continue;
      const tb = el('table', { className: 'bd-table', 'data-boards-out': 'len-' + g.name }, el('thead', {}, el('tr', {}, ['net', 'length', 'delta', 'ps', ''].map((k) => el('th', { className: k && k !== 'net' ? 'n' : '' }, k ? t('boards.len.col.' + k) : '')))));
      const tbody = el('tbody', {}); tb.append(tbody);
      for (const row of g.rows) tbody.append(el('tr', {}, el('td', {}, row.net), el('td', { className: 'n' }, fx(row.length, 3)), el('td', { className: 'n ' + (row.ok ? '' : 'bd-err') }, fx(row.delta, 3)), el('td', { className: 'n' }, fx(row.deltaDelay, 1)),
        el('td', {}, row.delta < -1e-9 && !row.ok ? el('button', { type: 'button', className: 'bd-btn btn-line btn-xs-cc', 'data-boards-act': 'tune-' + row.net, onclick: () => act('tune', () => J.tune(row.net, -row.delta)) }, t('boards.act.tune', { mm: fx(-row.delta, 2) })) : null)));
      body.append(el('div', { className: 'bd-scroll' }, tb));
      for (const p of g.pairs) body.append(el('p', { className: 'bd-note ' + (p.ok ? '' : 'bd-err') }, t('boards.len.pair', { p: p.p, n: p.n, skew: fx(p.skew, 3), ps: fx(p.skewDelay, 1) })));
    }
    if (r.problems.length) body.append(problemList(r.problems));
    body.append(el('p', { className: 'bd-note' }, t('boards.len.note')));
  }

  function renderLibrary(body) {
    body.append(el('p', { className: 'bd-note' }, t('boards.lib.help')));
    body.append(el('div', { className: 'bd-grid' }, field(t('boards.lib.by'), (() => { const i = el('input', { className: 'field-cc',  type: 'text', 'data-boards': 'lib-by', value: S.libBy, maxlength: 60 }); i.addEventListener('change', () => { S.libBy = i.value.slice(0, 60); keep(); }); return i; })())));
    body.append(el('div', { className: 'bd-row' }, btn('libUpdate', t('boards.act.libUpdate'), J.libUpdate, true), btn('libApply', t('boards.act.libApply'), () => J.libApply(false)), btn('libApplyAll', t('boards.act.libApplyAll'), () => J.libApply(true)),
      el('button', { type: 'button', className: 'bd-btn btn-line btn-xs-cc', 'data-boards-act': 'libOpen', onclick: () => pickFile('.json,application/json', J.libOpen) }, t('boards.act.libOpen')), btn('libSave', t('boards.act.libSave'), J.libSave)));
    if (S.libNote) body.append(el('p', { className: 'bd-note bd-good', 'data-boards-out': 'lib-note' }, S.libNote));
    const L = S.plib; if (!L) { body.append(el('p', { className: 'bd-note' }, t('boards.lib.none'))); return; }
    const sm = E.partslib.librarySummary(L);
    body.append(el('p', { className: 'bd-note', 'data-boards-out': 'lib' }, t('boards.lib.summary', { parts: sm.parts, active: sm.byState.active, risk: sm.byState['not-for-new'] + sm.byState['last-buy'] + sm.byState.obsolete, unknown: sm.byState.unknown })));
    const tb = el('table', { className: 'bd-table', 'data-boards-out': 'libtable' }, el('thead', {}, el('tr', {}, ['key', 'mpn', 'lifecycle', 'checked', 'by'].map((k) => el('th', {}, t('boards.lib.col.' + k))))));
    const tbody = el('tbody', {}); tb.append(tbody);
    for (const p of E.partslib.libraryRows(L).slice(0, 80)) tbody.append(el('tr', {}, el('td', {}, p.key.replace(/^(pn|vf):/, '')), el('td', {}, p.mpn), el('td', {}, t('boards.bom.state.' + p.lifecycle)), el('td', {}, p.checked), el('td', {}, p.by)));
    body.append(el('div', { className: 'bd-scroll' }, tb));
    if (S.libConf.length) body.append(el('div', {}, el('p', { className: 'bd-warn' }, t('boards.lib.conflicts', { n: S.libConf.length })), list(S.libConf.slice(0, 10).map((c) => c.key + ': ' + c.fields.join(', ')), 'bd-warn')));
    body.append(el('p', { className: 'bd-note' }, t('boards.lib.note')));
  }


  // ---------------------------------------------------------------- the browser: sheets, parts, nets, layers, problems (MW.89)
  // Built once, kept across render(); only the rows in view exist as elements. No polling: the drawing's selection arrives through host.view.onSelection.
  const BR = { text: '', tree: null, view: null, folded: new Set(['problems', 'layers', 'groups']), sel: new Set(), cur: null, anchor: null, rows: [], tagged: null, ids: null, only: null, fromTree: false, off: null, dom: null, menu: null };
  const BR_RH = 24;
  const brLabel = (r) => r.label;
  function brRebuild() {
    BR.tagged = null; BR.ids = null;
    if (!S.board) { BR.tree = null; return; }
    const probs = [...(S.drc ? S.drc.problems : []), ...(S.fab ? S.fab.problems : [])].filter((p) => p.severity !== 'info').map((p) => ({ ...p, message: words(p) }));
    BR.tree = E.browse.browseTree(S.board, { circuit: S.circuit || null, problems: probs, groups: (S.groups || []).map((g) => ({ name: g.name, nets: Array.isArray(g.nets) ? g.nets : String(g.nets || '').split(/[ ,]+/).filter(Boolean) })) });
    if (host.view) { BR.tagged = E.browse.tagEnts(S.board); BR.ids = host.view.match(BR.tagged); }
  }
  function brRows() {
    const tr = BR.text.trim() ? E.browse.filterTree(BR.tree, BR.text) : BR.tree, rows = [];
    const head = (key, label, n) => { rows.push({ id: 'head:' + key, kind: 'head', key, level: 1, label, n, fold: true, open: !BR.folded.has(key) }); return !BR.folded.has(key); };
    const partRow = (p, level) => ({ id: p.id, kind: 'part', level, label: p.ref + (p.value ? '  ' + p.value : ''), n: p.package || '', title: [p.ref, p.value, p.package, p.side].filter(Boolean).join(' · ') });
    const byId = new Map(tr.parts.map((p) => [p.id, p]));
    if (tr.sheets.length && head('sheets', t('boards.br.sheets'), tr.sheets.length)) for (const sh of tr.sheets) {
      const open = !BR.folded.has(sh.id); rows.push({ id: sh.id, kind: 'sheet', level: 2, label: sh.name, n: sh.parts.length, fold: true, open });
      if (open) for (const pid of sh.parts) if (byId.has(pid)) rows.push({ ...partRow(byId.get(pid), 3), id: pid, sheetOf: sh.id });
    }
    if (head('parts', t('boards.br.parts'), tr.parts.length)) for (const p of tr.parts) rows.push(partRow(p, 2));
    if (head('nets', t('boards.br.nets'), tr.nets.length)) for (const n of tr.nets) rows.push({ id: n.id, kind: 'net', level: 2, label: n.name, n: t('boards.br.netinfo', { pads: n.pads, routed: n.routed ? n.routed.n : '–', of: n.routed ? n.routed.of : '–', len: fx(n.length, 1) }), title: n.name });
    if (tr.groups.length && head('groups', t('boards.br.groups'), tr.groups.length)) for (const g of tr.groups) rows.push({ id: g.id, kind: 'group', level: 2, label: g.name, n: g.nets.length });
    if (head('layers', t('boards.br.layers'), tr.layers.length)) for (const l of tr.layers) rows.push({ id: l.id, kind: 'layer', level: 2, label: l.name, n: l.count });
    if (head('problems', t('boards.br.problems'), tr.problems.length)) for (const p of tr.problems) rows.push({ id: p.id, kind: 'problem', level: 2, label: p.message, n: '', sev: p.severity });
    return rows;
  }
  const brRowEl = (r, i) => {
    const sel = BR.sel.has(r.id), n = el('div', { className: 'bd-tr' + (r.kind === 'head' ? ' is-head' : '') + (sel ? ' is-sel' : '') + (BR.cur === r.id ? ' is-cur' : ''), role: 'treeitem', id: 'bd-tr-' + i, 'aria-level': r.level, 'aria-selected': r.kind === 'head' ? null : String(sel), 'aria-expanded': r.fold ? String(!!r.open) : null, 'data-br-id': r.id, 'data-br-kind': r.kind, title: r.title || r.label });
    n.style.top = (i * BR_RH) + 'px'; n.style.paddingLeft = (r.level - 1) * 0.9 + 0.3 + 'rem';
    n.append(el('span', { className: 'bd-tw', 'aria-hidden': 'true' }, r.fold ? (r.open ? '▾' : '▸') : ''));
    if (r.kind === 'layer') { const on = host.view ? host.view.layerOn(r.label) : true; const cb = el('input', { type: 'checkbox', tabindex: '-1', 'data-br-layer': r.label, 'aria-label': t('boards.br.layer.show', { name: r.label }), checked: on }); cb.addEventListener('click', (e) => e.stopPropagation()); cb.addEventListener('change', () => { if (host.view) host.view.setLayer(r.label, cb.checked); }); n.append(cb); }
    if (r.kind === 'problem') n.append(el('i', { className: 'bi ' + (r.sev === 'error' ? 'bi-x-octagon bd-err' : 'bi-exclamation-triangle bd-warn'), 'aria-hidden': 'true' }));
    n.append(el('span', { className: 'bd-tl' }, brLabel(r)), r.n !== '' && r.n !== undefined ? el('span', { className: 'bd-tn' }, String(r.n)) : null);
    return n;
  };
  function brPaint() {
    const D_ = BR.dom; if (!D_) return;
    const top = D_.tree.scrollTop, h = D_.tree.clientHeight || 384, a = Math.max(0, Math.floor(top / BR_RH) - 4), b = Math.min(BR.rows.length, Math.ceil((top + h) / BR_RH) + 4);
    D_.inner.style.height = BR.rows.length * BR_RH + 'px';
    const kids = []; for (let i = a; i < b; i++) kids.push(brRowEl(BR.rows[i], i));
    D_.inner.replaceChildren(...kids);
    const ci = BR.cur ? BR.rows.findIndex((r) => r.id === BR.cur) : -1;
    if (ci >= 0) D_.tree.setAttribute('aria-activedescendant', 'bd-tr-' + ci); else D_.tree.removeAttribute('aria-activedescendant');
  }
  function brUpdate() {
    const D_ = BR.dom; if (!D_) return;
    D_.empty.hidden = !!S.board; D_.tools.hidden = D_.tree.hidden = !S.board; D_.note.hidden = true;
    if (!S.board) return;
    BR.rows = brRows();
    const keep_ = new Set(BR.rows.map((r) => r.id)); for (const id of [...BR.sel]) if (!keep_.has(id) && !BR.tree.parts.some((p) => p.id === id) && !BR.tree.nets.some((n) => n.id === id)) BR.sel.delete(id);
    if (BR.cur && !keep_.has(BR.cur)) BR.cur = null;
    D_.note.hidden = !!BR.ids; if (!BR.ids) D_.note.textContent = t('boards.br.nomatch');
    D_.clear.hidden = !BR.only; D_.dimnote.hidden = !BR.only; if (BR.only) D_.dimnote.textContent = t('boards.br.dimnote', { net: BR.only.slice(4) });
    D_.count.textContent = t('boards.br.counts', { parts: BR.tree.counts.parts, nets: BR.tree.counts.nets, layers: BR.tree.counts.layers });
    brPaint();
  }
  /** Drawn objects (CadCraft ids) that stand for these tree ids. */
  function brDrawn(idsList) {
    if (!BR.ids || !BR.tagged) return [];
    const out = new Set();
    for (const id of idsList) {
      const [kind, ...rest] = id.split(':'), name = rest.join(':'); let list = [id];
      if (kind === 'sheet') list = (BR.tree.sheets.find((s) => s.id === id) || { parts: [] }).parts;
      else if (kind === 'group') list = (BR.tree.groups.find((g) => g.id === id) || { nets: [] }).nets.map(E.browse.netId);
      else if (kind === 'problem') { const p = BR.tree.problems.find((x) => x.id === id); list = p ? [...p.parts, ...p.nets] : []; }
      for (const x of list) for (const i of E.browse.entitiesOf(BR.tagged, x)) out.add(BR.ids[i]);
    }
    return [...out];
  }
  function brBox(idsList) {
    let b = null;
    for (const id of idsList) {
      const bx = id.startsWith('problem:') ? E.browse.extentOfProblem(S.board, BR.tree, id) : id.startsWith('sheet:') ? (BR.tree.sheets.find((s) => s.id === id) || { parts: [] }).parts.reduce((a, pid) => mergeBox(a, E.browse.extentOf(S.board, pid)), null) : id.startsWith('group:') ? (BR.tree.groups.find((g) => g.id === id) || { nets: [] }).nets.reduce((a, n) => mergeBox(a, E.browse.extentOf(S.board, E.browse.netId(n))), null) : E.browse.extentOf(S.board, id);
      b = mergeBox(b, bx);
    }
    return b;
  }
  const mergeBox = (a, b) => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  function brShow(idsList, zoom) {
    if (!host.view || !idsList.length) return;
    const real = idsList.filter((i) => !i.startsWith('layer:'));
    BR.fromTree = true;
    try {
      if (BR.ids) host.view.select(brDrawn(real));
      if (zoom) { let b = brBox(real); if (b) { const pad = Math.max(2, 0.15 * Math.max(b[2] - b[0], b[3] - b[1])); b = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad]; host.view.zoom(b); } }
    } finally { BR.fromTree = false; }
  }
  function brPick(i, e) {
    const r = BR.rows[i]; if (!r) return;
    BR.cur = r.id;
    if (r.kind === 'head') { brToggle(r, undefined); return; }
    if (e && e.shiftKey && BR.anchor) {
      const a = BR.rows.findIndex((x) => x.id === BR.anchor); BR.sel = new Set();
      for (let k = Math.min(a, i); k <= Math.max(a, i); k++) if (BR.rows[k] && BR.rows[k].kind !== 'head' && BR.rows[k].kind !== 'layer') BR.sel.add(BR.rows[k].id);
    } else if (e && (e.ctrlKey || e.metaKey)) { if (BR.sel.has(r.id)) BR.sel.delete(r.id); else BR.sel.add(r.id); BR.anchor = r.id; }
    else { BR.sel = new Set([r.id]); BR.anchor = r.id; }
    brPaint();
    brShow([...BR.sel], true);
  }
  function brToggle(r, want) {
    const key = r.kind === 'head' ? r.key : r.id, open = want === undefined ? BR.folded.has(key) : want;
    if (open) BR.folded.delete(key); else BR.folded.add(key);
    BR.rows = brRows(); brPaint();
  }
  function brClose() { if (BR.menu) { BR.menu.remove(); BR.menu = null; } }
  function brMenu(i, e) {
    const r = BR.rows[i]; if (!r || r.kind === 'head') return;
    e.preventDefault(); brClose(); BR.cur = r.id; if (!BR.sel.has(r.id)) { BR.sel = new Set([r.id]); BR.anchor = r.id; } brPaint();
    const items = [];
    if (r.kind !== 'layer') items.push([t('boards.br.zoom'), () => brShow([r.id], true)]);
    if (r.kind === 'net') items.push([t('boards.br.only'), () => brOnly(r.id)]);
    if (BR.only) items.push([t('boards.br.clear'), () => brOnly(null)]);
    items.push([t('boards.br.copy'), async () => { const name = r.kind === 'problem' ? r.label : r.id.slice(r.id.indexOf(':') + 1); try { await navigator.clipboard.writeText(name); say(t('boards.br.copied', { name }), 'bd-good'); } catch { say(t('boards.br.copyfail'), 'bd-warn'); } }]);
    const m = el('div', { className: 'bd-menu', role: 'menu', 'aria-label': t('boards.br.menu') }, items.map(([label, fn], k) => el('button', { type: 'button', role: 'menuitem', 'data-br-menu': k, onclick: () => { brClose(); fn(); } }, label)));
    m.style.left = Math.min(e.clientX, innerWidth - 190) + 'px'; m.style.top = Math.min(e.clientY, innerHeight - 40 * items.length) + 'px';
    document.body.append(m); BR.menu = m; m.querySelector('button').focus();
    m.addEventListener('keydown', (k) => { const bs = [...m.querySelectorAll('button')], c = bs.indexOf(document.activeElement); if (k.key === 'ArrowDown') { bs[(c + 1) % bs.length].focus(); k.preventDefault(); } else if (k.key === 'ArrowUp') { bs[(c - 1 + bs.length) % bs.length].focus(); k.preventDefault(); } else if (k.key === 'Escape') { brClose(); BR.dom.tree.focus(); } });
    setTimeout(() => document.addEventListener('pointerdown', (ev) => { if (BR.menu && !BR.menu.contains(ev.target)) brClose(); }, { once: true }), 0);
  }
  /** Show only one net: every other drawn object is coloured grey until cleared (null). */
  function brOnly(netId) {
    if (!host.view || !BR.ids) return;
    BR.only = netId || null;
    if (!netId) host.view.dim(null);
    else { const keepIx = new Set(E.browse.entitiesOf(BR.tagged, netId)); host.view.dim(BR.ids.filter((_, k) => !keepIx.has(k) && BR.tagged[k].layer !== 'PCB-OUTLINE')); }
    brUpdate();
    if (netId) say(t('boards.br.dimnote', { net: netId.slice(4) }), 'bd-note');
  }
  function brKey(e) {
    const i = BR.cur ? BR.rows.findIndex((r) => r.id === BR.cur) : -1, last = BR.rows.length - 1;
    const go = (k) => { k = Math.max(0, Math.min(last, k)); BR.cur = BR.rows[k].id; if (!e.shiftKey || !BR.anchor) BR.anchor = BR.cur; brScrollTo(k); brPaint(); };
    if (!BR.rows.length) return;
    if (e.key === 'ArrowDown') { go(i + 1); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { go(i < 0 ? 0 : i - 1); e.preventDefault(); }
    else if (e.key === 'Home') { go(0); e.preventDefault(); }
    else if (e.key === 'End') { go(last); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { const r = BR.rows[i]; if (r && r.fold && !r.open) brToggle(r, true); else if (r && r.fold) go(i + 1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { const r = BR.rows[i]; if (r && r.fold && r.open) brToggle(r, false); else if (r) { for (let k = i - 1; k >= 0; k--) if (BR.rows[k].level < r.level) { go(k); break; } } e.preventDefault(); }
    else if (e.key === 'Enter' || e.key === ' ') { const r = BR.rows[i]; if (!r) return; e.preventDefault(); if (r.kind === 'head') brToggle(r); else if (e.key === ' ' && r.kind === 'layer') { const cb = BR.dom.inner.querySelector('[data-br-id="' + CSS.escape(r.id) + '"] input'); if (cb) cb.click(); } else { BR.sel = e.key === 'Enter' && !(e.ctrlKey || e.metaKey) ? new Set([r.id]) : (BR.sel.has(r.id) ? (BR.sel.delete(r.id), BR.sel) : BR.sel.add(r.id)); BR.anchor = r.id; brPaint(); if (r.kind !== 'layer') brShow([...BR.sel], e.key === 'Enter'); } }
    else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) { const n = BR.dom.inner.querySelector('[data-br-id="' + CSS.escape(BR.cur || '') + '"]'); const rc = (n || BR.dom.tree).getBoundingClientRect(); brMenu(i, { preventDefault() {}, clientX: rc.left + 30, clientY: rc.bottom }); e.preventDefault(); }
    else if (e.key === 'Escape') { if (BR.only) brOnly(null); }
  }
  function brScrollTo(k) { const T = BR.dom.tree, y = k * BR_RH; if (y < T.scrollTop) T.scrollTop = y; else if (y + BR_RH > T.scrollTop + T.clientHeight) T.scrollTop = y + BR_RH - T.clientHeight; }
  /** The drawing's selection changed (host.view.onSelection): mark the matching lines and scroll the first into view. */
  function brFromDrawing(ids) {
    if (BR.fromTree || !BR.dom || !BR.tagged || !S.board) return;
    if (!BR.ids) { BR.ids = host.view.match(BR.tagged); if (!BR.ids) return; }
    const at = new Map(BR.ids.map((d, i) => [d, i])), marked = [];
    for (const d of ids) { const i = at.get(d); if (i === undefined) continue; const id = E.browse.idOfEntity(BR.tagged, i); if (id && !marked.includes(id)) marked.push(id); }
    BR.sel = new Set(marked);
    if (!marked.length) { brPaint(); return; }
    if (BR.text) { BR.text = ''; BR.dom.search.value = ''; }
    const first = marked[0], sect = first.startsWith('net:') ? 'nets' : 'parts'; BR.folded.delete(sect);
    BR.rows = brRows();
    const k = BR.rows.findIndex((r) => r.id === first);
    if (k >= 0) { BR.cur = first; BR.anchor = first; brScrollTo(k); }
    brPaint();
  }
  function brMount(body) {
    if (!BR.dom) {
      const search = el('input', { className: 'field-cc',  type: 'search', 'data-boards': 'br-search', 'aria-label': t('boards.br.search'), placeholder: t('boards.br.search.ph'), autocomplete: 'off' });
      search.addEventListener('input', () => { BR.text = search.value; BR.rows = BR.tree ? brRows() : []; BR.dom.tree.scrollTop = 0; brUpdateCounts(); brPaint(); });
      const clear = el('button', { type: 'button', className: 'bd-btn btn-line btn-xs-cc', 'data-boards-act': 'br-clear', onclick: () => brOnly(null) }, t('boards.br.clear'));
      const tree = el('div', { className: 'bd-tree', role: 'tree', tabindex: '0', 'aria-label': t('boards.br.tree'), 'aria-multiselectable': 'true', 'data-boards-tree': '' });
      const inner = el('div', { className: 'bd-tree-in' }); tree.append(inner);
      tree.addEventListener('scroll', () => { BR.scroll = tree.scrollTop; brPaint(); });
      tree.addEventListener('keydown', brKey);
      tree.addEventListener('click', (e) => { const n = e.target.closest('[data-br-id]'); if (!n) return; const i = BR.rows.findIndex((r) => r.id === n.getAttribute('data-br-id')); if (e.target.classList.contains('bd-tw') && BR.rows[i].fold) { BR.cur = BR.rows[i].id; brToggle(BR.rows[i]); return; } brPick(i, e); tree.focus({ preventScroll: true }); });
      tree.addEventListener('dblclick', (e) => { const n = e.target.closest('[data-br-id]'); if (!n) return; const r = BR.rows.find((x) => x.id === n.getAttribute('data-br-id')); if (r && r.fold && r.kind !== 'head') brToggle(r); });
      tree.addEventListener('contextmenu', (e) => { const n = e.target.closest('[data-br-id]'); if (!n) return; brMenu(BR.rows.findIndex((r) => r.id === n.getAttribute('data-br-id')), e); });
      BR.dom = { search, clear, tree, inner, empty: el('p', { className: 'bd-note' }, t('boards.br.none')), note: el('p', { className: 'bd-note bd-warn', role: 'status', 'data-boards-out': 'br-nomatch' }), dimnote: el('p', { className: 'bd-note', 'data-boards-out': 'br-dim' }), count: el('p', { className: 'bd-note', 'data-boards-out': 'br-count' }), tools: el('div', { className: 'bd-row' }) };
      BR.dom.tools.append(search, clear);
      if (host.view) BR.off = host.view.onSelection(brFromDrawing);
    }
    body.append(BR.dom.empty, BR.dom.tools, BR.dom.count, BR.dom.note, BR.dom.dimnote, BR.dom.tree, el('p', { className: 'bd-note' }, t('boards.br.keys')));
    brRebuild(); BR.dom.tree.scrollTop = BR.scroll || 0; brUpdate();
  }
  function brUpdateCounts() {
    if (!BR.tree) return;
    const tr = BR.text.trim() ? E.browse.filterTree(BR.tree, BR.text) : BR.tree;
    BR.dom.count.textContent = t('boards.br.counts', { parts: tr.counts.parts, nets: tr.counts.nets, layers: tr.counts.layers });
  }
  const renderBrowser = (body) => brMount(body);

  const RENDER = { board: renderBoard, browser: renderBrowser, view3d: renderView3d, stackup: renderStackup, drc: (b) => renderChecks(b, 'drc'), fab: (b) => renderChecks(b, 'fab'), files: renderFiles, panel: renderPanel, bom: renderBom, access: renderAccess, length: renderLength, library: renderLibrary };
  const wrap = el('div', { className: 'bd-panel' }, el('p', { className: 'bd-note' }, t('boards.notice')), status, Object.keys(RENDER).map((id) => section(id, id === 'board')));
  root.append(wrap);
  function render() { const keepFocus = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-boards'); for (const [id, body] of sections) { body.replaceChildren(); try { RENDER[id](body); } catch (e) { body.append(el('p', { className: 'bd-err' }, t('boards.failed', { why: String(e.message || e).slice(0, 160) }))); } } if (keepFocus) { const f = root.querySelector('[data-boards="' + keepFocus + '"]'); if (f) f.focus(); } }
  if (S.board) ensureStackup();
  render();
  if (get('bigboard', false) && !S.board) bigGet('board').then((j) => { const r = j && !S.board ? E.readBoard(j) : null; if (r && r.board) { S.board = r.board; ensureStackup(); render(); } });   // a large board waits in the database

  const api = {
    board: () => S.board, boardJson: () => (S.board ? S.board.toJSON() : null), state: () => S,
    /** Load a cc-board object (from the Board to enclosure add-on, a file or a test). */
    setBoard(json, label) { const r = E.readBoard(json); if (!r.board) return false; S.board = r.board; S.circuit = null; S.report = null; stale(); ensureStackup(); keep(); say(t('boards.file.board', { name: label || r.board.name, parts: r.board.parts.length }), 'bd-good'); render(); return true; },
    /** Run a job by name (the buttons do the same): example, drc, fab, files, panel, impedance, width … → the status text. */
    async run(what, ...args) { const msg = await J[what](...args); say(msg, 'bd-good'); render(); return msg; },
    set(patch) { for (const [k, v] of Object.entries(patch)) { if (k in S.imp) S.imp[k] = v; else if (k in S.size) S.size[k] = v; } keep(); render(); },
    setPanel(o) { S.panelOpts = { ...S.panelOpts, ...o }; S.panel = null; keep(); render(); },
    /** The drawing was edited: found = { refs: [{ s, at, rot }], outline } in mm → what changed (boarddraw.readBack). */
    readBack(found) { need(); const r = D.readBack(S.board, found); stale(); keep(); render(); return r; },
    refresh: render,
    /** The 3D view's canvas and scene (tests, a lab pass): { canvas, scene } or null while the section is closed or there is no board. */
    view3d() { const c = root.querySelector('[data-boards-3d]'); return c ? { canvas: c, scene: S.scene3, view: S.view3 } : null; },
    /** The browser's state and calls (tests, a lab pass). */
    browser: { rows: () => BR.rows.slice(), selected: () => [...BR.sel], tree: () => BR.tree, only: () => BR.only, matched: () => !!BR.ids },
    unmount() { try { if (BR.only && host.view) host.view.dim(null); } catch { /* the drawing is gone */ } try { BR.off && BR.off(); } catch { /* gone */ } brClose(); document.getElementById('bd-panel-css')?.remove(); wrap.remove(); },
  };
  return api;
}
