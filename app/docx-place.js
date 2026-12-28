/* SPDX-License-Identifier: Apache-2.0 */
/**
 * docx-place.js — MW.1667: the blocks of a text document (docx-read.js) → drawing objects, flowing down from a point. No DOM.
 *
 *   placeDocx(doc, data, opts) → { ids, made: { text, tables, pictures, pageBreaks }, left: { … counts not brought in }, height, width }
 *   opts: { at {x, y}, h (body text height, drawing units), width (column width, drawing units), perPara, side (page breaks: a new column),
 *           text, tables, pictures, headers, footnotes, textboxes (what to bring) }
 *
 * Sizes keep the document's proportions: a point size p becomes h · p / body size; millimetres in the document become drawing units by
 * the same factor, so tables and pictures match the text. Every block is measured (the text editor's own layout) and the next one starts
 * below it. One undo step, on the current layer.
 */
import { textLayout } from './geom.js';
import { runsToMtext } from './mtext-edit.js';
import { layerForNew } from './kind-layers.js';
import { findName, STANDARD } from './textstyles.js';
import { fontName } from './font.js';
import { defaultStyle, tableFromRows, merge, layout, LIMITS as TABLE_LIMITS } from './tables.js';
import { addTable } from './tables-cad.js';
import { addPicture, pictureBlock, freePictureName, picturesOf, pictureKey } from './pictures.js';
import { readMetafile, metafileParts } from './metafile.js';

const PT_MM = 25.4 / 72;
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '(': '⁽', ')': '⁾', n: 'ⁿ' };
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', '(': '₍', ')': '₎' };
const mapped = (s, map) => (s && [...s].every((c) => map[c]) ? [...s].map((c) => map[c]).join('') : null);
const r4 = (v) => Math.round(v * 1e4) / 1e4;

/** The default column width (drawing units) for a text height: the document's text width in the same proportion. */
export const defaultWidth = (data, h) => +(data.textWidthMm * (h / (data.bodyPt * PT_MM))).toPrecision(4);
const empty = (b) => b.type === 'para' && !b.list && !b.runs.some((r) => r.text.trim());

