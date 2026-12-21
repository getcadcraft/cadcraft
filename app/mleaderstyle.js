/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mleaderstyle.js — named multileader styles (MW.1204; MLEADERSTYLE). No DOM: bin/test-cadcraft.mjs runs it in Node.
 *
 * A drawing keeps its styles in `doc.meta.mleaderStyles` = { cur?: name, list: { name: fields } } (so a change is one undo
 * step, travels in a live session like any meta change, and is saved with the file). "Standard" is never stored: it is today's
 * multileader, whose sizes come from the current dimension style (the way MLEADER has always taken them).
 *
 * A multileader that uses a named style carries its name (`mls`) and the style's sizes as it draws them (`st`, `h`, `tst`), the
 * way a dimension carries its whole style: nothing else needs the document to draw it. `ov` lists the fields someone changed on
 * that one multileader by hand (the Properties panel, MLEADEREDIT): a style change leaves those alone. A multileader with no
 * `mls` is Standard with whatever it holds, so every drawing made before the styles draws exactly as it did.
 *
 * Fields of a style (FIELDS): arrow (a dimension arrowhead kind), asz (arrow size), land (landing on), dogleg (landing length),
 * gap, tstyle (text style), h (text height), content ('text' | 'block' | 'none'), block (the block's name), maxpts (0 = no limit,
 * else 2 to 10), color (null = by layer), lt (null = by layer), lw (null = by layer).
 *
 *   STANDARD, FIELDS, cleanStyle(v), cleanTable(t), names(doc), currentName(doc), fieldsOf(doc, name), styleOf(doc, e)
 *   bake(e, fields)            the fields as the multileader draws them, under the entity's own `ov`
 *   saveStyle / modifyStyle / renameStyle / deleteStyle / setCurrent / applyStyle(doc, ids, name)   (each one undo step)
 *   payload(doc), fromPayload(ents)   the file's copy for DXF and DWG (a block of POINTs with CADCRAFT xdata, as kind-layers.js)
 *   assignOf(doc), applyAssign(entities, assign)   which multileader (by place in the file) has which style
 */
import { ARROWS } from './dimstyle.js';

