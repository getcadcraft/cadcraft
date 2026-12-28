/* SPDX-License-Identifier: Apache-2.0 */
/** finish-rec.js: LAB PROOF (docs/LIBRARY-FINISHES-SPEC.md, customization). The record a placed Library block keeps of its finishes, checked on reading a file. */
const ID = /^(?:[a-z0-9][a-z0-9-]{0,39}|#[0-9a-f]{6})$/, text = (v, n = 80) => String(v ?? '').slice(0, n);
const fids = (a) => (Array.isArray(a) ? a.filter((n) => Number.isSafeInteger(n) && n > 0).slice(0, 200000) : []);
export function cleanFinishRec(r) {
  if (!r || typeof r !== 'object' || !['locked', 'whole', 'zones'].includes(r.level) || !Array.isArray(r.zones) || r.zones.length > 40) return null;
  const zones = [];
  for (const z of r.zones) {
    if (!z || !ID.test(z.finish)) return null;
    zones.push({ key: text(z.key, 40), label: text(z.label), finish: z.finish, color: !!z.color, allow: (Array.isArray(z.allow) ? z.allow : []).filter((a) => ID.test(a)).slice(0, 100), faces: fids(z.faces), up: fids(z.up) });
  }
  return { item: text(r.item, 100), name: text(r.name, 120), version: Number(r.version) || 1, level: r.level, zones };
}
