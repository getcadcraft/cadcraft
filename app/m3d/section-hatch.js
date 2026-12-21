/* SPDX-License-Identifier: Apache-2.0 */
/**
 * section-hatch.js (0.15 MW.417): the hatch that fills a section cut by what the cut solid is made of. DOM-free; the model keeps
 * the table (model.sectionHatch) and the view asks hatchFor() once per cut solid.
 *
 * The hatch belongs to the DRAWING: it is saved in the file, so every person who opens the file sees the same cut. The table is
 * keyed by material ('mat:<id>', a Library material or one of the file's own); a Library material itself is never edited, the
 * file only holds its own row for it. Without a row a material takes the hatch of its kind (concrete, brick, wood, earth,
 * insulation); a kind with no hatch of its own, and a solid painted a plain color, keep the dark fill as before.
 *
 * model.sectionHatch = { mode: 'material' | 'color' | 'one', one: {kind, color, scale}, table: { 'mat:wood-oak': {kind, color, scale} } }
 *   material = By material (the default of a model made now), color = One color (the dark fill, what older files show), one = One hatch.
 * kind: none (the dark fill), solid (a fill in the hatch color), diagonal, crossed, concrete, brick, wood, insulation, earth.
 * color: the line color (null = the default ink); scale: 0.25 to 8, times a 50 mm spacing (the view works in meters).
 */

import { isCustomKind, linesFromFile, linesInk, patternOf } from './section-hatch-custom.js';   // 0.16 MW.1103: patterns of an add-on

export const HATCH_KINDS = ['none', 'solid', 'diagonal', 'crossed', 'concrete', 'brick', 'wood', 'insulation', 'earth'];
export const HATCH_MODES = ['material', 'color', 'one'];
export const SCALE_MIN = 0.25, SCALE_MAX = 8, SPACING_M = 0.05;
export const HATCH_INK = '#2f3842', HATCH_PAPER = '#eeeae0';
export const TABLE_MAX = 400;
const HEX = /^#[0-9a-fA-F]{6}$/;
const KEY = /^mat:[a-z0-9][a-z0-9-]{0,39}$/;

const kindOf = (v, dflt) => (HATCH_KINDS.includes(v) || isCustomKind(v) ? v : dflt);
const colorOf = (v) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : null);
const scaleOf = (v) => (Number.isFinite(v) ? Math.min(SCALE_MAX, Math.max(SCALE_MIN, Math.round(v * 100) / 100)) : 1);

/** One hatch row (untrusted): {kind, color|null, scale}. */
export const cleanHatch = (h, dflt = 'none') => ({ kind: kindOf(h && h.kind, dflt), color: colorOf(h && h.color), scale: scaleOf(h && h.scale) });

/** The starting value: a model made now is By material; `older` (a file with no hatch settings) is One color. */
export const newSectionHatch = (older = false) => ({ mode: older ? 'color' : 'material', one: { kind: 'diagonal', color: null, scale: 1 }, table: {} });

/** From a file (untrusted). Absent = an older file: One color, so nothing changes on open. */
export function cleanSectionHatch(j) {
  if (!j || typeof j !== 'object') return newSectionHatch(true);
  const out = newSectionHatch(true);
  out.mode = HATCH_MODES.includes(j.mode) ? j.mode : 'color';
  out.one = cleanHatch(j.one, 'diagonal');
  if (j.table && typeof j.table === 'object') {
    for (const k of Object.keys(j.table).slice(0, TABLE_MAX)) if (KEY.test(k)) out.table[k] = cleanHatch(j.table[k], 'none');
  }
  // 0.16 MW.1103: the lines of the add-on patterns the file uses; a pattern with no lines in the file draws as diagonal (counted for the opening report)
  const pats = {};
  let lost = 0;
  if (j.patterns && typeof j.patterns === 'object') for (const k of Object.keys(j.patterns).slice(0, 64)) if (isCustomKind(k)) { const l = linesFromFile(j.patterns[k]); if (l) pats[k] = l; }
  for (const h of [out.one, ...Object.values(out.table)]) if (isCustomKind(h.kind) && !pats[h.kind]) { h.kind = 'diagonal'; lost++; }
  if (Object.keys(pats).length) out.patterns = pats;
  Object.defineProperty(out, 'fallbacks', { value: lost, enumerable: false, writable: true, configurable: true });
  return out;
}