export const STANDARD = 'Standard';
export const isStandard = (n) => /^standard$/i.test(String(n ?? STANDARD));
export const BLOCK = 'CADCRAFT_MLSTYLES';
export const isBlock = (name) => String(name || '').toUpperCase() === BLOCK;
const NAME_RE = /^[^<>/\\":;?*|=`\u0000-\u001f]{1,255}$/;
const PAYLOAD = 'cadcraft-mleaderstyles', CHUNK = 230, MAX_TEXT = 200_000, MAX_STYLES = 500;

export const CONTENTS = ['text', 'block', 'none'];
export const FIELDS = ['arrow', 'asz', 'land', 'dogleg', 'gap', 'tstyle', 'h', 'content', 'block', 'maxpts', 'color', 'lt', 'lw'];
export const BASE = Object.freeze({ arrow: '', asz: 2.5, land: true, dogleg: 2.5, gap: 1, tstyle: STANDARD, h: 2.5, content: 'text', block: '', maxpts: 0, color: null, lt: null, lw: null });
/** The multileader's keys each style field writes (the rest of the style is used when the multileader is made). */
const DRAWN = { arrow: 'st.arrow', asz: 'st.asz', dogleg: 'st.dogleg', land: 'st.dogleg', gap: 'st.gap', h: 'h', tstyle: 'tst', color: 'color', lt: 'lt', lw: 'lw' };

const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const str = (v, n = 255) => (typeof v === 'string' && v.length <= n && !/[\u0000-\u001f]/.test(v) ? v : null);

/** One style's fields from untrusted input: known keys, valid values, the rest taken from `base`. */
export function cleanStyle(v, base = BASE) {
  const o = { ...base };
  if (!v || typeof v !== 'object') return o;
  if (typeof v.arrow === 'string' && ARROWS.includes(v.arrow)) o.arrow = v.arrow;
  if (fin(v.asz) && v.asz >= 0 && v.asz < 1e9) o.asz = v.asz;
  if (typeof v.land === 'boolean') o.land = v.land;
  if (fin(v.dogleg) && v.dogleg >= 0 && v.dogleg < 1e9) o.dogleg = v.dogleg;
  if (fin(v.gap) && v.gap >= 0 && v.gap < 1e9) o.gap = v.gap;
  if (str(v.tstyle) && v.tstyle.trim()) o.tstyle = v.tstyle.trim();
  if (fin(v.h) && v.h > 0 && v.h < 1e9) o.h = v.h;
  if (CONTENTS.includes(v.content)) o.content = v.content;
  if (str(v.block) !== null) o.block = v.block;
  if (Number.isInteger(v.maxpts) && (v.maxpts === 0 || (v.maxpts >= 2 && v.maxpts <= 10))) o.maxpts = v.maxpts;
  if (v.color === null || (Number.isInteger(v.color) && v.color >= 0 && v.color <= 257)) o.color = v.color;
  if (v.lt === null || (str(v.lt) && v.lt)) o.lt = v.lt;
  if (v.lw === null || (fin(v.lw) && v.lw >= 0 && v.lw < 1000)) o.lw = v.lw;
  return o;
}

/** The whole table worth keeping (a file is untrusted); null when it holds nothing. */
export function cleanTable(t) {
  if (!t || typeof t !== 'object' || Array.isArray(t)) return null;
  const list = {};
  let n = 0;
  if (t.list && typeof t.list === 'object' && !Array.isArray(t.list)) {
    for (const [name, v] of Object.entries(t.list)) {
      if (n >= MAX_STYLES) break;
      if (!NAME_RE.test(name) || isStandard(name) || name === '__proto__') continue;
      list[name] = cleanStyle(v);
      n++;
    }
  }
  const cur = typeof t.cur === 'string' && Object.prototype.hasOwnProperty.call(list, t.cur) ? t.cur : undefined;
  if (!n && !cur) return null;
  return { ...(cur ? { cur } : {}), list };
}

const tableOf = (doc) => cleanTable(doc?.meta?.mleaderStyles) || { list: {} };
export const names = (doc) => [STANDARD, ...Object.keys(tableOf(doc).list).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))];
export const currentName = (doc) => tableOf(doc).cur || STANDARD;
export function findName(doc, name) {
  const low = String(name ?? '').trim().toLowerCase();
  if (low === STANDARD.toLowerCase()) return STANDARD;
  return Object.keys(tableOf(doc).list).find((n) => n.toLowerCase() === low) ?? null;
}
/** Standard's fields: today's sizes, from the current dimension style (as MLEADER has always taken them). */
export function standardFields(doc) {
  const dim = doc?.current?.dim || {}, k = dim.scale || 1;
  const asz = (fin(dim.asz) ? dim.asz : 2.5) * k;
  return { ...BASE, asz, dogleg: asz, gap: (fin(dim.gap) ? dim.gap : 0.625) * k, h: (fin(dim.txt) ? dim.txt : 2.5) * k };
}
export function fieldsOf(doc, name) {
  const n = findName(doc, name);
  if (!n) return null;
  return n === STANDARD ? standardFields(doc) : { ...tableOf(doc).list[n] };
}

