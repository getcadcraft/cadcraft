/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: DXF extended-data group codes and the error codes the command and LISP layers word; nothing here is shown as written. */
/**
 * xdata.js — an object's extended data, by application name (0.12 ORS2.11). DOM-free; XDLIST / XDATA / REGAPP (xdata-cmd.js) and
 * LISP's entget / entmod / entmake -3 group, regapp, xdroom, xdsize (lisp/host-cad.js, lisp/dxflist.js) are thin over this one file.
 *
 * Where it lives: `e.xd = { APPNAME: [[code, value], …] }` on the object, the store that file-borne extended data already used
 * (dwg-props.js propsFromXdata / propsXdata carry it through DWG 2000-2018, DXF 2000 and DXF R12 and back). Application names are
 * kept as written and compared without case. The items are DXF's:
 *   1000 text (up to 255 characters)   1002 '{' or '}' (control braces, balanced)   1003 layer name   1005 handle (hex text)
 *   1010 1011 1012 1013 a point [x, y, z] (position, world position, displacement, direction)   1040 real   1041 distance
 *   1042 scale factor   1070 integer (-32768..32767)   1071 long integer (32-bit)
 * A handle (1005) is kept while the drawing is open; handles are renumbered when a file is saved, so a routine that must find an
 * object again should store a name or a key (help says so).
 *
 * Applications are registered first (REGAPP, as the other program's rule): `doc.meta.regapps` lists the names a drawing registered
 * or its file's application table held. CadCraft's own records (every application name starting CADCRAFT, shown from what the
 * object will write) are read-only; so is ACAD (the other program's own).
 *
 *   isOwn(name) · isRegistered(doc, name) · registered(doc) · registerApp(doc, name)    → { ok, added } | { error }
 *   checkName(name)                  → null | 'name'
 *   cleanItems(items)                → { items } | { error, at }   a validated list (numbers made numbers, braces balanced)
 *   listOf(e)                        → [{ app, items, own }]       what XDLIST shows (own = read-only)
 *   itemLine(item)                   → { code, kind, text }        one item as a line
 *   sizeOf(items, app?)              → bytes (our measure, following the file's layout: see SIZES)
 *   room(e)                          → bytes still free on the object (limit XD_LIMIT)
 *   withApp(e, app, items)           → the object with that application's data replaced ([] removes it)  | { error }
 *   mergeApps(e, lists)              → entmod's -3 group: each listed application replaces its own; others stay
 *   appsFor(e, patterns, own?)       → [[app, ...items]] for entget's application list ('*' for all)
 *   itemsIn(items)                   → items read from a file (a DWG point array, or a DXF 1010/1020/1030 triple) in the store's form
 *   itemsOutDxf(items, enc)          → [[code, text]] DXF groups (a point as its three groups)
 */

/** The limit other programs document for extended data on one object (16 KB); the measure below is ours: not checked against a file. */
export const XD_LIMIT = 16384;
/** Bytes an item takes in a DWG object's extended data (its layout: a one-byte code, then the value). */
const SIZES = { app: 9, brace: 2, ref: 9, point: 25, real: 9, short: 3, long: 5, textHead: 4 };

export const CODES = Object.freeze({
  1000: 'string', 1002: 'brace', 1003: 'layer', 1005: 'handle', 1010: 'point', 1011: 'point', 1012: 'point', 1013: 'point',
  1040: 'real', 1041: 'real', 1042: 'real', 1070: 'integer', 1071: 'long',
});
export const isPointCode = (c) => c >= 1010 && c <= 1013;

export const isOwn = (name) => /^cadcraft/i.test(String(name ?? ''));
const isAcad = (name) => /^acad$/i.test(String(name ?? ''));
const key = (name) => String(name ?? '').toUpperCase();

