/* SPDX-License-Identifier: Apache-2.0 */
/**
 * attio.js — block attribute values out to a text file and back in by handle (ATTOUT, ATTIN). DOM-free: bin/test-attio.mjs runs
 * it in Node; the commands are in commands.js. The model is attrs.js's; a value is set through attedit.js's editedRef.
 *
 *   attOutText(doc, ids)        → text. First line HANDLE<TAB>BLOCKNAME<TAB>TAG…, then a line per block reference that has a
 *                                 variable attribute. A block without the tag leaves `<>`. Tab, line break and backslash in a value
 *                                 are written \t, \n, \\. CRLF line ends, UTF-8 byte order mark. A reference without a handle is given
 *                                 one (inside doc.change('ATTOUT'), so Undo is honest); handles that exist are never changed.
 *   attInPlan(doc, text)        → { changes: [{ id, handle, tag, from, to }], unchanged, notFound: [handle], unknownTags: [{ handle, tag }],
 *                                 locked: [handle], wrongBlock: [{ handle, file, drawing }], constants, badLines: [n] } changing nothing
 *   attInApply(doc, plan)       → how many values were set, all in ONE doc.change('ATTIN')
 *   attInSummary(plan)          → { key, n, blocks }: which words to show (the commands make the sentence)
 * The file is plain text: no value is ever evaluated. A tab file or a comma file (told from the first line).
 */
import { attrRows, normTag } from './attrs.js';
import { editedRef } from './attedit.js';

export const ATTIN_MAX_BYTES = 20 * 1024 * 1024;
export const NONE = '<>';

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\t/g, '\\t').replace(/\r?\n|\r/g, '\\n');
function unesc(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\' && i + 1 < s.length) { const n = s[i + 1]; if (n === 't') { out += '\t'; i++; continue; } if (n === 'n') { out += '\n'; i++; continue; } if (n === '\\') { out += '\\'; i++; continue; } }
    out += c;
  }
  return out;
}
const hkey = (h) => String(h ?? '').trim().toUpperCase().replace(/^0+(?=.)/, '');

/** Every space of the drawing: the model and each sheet. */
const spaces = (doc) => [doc.model, ...(doc.layouts || []).map((l) => l.entities)];

function allHandles(doc) {
  const set = new Set();
  const take = (list) => { for (const e of list) if (typeof e.handle === 'string' && /^[0-9A-F]{1,12}$/i.test(e.handle)) set.add(parseInt(e.handle, 16)); };
  for (const m of spaces(doc)) take(m.values());
  for (const b of doc.blocks.values()) take(b.entities || []);
  return set;
}

/** The next free handle numbers, above every handle the drawing has (what a DXF save also does: new ones above the file's own). */
function allocator(doc) {
  const used = allHandles(doc);
  let top = 0;
  for (const k of used) if (k > top) top = k;
  let seed = Math.max(top, 0xFFFF) + 1;
  return () => { while (used.has(seed)) seed++; used.add(seed); return (seed++).toString(16).toUpperCase(); };
}

const isRef = (e, doc) => e?.type === 'insert' && e.block && !e.block.startsWith('*') && !e.dim;

/** The block references to write, with the variable attributes each has. */
function refsToWrite(doc, ids) {
  const list = ids ? [...ids].map((id) => doc.get(id)).filter(Boolean) : [...doc.entities.values()];
  const out = [];
  for (const e of list) {
    if (!isRef(e, doc)) continue;
    const blk = doc.blocks.get(e.block);
    if (blk?.xref) continue;
    const vals = {};
    let any = false;
    for (const r of attrRows(e, blk)) if (!r.constant) { vals[r.tag] = r.value; any = true; }
    if (any) out.push({ e, vals });
  }
  return out;
}

export function attOutText(doc, ids = null) {
  const refs = refsToWrite(doc, ids);
  const need = refs.filter((r) => !r.e.handle);
  if (need.length) {
    const next = allocator(doc);
    doc.change('ATTOUT', () => { for (const r of need) { const h = next(); r.e = { ...r.e, handle: h }; doc.update(r.e.id, r.e, doc.space); } });
  }
  const tags = [];
  for (const r of refs) for (const t of Object.keys(r.vals)) if (!tags.includes(t)) tags.push(t);
  const lines = [['HANDLE', 'BLOCKNAME', ...tags].map(esc).join('\t')];
  for (const r of refs) lines.push([r.e.handle, r.e.block, ...tags.map((t) => (Object.prototype.hasOwnProperty.call(r.vals, t) ? esc(r.vals[t]) : NONE))].join('\t'));
  return '﻿' + lines.join('\r\n') + '\r\n';
}