/** A style's fields as sizes on this drawing: a named style's sizes are paper sizes times the dimension scale, as MLEADER has always taken them. */
export function scaled(doc, F, name) {
  const k = doc?.current?.dim?.scale || 1;
  if (k === 1 || isStandard(name)) return F;
  return { ...F, asz: F.asz * k, dogleg: F.dogleg * k, gap: F.gap * k, h: F.h * k };
}
/** The fields written onto a multileader as it draws them (`ov` fields stay as the multileader has them). */
export function bake(e, F) {
  const ov = new Set(Array.isArray(e.ov) ? e.ov : []);
  const n = { ...e, st: { ...(e.st || {}) } };
  const set = (path, v) => {
    if (ov.has(path)) return;
    if (path.startsWith('st.')) n.st[path.slice(3)] = v;
    else if (v === undefined) delete n[path];
    else if (v !== null) n[path] = v;   // a style colour, line type or weight left empty (by layer) leaves the object's own
  };
  set('st.arrow', F.arrow || undefined);
  if (n.st.arrow === undefined) delete n.st.arrow;
  set('st.asz', F.asz); set('st.dogleg', F.land ? F.dogleg : 0); set('st.gap', F.gap);
  set('h', F.h);
  set('tst', F.tstyle && !isStandard(F.tstyle) ? F.tstyle : undefined);
  set('color', F.color); set('lt', F.lt); set('lw', F.lw);
  return n;
}

/** The multileader's effective sizes: its style's fields under its own overrides (no style = Standard, the entity's own sizes). */
export function styleOf(doc, e) {
  const F = e.mls ? scaled(doc, fieldsOf(doc, e.mls) || standardFields(doc), e.mls) : null;
  const b = F ? bake(e, F) : e;
  const sz = { asz: 2.5, dogleg: 2.5, gap: 1, ...(b.st || {}) };
  return { asz: sz.asz, dogleg: sz.dogleg, gap: sz.gap, arrow: sz.arrow || '', h: b.h > 0 ? b.h : sz.asz, style: e.mls && fieldsOf(doc, e.mls) ? findName(doc, e.mls) : STANDARD };
}

const users = (doc, name) => [...doc.everyEntity()].filter((e) => e.type === 'mleader' && (isStandard(name) ? !e.mls || isStandard(e.mls) : e.mls === name));
export const usesOf = (doc, name) => users(doc, name).length;
export const listStyles = (doc) => names(doc).map((name) => ({ name, current: name === currentName(doc), uses: usesOf(doc, name) }));

function updateEnt(doc, e, next) {
  for (const map of [doc.model, ...doc.layouts.map((l) => l.entities)]) if (map.has(e.id)) { doc.update(e.id, next, map); return; }
}
function put(doc, table) {
  const c = cleanTable(table);
  doc.setMeta({ mleaderStyles: c || undefined });
}
export function problem(doc, name, except = null) {
  const n = String(name ?? '').trim();
  if (!NAME_RE.test(n)) return 'name';
  const have = findName(doc, n);
  if (have && have !== except) return 'dup';
  return null;
}

export function saveStyle(doc, name, fields, { from } = {}) {
  const e = problem(doc, name);
  if (e) return { error: e };
  const n = String(name).trim();
  const base = from ? fieldsOf(doc, from) || standardFields(doc) : standardFields(doc);
  doc.change('MLEADERSTYLE', () => { const t = tableOf(doc); put(doc, { ...t, list: { ...t.list, [n]: cleanStyle(fields, base) } }); });
  return { ok: true, name: n };
}
export const newFrom = (doc, name, from) => saveStyle(doc, name, {}, { from: from || currentName(doc) });

export function setCurrent(doc, name) {
  const n = findName(doc, name);
  if (!n) return { error: 'missing' };
  if (n === currentName(doc)) return { ok: true, name: n };
  doc.change('MLEADERSTYLE', () => { const t = tableOf(doc); put(doc, { ...t, cur: n === STANDARD ? undefined : n }); });
  return { ok: true, name: n };
}

