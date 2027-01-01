/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — file keys and formats read by code; the words people see go through t() in reviewnotes-cmd.js / reviewnotes-ui.js. */
/**
 * reviewnotes.js — review notes kept in the drawing (MW.1338). DOM-free. A note is pinned to a point or an object:
 *   { id, at: [x, y], space: 'model' | <sheet name>, on: <object token> | null, text, by, when, state: 'open' | 'done',
 *     replies: [{ id, text, by, when }] }
 * `when` is UTC milliseconds. The list is doc.meta.reviewNotes, so every change to it (doc.setMeta) is one undo step. Notes are never
 * objects of the drawing: nothing selects, counts, explodes or purges them.
 *
 * Kept in the file as guide lines are (guides-file.js): an unused block CADCRAFT_REVNOTES whose POINTs carry one JSON text in pieces as
 * CADCRAFT extended data ("CCREVNOTE:<n>:<piece>"), in DWG and DXF 2000 and later. An object a note is pinned to carries a token as
 * extended data CADCRAFT_NOTE, because object ids do not survive a file. Everything read from a file is cleaned field by field.
 */
export const NTAG = 'CADCRAFT_NOTE';
export const BLOCK = 'CADCRAFT_REVNOTES';
export const MAX_TEXT = 2000, MAX_REPLIES = 200, MAX_NOTES = 2000, MAX_NAME = 120;
const PIECE = 230, MAX_PAYLOAD = 60e6, FORMAT = 'cadcraft-review-notes';
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
export const isBlock = (name) => String(name || '').toUpperCase() === BLOCK;