/** Rows of cells from a tab file or a comma file; line = the 1-based line each row starts on. */
export function parseTable(text) {
  let s = String(text ?? '');
  if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
  const nl = s.search(/\r\n|\n|\r/);
  const first = nl < 0 ? s : s.slice(0, nl);
  const comma = !first.includes('\t') && first.includes(',');
  const rows = [];
  if (!comma) {
    s.split(/\r\n|\n|\r/).forEach((ln, i) => { if (ln !== '') rows.push({ line: i + 1, cells: ln.split('\t').map(unesc) }); });
    return rows;
  }
  let cells = [], cur = '', q = false, line = 1, start = 1, any = false;
  const endRow = () => { cells.push(cur); if (any || cells.length > 1 || cells[0] !== '') rows.push({ line: start, cells }); cells = []; cur = ''; any = false; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else { if (c === '\n') line++; cur += c; } continue; }
    if (c === '"' && cur === '') { q = true; any = true; continue; }
    if (c === ',') { cells.push(cur); cur = ''; any = true; continue; }
    if (c === '\r' || c === '\n') { if (c === '\r' && s[i + 1] === '\n') i++; endRow(); line++; start = line; continue; }
    cur += c;
  }
  if (cur !== '' || cells.length) endRow();
  return rows;
}

export function attInPlan(doc, text) {
  const plan = { changes: [], unchanged: 0, notFound: [], unknownTags: [], locked: [], wrongBlock: [], constants: 0, badLines: [] };
  const rows = parseTable(text);
  if (!rows.length) { plan.badLines.push(1); return plan; }
  const head = rows[0].cells.map((c) => c.trim());
  if (hkey(head[0]) !== 'HANDLE') { plan.badLines.push(rows[0].line); return plan; }
  const hasName = String(head[1] ?? '').toUpperCase() === 'BLOCKNAME';
  const tagCols = head.map((h, i) => ({ i, tag: normTag(h) })).filter((c) => c.i >= (hasName ? 2 : 1) && c.tag);
  const byHandle = new Map();
  for (const map of spaces(doc)) for (const e of map.values()) if (e.type === 'insert' && e.handle) byHandle.set(hkey(e.handle), { e, map });
  const seen = new Set();
  for (const row of rows.slice(1)) {
    if (row.cells.length !== head.length) { plan.badLines.push(row.line); continue; }
    const handle = row.cells[0].trim();
    const hit = byHandle.get(hkey(handle));
    if (!hit) { plan.notFound.push(handle); continue; }
    const { e } = hit;
    if (seen.has(e.id)) { plan.badLines.push(row.line); continue; }   // one line per block
    seen.add(e.id);
    const blk = doc.blocks.get(e.block);
    if (hasName && row.cells[1] !== '' && row.cells[1].trim().toUpperCase() !== String(e.block).toUpperCase()) { plan.wrongBlock.push({ handle, file: row.cells[1], drawing: e.block }); continue; }
    const lay = doc.layers.get(e.layer);
    if ((lay && lay.locked) || blk?.xref) { plan.locked.push(handle); continue; }
    const rr = attrRows(e, blk), byTag = new Map(rr.map((r) => [r.tag, r]));
    for (const { i, tag } of tagCols) {
      const cell = row.cells[i];
      if (cell === NONE) continue;
      const r = byTag.get(tag);
      if (!r) { plan.unknownTags.push({ handle, tag }); continue; }
      if (r.constant) { plan.constants++; continue; }
      const to = String(cell).replace(/[\r\n]+/g, ' ');
      if (to === r.value) plan.unchanged++; else plan.changes.push({ id: e.id, handle, tag, from: r.value, to });
    }
  }
  return plan;
}

export function attInApply(doc, plan) {
  if (!plan.changes.length) return 0;
  let n = 0;
  doc.change('ATTIN', () => {
    for (const ch of plan.changes) {
      for (const map of spaces(doc)) {
        const e = map.get(ch.id);
        if (!e) continue;
        doc.update(ch.id, editedRef(e, doc.blocks.get(e.block), ch.tag, { value: ch.to }), map);
        n++;
        break;
      }
    }
  });
  return n;
}

export const attInSummary = (plan) => ({ n: plan.changes.length, blocks: new Set(plan.changes.map((c) => c.id)).size });