/** Change a style; every multileader that uses it follows, field by field, except the ones changed by hand (one undo step). */
export function modifyStyle(doc, name, patch) {
  const n = findName(doc, name);
  if (!n) return { error: 'missing' };
  if (n === STANDARD) return { error: 'standard' };
  const before = fieldsOf(doc, n), after = cleanStyle({ ...before, ...patch }, before);
  if (FIELDS.every((k) => before[k] === after[k])) return { ok: true, changed: 0, n: 0 };
  let count = 0;
  doc.change('MLEADERSTYLE', () => {
    const t = tableOf(doc);
    put(doc, { ...t, list: { ...t.list, [n]: after } });
    for (const e of users(doc, n)) { updateEnt(doc, e, bake(e, scaled(doc, after, n))); count++; }
  });
  return { ok: true, changed: 1, n: count };
}
export function renameStyle(doc, from, to) {
  const n = findName(doc, from);
  if (!n) return { error: 'missing' };
  if (n === STANDARD) return { error: 'standard' };
  const e = problem(doc, to, n);
  if (e) return { error: e };
  const nn = String(to).trim();
  doc.change('MLEADERSTYLE', () => {
    const t = tableOf(doc), list = {};
    for (const [k, v] of Object.entries(t.list)) list[k === n ? nn : k] = v;
    put(doc, { cur: t.cur === n ? nn : t.cur, list });
    for (const x of users(doc, n)) updateEnt(doc, x, { ...x, mls: nn });
  });
  return { ok: true, name: nn };
}
export function deleteStyle(doc, name) {
  const n = findName(doc, name);
  if (!n) return { error: 'missing' };
  if (n === STANDARD) return { error: 'standard' };
  const uses = usesOf(doc, n);
  if (uses) return { error: 'inuse', uses };
  if (currentName(doc) === n) return { error: 'current' };
  doc.change('MLEADERSTYLE', () => { const t = tableOf(doc), list = { ...t.list }; delete list[n]; put(doc, { ...t, list }); });
  return { ok: true };
}

/** Put a style on multileaders (the Properties panel's Style row): its fields, hand-changed ones forgotten (one undo step). */
export function applyStyle(doc, ids, name) {
  const n = findName(doc, name);
  if (!n) return { error: 'missing' };
  const F = scaled(doc, fieldsOf(doc, n), n);
  let count = 0;
  doc.change('MLEADERSTYLE', () => {
    for (const id of ids) {
      const e = doc.get(id);
      if (e?.type !== 'mleader') continue;
      const x = bake({ ...e, ov: undefined }, F);
      delete x.ov;
      if (n === STANDARD) delete x.mls; else x.mls = n;
      updateEnt(doc, e, x);
      count++;
    }
  });
  return { ok: true, n: count };
}

/** The style a new MLEADER / LEADER is made in: its fields as sizes, and the content rules. Null for Standard (today's sizes). */
export function newDefaults(doc) {
  const n = currentName(doc);
  return n === STANDARD ? null : { name: n, ...scaled(doc, fieldsOf(doc, n), n), raw: fieldsOf(doc, n) };
}
/** Mark which keys of a multileader a hand change touched (`ov`), for the keys a style writes. */
export function markOverride(before, after) {
  if (!after.mls) return after;
  const ov = new Set(Array.isArray(after.ov) ? after.ov : []);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (!same(before.h, after.h)) ov.add('h');
  for (const k of ['asz', 'dogleg', 'gap', 'arrow']) if (!same(before.st?.[k], after.st?.[k])) ov.add('st.' + k);
  if (!same(before.tst, after.tst)) ov.add('tst');
  return ov.size ? { ...after, ov: [...ov] } : after;
}