/** Text of a note or reply: line breaks kept, other control characters dropped, cut to the limit. */
export const cleanText = (s, max = MAX_TEXT) => String(typeof s === 'string' ? s : '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, max).trim();
export const cleanName = (s) => String(typeof s === 'string' ? s : '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_NAME);
const cleanId = (s) => (typeof s === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(s) ? s : null);
const cleanWhen = (n) => (Number.isFinite(n) && n > 0 && n < 8.64e15 ? Math.round(n) : 0);
export const newId = () => 'n' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function cleanReply(r) {
  if (!isObj(r)) return null;
  const text = cleanText(r.text);
  return text ? { id: cleanId(r.id) || newId(), text, by: cleanName(r.by), when: cleanWhen(r.when) } : null;
}
export function cleanNote(n) {
  if (!isObj(n) || !Array.isArray(n.at)) return null;
  const x = n.at[0], y = n.at[1], text = cleanText(n.text);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !text) return null;
  const replies = [], seen = new Set();
  for (const r of Array.isArray(n.replies) ? n.replies : []) {
    if (replies.length >= MAX_REPLIES) break;
    const c = cleanReply(r);
    if (c) { if (seen.has(c.id)) c.id = newId(); seen.add(c.id); replies.push(c); }
  }
  return { id: cleanId(n.id) || newId(), at: [x, y], space: cleanName(n.space).slice(0, 255) || 'model', on: cleanId(n.on), text, by: cleanName(n.by), when: cleanWhen(n.when), state: n.state === 'done' ? 'done' : 'open', replies };
}
/** The list cleaned, or null when nothing is left (the drawing then keeps no notes). */
export function cleanNotes(list) {
  if (!Array.isArray(list)) return null;
  const out = [], seen = new Set();
  for (const n of list) {
    if (out.length >= MAX_NOTES) break;
    const c = cleanNote(n);
    if (c) { if (seen.has(c.id)) c.id = newId(); seen.add(c.id); out.push(c); }
  }
  return out.length ? out : null;
}

// ---- the list (every function returns a new list; none changes what it is given) ----
const NONE = Object.freeze([]);   // one list for every drawing without notes: reviewnotes-ui.js compares it at every frame, and a new [] each time looked like a change
export const notesOf = (doc) => (Array.isArray(doc?.meta?.reviewNotes) ? doc.meta.reviewNotes : NONE);
export function addNote(list, { at, space = 'model', on = null, text, by = '', when = Date.now() }) {
  if (list.length >= MAX_NOTES) return { list, note: null };
  const note = cleanNote({ id: newId(), at, space, on, text, by, when, state: 'open', replies: [] });
  return note ? { list: [...list, note], note } : { list, note: null };
}
const swap = (list, id, fn) => list.map((n) => (n.id === id ? fn(n) : n));
export function addReply(list, id, { text, by = '', when = Date.now() }) {
  const n = list.find((x) => x.id === id), reply = cleanReply({ id: newId(), text, by, when });
  if (!n || !reply || n.replies.length >= MAX_REPLIES) return { list, reply: null };
  return { list: swap(list, id, (x) => ({ ...x, replies: [...x.replies, reply] })), reply };
}
export const setState = (list, id, state) => swap(list, id, (n) => ({ ...n, state: state === 'done' ? 'done' : 'open' }));
export const removeNote = (list, id) => list.filter((n) => n.id !== id);
export const numberOf = (list, id) => list.findIndex((n) => n.id === id) + 1;

// ---- the file ----
/** JSON as plain printable ASCII with no spaces, '^', '%', 'U' or 'M' (\U+ and \M+ are a CAD file's own codes), so no reader trims or re-reads a piece of it. */
const ascii = (s) => s.replace(/[^\x21-\x7e]|[\^%UM]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
export function toPieces(list) {
  const notes = cleanNotes(list);
  if (!notes) return null;
  const text = ascii(JSON.stringify({ format: FORMAT, version: 1, notes }));
  const out = [];
  for (let i = 0; i < text.length; i += PIECE) out.push(text.slice(i, i + PIECE));
  return out;
}
export function fromPieces(pieces) {
  if (!Array.isArray(pieces) || !pieces.length) return null;
  const text = pieces.join('');
  if (text.length > MAX_PAYLOAD) return null;
  try { const o = JSON.parse(text); return o && o.format === FORMAT && o.version === 1 ? cleanNotes(o.notes) : null; } catch { return null; }
}
/** The POINT strings to write (one array per POINT), or null when the drawing has no notes. */
export function notesPayload(doc) {
  const p = toPieces(doc?.meta?.reviewNotes);
  return p ? p.map((s, i) => ['CCREVNOTE:' + (i + 1) + ':' + s]) : null;
}
export function notesFromPayload(ents) {
  const parts = [];
  for (const e of ents || []) {
    const m = /^CCREVNOTE:(\d{1,7}):(.*)$/s.exec(String(e?.cc?.[0] ?? ''));
    if (m) parts.push([+m[1], m[2]]);
  }
  parts.sort((a, b) => a[0] - b[0]);
  return fromPieces(parts.map((p) => p[1]));
}

// ---- notes on objects ----
export const tokenOf = (e) => { const x = e?.xd?.[NTAG]; return Array.isArray(x) && x[0] ? cleanId(String(x[0][1])) : null; };
export const withToken = (e, tok) => ({ ...e, xd: { ...(e.xd || {}), [NTAG]: [[1000, tok]] } });
export const withoutToken = (e) => { const xd = { ...(e.xd || {}) }; delete xd[NTAG]; const out = { ...e, xd }; if (!Object.keys(xd).length) delete out.xd; return out; };

const fin = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
/**
 * Up to three reference points of an object, in an order that stays the same when it is moved, turned, sized, stretched or mirrored.
 * `bounds(e)` → { minX, minY, maxX, maxY } is used for kinds with no points of their own.
 */
export function refPoints(e, bounds = null) {
  if (!e) return [];
  let pts = [];
  if (e.type === 'line') pts = [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }];
  else if (Array.isArray(e.pts) && e.pts.length >= 2) pts = [e.pts[0], e.pts[1], e.pts[2]].filter(Boolean).map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : p));
  else if (e.type === 'arc') pts = [{ x: e.cx, y: e.cy }, { x: e.cx + e.r * Math.cos(e.a0), y: e.cy + e.r * Math.sin(e.a0) }, { x: e.cx + e.r * Math.cos(e.a1), y: e.cy + e.r * Math.sin(e.a1) }];
  else if (Number.isFinite(e.mx) && Number.isFinite(e.my) && Number.isFinite(e.cx)) { const k = Number(e.ratio) || 1; pts = [{ x: e.cx, y: e.cy }, { x: e.cx + e.mx, y: e.cy + e.my }, { x: e.cx - e.my * k, y: e.cy + e.mx * k }]; }   // ellipse
  else if (Number.isFinite(e.cx) && Number.isFinite(e.cy)) {
    if (Number.isFinite(e.r)) pts = [{ x: e.cx, y: e.cy }, { x: e.cx + e.r, y: e.cy }];
    else pts = [{ x: e.cx, y: e.cy }];
  } else if (Number.isFinite(e.x) && Number.isFinite(e.y)) {
    const a = Number(e.rot ?? e.rotation) || 0, sx = Number(e.sx) || 1, sy = Number(e.sy) || Number(e.h) || 1, c = Math.cos(a), s = Math.sin(a);
    pts = [{ x: e.x, y: e.y }, { x: e.x + c * sx, y: e.y + s * sx }, { x: e.x - s * sy, y: e.y + c * sy }];
  }
  if (!pts.length || !pts.every(fin)) {
    const b = bounds?.(e);
    pts = b && [b.minX, b.minY, b.maxX, b.maxY].every(Number.isFinite) ? [{ x: b.minX, y: b.minY }, { x: b.maxX, y: b.maxY }] : [];
  }
  return pts.slice(0, 3);
}