/** The file form, or undefined when it is the older-file value (One color, nothing set) and need not be written. */
export function writeSectionHatch(sh) {
  if (!sh) return undefined;
  const d = newSectionHatch(true);
  const sameOne = sh.one.kind === d.one.kind && sh.one.color === d.one.color && sh.one.scale === d.one.scale;
  if (sh.mode === 'color' && !Object.keys(sh.table).length && sameOne) return undefined;
  const table = {};
  for (const k of Object.keys(sh.table).sort()) table[k] = { kind: sh.table[k].kind, ...(sh.table[k].color ? { color: sh.table[k].color } : {}), scale: sh.table[k].scale };
  const patterns = {};   // only the custom kinds in use, so a model without one writes the same bytes as before
  for (const h of [sh.one, ...Object.values(sh.table)]) if (isCustomKind(h.kind) && sh.patterns && sh.patterns[h.kind]) patterns[h.kind] = sh.patterns[h.kind];
  const pk = {};
  for (const k of Object.keys(patterns).sort()) pk[k] = patterns[k].map((l) => ({ angle: l.angle, spacing: l.spacing, offset: l.offset, ...(l.dash ? { dash: [...l.dash] } : {}) }));
  return { mode: sh.mode, one: { kind: sh.one.kind, ...(sh.one.color ? { color: sh.one.color } : {}), scale: sh.one.scale }, ...(Object.keys(table).length ? { table } : {}), ...(Object.keys(pk).length ? { patterns: pk } : {}) };
}

/**
 * The hatch a material takes when the file has no row for it, from its kind. `entry` = the material's entry
 * ({id, cat, tex: {kind}}, render/materials.js) or null. A kind with no hatch of its own gives null: the dark fill.
 */
export function defaultKind(entry) {
  if (!entry) return null;
  const id = String(entry.id || ''), cat = String(entry.cat || ''), tk = String(entry.tex && entry.tex.kind || '');
  if (/insul|batt|foam|wool/i.test(id + ' ' + (entry.name || '') + ' ' + tk)) return 'insulation';
  if (cat === 'concrete' || tk === 'concrete' || tk === 'stucco') return 'concrete';
  if (cat === 'brick' || tk === 'brick' || tk === 'block') return 'brick';
  if (cat === 'wood' || tk === 'planks') return 'wood';
  if (cat === 'ground' || tk === 'grass' || tk === 'gravel') return 'earth';
  if (cat === 'stone' || tk === 'stone') return 'crossed';
  if (cat === 'metal') return 'diagonal';
  return null;
}

/** The material of a solid: the one that covers most of its face area. groups = [{id, area}] (id null = plainly colored faces). null = no material (the dark fill). */
export function dominantMaterial(groups) {
  let best = null, area = 0;
  for (const g of groups) if (g.area > area + 1e-12) { best = g.id; area = g.area; }
  return typeof best === 'string' && KEY.test(best) ? best : null;
}

/**
 * The hatch to draw on the cut of a solid made of material `matId` ('mat:<id>' or null): {kind, color, scale} or null (the dark
 * fill). `lookup(id)` gives a material's entry (the id without 'mat:').
 */
export function hatchFor(sh, matId, lookup) {
  if (!sh || sh.mode === 'color') return null;
  let h;
  if (sh.mode === 'one') h = sh.one;
  else {
    if (!matId) return null;
    const row = sh.table[matId];
    if (row) h = row;
    else { const k = defaultKind(lookup ? lookup(matId.slice(4)) : null); if (!k) return null; h = { kind: k, color: null, scale: 1 }; }
  }
  if (!h || h.kind === 'none') return null;
  if (isCustomKind(h.kind)) {
    const lines = sh.patterns && sh.patterns[h.kind];
    if (!lines) return { kind: 'diagonal', color: h.color || HATCH_INK, scale: h.scale };
    return { kind: h.kind, color: h.color || HATCH_INK, scale: h.scale, lines };
  }
  return { kind: h.kind, color: h.color || HATCH_INK, scale: h.scale };
}

/** 0.16 MW.1103: copy the lines of every add-on pattern the table uses from the running add-ons into the model (call inside model.change, after a kind was set). */
export function adoptPatterns(model) {
  const sh = model.sectionHatch;
  for (const h of [sh.one, ...Object.values(sh.table)]) {
    if (!isCustomKind(h.kind) || (sh.patterns && sh.patterns[h.kind])) continue;
    const p = patternOf(h.kind);
    if (p) (sh.patterns ||= {})[h.kind] = p.lines.map((l) => ({ ...l, dash: l.dash ? [...l.dash] : null }));
    else h.kind = 'diagonal';
  }
}

/** A short key for a hatch (one stencil pass and cap per key), or '' for the dark fill. */
export const hatchKey = (h) => (h ? h.kind + '|' + h.color + '|' + h.scale : '');