// ---- the file's copy (DXF and DWG): a block of POINTs, CADCRAFT xdata strings "CCMLSTYLE:<n>:<text>" ----
export function payload(doc) {
  const t = cleanTable(doc?.meta?.mleaderStyles);
  const assign = assignOf(doc);
  if (!t && !assign.length) return null;
  const text = JSON.stringify({ format: PAYLOAD, version: 1, table: t, assign }).replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  const points = [];
  for (let i = 0; i < text.length; i += CHUNK) points.push(['CCMLSTYLE:' + (points.length + 1) + ':' + text.slice(i, i + CHUNK)]);
  return points;
}
/** → { table, assign } | null */
export function fromPayload(ents) {
  const parts = [];
  for (const e of ents || []) {
    const m = /^CCMLSTYLE:(\d{1,7}):(.*)$/s.exec(String(e?.cc?.[0] ?? ''));
    if (m) parts.push([+m[1], m[2]]);
  }
  if (!parts.length) return null;
  parts.sort((a, b) => a[0] - b[0]);
  const text = parts.map((p) => p[1]).join('');
  if (text.length > MAX_TEXT) return null;
  try {
    const o = JSON.parse(text);
    if (!o || o.format !== PAYLOAD || o.version !== 1) return null;
    return { table: cleanTable(o.table), assign: cleanAssign(o.assign) };
  } catch { return null; }
}
const OV_RE = /^(h|tst|st\.(asz|dogleg|gap|arrow))$/;
const cleanAssign = (a) => (Array.isArray(a) ? a.filter((x) => Array.isArray(x) && Number.isInteger(x[0]) && x[0] >= 0 && typeof x[1] === 'string' && x[1].length <= 255).slice(0, 100000)
  .map((x) => [x[0], x[1], typeof x[2] === 'string' ? x[2].slice(0, 20) : '', Array.isArray(x[3]) ? x[3].filter((k) => typeof k === 'string' && OV_RE.test(k)) : [],
    typeof x[4] === 'string' && ARROWS.includes(x[4]) ? x[4] : '', x[5] === 1 ? 1 : 0]) : []);

/** Which multileaders of the model (by their place among the model's multileaders) carry something a file cannot hold: [index, style name or '', first words, ov, arrowhead kind, legacy 1|0]. */
export function assignOf(doc) {
  const out = [];
  let i = 0;
  for (const e of doc.model.values()) {
    if (e.type !== 'mleader') continue;
    const name = e.mls && !isStandard(e.mls) ? e.mls : '', arrow = e.st?.arrow || '';
    if (name || arrow || e.legacy) out.push([i, name, String(e.s ?? '').slice(0, 12), Array.isArray(e.ov) ? e.ov : [], arrow, e.legacy ? 1 : 0]);
    i++;
  }
  return out;
}
/** On load: put the names back on the file's multileaders (only where the first words agree, so a shifted list is never trusted). */
export function applyAssign(entities, assign) {
  if (!Array.isArray(assign) || !assign.length || !Array.isArray(entities)) return entities;
  const at = new Map(assign.map((a) => [a[0], a]));
  let i = 0;
  return entities.map((e) => {
    if (e?.type !== 'mleader') return e;
    const a = at.get(i++);
    if (!a || a[2] !== String(e.s ?? '').slice(0, 12)) return e;
    return { ...e, ...(a[1] ? { mls: a[1] } : {}), ...(a[3]?.length ? { ov: a[3] } : {}), ...(a[4] ? { st: { ...(e.st || {}), arrow: a[4] } } : {}), ...(a[5] ? { legacy: true } : {}) };
  });
}

/** A multileader with a style put on it, for the Properties panel's Style row (pure: the panel applies the result in its own step). */
export function withStyle(doc, e, name) {
  const n = findName(doc, name);
  if (!n) return e;
  const x = bake({ ...e, ov: undefined }, scaled(doc, fieldsOf(doc, n), n));
  delete x.ov;
  if (n === STANDARD) delete x.mls; else x.mls = n;
  return x;
}

/** Inside a change already open (Content from a drawing): add a style from another drawing's fields. */
export function putStyle(doc, name, fields) {
  const t = tableOf(doc);
  put(doc, { ...t, list: { ...t.list, [name]: cleanStyle(fields) } });
}
/** Inside a change already open: replace a style's fields; the multileaders that use it follow (hand changes stay). */
export function modifyStyleIn(doc, name, fields) {
  const t = tableOf(doc), after = cleanStyle(fields);
  put(doc, { ...t, list: { ...t.list, [name]: after } });
  for (const e of users(doc, name)) updateEnt(doc, e, bake(e, scaled(doc, after, name)));
}
