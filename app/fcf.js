/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fcf.js — feature control frames (geometric tolerances; command TOLERANCE, MW.1342). No DOM: bin/test-cadcraft-tolerance.mjs runs it in Node.
 *
 * The object: { type: 'tolerance', x, y, rot?, s, st, dimstyle?, ann?, as?, layer, color, z? }
 *   (x, y) is the left middle of the first row; rot (radians) the direction the rows read; st the dimension style values it draws with
 *   (txt = text height, gap = DIMGAP, scale = DIMSCALE or the annotation scale, clrd = box colour, clrt = text colour, txsty);
 *   s the content in the text form DXF and DWG use: cells separated by %%v, rows by ^J, symbols as letters of the GDT font
 *   written {\Fgdt;x}. We draw the symbols as our own line figures, so no font file is needed.
 *
 *   parseFcf(s)            → { lines: [{ symbol, tol1, tol2, datum1, datum2, datum3, n, extra }], height, projected, datumId }
 *   formatFcf(model)       → the string (a cell that was not changed is written as it came, with its format codes)
 *   cellItems(raw)         → [{ sym: 'j' } | { text: 'A' }]: what a cell shows
 *   fcfLayout(e)           → { w, up, down, rows, h, gap } in local units (the first row's middle at y = 0)
 *   fcfGeometry(e)         → the plain entities it draws (layer 0, colours by block unless the style says)
 *   fcfMirror(e, P, m)     → x, y, rot of a mirrored frame that still reads the right way
 */
import { advance } from './font.js';
import { FONT_EM } from './geom.js';

export const CHARACTERISTICS = Object.freeze(['j', 'r', 'i', 'f', 'b', 'a', 'g', 'c', 'e', 'u', 'd', 'k', 'h', 't']);
export const CONDITIONS = Object.freeze(['m', 'l', 's']);
export const SYMBOL_LETTERS = Object.freeze([...CHARACTERISTICS, ...CONDITIONS, 'n', 'p']);
export const MAX_STRING = 2048;

const sym = (c) => '{\\Fgdt;' + c + '}';

// ---- reading a cell -------------------------------------------------------

/** What a cell shows. Format codes we do not draw (\H, \A, \C, \W, \Q, \T, \L, \O, other fonts) are skipped here and stay in the string. */
export function cellItems(raw) {
  const s = String(raw ?? ''), out = [], stack = [];
  let gdt = false, text = '';
  const flush = () => { if (text) out.push({ text }); text = ''; };
  const push = (ch) => {
    if (gdt && SYMBOL_LETTERS.includes(ch.toLowerCase())) { flush(); out.push({ sym: ch.toLowerCase() }); } else text += ch;
  };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '{') { stack.push(gdt); continue; }
    if (ch === '}') { gdt = stack.length ? stack.pop() : false; continue; }
    if (ch === '\\' && i + 1 < s.length) {
      const c = s[i + 1];
      if (c === '\\' || c === '{' || c === '}') { push(c); i++; continue; }
      if (c === 'U' && /^\+[0-9A-Fa-f]{4}/.test(s.slice(i + 2, i + 7))) { push(String.fromCharCode(parseInt(s.slice(i + 3, i + 7), 16))); i += 6; continue; }
      if ('LlOoKk'.includes(c)) { i++; continue; }
      if (c === 'P' || c === '~') { push(' '); i++; continue; }
      const end = s.indexOf(';', i + 2);
      if ('FfHACcQTWp'.includes(c) && end > 0) {
        if (c === 'F' || c === 'f') gdt = /^(amg)?dt|^gdt/i.test(s.slice(i + 2, end));
        i = end; continue;
      }
      if (c === 'S' && end > 0) { for (const k of s.slice(i + 2, end).replace(/[\^#]/, '/')) push(k); i = end; continue; }
      push(ch); continue;
    }
    if (ch === '%' && s[i + 1] === '%') {
      const c = (s[i + 2] || '').toLowerCase();
      if (c === 'c') { flush(); out.push({ sym: 'n' }); i += 2; continue; }
      if (c === 'd') { text += '°'; i += 2; continue; }
      if (c === 'p') { text += '±'; i += 2; continue; }
      if (c === '%') { text += '%'; i += 2; continue; }
    }
    push(ch);
  }
  flush();
  return out;
}

const plain = (items) => items.map((x) => x.sym ?? x.text).join('');
const textOfItems = (items) => items.map((x) => (x.sym === 'n' ? '⌀' : x.sym ? '' : x.text)).join('');

function tolOfItems(items) {
  const list = items.slice();
  let dia = false, cond = '';
  if (list[0]?.sym === 'n') { dia = true; list.shift(); }
  if (CONDITIONS.includes(list[list.length - 1]?.sym)) cond = list.pop().sym;
  return { dia, value: textOfItems(list), cond };
}
function datumOfItems(items) {
  const list = items.slice();
  let cond = '';
  if (CONDITIONS.includes(list[list.length - 1]?.sym)) cond = list.pop().sym;
  return { ref: textOfItems(list), cond };
}

export const emptyTol = () => ({ dia: false, value: '', cond: '' });
export const emptyDatum = () => ({ ref: '', cond: '' });
export const emptyLine = () => ({ symbol: '', tol1: emptyTol(), tol2: emptyTol(), datum1: emptyDatum(), datum2: emptyDatum(), datum3: emptyDatum() });

/** Is a cell a tolerance (a number or a diameter sign) rather than a datum letter? */
const tolerancey = (items) => items[0]?.sym === 'n' || /\d/.test(plain(items.filter((x) => !x.sym)));

export const splitRows = (s) => String(s ?? '').split('^J');
export const splitCells = (row) => row.split(/%%[vV]/);

export function parseFcf(s) {
  const model = { lines: [], height: '', projected: false, datumId: '', other: [] };
  if (!String(s ?? '')) return model;
  const rows = splitRows(String(s).slice(0, MAX_STRING));
  rows.forEach((row, ri) => {
    const cells = splitCells(row), items = cells.map(cellItems);
    const first = items[0];
    const isFrame = first.length === 1 && CHARACTERISTICS.includes(first[0].sym) || (cells.length > 1 && !first.length);
    if (isFrame) {
      const line = { ...emptyLine(), symbol: first[0]?.sym || '', row: ri, n: cells.length, raw: { symbol: cells[0] }, extra: [] };
      let i = 1;
      if (i < cells.length) { line.tol1 = tolOfItems(items[i]); line.raw.tol1 = cells[i++]; }
      if (i < cells.length && (!items[i].length || tolerancey(items[i]))) { line.tol2 = tolOfItems(items[i]); line.raw.tol2 = cells[i++]; }
      for (const k of ['datum1', 'datum2', 'datum3']) if (i < cells.length) { line[k] = datumOfItems(items[i]); line.raw[k] = cells[i++]; }
      line.extra = cells.slice(i);
      model.lines.push(line);
    } else if (cells.length === 1 && items[0].at(-1)?.sym === 'p' && !model.projected) {
      model.projected = true; model.height = textOfItems(items[0].slice(0, -1)); model.heightRaw = row; model.heightRow = ri;
    } else if (cells.length === 1 && row !== '' && !model.datumId) {
      model.datumId = textOfItems(items[0]); model.datumRaw = row; model.datumRow = ri;
    } else model.other.push({ row: ri, raw: row });
  });
  return model;
}

// ---- writing --------------------------------------------------------------

/** Typed text → cell text: the signs a person types become the codes the file form uses, and nothing they type can split a cell. */
const enc = (v) => String(v ?? '').replace(/\\/g, '\\\\').replace(/[{}]/g, (c) => '\\' + c).replace(/⌀/g, '%%c').replace(/°/g, '%%d').replace(/±/g, '%%p').replace(/\^J/g, '^ J').replace(/%%[vV]/g, '');

const tolText = (t) => (t.dia ? sym('n') : '') + enc(t.value) + (t.cond ? sym(t.cond) : '');
const datumText = (d) => enc(d.ref) + (d.cond ? sym(d.cond) : '');
const sameTol = (a, b) => !!a.dia === !!b.dia && a.value === b.value && a.cond === b.cond;
const keep = (raw, same, canon) => (raw !== undefined && same(cellItems(raw)) ? raw : canon);

function lineCells(l) {
  const raw = l.raw || {};
  const symbol = keep(raw.symbol, (it) => (it.length ? it[0].sym === l.symbol : !l.symbol), l.symbol ? sym(l.symbol) : '');
  const tol = (k) => keep(raw[k], (it) => sameTol(tolOfItems(it), l[k]), tolText(l[k]));
  const dat = (k) => keep(raw[k], (it) => { const d = datumOfItems(it); return d.ref === l[k].ref && d.cond === l[k].cond; }, datumText(l[k]));
  const cells = [symbol, tol('tol1')];
  const t2 = tol('tol2'), datums = ['datum1', 'datum2', 'datum3'].map(dat);
  // an absent second tolerance takes no cell, unless it came with one or a reader would take the first datum for it
  if (t2 !== '' || raw.tol2 !== undefined) cells.push(t2);
  cells.push(...datums);
  cells.push(...(l.extra || []));
  const min = l.n ?? 0;
  while (cells.length > Math.max(min, 1) && cells[cells.length - 1] === '') cells.pop();
  return cells.join('%%v');
}

export const lineIsEmpty = (l) => !l.symbol && !l.tol1.value && !l.tol1.dia && !l.tol2.value && !l.tol2.dia && !l.datum1.ref && !l.datum2.ref && !l.datum3.ref && !(l.extra || []).some(Boolean);

export function formatFcf(model) {
  const rows = [];
  const put = (row, text) => rows.push({ row, text });
  for (const l of model.lines || []) if (l.n !== undefined || !lineIsEmpty(l)) put(l.row, lineCells(l));
  if (model.projected) put(model.heightRow, keep(model.heightRaw, (it) => it.at(-1)?.sym === 'p' && textOfItems(it.slice(0, -1)) === model.height, enc(model.height) + sym('p')));
  else if (model.height) put(model.heightRow, enc(model.height));
  if (model.datumId) put(model.datumRow, keep(model.datumRaw, (it) => textOfItems(it) === model.datumId, enc(model.datumId)));
  for (const o of model.other || []) put(o.row, o.raw);
  // a string that came from a file keeps its row order; a row added since puts them in the usual order (frames, height, identifier)
  if (rows.every((r) => r.row !== undefined)) rows.sort((a, b) => a.row - b.row);
  return rows.map((r) => r.text).join('^J');
}

// ---- drawing --------------------------------------------------------------

// Our own figures in a square of side 1 centred on 0: ['L', x1, y1, x2, y2…] a run of lines, ['C', x, y, r] a circle, ['A', x, y, r, a0, a1] an arc.
const runout = (x) => [['L', x - 0.18, -0.42, x + 0.22, 0.42], ['L', x + 0.02, 0.26, x + 0.22, 0.42, x + 0.22, 0.14]];
const tangents = (r, a) => {
  const c = Math.cos(a), s = Math.sin(a), k = 0.55;
  return [1, -1].map((d) => ['L', -s * r * d - c * k, c * r * d - s * k, -s * r * d + c * k, c * r * d + s * k]);
};
const ring = ['C', 0, 0, 0.5];
export const FIGURES = Object.freeze({
  a: [['L', 0.5, -0.38, -0.5, -0.38, 0.3, 0.42]],
  b: [['L', -0.5, -0.42, 0.5, -0.42], ['L', 0, -0.42, 0, 0.5]],
  c: [['L', -0.55, -0.3, 0.25, -0.3, 0.55, 0.3, -0.25, 0.3, -0.55, -0.3]],
  d: [['A', 0, -0.22, 0.5, 0, Math.PI], ['L', -0.5, -0.22, 0.5, -0.22]],
  e: [['C', 0, 0, 0.42]],
  f: [['L', -0.45, -0.45, -0.02, 0.45], ['L', 0.02, -0.45, 0.45, 0.45]],
  g: [['C', 0, 0, 0.27], ...tangents(0.27, 65 * Math.PI / 180)],
  h: runout(0),
  i: [['L', -0.3, 0.3, 0.3, 0.3], ['L', -0.5, 0, 0.5, 0], ['L', -0.3, -0.3, 0.3, -0.3]],
  j: [['C', 0, 0, 0.32], ['L', -0.5, 0, 0.5, 0], ['L', 0, -0.5, 0, 0.5]],
  k: [['A', 0, -0.22, 0.5, 0, Math.PI]],
  l: [ring, ['L', -0.14, 0.27, -0.14, -0.26, 0.2, -0.26]],
  m: [ring, ['L', -0.25, -0.25, -0.22, 0.26, 0, -0.06, 0.22, 0.26, 0.25, -0.25]],
  n: [['C', 0, 0, 0.34], ['L', -0.34, -0.48, 0.34, 0.48]],
  p: [ring, ['L', -0.13, -0.28, -0.13, 0.28, 0.08, 0.28, 0.18, 0.2, 0.18, 0.08, 0.08, 0, -0.13, 0]],
  r: [['C', 0, 0, 0.45], ['C', 0, 0, 0.22]],
  s: [ring, ['L', 0.18, 0.19, 0.08, 0.28, -0.08, 0.28, -0.18, 0.18, -0.14, 0.06, 0.14, -0.06, 0.18, -0.18, 0.08, -0.28, -0.08, -0.28, -0.18, -0.19]],
  t: [...runout(-0.28), ...runout(0.24), ['L', -0.46, -0.42, 0.06, -0.42]],
  u: [['L', -0.5, 0, 0.5, 0]],
});

const SYM_W = 1.1, SYM_PAD = 0.1;
const textW = (s, h) => advance(s) / 1000 * h * FONT_EM;
const itemsWidth = (items, h) => items.reduce((a, x, i) => a + (x.sym ? SYM_W * h : textW(x.text, h)) + (i ? SYM_PAD * h : 0), 0);

export function fcfSizes(e) {
  const st = e.st || {}, S = st.scale > 0 ? st.scale : 1;
  const h = (st.txt > 0 ? st.txt : 2.5) * S;
  const gap = Math.abs(Number.isFinite(st.gap) ? st.gap : 0.625) * S;
  return { h, gap };
}

export function fcfLayout(e) {
  const { h, gap } = fcfSizes(e);
  const RH = 2 * h;
  const source = splitRows(String(e.s ?? '').slice(0, MAX_STRING)).map(splitCells);
  const rows = source.map((cells) => cells.map((raw) => cellItems(raw)));
  const cellW = (items, i) => Math.max(itemsWidth(items, h) + 2 * gap, i === 0 && items.length === 1 && items[0].sym ? RH : 0);
  // rows with the same characteristic one above the other share one tall symbol box
  const same = (a, b) => a.length === 1 && b.length === 1 && CHARACTERISTICS.includes(a[0].sym) && a[0].sym === b[0].sym;
  const out = [];
  let w = 0, k = 0;
  for (let r = 0; r < rows.length; r++) {
    const items = rows[r];
    if (!items.some((c) => c.length)) continue;   // an empty row takes no room
    const prev = out[out.length - 1];
    const joined = !!prev && items.length > 1 && prev.cells[0] && same(prev.cells[0].first, items[0]);
    const cells = [];
    let x = 0;
    if (joined) {
      const head = prev.cells[0];
      head.rows++;
      x = head.w;
      cells.push({ x: 0, w: head.w, items: [], first: items[0], rows: 0 });
    }
    items.forEach((it, i) => {
      if ((joined && i === 0) || !it.length) return;
      const cw = cellW(it, i);
      cells.push({ x, w: cw, items: it, first: it, rows: 1 });
      x += cw;
    });
    out.push({ y: -k * RH, cells });
    k++;
    w = Math.max(w, x);
  }
  return { w, up: h, down: k ? (k - 1) * RH + h : h, rows: out, h, gap };
}

/** The entities the frame draws, in the drawing's coordinates. */
export function fcfGeometry(e) {
  const L = fcfLayout(e), { h, gap } = L, st = e.st || {};
  const rot = e.rot || 0, c = Math.cos(rot), n = Math.sin(rot);
  const at = (x, y) => ({ x: e.x + c * x - n * y, y: e.y + n * x + c * y });
  const col = (v) => (v === undefined ? 0 : v);
  const line = { layer: '0', color: col(st.clrd) }, ink = { layer: '0', color: col(st.clrt) };
  const out = [];
  const seg = (base, x1, y1, x2, y2) => { const a = at(x1, y1), b = at(x2, y2); out.push({ ...base, type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y }); };
  const figure = (name, cx, cy, size) => {
    for (const f of FIGURES[name] || []) {
      if (f[0] === 'L') for (let i = 1; i + 3 < f.length; i += 2) seg(ink, cx + f[i] * size, cy + f[i + 1] * size, cx + f[i + 2] * size, cy + f[i + 3] * size);
      else {
        const p = at(cx + f[1] * size, cy + f[2] * size);
        if (f[0] === 'C') out.push({ ...ink, type: 'circle', cx: p.x, cy: p.y, r: f[3] * size });
        else out.push({ ...ink, type: 'arc', cx: p.x, cy: p.y, r: f[3] * size, a0: f[4] + rot, a1: f[5] + rot });
      }
    }
  };
  for (const row of L.rows) {
    for (const cell of row.cells) {
      if (!cell.rows) continue;
      const top = row.y + h, bot = row.y + h - cell.rows * 2 * h, x0 = cell.x, x1 = cell.x + cell.w, mid = (top + bot) / 2;
      seg(line, x0, bot, x1, bot); seg(line, x1, bot, x1, top); seg(line, x1, top, x0, top); seg(line, x0, top, x0, bot);
      let x = x0 + (cell.w - itemsWidth(cell.items, h)) / 2;
      cell.items.forEach((it, i) => {
        if (i) x += SYM_PAD * h;
        if (it.sym) { figure(it.sym, x + SYM_W * h / 2, mid, h); x += SYM_W * h; return; }
        const p = at(x, mid);
        out.push({ ...ink, type: 'text', x: p.x, y: p.y, h, rot, s: it.text, ha: 'left', va: 'middle', wf: 1, ...(st.txsty && st.txsty !== 'Standard' ? { style: st.txsty } : {}) });
        x += textW(it.text, h);
      });
    }
  }
  return out;
}

/** A mirrored frame reads the right way: it takes the mirrored place with its text left to right. P maps a point. */
export function fcfMirror(e, P) {
  const L = fcfLayout(e), rot = e.rot || 0, u = { x: Math.cos(rot), y: Math.sin(rot) };
  const o = P(e.x, e.y), q = P(e.x + u.x, e.y + u.y);
  const k = Math.hypot(q.x - o.x, q.y - o.y) || 1;
  const d = { x: (q.x - o.x) / k, y: (q.y - o.y) / k };
  if (d.x > 1e-9 || (Math.abs(d.x) <= 1e-9 && d.y > 0)) {
    // the direction is readable as mirrored; the rows still go down, so start where the mirrored frame's top row lies
    const up = { x: -d.y, y: d.x }, rise = (L.down - L.up) * k;
    return { x: o.x + up.x * rise, y: o.y + up.y * rise, rot: Math.atan2(d.y, d.x) };
  }
  const end = P(e.x + u.x * L.w, e.y + u.y * L.w);
  return { x: end.x, y: end.y, rot: Math.atan2(-d.y, -d.x) };
}

/** The style values a frame keeps from a dimension style. */
export function fcfStyle(dim = {}) {
  const st = { txt: dim.txt ?? 2.5, gap: dim.gap ?? 0.625, scale: dim.scale || 1 };
  // the style's defaults (colour by block, the Standard text style) are left out, so a frame read from a file equals one made here
  for (const k of ['clrd', 'clrt']) if (dim[k] !== undefined && dim[k] !== 0) st[k] = dim[k];
  if (dim.txsty && !/^standard$/i.test(dim.txsty)) st.txsty = dim.txsty;
  return st;
}

/** The frame of a leader that carries one (leader.js): `tol` = { s, st, dimstyle? }, at the leader's end, to the left when it runs left. */
export function leaderFrame(e, end) {
  const t = e.tol, f = { type: 'tolerance', x: end.x, y: end.y, s: t.s, st: t.st || {} };
  if (e.dir === -1) f.x -= fcfLayout(f).w;
  return f;
}

// ---- DWG and DXF ----------------------------------------------------------

/** The DSTYLE override items a frame carries in a file: DIMSCALE, DIMTXT, DIMGAP and, when the style colours them, DIMCLRD / DIMCLRT. */
export function fcfDstyle(vars) {
  const items = [[1000, 'DSTYLE'], [1002, '{']];
  for (const [code, name, real] of [[40, 'DIMSCALE', 1], [140, 'DIMTXT', 1], [147, 'DIMGAP', 1], [176, 'DIMCLRD', 0], [178, 'DIMCLRT', 0]]) {
    if (vars[name] === undefined) continue;
    items.push([1070, code], [real ? 1040 : 1070, real ? +vars[name] : vars[name] | 0]);
  }
  items.push([1002, '}']);
  return items;
}

/**
 * A leader and its frame are two objects in a file (a leader, a TOLERANCE); both carry the same CCFCFLEAD tag (`ccfl`). Read back,
 * a pair that still fits (the frame where the leader ends) is one object again; otherwise each stays as it came.
 */
export function joinLeaderFrames(list, landingEnd) {
  if (!list.some((e) => e && e.ccfl)) return list;
  const leaders = new Map();
  for (const e of list) if (e?.type === 'mleader' && e.ccfl && !String(e.s ?? '').trim() && !e.blk) leaders.set(e.ccfl, e);
  const out = [];
  const joined = new Map();
  for (const e of list) {
    const L = e?.type === 'tolerance' && e.ccfl ? leaders.get(e.ccfl) : null;
    if (!L || joined.has(L) || Math.abs(e.rot || 0) > 1e-9) continue;
    const end = landingEnd(L), x = L.dir === -1 ? e.x + fcfLayout(e).w : e.x;
    if (Math.hypot(x - end.x, e.y - end.y) > 1e-6 * (1 + fcfLayout(e).h)) continue;
    joined.set(L, e);
  }
  const used = new Set(joined.values());
  for (const e of list) {
    if (used.has(e)) continue;
    if (!e?.ccfl) { out.push(e); continue; }
    const { ccfl, ...rest } = e, f = joined.get(e);
    if (f) { delete rest._dwg; out.push({ ...rest, s: '', tol: { s: f.s, st: f.st, ...(f.dimstyle ? { dimstyle: f.dimstyle } : {}) } }); } else out.push(rest);
  }
  return out;
}
