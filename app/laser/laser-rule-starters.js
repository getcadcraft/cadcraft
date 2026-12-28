/* SPDX-License-Identifier: Apache-2.0 */
/**
 * laser-rule-starters.js — MW.1467: rule sets to start a Cut check from, by process, material and thickness, and bending sets by
 * material. DOM-free data. The numbers are typical workshop rules of thumb, not a standard and not any maker's figures: the person
 * edits them for their shop. Nothing is fetched.
 *
 *   STARTERS → [{ id, process: 'laser' | 'waterjet' | 'plasma' | 'punch' | 'bend', material, thicknesses: [mm…] }]
 *   starterRules(id, thickness) → a rule set (the form laser-check.js takes) without its name and source line, or null
 *
 * Holes, slots, bridges and flanges are written as multiples of the thickness, so a set stays right when the thickness changes.
 * The bending factors (inside radius, flange, hole to bend line) are those Check sheet metal starts with in PartCraft
 * (sheet-limits.js, DEFAULT_ROWS): a test holds the two together.
 */
const METAL = ['mild-steel', 'stainless', 'aluminum'];
const SHEET = { 'mild-steel': [1, 1.5, 2, 3, 6], stainless: [1, 1.5, 2, 3], aluminum: [1, 1.5, 2, 3, 6], acrylic: [2, 3, 5, 6], plywood: [3, 4, 6, 9] };

// by process: kerf (mm), smallest hole, narrowest slot and bridge (× thickness), smallest part (mm), sheet (mm)
const CUT = {
  laser: { materials: [...METAL, 'acrylic', 'plywood'], kerf: { 'mild-steel': 0.2, stainless: 0.2, aluminum: 0.2, acrylic: 0.2, plywood: 0.25 }, hole: 1, slot: 1, bridge: 1, part: 6, sheet: [3000, 1500] },
  waterjet: { materials: [...METAL, 'acrylic', 'plywood'], kerf: { 'mild-steel': 1, stainless: 1, aluminum: 1, acrylic: 1, plywood: 1 }, hole: 1, slot: 1, bridge: 1.5, part: 12, sheet: [3000, 1500] },
  plasma: { materials: METAL, kerf: { 'mild-steel': 1.5, stainless: 1.5, aluminum: 1.8 }, hole: 1.5, slot: 1.5, bridge: 1.5, part: 25, sheet: [3000, 1500] },
  punch: { materials: METAL, kerf: {}, hole: 1, slot: 1.5, bridge: 2, part: 15, sheet: [2500, 1250] },     // a punch has no beam: no kerf
};
const SHEET_OF = { acrylic: [2440, 1220], plywood: [2440, 1220] };
// bending: inside radius, shortest flange and hole to bend line as factors of the thickness (the latter two add the bend's radius)
export const BEND_FACTORS = { 'mild-steel': { r: 1, f: 4, h: 2 }, stainless: { r: 1.5, f: 4, h: 2.5 }, aluminum: { r: 1, f: 4, h: 2 } };

export const STARTERS = [
  ...Object.entries(CUT).flatMap(([process, c]) => c.materials.map((material) => ({ id: process + '/' + material, process, material, thicknesses: SHEET[material] }))),
  ...METAL.map((material) => ({ id: 'bend/' + material, process: 'bend', material, thicknesses: SHEET[material] })),
];

export function starterRules(id, thickness) {
  const s = STARTERS.find((q) => q.id === id);
  if (!s) return null;
  const t = Number.isFinite(thickness) && thickness > 0 ? thickness : s.thicknesses[0];
  if (s.process === 'bend') {
    const f = BEND_FACTORS[s.material];
    return {
      thickness: t,
      minBendR: { xT: f.r }, minFlange: { xT: f.f, plusR: true }, holeBend: { xT: f.h, plusR: true }, cutoutBend: { xT: f.h, plusR: true },
      bendBend: { xT: 2 * f.f }, bendEdge: { xT: f.f - 1 }, maxBendLen: 1500, maxFlatW: 3000, maxFlatH: 1500, kFactor: 0.44,
    };
  }
  const c = CUT[s.process], [w, h] = SHEET_OF[s.material] || c.sheet;
  return { thickness: t, ...(c.kerf[s.material] ? { kerf: c.kerf[s.material] } : {}), minHole: { xT: c.hole }, minSlot: { xT: c.slot }, minBridge: { xT: c.bridge }, minPart: c.part, maxW: w, maxH: h };
}
