/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lin-file.js — linetype files (.lin) and the ready set of text linetypes (MW.316). DOM-free: the Linetype manager, the
 * tests and anything that wants the linetypes of a file use it. The model is the one linetypes.js keeps: a linetype is
 * { name, description, pattern: [numbers], shapes?: [{ el, x, y, s, r, abs?, up?, text, style } | { el, …, n, file }] } where `el`
 * is the position in `pattern` of the dash or gap the text or shape follows (dxf.js, dwg-import.js and dwg-save.js use the same).
 *
 * The file is plain text, a header line and a pattern line for each linetype:
 *     *NAME,description
 *     A,dash,gap,["TEXT",STYLE,S=size,R=turn|U=turn|A=angle,X=along,Y=aside],dash,[SHAPE,file.shx,S=…,R=…,X=…,Y=…],…
 * A dash is positive, a gap negative, a dot 0. R turns the item from the line, U keeps it upright (never upside down), A is
 * an angle from the drawing's X axis; angles are in degrees in the file and radians in the model.
 *
 *   readLin(text)            → { linetypes: [linetype], errors: [{ line, code, text }] }  every good linetype; a bad one is
 *                              left out with its line number (codes: header, nopattern, number, item, param, limit)
 *   writeLin(linetypes)      → the text of a file
 *   readySet(metric)         → our own text linetypes (fence, gas, hot and cold water, drain, power, data, property line)
 *   ltUsage(doc, name)       → { objects, layers, blocks }: what uses a linetype now (a manager refuses to delete one in use)
 *   missingShapeFiles(doc)   → the shape files linetypes name that nothing here can supply
 */
import { cleanLtShapes, ltShapeStrokes } from './linetypes.js';

const SHAPE_NAMES = Object.freeze({ TRACK1: 130, ZIG: 131, BOX: 132, CIRC1: 133, BAT: 134 });
const NAME_OF = Object.freeze(Object.fromEntries(Object.entries(SHAPE_NAMES).map(([k, v]) => [v, k])));
const deg = (r) => r * 180 / Math.PI, rad = (d) => d * Math.PI / 180;
const num = (v) => String(Number(Number(v).toPrecision(12)));
const NUM = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
const MAX_ELEMENTS = 64;