/** A usable application name: 1 to 31 characters, none of the ones a table name cannot hold. */
export function checkName(name) {
  const n = String(name ?? '');
  return n.length >= 1 && n.length <= 31 && !/[<>/\\":;?*|,=`\u0000-\u001f]/.test(n) && n.trim() === n ? null : 'name';
}

// ---------------------------------------------------------------------------------------------- registration

export const registered = (doc) => (Array.isArray(doc?.meta?.regapps) ? doc.meta.regapps : []);
export const isRegistered = (doc, name) => isAcad(name) || isOwn(name) || registered(doc).some((a) => key(a) === key(name));
/** Register a name for the drawing (one undo step). → { ok, added } | { error: 'name' } */
export function registerApp(doc, name) {
  const n = String(name ?? '').trim();
  if (checkName(n)) return { error: 'name' };
  if (isAcad(n) || isOwn(n)) return { ok: true, added: false };
  if (isRegistered(doc, n)) return { ok: true, added: false };
  doc.change('REGAPP', () => doc.setMeta({ regapps: [...registered(doc), n] }));
  return { ok: true, added: true };
}

// ---------------------------------------------------------------------------------------------- items

const isInt = (v) => Number.isInteger(v);
const num = (v) => (typeof v === 'object' && v && 'i' in v ? v.i : v);

/** One value of a given code → the store's form, or null when it does not fit that code. */
function oneValue(code, raw) {
  const v = num(raw);
  switch (CODES[code]) {
    case 'string': return typeof v === 'string' && v.length <= 255 ? v : null;
    case 'layer': return typeof v === 'string' && v.length >= 1 && v.length <= 255 ? v : null;
    case 'handle': return typeof v === 'string' && /^[0-9a-f]{1,16}$/i.test(v.trim()) ? v.trim().toUpperCase() : null;
    case 'brace': return v === '{' || v === '}' ? v : null;
    case 'real': { const x = Number(v); return typeof v !== 'boolean' && v !== '' && v !== null && Number.isFinite(x) ? x : null; }
    case 'integer': { const x = Number(v); return Number.isFinite(x) && isInt(x) && x >= -32768 && x <= 32767 ? x : null; }
    case 'long': { const x = Number(v); return Number.isFinite(x) && isInt(x) && x >= -2147483648 && x <= 2147483647 ? x : null; }
    case 'point': {
      const a = Array.isArray(v) ? v : v && typeof v === 'object' ? [v.x, v.y, v.z] : null;
      if (!a || a.length < 2 || a.length > 3) return null;
      const p = [Number(a[0]), Number(a[1]), a.length > 2 ? Number(a[2]) : 0];
      return p.every(Number.isFinite) ? p : null;
    }
    default: return null;
  }
}

/** A list of [code, value] → the store's items, balanced and checked: { items } | { error: 'code' | 'value' | 'braces', at }. */
export function cleanItems(items) {
  const out = [];
  let depth = 0;
  for (const [i, it] of (items || []).entries()) {
    const code = Array.isArray(it) ? Number(num(it[0])) : NaN;
    if (!CODES[code]) return { error: 'code', at: i + 1 };
    const v = oneValue(code, it[1]);
    if (v === null) return { error: 'value', at: i + 1 };
    if (code === 1002) { depth += v === '{' ? 1 : -1; if (depth < 0) return { error: 'braces', at: i + 1 }; }
    out.push([code, v]);
  }
  if (depth !== 0) return { error: 'braces', at: out.length };
  return { items: out };
}

/** Bytes a list of items takes (an application's name counts once, when `app` is given). */
export function sizeOf(items, app) {
  let n = app ? SIZES.app : 0;
  for (const [c, v] of items || []) {
    switch (CODES[c]) {
      case 'string': n += 1 + SIZES.textHead - 1 + String(v).length; break;
      case 'brace': n += SIZES.brace; break;
      case 'layer': case 'handle': n += SIZES.ref; break;
      case 'point': n += SIZES.point; break;
      case 'real': n += SIZES.real; break;
      case 'integer': n += SIZES.short; break;
      case 'long': n += SIZES.long; break;
      default: break;
    }
  }
  return n;
}
const used = (xd) => Object.entries(xd || {}).reduce((s, [app, items]) => s + sizeOf(items, app), 0);
export const room = (e) => XD_LIMIT - used(e?.xd);

// ---------------------------------------------------------------------------------------------- reading an object

/** The records CadCraft itself writes for the object (CADCRAFT*), read-only. propsXdata is passed in (dwg-props.js) to keep this file free of imports. */
export function ownOf(e, propsXdata) {
  if (typeof propsXdata !== 'function') return [];
  let x = {};
  try { x = propsXdata(e, {}) || {}; } catch { x = {}; }
  return Object.entries(x).filter(([app, items]) => isOwn(app) && Array.isArray(items) && items.length).map(([app, items]) => ({ app, items: items.map(([c, v]) => [Number(c), v]), own: true }));
}

/** What XDLIST shows: the applications on the object, then CadCraft's own (read-only). */
export function listOf(e, propsXdata) {
  const out = [];
  for (const [app, items] of Object.entries(e?.xd || {})) if (Array.isArray(items) && items.length && !isOwn(app)) out.push({ app, items, own: false });
  out.sort((a, b) => a.app.localeCompare(b.app));
  const mine = ownOf(e, propsXdata);
  for (const o of e?.xd ? Object.entries(e.xd).filter(([app]) => isOwn(app)).map(([app, items]) => ({ app, items, own: true })) : []) if (!mine.some((m) => key(m.app) === key(o.app))) mine.push(o);
  return [...out, ...mine.sort((a, b) => a.app.localeCompare(b.app))];
}

/** One item as a line: { code, kind, text } (text is the value as it is shown; a point as x, y, z). */
export function itemLine([code, v]) {
  const kind = CODES[code] || 'unknown';
  const n = (x) => String(Number(Number(x).toPrecision(12)));
  const text = kind === 'point' ? v.map(n).join(', ') : kind === 'real' ? n(v) : String(v);
  return { code, kind, text };
}

// ---------------------------------------------------------------------------------------------- changing an object

const find = (xd, app) => Object.keys(xd || {}).find((k) => key(k) === key(app));

/** The object with one application's data replaced (an empty list removes it). Registration is the caller's to check (isRegistered). */
export function withApp(e, app, items) {
  if (checkName(app)) return { error: 'name' };
  if (isAcad(app) || isOwn(app)) return { error: 'readonly' };
  const c = cleanItems(items);
  if (c.error) return c;
  const xd = { ...(e.xd || {}) };
  const old = find(xd, app);
  if (old) delete xd[old];
  if (c.items.length) xd[old || app] = c.items;
  const next = { ...e };
  if (Object.keys(xd).length) next.xd = xd; else delete next.xd;
  if (room(next) < 0) return { error: 'room', over: -room(next) };
  delete next.block;
  return next;
}

/** entmod's -3 group: `lists` = [[app, ...items]]; each listed application replaces its own data. */
export function mergeApps(e, lists, isReg = () => true) {
  let cur = e;
  for (const l of lists || []) {
    const [app, ...items] = l;
    if (typeof app !== 'string') return { error: 'name' };
    if (!isReg(app)) return { error: 'notreg', app };
    const r = withApp(cur, app, items);
    if (r.error) return { ...r, app };
    cur = r;
  }
  return cur;
}

const matches = (pat, name) => new RegExp('^' + String(pat).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i').test(name);

/** entget's application list: [[app, ...items]] for the applications that match (own records too when `own` gives them). */
export function appsFor(e, patterns, own = []) {
  const all = [...Object.entries(e?.xd || {}).filter(([, items]) => Array.isArray(items) && items.length).map(([app, items]) => [app, items]), ...own.filter((o) => !(e?.xd && find(e.xd, o.app))).map((o) => [o.app, o.items])];
  const out = [];
  for (const pat of patterns || []) for (const [app, items] of all) if (matches(pat, app) && !out.some((o) => key(o[0]) === key(app))) out.push([app, ...items]);
  return out;
}

// ---------------------------------------------------------------------------------------------- the file side

/** Items as a file reader hands them (a DWG point as an array; a DXF point as 1010, 1020, 1030 text) → the store's form. Unreadable items are left out. */
export function itemsIn(items) {
  const out = [];
  const list = items || [];
  for (let i = 0; i < list.length; i++) {
    const code = Number(list[i][0]), raw = list[i][1];
    if (isPointCode(code)) {
      if (Array.isArray(raw) || (raw && typeof raw === 'object')) { const p = oneValue(code, raw); if (p) out.push([code, p]); continue; }
      const y = list[i + 1], z = list[i + 2];
      if (y && z && Number(y[0]) === code + 10 && Number(z[0]) === code + 20) { const p = oneValue(code, [Number(raw), Number(y[1]), Number(z[1])]); if (p) out.push([code, p]); i += 2; continue; }
      continue;
    }
    if (code >= 1020 && code <= 1033) continue;   // the rest of a point whose first group was lost
    if (CODES[code]) { const v = oneValue(code, raw); if (v !== null) out.push([code, v]); else if (code === 1000 || code === 1003) out.push([code, String(raw)]); continue; }
    if (code === 1004) out.push([code, String(raw)]);
  }
  return out;
}

/** The store's items as DXF groups ([code, text]); a point is its three groups, a binary chunk is passed through. `enc` words a text value. */
export function itemsOutDxf(items, enc = (s) => s) {
  const out = [];
  const f = (n) => (Number.isFinite(n) ? String(Number(n.toPrecision(15))) : '0');
  for (const [code, v] of items || []) {
    if (isPointCode(code)) { const p = Array.isArray(v) ? v : [v?.x ?? 0, v?.y ?? 0, v?.z ?? 0]; out.push([code, f(p[0])], [code + 10, f(p[1])], [code + 20, f(p[2])]); }
    else if (code === 1000 || code === 1003) out.push([code, enc(String(v))]);
    else if (code >= 1040 && code <= 1042) out.push([code, f(+v)]);
    else if (code === 1070 || code === 1071) out.push([code, String(v | 0)]);
    else out.push([code, String(v)]);
  }
  return out;
}
