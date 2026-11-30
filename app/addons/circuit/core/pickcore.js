/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pickcore.js — "Pick a component" without the page (0.12 CL.5). DOM-free, so the Node tests run it.
 * The Library holds the full record of each common part (kind component, category components/electronic); this add-on carries only a small index of ids, names,
 * the data sheet link and the few values a part can take (core/pickindex.js, made by tools/circuitlab/components/make-items.mjs), so it works signed out.
 * Picking a component writes four attrs on the symbol (the contract with the takeoff and board lanes): lib (the Library item id), mpn, maker, package; and fills
 * the values the index has for that part, but only those the part type really has. Nothing from a maker's simulation model is here.
 */
import { PICK_INDEX } from './pickindex.js';
import { PICK_ATTRS } from './sheet.js';
import { PARTS, hasPart } from './parts.js';

export { PICK_ATTRS };
export const INDEX = PICK_INDEX;
export const byId = (id, index = INDEX) => index.items.find((r) => r.id === id) || null;

/** The Library page that lists a part (the Library's own search; the add-on cannot know the item's address before it is seeded). */
export const libraryUrl = (row) => '/library/browse?q=' + encodeURIComponent(row.mpn || row.name);

/** Index rows that can be picked for a part type, in index order. A row names the part types it fits; names this add-on does not have are ignored. */
export function candidatesFor(type, index = INDEX, has = hasPart) {
  if (!has(type)) return [];
  return index.items.filter((r) => (r.parts || []).includes(type));
}

/** Rows that fit no part of this sheet yet (regulators, headers, logic chips before their parts exist): listed, never hidden, never pickable. */
export function listedOnly(index = INDEX, has = hasPart) {
  return index.items.filter((r) => !(r.parts || []).some((p) => has(p)));
}

/** The preferred-number mantissas of a family row (its own, or the ones of the series it names). */
export function seriesOf(row, index = INDEX) {
  if (!row.series) return null;
  if (row.series.mantissas) return row.series.mantissas.map(Number);
  const s = byId(row.series.from, index);
  return s && s.series && s.series.mantissas ? s.series.mantissas.map(Number) : null;
}

// SPICE-style suffixes (lib/em parseValue: m = milli, meg = mega), one decade list per part type.
const DECADES = {
  R: [['', 1], ['k', 1e3], ['meg', 1e6]],
  C: [['p', 1e-12], ['n', 1e-9], ['u', 1e-6]],
  L: [['u', 1e-6], ['m', 1e-3], ['', 1]],
};
export const decadesFor = (type) => (DECADES[type] || []).map(([suffix, scale]) => ({ suffix, scale }));

/** The typed value for a mantissa and a decade, e.g. 4.7 + k → "4.7k", 10 + n → "10n". */
export function valueText(mantissa, suffix) { return String(Number(mantissa)) + suffix; }

const clean = (v) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80);

/**
 * planFor(row, type, choice) → { attrs, filled: [{attr, value, from, derived}], skipped: [attr], needs: 'variant'|'value'|null }
 * choice: { variant: value-text of a family choice } or { mantissa, suffix } for a preferred-number family.
 * Only attrs the part type has are filled; the rest are listed in `skipped` so the panel can say so.
 */
export function planFor(row, type, choice = {}, index = INDEX) {
  const def = PARTS[type];
  const out = { attrs: { lib: clean(row.id), mpn: clean(row.mpn), maker: clean(row.maker), package: clean(row.package) }, filled: [], skipped: [], needs: null };
  if (!def || !(row.parts || []).includes(type)) return { ...out, ok: false, why: 'type' };
  const has = (k) => def.params.some((p) => p.key === k);
  const put = (attr, value, from, derived = false) => { if (has(attr)) { out.attrs[attr] = clean(value); out.filled.push({ attr, value: clean(value), from, derived }); } else out.skipped.push(attr); };
  for (const f of row.fills || []) put(f.attr, f.value, f.from, !!f.derived);
  if (row.variants) {
    if (choice.variant !== undefined) put(row.variants.attr, choice.variant, 'the chosen variant');   // i18n-ignore: provenance label kept with the data, never shown
    else out.needs = 'variant';
  }
  const mant = seriesOf(row, index);
  if (mant) {
    if (choice.mantissa !== undefined && choice.suffix !== undefined && mant.includes(Number(choice.mantissa))) put('value', valueText(choice.mantissa, choice.suffix), 'the preferred-number series');   // i18n-ignore: provenance label kept with the data, never shown
    else out.needs = out.needs || 'value';
  }
  return { ...out, ok: true };
}

/** Write a plan onto a sheet symbol (the symbol object of lib/schematic). Returns the attrs written. The caller commits the editor so undo and saving see it. */
export function applyPlan(sym, plan) {
  if (!sym || !plan || !plan.ok) return null;
  for (const k of PICK_ATTRS) { if (plan.attrs[k]) sym.attrs[k] = plan.attrs[k]; else delete sym.attrs[k]; }   // an empty one is left off, as Save and Open leave it off
  for (const f of plan.filled) sym.attrs[f.attr] = f.value;
  return { ...plan.attrs };
}

/** Forget the pick on a symbol (the values stay as typed). */
export function clearPick(sym) { if (sym) for (const k of PICK_ATTRS) delete sym.attrs[k]; }

/** What a symbol currently carries: its index row (if any) and the raw attrs. */
export function pickedOf(sym, index = INDEX) {
  if (!sym || !sym.attrs || !sym.attrs.lib) return null;
  return { row: byId(sym.attrs.lib, index), lib: sym.attrs.lib, mpn: sym.attrs.mpn || '', maker: sym.attrs.maker || '', package: sym.attrs.package || '' };
}
