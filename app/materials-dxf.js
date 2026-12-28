/* SPDX-License-Identifier: Apache-2.0 */
/**
 * materials-dxf.js — materials in a DXF (MW.1670): MATERIAL objects of the OBJECTS section, the ACAD_MATERIAL dictionary and
 * group 347 on layers and entities, as the published DXF reference describes them. No DOM.
 *
 *   writeMaterials({ w, f, enc, list, dictH, nodH, handleOf })   the dictionary and its objects (2007 and later)
 *   materialFromGroups(groups, decode) → record                  one MATERIAL object as a table record (materials.js)
 *   resolveDxfMaterials(out, found, byName)                       links by handle → names, table into out.materials
 *
 * The diffuse map is placed by the mapper's 4 x 4 transform (group 43, row by row): u = (cos·x + sin·y − ox) / w,
 * v = (−sin·x + cos·y − oy) / h, the same placing the 3D tab uses.
 */
import { cleanMaterial, DEFAULT_COLOR } from './materials.js';

/** The groups this code reads or writes itself; any other group of a record is kept (record.extra) and written back. */
const OWN = new Set([1, 2, 71, 41, 91, 42, 72, 3, 73, 74, 75, 43, 44, 140]);
const FRAME = new Set([0, 5, 100, 102, 330, 360, 1001]);
export const FIXED_NAMES = ['ByBlock', 'ByLayer', 'Global'];

export function transformOf(m) {
  const a = (m.turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [c / m.w, s / m.w, 0, -m.ox / m.w, -s / m.h, c / m.h, 0, -m.oy / m.h, 0, 0, 1, 0, 0, 0, 0, 1];
}
export function placingOf(t) {
  const a = Math.hypot(t?.[0], t?.[1]), b = Math.hypot(t?.[4], t?.[5]);
  if (t?.length !== 16 || !t.every(Number.isFinite) || !(a > 0) || !(b > 0)) return { w: 1000, h: 1000, turn: 0, ox: 0, oy: 0 };
  const tidy = (v) => Number(v.toPrecision(12));
  return { w: tidy(1 / a), h: tidy(1 / b), turn: tidy((Math.atan2(t[1], t[0]) * 180) / Math.PI), ox: tidy(-t[3] / a) + 0, oy: tidy(-t[7] / b) + 0 };
}
/** A colour as the record stores it: 0xC2rrggbb (a true colour), a signed 32-bit number. */
const colorWord = (hex) => (0xc2000000 | parseInt(hex.slice(1), 16)) | 0;

export function writeMaterials({ w, f, enc, list, dictH, nodH, handleOf }) {
  const names = [...FIXED_NAMES, ...list.map((r) => r.name)];
  w(0, 'DICTIONARY'); w(5, dictH); w(102, '{ACAD_REACTORS'); w(330, nodH); w(102, '}'); w(330, nodH); w(100, 'AcDbDictionary'); w(281, 1);
  for (const n of names) { w(3, enc(n)); w(350, handleOf(n)); }
  for (const n of names) {
    const r = list.find((x) => x.name === n) || null;
    w(0, 'MATERIAL'); w(5, handleOf(n)); w(102, '{ACAD_REACTORS'); w(330, dictH); w(102, '}'); w(330, dictH); w(100, 'AcDbMaterial');
    w(1, enc(n));
    if (!r) continue;
    w(2, enc(r.note || ''));
    const extra = r.extra || [], has = (c) => extra.some((p) => p[0] === c);
    if (!has(70)) w(70, 0);
    if (!has(40)) w(40, '1.0');
    if (!has(90)) w(90, colorWord(r.color));
    w(71, 1); w(41, '1.0'); w(91, colorWord(r.color));
    if (r.map) {
      w(42, '1.0'); w(72, 1); w(3, enc(r.map.pic)); w(73, 2); w(74, 1); w(75, 1);
      for (const v of transformOf(r.map)) w(43, f(v));
    }
    w(44, f(r.shine)); w(140, f(1 - r.tr));
    for (const [code, v] of extra) w(code, typeof v === 'string' && Number.isNaN(Number(v)) ? enc(v) : v);
  }
}

export function materialFromGroups(g, decode = (s) => s) {
  const rec = { map: null }, extra = [], t = [];
  let depth = 0, source = null, file = '';
  for (const [c, raw] of g) {
    const v = String(raw).trim();
    if (c === 102) { depth = v.startsWith('{') ? depth + 1 : 0; continue; }
    if (depth || FRAME.has(c)) continue;
    if (c === 1 && rec.name === undefined) rec.name = decode(v);
    else if (c === 2 && rec.note === undefined) rec.note = decode(v);
    else if (c === 91) rec.color = '#' + (parseInt(v, 10) & 0xffffff).toString(16).padStart(6, '0');
    else if (c === 71) source = v;
    else if (c === 72 && !file) rec.kind = v;
    else if (c === 3 && !file) file = decode(v);   // the first map is the diffuse one
    else if (c === 43 && t.length < 16) t.push(parseFloat(v));
    else if (c === 44 && rec.shine === undefined) rec.shine = parseFloat(v);
    else if (c === 140 && rec.tr === undefined) rec.tr = 1 - parseFloat(v);
    else if (!OWN.has(c)) extra.push([c, v]);
  }
  if (source === '0') rec.color = DEFAULT_COLOR;
  if (file && rec.kind !== '2') rec.map = { pic: file, ...placingOf(t) };
  delete rec.kind;
  // what writeMaterials writes anyway is not "extra": ambient at its defaults
  const color = rec.color || DEFAULT_COLOR;
  rec.extra = extra.filter(([c, v]) => !(c === 70 && +v === 0) && !(c === 40 && +v === 1) && !(c === 90 && (parseInt(v, 10) | 0) === colorWord(color)));
  return rec;
}

/** Drop the `_m347` handles the reader left on layers and objects, giving them names; put the table in out.materials. */
export function resolveDxfMaterials(out, found) {
  const nh = (v) => String(v || '').toUpperCase().replace(/^0+(?=.)/, '');
  const names = new Map(found.map((x) => [nh(x.handle), x.record.name]));
  const fix = (e, isLayer) => {
    if (e._m347 === undefined) return;
    const n = names.get(nh(e._m347));
    delete e._m347;
    if (!n || /^(bylayer|global)$/i.test(n) || (isLayer && /^byblock$/i.test(n))) return;
    if (!e.mat) e.mat = /^byblock$/i.test(n) ? 'ByBlock' : n;
  };
  for (const l of out.layers || []) fix(l, true);
  const lists = [out.entities, ...(out.blocks || []).map((b) => b.entities), ...(out.layouts || []).map((l) => l.entities)];
  for (const list of lists) for (const e of list || []) if (e) fix(e, false);
  const records = found.map((x) => x.record).filter((r) => !/^(bylayer|byblock|global)$/i.test(r.name)).map(cleanMaterial).filter(Boolean);
  if (!records.length) return;
  // CadCraft's own block (already in out.materials) is exact and comes first; a material only the file's objects name is added
  const own = out.materials?.list || [];
  const seen = new Set(own.map((r) => r.name.toLowerCase()));
  out.materials = { layers: out.materials?.layers || {}, list: [...own, ...records.filter((r) => !seen.has(r.name.toLowerCase()))] };
}