/**
 * Where a point fixed to an object is after the object changed from `a` to `b` (both as refPoints gives them): three points not in a
 * line fix the whole change (move, turn, size, mirror, stretch); two fix a move, turn and size; one fixes a move.
 */
export function follow(at, a, b) {
  const n = Math.min(a.length, b.length);
  if (!n) return at;
  const [x, y] = at, p0 = a[0], q0 = b[0];
  const moved = [x + q0.x - p0.x, y + q0.y - p0.y];
  if (n === 1) return moved;
  const ux = a[1].x - p0.x, uy = a[1].y - p0.y, Ux = b[1].x - q0.x, Uy = b[1].y - q0.y, L = ux * ux + uy * uy;
  if (!(L > 0)) return moved;
  const dx = x - p0.x, dy = y - p0.y;
  if (n === 3) {
    const vx = a[2].x - p0.x, vy = a[2].y - p0.y, det = ux * vy - uy * vx;
    if (Math.abs(det) > 1e-9 * Math.sqrt(L * (vx * vx + vy * vy))) {
      const k = (dx * vy - dy * vx) / det, m = (ux * dy - uy * dx) / det, Vx = b[2].x - q0.x, Vy = b[2].y - q0.y;
      return [q0.x + k * Ux + m * Vx, q0.y + k * Uy + m * Vy];
    }
  }
  const k = (dx * ux + dy * uy) / L, m = (ux * dy - uy * dx) / L;   // along and across the first two points
  const lenNew = Ux * Ux + Uy * Uy;
  if (!(lenNew > 0)) return moved;
  return [q0.x + k * Ux - m * Uy, q0.y + k * Uy + m * Ux];
}

/**
 * The edit hook's work for one space, without the document: `list` = its notes, `ents` = its objects, `recs` = id → the object before
 * this change (null: added by it; an id absent from `ents` was removed). Returns { list: notes (same array when unchanged), strip:
 * ids of copies whose token must go }.
 */
export function followChange(list, ents, recs, bounds = null) {
  const pinned = new Set(list.map((n) => n.on).filter(Boolean));
  const strip = [];
  if (!pinned.size) return { list, strip };
  const hosts = new Map();
  for (const e of ents) { const tk = tokenOf(e); if (tk && pinned.has(tk)) { if (!hosts.has(tk)) hosts.set(tk, []); hosts.get(tk).push(e); } }
  const removed = new Map();   // token → the object this change took away
  for (const [id, before] of recs) if (before && tokenOf(before) && !ents.some((e) => e.id === id)) removed.set(tokenOf(before), before);
  const moves = new Map();
  for (const [tk, found] of hosts) {
    const added = (e) => recs.has(e.id) && recs.get(e.id) === null;
    const olds = found.filter((e) => !added(e)), news = found.filter(added);
    let host = null, before = null;
    if (olds.length) { host = olds[0]; before = recs.get(host.id) || null; strip.push(...[...olds.slice(1), ...news].map((e) => e.id)); }   // a copy does not take the note
    else if (news.length) { host = news[0]; before = removed.get(tk) || null; strip.push(...news.slice(1).map((e) => e.id)); }   // the object was replaced (mirrored with the source erased)
    if (host && before) moves.set(tk, [refPoints(before, bounds), refPoints(host, bounds)]);
  }
  let changed = false;
  const out = list.map((n) => {
    const m = n.on && moves.get(n.on);
    if (!m) return n;
    const at = follow(n.at, m[0], m[1]);
    if (!at.every(Number.isFinite) || Math.hypot(at[0] - n.at[0], at[1] - n.at[1]) <= 1e-12 * Math.max(1, Math.abs(n.at[0]), Math.abs(n.at[1]))) return n;
    changed = true;
    return { ...n, at };
  });
  return { list: changed ? out : list, strip };
}

/** True when the note says it is on an object and no object of its space carries that token. */
export const objectErased = (note, tokens) => !!note.on && !tokens.has(note.on);

// ---- the saved list ----
const csvCell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?([eE][+-]?\d+)?$/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
/** `head` = the column names; `rows` = [{ note, n }]; `when(ms)` and `state(s)` give the words. */
export function toCsv(head, rows, { when, state }) {
  const lines = [head.map(csvCell).join(',')];
  for (const { note: r, n } of rows) {
    const replies = r.replies.map((p) => p.by + ' (' + when(p.when) + '): ' + p.text).join('\n');
    lines.push([n, state(r.state), r.by, when(r.when), r.text, replies, r.at[0], r.at[1], r.space].map(csvCell).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