/** Split on commas that are outside quotes and brackets. */
function split(s) {
  const out = [];
  let cur = '', q = false, d = 0;
  for (const ch of s) {
    if (ch === '"') q = !q;
    else if (!q && ch === '[') d++;
    else if (!q && ch === ']') d--;
    if (ch === ',' && !q && d === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

/** One bracket item → the shape record, or a code for what is wrong with it. */
function item(body, el) {
  const parts = split(body);
  if (parts.length < 2 || !parts[0]) return { code: 'item' };
  const first = parts[0];
  const isText = first.startsWith('"');
  let rec;
  if (isText) {
    if (!first.endsWith('"') || first.length < 2) return { code: 'item' };
    rec = { el, text: first.slice(1, -1).slice(0, 64), style: parts[1] };
  } else {
    const n = /^\d+$/.test(first) ? parseInt(first, 10) : SHAPE_NAMES[first.toUpperCase()];
    if (!Number.isInteger(n) || n < 1 || n > 65535) return { code: 'item', text: first };
    rec = { el, n, file: parts[1] };
  }
  const o = { x: 0, y: 0, s: 1, r: 0 };
  for (const p of parts.slice(2)) {
    const m = /^([SRUAXY])\s*=\s*(.*)$/i.exec(p);
    if (!m || !NUM.test(m[2].trim())) return { code: 'param', text: p };
    const k = m[1].toUpperCase(), v = parseFloat(m[2]);
    if (k === 'S') { if (!(v > 0)) return { code: 'param', text: p }; o.s = v; }
    else if (k === 'X') o.x = v;
    else if (k === 'Y') o.y = v;
    else { o.r = rad(v); if (k === 'A') o.abs = true; else if (k === 'U') o.up = true; }
  }
  return { rec: { ...rec, ...o } };
}

export function readLin(text) {
  const linetypes = [], errors = [];
  const lines = String(text ?? '').replace(/^﻿/, '').split(/\r\n|\r|\n/);
  const fail = (line, code, t = '') => errors.push({ line, code, text: String(t).slice(0, 80) });
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].replace(/;.*$/, '').trim();   // a ; starts a comment (a quoted text with one is not supported)
    if (!raw) continue;
    if (raw[0] !== '*') { fail(i + 1, 'header', raw); continue; }
    const comma = raw.indexOf(',');
    const name = (comma < 0 ? raw.slice(1) : raw.slice(1, comma)).trim();
    const description = comma < 0 ? '' : raw.slice(comma + 1).trim();
    const hdrLine = i + 1;
    if (!name || name.length > 255) { fail(hdrLine, 'header', raw); continue; }
    let j = i + 1;
    while (j < lines.length && !lines[j].replace(/;.*$/, '').trim()) j++;
    const pl = j < lines.length ? lines[j].replace(/;.*$/, '').trim() : '';
    if (!/^a\s*,/i.test(pl)) { fail(hdrLine, 'nopattern', name); continue; }
    i = j;
    const pattern = [], shapes = [];
    let bad = null;
    for (const tok of split(pl.replace(/^a\s*,/i, ''))) {
      if (!tok) continue;
      if (tok[0] === '[') {
        if (tok[tok.length - 1] !== ']') { bad = ['item', tok]; break; }
        if (!pattern.length) { bad = ['item', tok]; break; }   // an item follows a dash or gap
        const r = item(tok.slice(1, -1), pattern.length - 1);
        if (r.code) { bad = [r.code, r.text || tok]; break; }
        shapes.push(r.rec);
      } else if (NUM.test(tok)) pattern.push(parseFloat(tok));
      else { bad = ['number', tok]; break; }
      if (pattern.length > MAX_ELEMENTS) { bad = ['limit', name]; break; }
    }
    if (!bad && !pattern.length) bad = ['nopattern', name];
    if (bad) { fail(i + 1, bad[0], bad[1]); continue; }
    const clean = cleanLtShapes(shapes);
    linetypes.push({ name, description: description.slice(0, 255), pattern, ...(clean ? { shapes: clean } : {}) });
  }
  return { linetypes, errors };
}

const q = (s) => String(s ?? '').replace(/["\r\n]/g, "'");
export function writeLin(list) {
  const out = [];
  for (const l of list || []) {
    if (!l || !l.name || !Array.isArray(l.pattern) || !l.pattern.length) continue;
    const parts = ['A'];
    l.pattern.forEach((v, el) => {
      parts.push(num(v));
      for (const s of (l.shapes || []).filter((x) => x.el === el)) {
        const ang = s.abs ? `A=${num(deg(s.r || 0))}` : s.up ? `U=${num(deg(s.r || 0))}` : `R=${num(deg(s.r || 0))}`;
        const tail = [`S=${num(s.s > 0 ? s.s : 1)}`, ang, `X=${num(s.x || 0)}`, `Y=${num(s.y || 0)}`].join(',');
        parts.push(typeof s.text === 'string' ? `["${q(s.text)}",${q(s.style) || 'Standard'},${tail}]` : `[${NAME_OF[s.n] && /^ltypeshp/i.test(s.file || 'ltypeshp') ? NAME_OF[s.n] : s.n},${q(s.file) || 'ltypeshp.shx'},${tail}]`);
      }
    });
    out.push(`*${String(l.name).replace(/[,\r\n]/g, '_')}${l.description ? ',' + q(l.description).replace(/\s+/g, ' ') : ''}`, parts.join(','));
  }
  return out.length ? out.join('\n') + '\n' : '';
}

/** Our own text linetypes: a dash, then a gap that holds the letters (inch sizes; × 25.4 in a metric drawing). */
const READY = [
  ['FENCE_X', 'Fence ---- X ---- X ----', 0.5, 0.2, 'X', 0.1, 0.035],
  ['GAS_LINE', 'Gas line ---- GAS ---- GAS ----', 0.6, 0.4, 'GAS', 0.1, 0.3],
  ['HOT_WATER', 'Hot water ---- HW ---- HW ----', 0.6, 0.35, 'HW', 0.1, 0.2],
  ['COLD_WATER', 'Cold water ---- CW ---- CW ----', 0.6, 0.35, 'CW', 0.1, 0.2],
  ['DRAIN_LINE', 'Drain ---- D ---- D ----', 0.6, 0.25, 'D', 0.1, 0.07],
  ['POWER_LINE', 'Power ---- P ---- P ----', 0.6, 0.25, 'P', 0.1, 0.07],
  ['DATA_LINE', 'Data ---- DATA ---- DATA ----', 0.6, 0.5, 'DATA', 0.1, 0.4],
  ['PROPERTY_LINE', 'Property line ---- PL ---- PL ----', 0.8, 0.3, 'PL', 0.1, 0.15],
];
export function readySet(metric = false) {
  const k = metric ? 25.4 : 1, f = (v) => Number((v * k).toPrecision(12));
  return READY.map(([name, description, dash, gap, text, h, w]) => ({
    name, description, pattern: [f(dash), -f(gap)],
    shapes: [{ el: 1, text, style: 'Standard', x: -f(gap) / 2 - f(w) / 2, y: -f(h) / 2, s: f(h), r: 0, up: true }],   // centred in the gap, half a letter height down, upright
  }));
}

/** What uses a linetype now: objects with it (in the drawing and its blocks) and layers that carry it. */
export function ltUsage(doc, name) {
  const key = String(name).toUpperCase();
  let objects = 0, layers = 0, blocks = 0;
  const hit = (e) => typeof e.lt === 'string' && e.lt.toUpperCase() === key;
  for (const e of doc.everyEntity?.() || []) if (hit(e)) objects++;
  for (const b of doc.blocks?.values?.() || []) for (const e of b.entities || []) if (hit(e)) { objects++; blocks++; }
  for (const l of doc.layers?.values?.() || []) if (typeof l.linetype === 'string' && l.linetype.toUpperCase() === key) layers++;
  return { objects, layers, blocks, total: objects + layers };
}

/** The shape files the drawing's linetypes name that no shape can be had from (the dashes draw without them). */
export function missingShapeFiles(doc) {
  const out = new Set();
  for (const l of doc.linetypes?.values?.() || []) for (const s of l.shapes || []) if (s.n > 0 && !ltShapeStrokes(s.file, s.n)) out.add(s.file || 'ltypeshp.shx');
  return [...out];
}