// ---- changes (call inside model.change)
export function setMode(model, mode) {
  if (!HATCH_MODES.includes(mode)) return false;
  model.sectionHatch.mode = mode;
  return true;
}
export function setOne(model, patch) {
  const o = model.sectionHatch.one, n = cleanHatch({ ...o, ...patch }, 'diagonal');
  if ('color' in patch && patch.color === null) n.color = null;
  model.sectionHatch.one = n;
  adoptPatterns(model);
  return model.sectionHatch.one;
}
/** Set (some of) the file's row for a material; the row starts from what the material shows now. Returns the row, or null for a bad id. */
export function setMaterial(model, matId, patch, lookup) {
  if (!KEY.test(matId || '')) return null;
  const t = model.sectionHatch.table;
  if (!t[matId] && Object.keys(t).length >= TABLE_MAX) return null;
  const now = t[matId] || (() => { const k = defaultKind(lookup ? lookup(matId.slice(4)) : null); return { kind: k || 'none', color: null, scale: 1 }; })();
  const n = cleanHatch({ ...now, ...patch }, now.kind);
  if ('color' in patch && patch.color === null) n.color = null;
  t[matId] = n;
  adoptPatterns(model);
  return t[matId];
}
/** Put a material back to what its kind gives (drop the file's row). */
export function clearMaterial(model, matId) {
  const had = !!model.sectionHatch.table[matId];
  delete model.sectionHatch.table[matId];
  return had;
}

/** The triangle area of a flat position array (x y z per corner), optionally indexed: the area a face group covers. */
export function trianglesArea(pos, index = null) {
  let a = 0;
  const n = index ? Math.floor(index.length / 3) : Math.floor(pos.length / 9);
  for (let t = 0; t < n; t++) {
    const i = index ? index[t * 3] * 3 : t * 9, j = index ? index[t * 3 + 1] * 3 : t * 9 + 3, k = index ? index[t * 3 + 2] * 3 : t * 9 + 6;
    const ux = pos[j] - pos[i], uy = pos[j + 1] - pos[i + 1], uz = pos[j + 2] - pos[i + 2];
    const vx = pos[k] - pos[i], vy = pos[k + 1] - pos[i + 1], vz = pos[k + 2] - pos[i + 2];
    a += 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
  }
  return a;
}

/** The axes of the pattern in a cut plane with unit normal n: level along the plane, and up it (a wall section reads upright). */
export function planeAxes(n) {
  const up = Math.abs(n[2]) > 0.99 ? [0, 1, 0] : [0, 0, 1];
  let ex = [up[1] * n[2] - up[2] * n[1], up[2] * n[0] - up[0] * n[2], up[0] * n[1] - up[1] * n[0]];
  const l = Math.hypot(...ex) || 1; ex = ex.map((x) => x / l);
  const ey = [n[1] * ex[2] - n[2] * ex[1], n[2] * ex[0] - n[0] * ex[2], n[0] * ex[1] - n[1] * ex[0]];
  return { ex, ey };
}

/** The pattern: 1 where the hatch draws its ink at the point (u, v) metres on the cut plane, 0 on the paper (the fragment shader's rule, in doubles, for the tests). */
export function inkAt(kind, u, v, scale = 1, lines = null) {
  if (isCustomKind(kind)) return lines ? linesInk(lines, u, v, scale) : 0;
  const s = SPACING_M * scale, x = u / s, y = v / s, fr = (z) => z - Math.floor(z);
  const line = (d, hw) => (Math.abs(fr(d + 0.5) - 0.5) < hw ? 1 : 0);
  switch (kind) {
    case 'solid': return 1;
    case 'diagonal': return line(x + y, 0.09);
    case 'crossed': return Math.max(line(x + y, 0.09), line(x - y, 0.09));
    case 'brick': { const row = Math.floor(y), bx = x * 0.5 + 0.5 * (((row % 2) + 2) % 2); return Math.max(line(y, 0.06), line(bx, 0.03)); }
    case 'wood': return line(y * 0.5 + 0.35 * Math.sin(x * 0.35) + 0.15 * Math.sin(x * 0.9 + y), 0.07);
    case 'insulation': return line(y * 0.5 + Math.abs(fr(x * 0.35) - 0.5), 0.07);
    case 'earth': return line(x + y, 0.09) * (fr((x - y) * 0.35) < 0.5 ? 1 : 0);
    case 'concrete': {
      const hash = (a, b) => fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
      const gx = x * 0.6, gy = y * 0.6, ix = Math.floor(gx), iy = Math.floor(gy);
      const cx = 0.25 + 0.5 * hash(ix, iy), cy = 0.25 + 0.5 * hash(ix + 7, iy + 3), r = 0.12 + 0.1 * hash(ix + 3, iy + 7);
      return Math.hypot(fr(gx) - cx, fr(gy) - cy) < r ? 1 : 0;
    }
    default: return 0;
  }
}