export function placeDocx(doc, data, opts) {
  const o = { text: true, tables: true, pictures: true, headers: false, footnotes: false, textboxes: false, perPara: false, side: false, ...opts };
  const h = o.h > 0 ? o.h : 2.5, width = o.width > 0 ? o.width : defaultWidth(data, h);
  const u = h / (data.bodyPt * PT_MM);   // drawing units per millimetre of the document
  const sizeH = (pt) => h * (pt / data.bodyPt);
  const made = { text: 0, tables: 0, pictures: 0, pageBreaks: 0 };
  const left = { pictures: 0, unsupported: 0, tableCut: 0 };
  const ids = [];
  const blocks = [
    ...(o.headers ? data.headers : []),
    ...data.blocks,
    ...(o.textboxes ? data.textboxes : []),
    ...(o.footnotes ? data.footnotes : []),
    ...(o.headers ? data.footers : []),
  ];
  let x = o.at.x, y = o.at.y, lowest = y, pending = 0, started = false, columns = 0;
  const layer = () => layerForNew(doc, 'text');
  /** Space before the next object: the larger of what the last block asked after it and this one before it. */
  const gapFor = (before) => { if (!started) return 0; const g = Math.max(pending, before * u, h * 0.6); pending = 0; return g; };
  const placed = (height, after = 0) => { y -= height; lowest = Math.min(lowest, y); started = true; pending = after * u; };

  const styleName = (font) => {
    const f = fontName(font);
    if (!f) return {};
    let name = findName(doc, f);
    if (!name) { const clean = f.replace(/[<>/\\":;?*|,=`]/g, '').trim() || STANDARD; name = findName(doc, clean); if (!name) { name = clean; doc.setStyle('textStyles', name, { font: f, h: 0, wf: 1, obl: 0 }); } }
    return name === STANDARD ? { font: f } : { style: name, font: f };
  };

  /** A group of paragraphs → one paragraph text object. */
  function textObject(paras) {
    const tally = new Map();
    for (const p of paras) for (const r of p.runs) tally.set(r.size, (tally.get(r.size) || 0) + r.text.length);
    const top = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const basePt = o.perPara ? top || paras[0].size || data.bodyPt : data.bodyPt;
    const th = sizeH(basePt);
    const base = fontName(data.font);
    let s = '', mt = '', rich = false, lead = '';
    paras.forEach((p, i) => {
      const runs = [];
      if (p.list) {
        const st = p.runs[0] || { size: p.size || data.bodyPt };
        runs.push({ text: p.list.label + '\t', st: { font: base, rel: st.size / basePt } });
      }
      for (const r of p.runs) {
        let text = r.text, rel = r.size / basePt;
        if (r.va) { const m = mapped(text, r.va === 'super' ? SUP : SUB); if (m) text = m; else rel *= 0.7; }
        const parts = text.split('\n');
        parts.forEach((part, k) => {
          if (k) runs.push({ para: true });
          if (part) runs.push({ text: part, st: { font: fontName(r.font) || base, b: r.b, i: r.i, u: r.u, k: r.k, color: r.color, rel } });
        });
      }
      // the paragraph's indents (in text heights: \px) and alignment, written whenever they differ from the paragraph before
      let l = r4(Math.max(0, p.left) * u / th), first = r4(p.first * u / th), tab = null;
      if (p.list) {
        const hang = first < 0 ? -first : r4(Math.max(1.5, p.list.label.length * 0.8 + 0.6));
        l = Math.max(l, hang); first = -hang; tab = l;
      }
      if (first < -l) first = -l;
      const q = p.align === 'center' ? 'c' : p.align === 'right' ? 'r' : 'l';
      const code = l || first || q !== 'l' || tab ? '\\pxi' + first + ',l' + l + ',q' + q + (tab ? ',t' + tab : '') + ';' : '';
      const full = code || (lead ? '\\pxi0,l0,ql;' : '');   // back to none after an indented or aligned one
      const part = runsToMtext(runs, { font: base });
      s += (i ? '\n' : '') + part.s;
      mt += (i ? '\\P' : '') + (full !== lead && full ? full : '') + (part.mt ?? escPlain(part.s));
      if (full !== lead && full) rich = true;
      lead = full;
      if (part.mt !== null) rich = true;
    });
    const sn = styleName(base);
    return { type: 'text', layer: layer(), color: doc.current.color, ...doc.currentStyle(), x, y: 0, h: th, rot: 0, s, ha: 'left', va: 'top', wf: 1, ww: width, ...sn, ...(rich ? { mt } : {}) };
  }
  const escPlain = (s) => s.replace(/\\/g, '\\\\').replace(/\{/g, '\\{').replace(/\}/g, '\\}').replace(/\n/g, '\\P');

  let group = [];
  function flush() {
    // blank lines at either end are room, not text
    let lead = 0, trail = 0;
    while (group.length && empty(group[0])) { lead += sizeH(group[0].size || data.bodyPt) * 1.4; group.shift(); }
    while (group.length && empty(group[group.length - 1])) { trail += sizeH(group.at(-1).size || data.bodyPt) * 1.4; group.pop(); }
    if (lead) pending = Math.max(pending, lead);
    if (group.length && o.text) {
      const e = textObject(group);
      y -= gapFor(group[0].before);
      e.y = y;
      const height = textLayout(e).box.h;
      ids.push(doc.add(e).id);
      made.text++;
      placed(height, group.at(-1).after);
    }
    if (trail) pending = Math.max(pending, trail);
    group = [];
  }

  function table(b) {
    const nr = Math.min(b.rows.length, TABLE_LIMITS.rows - 1), nc = Math.min(b.cols.length, TABLE_LIMITS.cols);
    if (nr < b.rows.length || nc < b.cols.length) left.tableCut++;
    const sizes = new Map();
    for (const row of b.rows) for (const c of row) for (const p of c?.paras || []) for (const r of p.runs) sizes.set(r.size, (sizes.get(r.size) || 0) + r.text.length);
    const ch = sizeH([...sizes.entries()].sort((a, c) => c[1] - a[1])[0]?.[0] || data.bodyPt);
    const total = b.cols.slice(0, nc).reduce((a, c) => a + c, 0) * u;
    const shrink = total > width ? width / total : 1;
    const cols = b.cols.slice(0, nc).map((c) => c * u * shrink);
    const style = defaultStyle(ch);
    const style2 = { ...style, header: { ...style.header, a: 'ML' } };
    const span = (r, c) => { const m = b.merges.find((q) => q[0] === r && q[1] === c); return cols.slice(c, (m ? m[3] : c) + 1).reduce((a, w) => a + w, 0); };
    const rowsIn = [];
    for (let r = 0; r < nr; r++) {
      const row = [];
      for (let c = 0; c < nc; c++) {
        const cell = b.rows[r][c];
        let s = (cell?.paras || []).map((p) => (p.list ? p.list.label + ' ' : '') + p.runs.map((x) => x.text).join('').replace(/\t/g, ' ')).join('\n').replace(/\n+$/, '');
        if (s) {   // wrapped to the column, as the document's cell does
          const room = Math.max(ch, span(r, c) - 2 * style.margin);
          s = textLayout({ type: 'text', x: 0, y: 0, h: ch, s, ha: 'left', va: 'top', ww: room }).lines.join('\n');
        }
        row.push(s.slice(0, TABLE_LIMITS.text));
      }
      rowsIn.push(row);
    }
    const rec0 = tableFromRows(rowsIn, { h: ch, header: b.header || !!b.rows[0]?.some((c) => c?.paras.some((p) => p.runs.some((r) => r.b))), style: style2 });
    if (!rec0) { left.unsupported++; return; }
    let rec = { ...rec0, cols, rows: rec0.rows.map(() => ch * 1.2 + style.margin), cells: rec0.cells.map((row) => row.slice(0, nc)) };
    // the cell's own look: its alignment, fill, and the size and colour of its first words
    rec.cells = rec.cells.map((row, r) => row.map((v, c) => {
      const cell = b.rows[r]?.[c];
      if (!cell) return v;
      const run = cell.paras.find((p) => p.runs.length)?.runs[0];
      const own = {};
      if (cell.align !== 'left') own.a = 'M' + (cell.align === 'center' ? 'C' : 'R');
      if (cell.fill && cell.fill !== '#ffffff') own.bg = cell.fill;
      if (run?.color) own.c = run.color;
      if (run && Math.abs(sizeH(run.size) - ch) > ch * 0.01) own.h = sizeH(run.size);
      return Object.keys(own).length ? { s: typeof v === 'string' ? v : v.s, ...own } : v;
    }));
    for (const [r0, c0, r1, c1] of b.merges) if (r1 < nr && c1 < nc) rec = merge(rec, r0, c0, r1, c1) || rec;
    y -= gapFor(0);
    const ref = addTable(doc, rec, { x, y }, { label: 'DOCXIN' });
    if (!ref) { left.unsupported++; return; }
    ids.push(ref.id);
    made.tables++;
    placed(-layout(rec).cells.reduce((m, c) => Math.min(m, c.y1), 0));
  }

  const names = new Map();
  function pictureName(b) {
    const got = names.get(b.bytes);
    if (got) return got;
    const stem = String(o.stem || 'document').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 40);
    let name = stem + '-' + b.name, n = 2;
    const same = (rec) => rec.bytes.length === b.bytes.length && rec.bytes.every((v, i) => v === b.bytes[i]);
    while (picturesOf(doc).has(pictureKey(name)) && !same(picturesOf(doc).get(pictureKey(name)))) name = stem + '-' + n++ + '-' + b.name;
    names.set(b.bytes, name);
    return name;
  }
  function picture(b) {
    if (!b.bytes) { left.pictures++; return; }
    const meta = /\.(emf|wmf)$/i.test(b.name) ? readMetafile(b.bytes) : null;
    let W = b.w * u, H = b.h * u;
    if (/\.(emf|wmf)$/i.test(b.name)) {
      if (!meta) { left.pictures++; return; }
      if (!(W > 0 && H > 0)) { W = width; H = width * (meta.rect.y1 - meta.rect.y0) / (meta.rect.x1 - meta.rect.x0); }
      const k = W > width ? width / W : 1; W *= k; H *= k;
      const parts = metafileParts(meta, [{ x: 0, y: H }, { x: W, y: H }, { x: W, y: 0 }, { x: 0, y: 0 }], 'docx-' + b.name);
      if (!parts.entities.length) { left.pictures++; return; }
      for (const p of parts.pictures) addPicture(doc, p.name, p.bytes);
      y -= gapFor(0);
      let n = 1; while (doc.blocks.has('*U' + n)) n++;
      doc.defineBlock({ name: '*U' + n, base: { x: 0, y: 0 }, entities: parts.entities.map(({ mf, mfp, mfpic, ...e }) => e) });
      ids.push(doc.add({ type: 'insert', layer: layerForNew(doc, 'picture'), color: null, block: '*U' + n, x, y: y - H, sx: 1, sy: 1, rot: 0 }).id);
    } else {
      const rec = addPicture(doc, pictureName(b), b.bytes);
      if (rec.error) { left.pictures++; return; }
      if (!(W > 0 && H > 0)) { W = Math.min(width, rec.w * (25.4 / 96) * u); H = W * rec.h / rec.w; }
      const k = W > width ? width / W : 1; W *= k; H *= k;
      y -= gapFor(0);
      const name = freePictureName(doc);
      doc.defineBlock(pictureBlock(name, { file: rec.name, x: 0, y: 0, ux: W / rec.w, uy: 0, vx: 0, vy: H / rec.h, w: rec.w, h: rec.h }));
      ids.push(doc.add({ type: 'insert', layer: layerForNew(doc, 'picture'), color: null, block: name, x, y: y - H, sx: 1, sy: 1, rot: 0 }).id);
    }
    made.pictures++;
    placed(H);
  }

  doc.change('DOCXIN', () => {
    for (const b of blocks) {
      if (b.type === 'para') {
        if (o.perPara && group.length) flush();
        group.push(b);
      } else if (b.type === 'pagebreak') {
        flush();
        if (!started) continue;
        made.pageBreaks++;
        if (o.side) { columns++; x = o.at.x + columns * (width + 4 * h); y = o.at.y; pending = 0; started = false; } else pending = h * 3;
      } else if (b.type === 'table') { flush(); if (o.tables) table(b); }
      else if (b.type === 'picture') { if (o.pictures) { flush(); picture(b); } }
    }
    flush();
  });
  return { ids, made, left, height: o.at.y - lowest, width: columns * (width + 4 * h) + width };
}
